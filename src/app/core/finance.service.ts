import { Injectable, computed, inject } from '@angular/core';
import { serverMode } from './api';
import { AuthService } from './auth.service';
import { EVENT_FUND_ID, POOJA_FUND_ID, Donation, Expense, Fund, PaymentMethod, TaxDetails } from './models';
import { ContentService } from './content.service';
import { StoreService } from './store.service';
import { percentOf, sumBy, todayIso } from './utils';

export type ChoiceList = 'expenseCategories';

export interface FundSummary {
  fund: Fund;
  collections: number;
  spent: number;
  /** Still to be collected to reach the goal. */
  toCollect: number;
  balance: number;
  percent: number;
}

export interface ManualCollection {
  person?: string;
  mobile?: string;
  family: string; fundId: string; amount: number; method: PaymentMethod; date: string; reference: string;
  /** For an event sponsor's contribution. */
  eventId?: string; pooja?: string; poojaDate?: string;
  tax?: TaxDetails;
}

/** Every detail of a saved receipt as it should read. */
export interface Correction {
  donorName: string; family: string; mobile: string; method: PaymentMethod; reference: string; tax?: TaxDetails;
  lines: { id: string; date: string; fundId: string; amount: number; poojaDate?: string }[];
}

/** Donations, collections, expenses and fund balances. */
@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly store = inject(StoreService);
  private readonly content = inject(ContentService);
  private readonly auth = inject(AuthService);

  readonly donations = computed(() => this.store.state().donations);
  readonly expenses = computed(() => this.store.state().expenses);
  readonly registered = computed(() => this.donations().filter(d => d.status === 'Registered'));

  /** Balance = opening + collections + transfers in − expenses − transfers out. */
  readonly fundSummaries = computed<FundSummary[]>(() =>
    this.store.state().funds.map(fund => {
      const collections = sumBy(this.registered().filter(d => d.fundId === fund.id), d => d.amount);
      const spent = sumBy(this.expenses().filter(e => e.fundId === fund.id && e.status !== 'Rejected'), e => e.amount);
      return {
        fund, collections, spent, toCollect: Math.max(0, fund.goal - collections),
        balance: fund.opening + collections + fund.transfersIn - spent - fund.transfersOut,
        percent: percentOf(collections, fund.goal),
      };
    }));

  /** Funds open for donations and expenses. Pooja and event booking money is held apart from these. */
  readonly openFunds = computed(() => this.fundSummaries().filter(s => s.fund.id !== POOJA_FUND_ID && s.fund.id !== EVENT_FUND_ID));

  /** "Member · Family" when one person of a family gave, otherwise the family or donor name. */
  donorLabel(d: Donation): string {
    const show = (name: string) => this.content.tamilName(name, d.family || d.donorName);
    return d.donorName && d.family && d.donorName !== d.family ? `${show(d.donorName)} · ${show(d.family)}` : show(d.family || d.donorName);
  }

  /** Number to fill in for a donor: the member's own, else the family's, else the one used last time. */
  mobileFor(family: string, person: string): string {
    const name = family.trim().toLowerCase();
    if (!name) return '';
    const record = this.store.state().families.find(f => f.name.toLowerCase() === name);
    const own = person ? record?.people?.find(p => p.name.trim() === person)?.mobile : '';
    if (own || record?.mobile) return own || record!.mobile!;
    const earlier = [...this.donations()].reverse().find(d => d.mobile && d.family.toLowerCase() === name && (!person || d.donorName === person));
    return earlier?.mobile ?? '';
  }

  /** Donations to the temple funds only. Pooja and event bookings are not donations. */
  readonly gifts = computed(() => this.donations().filter(d => d.fundId !== POOJA_FUND_ID && d.fundId !== EVENT_FUND_ID));

  /** The fund's Tamil name, as the website shows it. */
  fundNameTa(id: string): string {
    const fund = this.store.state().funds.find(f => f.id === id);
    return fund?.nameTa || fund?.nameEn || '';
  }

  fundName(id: string): string {
    return this.store.state().funds.find(f => f.id === id)?.nameEn ?? '?';
  }

  // ---- donations ----
  async cancel(id: string, voidKind?: 'Deleted'): Promise<void> {
    if (serverMode()) {
      const row = await this.auth.request<Donation>('POST', `/donations/${encodeURIComponent(id)}/cancel`);
      this.store.patch({ donations: this.donations().map(d => d.id === id ? row : d) });
      return;
    }
    this.store.patch({ donations: this.donations().map(d => d.id === id ? { ...d, status: 'Cancelled' as const, voidKind, voidedOn: todayIso() } : d) });
    this.store.log('cancel-donation', id);
  }

  /** Every line of the receipt leaves the totals and stays in the records, marked deleted. */
  async deleteReceipt(receiptNo: string): Promise<void> {
    if (serverMode()) {
      const { items } = await this.auth.request<{ items: Donation[] }>('POST', `/receipts/${encodeURIComponent(receiptNo)}/delete`);
      this.store.patch({ donations: this.donations().map(d => items.find(i => i.id === d.id) ?? d) });
      return;
    }
    this.store.patch({ donations: this.donations().map(d => d.receiptNo === receiptNo && d.status === 'Registered' ? { ...d, status: 'Cancelled' as const, voidKind: 'Deleted' as const, voidedOn: todayIso() } : d) });
    this.store.log('delete-receipt', receiptNo);
  }

  /** An event payment entered on the wrong pooja goes to the right one, and the booking with it. */
  async move(id: string, eventId: string): Promise<void> {
    if (serverMode()) {
      await this.auth.request('POST', `/donations/${encodeURIComponent(id)}/move`, { eventId });
      await this.store.refresh(); // the server changed the payment and both poojas
      return;
    }
    const paid = this.donations().find(d => d.id === id), events = this.store.state().events, to = events.find(e => e.id === eventId);
    const family = this.store.state().families.find(f => f.name === paid?.family);
    if (!paid?.eventId || !to) return;
    const theirs = (s: string) => s.split('#')[0] === family?.id;
    const booked = events.find(e => e.id === paid.eventId)?.sponsorIds?.filter(theirs) ?? [];
    const more = this.donations().some(d => d.id !== id && d.eventId === paid.eventId && d.family === paid.family && d.status === 'Registered');
    this.store.patch({
      donations: this.donations().map(d => d.id === id ? { ...d, eventId, pooja: to.title, poojaDate: to.date } : d),
      events: !family ? events : events.map(e => e.id === eventId
        ? { ...e, status: 'Published' as const, sponsorIds: e.sponsorIds?.some(theirs) ? e.sponsorIds : [...(e.sponsorIds ?? []), ...(booked.length ? booked : [family.id])] }
        : e.id === paid.eventId && !more ? { ...e, sponsorIds: (e.sponsorIds ?? []).filter(s => !theirs(s)) } : e),
    });
    this.store.log('move-payment', `${paid.receiptNo} to ${to.title} ${to.date}`);
  }

  /** A receipt names a person, as a tax deduction needs: the one chosen, else the head of the family. */
  payerName(family: string, person?: string): string {
    const chosen = person?.trim();
    if (chosen && chosen !== family) return chosen;
    const name = family.trim().toLowerCase();
    return this.content.families().find(f => f.name.trim().toLowerCase() === name)?.member?.trim() || family;
  }

  /** A receipt already paid becomes a tax receipt: only the donor's tax details are set. */
  async setTax(receiptNo: string, tax: TaxDetails): Promise<void> {
    if (serverMode()) {
      const { items } = await this.auth.request<{ items: Donation[] }>('POST', `/receipts/${encodeURIComponent(receiptNo)}/tax`, tax);
      this.store.patch({ donations: this.donations().map(d => items.find(i => i.id === d.id) ?? d) });
      return;
    }
    this.store.patch({ donations: this.donations().map(d => d.receiptNo === receiptNo && d.status === 'Registered' ? { ...d, tax } : d) });
    this.store.log('tax-receipt', receiptNo);
  }

  /**
   * Corrects a saved receipt and returns its number. A different name, amount, date, fund or payment mode is never
   * written over: the old receipt stays in the records as Replaced and a new number is issued.
   */
  async correct(receiptNo: string, next: Correction): Promise<string> {
    const old = this.donations().filter(d => d.receiptNo === receiptNo && d.status === 'Registered');
    if (serverMode()) {
      const res = await this.auth.request<{ receiptNo: string; items: Donation[] }>('POST', `/receipts/${encodeURIComponent(receiptNo)}/correct`, next);
      const changed = new Map(res.items.map(i => [i.id, i]));
      const known = new Set(this.donations().map(d => d.id));
      this.store.patch({ donations: [...this.donations().map(d => changed.get(d.id) ?? d), ...res.items.filter(i => !known.has(i.id))] });
      if (res.receiptNo !== receiptNo) this.ensureFamily(next.family, next.donorName, next.mobile);
      return res.receiptNo;
    }
    const replace = this.replaces(receiptNo, next);
    const number = replace ? this.store.nextReceiptNo() : receiptNo;
    const { lines, ...shared } = next;
    const fixed = old.map(o => {
      const l = lines.find(x => x.id === o.id)!;
      return {
        ...o, ...shared, date: l.date, fundId: l.fundId, amount: l.amount, reference: next.reference || '—', tax: next.tax,
        ...(o.source === 'pooja' && l.poojaDate ? { poojaDate: l.poojaDate } : {}), receiptNo: number,
      };
    });
    if (replace) {
      const gone = this.donations().map(d => old.includes(d) ? { ...d, status: 'Cancelled' as const, voidKind: 'Replaced' as const, voidedOn: todayIso(), replacedBy: number } : d);
      this.store.patch({ donations: gone });
      for (const line of fixed) this.store.patch({ donations: [...this.donations(), { ...line, id: this.store.nextId('d') }] });
      this.ensureFamily(next.family, next.donorName, next.mobile);
    } else this.store.patch({ donations: this.donations().map(d => fixed.find(f => f.id === d.id) ?? d) });
    this.store.log('correct-receipt', replace ? `${receiptNo} replaced by ${number}` : `${receiptNo} details updated`);
    return number;
  }

  /** Whether these changes need a new receipt number. */
  replaces(receiptNo: string, next: Correction): boolean {
    return this.donations().filter(d => d.receiptNo === receiptNo && d.status === 'Registered').some(o => {
      const l = next.lines.find(x => x.id === o.id);
      return !l || next.donorName !== o.donorName || next.family !== o.family || next.method !== o.method || l.date !== o.date || l.fundId !== o.fundId || l.amount !== o.amount;
    });
  }

  async recordManual(input: ManualCollection): Promise<string> {
    if (serverMode()) {
      const receiptNo = await this.receive(
        { donorName: this.payerName(input.family, input.person), family: input.family, mobile: input.mobile ?? '', method: input.method, reference: input.reference, tax: input.tax },
        [{ date: input.date, fundId: input.fundId, amount: input.amount, eventId: input.eventId, pooja: input.pooja, poojaDate: input.poojaDate }]);
      this.ensureFamily(input.family, input.person || input.family, input.mobile);
      return receiptNo;
    }
    const receiptNo = this.store.nextReceiptNo();
    const donation: Donation = {
      id: this.store.nextId('d'), date: input.date, fundId: input.fundId, donorName: this.payerName(input.family, input.person), family: input.family,
      mobile: input.mobile ?? '', amount: input.amount, method: input.method, status: 'Registered',
      reference: input.reference || '—', receiptNo, tax: input.tax, source: input.fundId === POOJA_FUND_ID ? 'pooja' : 'manual',
      ...(input.eventId ? { eventId: input.eventId, pooja: input.pooja, poojaDate: input.poojaDate, payerSet: true } : {}),
    };
    this.store.patch({ donations: [...this.donations(), donation] });
    this.ensureFamily(input.family, input.person || input.family, input.mobile);
    this.store.log('manual-collection', `${receiptNo} ₹${input.amount} ${input.method}`);
    return receiptNo;
  }

  /** Booked poojas are money received into the Pooja bookings fund: one entry per pooja, all on one receipt. */
  async bookPoojas(who: { family: string; person?: string; mobile: string; method: PaymentMethod; tax?: TaxDetails }, items: { pooja: string; poojaDate: string; amount: number }[]): Promise<string> {
    if (serverMode()) {
      const receiptNo = await this.receive(
        { donorName: this.payerName(who.family, who.person), family: who.family, mobile: who.mobile, method: who.method, tax: who.tax },
        items.map(i => ({ date: todayIso(), fundId: POOJA_FUND_ID, ...i })));
      this.ensureFamily(who.family, who.person || who.family, who.mobile);
      return receiptNo;
    }
    const receiptNo = this.store.nextReceiptNo();
    const { person, ...shared } = who;
    for (const item of items) {
      const booking: Donation = {
        ...shared, ...item, id: this.store.nextId('d'), date: todayIso(), fundId: POOJA_FUND_ID, donorName: this.payerName(who.family, person),
        status: 'Registered', reference: '—', receiptNo, source: 'pooja',
      };
      this.store.patch({ donations: [...this.donations(), booking] });
    }
    this.ensureFamily(who.family, person || who.family, who.mobile);
    this.store.log('pooja-booking', `${receiptNo} ${items.map(i => `${i.pooja} on ${i.poojaDate} ₹${i.amount}`).join('; ')}`);
    return receiptNo;
  }

  /** Money received, recorded by the server: it gives the receipt number, and nothing can change it later. */
  private async receive(who: object, lines: object[]): Promise<string> {
    const { receiptNo, items } = await this.auth.request<{ receiptNo: string; items: Donation[] }>('POST', '/receipts', { ...who, lines });
    this.store.patch({ donations: [...this.donations(), ...items] });
    return receiptNo;
  }

  // ---- expenses ----
  addExpense(input: Omit<Expense, 'id' | 'status' | 'createdBy'>): void {
    const expense: Expense = {
      ...input, id: this.store.nextId('x'), status: 'Approved', createdBy: this.auth.username(),
    };
    this.store.patch({ expenses: [...this.expenses(), expense] });
    this.store.log('expense-add', `${expense.category} ₹${expense.amount}`);
  }

  // ---- expense form choices ----
  readonly expenseCategories = computed(() => this.store.state().expenseCategories);

  /** Returns false when the name is empty or already listed. */
  addChoice(list: ChoiceList, name: string): boolean {
    const value = name.trim();
    const current = this.store.state()[list];
    if (!value || current.some(x => x.toLowerCase() === value.toLowerCase())) return false;
    this.store.patch({ [list]: [...current, value] });
    this.store.log('add-choice', `${list}: ${value}`);
    return true;
  }

  /** Past expenses keep their text; the name is only taken off the dropdown. */
  removeChoice(list: ChoiceList, name: string): void {
    this.store.patch({ [list]: this.store.state()[list].filter(x => x !== name) });
    this.store.log('remove-choice', `${list}: ${name}`);
  }

  // ---- funds ----
  saveFund(fund: Omit<Fund, 'id' | 'image'> & { id?: string }): void {
    const funds = this.store.state().funds;
    const next = fund.id
      ? funds.map(f => f.id === fund.id ? { ...f, ...fund, id: f.id } : f)
      : [...funds, { ...fund, id: this.store.nextId('f'), image: 'images/fund-general.jpg' }];
    this.store.patch({ funds: next });
    this.store.log('save-fund', fund.nameEn);
  }

  private ensureFamily(family: string, member: string, mobile?: string): void {
    const name = family.trim();
    const families = this.store.state().families;
    if (!name || families.some(f => f.name.toLowerCase() === name.toLowerCase())) return;
    this.store.patch({
      families: [...families, { id: this.store.nextId('m'), name, member, mobile, year: new Date().getFullYear(), consent: false }],
    });
  }
}
