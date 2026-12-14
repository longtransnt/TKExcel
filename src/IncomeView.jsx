import { useMemo, useState } from "react";
import { read, utils } from "xlsx";
import { Form, Container, Row, Col } from "react-bootstrap";
import FilteredList from "./FilteredList";
import { BANKS } from "./banks.js";
import {
  filterTransactions,
  parseStatement,
  summarize,
} from "./transactions.js";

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
      const rows = utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
        header: 1,
      });
      setData(
        parseStatement(rows, bankTemp, { startDate: date1, endDate: date2 }),
      );
    };
    reader.readAsArrayBuffer(currentFile[0]);
  };

  const handleFileChange = (e) => setCurrentFile(e.target.files);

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
      <Row>
        <Col md="3">
          <label>Chọn format xlsx từ ngân hàng:</label>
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
        <Col className="pr-1" md="3">
          <label>Ngày đầu</label>
          <Form.Control
            type="date"
            onChange={(e) => setDate1(e.target.value)}
            value={date1}
          />
        </Col>
        <Col className="pr-1" md="3">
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
        <br />
        <Row>
          <Col className="pr-1" md="5">
            <br />
            <br />
            <div className="input-group">
              <div className="custom-file">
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
          <Col className="pr-1" md="3">
            <label>Tìm theo từ khoá</label>
            <Form.Control
              type="text"
              onChange={(e) => setSearchTxt(e.target.value)}
              value={searchTxt}
            />
          </Col>
          <Col className="pr-1" md="3">
            <label>Bỏ qua từ khoá</label>
            <Form.Control
              type="text"
              onChange={(e) => setIgnoreTxt(e.target.value)}
              value={ignoreTxt}
            />
          </Col>
        </Row>
      </Row>
      <br />
      <Row>
        <Col className="pr-1" md="3" />
        <Col className="pr-1" md="2">
          <div>Tổng tiền gửi vào:</div>
          <span style={{ color: "green", fontWeight: "bold" }}>
            {formatMoney(add)}
          </span>
        </Col>
        <Col className="pr-1" md="2">
          <div>Tổng tiền rút ra:</div>
          <span style={{ color: "red", fontWeight: "bold" }}>
            {formatMoney(expense)}
          </span>
        </Col>
        <Col className="pr-1" md="2">
          <div>Tổng tiền giao dịch:</div>
          <span style={{ color: "blue", fontWeight: "bold" }}>
            {formatMoney(numericTotal)}
          </span>
        </Col>
        <Col className="pr-1" md="2">
          <button
            onClick={handleImport}
            className="btn btn-primary float-right mt-1"
          >
            Tải lại <i className="fa fa-refresh"></i>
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
