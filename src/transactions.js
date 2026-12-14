import { BANKS } from "./banks.js";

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
