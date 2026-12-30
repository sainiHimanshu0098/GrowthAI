import React, { useEffect, useState } from "react";
import { MobileNavBackdrop, MobileNavClose, useMobileNavDismiss } from "./MobileNavigation.jsx";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from "lucide-react";
export default function Shell({
  children,
  active = "Overview",
  user,
  signout,
  go,
  adminMode = false,
}) {
  const [open, setOpen] = useState(false);
  useMobileNavDismiss(open, setOpen, 720);
  useEffect(() => { setOpen(false); }, [active]);
  const nav = adminMode
    ? [
        ["Overview", LayoutDashboard, "/admin"],
        ["Shops", Store, "/admin?tab=shops"],
        ["Shop time", Clock, "/admin?tab=shop-time"],
        ["Plans", BriefcaseBusiness, "/admin?tab=plans"],
        ["Customer orders", FileText, "/admin?tab=customers"],
        ["Reports", BarChart3, "/admin?tab=reports"],
        ["Audit log", ShieldCheck, "/admin?tab=audit"],
        ["Themes", Sparkles, "/admin?tab=themes"],
        ["Customer page", Globe, "/admin?tab=customer-page"],
        ["Admin setting", Settings, "/admin?tab=settings"],
        ["Admin profile", Users, "/admin?tab=profile"],
      ]
    : [
        ["Overview", LayoutDashboard, "/dashboard"],
        ["Print jobs", FileText, "/jobs"],
        ["Shop settings", Settings, "/settings"],
        ["Team", Users, "/team"],
      ];
  return (
    <div className={`app-shell ${adminMode ? "admin-shell" : ""}`}>
      <MobileNavBackdrop open={open} onClose={() => setOpen(false)} />
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <MobileNavClose onClose={() => setOpen(false)} />
        <a className="brand" onClick={() => { setOpen(false); go("/"); }}>
          <span className="brand-icon">
            <Printer size={17} />
          </span>{" "}
          Growth Ai
        </a>
        <div className="workspace-label">
          {adminMode ? "PLATFORM" : "YOUR WORKSPACE"}
        </div>
        <div className="workspace">
          <span className="workspace-avatar">{adminMode ? "P" : "C"}</span>
          <div>
            <b>{adminMode ? "Growth Ai Admin" : "Cedar & Ink"}</b>
            <small>{adminMode ? "Platform workspace" : "Growth plan"}</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {nav.map(([n, Icon, url]) => (
            <a
              key={n}
              className={active === n ? "active" : ""}
              onClick={() => {
                go(url);
                setOpen(false);
              }}
            >
              <Icon size={17} />
              {n}
              {n === "Print jobs" && <span className="nav-count">4</span>}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-box">
            <div className="help-icon">
              <CircleHelp size={16} />
            </div>
            <b>Need a hand?</b>
            <p>Our team is happy to help.</p>
            <button>
              Visit help center <ArrowUpRight size={13} />
            </button>
          </div>
          <button className="profile-row" onClick={signout}>
            <span className="profile-avatar">{user?.name?.[0] || "M"}</span>
            <span>
              <b>{user?.name || "Maya Sharma"}</b>
              <small>
                {user?.role === "admin" ? "Platform admin" : "Shop owner"}
              </small>
            </span>
            <LogOut size={15} />
          </button>
        </div>
      </aside>
      <div className="main-area">
        <header className="dash-top">
          <button className="mobile-menu" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Menu size={20} />
          </button>
          <div className="breadcrumbs">
            <span>{adminMode ? "Platform" : "Cedar & Ink"}</span>
            <ChevronRight size={14} />
            <b>{active}</b>
          </div>
          <div className="top-actions">
            <button
              className="icon-button"
              aria-label="Search"
              onClick={() =>
                adminMode &&
                window.dispatchEvent(new Event("growthai:admin-search"))
              }
            >
              <Search size={17} />
            </button>
            <button
              className="icon-button has-dot"
              aria-label="Notifications"
              onClick={() =>
                adminMode &&
                window.dispatchEvent(new Event("growthai:admin-notifications"))
              }
            >
              <Bell size={17} />
            </button>
            {adminMode ? (
              <button
                className="top-avatar"
                aria-label="Admin profile"
                onClick={() => go("/admin?tab=profile")}
              >
                {user?.name?.[0] || "P"}
              </button>
            ) : (
              <span className="top-avatar">{user?.name?.[0] || "M"}</span>
            )}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
