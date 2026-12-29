import { useEffect, useState } from "react";
import { api, money, date } from "./helpers.js";
export function AdminShopDetail({ shopId, go, notify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    api("/admin/shops/" + encodeURIComponent(shopId) + "/detail")
      .then(setData)
      .catch((error) => notify(error.message))
      .finally(() => setLoading(false));
  }, [shopId]);
  if (loading)
    return (
      <section className="panel jobs-panel">
        <div className="empty-state">Loading shop details…</div>
      </section>
    );
  if (!data)
    return (
      <section className="panel jobs-panel">
        <div className="empty-state">Shop details could not be loaded.</div>
      </section>
    );
  const { shop, owner, subscription, agent, auditEvents, pendingJobs } = data;
  return (
    <div className="admin-detail-stack">
      <button className="btn link" onClick={() => go("/admin?tab=shops")}>
        ← Back to shops
      </button>
      <section className="panel jobs-panel">
        <div className="panel-head">
          <div>
            <h2>{shop.name}</h2>
            <p>
              {shop.shopSrn || "Shop SRN pending"} · {shop.slug} ·{" "}
              {shop.address || "No address set"}
            </p>
          </div>
          <span className="admin-badge">
            {shop.archivedAt ? "Archived" : shop.status}
          </span>
        </div>
        <div className="admin-shop-detail-grid">
          <article>
            <span>Owner</span>
            <b>{owner?.name || "No owner account"}</b>
            <small>
              {owner?.email || "—"} · {shop.phone || "No phone"}
            </small>
          </article>
          <article>
            <span>Plan</span>
            <b>
              {shop.plan} · {money(shop.subscriptionPrice)} /{" "}
              {shop.subscriptionPeriod}
            </b>
            <small>
              {shop.subscriptionStatus} · renewal {date(shop.renewal)}
            </small>
          </article>
          <article>
            <span>Subscription pages</span>
            <b>
              {subscription.pageLimit
                ? `${subscription.pagesRemaining} remaining`
                : "Unlimited"}
            </b>
            <small>
              {subscription.pagesUsed} used of{" "}
              {subscription.pageLimit || "unlimited"}
            </small>
          </article>
          <article>
            <span>Printer agent</span>
            <b className={agent.online ? "agent-online" : "agent-offline"}>
              {agent.online
                ? "Online"
                : agent.paired
                  ? "Offline"
                  : "Not paired"}
            </b>
            <small>
              Last seen: {date(agent.lastSeen)} · {pendingJobs} pending jobs
            </small>
            <small>
              {agent.printers.length
                ? agent.printers.join(", ")
                : "No printers reported"}
            </small>
          </article>
        </div>
      </section>
      <section className="panel jobs-panel">
        <div className="panel-head">
          <div>
            <h2>Subscription history</h2>
            <p>Plan and renewal changes recorded by the platform.</p>
          </div>
        </div>
        {subscription.history
          .slice()
          .reverse()
          .map((item, index) => (
            <div
              className="audit-row"
              key={`${item.changedAt || item.startedAt}-${index}`}
            >
              <span className="audit-icon">S</span>
              <div>
                <b>
                  {item.plan} · {item.status}
                </b>
                <small>
                  {money(item.price)} · {item.period} ·{" "}
                  {item.pageLimit || "Unlimited"} pages · by{" "}
                  {item.actor || "system"}
                </small>
              </div>
              <time>{date(item.changedAt || item.startedAt)}</time>
            </div>
          ))}
      </section>
      <section className="panel jobs-panel">
        <div className="panel-head">
          <div>
            <h2>Recent audit activity</h2>
            <p>Latest platform events for this shop.</p>
          </div>
        </div>
        {auditEvents.length ? (
          auditEvents.map((event) => (
            <div className="audit-row" key={event._id}>
              <span className="audit-icon">A</span>
              <div>
                <b>{event.action}</b>
                <small>
                  {event.summary} · {event.actor}
                </small>
              </div>
              <time>{date(event.createdAt)}</time>
            </div>
          ))
        ) : (
          <div className="empty-state">No audit activity yet.</div>
        )}
      </section>
    </div>
  );
}
