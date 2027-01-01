# Wallet Tracker

Offline-first na wallet/expense tracker para sa phone o computer. React + Vite + Dexie (IndexedDB), PWA kaya pwede kang mag-add sa home screen at gamit kahit offline.

Data ay nasa browser lang — walang cloud, walang account.

## Setup sa computer

Kailangan: Node 18+ (mas maganda ang Node 20+/22+).

```bash
cd wallet-tracker
npm install
npm run dev
```

Buksan: http://localhost:5173

Kung ito ang machine na ito, naka-run na po: http://localhost:5173

### Sa phone (same Wi-Fi)

```bash
npm run dev:host
```

Litanin ang IP address ng computer (`ipconfig` sa Windows, `ifconfig`/`ip addr` sa Mac/Linux), tapos buksan sa phone ang `http://IP-NG-COMPUTER:5173` (hal. `http://192.168.1.10:5173`).

Paalala: sa LAN na HTTP, mabubuo ang app at makakapasok ang data, pero ang full PWA install/offline ay kailangan HTTPS o localhost. Para iyon, i-deploy ang `dist/` sa Vercel/Netlify at i-add to Home screen.

## Production build / PWA

```bash
npm run build
npm run preview
```

Ang `dist/` ang ilalagay sa Vercel/Netlify (Vite preset). Pagkatapos magsi-address sa phone, i-add sa Home screen. Para sa offline test: DevTools > Network > Offline, then reload.

Kung test sa production build sa computer: `npm run preview` (default port 4173), at i-check ang same features.

## Dashboard / Analytics

Ang Home ay ang dashboard:

- **Safe to spend** sa itaas: total minus bills/utang na due bago ang payday.
- **Stats buwan**: In, Out, at Net.
- **Due soon**: bill/utang na bago ang payday, na may Pay/Delete (kapag may due lang).
- **Analytics** card (laging nakikita kapag may transactions):
  - **Top day**: ang araw na may pinakamalaking gasto sa napiling panahon, ang amount, top category, at bilang ng transaksyon.
  - **Gasto kada araw**: bar chart ng 7 o 30 araw; ang pinakamalaking araw ay nakalagay sa ginto. I-toggle ang 7 d / 30 d.
  - **By category**: donut chart ng gastos ngayong buwan ayon sa kategorya, may legend at percent.
- **Recent**: nasa pinaka-baba ng dashboard; ang pinaka-huling 5 transaksyon na may Edit/Delete, at pwedeng i-hide/show.
- Ang data ay nasa browser lang; walang cloud sync.

## Settings

Ang Settings tab ay namahala ng lahat ng management:

- **Payday / next sahod** — date na ginagamit sa safe-to-spend; kung past, awtomatikong roll forward.
- **Mga wallet** — idagdag (may simula sa balance), rename, at burahin. Hindi mabura ang wallet na may transaksyon/template ("may history").
- **Budgets kada buwan** — limit kada expense category, progress bar, pwede pa/sobra, update, at burahin.
- **Data at backup** — Export JSON/CSV, Import JSON (papalitan ang lahat), at **Erase lahat ng data** (two-step confirm; bagong 4 wallets na zero).
- **Tungkol** — bersyon, **Check for updates**, **Version history** (buong changelog), at paano naka-store ang data.

## Version history at update review

- Ang app ay may **changelog** sa `src/changelog.json` (pinaka-bago sa taas). Ang `APP_VERSION` ay galing dito.
- Kapag may bagong deploy, hindi awtomatikong nag-reload ang app. Lalabas ang **"Update available"** modal na may release notes mula sa `/changelog.json`, at may dalawang choice:
  - **Update now** — i-a-activate ang bagong service worker at mag-reload sa bagong version.
  - **Update later** — magsasara ang modal; may maliit na banner sa baba ("New version available · Review update") na pwedeng i-tap anytime.
- Pagkatapos mag-update, may **"What's new"** modal isang beses para sa bagong version.
- Sa Settings > About, may **Check for updates** (manual check) at **Version history** (list ng lahat ng releases).
- Ang update check ay automatic tuwing bubukas ang app, kada ~30 minuto, at kapag bumabalik sa tab (throttled ~5 min).
- Paalala: ang mga naka-1.2.0 pababa ay auto-update pa rin papunta sa 1.3.0 (dating autoUpdate config). Ang Update now / Update later prompt ay active simula 1.3.0 pataas.

Ang Add, Bills, at History tabs ay para sa transaksyon at bills/utang; ang Settings ay para sa management at data.

## Ano ang naidagdag

- **Dashboard analytics**: top-day card, 7/30-araw na daily bar chart, category donut, per-wallet table, at buwanang stats.
- **Settings tab** na naglalaman ng payday, wallet manager, budgets, data/backup, at erase-all.
- **Graphs** na walang external chart library: CSS/SVG bar chart at conic-gradient donut; responsive sa mobile.
- **Wallet manager**: idagdag, rename, burahin; hindi mabura ang wallet na may history.
- **Payment modal** para sa bills at utang (dating `prompt()`); may natitira/hulog na display at max limit.
- **Bills at utang**: add, pay, overdue, remaining. Ang bill ay awtomatikong umuulit kada buwan (same day, na-clamp sa Feb 28/etc.). Ang utang ay may monthly hulog at next due.
- **Utang rollover**: kung magbayad ng dalawang hulog sa isang bayad (hal. 5000 na 3000/month), ang sobra ay nire-apply sa kasunod na hulog at adyantuh ang due date.
- **Budgets kada kategorya** (monthly): progress bar, pwede pa/sobra, update at burahin.
- **CSV export** at **JSON backup** (lahat ng tables, kasama ang budgets); synchronous JSON download para hindi ma-block.
- **Import JSON** (papalitan ang lahat ng data; may confirm) at backward-compat para sa lumang backup na wala ang budgets.
- **Balance adjust**: i-tap ang wallet, ilagay ang tunay na balanse; binabago ang opening balance, hindi ghost transaction.
- **Payday rollover** at **duplicate submit guard**.
- **Erase all** sa Settings: clears wallets/transactions/templates/bills/debts/budgets, reseeds ang 4 default wallets, at clears localStorage.
- **UI cleanup**: cards, stats, analytics, settings sections, icon nav, empty states, at responsive mobile layout.

## Mga dapat check (test checklist)

1. **Add expense**: Add > 250, Food, "Lunch" > Save. Cash ay -250, "Gasto buwan" 250, nasa Recent/History.
1b. **Categories**: sa Add, Expense lang ang makikita sa category list (Food, Transport, Mobile Load, School, Bills, Debt, Other). Pag Income, Salary / Allowance / Other lang. Sa Settings > Budgets, expense categories lang din.
2. **Income at transfer**: magdagdag ng income (hal. 1000 Sahod) at transfer GCash <- Cash. Check ang balances at ang transfer ay hindi double-counted.
3. **Edit**: History > Edit sa Lunch, palitan ang 250 sa 350, Update. Check ang History/analytics.
4. **Delete**: History > Delete isang transaction. Kung linked bill/debt payment, mabura lang kung pinaka-huling bayad; kung may bayad pang kasunod, hindi ang Delete button.
5. **Balance adjust**: i-tap ang wallet, ilagay ang tunay na balanse. Check na nagbago ang wallet total, hindi nagdagdag ng transaction sa Recent.
6. **Bill**: Add PLDT 1500, due next month. Check ang nakalaan sa header at "Due soon". Pay 1500. Check ang due date ay +1 buwan at may bagong Bills expense. I-delete ang payment at i-check na bumalik ang due date (kung pinaka-huli).
7. **Utang (key fix)**: Add Shopee 10000 total, 3000/month, due 2027-02-01. Pay 5000 sa isang modal. Inexpect: due 2027-03-01, amount due 1000 (hindi 3000), kulang 5000. Try i-pay 6000 — dapat block na "Sobra".
8. **Budgets**: Settings > Budgets kada buwan > Pagkain 5000. Mag-add ng 4800 Pagkain ("Palengke"). Check "Sobra 50" at 5050/5000. I-update ang budget sa 4000 — dapat mag-update, hindi duplicate. Burahin ang budget.
9. **Analytics**: magdagdag ng gastos sa iba-ibang araw (hal. 5000 Today, 2000 Yesterday, 8000 6 days ago, 20000 29 days ago). Check ang "Pinakamalaking gasto" (7 d = 8000; 30 d = 20000), ang daily bar chart (7/30 columns, ginto ang max), at ang donut kung saan nagagastos. I-toggle 7 d/30 d at i-verify ang top day.
10. **Wallets**: Settings > Mga wallet > idagdag "Revolut" 500; check lumitaw at nilaki ang total. Rename sa "Revolut PH". Burahin ang walang-history na wallet (hal. Bank). Try burahin ang Cash — dapat "may history" at walang Delete.
11. **Backup/restore**: Settings > Data at backup > Export JSON; buksan ang file at check na may `wallets`, `transactions`, `bills`, `debts`, `budgets`. Export CSV at buksan sa spreadsheet (date,type,wallet,category,note,amount,fee). To test restore: clear site data, reload (4 wallets, 0), Import > piliin ang JSON, at check na nadagdag ang lahat.
12. **Payday**: Settings > Payday, itago sa past date (hal. 2026-12-01). Dapat magbalik sa next month na may ganoong date. Check ang header at ang nakalaan.
13. **Erase all**: Settings > Data at backup > Erase lahat ng data > Kluturin lahat. Dapat maging 4 wallets na zero, 0 transactions/bills/debts/budgets, at ₱0.00 ang header. (I-backup muna kung gusto mo ng data.)
14. **PWA/offline**: `npm run build && npm run preview`, i-open, i-install sa phone (o DevTools > Application > Service Workers), offline reload, at check na bukas at may data.
15. **Mobile layout**: sa phone o narrow window, check ang bottom nav (5 tabs), modal, settings sections, at na hindi nag-overflow.
16. **History filters**: search, type filter, wallet filter, period filter; check ang bilang at ang rows. Ang backup/import ay nasa Settings na, hindi sa History.
17. **Update prompt**: `npm run build && npm run preview`, i-open. Habang bukas, i-edit ang isang entry sa `src/changelog.json` (o ibang UI text), i-run ulit ang `npm run build`, tapos i-reload/i-wait ang preview: dapat lumabas ang "Update available" modal na may notes. Test ang **Update later** (banner) at **Update now** (reload + "What's new" modal). Pwede rin i-check ang Settings > About > Check for updates / Version history.

## Mga dapat malaman / limits

- **Data per browser/device/origin.** `localhost:5173` at deployed URL ay magkahiwalay. Mag-export ng backup palagi, lalo na pagbabagong ng device o browser.
- **Walang cloud sync, notifications, o multi-currency.** PHP lang.
- **Walang edit UI sa bills/debts.** Delete at magdagdag muli. Ang mga naunang bayad ay nananahin sa History; hindi namin binabura sa pag-delete ng bill/debt.
- **Negative wallet balance ay posible** (hindi may overdraft check). Tignan ang balances at safe-to-spend.
- **Budgets ay monthly per category**, walang rollover at walang per-wallet limits.
- **Safe to spend** = total minus bills/utang na due bago ang choosen payday. Hindi ito total ng gasto ng buwan.
- **Ang "due" sa utang** ay ang natitirang bahagi ng kasalukuyang hulog, hindi buong natitirang utang. Ang "kulang" sa text ay buong natitirang utang.
- **Erase all** ay nasa Settings > Data at backup; may two-step confirm at hindi maibabalik. Kasama dito ang wallets, transactions, templates, bills, debts, at budgets; mag-reseed ng 4 default wallets na zero. Alternative: clear site data / IndexedDB.
- Ang PWA install/offline sa LAN na HTTP ay limitado; para sa full experience, i-deploy sa HTTPS.

## Files

- `src/main.tsx` — app shell, Add/Bills/History, analytics data, handlers, modals
- `src/SettingsSection.tsx` — Settings screen (payday, wallets, budgets, data/erase, about/updates)
- `src/Charts.tsx` — daily bar chart (7/30) at category donut
- `src/CalendarSection.tsx` — calendar view
- `src/categories.ts` — expense/income category lists at colors
- `src/changelog.json` — release notes / version history (single source of truth)
- `src/changelog.ts` — changelog helpers (`APP_VERSION`, `changesSince`, dates)
- `src/useAppUpdate.ts` — PWA update detection, review info, check-for-updates
- `src/UpdatePrompt.tsx` — update banner, review modal, What's new modal, offline toast
- `src/ChangelogView.tsx` — shared changelog list (modal at Settings)
- `src/Modal.tsx` — shared modal (Escape key, focus management)
- `src/db.ts` — Dexie schema, business logic, resetAll, CSV/backup helpers
- `src/styles.css` — styling (mobile-first)
- `public/icon-*.png` — PWA icons
- `dist/` — production build (gitignored)

Version 1.3.0 — update review (Update now / Update later), version history at Check for updates sa Settings, hiwalay na expense/income categories, segmented type selector, inline errors, toast feedback, at tap-target/empty-state polish.