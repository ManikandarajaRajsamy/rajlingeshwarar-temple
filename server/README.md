# Temple API (NestJS + PostgreSQL)

The server for the temple website and admin portal.

The web app uses it only when `public/config.json` names it (`{ "apiUrl": "http://localhost:3000/api" }`).
With an empty `apiUrl`, as committed, the app keeps everything in the browser as before.

## Run it on your computer
    npm install
    npm run db            # first terminal: a local PostgreSQL, installed by npm
    cp .env.example .env  # fill in JWT_SECRET and the two passwords
    npm run build && npm start

Then set `apiUrl` as above and start the web app (`npm start` in the folder above). Do not commit that change.

`npm test` builds, starts a throwaway database and checks sign-in, privacy, money rules, receipt links and pictures.

## API (all under /api)
| Call | Who | What |
|---|---|---|
| `POST auth/login`, `GET auth/me`, `POST auth/password` | anyone / signed in | sign-in; five wrong passwords lock for five minutes |
| `POST auth/reset-admin` | founder | new password for the admin |
| `GET public/site`, `POST public/enquiries`, `POST public/newsletter` | anyone | website content without private donor detail |
| `GET public/receipts/:code` | anyone with the signed link | the receipt, and the PDF lock for the donor's mobile number |
| `GET files/:name` | anyone with the address | pictures |
| `GET state`, `POST sync` | signed in | what the admin screens load and save |
| `GET funds`, `GET donations`, `POST receipts` | signed in | money received; no edit, no delete |
| `POST donations/:id/cancel` | signed in | pooja bookings only, kept and marked |
| `GET/POST expenses` | signed in | a recorded expense is not rewritten |
| `GET/POST/PUT families`, `events`; `DELETE events/:id` | signed in | an event with money cannot be deleted |
| `GET/PUT content/:key`, `GET enquiries` | signed in | temple profile, page wording, news, gallery, ... |
| `GET audit`, `POST import` | founder | `import` takes the app's backup file, while there are no donors or payments |

## Low-cost AWS server
Not yet tried: Docker is not installed on the development computer.

1. Create one small Linux server (Lightsail or EC2, 1 GB memory or more) with a fixed IP address. Open ports 80 and 443; limit SSH to your own address.
2. Point a domain name at that IP. HTTPS needs a domain.
3. Build the website on your computer, in the folder above this one: `npx ng build --output-path server/deploy/site`
4. Install Docker with the Compose plugin on the server and copy this `server` folder to it (without `node_modules`, `.env` or `data`).
5. `cp deploy/env.example deploy/.env`, fill it in, then `cd deploy && docker compose up -d --build`.
6. Sign in as founder, choose **Restore backup** and pick `deploy/seed.json`: the default pages, events, news, trustees and funds, with no donor or money records. (To bring browser data instead, pick the file downloaded from that version.) Do this before entering anything.
7. Remove FOUNDER_PASSWORD and ADMIN_PASSWORD from `.env`.
8. Schedule `deploy/backup.sh` daily and copy the backups somewhere else.

## Three servers instead (web, API, database)
Files are in `deploy/split/`; not yet tried with Docker. Create three Lightsail servers in the same Region (database 1 GB, API 1 GB, web 0.5 GB).
Open 80 and 443 on the web server only, and SSH on all three from your own address. Put a filled-in copy of `env.example` on each as `.env`.
Start in this order: `db.yml`, then `api.yml`, then `web.yml`. Point the domain at the web server, and schedule the two backup scripts.

## AWS with S3, CloudFront and one EC2 server (deploy/aws/)
Website on S3 + CloudFront; API and PostgreSQL as two containers on one EC2 t4g.micro. No Lightsail. Not yet run on AWS.

1. Put settings in SSM Parameter Store as SecureString under `/temple/prod/`: DB_PASSWORD (letters and digits), JWT_SECRET, FOUNDER_PASSWORD, ADMIN_PASSWORD, ORIGIN_SECRET, CORS_ORIGINS, PUBLIC_URL.
2. `aws cloudformation deploy --stack-name temple-prod --template-file deploy/aws/stack.yml --capabilities CAPABILITY_IAM --parameter-overrides VpcId=... SubnetId=... CloudFrontPrefixList=... OriginSecret=... BudgetEmail=...`
3. Set CORS_ORIGINS and PUBLIC_URL to the PublicUrl output, then `sh deploy/aws/publish.sh <profile>`.
4. Domain: request a certificate in us-east-1 for the name and www, redeploy with CertificateArn, point DNS at CloudFront, and change the two settings to https://srirajlingeshwarar.com.
The other folders under deploy/ are the earlier one-server and three-server designs.

## Things to know
- If two people change the same donor, event or page text at once, the later save wins.
- A picture can be opened by anyone who has its exact address; the address cannot be guessed.
- Receipt links sent from the browser version keep working only on that site; the server site accepts only its own signed links.
- Forgotten founder password: run `delete from users;` in the database, set both passwords in `.env` again and restart.
