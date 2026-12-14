import { useMemo, useState } from "react";
import { read, utils } from "xlsx";
import { Form, Container, Row, Col } from "react-bootstrap";
import FilteredList from "./FilteredList";
import { BANKS } from "./banks.js";
import {
  bankFromTransactions,
  filterTransactions,
  parseStatement,
  restoreTransactions,
  summarize,
} from "./transactions.js";

const IMPORT_ERRORS = {
  empty: "File không có dữ liệu.",
  format:
    "File không đúng định dạng. Hãy chọn file xlsx đã xuất bằng nút tải xuống (không phải sao kê ngân hàng).",
};

const formatMoney = (num) => `${Number(num).toLocaleString("vi-VN")} đ`;

const IncomeView = () => {
  const [data, setData] = useState([]);
  const [date1, setDate1] = useState("");
  const [date2, setDate2] = useState("");
  const [searchTxt, setSearchTxt] = useState("");
  const [ignoreTxt, setIgnoreTxt] = useState("");
  const [bankTemp, setBankFormat] = useState("");
  const [transacType, setTransacType] = useState("");
  const [currentFile, setCurrentFile] = useState(null);
  const [importMessage, setImportMessage] = useState(null);

  // Totals are derived from what is on screen; nothing else stores them.
  const visibleData = useMemo(
    () =>
      filterTransactions(data, {
        type: transacType,
        input: searchTxt,
        ignored: ignoreTxt,
      }),
    [data, transacType, searchTxt, ignoreTxt],
  );
  const { add, expense, numericTotal } = useMemo(
    () => summarize(visibleData),
    [visibleData],
  );

  const handleImport = () => {
    if (!currentFile?.length || !BANKS[bankTemp]) return;

    if (date2 === "") setDate2(date1);

    const reader = new FileReader();
    reader.onload = (event) => {
      const workbook = read(event.target.result);
      if (!workbook.SheetNames.length) return;
      const rows = utils.sheet_to_json(
        workbook.Sheets[workbook.SheetNames[0]],
        {
          header: 1,
        },
      );
      setData(
        parseStatement(rows, bankTemp, { startDate: date1, endDate: date2 }),
      );
    };
    reader.readAsArrayBuffer(currentFile[0]);
  };

  const handleFileChange = (e) => setCurrentFile(e.target.files);

  // Loads a file written by the export button, so categories and amount
  // overrides can be reviewed in a later session. Replaces the current list.
  const handleReviewedImport = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be chosen again
    if (!file) return;

    const reader = new FileReader();
    reader.onerror = () =>
      setImportMessage({ type: "danger", text: "Không đọc được file." });
    reader.onload = (event) => {
      try {
        const workbook = read(event.target.result);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const { transactions, skipped, error } = restoreTransactions(
          sheet ? utils.sheet_to_json(sheet) : [],
        );
        if (error) {
          setImportMessage({ type: "warning", text: IMPORT_ERRORS[error] });
          return;
        }
        setData(transactions);
        const bank = bankFromTransactions(transactions);
        if (bank) setBankFormat(bank);
        setImportMessage({
          type: "success",
          text:
            `Đã nhập ${transactions.length} giao dịch từ ${file.name}.` +
            (skipped ? ` Bỏ qua ${skipped} dòng không có số tiền.` : ""),
        });
      } catch (error) {
        console.error("Failed to import reviewed file:", error);
        setImportMessage({ type: "danger", text: "Không đọc được file." });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const updateTransaction = (rowId, field, value) => {
    setData((previousData) =>
      previousData.map((transaction) => {
        if (transaction.rowId !== rowId) return transaction;

        if (field === "numeric_value_override") {
          const trimmedValue = value.trim();
          const effectiveValue =
            trimmedValue === ""
              ? transaction.numeric_value_default
              : Number(trimmedValue);

          return {
            ...transaction,
            numeric_value_override: value,
            numeric_value: effectiveValue,
          };
        }

        return { ...transaction, [field]: value };
      }),
    );
  };

  return (
    <Container fluid>
      <Row name="R1">
        <Col md="2">
          <label>Chọn form ngân hàng:</label>
          <Form.Control
            as="select"
            value={bankTemp}
            onChange={(e) => setBankFormat(e.target.value)}
          >
            <option value=""></option>
            {Object.entries(BANKS).map(([key, bank]) => (
              <option key={key} value={key}>
                {bank.label}
              </option>
            ))}
          </Form.Control>
        </Col>
        <Col className="pr-1" md="2">
          <label>Ngày đầu</label>
          <Form.Control
            type="date"
            onChange={(e) => setDate1(e.target.value)}
            value={date1}
          />
        </Col>
        <Col className="pr-1" md="2">
          <label>Ngày cuối</label>
          <Form.Control
            type="date"
            onChange={(e) => setDate2(e.target.value)}
            value={date2}
          />
        </Col>
        <Col md="2">
          <label>Loại giao dịch</label>
          <Form.Control
            as="select"
            value={transacType}
            onChange={(e) => setTransacType(e.target.value)}
          >
            <option value=""></option>
            <option value="Add">Tiền vào</option>
            <option value="Exp">Tiền ra</option>
          </Form.Control>
        </Col>
        <Col className="pr-1" md="2">
          <label>Tìm theo từ khoá</label>
          <Form.Control
            type="text"
            onChange={(e) => setSearchTxt(e.target.value)}
            value={searchTxt}
          />
        </Col>
        <Col className="pr-1" md="2">
          <label>Bỏ qua từ khoá</label>
          <Form.Control
            type="text"
            onChange={(e) => setIgnoreTxt(e.target.value)}
            value={ignoreTxt}
          />
        </Col>
      </Row>
      <Row name="R2">
        <Col className="pr-1" md="3">
          <div className="input-group">
            <div className="custom-file">
              <label htmlFor="file">Import: File sao kê (xlsx)</label>
              <input
                type="file"
                name="file"
                className="custom-file-input"
                id="inputGroupFile"
                required
                onChange={handleFileChange}
                accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              />
            </div>
          </div>
        </Col>

        <Col className="pr-1" md="2" />
        <Col md="7">
          {importMessage && (
            <div
              className={`alert alert-${importMessage.type} mb-0 mt-4`}
              role="alert"
            >
              {importMessage.text}
            </div>
          )}
        </Col>
      </Row>
      <br />
      <Row name="R3">
        <Col className="pr-1" md="3">
          <label htmlFor="reviewedFile">
            Tiếp tục: Nhập lại File đã xuất (xlsx)
          </label>
          <input
            type="file"
            id="reviewedFile"
            className="custom-file-input"
            onChange={handleReviewedImport}
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          />
        </Col>
        <Col className="pr-1" md="1" />
        <Col className="pr-1" md="2">
          <br />
          <div>Tổng tiền gửi vào:</div>
          <span style={{ color: "green", fontWeight: "bold" }}>
            {formatMoney(add)}
          </span>
        </Col>
        <Col className="pr-1" md="2">
          <br />
          <div>Tổng tiền giao dịch:</div>
          <span style={{ color: "blue", fontWeight: "bold" }}>
            {formatMoney(numericTotal)}
          </span>
        </Col>
        <Col className="pr-1" md="2">
          <br />
          <div>Tổng tiền rút ra:</div>
          <span style={{ color: "red", fontWeight: "bold" }}>
            {formatMoney(expense)}
          </span>
        </Col>

        <Col className="pr-1" md="2">
          <br />
          <button
            onClick={handleImport}
            className="btn btn-primary float-right mt-3"
          >
            Refresh <i className="fa fa-refresh"></i>
          </button>
        </Col>
      </Row>

      <Row>
        <div className="row">
          <div className="col-sm-12">
            <table className="table">
              <FilteredList
                rows={visibleData}
                bankTemp={bankTemp}
                updateTransaction={updateTransaction}
              />
            </table>
          </div>
        </div>
      </Row>
    </Container>
  );
};

export default IncomeView;
