import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import AgeCalculator from "./AgeCalculator.jsx";
export default function Calculator({ kind }) {
  const [dob, setDob] = useState(""),
    [reference, setReference] = useState(new Date().toISOString().slice(0, 10)),
    [a, setA] = useState(""),
    [b, setB] = useState(""),
    [c, setC] = useState(""),
    [expression, setExpression] = useState(""),
    [history, setHistory] = useState([]),
    [scientific, setScientific] = useState(false);
  if (kind === "age-calculator") return <AgeCalculator />;
  if (kind === "interest-calculator") {
    const principal = Number(a),
      rate = Number(b),
      time = Number(c),
      interest = (principal * rate * time) / 100;
    return (
      <section className="owner-panel module-card master-utility-page">
        <h2>Simple Interest Calculator</h2>
        <div className="master-utility-fields">
          <label>
            Principal (₹)
            <input
              type="number"
              value={a}
              onChange={(e) => setA(e.target.value)}
            />
          </label>
          <label>
            Annual rate (%)
            <input
              type="number"
              value={b}
              onChange={(e) => setB(e.target.value)}
            />
          </label>
          <label>
            Time (years)
            <input
              type="number"
              value={c}
              onChange={(e) => setC(e.target.value)}
            />
          </label>
        </div>
        <p>Formula: P × R × T ÷ 100</p>
        <h3>
          Interest{" "}
          {Number.isFinite(interest) ? "₹" + interest.toFixed(2) : "₹0.00"} ·
          Total ₹{(principal + interest).toFixed(2)}
        </h3>
      </section>
    );
  }
  const calculate = () => {
    if (!/^[\d\s()+\-*/.%]+$/.test(expression)) return "Error";
    try {
      const result = Function(
        '"use strict"; return (' + expression.replaceAll("%", "/100") + ")",
      )();
      return Number.isFinite(result) ? String(result) : "Error";
    } catch {
      return "Error";
    }
  };
  const numericResult = () => {
    const value = calculate();
    return value === "Error" ? null : Number(value);
  };
  const append = (key) =>
    setExpression((value) =>
      value === "0" && /\d/.test(key) ? key : value + key,
    );
  const erase = () => setExpression((value) => value.slice(0, -1));
  const commit = () => {
    const value = numericResult();
    if (value === null) return;
    const row = {
      expression: expression || "0",
      result: Number(value.toFixed(8)).toString(),
    };
    setHistory((current) => [row, ...current].slice(0, 12));
    setExpression(row.result);
  };
  const applyGst = (rate, add) => {
    const value = numericResult();
    if (value === null) return;
    const result = add ? value * (1 + rate / 100) : value / (1 + rate / 100);
    const fixed = Number(result.toFixed(2));
    const row = {
      expression: `${add ? "Add" : "Remove"} ${rate}% GST · ₹${value.toFixed(2)}`,
      result: fixed.toFixed(2),
    };
    setHistory((current) => [row, ...current].slice(0, 12));
    setExpression(fixed.toFixed(2));
  };
  const scientificAction = (action) => {
    const value = numericResult();
    if (value === null) return;
    const result =
      action === "sqrt"
        ? Math.sqrt(value)
        : action === "square"
          ? value * value
          : action === "reciprocal"
            ? 1 / value
            : Math.PI;
    if (!Number.isFinite(result)) return;
    setExpression(Number(result.toFixed(8)).toString());
  };
  const keys = [
    ["C", "clear"],
    ["⌫", "erase"],
    ["%", "operator"],
    ["÷", "operator"],
    ["7", "number"],
    ["8", "number"],
    ["9", "number"],
    ["×", "operator"],
    ["4", "number"],
    ["5", "number"],
    ["6", "number"],
    ["−", "operator"],
    ["1", "number"],
    ["2", "number"],
    ["3", "number"],
    ["+", "operator"],
    ["±", "operator"],
    ["0", "number"],
    [".", "number"],
    ["=", "equals"],
  ];
  const press = (key, type) => {
    if (type === "clear") setExpression("");
    else if (type === "erase") erase();
    else if (type === "equals") commit();
    else if (key === "±")
      setExpression((value) =>
        value.startsWith("-") ? value.slice(1) : "-" + (value || "0"),
      );
    else append({ "÷": "/", "×": "*", "−": "-" }[key] || key);
  };
  return (
    <section className="master-calculator">
      <div className="master-calc-main">
        <div className="master-calc-label">
          <span>CALCULATOR</span>
          <button
            type="button"
            className="master-calc-science-toggle"
            aria-pressed={scientific}
            onClick={() => setScientific((value) => !value)}
          >
            ⚗ {scientific ? "Basic" : "Advanced Scientific"}
          </button>
        </div>
        {scientific && (
          <div className="master-calc-scientific">
            {[
              ["√", "sqrt"],
              ["x²", "square"],
              ["1/x", "reciprocal"],
              ["π", "pi"],
            ].map(([label, action]) => (
              <button
                type="button"
                key={action}
                onClick={() => scientificAction(action)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="master-calc-display">
          <small>{expression || "0"}</small>
          <output aria-live="polite">{calculate()}</output>
        </div>
        <div className="master-calc-keypad">
          {keys.map(([key, type]) => (
            <button
              type="button"
              key={key}
              className={`calc-key calc-${type}${key === "C" ? " calc-clear" : ""}${key === "=" ? " calc-equals" : ""}`}
              onClick={() => press(key, type)}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
      <div className="master-calc-side">
        <section className="master-calc-panel">
          <div className="master-calc-panel-title">
            <b>
              <i>1</i> 1-CLICK GST CALCULATOR
            </b>
            <small>Base Amount</small>
          </div>
          <h4>ADD GST (+)</h4>
          <div className="master-gst-grid">
            {[5, 12, 18, 28].map((rate) => (
              <button
                type="button"
                key={"add" + rate}
                onClick={() => applyGst(rate, true)}
              >
                +{rate}% GST
              </button>
            ))}
          </div>
          <h4>REMOVE GST (−)</h4>
          <div className="master-gst-grid remove">
            {[5, 12, 18, 28].map((rate) => (
              <button
                type="button"
                key={"remove" + rate}
                onClick={() => applyGst(rate, false)}
              >
                −{rate}% GST
              </button>
            ))}
          </div>
        </section>
        <section className="master-calc-panel master-calc-history">
          <div className="master-calc-panel-title">
            <b>
              <i>2</i> HISTORY TAPE
            </b>
            <button type="button" onClick={() => setHistory([])}>
              <Trash2 size={13} /> Clear
            </button>
          </div>
          {history.length ? (
            <div className="master-calc-history-list">
              {history.map((item, index) => (
                <button
                  type="button"
                  key={index}
                  onClick={() => setExpression(item.result)}
                >
                  <span>{item.expression}</span>
                  <b>= {item.result}</b>
                </button>
              ))}
            </div>
          ) : (
            <p>No recent calculations</p>
          )}
        </section>
      </div>
    </section>
  );
}
