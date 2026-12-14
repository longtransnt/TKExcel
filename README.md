# TKExcel

Browse and check bank-account transactions from exported statements
(ACB, VietinBank, Vietcombank, Techcombank). Everything runs in the browser:
the statement file is read locally and never uploaded.

## Run

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm test         # parser and filter tests (node:test, no extra install)
npm run lint
```

Docker (static build served by nginx):

```bash
docker build -t tkexcel .
docker run --rm -p 8080:80 tkexcel   # http://localhost:8080
```

## Layout

- `src/banks.js`: one entry per bank (label, header rows to skip, row parser).
  To add a bank, add a parser and an entry in `BANKS`; the dropdown updates itself.
- `src/transactions.js`: parse a statement, filter, and total (pure functions).
- `src/IncomeView.jsx`, `src/FilteredList.jsx`: the UI.
- `scripts/apps-script/checkSheets.gs`: Google Apps Script for checking the
  accounting and pawn books. Not part of the web app. Set the spreadsheet IDs
  as Script Properties (see the header of the file).

## Privacy

`*.xlsx`, `*.xls` and `*.csv` are git-ignored so a real statement is not
committed by accident. Use made-up rows in tests.
