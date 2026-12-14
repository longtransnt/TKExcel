import { BANKS, formatValue } from "./banks.js";

// Dates are compared as yyyymmdd numbers so the result does not depend on the
// browser's timezone.
const toKey = (year, month, day) => year * 10000 + month * 100 + day;

// "yyyy-mm-dd" (value of <input type="date">)
export const keyFromInputDate = (value) => {
  const [year, month, day] = String(value).split("-").map(Number);
  return toKey(year, month, day);
};

// "mm/dd/yyyy" (the dateForFilter produced by the bank parsers)
export const keyFromFilterDate = (value) => {
  const [month, day, year] = String(value).split("/").map(Number);
  return toKey(year, month, day);
};

// Turns the raw sheet rows into transactions inside [startDate, endDate].
// An empty endDate means "same day as startDate".
export function parseStatement(allRows, bankKey, { startDate, endDate }) {
  const bank = BANKS[bankKey];
  if (!bank) return [];

  const start = keyFromInputDate(startDate);
  const end = keyFromInputDate(endDate || startDate);

  const transactions = [];
  allRows.slice(bank.skipRows).forEach((row, rowIndex) => {
    const transaction = bank.parse(row);
    if (!transaction) return;

    const key = keyFromFilterDate(transaction.dateForFilter);
    if (!(start <= key && key <= end)) return;

    transactions.push({
      ...transaction,
      // Stable row key; the optional override is kept apart from the default.
      rowId: `${bankKey}-${rowIndex}`,
      category: "",
      numeric_value_default: transaction.numeric_value,
      numeric_value_override: "",
    });
  });
  return transactions;
}

// type: "" (all) | "Add" (money in) | anything else (money out)
export function filterTransactions(data, { type, input, ignored }) {
  const keyword = input.toLowerCase();
  const ignoredKeyword = ignored.toLowerCase();

  return data.filter((transaction) => {
    if (type === "Add" && !(transaction.real_value >= 0)) return false;
    if (type !== "" && type !== "Add" && !(transaction.real_value < 0)) {
      return false;
    }

    const content = (transaction.content || "").toLowerCase();
    if (keyword !== "" && !content.includes(keyword)) return false;
    if (ignoredKeyword !== "" && content.includes(ignoredKeyword)) return false;
    return true;
  });
}

// Totals come from the original bank amounts; the "numeric" total only counts
// income rows (it honours per-row overrides).
export function summarize(transactions) {
  let add = 0;
  let expense = 0;
  let numericTotal = 0;

  transactions.forEach((transaction) => {
    if (transaction.real_value > 0) {
      add += transaction.real_value;
      numericTotal += Number(transaction.numeric_value) || 0;
    } else {
      expense += transaction.real_value;
    }
  });

  return { add, expense, numericTotal };
}

// ---- Importing a file written by the Export button -----------------------

const asText = (value) =>
  value === undefined || value === null ? "" : String(value);

const toNumber = (value, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const CATEGORIES = ["Whole", "Partial"];

// Columns every exported file has (see parseStatement for how they are made).
const REQUIRED_COLUMNS = ["rowId", "real_value", "date", "content"];

// Turns the rows of an exported file (XLSX.utils.sheet_to_json) back into
// transactions, keeping the category and the amount override that were set
// during the review. Returns { transactions, skipped, error } where error is
// "empty" or "format" when the file cannot be used.
export function restoreTransactions(rows) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return { transactions: [], skipped: 0, error: "empty" };

  const columns = new Set();
  list.forEach((row) => Object.keys(row).forEach((key) => columns.add(key)));
  if (!REQUIRED_COLUMNS.every((key) => columns.has(key))) {
    return { transactions: [], skipped: 0, error: "format" };
  }

  const usedIds = new Set();
  const transactions = [];
  let skipped = 0;

  list.forEach((row, index) => {
    const real = toNumber(row.real_value, null);
    if (real === null) {
      skipped += 1;
      return;
    }

    let rowId = asText(row.rowId) || `import-${index}`;
    if (usedIds.has(rowId)) rowId = `${rowId}-dup${index}`;
    usedIds.add(rowId);

    const defaultValue = toNumber(row.numeric_value_default, real);
    const overrideText = asText(row.numeric_value_override).trim();
    const hasOverride = overrideText !== "" && Number.isFinite(Number(overrideText));

    transactions.push({
      ...row,
      rowId,
      date: asText(row.date),
      dateForFilter: asText(row.dateForFilter),
      content: asText(row.content),
      real_value: real,
      value: asText(row.value) || formatValue(real),
      category: CATEGORIES.includes(row.category) ? row.category : "",
      numeric_value_default: defaultValue,
      numeric_value_override: hasOverride ? overrideText : "",
      numeric_value: hasOverride ? Number(overrideText) : defaultValue,
    });
  });

  return { transactions, skipped, error: null };
}

// rowId looks like "ACB-12"; returns "ACB" when that is a known bank.
export function bankFromTransactions(transactions) {
  const prefix = asText(transactions[0]?.rowId).split("-")[0];
  return BANKS[prefix] ? prefix : "";
}
