import React, { useState } from "react";
import { ArrowRight, Printer } from "lucide-react";
import { api } from "../shared/helpers.js";
export default function Login({ onLogin, go, notify }) {
  const [mode, setMode] = useState(
    location.pathname.startsWith("/signup") ? "signup" : "login",
  );
  const [forgot, setForgot] = useState(false),
    [resetSent, setResetSent] = useState(false);
  const [resetEmail, setResetEmail] = useState(""),
    [resetCode, setResetCode] = useState(""),
    [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const signup = mode === "signup";
  const requestReset = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/auth/forgot-password/send-otp", {
        method: "POST",
        body: JSON.stringify({ email: resetEmail }),
      });
      setResetSent(true);
      notify(
        result.message || "If this account exists, a reset code has been sent.",
      );
    } catch (cause) {
      setError(cause.message);
      notify(cause.message);
    } finally {
      setBusy(false);
    }
  };
  const resetPassword = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api("/auth/forgot-password/reset", {
        method: "POST",
        body: JSON.stringify({
          email: resetEmail,
          code: resetCode,
          password: newPassword,
        }),
      });
      notify(
        result.message || "Password reset. Sign in with your new password.",
      );
      setForgot(false);
      setResetSent(false);
      setMode("login");
      setResetCode("");
      setNewPassword("");
      go("/login");
    } catch (cause) {
      setError(cause.message);
      notify(cause.message);
    } finally {
      setBusy(false);
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.target);
    const payload = signup
      ? {
          name: form.get("name"),
          shopName: form.get("shopName"),
          email: form.get("email"),
          password: form.get("password"),
        }
      : { email: form.get("email"), password: form.get("password") };
    try {
      const user = await api(signup ? "/auth/signup" : "/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      notify(
        signup
          ? "Your Growth Ai shop is ready."
          : "Welcome back, " + user.name + ".",
      );
      onLogin(user);
    } catch (cause) {
      setError(cause.message);
      notify(cause.message);
    } finally {
      setBusy(false);
    }
  };
  const openForgot = (event) => {
    const email =
      event.currentTarget.form?.querySelector('input[name="email"]')?.value ||
      "";
    setResetEmail(email);
    setResetSent(false);
    setResetCode("");
    setNewPassword("");
    setError("");
    setForgot(true);
  };
  return (
    <main className="auth-page">
      <a className="auth-brand" onClick={() => go("/")}>
        <span>
          <Printer size={18} />
        </span>{" "}
        Growth Ai
      </a>
      <section className="auth-layout">
        <div className="auth-art">
          <div className="auth-art-glow" />
          <span className="auth-art-mark">
            <Printer size={30} />
          </span>
          <span className="eyebrow">YOUR PRINT SHOP, GROWING</span>
          <h1>
            Make room
            <br />
            for <em>great work.</em>
          </h1>
          <p>
            Orders, printers, and shop settings together in one calm workspace.
          </p>
          <div className="auth-proof">
            <span>01</span>
            <b>
              Clear work.
              <br />
              Private customers.
            </b>
          </div>
        </div>
        {forgot ? (
          <form
            className="auth-card"
            onSubmit={resetSent ? resetPassword : requestReset}
          >
            <span className="eyebrow">ACCOUNT RECOVERY</span>
            <h2>{resetSent ? "Create a new password" : "Forgot password?"}</h2>
            <p>
              {resetSent
                ? "Enter the six-digit code sent to your account email."
                : "We’ll email a one-time code to the address on your account."}
            </p>
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={resetEmail}
                onChange={(event) => setResetEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            {resetSent && (
              <>
                <label>
                  Email verification code
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength="6"
                    pattern="[0-9]{6}"
                    value={resetCode}
                    onChange={(event) =>
                      setResetCode(
                        event.target.value.replace(/\D/g, "").slice(0, 6),
                      )
                    }
                    placeholder="6-digit code"
                    required
                  />
                </label>
                <label>
                  New password
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength="8"
                    maxLength="200"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    required
                  />
                </label>
              </>
            )}
            {error && <div className="form-error">{error}</div>}
            <button className="auth-submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : resetSent
                  ? "Reset password"
                  : "Send reset code"}{" "}
              <ArrowRight size={16} />
            </button>
            <div className="auth-switch">
              <button
                type="button"
                onClick={() => {
                  setForgot(false);
                  setResetSent(false);
                  setError("");
                  go("/login");
                }}
              >
                Back to sign in
              </button>
            </div>
          </form>
        ) : (
          <form className="auth-card" onSubmit={submit}>
            <span className="eyebrow">
              {signup ? "START YOUR WORKSPACE" : "OWNER WORKSPACE"}
            </span>
            <h2>{signup ? "Create your shop" : "Welcome back"}</h2>
            <p>
              {signup
                ? "Set up your shop workspace in a few steps."
                : "Sign in to manage your print shop."}
            </p>
            {signup && (
              <>
                <label>
                  Your name
                  <input
                    name="name"
                    autoComplete="name"
                    placeholder="Shop owner name"
                    required
                  />
                </label>
                <label>
                  Shop name
                  <input
                    name="shopName"
                    placeholder="Your print shop"
                    required
                  />
                </label>
              </>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={signup ? "new-password" : "current-password"}
                minLength={signup ? 8 : undefined}
                placeholder={signup ? "At least 8 characters" : "Your password"}
                required
              />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button className="auth-submit" disabled={busy}>
              {busy
                ? signup
                  ? "Creating workspace…"
                  : "Signing in…"
                : signup
                  ? "Create shop account"
                  : "Sign in"}{" "}
              <ArrowRight size={16} />
            </button>
            {!signup && (
              <button
                className="auth-forgot-link"
                type="button"
                onClick={openForgot}
              >
                Forgot password?
              </button>
            )}
            <div className="auth-switch">
              {signup ? "Already have a shop?" : "New to Growth Ai?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setMode(signup ? "login" : "signup");
                  go(signup ? "/login" : "/signup");
                }}
              >
                {signup ? "Sign in" : "Create an account"}
              </button>
            </div>
          </form>
        )}
      </section>
      <button className="back-link" onClick={() => go("/")}>
        ← Back to home
      </button>
    </main>
  );
}
