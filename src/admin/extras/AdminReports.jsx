import { useEffect, useState } from "react";
import { api, money, dateInput } from "./helpers.js";
export function AdminReports({ notify }) {
  const today = new Date();
  const monthAgo = new Date(today);
  monthAgo.setDate(monthAgo.getDate() - 29);
  const [from, setFrom] = useState(dateInput(monthAgo));
  const [to, setTo] = useState(dateInput(today));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!from || !to) return;
    setLoading(true);
    api("/admin/reports?" + new URLSearchParams({ from, to }))
      .then(setData)
      .catch((error) => {
        setData(null);
        notify(error.message);
      })
      .finally(() => setLoading(false));
  }, [from, to]);
  const exportCsv = () => {
    if (!data) return;
    const rows = [
      [
        "Shop",
        "Slug",
        "Orders",
        "Pages printed",
        "Paid revenue",
        "Failed jobs",
      ],
      ...data.shops.map((row) => [
        row.shopName,
        row.slug,
        row.orders,
        row.pagesPrinted,
        row.paidRevenue,
        row.failedJobs,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value ?? "")
                .replace(/^[=+@\t\r]/, "'")
                .replaceAll('"', '""')}"`,
          )
          .join(","),
      )
      .join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = `growthai-report-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <section className="panel jobs-panel">
      <div className="panel-head">
        <div>
          <h2>Platform reports</h2>
          <p>Orders, completed pages, paid revenue, and failures by shop.</p>
        </div>
        <button
          className="btn dark"
          disabled={!data || loading}
          onClick={exportCsv}
        >
          Export CSV
        </button>
      </div>
      <div className="admin-report-filters">
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </div>
      {loading ? (
        <div className="empty-state">Loading report…</div>
      ) : (
        data && (
          <>
            <div className="admin-report-summary">
              <article className="admin-report-stat">
                <span>Orders</span>
                <b>{data.totals.orders}</b>
              </article>
              <article className="admin-report-stat">
                <span>Pages printed</span>
                <b>{data.totals.pagesPrinted}</b>
              </article>
              <article className="admin-report-stat">
                <span>Paid revenue</span>
                <b>{money(data.totals.paidRevenue)}</b>
              </article>
              <article className="admin-report-stat">
                <span>Failed jobs</span>
                <b>{data.totals.failedJobs}</b>
              </article>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SHOP</th>
                    <th>ORDERS</th>
                    <th>PAGES PRINTED</th>
                    <th>PAID REVENUE</th>
                    <th>FAILED JOBS</th>
                  </tr>
                </thead>
                <tbody>
                  {data.shops.map((shop) => (
                    <tr key={shop.shopId}>
                      <td>
                        <b>{shop.shopName}</b>
                        <small>{shop.slug}</small>
                      </td>
                      <td>{shop.orders}</td>
                      <td>{shop.pagesPrinted}</td>
                      <td>{money(shop.paidRevenue)}</td>
                      <td>{shop.failedJobs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.shops.length && (
                <div className="empty-state">No orders in this date range.</div>
              )}
            </div>
          </>
        )
      )}
    </section>
  );
}
