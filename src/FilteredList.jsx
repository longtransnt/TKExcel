import * as XLSX from "xlsx";

const pad = (n) => String(n).padStart(2, "0");

// 2026-12-14_1543: safe in file names (the vi-VN locale string contains / and :).
const fileTimestamp = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}`;

const copyContent = async (content) => {
  try {
    await navigator.clipboard.writeText(content || "");
  } catch (error) {
    console.error("Failed to copy content:", error);
    alert("Unable to copy content. Please check browser permissions.");
  }
};

const extractID = (content) => {
  const match = content?.match(/\bN\d{11}\b/);
  return match ? match[0] : "";
};

function FilteredList({ rows, bankTemp, updateTransaction }) {
  const exportData = () => {
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "GHTK");
    XLSX.writeFile(workbook, `${bankTemp}_${fileTimestamp()}.xlsx`);
  };

  return (
    <>
      <thead>
        <tr>
          <th scope="col">STT</th>
          <th scope="col">Ngày</th>
          <th scope="col">Số Tiền</th>
          <th scope="col">Thông Tin</th>
          <th scope="col">Trả Tiền </th>
          <th scope="col">Tiền Giao Dịch</th>
          <th scope="col">
            <button onClick={exportData} className="btn btn-info">
              <i className="fa fa-download" aria-hidden="true"></i>
            </button>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.length ? (
          rows.map((transaction, index) => (
            <tr key={transaction.rowId || index}>
              <th scope="row">{index + 1}</th>
              <td>{transaction.date}</td>
              <td className="text-end">
                {transaction.real_value < 0 ? (
                  <span className="text-right badge bg-danger text-white">
                    {transaction.value}
                  </span>
                ) : (
                  <span className="text-right badge bg-success text-white">
                    {transaction.value}
                  </span>
                )}
              </td>
              <td className="text-start w-50 mx-auto">{transaction.content}</td>
              <td>
                <select
                  className={`form-control form-control-sm font-weight-bold ${
                    transaction.category === "Partial"
                      ? "text-warning"
                      : transaction.category === "Whole"
                        ? "text-success"
                        : ""
                  }`}
                  value={transaction.category || ""}
                  disabled={transaction.real_value <= 0}
                  onChange={(e) =>
                    updateTransaction(
                      transaction.rowId,
                      "category",
                      e.target.value,
                    )
                  }
                >
                  <option value=""></option>
                  <option value="Whole">WHOLE</option>
                  <option value="Partial">PARTIAL</option>
                </select>
              </td>
              <td className="text-start">
                <input
                  type="number"
                  step="any"
                  className="form-control form-control-sm w-75"
                  value={transaction.numeric_value_override ?? ""}
                  placeholder={`${transaction.numeric_value_default}`}
                  disabled={
                    transaction.category === "" ||
                    transaction.category === "Whole"
                  }
                  onChange={(e) =>
                    updateTransaction(
                      transaction.rowId,
                      "numeric_value_override",
                      e.target.value,
                    )
                  }
                />
              </td>
              <td>
                <div className="d-flex align-items-center">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary mb-3"
                    onClick={() => copyContent(transaction.content)}
                    title="Copy content"
                  >
                    <i className="fa fa-copy" aria-hidden="true"></i>
                  </button>

                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary ms-1 mb-3"
                    onClick={() => copyContent(extractID(transaction.content))}
                    disabled={!extractID(transaction.content)}
                    title="Copy ID"
                  >
                    <i className="fa fa-id-card" aria-hidden="true"></i>
                  </button>
                </div>
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan="7" className="text-center">
              Chưa có dữ liệu.
            </td>
          </tr>
        )}
      </tbody>
    </>
  );
}

export default FilteredList;
