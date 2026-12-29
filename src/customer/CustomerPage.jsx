import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  ChevronRight,
  CloudUpload,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
} from "lucide-react";

import { money, api } from "./helpers.js";
import CustomerHeader from "./CustomerHeader.jsx";
import pageSelection from "./pageSelection.jsx";
import CustomerFile from "./CustomerFile.jsx";
import CreditCardIcon from "./CreditCardIcon.jsx";
import checkoutKey from "./checkoutKey.jsx";
import PaymentDialog from "./PaymentDialog.jsx";
import SmartPrintPanel from "./SmartPrintPanel.jsx";
export default function CustomerPage({ slug, go, notify }) {
  const [shop, setShop] = useState(null);
  const [files, setFiles] = useState([]);
  const [paper, setPaper] = useState("A4");
  const [color, setColor] = useState("bw");
  const [sides, setSides] = useState("simplex");
  const [orientation, setOrientation] = useState("portrait");
  const [copies, setCopies] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState("online");
  const [quote, setQuote] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [quoteRequestError, setQuoteRequestError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [srn, setSrn] = useState("");
  const [theme, setTheme] = useState(
    () => localStorage.getItem("growthai-theme") || "light",
  );
  const [paymentQr, setPaymentQr] = useState(false);
  const [pendingOrder, setPendingOrder] = useState(null);
  const requestRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("growthai-theme", theme);
  }, [theme]);
  useEffect(() => {
    let live = true;
    api(`/shops/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (live) setShop(data);
      })
      .catch((error) => {
        if (live) setUploadError(error.message);
      });
    api(`/public/${encodeURIComponent(slug)}/srn`)
      .then((data) => {
        if (live) setSrn(data.srn || "");
      })
      .catch(() => {});
    return () => {
      live = false;
      requestRef.current?.abort();
    };
  }, [slug]);
  useEffect(() => {
    const sizes = shop?.capabilities?.paper;
    if (sizes?.length && !sizes.includes(paper)) setPaper(sizes[0]);
  }, [shop, paper]);

  const prepared = useMemo(() => {
    try {
      return {
        rows: files.map((file) => ({
          ...file,
          selectedPages: pageSelection(file.range || "", file.pages),
        })),
        error: "",
      };
    } catch (error) {
      return {
        rows: files.map((file) => ({ ...file, selectedPages: [] })),
        error: error.message,
      };
    }
  }, [files]);
  const preparedFiles = prepared.rows;
  const quoteError = prepared.error || quoteRequestError;
  const selectedPageTotal =
    preparedFiles.reduce((sum, file) => sum + file.selectedPages.length, 0) *
    copies;

  useEffect(() => {
    if (
      !shop ||
      !preparedFiles.length ||
      prepared.error ||
      preparedFiles.some((file) => !file.id)
    ) {
      setQuote(null);
      return;
    }
    setQuoteRequestError("");
    let live = true;
    const timer = setTimeout(
      () =>
        api(`/public/${encodeURIComponent(slug)}/quote`, {
          method: "POST",
          body: JSON.stringify({
            files: preparedFiles.map((file) => ({
              pages: file.pages,
              selectedPages: file.selectedPages,
            })),
            options: { paper, color, sides, copies, orientation },
          }),
        })
          .then((data) => {
            if (live) setQuote(data);
          })
          .catch((error) => {
            if (live) {
              setQuote(null);
              setQuoteRequestError(error.message);
            }
          }),
      120,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [
    shop,
    slug,
    preparedFiles,
    prepared.error,
    paper,
    color,
    sides,
    copies,
    orientation,
  ]);

  const upload = async (incoming) => {
    const chosen = [...incoming];
    if (!chosen.length) return;
    const allowed = (
      shop?.allowedFileTypes || ["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"]
    ).map((type) => type.toLowerCase());
    const duplicateNames = chosen.filter((file) =>
      files.some(
        (existing) =>
          existing.name.toLowerCase() === file.name.toLowerCase() &&
          existing.size === file.size,
      ),
    );
    if (duplicateNames.length) {
      setUploadError(
        `Already added: ${duplicateNames.map((file) => file.name).join(", ")}`,
      );
      return;
    }
    if (
      chosen.some(
        (file) => !allowed.includes(file.name.split(".").pop()?.toLowerCase()),
      )
    ) {
      setUploadError(`This shop accepts: ${allowed.join(", ").toUpperCase()}.`);
      return;
    }
    const maxBytes = shop?.uploadMaxBytes || 200 * 1024 * 1024;
    if (chosen.some((file) => file.size > maxBytes)) {
      setUploadError(`Each file must be ${Math.floor(maxBytes / 1024 / 1024)} MB or smaller.`);
      return;
    }
    if (files.length + chosen.length > 8) {
      setUploadError("Add up to 8 files per order.");
      return;
    }
    setUploadError("");
    setReviewing(false);
    setUploadProgress({
      loaded: 0,
      total: chosen.reduce((sum, file) => sum + file.size, 0),
      names: chosen.map((file) => file.name),
      percent: 0,
    });
    if (shop?.sequentialUploads) {
      let loaded = 0;
      const total = chosen.reduce((sum, file) => sum + file.size, 0);
      const controller = new AbortController();
      requestRef.current = controller;
      try {
        for (const file of chosen) {
          const form = new FormData();
          form.append("files", file);
          const response = await fetch(`/api/public/${encodeURIComponent(slug)}/upload`, {
            method: "POST", body: form, credentials: "same-origin", signal: controller.signal,
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || "Upload failed. Please retry.");
          setFiles(current => [...current, ...result.files.map((item, index) => ({
            ...item, name: item.originalName, id: result.uploadIds[index],
            range: "", localFile: file,
            preview: file.type === "application/pdf" ? file : null,
          }))]);
          loaded += file.size;
          setUploadProgress({ loaded, total, names: [file.name], percent: Math.round(loaded / total * 100) });
        }
        notify("Files uploaded.");
      } catch (error) {
        if (error.name !== "AbortError") setUploadError(error.message || "Upload failed. Please retry.");
      } finally {
        if (requestRef.current === controller) requestRef.current = null;
        setUploadProgress(null);
      }
      return;
    }
    const form = new FormData();
    chosen.forEach((file) => form.append("files", file));
    const xhr = new XMLHttpRequest();
    requestRef.current = xhr;
    xhr.open("POST", `/api/public/${encodeURIComponent(slug)}/upload`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        setUploadProgress({
          loaded: event.loaded,
          total: event.total,
          names: chosen.map((file) => file.name),
          percent: Math.round((event.loaded / event.total) * 100),
        });
    };
    xhr.onload = () => {
      let result = {};
      try {
        result = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status < 200 || xhr.status >= 300) {
        setUploadError(result.error || "Upload failed. Please try again.");
        setUploadProgress(null);
        return;
      }
      setFiles((current) => [
        ...current,
        ...result.files.map((file, index) => ({
          ...file,
          name: file.originalName,
          id: result.uploadIds[index],
          range: "",
          localFile: chosen.find(candidate => candidate.name === file.originalName) || null,
          preview:
            chosen.find(
              (candidate) =>
                candidate.name === file.originalName &&
                candidate.type === "application/pdf",
            ) || null,
        })),
      ]);
      setUploadProgress(null);
      notify(
        `${result.files.length} file${result.files.length === 1 ? "" : "s"} uploaded.`,
      );
    };
    xhr.onerror = () => {
      setUploadError("Network error while uploading. Please retry.");
      setUploadProgress(null);
    };
    xhr.onabort = () => setUploadProgress(null);
    xhr.send(form);
  };
  const removeFile = (file) =>
    setFiles((current) => current.filter((item) => item.id !== file.id));
  const updateRange = (id, range) => setFiles(current =>
    current.map(item => item.id === id ? { ...item, range } : item)
  );
  const applyOptions = (values) => {
    if (values.paper) setPaper(values.paper);
    if (values.color) setColor(values.color);
    if (values.sides) setSides(values.sides);
    if (values.orientation) setOrientation(values.orientation);
    if (values.copies) setCopies(values.copies);
    setReviewing(false);
  };
  const submitOrder = async () => {
    if (!quote || quote.quotaExceeded || quoteError || !preparedFiles.length)
      return;
    setCheckingOut(true);
    setCheckoutError("");
    try {
      const result = await api(`/public/${encodeURIComponent(slug)}/checkout`, {
        method: "POST",
        body: JSON.stringify({
          uploadIds: files.map((file) => file.id),
          pageSelections: Object.fromEntries(
            preparedFiles.map((file) => [file.id, file.selectedPages]),
          ),
          customerSrn: srn,
          options: { paper, color, sides, copies, orientation },
          paymentMethod,
          idempotencyKey: checkoutKey(),
        }),
      });
      if (result.paymentStatus === "pending") {
        setPendingOrder(result);
        setPaymentQr(true);
      } else
        go(
          `/status/${encodeURIComponent(result.ref)}?token=${encodeURIComponent(result.accessToken)}`,
        );
    } catch (error) {
      setCheckoutError(error.message);
      notify(error.message);
    } finally {
      setCheckingOut(false);
    }
  };
  if (!shop)
    return (
      <main className="customer-page">
        <div className="customer-main">
          <div className="status-card">{uploadError || "Loading shop…"}</div>
        </div>
      </main>
    );
  const pageSizes = shop.capabilities?.paper?.length
    ? shop.capabilities.paper
    : ["A4"];
  const accepted = (
    shop.allowedFileTypes || ["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"]
  ).join(", ");
  const pickup = (
    <section className="pickup-card">
      <div>
        <b>Pickup at {shop.name}</b>
        <p>{shop.address || "Contact the shop for its address."}</p>
        <p>{shop.hours || "Ask the shop for opening hours."}</p>
        {shop.phone && (
          <a href={`tel:${shop.phone.replace(/[^+\d]/g, "")}`}>{shop.phone}</a>
        )}
      </div>
      <span className="pickup-icon">
        <Printer size={18} />
      </span>
    </section>
  );
  return (
    <main
      id="top"
      className={`customer-page design-${shop.customerPageDesign || "classic"}${shop.seasonalTheme && shop.seasonalTheme !== "none" ? ` seasonal-${shop.seasonalTheme}` : ""}`}
    >
      <CustomerHeader shop={shop} theme={theme} setTheme={setTheme} />
      <div className="customer-main">
        <div className="customer-title">
          <span className="eyebrow">
            {shop.customerPage?.eyebrow || "YOUR LOCAL PRINT COUNTER"}
          </span>
          <h1>{shop.customerPage?.title || "Start a print order"}</h1>
          <p>
            {shop.customerPage?.intro ||
              "Upload your document, choose print options, and see your total."}
          </p>
          <div
            className="srn-chip"
            aria-label={`Your SRN ID ${srn || "loading"}`}
          >
            <span>Your SRN ID</span>
            <b>{srn || "— — — —"}</b>
          </div>
        </div>
        <div className="customer-checkout-grid">
          <section className="customer-form-column">
            <section className="customer-step-card">
              <div className="customer-section-title">
                <span>01</span>
                <div>
                  <h2>Your files</h2>
                  <p>
                    Upload PDF, Word documents, or images. Up to {Math.floor((shop.uploadMaxBytes || 200 * 1024 * 1024) / 1024 / 1024)} MB each.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="upload-zone customer-dropzone"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  upload(event.dataTransfer.files);
                }}
                aria-label="Choose or drop files to upload"
              >
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept={accepted
                    .split(",")
                    .map((ext) => `.${ext.trim().toLowerCase()}`)
                    .join(",")}
                  onChange={(event) => {
                    upload(event.target.files);
                    event.target.value = "";
                  }}
                />
                <span className="upload-icon">
                  <CloudUpload size={22} />
                </span>
                <b>
                  Drop files here, or <u>browse</u>
                </b>
                <span>
                  {shop.sequentialUploads ? "PDF, DOC, DOCX, JPG, PNG · Up to 4 MB each" : shop.customerPage?.uploadHelp ||
                    `${accepted} · Up to 200 MB each`}
                </span>
              </button>
              {uploadProgress && (
                <div
                  className="upload-progress"
                  role="status"
                  aria-live="polite"
                >
                  <div>
                    <b>
                      Uploading {uploadProgress.names[0]}
                      {uploadProgress.names.length > 1
                        ? ` and ${uploadProgress.names.length - 1} more`
                        : ""}
                    </b>
                    <span>{uploadProgress.percent}%</span>
                  </div>
                  <progress
                    max="100"
                    value={uploadProgress.percent}
                    aria-label="Upload progress"
                  />
                  <button
                    className="btn outline"
                    type="button"
                    onClick={() => requestRef.current?.abort()}
                  >
                    Cancel upload
                  </button>
                </div>
              )}
              {uploadError && (
                <p className="customer-error" role="alert">
                  {uploadError}
                </p>
              )}
              {files.map((file) => (
                <CustomerFile
                  key={file.id}
                  file={file}
                  onRange={updateRange}
                  onRemove={removeFile}
                />
              ))}
            </section>
            <SmartPrintPanel files={files} preparedFiles={preparedFiles} shop={shop}
              slug={slug} options={{ paper, color, sides, copies, orientation }}
              quote={quote} onApply={applyOptions} onRange={updateRange} />
            <section className="customer-step-card">
              <div className="customer-section-title">
                <span>02</span>
                <div>
                  <h2>Print options</h2>
                  <p>Choose how your pages should be prepared.</p>
                </div>
              </div>
              <div className="customer-options-grid">
                <label>
                  Paper size
                  <select
                    value={paper}
                    onChange={(event) => setPaper(event.target.value)}
                  >
                    {pageSizes.map((size) => (
                      <option key={size}>{size}</option>
                    ))}
                  </select>
                </label>
                <fieldset>
                  <legend>Color</legend>
                  <div className="customer-segment">
                    <button
                      type="button"
                      aria-pressed={color === "bw"}
                      onClick={() => setColor("bw")}
                    >
                      Black &amp; white
                    </button>
                    <button
                      type="button"
                      aria-pressed={color === "color"}
                      disabled={!shop.capabilities?.color}
                      onClick={() => setColor("color")}
                    >
                      Color
                    </button>
                  </div>
                </fieldset>
                <fieldset>
                  <legend>Print sides</legend>
                  <div className="customer-segment">
                    <button
                      type="button"
                      aria-pressed={sides === "simplex"}
                      onClick={() => setSides("simplex")}
                    >
                      Single
                    </button>
                    <button
                      type="button"
                      aria-pressed={sides === "duplex"}
                      disabled={!shop.capabilities?.duplex}
                      onClick={() => setSides("duplex")}
                    >
                      Double-sided
                    </button>
                  </div>
                </fieldset>
                <label>
                  Orientation
                  <select
                    value={orientation}
                    onChange={(event) => setOrientation(event.target.value)}
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </label>
                <label>
                  Copies
                  <div className="copies-control">
                    <button
                      type="button"
                      aria-label="Remove one copy"
                      disabled={copies <= 1}
                      onClick={() =>
                        setCopies((value) => Math.max(1, value - 1))
                      }
                    >
                      <Minus size={16} />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={copies}
                      aria-label="Copies"
                      onChange={(event) =>
                        setCopies(
                          Math.min(
                            50,
                            Math.max(1, Number(event.target.value) || 1),
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      aria-label="Add one copy"
                      disabled={copies >= 50}
                      onClick={() =>
                        setCopies((value) => Math.min(50, value + 1))
                      }
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </label>
              </div>
            </section>
            <section className="customer-step-card">
              <div className="customer-section-title">
                <span>03</span>
                <div>
                  <h2>Payment</h2>
                  <p>
                    Choose online payment or request cash approval from the
                    shop.
                  </p>
                </div>
              </div>
              <fieldset className="customer-payment-options">
                <legend>How would you like to pay?</legend>
                <button
                  type="button"
                  aria-pressed={paymentMethod === "online"}
                  onClick={() => setPaymentMethod("online")}
                >
                  <CreditCardIcon />
                  Online payment
                </button>
                <button
                  type="button"
                  aria-pressed={paymentMethod === "cash"}
                  onClick={() => setPaymentMethod("cash")}
                >
                  <span className="rupee-mark">₹</span>Cash at shop
                </button>
              </fieldset>
              {paymentMethod === "cash" && (
                <p className="customer-hint">
                  The shop owner must approve your cash request before printing
                  starts.
                </p>
              )}
              {paymentMethod === "online" && (
                <p className="customer-hint">
                  Online payment availability depends on the shop’s configured
                  payment method.
                </p>
              )}
            </section>
            {pickup}
          </section>
          <aside className="customer-order-card">
            <div className="order-card-title">
              <span className="eyebrow">YOUR ORDER</span>
              <span className="secure-pill">
                <ShieldCheck size={14} /> Secure
              </span>
            </div>
            <h2>Print summary</h2>
            <div className="order-summary-row">
              <span>Documents</span>
              <b>
                {files.length} {files.length === 1 ? "file" : "files"}
              </b>
            </div>
            <div className="order-summary-row">
              <span>Pages × copies</span>
              <b>{selectedPageTotal || "—"}</b>
            </div>
            <div className="order-summary-row">
              <span>
                {color === "color" ? "Color" : "Black & white"} ·{" "}
                {sides === "duplex" ? "Double-sided" : "Single-sided"}
              </span>
              <b>{quote ? money(quote.subtotal) : "—"}</b>
            </div>
            {quote && (
              <>
                <div className="order-summary-row">
                  <span>Service fee</span>
                  <b>{money(quote.fee)}</b>
                </div>
                {quote.taxRate > 0 && (
                  <div className="order-summary-row">
                    <span>Tax ({quote.taxRate}%)</span>
                    <b>{money(quote.taxAmount)}</b>
                  </div>
                )}
              </>
            )}
            <div className="order-summary-row">
              <span>Orientation</span>
              <b>{orientation}</b>
            </div>
            <div className="order-total-row">
              <b>Estimated total</b>
              <strong>{quote ? money(quote.total) : "—"}</strong>
            </div>
            {quote?.pagesRemaining != null && (
              <p
                className={`quota-note${quote.quotaExceeded ? " quota-error" : ""}`}
              >
                {quote.quotaExceeded
                  ? `This shop has ${quote.pagesRemaining} subscription pages remaining.`
                  : `${quote.pagesRemaining} subscription pages remaining at this shop.`}
              </p>
            )}
            {checkoutError && (
              <p className="customer-error" role="alert">
                {checkoutError}
              </p>
            )}
            {quoteError && (
              <p className="customer-error" role="alert">
                {quoteError}
              </p>
            )}
            {!reviewing ? (
              <button
                className="customer-checkout-button"
                type="button"
                disabled={
                  !files.length ||
                  !quote ||
                  Boolean(quote.quotaExceeded) ||
                  Boolean(quoteError)
                }
                onClick={() => setReviewing(true)}
              >
                Review order <ChevronRight size={17} />
              </button>
            ) : (
              <div className="customer-review">
                <div>
                  <BadgeCheck size={17} />
                  <b>Review before payment</b>
                </div>
                <p>
                  {selectedPageTotal} printed pages · {copies}{" "}
                  {copies === 1 ? "copy" : "copies"} · {paper} ·{" "}
                  {color === "color" ? "Color" : "Black & white"} ·{" "}
                  {sides === "duplex" ? "Double-sided" : "Single-sided"} ·{" "}
                  {orientation}
                </p>
                <div className="customer-review-actions">
                  <button
                    className="btn outline"
                    onClick={() => setReviewing(false)}
                  >
                    Edit order
                  </button>
                  <button
                    className="customer-checkout-button"
                    disabled={
                      checkingOut || !quote || Boolean(quote.quotaExceeded)
                    }
                    onClick={submitOrder}
                  >
                    {checkingOut
                      ? "Submitting…"
                      : paymentMethod === "cash"
                        ? "Request cash approval"
                        : "Continue to payment"}
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            )}
            <div className="checkout-trust">
              <ShieldCheck size={15} />
              Your files stay private and are shared with this shop for
              printing.
            </div>
            {pickup}
          </aside>
        </div>
      </div>
      {paymentQr && (
        <PaymentDialog
          slug={slug}
          shop={shop}
          order={pendingOrder}
          go={go}
          onClose={() => setPaymentQr(false)}
        />
      )}
    </main>
  );
}
