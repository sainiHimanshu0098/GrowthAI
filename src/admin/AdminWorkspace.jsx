import AdminShops from "./AdminShops.jsx";
import AdminShopTime from "./AdminShopTime.jsx";
import AdminPlans from "./AdminPlans.jsx";
import AdminCustomerRecords from "./AdminCustomerRecords.jsx";
import AdminThemes from "./AdminThemes.jsx";
import AdminCustomerPage from "./AdminCustomerPage.jsx";
import AdminProfile from "./AdminProfile.jsx";
import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  FileText,
  Search,
  ShieldCheck,
  Store,
} from "lucide-react";
import { api, money, date } from "../shared/helpers.js";
import Shell from "../shared/Shell.jsx";
import { Stat, StatusPill } from "../shared/Stat.jsx";
import {
  AdminAudit,
  AdminNotifications,
  AdminReports,
  AdminShopDetail,
  AdminSubscriptionPaymentSettings,
  AdminSubscriptionPayments,
} from "../AdminExtras.jsx";
function AdminSettings() {
  return null;
}
export default function Admin({
  user,
  signout,
  go,
  notify,
  path,
  onUserChange,
}) {
  const [data, setData] = useState(null),
    [tab, setTab] = useState(
      new URLSearchParams(path.split("?")[1]).get("tab") || "overview",
    ),
    [searchOpen, setSearchOpen] = useState(false),
    [searchText, setSearchText] = useState(""),
    [searchRecords, setSearchRecords] = useState([]),
    [noticesOpen, setNoticesOpen] = useState(false),
    [jobsPage, setJobsPage] = useState(0),
    [jobsPageData, setJobsPageData] = useState({
      jobs: [],
      total: 0,
      pages: 0,
    });
  useEffect(() => {
    setTab(new URLSearchParams(path.split("?")[1]).get("tab") || "overview");
    setJobsPage(0);
  }, [path]);
  const refresh = () =>
    api("/admin/overview")
      .then(setData)
      .catch((error) => notify(error.message));
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (tab !== "shop-time") return;
    const update = () => api("/admin/overview")
      .then(setData)
      .catch((error) => notify(error.message));
    update();
    const timer = setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [tab]);
  useEffect(() => {
    if (tab === "overview")
      api("/admin/jobs?page=" + (jobsPage + 1) + "&limit=10")
        .then(setJobsPageData)
        .catch((error) => notify(error.message));
  }, [tab, jobsPage]);
  useEffect(() => {
    const openSearch = () => {
      setSearchOpen(true);
      setNoticesOpen(false);
    };
    const openNotifications = () => {
      setNoticesOpen((value) => !value);
      setSearchOpen(false);
    };
    window.addEventListener("growthai:admin-search", openSearch);
    window.addEventListener("growthai:admin-notifications", openNotifications);
    return () => {
      window.removeEventListener("growthai:admin-search", openSearch);
      window.removeEventListener(
        "growthai:admin-notifications",
        openNotifications,
      );
    };
  }, []);
  const setStatus = async (shop, status) => {
    const reason = prompt(
      (status === "suspended" ? "Suspend " : "Reactivate ") +
        shop.name +
        ". Enter a reason:",
    );
    if (!reason) return;
    try {
      await api("/admin/shops/" + shop._id + "/status", {
        method: "PATCH",
        body: JSON.stringify({ status, reason }),
      });
      await refresh();
      notify("Shop " + status + ".");
    } catch (error) {
      notify(error.message);
    }
  };
  const query = searchText.trim().toLowerCase(),
    matchingShops = (data?.shops || [])
      .filter((shop) =>
        (shop.name + " " + shop.slug + " " + shop.city)
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 5),
    cashRequests = (data?.jobs || []).filter(
      (job) => job.status === "cash_approval",
    );
  useEffect(() => {
    if (!query) {
      setSearchRecords([]);
      return;
    }
    let live = true;
    const timer = setTimeout(
      () =>
        api(
          "/admin/customer-records?limit=5&search=" +
            encodeURIComponent(searchText.trim()),
        )
          .then((result) => {
            if (live) setSearchRecords(result.records || []);
          })
          .catch(() => {
            if (live) setSearchRecords([]);
          }),
      180,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);
  const active =
      tab === "shop-time" ? "Shop time" : tab === "overview"
        ? "Overview"
        : tab === "shops"
          ? "Shops"
          : tab === "plans"
            ? "Plans"
            : tab === "customers"
              ? "Customer orders"
              : tab === "reports"
                ? "Reports"
                : tab === "shop"
                  ? "Shop details"
                  : tab === "settings"
                    ? "Admin setting"
                    : tab === "themes"
                      ? "Themes"
                      : tab === "customer-page"
                        ? "Customer page"
                        : tab === "profile"
                          ? "Admin profile"
                          : "Audit log",
    title =
      tab === "shop-time" ? "Shop time" : tab === "overview"
        ? "Admin dashboard"
        : tab === "shops"
          ? "Shop directory"
          : tab === "plans"
            ? "Subscription plans"
            : tab === "customers"
              ? "Customer orders"
              : tab === "reports"
                ? "Platform reports"
                : tab === "shop"
                  ? "Shop details"
                  : tab === "settings"
                    ? "Admin settings"
                    : tab === "themes"
                      ? "Themes"
                      : tab === "customer-page"
                        ? "Customer page"
                        : tab === "profile"
                          ? "Admin profile"
                          : "Platform audit log";
  return (
    <Shell adminMode user={user} signout={signout} go={go} active={active}>
      <div className="dash-content">
        <div className="dash-heading">
          <div>
            <div className="eyebrow">PLATFORM CONTROL ROOM</div>
            <h1>{title}</h1>
            <p>Platform activity, shop accounts, plans, and access settings.</p>
          </div>
          <div className="heading-actions">
            <span className="admin-badge">
              <ShieldCheck size={14} /> Admin access
            </span>
          </div>
        </div>
        {searchOpen && (
          <div className="admin-quick-search">
            <label>
              <Search size={17} />
              <input
                autoFocus
                placeholder="Search shops, SRN IDs, or job refs"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
              />
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchText("");
                }}
              >
                Close
              </button>
            </label>
            {query && (
              <div className="admin-search-results">
                {matchingShops.map((shop) => (
                  <button
                    key={shop._id}
                    onClick={() => {
                      setSearchOpen(false);
                      go("/admin?tab=shop&shop=" + shop._id);
                    }}
                  >
                    <Store size={15} />
                    <span>
                      <b>{shop.name}</b>
                      <small>{shop.slug}</small>
                    </span>
                  </button>
                ))}
                {searchRecords.map((record) => (
                  <button
                    key={record._id}
                    onClick={() => {
                      setSearchOpen(false);
                      go(
                        "/admin?tab=customers&search=" +
                          encodeURIComponent(record.customerSrn || record.ref),
                      );
                    }}
                  >
                    <FileText size={15} />
                    <span>
                      <b>
                        {record.ref} · {record.shop?.name || "Shop"}
                      </b>
                      <small>
                        {record.customerSrn || "No SRN"} · {record.pages} pages
                        · {record.status}
                      </small>
                    </span>
                  </button>
                ))}
                {!matchingShops.length && !searchRecords.length && (
                  <p>No matching shops or orders.</p>
                )}
              </div>
            )}
          </div>
        )}
        {noticesOpen && (
          <AdminNotifications
            data={data}
            go={go}
            onClose={() => setNoticesOpen(false)}
          />
        )}
        {tab === "overview" && (
          <div className="stats-grid">
            <Stat
              label="Active shops"
              value={data?.active ?? "—"}
              meta="Across the platform"
              icon={Store}
              color="sage"
            />
            <Stat
              label="Suspended shops"
              value={data?.suspended ?? "—"}
              meta="Require review"
              icon={ShieldCheck}
              color="peach"
            />
            <Stat
              label="Jobs today"
              value={data?.jobsToday ?? "—"}
              meta="Orders created today"
              icon={FileText}
              color="sand"
            />
            <Stat
              label="Paid volume"
              value={money(data?.revenue)}
              meta="Paid orders"
              icon={BarChart3}
              color="lavender"
            />
          </div>
        )}
        {tab === "settings" ? (
          <AdminSettings notify={notify} />
        ) : tab === "themes" ? (
          <AdminThemes notify={notify} />
        ) : tab === "customer-page" ? (
          <AdminCustomerPage notify={notify} />
        ) : tab === "profile" ? (
          <AdminProfile
            user={user}
            notify={notify}
            onUserChange={onUserChange}
          />
        ) : tab === "plans" ? (
          <>
            <AdminPlans
              plans={data?.plans || []}
              notify={notify}
              onCreated={refresh}
            />
            <AdminSubscriptionPayments notify={notify} />
            <AdminSubscriptionPaymentSettings notify={notify} />
          </>
        ) : tab === "customers" ? (
          <AdminCustomerRecords shops={data?.shops || []} notify={notify} />
        ) : tab === "reports" ? (
          <AdminReports notify={notify} />
        ) : tab === "shop" ? (
          <AdminShopDetail
            shopId={new URLSearchParams(path.split("?")[1]).get("shop")}
            go={go}
            notify={notify}
          />
        ) : tab === "shop-time" ? (
          <AdminShopTime shops={data?.shops || []} loading={!data} />
        ) : tab === "shops" ? (
          <AdminShops
            shops={data?.shops || []}
            plans={data?.plans || []}
            shopToday={data?.shopToday || {}}
            notify={notify}
            onCreated={refresh}
            setStatus={setStatus}
            go={go}
          />
        ) : tab === "audit" ? (
          <AdminAudit shops={data?.shops || []} notify={notify} />
        ) : (
          <div className="admin-overview-grid">
            <section className="panel jobs-panel">
              <div className="panel-head">
                <div>
                  <h2>Today by shop</h2>
                  <p>Completed print pages and orders created today.</p>
                </div>
                <button
                  className="btn link"
                  onClick={() => go("/admin?tab=shops")}
                >
                  Shop directory <ArrowRight size={14} />
                </button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>SHOP</th>
                      <th>ORDERS TODAY</th>
                      <th>PAGES PRINTED TODAY</th>
                      <th>COMPLETED JOBS</th>
                      <th>PAID TODAY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.shops || []).map((shop) => {
                      const activity = data?.shopToday?.[shop._id] || {};
                      return (
                        <tr key={shop._id}>
                          <td>
                            <b>{shop.name}</b>
                            <small>{shop.slug}</small>
                          </td>
                          <td>{activity.orders || 0}</td>
                          <td>
                            <b>{activity.printedPages || 0}</b>
                          </td>
                          <td>{activity.completedJobs || 0}</td>
                          <td>{money(activity.paidRevenue || 0)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="panel jobs-panel">
              <div className="panel-head">
                <div>
                  <h2>Recent platform jobs</h2>
                  <p>Page {jobsPage + 1} · 10 jobs per page</p>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>JOB</th>
                      <th>SHOP</th>
                      <th>PAGES</th>
                      <th>AMOUNT</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(jobsPageData.jobs || []).map((job) => (
                      <tr key={job._id}>
                        <td>
                          <b>{job.ref}</b>
                          <small>
                            {job.customerSrn || "—"} · {date(job.createdAt)}
                          </small>
                        </td>
                        <td>{job.shop?.name}</td>
                        <td>{job.pages}</td>
                        <td>{money(job.amount)}</td>
                        <td>
                          <StatusPill status={job.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="admin-pagination">
                <span>
                  {jobsPageData.total
                    ? `Showing ${jobsPage * 10 + 1}–${Math.min(jobsPage * 10 + 10, jobsPageData.total)} of ${jobsPageData.total}`
                    : "No jobs today"}
                </span>
                <div>
                  <button
                    className="btn outline"
                    disabled={jobsPage === 0}
                    onClick={() => setJobsPage((page) => Math.max(0, page - 1))}
                  >
                    Previous
                  </button>
                  <button
                    className="btn dark"
                    disabled={jobsPage >= jobsPageData.pages - 1}
                    onClick={() => setJobsPage((page) => page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </Shell>
  );
}
