import React, { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CloudUpload,
  CreditCard,
  FileText,
  LayoutDashboard,
  Printer,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { api } from "../shared/helpers.js";
export default function Landing({ go }) {
  const [plans, setPlans] = useState([]);
  useEffect(() => {
    api("/public/plans")
      .then((data) => setPlans(data.plans || []))
      .catch(() => setPlans([]));
  }, []);
  const period = {
    monthly: "month",
    quarterly: "3 months",
    half_yearly: "6 months",
    yearly: "year",
  };
  return (
    <main className="landing">
      <nav className="topbar">
        <a className="brand" onClick={() => go("/")}>
          <span className="brand-icon">
            <Printer size={18} />
          </span>
          Growth<span>Ai</span>
        </a>
        <div className="navlinks">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <a href="#plans">Plans</a>
          <a onClick={() => go("/login")}>Sign in</a>
          <button className="btn dark" onClick={() => go("/signup")}>
            Create shop account <ArrowUpRight size={15} />
          </button>
        </div>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="green-dot" />
            PRINT SHOP WORK, CONNECTED
          </div>
          <h1>
            From upload
            <br />
            to <em>pickup.</em>
          </h1>
          <p className="hero-sub">
            Growth Ai brings customer uploads, print choices, payments, shop
            workflow, and subscription tracking into one connected platform.
          </p>
          <div className="hero-actions">
            <button className="btn dark" onClick={() => go("/signup")}>
              Start your shop <ArrowRight size={16} />
            </button>
            <button
              className="text-button"
              onClick={() => go("/shop/cedar-ink")}
            >
              See customer page <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="hero-points">
            <span>
              <Check size={15} /> Private customer uploads
            </span>
            <span>
              <Check size={15} /> Shop-controlled print prices
            </span>
          </div>
        </div>
        <div className="hero-art">
          <div className="hero-art-top">
            <span className="hero-art-dot" />
            LIVE ORDER FLOW<span>GROWTH AI</span>
          </div>
          <div className="flow-card upload-card">
            <span className="flow-icon">
              <CloudUpload size={19} />
            </span>
            <div>
              <b>Customer upload</b>
              <small>PDF · 24 pages · A4</small>
            </div>
            <BadgeCheck size={17} />
          </div>
          <div className="flow-connector">
            <i />
            <i />
            <i />
          </div>
          <div className="flow-card queue-card">
            <span className="flow-icon">
              <Printer size={19} />
            </span>
            <div>
              <b>Shop print queue</b>
              <small>Order verified · ready for print</small>
            </div>
            <span className="queue-pulse" />
          </div>
          <div className="hero-art-footer">
            <span>One connected print journey</span>
            <span>01 — 03</span>
          </div>
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
        </div>
      </section>
      <section className="feature-strip" id="how">
        <div>
          <span className="feature-number">01</span>
          <div>
            <strong>Customer uploads</strong>
            <p>Scan a shop QR or open its link.</p>
          </div>
        </div>
        <div>
          <span className="feature-number">02</span>
          <div>
            <strong>Shop prepares</strong>
            <p>Set print choices and payment.</p>
          </div>
        </div>
        <div>
          <span className="feature-number">03</span>
          <div>
            <strong>Print and pickup</strong>
            <p>Owner tracks and handles the queue.</p>
          </div>
        </div>
        <a className="strip-link" href="#features">
          Explore platform <ArrowDownToLine size={15} />
        </a>
      </section>
      <section className="landing-story" id="features">
        <div className="landing-story-heading">
          <span className="eyebrow">BUILT AROUND THE PRINT COUNTER</span>
          <h2>Every role sees the tools they need.</h2>
          <p>
            Growth Ai connects customers, independent print shops, and the
            platform admin through one shared shop record.
          </p>
        </div>
        <div className="landing-feature-grid">
          <article className="landing-feature">
            <span className="landing-feature-icon">
              <Upload size={19} />
            </span>
            <span className="eyebrow">CUSTOMER PAGE</span>
            <h3>Upload, choose, track</h3>
            <p>
              Customers open a shop-specific page, upload supported files,
              choose paper and print settings, review the quote, and choose
              online or cash payment.
            </p>
            <div className="feature-foot">Private SRN · order status link</div>
          </article>
          <article className="landing-feature">
            <span className="landing-feature-icon">
              <LayoutDashboard size={19} />
            </span>
            <span className="eyebrow">OWNER DASHBOARD</span>
            <h3>Manage daily shop work</h3>
            <p>
              Owners manage printers, page pricing, GST and service fees,
              payment QR, shop details, subscriptions, and incoming print jobs.
            </p>
            <div className="feature-foot">
              Printer status · cash approval queue
            </div>
          </article>
          <article className="landing-feature">
            <span className="landing-feature-icon">
              <ShieldCheck size={19} />
            </span>
            <span className="eyebrow">ADMIN CONTROL</span>
            <h3>Oversee the platform</h3>
            <p>
              Admins create shops, assign plans, activate subscriptions, review
              audit activity, view shop totals, and control customer page
              design.
            </p>
            <div className="feature-foot">Shop-wise pages · plan controls</div>
          </article>
        </div>
      </section>
      <section className="agent-band">
        <div className="agent-mark">
          <Printer size={27} />
          <span />
        </div>
        <div className="agent-copy">
          <span className="eyebrow">OPTIONAL DESKTOP PRINT AGENT</span>
          <h2>Connect the shop computer to its printers.</h2>
          <p>
            The owner installs the Growth Ai agent on the computer connected to
            the printer. It checks the shop’s approved queue and sends eligible
            jobs to a printer available in Windows. USB and network printers can
            work when Windows has a working driver and the agent is paired.
          </p>
          <small>
            Automatic printing depends on the shop computer staying on, printer
            drivers, agent pairing, and job/payment approval settings.
          </small>
        </div>
        <div className="agent-steps">
          <div>
            <b>1</b>
            <span>Install on shop PC</span>
          </div>
          <div>
            <b>2</b>
            <span>Pair with shop</span>
          </div>
          <div>
            <b>3</b>
            <span>Print approved jobs</span>
          </div>
        </div>
      </section>
      <section className="pricing-section" id="plans">
        <div className="pricing-heading">
          <div>
            <span className="eyebrow">CLEAR PLAN DETAILS</span>
            <h2>Choose a plan for your print volume.</h2>
            <p>
              Each plan shows its price, billing period, and included page
              allowance. Your admin can update the available plans.
            </p>
          </div>
          <span className="pricing-note">
            <CreditCard size={16} /> Subscription billing is managed by the
            platform
          </span>
        </div>
        {plans.length ? (
          <div className="pricing-grid">
            {plans.map((plan, index) => (
              <article
                className={
                  "pricing-card " + (index === 1 ? "pricing-featured" : "")
                }
                key={plan._id || plan.name}
              >
                {index === 1 && (
                  <span className="pricing-popular">POPULAR</span>
                )}
                <span className="pricing-name">{plan.name}</span>
                <div className="pricing-amount">
                  ₹{Number(plan.price || 0).toLocaleString("en-IN")}
                  <small>
                    {" "}
                    / {period[plan.period] || plan.period || "month"}
                  </small>
                </div>
                <div className="pricing-pages">
                  <FileText size={17} />
                  <b>
                    {plan.pageLimit
                      ? Number(plan.pageLimit).toLocaleString("en-IN")
                      : "Unlimited"}
                  </b>
                  <span>print pages per subscription period</span>
                </div>
                <p>
                  Track plan status, page usage, and renewal date from the owner
                  dashboard.
                </p>
                <button className="btn dark" onClick={() => go("/signup")}>
                  Create shop account <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="pricing-empty">
            <CreditCard size={20} />
            <span>
              Subscription plans will appear here when the platform admin has
              configured them.
            </span>
            <button className="text-button" onClick={() => go("/login")}>
              Sign in to your workspace <ArrowRight size={14} />
            </button>
          </div>
        )}
        <p className="pricing-footnote">
          Page allowance is shared by eligible paid and owner-approved cash
          print orders during the subscription period. Actual access follows the
          subscription status set for each shop.
        </p>
      </section>
      <section className="landing-cta">
        <div>
          <span className="eyebrow">GROW YOUR PRINT SHOP</span>
          <h2>Bring your counter online.</h2>
          <p>
            Give customers a simple upload page and give your team one place to
            manage the work.
          </p>
        </div>
        <button className="btn lime" onClick={() => go("/signup")}>
          Create a shop account <ArrowUpRight size={16} />
        </button>
      </section>
      <footer>
        <a className="brand" onClick={() => go("/")}>
          <span className="brand-icon">
            <Printer size={17} />
          </span>
          Growth Ai
        </a>
        <span>Print shop tools, connected.</span>
        <span>© {new Date().getFullYear()} Growth Ai</span>
      </footer>
    </main>
  );
}
