import React from "react";
import { BarChart3, FileText, File, Printer, Search } from "lucide-react";
import { api, money, date, statusLabel } from "./helpers.js";
export default function Dashboard({
  summary,
  search,
  setSearch,
  refresh,
  notify,
  go,
}) {
  const cards = [
    ["Jobs received", summary?.jobsToday ?? 0, "Today", FileText],
    ["Pages printed", summary?.pagesToday ?? 0, "Today", File],
    ["Revenue today", money(summary?.revenueToday), "Paid orders", BarChart3],
    ["In the queue", summary?.waiting ?? 0, "Ready to print", Printer],
  ];
  const jobs = (summary?.jobs || []).filter((job) =>
    (job.customerSrn || job.ref).toLowerCase().includes(search.toLowerCase()),
  );
  const pageLimit = Number(summary?.subscription?.pageLimit || 0);
  const pagesRemaining = summary?.subscription?.pagesRemaining;
  const lowPageThreshold =
    pageLimit > 0 ? Math.min(50, Math.max(10, Math.ceil(pageLimit * 0.1))) : 0;
  const lowPages =
    pageLimit > 0 &&
    pagesRemaining !== null &&
    pagesRemaining !== undefined &&
    pagesRemaining <= lowPageThreshold;
  const renewalDate = summary?.shop?.renewal
    ? new Date(summary.shop.renewal)
    : null;
  const renewalDaysLeft =
    renewalDate && !Number.isNaN(renewalDate.getTime())
      ? Math.ceil((renewalDate.getTime() - Date.now()) / 86400000)
      : null;
  const renewalSoon =
    renewalDaysLeft !== null &&
    renewalDaysLeft <= (summary?.renewalReminderDays ?? 7);
  return (
    <>
      <div className="owner-stats">
        {cards.map(([label, value, meta, Icon], index) => (
          <article className="owner-stat" key={label}>
            <span>
              {label}
              <i className={`stat-mark mark-${index}`}>
                <Icon size={16} />
              </i>
            </span>
            <strong>{value}</strong>
            <small>{meta}</small>
          </article>
        ))}
      </div>
      {renewalSoon && (
        <div className="subscription-warning">
          <b>
            {renewalDaysLeft < 0
              ? "Subscription renewal overdue"
              : "Subscription renewal coming up"}
          </b>
          <span>
            {renewalDaysLeft < 0
              ? "Your plan has passed its renewal date. Review subscription status to keep shop access clear."
              : `Your plan renews in ${Math.max(0, renewalDaysLeft)} day${renewalDaysLeft === 1 ? "" : "s"}. Review renewal to keep the shop active.`}
          </span>
          <button
            className="ow-btn secondary"
            onClick={() => go("/owner/subscription")}
          >
            View subscription
          </button>
        </div>
      )}
      {lowPages && (
        <div className="subscription-warning">
          <b>
            {pagesRemaining === 0
              ? "Monthly print limit reached"
              : "Subscription pages running low"}
          </b>
          <span>
            {pagesRemaining === 0
              ? "No subscription pages remain this period."
              : `${pagesRemaining} of ${pageLimit} subscription pages remain this period.`}{" "}
            Check usage and plan details.
          </span>
          <button
            className="ow-btn secondary"
            onClick={() => go("/owner/subscription")}
          >
            View subscription
          </button>
        </div>
      )}
      <section className="owner-panel owner-jobs-panel">
        <div className="owner-panel-head">
          <div>
            <h2>Recent print jobs</h2>
            <p>
              Customer name and phone are hidden; use the SRN ID to identify a
              job.
            </p>
          </div>
          <label className="owner-search">
            <Search size={15} />
            <input
              placeholder="Search SRN ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>
        <div className="owner-table-wrap">
          <table className="owner-table">
            <thead>
              <tr>
                <th>SRN ID</th>
                <th>FILES</th>
                <th>PAGES</th>
                <th>AMOUNT</th>
                <th>STATUS</th>
                <th>UPDATE</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job._id}>
                  <td>
                    <b className="srn-id">{job.customerSrn || job.ref}</b>
                    <small>
                      {date(job.createdAt)}
                      {job.queueNumber
                        ? ` · Queue #${job.queueNumber}`
                        : job.status === "cash_approval"
                          ? " · Awaiting owner approval"
                          : ""}
                    </small>
                  </td>
                  <td>
                    {job.files?.length || 1} document
                    {job.files?.length === 1 ? "" : "s"}
                  </td>
                  <td>{job.pages}</td>
                  <td>
                    <b>{money(job.amount)}</b>
                    <small className="job-payment-mode">
                      {job.paymentMethod === "cash" ? "Cash" : "Online"}
                      {job.paymentStatus === "cash_due"
                        ? " · due at pickup"
                        : ""}
                    </small>
                  </td>
                  <td>
                    <span className={`owner-status ${job.status}`}>
                      {statusLabel[job.status] || job.status}
                    </span>
                  </td>
                  <td>
                    {job.status === "cash_approval" && (
                      <div className="cash-approval-actions">
                        <button
                          className="confirm-payment"
                          onClick={async () => {
                            try {
                              await api(
                                `/owner/jobs/${job._id}/cash-approval`,
                                { method: "PATCH", body: JSON.stringify({}) },
                              );
                              await refresh();
                              notify(
                                "Cash request accepted and added to the queue.",
                              );
                            } catch (error) {
                              notify(error.message);
                            }
                          }}
                        >
                          Accept cash
                        </button>
                        <button
                          className="reject-cash"
                          onClick={async () => {
                            try {
                              await api(`/owner/jobs/${job._id}/cash-reject`, {
                                method: "PATCH",
                                body: JSON.stringify({}),
                              });
                              await refresh();
                              notify("Cash request declined.");
                            } catch (error) {
                              notify(error.message);
                            }
                          }}
                        >
                          Decline
                        </button>
                      </div>
                    )}
                    {job.paymentStatus === "pending" && (
                      <button
                        className="confirm-payment"
                        onClick={async () => {
                          try {
                            await api(`/owner/jobs/${job._id}/payment`, {
                              method: "PATCH",
                              body: JSON.stringify({}),
                            });
                            await refresh();
                            notify("Payment confirmed; job queued.");
                          } catch (error) {
                            notify(error.message);
                          }
                        }}
                      >
                        Confirm payment
                      </button>
                    )}
                    {![
                      "cash_approval",
                      "awaiting_payment",
                      "rejected",
                    ].includes(job.status) && (
                      <select
                        value={job.status}
                        onChange={async (event) => {
                          try {
                            await api(`/owner/jobs/${job._id}`, {
                              method: "PATCH",
                              body: JSON.stringify({
                                status: event.target.value,
                              }),
                            });
                            await refresh();
                          } catch (error) {
                            notify(error.message);
                          }
                        }}
                      >
                        <option value="queued">Queue</option>
                        <option value="printing">Printing</option>
                        <option value="completed">Completed</option>
                        <option value="failed">Failed</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!jobs.length && (
            <div className="owner-empty">
              <FileText size={22} />
              <b>No jobs found</b>
              <span>New orders will appear here with an SRN ID.</span>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
