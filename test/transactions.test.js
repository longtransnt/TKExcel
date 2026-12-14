import { test } from "node:test";
import assert from "node:assert/strict";
import { BANKS } from "../src/banks.js";
import {
  filterTransactions,
  keyFromFilterDate,
  keyFromInputDate,
  parseStatement,
  summarize,
} from "../src/transactions.js";

// All rows below are made-up. Never put real statement data in tests.
const header = (bank) => Array.from({ length: BANKS[bank].skipRows }, () => ["header"]);

const range = { startDate: "2026-12-14", endDate: "2026-12-14" };

test("VCB: credit is positive, debit is negative, non-numbered rows are skipped", () => {
  const rows = [
    ...header("VCB"),
    [, 1, "14/12/2026\n10:00:00", "", "1,500,000", "", "NHAN TIEN N12345678901"],
    [, 2, "14/12/2026\n11:00:00", "200,000", "", "", "CHUYEN TIEN"],
    [, "Tong cong", "", "", "", "", ""],
  ];
  const result = parseStatement(rows, "VCB", range);
  assert.equal(result.length, 2);
  assert.equal(result[0].real_value, 1500000);
  assert.equal(result[0].value, "1,500,000");
  assert.equal(result[0].date, "14/12/2026");
  assert.equal(result[1].real_value, -200000);
  assert.equal(result[0].rowId, "VCB-0");
  assert.equal(result[1].numeric_value_default, -200000);
});

test("TCB: reads date, content and both amount columns", () => {
  const rows = [
    ...header("TCB"),
    ["14/12/2026 09:30", "ND A", "ID1", "", "2,000,000"],
    ["14/12/2026 09:45", "ND B", "ID2", "500,000", ""],
  ];
  const [income, expense] = parseStatement(rows, "TCB", range);
  assert.equal(income.real_value, 2000000);
  assert.equal(income.content, "ND A");
  assert.equal(expense.real_value, -500000);
});

test("ACB: dots are thousands separators; blank cells count as empty", () => {
  const rows = [
    ...header("ACB"),
    [1, "14/12/2026 08:00", "", "ND IN", "", "1.250.000"],
    [2, "14/12/2026 08:05", "", "ND OUT", "300.000", undefined],
  ];
  const [income, expense] = parseStatement(rows, "ACB", range);
  assert.equal(income.real_value, 1250000);
  assert.equal(expense.real_value, -300000);
  assert.equal(income.id, 1);
});

test("VTB: single-cell rows are skipped and the name column is optional", () => {
  const rows = [
    ...header("VTB"),
    ["footer only"],
    [1, "14/12/2026 07:00", "ND", "750,000", "", "", "", "", "NGUYEN VAN A"],
    [2, "14/12/2026 07:10", "ND2", "100,000"],
  ];
  const result = parseStatement(rows, "VTB", range);
  assert.equal(result.length, 2);
  assert.equal(result[0].real_value, 750000);
  assert.equal(result[0].name, "NGUYEN VAN A");
  assert.equal(result[1].name, "");
});

test("unknown bank returns nothing", () => {
  assert.deepEqual(parseStatement([["x"]], "", range), []);
});

test("date range is inclusive and an empty end date means the start day", () => {
  const rows = [
    ...header("TCB"),
    ["13/12/2026 23:59", "before", "1", "", "1"],
    ["14/12/2026 00:00", "start", "2", "", "1"],
    ["15/12/2026 23:59", "end", "3", "", "1"],
    ["16/12/2026 00:00", "after", "4", "", "1"],
  ];
  const wide = parseStatement(rows, "TCB", {
    startDate: "2026-12-14",
    endDate: "2026-12-15",
  });
  assert.deepEqual(wide.map((t) => t.content), ["start", "end"]);

  const oneDay = parseStatement(rows, "TCB", {
    startDate: "2026-12-14",
    endDate: "",
  });
  assert.deepEqual(oneDay.map((t) => t.content), ["start"]);
});

test("no start date selects nothing", () => {
  const rows = [...header("TCB"), ["14/12/2026 09:30", "x", "1", "", "1"]];
  assert.deepEqual(parseStatement(rows, "TCB", { startDate: "", endDate: "" }), []);
});

test("date keys compare by calendar day", () => {
  assert.equal(keyFromInputDate("2026-12-14"), 20261214);
  assert.equal(keyFromFilterDate("12/14/2026"), 20261214);
  assert.ok(Number.isNaN(keyFromInputDate("")));
});

const sample = [
  { real_value: 1000, numeric_value: 400, content: "Alice rent" },
  { real_value: -250, numeric_value: -250, content: "Fee" },
  { real_value: 500, numeric_value: 500, content: "Bob rent" },
];

test("filterTransactions: type, keyword and ignored keyword combine", () => {
  const f = (opts) =>
    filterTransactions(sample, { type: "", input: "", ignored: "", ...opts });
  assert.equal(f({}).length, 3);
  assert.equal(f({ type: "Add" }).length, 2);
  assert.equal(f({ type: "Exp" }).length, 1);
  assert.equal(f({ input: "RENT" }).length, 2);
  assert.equal(f({ ignored: "bob" }).length, 2);
  assert.equal(f({ input: "rent", ignored: "alice" })[0].content, "Bob rent");
});

test("summarize: numeric total only counts income and honours overrides", () => {
  assert.deepEqual(summarize(sample), {
    add: 1500,
    expense: -250,
    numericTotal: 900,
  });
  assert.deepEqual(summarize([]), { add: 0, expense: 0, numericTotal: 0 });
});
