import React, { useEffect, useState } from "react";
import { Plus, Store } from "lucide-react";
import { api, money, date } from "../shared/helpers.js";
export default function AdminShops({
  shops,
  plans,
  shopToday,
  notify,
  onCreated,
  setStatus,
  go,
}) {
  const [open, setOpen] = useState(false),
    [saving, setSaving] = useState(false),
    [form, setForm] = useState({
      shopName: "",
      ownerName: "",
      email: "",
      phone: "",
      address: "",
      planId: plans[0]?._id || "",
    }),
    [credentials, setCredentials] = useState(null);
  useEffect(() => {
    if (!form.planId && plans[0])
      setForm((current) => ({ ...current, planId: plans[0]._id }));
  }, [plans]);
  const update = (key, value) =>
      setForm((current) => ({ ...current, [key]: value })),
    submit = async (event) => {
      event.preventDefault();
      setSaving(true);
      setCredentials(null);
      try {
        const result = await api("/admin/shops", {
          method: "POST",
          body: JSON.stringify(form),
        });
        setCredentials(result);
        await onCreated();
        notify("Shop and owner account created.");
        setForm({
          shopName: "",
          ownerName: "",
          email: "",
          phone: "",
          address: "",
          planId: plans[0]?._id || "",
        });
      } catch (error) {
        notify(error.message);
      } finally {
        setSaving(false);
      }
    },
    saveSubscription = async (
      shop,
      planId,
      status = shop.subscriptionStatus || "active",
    ) => {
      try {
        await api("/admin/shops/" + shop._id + "/subscription", {
          method: "PATCH",
          body: JSON.stringify({ subscriptionStatus: status, planId }),
        });
        await onCreated();
        notify(shop.name + " subscription " + status + ".");
      } catch (error) {
        notify(error.message);
      }
    };
  return (
    <section className="panel jobs-panel admin-shops-panel">
      <div className="panel-head">
        <div>
          <h2>Participating shops</h2>
          <p>
            Manage each shop’s plan, subscription, printer status, and account
            access.
          </p>
        </div>
        <button
          className="btn dark"
          onClick={() => {
            setOpen((value) => !value);
            setCredentials(null);
          }}
        >
          <Plus size={15} />
          {open ? "Close" : "Add shop"}
        </button>
      </div>
      {open && (
        <form className="admin-create-form" onSubmit={submit}>
          <label>
            Shop name
            <input
              required
              value={form.shopName}
              onChange={(event) => update("shopName", event.target.value)}
            />
          </label>
          <label>
            Owner name
            <input
              required
              value={form.ownerName}
              onChange={(event) => update("ownerName", event.target.value)}
            />
          </label>
          <label>
            Owner email
            <input
              required
              type="email"
              value={form.email}
              onChange={(event) => update("email", event.target.value)}
            />
          </label>
          <label>
            Phone
            <input
              value={form.phone}
              onChange={(event) => update("phone", event.target.value)}
            />
          </label>
          <label className="wide">
            Address
            <input
              value={form.address}
              onChange={(event) => update("address", event.target.value)}
            />
          </label>
          <label>
            Subscription plan
            <select
              value={form.planId}
              onChange={(event) => update("planId", event.target.value)}
            >
              <option value="">Growth default</option>
              {plans
                .filter((plan) => plan.enabled !== false)
                .map((plan) => (
                  <option key={plan._id} value={plan._id}>
                    {plan.name} · {plan.period} · {money(plan.price)}
                  </option>
                ))}
            </select>
          </label>
          <button className="btn dark" disabled={saving}>
            {saving ? "Creating…" : "Create shop and owner"}
          </button>
        </form>
      )}
      {credentials && (
        <div className="admin-credentials">
          <b>Owner login created</b>
          <span>Email: {credentials.owner.email}</span>
          <span>
            Temporary password: <code>{credentials.temporaryPassword}</code>
          </span>
          <small>
            Copy it for the owner now. The password is shown only in this
            response.
          </small>
          <button
            className="btn link"
            onClick={() =>
              navigator.clipboard?.writeText(
                "Email: " +
                  credentials.owner.email +
                  " | Temporary password: " +
                  credentials.temporaryPassword,
              )
            }
          >
            Copy login details
          </button>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>SHOP</th>
              <th>PLAN</th>
              <th>SUBSCRIPTION</th>
              <th>RENEWAL</th>
              <th>ORDERS TODAY</th>
              <th>PAGES PRINTED TODAY</th>
              <th>PRINTER AGENT</th>
              <th>ACCOUNT</th>
            </tr>
          </thead>
          <tbody>
            {shops.map((shop) => {
              const activity = shopToday[shop._id] || {},
                active = shop.subscriptionStatus === "active";
              return (
                <tr key={shop._id}>
                  <td>
                    <b>{shop.name}</b>
                    <small className="shop-srn-chip">
                      SHOP SRN · {shop.shopSrn || "Assigning…"}
                    </small>
                    {shop.archivedAt && (
                      <small>Archived · {date(shop.archivedAt)}</small>
                    )}
                    <small>
                      {shop.slug} · {shop.address}
                    </small>
                  </td>
                  <td>
                    <select
                      className="shop-plan-select"
                      aria-label={"Plan for " + shop.name}
                      value={
                        plans.find((plan) => plan.name === shop.plan)?._id || ""
                      }
                      onChange={(event) =>
                        saveSubscription(
                          shop,
                          event.target.value,
                          shop.subscriptionStatus || "active",
                        )
                      }
                    >
                      <option value="">{shop.plan}</option>
                      {plans
                        .filter((plan) => plan.enabled !== false)
                        .map((plan) => (
                          <option key={plan._id} value={plan._id}>
                            {plan.name} · {money(plan.price)}
                          </option>
                        ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      aria-label={
                        "Subscription " +
                        (active ? "active" : "inactive") +
                        " for " +
                        shop.name
                      }
                      className={
                        "subscription-switch " +
                        (active ? "active" : "inactive")
                      }
                      onClick={() =>
                        saveSubscription(
                          shop,
                          "",
                          active ? "inactive" : "active",
                        )
                      }
                    >
                      <span className="switch-track">
                        <span className="switch-thumb" />
                      </span>
                      <span>{active ? "Active" : "Inactive"}</span>
                    </button>
                  </td>
                  <td>{date(shop.renewal)}</td>
                  <td>{activity.orders || 0}</td>
                  <td>
                    <b>{activity.printedPages || 0}</b>
                  </td>
                  <td>
                    <span
                      className={
                        shop.printAgentLastSeen &&
                        Date.now() -
                          new Date(shop.printAgentLastSeen).getTime() <=
                          45000
                          ? "agent-online"
                          : shop.printAgentPairedAt
                            ? "agent-offline"
                            : ""
                      }
                    >
                      {shop.printAgentLastSeen &&
                      Date.now() -
                        new Date(shop.printAgentLastSeen).getTime() <=
                        45000
                        ? "Online"
                        : shop.printAgentPairedAt
                          ? "Offline"
                          : "Not paired"}
                    </span>
                    <small>
                      {shop.printAgentLastSeen
                        ? date(shop.printAgentLastSeen)
                        : "No heartbeat yet"}
                    </small>
                  </td>
                  <td>
                    <div className="admin-account-controls">
                      <select
                        className="admin-account-select"
                        aria-label={"Account actions for " + shop.name}
                        value=""
                        onChange={async (event) => {
                          const action = event.target.value;
                          if (action === "access") {
                            setStatus(
                              shop,
                              shop.status === "active" ? "suspended" : "active",
                            );
                            return;
                          }
                          if (action === "archive") {
                            const archived = !shop.archivedAt;
                            if (
                              !window.confirm(
                                (archived ? "Archive " : "Restore ") +
                                  shop.name +
                                  "?",
                              )
                            )
                              return;
                            try {
                              await api(
                                "/admin/shops/" + shop._id + "/archive",
                                {
                                  method: "PATCH",
                                  body: JSON.stringify({ archived }),
                                },
                              );
                              await onCreated();
                              notify(
                                archived
                                  ? "Shop archived; history retained."
                                  : "Shop restored.",
                              );
                            } catch (error) {
                              notify(error.message);
                            }
                          }
                        }}
                      >
                        <option value="" disabled>
                          Account
                        </option>
                        <option value="access">
                          {shop.status === "active"
                            ? "Suspend shop"
                            : "Reactivate shop"}
                        </option>
                        <option value="archive">
                          {shop.archivedAt ? "Restore shop" : "Archive shop"}
                        </option>
                      </select>
                      <button
                        className="admin-shop-details-link"
                        onClick={() => go("/admin?tab=shop&shop=" + shop._id)}
                        type="button"
                      >
                        Shop details
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!shops.length && (
        <div className="empty-state">
          <Store size={22} />
          <b>No shops yet</b>
        </div>
      )}
    </section>
  );
}
