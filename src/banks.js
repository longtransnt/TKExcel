// Per-bank statement layouts.
//
// Every parser receives one row as returned by
// XLSX.utils.sheet_to_json(sheet, { header: 1 }) (an array of cells, with the
// statement header rows already removed) and returns a normalised transaction,
// or null when the row is not a transaction. Column numbers are 0-based.
//
// To support a new bank: add a parser below and one entry to BANKS. The
// dropdown in the UI and the header-row skipping both read from BANKS.

export const formatValue = (num) => Number(num).toLocaleString("en-US");

// Cells can be undefined (blank), numbers or strings; always work with text.
const text = (cell) => (cell === undefined || cell === null ? "" : String(cell));

// "dd/mm/yyyy" -> "mm/dd/yyyy" (the order the date filter expects).
const toFilterDate = (datePart) => {
  const [day, month, year] = datePart.split("/");
  return `${month}/${day}/${year}`;
};

// Credit (money in) is positive. When the credit cell is empty the amount is
// read from the debit column and made negative.
const readAmount = (row, { credit, debit, thousands }) => {
  // Numeric cells are used as they are; stripping "." from 13022.8 would
  // turn it into 130228. Only text cells carry thousands separators.
  const parse = (cell) =>
    typeof cell === "number"
      ? cell
      : parseFloat(text(cell).replaceAll(thousands, ""));
  return text(row[credit]) === "" ? -1 * parse(row[debit]) : parse(row[credit]);
};

const build = ({ id, date, filterDate, content, real, ...extra }) => ({
  id,
  dateForFilter: filterDate,
  value: formatValue(real),
  date,
  content,
  real_value: real,
  numeric_value: real,
  ...extra,
});

const parseVcb = (row) => {
  if (!+row[1]) return null; // not a numbered transaction row
  const date = text(row[2]).split("\n")[0];
  const real = readAmount(row, { credit: 4, debit: 3, thousands: "," });
  return build({
    id: row[1],
    date,
    filterDate: toFilterDate(date),
    content: row[6],
    real,
  });
};

const parseTcb = (row) => {
  const datePart = text(row[0]).split(" ")[0];
  const real = readAmount(row, { credit: 4, debit: 3, thousands: "," });
  return build({
    id: row[2],
    date: datePart.replaceAll("-", "/"),
    filterDate: toFilterDate(datePart),
    content: row[1],
    real,
  });
};

const parseAcb = (row) => {
  const datePart = text(row[1]).split(" ")[0];
  // ACB uses "." as the thousands separator.
  const real = readAmount(row, { credit: 5, debit: 4, thousands: "." });
  return build({
    id: row[2], // "Số GD" (column 0 is the effective date)
    date: datePart,
    filterDate: toFilterDate(datePart),
    content: row[3],
    real,
  });
};

const parseVtb = (row) => {
  if (row.length == 1) return null;
  const datePart = text(row[1]).split(" ")[0];
  const amount = text(row[3]);
  // TODO: when the amount is "0" this re-reads the same column (3) and so
  // yields a zero "debit". Confirm against a real VietinBank statement which
  // column holds debits before changing this; behaviour kept as it was.
  const real =
    amount === "0"
      ? -1 * parseFloat(amount.replaceAll(".", ""))
      : parseFloat(amount.replaceAll(",", ""));
  return build({
    id: row[0],
    date: datePart,
    filterDate: toFilterDate(datePart),
    content: row[2],
    real,
    name: row[8] !== undefined ? row[8] : "",
  });
};

// skipRows = number of header rows above the first transaction.
export const BANKS = {
  ACB: { label: "ACB", skipRows: 8, parse: parseAcb },
  VTB: { label: "VietinBank", skipRows: 6, parse: parseVtb },
  VCB: { label: "VietcomBank", skipRows: 12, parse: parseVcb },
  TCB: { label: "TechcomBank", skipRows: 8, parse: parseTcb },
};
