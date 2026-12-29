import React from "react";
import { ArrowUpRight, Check, CheckCircle2, CreditCard } from "lucide-react";
import { money, date } from "./helpers.js";
import ModuleHeading from "./ModuleHeading.jsx";
export default function LegacySubscriptionModule({
  shop,
  subscription,
  renewalReminderDays = 7,
  go,
}) {
  const renewal = shop?.renewal ? new Date(shop.renewal) : null;
  const start = shop?.subscriptionStartedAt
    ? new Date(shop.subscriptionStartedAt)
    : null;
  const trial = shop?.subscriptionStatus === "trial";
  const active = trial
    ? Boolean(
        shop?.trialEndsAt && new Date(shop.trialEndsAt).getTime() > Date.now(),
      )
    : shop?.subscriptionStatus === "active" &&
      shop?.status === "active" &&
      renewal &&
      renewal.getTime() > Date.now();
  const trialDaysLeft =
    trial && shop?.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (new Date(shop.trialEndsAt).getTime() - Date.now()) / 86400000,
          ),
        )
      : 0;
  const daysLeft = renewal
    ? Math.max(0, Math.ceil((renewal.getTime() - Date.now()) / 86400000))
    : 0;
  const period = shop?.subscriptionPeriod || "monthly";
  const months =
    period === "yearly"
      ? 12
      : period === "half_yearly"
        ? 6
        : period === "quarterly"
          ? 3
          : 1;
  const termLabel = months === 1 ? "1 month" : months + " months";
  const limit = subscription?.pageLimit ?? shop?.subscriptionPageLimit ?? 500;
  const used = subscription?.pagesUsed ?? 0;
  const remaining = subscription?.pagesRemaining ?? Math.max(0, limit - used);
  const progress = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="subscription-page">
      <section className="subscription-banner">
        <div className="subscription-banner-icon">
          <CreditCard size={22} />
        </div>
        <div>
          <span className="owner-eyebrow">CURRENT SUBSCRIPTION</span>
          <h2>
            {trial ? "3-day free trial" : `${shop?.plan || "Growth"} plan`}
          </h2>
          <p>
            {trial
              ? `Trial started ${start ? date(start) : "today"} · ends ${shop?.trialEndsAt ? date(shop.trialEndsAt) : "in 3 days"}`
              : `${termLabel} billing · ${money(shop?.subscriptionPrice || 1299)} per ${period === "yearly" ? "year" : period === "quarterly" ? "quarter" : "month"}`}
          </p>
        </div>
        <span
          className={"subscription-state " + (active ? "active" : "inactive")}
        >
          <i />
          {active
            ? trial
              ? `${trialDaysLeft} trial day${trialDaysLeft === 1 ? "" : "s"} left`
              : "Active"
            : "Expired / inactive"}
        </span>
      </section>
      {trial && (
        <div className="subscription-warning">
          <b>
            {active ? "Your free trial is active" : "Your free trial has ended"}
          </b>
          <span>
            {active
              ? `You can use owner tools for ${trialDaysLeft} more day${trialDaysLeft === 1 ? "" : "s"}. Ask the platform administrator to assign or activate a paid plan before it ends.`
              : "Printing, uploads, and printer jobs are paused. Your owner login and this subscription page remain available."}
          </span>
        </div>
      )}
      <div className="subscription-stats">
        <article className="owner-panel">
          <span>Subscription period</span>
          <b>{trial ? "3-day trial" : termLabel}</b>
          <small>
            {start ? "Started " + date(start) : "Start date not set"}
          </small>
        </article>
        <article className="owner-panel">
          <span>{trial ? "Trial ends" : "Next renewal"}</span>
          <b>{renewal ? date(renewal) : "Not scheduled"}</b>
          <small>
            {active
              ? (trial ? trialDaysLeft : daysLeft) +
                " day" +
                ((trial ? trialDaysLeft : daysLeft) === 1 ? "" : "s") +
                " remaining"
              : "Renewal is not active"}
          </small>
        </article>
        <article className="owner-panel">
          <span>Plan status</span>
          <b className={active ? "sub-green" : "sub-muted"}>
            {active ? (trial ? "Free trial" : "Active") : "Needs renewal"}
          </b>
          <small>
            Shop access is{" "}
            {shop?.status === "active" ? "enabled" : "restricted"}
          </small>
        </article>
      </div>
      {active && !trial && daysLeft <= renewalReminderDays && (
        <div className="subscription-warning">
          <b>Subscription renewal coming up</b>
          <span>
            Your plan expires in {daysLeft} day{daysLeft === 1 ? "" : "s"}.
            Review renewal to keep the shop active.
          </span>
        </div>
      )}
      <section className="owner-panel subscription-usage">
        <div className="subscription-usage-head">
          <div>
            <span>{trial ? "TRIAL PAGE USAGE" : "MONTHLY PRINT LIMIT"}</span>
            <h3>
              {limit ? used + " / " + limit + " pages" : "Unlimited pages"}
            </h3>
          </div>
          <b>{limit ? remaining + " remaining" : "No limit"}</b>
        </div>
        {limit > 0 && (
          <div className="subscription-meter">
            <span style={{ width: progress + "%" }} />
          </div>
        )}
        <p>
          Page usage counts paid and owner-approved cash print jobs in the
          current subscription period. New orders stop when the monthly page
          limit is reached.
        </p>
      </section>
      <section className="owner-panel subscription-details">
        <ModuleHeading
          icon={CheckCircle2}
          title="Your plan includes"
          description="Subscription information currently linked to this shop."
          sand
        />
        <div className="subscription-includes">
          <span>
            <Check size={15} /> Up to {limit || "unlimited"} print pages each
            month
          </span>
          <span>
            <Check size={15} /> Print job dashboard
          </span>
          <span>
            <Check size={15} /> Page pricing and tax settings
          </span>
          <span>
            <Check size={15} /> Printer and shop profile modules
          </span>
        </div>
        <div className="owner-module-footer">
          <p className="owner-hint">
            To activate or renew a paid plan, contact the platform
            administrator. Online subscription billing is not connected yet.
          </p>
          <button
            className="ow-btn secondary"
            onClick={() => go("/owner/payment")}
          >
            Open payment settings <ArrowUpRight size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
