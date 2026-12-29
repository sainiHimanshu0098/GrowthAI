import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Printer,
  ShieldCheck,
  X,
  Wifi,
  Cable,
} from "lucide-react";
import { api } from "./helpers.js";
import ModuleHeading from "./ModuleHeading.jsx";
export default function PrinterModule({
  shop,
  saving,
  onSave,
  notify,
  refresh,
}) {
  const [printers, setPrinters] = useState([]);
  const [agentBusy, setAgentBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const lastSeen = shop?.printAgentLastSeen
    ? new Date(shop.printAgentLastSeen)
    : null;
  const agentOnline = lastSeen && Date.now() - lastSeen.getTime() <= 45000;
  const downloadTestPage = async () => {
    setTestBusy(true);
    try {
      const { createPrintTestPage } =
        await import("../../shared/print-test-page.js");
      const bytes = await createPrintTestPage();
      const url = URL.createObjectURL(
        new Blob([bytes], { type: "application/pdf" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "growth-ai-printer-test.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      notify("Test PDF downloaded. Open it and print from Windows.");
    } catch (error) {
      notify(error.message);
    } finally {
      setTestBusy(false);
    }
  };
  const pairAgent = async () => {
    setAgentBusy(true);
    try {
      const data = await api("/owner/print-agent/token", {
        method: "POST",
        body: JSON.stringify({}),
      });
      const config = {
        apiBaseUrl: location.origin,
        token: data.token,
        agentId: shop?.slug ? "growth-ai-" + shop.slug : "growth-ai-shop",
      };
      const blob = new Blob([JSON.stringify(config, null, 2)], {
        type: "application/json",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "print-agent-config.json";
      link.click();
      URL.revokeObjectURL(link.href);
      notify("Private print agent config downloaded. Keep it secret.");
    } catch (error) {
      notify(error.message);
    } finally {
      setAgentBusy(false);
    }
  };
  useEffect(
    () =>
      setPrinters(
        shop?.printers?.length
          ? shop.printers
          : [
              {
                name: shop?.printer?.name || "Main counter printer",
                model: "",
                connectionType: "usb",
                status:
                  shop?.printer?.status === "active" ? "active" : "inactive",
              },
            ],
      ),
    [shop?.printers, shop?.printer?.name, shop?.printer?.status],
  );
  const update = (index, key, value) =>
    setPrinters((current) =>
      current.map((printer, i) =>
        i === index ? { ...printer, [key]: value } : printer,
      ),
    );
  return (
    <div className="owner-printer-page">
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={Printer}
          title="Printer check"
          description="Check the agent connection and prepare a test page."
        />
        <p className="owner-hint">
          Agent{" "}
          {agentOnline ? "online" : lastSeen ? "offline" : "not connected"}
          {lastSeen ? ` · Last seen ${lastSeen.toLocaleString()}` : ""}
        </p>
        {!!shop?.printAgentPrinterNames?.length && (
          <p className="owner-hint">
            Windows printers reported: {shop.printAgentPrinterNames.join(", ")}
          </p>
        )}
        <div className="owner-module-footer">
          <span className="owner-hint">
            A connection does not confirm paper output. Print the PDF on the
            shop PC to check.
          </span>
          <button
            className="ow-btn secondary"
            onClick={() => refresh?.().catch((error) => notify(error.message))}
          >
            Refresh status
          </button>
          <button
            className="ow-btn primary"
            disabled={testBusy}
            onClick={downloadTestPage}
          >
            {testBusy ? "Preparing…" : "Download test page"}
          </button>
        </div>
      </section>
      <section className="owner-panel module-card">
        <div className="printer-list-head">
          <ModuleHeading
            icon={Printer}
            title="Your printers"
            description="Choose how each printer connects to the shop computer."
          />
          <button
            className="ow-btn secondary"
            disabled={printers.length >= 20}
            onClick={() =>
              setPrinters((current) => [
                ...current,
                {
                  name: "",
                  model: "",
                  connectionType: "usb",
                  status: "inactive",
                },
              ])
            }
          >
            + Add printer
          </button>
        </div>
        <div className="printer-list">
          {printers.map((printer, index) => (
            <article className="printer-setup-card" key={index}>
              <div className="printer-row">
                <span className="printer-row-icon">
                  <Printer size={18} />
                </span>
                <div className="printer-row-fields">
                  <label className="owner-field">
                    Printer name
                    <input
                      value={printer.name}
                      onChange={(event) =>
                        update(index, "name", event.target.value)
                      }
                      placeholder="Example: HP LaserJet Pro"
                    />
                  </label>
                  <label className="owner-field">
                    Model or location
                    <input
                      value={printer.model || ""}
                      onChange={(event) =>
                        update(index, "model", event.target.value)
                      }
                      placeholder="Optional model / counter"
                    />
                  </label>
                  <label className="owner-field">
                    Connection type
                    <select
                      value={printer.connectionType || "usb"}
                      onChange={(event) =>
                        update(index, "connectionType", event.target.value)
                      }
                    >
                      <option value="usb">USB cable</option>
                      <option value="wifi">Wi-Fi / network</option>
                    </select>
                  </label>
                </div>
                <div className="printer-row-state">
                  <i className={printer.status === "active" ? "online" : ""} />
                  <b>
                    {printer.status === "active"
                      ? "Enabled in settings"
                      : "Disabled in settings"}
                  </b>
                  <button
                    className="printer-toggle"
                    onClick={() =>
                      update(
                        index,
                        "status",
                        printer.status === "active" ? "inactive" : "active",
                      )
                    }
                  >
                    {printer.status === "active" ? "Disable" : "Enable"}
                  </button>
                </div>
                <button
                  className="remove-rate"
                  aria-label="Remove printer"
                  onClick={() =>
                    setPrinters((current) =>
                      current.filter((_, i) => i !== index),
                    )
                  }
                >
                  <X size={15} />
                </button>
              </div>
              <div className="printer-connection-help">
                <span className="printer-help-icon">
                  {printer.connectionType === "wifi" ? (
                    <Wifi size={17} />
                  ) : (
                    <Cable size={17} />
                  )}
                </span>
                <div>
                  <b>
                    {printer.connectionType === "wifi"
                      ? "Set up Wi-Fi or network printer"
                      : "Set up USB printer"}
                  </b>
                  <ol>
                    {printer.connectionType === "wifi" ? (
                      <>
                        <li>
                          Connect the printer to your Wi-Fi and connect this
                          shop PC to the same network.
                        </li>
                        <li>
                          In Windows, open Settings → Bluetooth & devices →
                          Printers & scanners → Add device.
                        </li>
                        <li>
                          Print a Windows test page, then set this printer as
                          default or use its exact Windows printer name in the
                          agent config.
                        </li>
                      </>
                    ) : (
                      <>
                        <li>
                          Connect the printer to this shop PC with its USB cable
                          and turn it on.
                        </li>
                        <li>
                          Install the printer driver, then add it in Windows
                          Settings → Printers & scanners.
                        </li>
                        <li>
                          Print a Windows test page, then set this printer as
                          default or use its exact Windows printer name in the
                          agent config.
                        </li>
                      </>
                    )}
                  </ol>
                </div>
              </div>
            </article>
          ))}
          {!printers.length && (
            <div className="owner-empty">
              <Printer size={22} />
              <b>No printers added</b>
              <span>Add a printer to configure its connection.</span>
            </div>
          )}
        </div>
        <div className="owner-module-footer">
          <span className="owner-hint">
            The saved type is for setup guidance. The Windows agent reports
            whether the printer is actually online.
          </span>
          <button
            className="ow-btn primary"
            disabled={
              saving || printers.some((printer) => !printer.name.trim())
            }
            onClick={() => onSave(printers)}
          >
            {saving ? "Saving…" : "Save printer setup"} <Check size={15} />
          </button>
        </div>
      </section>
      <section className="owner-panel module-card">
        <ModuleHeading
          icon={ShieldCheck}
          title="Windows print agent"
          description="Install once on the shop computer where the printer is installed."
          sand
        />
        <ul className="owner-checklist">
          <li>
            <CheckCircle2 size={16} /> Supports Windows printers connected by
            USB or network
          </li>
          <li>
            <CheckCircle2 size={16} /> Sends approved jobs in queue order, one
            at a time
          </li>
          <li>
            <CheckCircle2 size={16} /> DOC/DOCX needs LibreOffice installed
          </li>
        </ul>
        <div className="owner-module-footer">
          <span className="owner-hint">
            Download the private pairing config and follow print-agent/README.md
            on the shop PC.
          </span>
          <button
            className="ow-btn primary"
            disabled={agentBusy}
            onClick={pairAgent}
          >
            {agentBusy ? "Preparing…" : "Download agent config"}{" "}
            <Check size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
