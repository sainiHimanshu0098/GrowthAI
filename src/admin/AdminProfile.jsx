import React, { useEffect, useState } from "react";
import { Check, ShieldCheck, Mail } from "lucide-react";
import "../styles/account-fields.css";
import { api } from "../shared/helpers.js";
export default function AdminProfile({ user, notify, onUserChange }) {
  const [name, setName] = useState(user?.name || ""),
    [email, setEmail] = useState(user?.email || ""),
    [password, setPassword] = useState(""),
    [otp, setOtp] = useState(""),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setName(user?.name || "");
    setEmail(user?.email || "");
  }, [user?.name, user?.email]);
  const sendCode = async () => {
    setBusy(true);
    try {
      await api("/owner/account/send-otp", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setSent(true);
      notify("Verification code sent to the admin email.");
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  };
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api("/owner/account", {
        method: "PATCH",
        body: JSON.stringify({ name, email, password, otp }),
      });
      onUserChange(data);
      setPassword("");
      setOtp("");
      setSent(false);
      notify("Admin profile updated.");
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel jobs-panel admin-settings-panel">
      <div className="panel-head">
        <div>
          <h2>Admin account</h2>
          <p>Change your admin name, email, and password.</p>
        </div>
        <span className="admin-badge">
          <ShieldCheck size={14} /> Verified account
        </span>
      </div>
      <form className="admin-settings-form admin-profile-form" onSubmit={save}>
        <label>
          <span>Admin name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <label>
          <span>Admin email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          <span>New password</span>
          <input
            className="account-password-input"
            type="password"
            autoComplete="new-password"
            minLength="8"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Leave blank to keep current password"
          />
          <small>
            Password changes need a 6-digit code sent to the current admin
            email.
          </small>
        </label>
        {password && (
          <label>
            <span>Email verification code</span>
            <div className="admin-otp-row">
              <input
                className="account-code-input"
                inputMode="numeric"
                maxLength="6"
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="6-digit code"
              />
              <button
                type="button"
                className="btn link account-code-button"
                onClick={sendCode}
                disabled={busy}
              >
                <Mail size={16} aria-hidden="true" />
                {sent ? "Send another code" : "Send email code"}
              </button>
            </div>
          </label>
        )}
        <div className="admin-settings-footer">
          <span>
            Email code expires in 10 minutes. SMTP must be configured.
          </span>
          <button className="btn dark" disabled={busy}>
            {busy ? "Saving…" : "Save admin profile"} <Check size={15} />
          </button>
        </div>
      </form>
    </section>
  );
}
