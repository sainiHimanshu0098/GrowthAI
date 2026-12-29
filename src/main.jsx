import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import OwnerWorkspace from "./OwnerWorkspace.jsx";
import CustomerPage from "./CustomerPage.jsx";
import Admin from "./admin/AdminWorkspace.jsx";
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Status from "./pages/OrderStatus.jsx";
import { api } from "./shared/helpers.js";
import "./styles/theme-surfaces.css";
function App() {
  const [path, setPath] = useState(location.pathname + location.search),
    [user, setUser] = useState(null),
    [authReady, setAuthReady] = useState(false),
    [authError, setAuthError] = useState(false),
    [authRetry, setAuthRetry] = useState(0),
    [toast, setToast] = useState("");
  const toastTimer = React.useRef(null);
  const go = (p) => {
    history.pushState({}, "", p);
    setPath(location.pathname + location.search);
  };
  useEffect(() => {
    const handlePopState = () => setPath(location.pathname + location.search);
    window.addEventListener("popstate", handlePopState);
    let cancelled = false;
    const checkSession = async () => {
      setAuthReady(false);
      setAuthError(false);
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const currentUser = await api("/auth/me");
          if (!cancelled) setUser(currentUser);
          break;
        } catch (error) {
          if (error.status === 401 || error.status === 403) {
            if (!cancelled) setUser(null);
            break;
          }
          if (attempt === 3) {
            if (!cancelled) {
              setUser(null);
              setAuthError(true);
            }
          } else
            await new Promise((resolve) =>
              setTimeout(resolve, 300 * (attempt + 1)),
            );
        }
      }
      if (!cancelled) setAuthReady(true);
    };
    checkSession();
    return () => {
      cancelled = true;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [authRetry]);
  useEffect(() => {
    const route = path.split("?")[0];
    const labels = {
      "/dashboard": "Dashboard",
      "/owner/printer": "Add Printer",
      "/owner/pages": "Page Management",
      "/owner/master": "Master Module",
      "/owner/master/document": "Document Tool",
      "/owner/master/passport": "Passport Photo",
      "/owner/payment": "Payment Setting",
      "/owner/account": "Setting",
      "/owner/profile": "Manage Profile",
      "/owner/subscription": "Subscription",
      "/login": "Login",
      "/signup": "Sign Up",
      "/admin": "Admin",
    };
    let label = labels[route];
    if (route.startsWith("/shop/")) label = "Customer Shop";
    else if (route.startsWith("/status/")) label = "Order Status";
    else if (route.startsWith("/admin")) {
      const adminTab =
        new URLSearchParams(path.split("?")[1]).get("tab") || "overview";
      label =
        {
          overview: "Overview",
          shops: "Shops",
          plans: "Plans",
          audit: "Audit log",
          settings: "Admin setting",
          profile: "Admin profile",
          themes: "Themes",
          "customer-page": "Customer page",
          customers: "Customer orders",
          reports: "Reports",
          shop: "Shop details",
        }[adminTab] || "Overview";
    }
    document.title = label
      ? "Growth Ai — " + label
      : "Growth Ai — Print, made simple";
  }, [path]);
  const notify = (message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  };
  const signout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      go("/");
      notify("You have signed out.");
    }
  };
  const protectedPath =
    path.startsWith("/admin") ||
    path.startsWith("/owner") ||
    path.startsWith("/dashboard") ||
    path.startsWith("/jobs") ||
    path.startsWith("/team") ||
    path.startsWith("/settings");
  let view;
  if (!authReady && protectedPath)
    view = <div className="center-state">Loading your secure workspace…</div>;
  else if (authError && protectedPath)
    view = (
      <div className="center-state">
        Could not verify your session. Check the connection and try again.
        <br />
        <button
          className="btn dark"
          onClick={() => setAuthRetry((value) => value + 1)}
        >
          Try again
        </button>
      </div>
    );
  else if (path.startsWith("/shop/"))
    view = <CustomerPage slug={path.split("/")[2]} go={go} notify={notify} />;
  else if (path.startsWith("/status/"))
    view = <Status refCode={path.split("/")[2]} go={go} />;
  else if (path.startsWith("/login") || path.startsWith("/signup"))
    view = (
      <Login
        onLogin={(u) => {
          setUser(u);
          go(u.role === "admin" ? "/admin" : "/dashboard");
        }}
        go={go}
        notify={notify}
      />
    );
  else if (path.startsWith("/admin"))
    view =
      user?.role === "admin" ? (
        <Admin
          user={user}
          signout={signout}
          go={go}
          notify={notify}
          path={path}
          onUserChange={setUser}
        />
      ) : (
        <Login
          onLogin={(u) => {
            setUser(u);
            go("/admin");
          }}
          go={go}
          notify={notify}
        />
      );
  else if (
    path.startsWith("/dashboard") ||
    path.startsWith("/settings") ||
    path.startsWith("/jobs") ||
    path.startsWith("/team") ||
    path.startsWith("/owner")
  )
    view =
      user?.role === "owner" ? (
        <OwnerWorkspace
          user={user}
          signout={signout}
          go={go}
          path={path}
          notify={notify}
        />
      ) : user?.role === "admin" ? (
        <Admin
          user={user}
          signout={signout}
          go={go}
          notify={notify}
          path="/admin"
          onUserChange={setUser}
        />
      ) : (
        <Login
          onLogin={(u) => {
            setUser(u);
            go(u.role === "admin" ? "/admin" : "/dashboard");
          }}
          go={go}
          notify={notify}
        />
      );
  else view = <Landing go={go} />;
  return (
    <>
      {view}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
