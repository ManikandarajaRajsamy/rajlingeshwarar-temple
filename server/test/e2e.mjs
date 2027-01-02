// Starts a throwaway database and the built API, then checks the rules that matter.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { createHash, createCipheriv } from 'node:crypto';
import { createRequire } from 'node:module';
import pg from 'pg';
import { startPostgres } from '../scripts/postgres.mjs';

const dir = mkdtempSync(join(tmpdir(), 'temple-test-'));
const { pg: server, url } = await startPostgres(join(dir, 'db'), 5477);
const env = { ...process.env, DATABASE_URL: url, JWT_SECRET: 'test-secret-that-is-long-enough-0123456789', FOUNDER_PASSWORD: 'founder-pass-123', ADMIN_PASSWORD: 'admin-pass-1234', PORT: '3977', PUBLIC_URL: 'http://localhost:3977', FILES_DIR: join(dir, 'files') };
const api = spawn(process.execPath, ['dist/main.js'], { env, stdio: ['ignore', 'ignore', 'inherit'] });
const base = 'http://localhost:3977/api';
let passed = 0, failed = false;
/** Does this password match the lock, by the PDF 2.0 rule (algorithm 2.B)? */
function opens(lock, password) {
  const pw = Buffer.from(password), salt = lock.subarray(0, 8);
  let k = createHash('sha256').update(Buffer.concat([pw, salt])).digest();
  for (let round = 0; ;) {
    const block = Buffer.concat(Array(64).fill(Buffer.concat([pw, k])));
    const aes = createCipheriv('aes-128-cbc', k.subarray(0, 16), k.subarray(16, 32)).setAutoPadding(false);
    const e = Buffer.concat([aes.update(block), aes.final()]);
    k = createHash(['sha256', 'sha384', 'sha512'][e.subarray(0, 16).reduce((s, b) => s + b, 0) % 3]).update(e).digest();
    if (++round >= 64 && e[e.length - 1] <= round - 32) return k.subarray(0, 32).equals(lock.subarray(16, 48));
  }
}
const check = async (name, work) => { await work(); passed++; console.log('ok', name); };
const call = async (method, path, body, token) => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => null) };
};

try {
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/health')).ok) break; } catch {} assert(i < 100, 'API did not start'); await new Promise(r => setTimeout(r, 200)); }
  let founder, admin;
  await check('records are closed without sign-in', async () => {
    for (const path of ['/families', '/donations', '/funds', '/expenses', '/enquiries', '/audit']) assert.equal((await call('GET', path)).status, 401, path);
  });
  await check('sign-in', async () => {
    assert.equal((await call('POST', '/auth/login', { username: 'founder', password: 'demo123' })).status, 401);
    founder = (await call('POST', '/auth/login', { username: 'founder', password: 'founder-pass-123' })).body.token;
    admin = (await call('POST', '/auth/login', { username: 'admin', password: 'admin-pass-1234' })).body.token;
    assert(founder && admin);
    assert.equal((await call('GET', '/audit', null, admin)).status, 403);
  });

  const fund = id => ({ id, nameEn: id, goal: 0, opening: 0 });
  const backup = { app: 'temple-backup', state: {
    funds: [fund('f-general'), fund('f-pooja'), fund('f-event')],
    families: [{ id: 'm1', name: 'Listed Family', member: 'A', consent: true, mobile: '9000000001', birthDate: '1980-01-02', people: [{ name: 'B', mobile: '9000000002' }] },
      { id: 'm2', name: 'Private Family', member: 'C', consent: false, mobile: '9000000003' }],
    events: [{ id: 'e1', title: 'Pooja', date: '2026-12-31', status: 'Published', sponsorIds: ['m1#0', 'm2'] }],
    donations: [{ id: 'd1', receiptNo: 'RC-2026-0007', date: '2026-12-01', fundId: 'f-general', donorName: 'A', family: 'Listed Family', mobile: '9000000001', amount: 500, method: 'Cash', status: 'Registered', source: 'manual' }],
    expenses: [], enquiries: [], temple: { nameEn: 'Temple' }, trustees: [], news: [], expenseCategories: ['Flowers'],
  } };
  await check('backup import is founder only, and once', async () => {
    assert.equal((await call('POST', '/import', backup, admin)).status, 403);
    assert.deepEqual((await call('POST', '/import', backup, founder)).body, { families: 2, donations: 1, expenses: 0, events: 1 });
    assert.equal((await call('POST', '/import', backup, founder)).status, 409);
  });
  await check('the public site shows no private details', async () => {
    const text = JSON.stringify((await call('GET', '/public/site')).body);
    for (const secret of ['900000000', '1980-01-02', 'Private Family', '"m2"', 'RC-2026', 'Flowers']) assert(!text.includes(secret), secret);
    assert(text.includes('Listed Family'));
  });

  const receipt = lines => ({ donorName: 'A', family: 'Listed Family', method: 'UPI', lines });
  const line = (fundId, amount) => ({ date: '2026-12-31', fundId, amount });
  await check('receipt numbers continue and never repeat', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/receipts', receipt([line('f-general', 100)]), admin)));
    const numbers = results.map(r => r.body.receiptNo).sort();
    const year = numbers[0].slice(3, 7), first = year === '2026' ? 8 : 1;
    assert.deepEqual(numbers, Array.from({ length: 8 }, (_, i) => `RC-${year}-${String(first + i).padStart(4, '0')}`));
  });
  await check('bad payments are refused', async () => {
    for (const bad of [receipt([line('f-general', -5)]), receipt([line('no-such-fund', 5)]), receipt([]), { ...receipt([line('f-general', 5)]), method: 'Card' }])
      assert.equal((await call('POST', '/receipts', bad, admin)).status, 400);
  });
  await check('a payment cannot be edited or deleted, even in the database', async () => {
    const db = new pg.Client({ connectionString: url }); await db.connect();
    await assert.rejects(db.query('update donations set amount = 1 where id = $1', ['d1']), /cannot be changed/);
    await assert.rejects(db.query('delete from donations'), /cannot be deleted/);
    await db.end();
    assert.equal((await call('POST', '/donations/d1/cancel', null, founder)).status, 404);
  });
  await check('a pooja booking can be cancelled and stays in the records', async () => {
    const booked = (await call('POST', '/receipts', receipt([line('f-pooja', 700)]), admin)).body;
    assert.equal((await call('POST', `/donations/${booked.items[0].id}/cancel`, null, admin)).body.status, 'Cancelled');
    assert.equal((await call('GET', '/donations?fundId=f-pooja', null, admin)).body.count, 1);
  });
  await check('fund balance and expenses', async () => {
    assert.equal((await call('POST', '/expenses', { date: '2026-12-31', category: 'Flowers', amount: 300, fundId: 'f-pooja' }, admin)).status, 400);
    assert.equal((await call('POST', '/expenses', { date: '2026-12-31', category: 'Flowers', amount: 300, fundId: 'f-general' }, admin)).status, 201);
    assert.equal((await call('GET', '/funds', null, admin)).body.find(f => f.id === 'f-general').balance, 500 + 800 - 300);
  });
  await check('an event with money is kept', async () => {
    await call('POST', '/receipts', receipt([{ ...line('f-event', 50), eventId: 'e1' }]), admin);
    assert.equal((await call('DELETE', '/events/e1', null, admin)).status, 400);
  });
  const picture = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpkIwAAAABJRU5ErkJggg==';
  await check('the admin screens load everything and save what changed', async () => {
    const before = (await call('GET', '/state', null, admin)).body;
    assert.equal(before.families.length, 2);
    assert(before.donations.every(d => d.linkToken && d.reference));
    assert.deepEqual(before.audit, []);
    const family = { ...before.families[0], photo: picture, celebrations: [{ who: 'B', kind: 'Birthday', md: '03-04' }] };
    const change = { families: [family, { id: 'm-new1', name: 'New Family', member: 'N', consent: false }],
      events: [{ id: 'e-new1', title: 'New pooja', date: '2027-01-05', status: 'Draft' }],
      funds: [{ id: 'f-new1', nameEn: 'Kitchen', goal: 1000, opening: 0 }],
      expenses: [{ id: 'x-new1', date: '2026-12-31', category: 'Oil', amount: 40, fundId: 'f-general' }],
      documents: { news: [{ id: 'n1', image: picture }] } };
    assert.equal((await call('POST', '/sync', change, admin)).status, 200);
    // an expense already recorded is not rewritten
    await call('POST', '/sync', { expenses: [{ ...change.expenses[0], amount: 9999 }] }, admin);
    const after = (await call('GET', '/state', null, founder)).body;
    assert.equal(after.families.length, 3);
    assert.equal(after.expenses.find(e => e.id === 'x-new1').amount, 40);
    assert(after.funds.some(f => f.id === 'f-new1'));
    assert(after.audit.some(a => a.action === 'save'));
    assert.equal((await call('POST', '/sync', { removedEvents: ['e-new1'] }, admin)).status, 200);
    assert.equal((await call('POST', '/sync', { removedEvents: ['e1'] }, admin)).status, 400);
    assert.equal((await call('POST', '/sync', { documents: { users: [] } }, admin)).status, 400);
    assert.equal((await call('POST', '/sync', {})).status, 401);
    const url = after.families.find(f => f.id === 'm1').photo;
    assert.match(url, /^http:\/\/localhost:3977\/api\/files\/[0-9a-f]{40}\.png$/);
    assert.equal(after.news[0].image, url);
    const file = await fetch(url);
    assert.equal(file.headers.get('content-type'), 'image/png');
    assert.equal(file.headers.get('cross-origin-resource-policy'), 'cross-origin');
    assert.equal((await fetch(base + '/files/..%2f..%2f.env')).status, 404);
  });
  await check('an event payment moves to another pooja, with the booking', async () => {
    const pooja = (id, extra) => ({ id, title: id, date: '2027-01-01', status: 'Draft', ...extra });
    assert.equal((await call('POST', '/sync', { families: [{ id: 'm-move', name: 'Move Family', member: 'M', year: 2027, consent: true }], events: [pooja('e-wrong', { sponsorIds: ['m-move'] }), pooja('e-right')] }, admin)).status, 200);
    const paid = (await call('POST', '/receipts', { ...receipt([{ ...line('f-general', 300), eventId: 'e-wrong' }]), family: 'Move Family' }, admin)).body.items[0];
    const moved = (await call('POST', `/donations/${paid.id}/move`, { eventId: 'e-right' }, admin)).body;
    assert.deepEqual([moved.eventId, moved.amount, moved.receiptNo, moved.pooja], ['e-right', 300, paid.receiptNo, 'e-right']);
    const events = (await call('GET', '/state', null, admin)).body.events;
    const booked = id => events.find(e => e.id === id);
    assert.deepEqual([booked('e-wrong').sponsorIds, booked('e-right').sponsorIds, booked('e-right').status], [[], ['m-move'], 'Published']);
    assert.equal((await call('POST', `/donations/${paid.id}/move`, { eventId: 'e-none' }, admin)).status, 400);
  });
  await check('an event payment entered by mistake is deleted, and stays in the records', async () => {
    const paid = (await call('POST', '/receipts', receipt([{ ...line('f-general', 250), eventId: 'e-mistake' }]), admin)).body;
    const gone = (await call('POST', `/donations/${paid.items[0].id}/cancel`, null, admin)).body;
    assert.deepEqual([gone.status, gone.voidKind], ['Cancelled', 'Deleted']);
    assert.equal((await call('POST', `/donations/${paid.items[0].id}/cancel`, null, admin)).status, 404);
  });
  await check('birthdays are public by month and day only; newsletter addresses are not', async () => {
    assert.equal((await call('POST', '/public/newsletter', { email: 'a@example.org' })).status, 201);
    const site = (await call('GET', '/public/site')).body;
    // the birthday saved for pooja is wished too: month and day only, never the year
    assert.deepEqual(site.families.find(f => f.id === 'm1').celebrations, [{ who: 'B', kind: 'Birthday', md: '03-04' }, { who: 'A', kind: 'Birthday', md: '01-02' }]);
    const text = JSON.stringify(site);
    for (const secret of ['900000000', '1980', 'a@example.org', 'goal', 'opening']) assert(!text.includes(secret), secret);
  });
  await check('each article counts its readers, and only real articles', async () => {
    assert.equal((await call('PUT', '/content/news', { data: [{ id: 'n1', title: 'T', body: 'B' }] }, admin)).status, 200);
    assert.equal((await call('POST', '/public/news/nope/view')).status, 404);
    assert.equal((await call('POST', '/public/news/n1/view', { first: true })).body.views, 1);
    assert.equal((await call('POST', '/public/news/n1/view', { first: false })).body.views, 1);
    assert.equal((await call('POST', '/public/news/n1/view', { first: true })).body.views, 2);
    assert.deepEqual((await call('GET', '/public/news/views')).body, { n1: 2 });
    assert.equal((await call('GET', '/news/reads')).status, 401);
    assert.deepEqual((await call('GET', '/news/reads', null, admin)).body, { n1: { views: 2, opens: 3 } });
  });
  await check('readers can like and comment, and staff can hide or close comments', async () => {
    const reader = 'reader-0001';
    assert.equal((await call('POST', '/public/news/nope/like', { reader, liked: true })).status, 404);
    const first = (await call('POST', '/public/reader', { reader })).body.name;
    assert.equal((await call('POST', '/public/reader', { reader })).body.name, first);
    const other = (await call('POST', '/public/reader', { reader: 'reader-0002' })).body.name;
    assert.notEqual(other, first);
    // numbers go up in order, and each browser has a record only the staff can read
    assert.equal(+other.split(' ')[1], +first.split(' ')[1] + 1);
    await call('POST', '/public/reader', { reader, visit: true });
    assert.equal((await call('GET', '/news/readers')).status, 401);
    const people = (await call('GET', '/news/readers', null, admin)).body;
    assert.deepEqual([people.total, people.list.find(p => p.number === +first.split(' ')[1]).visits], [2, 1]);
    // the same newcomer asking several times at once still takes one number, and the next follows it
    await Promise.all([1, 2, 3, 4].map(() => call('POST', '/public/reader', { reader: 'reader-0003' })));
    assert.equal(+(await call('POST', '/public/reader', { reader: 'reader-0004' })).body.name.split(' ')[1], +other.split(' ')[1] + 2);
    await call('POST', '/public/news/n1/like', { reader, liked: true });
    assert.equal((await call('POST', '/public/news/n1/like', { reader, liked: true })).body.likes, 1);
    assert.equal((await call('POST', '/public/news/n1/comments', { reader, name: '  ', body: 'x' })).status, 400);
    assert.equal((await call('POST', '/public/news/n1/comments', { reader, name: 'A', body: 'see www.spam.example' })).status, 400);
    const { id } = (await call('POST', '/public/news/n1/comments', { reader, name: 'A', body: 'Nandri' })).body;
    let seen = (await call('GET', `/public/news/n1/reactions?reader=${reader}`)).body;
    assert.deepEqual([seen.likes, seen.liked, seen.open, seen.comments.map(c => c.body)], [1, true, true, ['Nandri']]);
    assert.equal((await call('GET', '/news/n1/comments')).status, 401);
    assert.equal((await call('PUT', `/news/comments/${id}`, { hidden: true })).status, 401);
    assert.equal((await call('PUT', `/news/comments/${id}`, { hidden: true }, admin)).status, 200);
    assert.deepEqual((await call('GET', '/public/news/n1/reactions')).body.comments, []);
    assert.equal((await call('GET', '/news/n1/comments', null, admin)).body[0].hidden, true);
    assert.deepEqual((await call('GET', '/news/reactions', null, admin)).body, { n1: { likes: 1, comments: 1 } });
    await call('PUT', `/news/comments/${id}`, { hidden: false }, admin);
    // a ready-made name belonging to someone else is not accepted as typed
    const second = (await call('POST', '/public/news/n1/comments', { reader, name: other, body: 'y' })).body.id;
    assert.deepEqual((await call('GET', '/public/news/n1/reactions')).body.comments.map(c => c.name), [first, first]);
    assert.deepEqual((await call('GET', '/news/reactions', null, admin)).body, { n1: { likes: 1, comments: 2 } });
    // only the browser that wrote a comment sees it as its own and can take it back (no extra post: posting is rate limited)
    assert.deepEqual((await call('GET', `/public/news/n1/reactions?reader=${reader}`)).body.comments.map(c => c.mine), [true, true]);
    assert.deepEqual((await call('GET', '/public/news/n1/reactions?reader=someone-else-1')).body.comments.map(c => c.mine), [false, false]);
    assert.equal((await call('POST', `/public/news/n1/comments/${second}/undo`, { reader: 'someone-else-1' })).status, 404);
    assert.equal((await call('POST', `/public/news/n1/comments/${second}/undo`, { reader })).status, 200);
    assert.deepEqual((await call('GET', '/news/reactions', null, admin)).body, { n1: { likes: 1, comments: 1 } });
    // a new name goes onto the earlier comments, and staff can follow the change
    assert.equal((await call('POST', '/public/reader/name', { reader, name: 'www.spam.example' })).status, 400);
    assert.equal((await call('POST', '/public/reader/name', { reader, name: 'Mani' })).body.name, 'Mani');
    assert.deepEqual((await call('GET', '/public/news/n1/reactions')).body.comments.map(c => c.name), ['Mani']);
    const person = (await call('GET', '/news/readers', null, admin)).body.list.find(p => p.typedName === 'Mani');
    assert.deepEqual(person.names.slice(-1), ['Mani']);
    assert.equal((await call('GET', '/news/n1/comments', null, admin)).body[0].number, person.number);
    await call('PUT', '/content/news', { data: [{ id: 'n1', title: 'T', body: 'B', commentsOff: true }] }, admin);
    seen = (await call('GET', '/public/news/n1/reactions')).body;
    assert.deepEqual([seen.open, seen.comments], [false, []]);
    assert.equal((await call('POST', '/public/news/n1/comments', { reader, name: 'A', body: 'x' })).status, 400);
  });
  await check('the sitemap lists public pages and no family greetings', async () => {
    const res = await fetch(`${base}/sitemap.xml`), xml = await res.text();
    assert.equal(res.status, 200);
    assert.match(xml, /<loc>https:\/\/srirajlingeshwarar\.com\/news<\/loc>/);
    assert.doesNotMatch(xml, /birthday-|wedding-|welcome-/);
  });

  await check('a birthday or wedding day today gets its article without anyone signing in', async () => {
    const md = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(5);
    const family = { id: 'm-born', name: 'Born Today', consent: true, member: 'Kumar', rasi: 'கும்பம்', star: 'சதயம்', birthDate: `1990-${md}`, weddingDate: `2010-${md}` };
    await call('POST', '/sync', { families: [family], events: [], funds: [], expenses: [], removedEvents: [], documents: {} }, admin);
    const ours = async () => (await call('GET', '/public/site')).body.news.filter(n => /^(birthday|wedding)-m-born-/.test(n.id));
    assert.deepEqual((await ours()).map(n => n.category).sort(), ['Birthday', 'Wedding Anniversary']);
    assert.equal((await ours()).length, 2);
    assert.match((await ours()).find(n => n.category === 'Birthday').body, /சதயம் நட்சத்திரத்தில், |சதயம் நட்சத்திரம், கும்பம் ராசியில் பிறந்த/);
    // one the staff deleted is not written again
    const news = (await call('GET', '/content/news', null, admin)).body, gone = news.find(n => n.id.startsWith('birthday-m-born-'));
    await call('PUT', '/content/site', { data: { skippedArticles: [gone.id] } }, admin);
    await call('PUT', '/content/news', { data: news.filter(n => n !== gone && n.id !== gone.id) }, admin);
    assert.deepEqual((await ours()).map(n => n.category), ['Wedding Anniversary']);
    // a kind switched off is not written
    await call('PUT', '/content/site', { data: { autoArticles: { birthday: false, wedding: false } } }, admin);
    await call('PUT', '/content/news', { data: [] }, admin);
    assert.deepEqual(await ours(), []);
    await call('PUT', '/content/site', { data: {} }, admin);
  });
  await check('website visitors are counted by day, and only staff can see the figures', async () => {
    assert.equal((await call('POST', '/public/visit', { first: true })).status, 200);
    assert.equal((await call('POST', '/public/visit', { first: false })).status, 200);
    assert.equal((await call('GET', '/visits')).status, 401);
    const [today] = (await call('GET', '/visits', null, admin)).body;
    assert.deepEqual([today.visitors, today.visits], [1, 2]);
    // the article readings made in the check above are counted on the same day
    assert.deepEqual([today.readers, today.reads], [2, 3]);
  });
  await check('pooja charges stay with the staff', async () => {
    assert.equal((await call('PUT', '/content/site', { data: { rates: { note: 'in rupees', items: [{ nameEn: 'P', nameTa: 'P', price: 5000 }] } } }, admin)).status, 200);
    assert.deepEqual((await call('GET', '/public/site')).body.site.rates, { note: '', items: [{ nameEn: 'P', nameTa: 'P' }] });
    assert.equal((await call('GET', '/content/site', null, admin)).body.rates.items[0].price, 5000);
  });
  await check('a receipt link opens only when signed by the server, and locks the PDF with the mobile number', async () => {
    const [d] = (await call('GET', '/state', null, admin)).body.donations.filter(x => x.id === 'd1');
    const found = (await call('GET', '/public/receipts/' + d.linkToken)).body;
    assert.equal(found.cancelled, false);
    assert.equal(found.lines[0].amount, 500);
    assert(!JSON.stringify(found).includes('9000000001'));
    assert(opens(Buffer.from(found.lock, 'base64'), '9000000001'), 'the number must open the file');
    assert(!opens(Buffer.from(found.lock, 'base64'), '9000000002'));
    assert.equal((await call('GET', '/public/receipts/' + d.linkToken.slice(0, -1) + (d.linkToken.endsWith('A') ? 'B' : 'A'))).status, 404);
    const forged = Buffer.from('RC-2026-0008').toString('base64url') + '.' + d.linkToken.split('.')[1];
    assert.equal((await call('GET', '/public/receipts/' + forged)).status, 404);
    const booked = (await call('POST', '/receipts', { ...receipt([line('f-pooja', 90)]), mobile: '+91 9000000001' }, admin)).body;
    await call('POST', `/donations/${booked.items[0].id}/cancel`, null, admin);
    assert.equal((await call('GET', '/public/receipts/' + booked.items[0].linkToken)).body.cancelled, true);
  });
  await check('pictures can go to S3 instead of the disk', async () => {
    const kept = new Map();
    const s3 = createServer((req, res) => {
      const key = req.url.split('?')[0];
      const parts = [];
      req.on('data', c => parts.push(c));
      req.on('end', () => { if (req.method === 'PUT') { kept.set(key, Buffer.concat(parts)); res.end(); } else if (kept.has(key)) res.end(kept.get(key)); else { res.statusCode = 404; res.end('<Error><Code>NoSuchKey</Code></Error>'); } });
    });
    await new Promise(r => s3.listen(3988, r));
    Object.assign(process.env, { DATABASE_URL: url, JWT_SECRET: env.JWT_SECRET, S3_BUCKET: 'pictures', S3_ENDPOINT: 'http://localhost:3988', AWS_REGION: 'ap-south-1', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test' });
    const files = new (createRequire(import.meta.url)('../dist/files/files.js').Files)();
    const address = await files.extract(picture);
    assert(address.includes('/api/files/'));
    assert([...kept.keys()][0].startsWith('/pictures/'));
    assert((await files.read(address.split('/').pop())).length > 20);
    await assert.rejects(files.read('0'.repeat(40) + '.png'), /Not Found/);
    s3.close();
  });
  await check('a paid receipt can be made a tax receipt without touching the money', async () => {
    const paid = (await call('POST', '/receipts', receipt([line('f-general', 250)]), admin)).body;
    const tax = { name: 'Name On Pan', pan: 'ABCDE1234F', address: 'A long enough address' };
    assert.equal((await call('POST', `/receipts/${paid.receiptNo}/tax`, { ...tax, pan: 'WRONG' }, admin)).status, 400);
    assert.equal((await call('POST', `/receipts/${paid.receiptNo}/tax`, tax)).status, 401);
    const done = await call('POST', `/receipts/${paid.receiptNo}/tax`, tax, admin);
    assert.equal(done.status, 200);
    assert.deepEqual([done.body.items[0].tax.pan, done.body.items[0].amount, done.body.items[0].donorName], ['ABCDE1234F', 250, 'A']);
    const seen = await call('GET', `/public/receipts/${paid.items[0].linkToken}`);
    assert.equal(seen.body.lines[0].tax.pan, 'XXXXX1234F');
  });
  await check('every detail of a receipt can be corrected; money changes issue a new number', async () => {
    const line = { date: '2027-01-01', fundId: 'f1', amount: 300 };
    const paid = (await call('POST', '/receipts', { donorName: 'B', family: 'B Family', method: 'Cash', lines: [line] }, admin)).body;
    const id = paid.items[0].id, url = `/receipts/${paid.receiptNo}/correct`;
    const same = { donorName: 'B', family: 'B Family', method: 'Cash', mobile: '+91 9000000000', lines: [{ id, ...line }] };
    assert.equal((await call('POST', url, same)).status, 401);
    const kept = await call('POST', url, same, admin);
    assert.deepEqual([kept.status, kept.body.receiptNo, kept.body.items[0].mobile], [200, paid.receiptNo, '+91 9000000000']);
    const next = await call('POST', url, { ...same, donorName: 'C', lines: [{ id, ...line, amount: 450 }] }, admin);
    assert.equal(next.status, 200);
    assert.notEqual(next.body.receiptNo, paid.receiptNo);
    const [old, fresh] = next.body.items;
    assert.deepEqual([old.status, old.voidKind, old.replacedBy, old.amount, old.donorName], ['Cancelled', 'Replaced', next.body.receiptNo, 300, 'B']);
    assert.deepEqual([fresh.status, fresh.amount, fresh.donorName, fresh.receiptNo], ['Registered', 450, 'C', next.body.receiptNo]);
    assert.equal((await call('POST', url, same, admin)).status, 404);
  });
  await check('a deleted receipt is kept and marked, with every line of it', async () => {
    const line = { date: '2027-01-01', fundId: 'f1', amount: 50 };
    const paid = (await call('POST', '/receipts', { donorName: 'D', method: 'Cash', lines: [line, line] }, admin)).body;
    const url = `/receipts/${paid.receiptNo}/delete`;
    assert.equal((await call('POST', url, {})).status, 401);
    const gone = await call('POST', url, {}, admin);
    assert.deepEqual(gone.body.items.map(i => [i.status, i.voidKind]), [['Cancelled', 'Deleted'], ['Cancelled', 'Deleted']]);
    assert.equal((await call('POST', url, {}, admin)).status, 404);
  });
  await check('a news video can be uploaded and played in pieces', async () => {
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(2000, 7)]);
    const send = (bytes, token, type = 'video/mp4') => fetch(base + '/videos', { method: 'POST', headers: { 'content-type': type, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: bytes });
    assert.equal((await send(mp4)).status, 401);
    assert.equal((await send(Buffer.from('<html>not a video</html>'), admin)).status, 400);
    const res = await send(mp4, admin);
    assert.equal(res.status, 201);
    const { url } = await res.json();
    assert(url.endsWith('.mp4'), url);
    const whole = await fetch(url);
    assert.equal(whole.headers.get('content-type'), 'video/mp4');
    assert.equal((await whole.arrayBuffer()).byteLength, mp4.length);
    const piece = await fetch(url, { headers: { range: 'bytes=4-11' } });
    assert.equal(piece.status, 206);
    assert.equal(Buffer.from(await piece.arrayBuffer()).toString(), 'ftypisom');
    assert.equal((await fetch(url.replace(/[0-9a-f]{40}/, '0'.repeat(40)))).status, 404);
  });
  await check('a shared news link carries the headline for WhatsApp', async () => {
    const news = [{ id: 'n1', title: 'Today <at> the "temple"', body: 'Abhishekam was done.', image: '', category: 'Temple News', date: '2026-12-31', author: 'Temple Office' }];
    assert.equal((await call('PUT', '/content/news', { data: news }, admin)).status, 200);
    const res = await fetch(base + '/share/news/n1');
    assert.equal(res.status, 200);
    const html = await res.text();
    assert(html.includes('content="Today &#60;at&#62; the &#34;temple&#34;"'), html);
    assert(html.includes('/news/n1'));
  });
  await check('only the founder can set a new admin password', async () => {
    assert.equal((await call('POST', '/auth/reset-admin', { password: 'admin-pass-1234', next: 'temporary-pass-1' }, admin)).status, 403);
    assert.equal((await call('POST', '/auth/reset-admin', { password: 'wrong', next: 'temporary-pass-1' }, founder)).status, 400);
    assert.equal((await call('POST', '/auth/reset-admin', { password: 'founder-pass-123', next: 'admin-pass-1234' }, founder)).status, 200);
    assert.equal((await call('GET', '/state', null, admin)).status, 401);
    admin = (await call('POST', '/auth/login', { username: 'admin', password: 'admin-pass-1234' })).body.token;
  });
  await check('changing the password ends old sessions', async () => {
    const next = (await call('POST', '/auth/password', { current: 'admin-pass-1234', next: 'admin-pass-new-99' }, admin)).body.token;
    assert.equal((await call('GET', '/funds', null, admin)).status, 401);
    assert.equal((await call('GET', '/funds', null, next)).status, 200);
  });
  await check('repeated wrong passwords lock the account', async () => {
    for (let i = 0; i < 5; i++) await call('POST', '/auth/login', { username: 'founder', password: 'nope' });
    assert.equal((await call('POST', '/auth/login', { username: 'founder', password: 'founder-pass-123' })).status, 429);
  });
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  api.kill();
  await server.stop();
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
console.log(failed ? 'FAILED' : `all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
