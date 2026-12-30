import React, { useEffect, useState } from "react";
import { BriefcaseBusiness, Plus } from "lucide-react";
import { api, money } from "../shared/helpers.js";
import PlanBadge from "../shared/PlanBadge.jsx";
function PlanReminderSetting({ notify }) {
  const [days, setDays] = useState(7),
    [saving, setSaving] = useState(false);
  useEffect(() => {
    api("/admin/settings")
      .then((data) => setDays(data.renewalReminderDays || 7))
      .catch((error) => notify(error.message));
  }, []);
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const old = await api("/admin/settings");
      await api("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          signupEnabled: old.signupEnabled,
          defaultPageLimit: old.defaultPageLimit,
          renewalReminderDays: Number(days),
        }),
      });
      notify("Subscription reminder saved.");
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="plan-reminder-setting" onSubmit={save}>
      <div>
        <b>Renewal reminder</b>
        <small>
          Show a notice this many days before the subscription renews.
        </small>
      </div>
      <label>
        <input
          type="number"
          min="1"
          max="30"
          value={days}
          onChange={(event) => setDays(event.target.value)}
        />{" "}
        days before renewal
      </label>
      <button className="btn dark" disabled={saving}>
        {saving ? "Saving…" : "Save reminder"}
      </button>
    </form>
  );
}
export default function AdminPlans({ plans, notify, onCreated }) {
  const [open, setOpen] = useState(false),
    [saving, setSaving] = useState(false),
    [editing, setEditing] = useState(""),
    [form, setForm] = useState({
      name: "",
      price: "",
      period: "monthly",
      pageLimit: "500",
    });
  const duration = {
      monthly: "1 month",
      quarterly: "3 months",
      half_yearly: "6 months",
      yearly: "1 year",
    },
    update = (key, value) =>
      setForm((current) => ({ ...current, [key]: value })),
    edit = (plan) => {
      setEditing(plan._id);
      setForm({
        name: plan.name,
        price: String(plan.price),
        period: plan.period,
        pageLimit: String(plan.pageLimit),
      });
      setOpen(true);
    };
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await api(editing ? "/admin/plans/" + editing : "/admin/plans", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          price: Number(form.price),
          pageLimit: Number(form.pageLimit),
          staffLimit: 0,
        }),
      });
      await onCreated();
      setForm({ name: "", price: "", period: "monthly", pageLimit: "500" });
      setEditing("");
      setOpen(false);
      notify(editing ? "Plan updated." : "Subscription plan created.");
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="panel jobs-panel">
      <div className="panel-head">
        <div>
          <h2>Subscription plans</h2>
          <p>
            Set duration, price, and page allowance. Staff limits are not used.
          </p>
        </div>
        <button
          className="btn dark"
          onClick={() => {
            setOpen((value) => !value);
            setEditing("");
            setForm({
              name: "",
              price: "",
              period: "monthly",
              pageLimit: "500",
            });
          }}
        >
          <Plus size={15} />
          {open ? "Close" : "Create plan"}
        </button>
      </div>
      {open && (
        <form className="admin-create-form" onSubmit={submit}>
          <label>
            Plan name
            <input
              required
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
            />
          </label>
          <label>
            Price (₹)
            <input
              type="number"
              min="0"
              step="1"
              required
              value={form.price}
              onChange={(event) => update("price", event.target.value)}
            />
          </label>
          <label>
            Duration
            <select
              value={form.period}
              onChange={(event) => update("period", event.target.value)}
            >
              <option value="monthly">1 month</option>
              <option value="quarterly">3 months</option>
              <option value="half_yearly">6 months</option>
              <option value="yearly">1 year</option>
            </select>
          </label>
          <label>
            Pages per subscription
            <input
              type="number"
              min="0"
              step="1"
              required
              value={form.pageLimit}
              onChange={(event) => update("pageLimit", event.target.value)}
            />
            <small>0 means unlimited pages.</small>
          </label>
          <button className="btn dark" disabled={saving}>
            {saving ? "Saving…" : editing ? "Update plan" : "Save plan"}
          </button>
        </form>
      )}
      <PlanReminderSetting notify={notify} />
      <div className="admin-plan-grid">
        {plans.map((plan) => (
          <article className="admin-plan-card" key={plan._id}>
            <span className="eyebrow">
              {duration[plan.period] || plan.period}
            </span>
            <h3><PlanBadge name={plan.name} /></h3>
            <b>
              {money(plan.price)}{" "}
              <small>/ {duration[plan.period] || plan.period}</small>
            </b>
            <p>{plan.pageLimit || "Unlimited"} pages</p>
            <button className="btn link" onClick={() => edit(plan)}>
              Edit plan
            </button>
            <button
              className="btn link"
              onClick={async () => {
                const archived = plan.enabled !== false;
                if (
                  !window.confirm(
                    (archived ? "Archive " : "Restore ") +
                      plan.name +
                      "? Existing shop subscriptions keep their current terms.",
                  )
                )
                  return;
                try {
                  await api("/admin/plans/" + plan._id + "/archive", {
                    method: "PATCH",
                    body: JSON.stringify({ archived }),
                  });
                  await onCreated();
                  notify(
                    archived
                      ? "Plan archived; existing subscriptions are unchanged."
                      : "Plan restored.",
                  );
                } catch (error) {
                  notify(error.message);
                }
              }}
            >
              {plan.enabled === false ? "Restore plan" : "Archive plan"}
            </button>
          </article>
        ))}
      </div>
      {!plans.length && (
        <div className="empty-state">
          <BriefcaseBusiness size={22} />
          <b>No plans created yet</b>
        </div>
      )}
    </section>
  );
}
