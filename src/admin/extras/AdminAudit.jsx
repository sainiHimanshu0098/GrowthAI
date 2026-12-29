import { useEffect, useState } from "react";
import { api, date } from "./helpers.js";
export function AdminAudit({ shops, notify }) {
  const [shop, setShop] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ events: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams({ page: String(page), limit: "10" });
    if (shop) query.set("shop", shop);
    if (action) query.set("action", action);
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    api("/admin/audit?" + query)
      .then(setData)
      .catch((error) => {
        setData({ events: [], total: 0, pages: 0 });
        notify(error.message);
      })
      .finally(() => setLoading(false));
  }, [shop, action, from, to, page]);
  const resetPage = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };
  return (
    <section className="panel jobs-panel">
      <div className="panel-head">
        <div>
          <h2>Platform audit log</h2>
          <p>Filter admin and shop activity by shop, action, and date.</p>
        </div>
      </div>
      <div className="admin-report-filters">
        <label>
          Shop
          <select value={shop} onChange={resetPage(setShop)}>
            <option value="">All shops</option>
            {shops.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Action
          <select value={action} onChange={resetPage(setAction)}>
            <option value="">All actions</option>
            {[
              "shop.created",
              "shop.active",
              "shop.suspended",
              "shop.archived",
              "shop.restored",
              "shop.subscription.updated",
              "plan.created",
              "plan.updated",
              "plan.archived",
              "plan.restored",
              "customer_order.archived",
              "customer_order.restored",
              "print_agent.paired",
              "platform.customer_page.updated",
              "platform.design.updated",
            ].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={from} onChange={resetPage(setFrom)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={resetPage(setTo)} />
        </label>
      </div>
      {loading ? (
        <div className="empty-state">Loading audit events…</div>
      ) : data.events.length ? (
        data.events.map((event) => (
          <div className="audit-row" key={event._id}>
            <span className="audit-icon">A</span>
            <div>
              <b>{event.action}</b>
              <small>
                {event.summary} · {event.actor}
                {event.shop?.name ? ` · ${event.shop.name}` : ""}
              </small>
            </div>
            <time>{date(event.createdAt)}</time>
          </div>
        ))
      ) : (
        <div className="empty-state">No audit events for these filters.</div>
      )}
      <div className="admin-pagination">
        <span>
          {data.total
            ? `Showing ${(page - 1) * 10 + 1}–${Math.min(page * 10, data.total)} of ${data.total}`
            : "No audit events"}
        </span>
        <div>
          <button
            className="btn outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            Previous
          </button>
          <button
            className="btn dark"
            disabled={page >= data.pages || loading}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
