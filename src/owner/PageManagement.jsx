import React, { useEffect, useState } from "react";
import { BookOpen, Check, CreditCard, Settings, X } from "lucide-react";
import ModuleHeading from "./ModuleHeading.jsx";
export default function PageManagement({ shop, saving, saveShop }) {
  const [rates, setRates] = useState([]);
  const [paper, setPaper] = useState([]);
  const [color, setColor] = useState(true);
  const [duplex, setDuplex] = useState(true);
  const [fileTypes, setFileTypes] = useState([]);
  const [serviceFee, setServiceFee] = useState(0);
  const [tax, setTax] = useState(0);
  const [gstNumber, setGstNumber] = useState("");
  useEffect(() => {
    setRates(
      shop?.pageRates?.length
        ? shop.pageRates
        : [
            {
              paper: "A4",
              bwSingle: 2,
              bwDouble: 3,
              colorSingle: 10,
              colorDouble: 16,
            },
          ],
    );
    setPaper(shop?.capabilities?.paper || ["A4", "A3", "Letter"]);
    setColor(shop?.capabilities?.color !== false);
    setDuplex(shop?.capabilities?.duplex !== false);
    setFileTypes(
      shop?.allowedFileTypes || ["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"],
    );
    setServiceFee(shop?.pricing?.serviceFee || 0);
    setTax(shop?.pricing?.tax || 0);
    setGstNumber(shop?.gstNumber || "");
  }, [shop]);
  const changeRate = (index, key, value) =>
    setRates((current) =>
      current.map((row, i) =>
        i === index
          ? { ...row, [key]: key === "paper" ? value : Number(value) }
          : row,
      ),
    );
  const toggle = (list, setList, item) =>
    setList((current) =>
      current.includes(item)
        ? current.filter((value) => value !== item)
        : [...current, item],
    );
  const save = () =>
    saveShop({
      pageRates: rates,
      capabilities: { paper, color, duplex },
      allowedFileTypes: fileTypes,
      pricing: { serviceFee: Number(serviceFee), tax: Number(tax) },
      gstNumber,
    });
  return (
    <div className="page-management-stack">
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={BookOpen}
          title="Page prices"
          description="Set your price per page by paper size, color, and print sides."
        />
        <div className="owner-table-wrap rates-wrap">
          <table className="owner-table rate-table">
            <thead>
              <tr>
                <th>PAPER SIZE</th>
                <th>B&W · SINGLE</th>
                <th>B&W · DOUBLE</th>
                <th>COLOR · SINGLE</th>
                <th>COLOR · DOUBLE</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rates.map((row, index) => (
                <tr key={index}>
                  <td>
                    <input
                      aria-label="Paper size"
                      value={row.paper}
                      onChange={(event) =>
                        changeRate(index, "paper", event.target.value)
                      }
                    />
                  </td>
                  {["bwSingle", "bwDouble", "colorSingle", "colorDouble"].map(
                    (key) => (
                      <td key={key}>
                        <label className="rate-input">
                          <span>₹</span>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={row[key] ?? 0}
                            onChange={(event) =>
                              changeRate(index, key, event.target.value)
                            }
                          />
                        </label>
                      </td>
                    ),
                  )}
                  <td>
                    <button
                      className="remove-rate"
                      aria-label="Remove paper size"
                      onClick={() =>
                        setRates((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <X size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          className="ow-btn secondary add-paper"
          onClick={() =>
            setRates((current) => [
              ...current,
              {
                paper: "",
                bwSingle: 0,
                bwDouble: 0,
                colorSingle: 0,
                colorDouble: 0,
              },
            ])
          }
        >
          + Add paper size
        </button>
      </section>
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={Settings}
          title="Print options & file types"
          description="Choose what customers can select and upload."
          sand
        />
        <h3 className="module-subtitle">Available paper sizes</h3>
        <div className="paper-chips">
          {["A4", "A3", "Letter", "Legal", "A5", "A6", "Custom"].map((item) => (
            <button
              type="button"
              className={paper.includes(item) ? "selected" : ""}
              key={item}
              onClick={() => toggle(paper, setPaper, item)}
            >
              {item}
              {paper.includes(item) && <Check size={13} />}
            </button>
          ))}
        </div>
        <div className="owner-toggle-list page-option-toggles">
          <label>
            <span>
              <b>Color printing</b>
              <small>Let customers order color pages.</small>
            </span>
            <input
              type="checkbox"
              checked={color}
              onChange={(event) => setColor(event.target.checked)}
            />
          </label>
          <label>
            <span>
              <b>Double-sided printing</b>
              <small>Offer duplex printing.</small>
            </span>
            <input
              type="checkbox"
              checked={duplex}
              onChange={(event) => setDuplex(event.target.checked)}
            />
          </label>
        </div>
        <h3 className="module-subtitle">Accepted file types</h3>
        <div className="paper-chips">
          {["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"].map((item) => (
            <button
              type="button"
              className={fileTypes.includes(item) ? "selected" : ""}
              key={item}
              onClick={() => toggle(fileTypes, setFileTypes, item)}
            >
              {item}
              {fileTypes.includes(item) && <Check size={13} />}
            </button>
          ))}
        </div>
        <p className="owner-hint">
          Customers can upload only the types selected here.
        </p>
      </section>
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={CreditCard}
          title="Service charges & GST"
          description="Add a service fee and tax rate to every order."
          sand
        />
        <div className="owner-form-grid">
          <label className="owner-field">
            Service fee per order (₹)
            <input
              type="number"
              min="0"
              step="0.5"
              value={serviceFee}
              onChange={(event) => setServiceFee(Number(event.target.value))}
            />
          </label>
          <label className="owner-field">
            GST / tax rate (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={tax}
              onChange={(event) => setTax(Number(event.target.value))}
            />
          </label>
          <label className="owner-field">
            GSTIN (optional)
            <input
              value={gstNumber}
              onChange={(event) =>
                setGstNumber(event.target.value.toUpperCase())
              }
              placeholder="15-character GSTIN"
              maxLength="15"
            />
          </label>
        </div>
        <div className="owner-module-footer">
          <span className="owner-hint">
            GST is added to the page subtotal and service fee.
          </span>
          <button
            className="ow-btn primary"
            disabled={
              saving || !rates.length || !paper.length || !fileTypes.length
            }
            onClick={save}
          >
            {saving ? "Saving…" : "Save page & tax settings"}{" "}
            <Check size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
