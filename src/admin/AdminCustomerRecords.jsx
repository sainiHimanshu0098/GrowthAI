import React, { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { api, money, date } from "../shared/helpers.js";
import { StatusPill } from "../shared/Stat.jsx";
export default function AdminCustomerRecords({ notify }) {
  const [search, setSearch] = useState(
      () => new URLSearchParams(location.search).get("search") || "",
    ),
    [page, setPage] = useState(1),
    [archived, setArchived] = useState(false),
    [data, setData] = useState({ records: [], total: 0, pages: 0 }),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams({
      page: String(page),
      limit: "10",
      archived: String(archived),
    });
    if (search.trim()) query.set("search", search.trim());
    api("/admin/customer-records?" + query)
      .then(setData)
      .catch((error) => {
        setData({ records: [], total: 0, pages: 0 });
        notify(error.message);
      })
      .finally(() => setLoading(false));
  }, [search, page, archived]);
  const archiveRecord = async (record) => {
    const nextArchived = !archived;
    if (
      !window.confirm(
        (nextArchived ? "Archive " : "Restore ") +
          (record.customerSrn || record.ref) +
          "? The order and audit history will be retained.",
      )
    )
      return;
    try {
      await api("/admin/customer-records/" + record._id + "/archive", {
        method: "PATCH",
        body: JSON.stringify({ archived: nextArchived }),
      });
      notify(
        nextArchived ? "Customer order archived." : "Customer order restored.",
      );
      setData((current) => ({
        ...current,
        records: current.records.filter((item) => item._id !== record._id),
        total: Math.max(0, current.total - 1),
      }));
    } catch (error) {
      notify(error.message);
    }
  };
  return (
    <section className="panel jobs-panel">
      <div className="panel-head">
        <div>
          <h2>{archived ? "Archived customer orders" : "Customer orders"}</h2>
          <p>
            Customers do not have login accounts. Manage print orders by private
            SRN; archiving keeps order and audit history.
          </p>
        </div>
        <div className="admin-audit-filter">
          <label>
            Search SRN or job ref
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="SRN / job ref"
            />
          </label>
          <button
            className="btn outline"
            onClick={() => {
              setArchived((value) => !value);
              setPage(1);
            }}
          >
            {archived ? "View active orders" : "View archived orders"}
          </button>
        </div>
      </div>
      {loading ? (
        <div className="empty-state">Loading customer orders…</div>
      ) : data.records.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SRN / JOB</th>
                <th>SHOP</th>
                <th>PAGES</th>
                <th>AMOUNT</th>
                <th>PAYMENT</th>
                <th>STATUS</th>
                <th>DATE</th>
                <th>RECORD</th>
              </tr>
            </thead>
            <tbody>
              {data.records.map((record) => (
                <tr key={record._id}>
                  <td>
                    <b>{record.customerSrn || "—"}</b>
                    <small>{record.ref}</small>
                  </td>
                  <td>{record.shop?.name || "Shop unavailable"}</td>
                  <td>{record.pages}</td>
                  <td>{money(record.amount)}</td>
                  <td>
                    {record.paymentMethod} · {record.paymentStatus}
                  </td>
                  <td>
                    <StatusPill status={record.status} />
                  </td>
                  <td>{date(record.createdAt)}</td>
                  <td>
                    <button
                      className="btn link"
                      disabled={
                        !archived &&
                        [
                          "awaiting_payment",
                          "cash_approval",
                          "queued",
                          "printing",
                        ].includes(record.status)
                      }
                      title={
                        !archived &&
                        [
                          "awaiting_payment",
                          "cash_approval",
                          "queued",
                          "printing",
                        ].includes(record.status)
                          ? "Finish or decline this order before archiving it."
                          : ""
                      }
                      onClick={() => archiveRecord(record)}
                    >
                      {archived ? "Restore" : "Archive"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <FileText size={22} />
          <b>No customer orders found</b>
        </div>
      )}
      <div className="admin-pagination">
        <span>
          {data.total
            ? `Showing ${(page - 1) * 10 + 1}–${Math.min(page * 10, data.total)} of ${data.total}`
            : "No customer orders"}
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
