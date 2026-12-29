import { useEffect, useState } from "react";
import { api, money, date } from "./helpers.js";
export function AdminSubscriptionPayments({ notify }) {
  const [requests, setRequests] = useState([]),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState("");
  const refresh = () => {
    setLoading(true);
    api("/admin/subscription-payments")
      .then((data) => setRequests(data.requests || []))
      .catch((error) => notify(error.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    refresh();
  }, []);
  const decide = async (request, decision) => {
    setBusy(request._id);
    try {
      await api("/admin/subscription-payments/" + request._id, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      });
      notify(
        decision === "approve"
          ? "Payment approved. Subscription renewal extended."
          : "Payment rejected. Subscription date unchanged.",
      );
      refresh();
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy("");
    }
  };
  return (
    <section className="panel jobs-panel">
      <div className="panel-head">
        <div>
          <h2>Subscription payment approvals</h2>
          <p>
            Approve a verified payment to activate the selected plan and extend
            renewal. Rejected requests do not change subscription dates.
          </p>
        </div>
        <button className="btn outline" onClick={refresh} disabled={loading}>
          Refresh
        </button>
      </div>
      {loading ? (
        <div className="empty-state">Loading payment requests…</div>
      ) : requests.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SHOP / OWNER</th>
                <th>PLAN</th>
                <th>PAYMENT METHOD</th>
                <th>REFERENCE</th>
                <th>SUBMITTED</th>
                <th>REVIEW</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((item) => (
                <tr key={item._id}>
                  <td>
                    <b>{item.shop?.name || "Shop unavailable"}</b>
                    <small>
                      {item.owner?.name ||
                        item.owner?.email ||
                        item.shop?.slug ||
                        "Owner"}
                    </small>
                  </td>
                  <td>
                    <b>{item.plan}</b>
                    <small>
                      {money(item.price)} · {item.period} ·{" "}
                      {item.pageLimit || "Unlimited"} pages
                    </small>
                  </td>
                  <td>{item.method === "upi_qr" ? "UPI QR" : "Previous online payment"}</td>
                  <td>
                    {item.utr || "—"}
                  </td>
                  <td>{date(item.createdAt)}</td>
                  <td>
                    <div className="admin-payment-actions">
                      <button
                        className="btn dark"
                        disabled={Boolean(busy)}
                        onClick={() => decide(item, "approve")}
                      >
                        {busy === item._id ? "Saving…" : "Approve"}
                      </button>
                      <button
                        className="btn outline"
                        disabled={Boolean(busy)}
                        onClick={() => decide(item, "reject")}
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <b>No subscription payments waiting for approval</b>
        </div>
      )}
    </section>
  );
}
