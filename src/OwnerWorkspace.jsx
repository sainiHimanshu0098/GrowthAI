import React, { useEffect, useState } from "react";
import MasterImageTools from "./MasterImageTools";
import {BookOpen, ChevronDown, CircleHelp, LayoutDashboard, LogOut, Printer, Cog, Settings, ArrowUpRight, ChevronRight, CreditCard, Globe, Menu, Moon, Store, Sun} from "lucide-react";
import { api } from "./owner/helpers.js";
import Dashboard from "./owner/Dashboard.jsx";
import PrinterModule from "./owner/PrinterModule.jsx";
import PageManagement from "./owner/PageManagement.jsx";
import SubscriptionModule from "./owner/SubscriptionModule.jsx";
import PaymentModule from "./owner/PaymentModule.jsx";
import AccountSettings from "./owner/AccountSettings.jsx";
import ProfileModule from "./owner/ProfileModule.jsx";
import { MobileNavBackdrop, MobileNavClose, useMobileNavDismiss } from "./shared/MobileNavigation.jsx";
export default function OwnerWorkspace({ user, signout, go, path, notify }) {
  const [summary, setSummary] = useState(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useMobileNavDismiss(menuOpen, setMenuOpen, 700);
  useEffect(() => { setMenuOpen(false); }, [path]);
  const [theme, setTheme] = useState(
    () => localStorage.getItem("growthai-theme") || "light",
  );
  const [seasonalTheme, setSeasonalTheme] = useState(
    () => localStorage.getItem("growthai-seasonal-theme") || "",
  );
  const [pageDesign, setPageDesign] = useState(
    () => localStorage.getItem("growthai-page-design") || "",
  );
  useEffect(() => {
    const seasonalChanged = (event) =>
      setSeasonalTheme(
        event.detail ||
          localStorage.getItem("growthai-seasonal-theme") ||
          "none",
      );
    const designChanged = (event) =>
      setPageDesign(
        event.detail ||
          localStorage.getItem("growthai-page-design") ||
          "classic",
      );
    window.addEventListener("growthai:seasonal-theme", seasonalChanged);
    window.addEventListener("storage", seasonalChanged);
    window.addEventListener("growthai:page-design", designChanged);
    window.addEventListener("storage", designChanged);
    return () => {
      window.removeEventListener("growthai:seasonal-theme", seasonalChanged);
      window.removeEventListener("storage", seasonalChanged);
      window.removeEventListener("growthai:page-design", designChanged);
      window.removeEventListener("storage", designChanged);
    };
  }, []);
  useEffect(() => {
    if (summary?.seasonalTheme) setSeasonalTheme(summary.seasonalTheme);
    if (summary?.customerPageDesign) setPageDesign(summary.customerPageDesign);
  }, [summary?.seasonalTheme, summary?.customerPageDesign]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("growthai-theme", theme);
  }, [theme]);
  useEffect(() => {
    let live = true;
    const load = () => api("/owner/summary")
      .then(value => { if (live) setSummary(value); })
      .catch((error) => { if (live) notify(error.message); });
    load();
    const timer = setInterval(() => { if (path === "/dashboard") load(); }, 15000);
    return () => { live = false; clearInterval(timer); };
  }, [path]);
  const nav = [
    ["Dashboard", LayoutDashboard, "/dashboard"],
    ["Add printer", Printer, "/owner/printer"],
    ["Page management", BookOpen, "/owner/pages"],
    ["Payment setting", CreditCard, "/owner/payment"],
    ["Master module", Cog, "/owner/master"],
    ["Setting", Settings, "/owner/account"],
    ["Manage profile", Store, "/owner/profile"],
    ["Subscription", CreditCard, "/owner/subscription"],
  ];
  const active = path.startsWith("/jobs")
    ? "Dashboard"
    : nav.find(
        ([, , url]) => url !== "/dashboard" && path.startsWith(url),
      )?.[0] || "Dashboard";
  const shop = summary?.shop;
  const customerUrl = shop?.slug
    ? `/shop/${encodeURIComponent(shop.slug)}`
    : "/shop";
  const refresh = async () => setSummary(await api("/owner/summary"));
  const saveShop = async (payload) => {
    setSaving(true);
    try {
      await api("/owner/shop", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await refresh();
      notify("Shop settings saved.");
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };
  const moduleContent =
    active === "Dashboard" ? (
      <Dashboard
        summary={summary}
        search={search}
        setSearch={setSearch}
        refresh={refresh}
        notify={notify}
        go={go}
      />
    ) : active === "Add printer" ? (
      <PrinterModule
        shop={shop}
        saving={saving}
        notify={notify}
        refresh={refresh}
        onSave={async (printers) => {
          setSaving(true);
          try {
            await api("/owner/printers", {
              method: "PATCH",
              body: JSON.stringify({ printers }),
            });
            await refresh();
            notify("Printer settings saved.");
          } catch (error) {
            notify(error.message);
          } finally {
            setSaving(false);
          }
        }}
      />
    ) : active === "Page management" ? (
      <PageManagement shop={shop} saving={saving} saveShop={saveShop} />
    ) : active === "Master module" ? (
      <MasterImageTools path={path} go={go} />
    ) : active === "Payment setting" ? (
      <PaymentModule
        shop={shop}
        saving={saving}
        saveShop={saveShop}
        notify={notify}
      />
    ) : active === "Setting" ? (
      <AccountSettings user={user} notify={notify} />
    ) : active === "Subscription" ? (
      <SubscriptionModule
        shop={shop}
        subscription={summary?.subscription}
        renewalReminderDays={summary?.renewalReminderDays}
        go={go}
        refresh={refresh}
        notify={notify}
      />
    ) : (
      <ProfileModule
        shop={shop}
        saving={saving}
        saveShop={saveShop}
        go={go}
        notify={notify}
      />
    );
  const ownerAccessAllowed =
    user?.role !== "owner" || !shop || shop.subscriptionAccess !== false;
  const ownerManagementModule = [
    "Subscription",
    "Setting",
    "Manage profile",
    "Payment setting",
  ].includes(active);
  const content =
    ownerAccessAllowed || ownerManagementModule ? (
      moduleContent
    ) : (
      <section className="owner-panel subscription-gate">
        <span className="owner-eyebrow">SUBSCRIPTION REQUIRED</span>
        <h2>Your free trial has ended</h2>
        <p>
          Your owner account remains available. Renew or ask the platform
          administrator to activate a plan to resume uploads, print jobs,
          printer connection, and document tools.
        </p>
        <button
          className="ow-btn primary"
          onClick={() => go("/owner/subscription")}
        >
          Open subscription <ArrowUpRight size={15} />
        </button>
      </section>
    );
  const masterToolKey = path.match(/^\/owner\/master\/tools\/([^/?]+)/)?.[1];
  const masterToolPage = path.startsWith("/owner/master/document")
    ? "Document Tool"
    : path.startsWith("/owner/master/passport")
      ? "Passport Size Photo Auto Maker"
      : {
          "pdf-merge": "PDF Combine",
          "pdf-split": "PDF Split",
          "image-pdf": "Image to PDF",
          "pdf-image": "PDF to Image",
          "pdf-photo-extract": "PDF Photo Extractor",
          "image-resize": "Image KB Resizer",
          "photo-edit": "Rotate & Crop",
          "pdf-brightness": "Scan Brightness",
          "pdf-compress": "PDF Compressor",
          "id-print": "ID Front & Back Print",
          "photo-joiner": "Passport Photo Joiner",
          "four-photo": "4 Photo Print Layout",
          "background-remover": "Background Remover",
          "photo-sign-thumb": "Photo, Sign & Thumb Crop",
          "name-date-photo": "Name, Date & Sign Photo Maker",
          "qr-maker": "QR Code Maker",
          "id-card-cutter": "ID Card Cutter",
          "smart-id-maker": "Smart ID Maker",
          "document-scanner": "Document Scanner",
          "whatsapp-cropper": "WhatsApp Photo Cropper",
          "ai-document-scanner": "AI Document Scanner",
          "blur-redact": "Blur & Redact",
          "pdf-cut-paste": "PDF Cut & Paste",
          "pdf-to-word": "PDF to Word",
          "pdf-watermark": "PDF Watermark",
          "pdf-password": "PDF Password",
          "zip-create": "ZIP Creator",
          "zip-extract": "Extract ZIP",
          "custom-pdf": "Custom PDF Generator",
          "image-collection": "Custom Image Collection",
          "typing-master": "Typing Master",
          "omr-generator": "OMR Sheet Generator",
          "paper-cover": "Notebook Cover Maker",
          "resume-maker": "Resume Maker",
          "youtube-helper": "YouTube Title & Tag Helper",
          "age-calculator": "Age Calculator",
          "basic-calculator": "Basic Calculator",
          "interest-calculator": "Interest Calculator",
        }[masterToolKey] || "";
  const title =
    active === "Dashboard"
      ? ["Shop dashboard", "A clear view of today’s work."]
      : {
          "Add printer": [
            "Printer setup",
            "See which printer is registered and update its connection status.",
          ],
          "Page management": [
            "Page management",
            "Manage page rates, print options, accepted files, service fee, and GST.",
          ],
          "Master module": [masterToolPage || "Master module", ""],
          Subscription: [
            "Subscription",
            "Check your plan, active status, and next billing date.",
          ],
          "Payment setting": [
            "Payment settings",
            "Add your UPI details and upload a payment QR.",
          ],
          Setting: [
            "Owner account",
            "Change your name, username, email, and password.",
          ],
          "Manage profile": [
            "Manage shop profile",
            "Update the details customers see on your shop page.",
          ],
        }[active];

  return (
    <div
      className={
        "owner-layout seasonal-" +
        (seasonalTheme || summary?.seasonalTheme || "none") +
        " design-" +
        (pageDesign || summary?.customerPageDesign || "classic")
      }
    >
      <MobileNavBackdrop open={menuOpen} onClose={() => setMenuOpen(false)} />
      <aside className={`owner-sidebar ${menuOpen ? "open" : ""}`}>
        <MobileNavClose onClose={() => setMenuOpen(false)} />
        <a className="owner-brand" onClick={() => { setMenuOpen(false); go("/"); }}>
          <span>
            <Printer size={17} />
          </span>{" "}
          Growth Ai
        </a>
        <div className="owner-workspace">
          <span className="owner-shop-mark">C</span>
          <div>
            <b>{shop?.name || "Your shop"}</b>
            <small>Owner workspace</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="owner-nav-label">SHOP MODULES</div>
        <nav className="owner-nav">
          {nav.map(([label, Icon, url]) => (
            <button
              key={label}
              className={active === label ? "active" : ""}
              onClick={() => {
                go(url);
                setMenuOpen(false);
              }}
            >
              <Icon size={17} />
              <span>{label}</span>
              {label === "Add printer" && (
                <i
                  className={`nav-dot ${shop?.printer?.status === "active" ? "online" : ""}`}
                />
              )}
            </button>
          ))}
        </nav>
        <div className="owner-sidebar-foot">
          <div className="owner-help">
            <CircleHelp size={16} />
            <b>Shop workspace</b>
            <small>Print settings in one place.</small>
          </div>
          <button className="owner-user" onClick={signout}>
            <span>{user?.name?.[0] || "O"}</span>
            <b>
              {user?.name || "Shop owner"}
              <small>Sign out</small>
            </b>
            <LogOut size={15} />
          </button>
        </div>
      </aside>
      <main className="owner-main">
        <header className="owner-topbar">
          <button
            className="owner-menu-button"
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={19} />
          </button>
          <div>
            <span>{shop?.name || "Your shop"}</span>
            <ChevronRight size={14} />
            <b>{active}</b>
          </div>
          <button
            className="theme-toggle"
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            onClick={() =>
              setTheme((value) => (value === "dark" ? "light" : "dark"))
            }
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === "dark" ? "Light" : "Dark"}</span>
          </button>
          <button
            className="owner-top-avatar account-shortcut"
            title="Account settings"
            aria-label="Open account settings"
            onClick={() => go("/owner/account")}
          >
            {user?.name?.[0] || "O"}
          </button>
        </header>
        <section className="owner-content">
          <div className="owner-page-heading">
            <div>
              <span className="owner-eyebrow">
                OWNER WORKSPACE · {active.toUpperCase()}
              </span>
              <h1>{title[0]}</h1>
              {(active === "Dashboard" || title[1]) && (
                <p>
                  {active === "Dashboard" ? (
                    <>
                      Jobs are shown with private <b>SRN IDs</b>, not customer
                      contact details.
                    </>
                  ) : (
                    title[1]
                  )}
                </p>
              )}
            </div>
            {active === "Dashboard" && (
              <button
                className="ow-btn secondary"
                onClick={() => go(customerUrl)}
              >
                <Globe size={15} /> Customer page <ArrowUpRight size={14} />
              </button>
            )}
          </div>
          {content}
        </section>
      </main>
    </div>
  );
}
