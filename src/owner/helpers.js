export const api = async (url, options = {}) => {
  const response = await fetch(`/api${url}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
};
export const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const date = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const statusLabel = {
  cash_approval: "Cash approval needed",
  awaiting_payment: "Payment needed",
  queued: "Queued",
  printing: "Printing",
  completed: "Completed",
  failed: "Failed",
  rejected: "Declined",
};
