# Temple website + admin (Angular 20, DEMO)

Sri Raj Meenambigai Udanurai Sri Raj Lingeshwarar Aalayam, Alanganallur, Madurai District.
Front-end only: all data is DEMO sample data kept in the browser database (IndexedDB, `templeDB`). No backend, payments, email or SMS.

## Run
```bash
npm install
npm start          # http://localhost:4200
npm run build      # output in dist/temple-app/browser (serve with any static server)
```
Public site: `#/`   Admin: `#/admin`  (founder / demo123 – full access, admin / demo123 – (no audit log))

## Structure
```
src/app/
  core/      models, sample-data (one place to replace), StoreService (state), idb.ts (IndexedDB),
             FinanceService, ContentService, AuthService, ui services
  shared/    photo, field (label + error), section-heading, reveal directive, modal host, pipes
  public/    one component per website section + dialogs (lightbox, news, search, credits, donor details)
  admin/     login, shell, and one component per admin screen
src/styles/  design tokens, base, shared components, public site, admin
public/images/  open-licensed photographs (see src/app/core/credits.json, shown in the footer "Photo credits")
```

## Notes
* Storage key `templeUiPrototype` (versioned). "Reset demo data" in the admin restores the sample data.
* Donations are an internal office process (Admin → Donations / Add donation); the public site has no donate or payment option. `StoreService.persist` is where an API call would go.
* Photos: Wikimedia Commons, CC0 / CC BY / CC BY-SA – attribution in credits.json. Swap files in `public/images` keeping the names.
* Theme: maroon #6E1F2B, red #C93A3E, cream #FBF5F0, ink #2B1D1F, gold #E8A33D. No blue in the UI.
