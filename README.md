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

## Reviewing in several sessions

1. Import a bank statement, pick the date range, mark transactions (Whole /
   Partial, optional amount) and press the download button.
2. Later, use **"Tiếp tục kiểm: nhập lại file đã xuất"** and choose that
   exported file. The list, categories and amount overrides come back and the
   bank is selected automatically. This replaces the current list.

Only the rows that were visible (after the keyword and type filters) are
written by the export, so clear the filters before exporting if you want all
rows in the file.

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
