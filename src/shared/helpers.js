export const api = async (url, opts = {}) => {
  const r = await fetch("/api" + url, {
    credentials: "include",
    ...opts,
    headers: {
      ...(opts.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...opts.headers,
    },
  });
  let d = {};
  try {
    d = await r.json();
  } catch {}
  if (!r.ok) {
    const error = Error(d.error || "Something went wrong.");
    error.status = r.status;
    throw error;
  }
  return d;
};
export const checkoutKey = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues)
    globalThis.crypto.getRandomValues(bytes);
  else
    for (let i = 0; i < bytes.length; i++)
      bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
};
export const money = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const date = (s) =>
  new Date(s).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const statuses = {
  queued: "Queued",
  printing: "Printing",
  completed: "Completed",
  failed: "Failed",
  awaiting_payment: "Awaiting payment",
  cash_approval: "Awaiting shop approval",
  rejected: "Request declined",
};
