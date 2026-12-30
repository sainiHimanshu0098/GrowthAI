import React, { useState } from "react";
import { Check, Settings, Mail } from "lucide-react";
import "../styles/account-fields.css";
import { api } from "./helpers.js";
import ModuleHeading from "./ModuleHeading.jsx";
export default function AccountSettings({ user, notify }) {
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const sendCode = async () => {
    setSending(true);
    try {
      await api("/owner/account/send-otp", { method: "POST" });
      setCodeSent(true);
      notify("A 6-digit code was sent to your account email.");
    } catch (error) {
      notify(error.message);
    } finally {
      setSending(false);
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    if (password && (!codeSent || !/^\d{6}$/.test(otp))) {
      notify(
        "Request and enter the 6-digit email code before changing your password.",
      );
      return;
    }
    setSaving(true);
    try {
      await api("/owner/account", {
        method: "PATCH",
        body: JSON.stringify({ name, email, password, otp }),
      });
      setPassword("");
      setOtp("");
      setCodeSent(false);
      notify("Owner account updated.");
    } catch (error) {
      notify(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="owner-panel module-card" onSubmit={submit}>
      <ModuleHeading
        icon={Settings}
        title="Owner login and profile"
        description="Change your name and sign-in email. Password changes are verified with a one-time email code."
      />
      <div className="owner-form-grid">
        <label className="owner-field">
          Owner name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <label className="owner-field">
          Username / email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="owner-field">
          New password
          <input
            className="account-password-input"
            type="password"
            minLength="8"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Leave blank to keep current"
          />
        </label>
        <div className="otp-field">
          <label className="owner-field">
            Email verification code
            <input
              className="account-code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength="6"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="6-digit code"
            />
          </label>
          <button
            type="button"
            className="ow-btn secondary account-code-button"
            disabled={sending}
            onClick={sendCode}
          >
            <Mail size={16} aria-hidden="true" />
            {sending
              ? "Sending…"
              : codeSent
                ? "Send another code"
                : "Send email code"}
          </button>
        </div>
      </div>
      <div className="owner-module-footer">
        <span className="owner-hint">
          Code expires in 10 minutes. Configure SMTP in .env to send it.
        </span>
        <button className="ow-btn primary" disabled={saving}>
          {saving ? "Saving…" : "Save account"} <Check size={15} />
        </button>
      </div>
    </form>
  );
}
