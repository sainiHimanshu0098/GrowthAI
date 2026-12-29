import { date } from "./helpers.js";
export function AdminNotifications({ data, go, onClose }) {
  const jobs = data?.attentionJobs || data?.jobs || [];
  const shops = data?.shops || [];
  const cash = jobs.filter((job) => job.status === "cash_approval");
  const failed = jobs.filter((job) => job.status === "failed");
  const offline = shops.filter(
    (shop) =>
      shop.printAgentPairedAt &&
      (!shop.printAgentLastSeen ||
        Date.now() - new Date(shop.printAgentLastSeen).getTime() > 45000),
  );
  const renewals = shops.filter(
    (shop) =>
      shop.renewal &&
      Math.ceil((new Date(shop.renewal).getTime() - Date.now()) / 86400000) <=
        7,
  );
  const open = (url) => {
    onClose();
    go(url);
  };
  return (
    <div className="admin-notice-popover">
      <div>
        <b>Notifications</b>
        <button onClick={onClose}>Close</button>
      </div>
      {cash.length > 0 && (
        <button onClick={() => open("/admin?tab=customers")}>
          <span className="notice-dot" />
          <span>
            <b>
              {cash.length} cash request{cash.length === 1 ? "" : "s"} awaiting
              owner approval
            </b>
            <small>Cash approval is handled by the shop owner.</small>
          </span>
        </button>
      )}
      {failed.length > 0 && (
        <button onClick={() => open("/admin?tab=customers")}>
          <span className="notice-dot warning" />
          <span>
            <b>
              {failed.length} failed print job{failed.length === 1 ? "" : "s"}
            </b>
            <small>Review failed jobs in customer orders.</small>
          </span>
        </button>
      )}
      {offline.map((shop) => (
        <button
          key={`offline-${shop._id}`}
          onClick={() => open("/admin?tab=shop&shop=" + shop._id)}
        >
          <span className="notice-dot warning" />
          <span>
            <b>{shop.name} printer agent offline</b>
            <small>Last contact: {date(shop.printAgentLastSeen)}</small>
          </span>
        </button>
      ))}
      {renewals.map((shop) => (
        <button
          key={`renewal-${shop._id}`}
          onClick={() => open("/admin?tab=shop&shop=" + shop._id)}
        >
          <span className="notice-dot warning" />
          <span>
            <b>{shop.name} renewal approaching</b>
            <small>Renewal date: {date(shop.renewal)}</small>
          </span>
        </button>
      ))}
      {!cash.length &&
        !failed.length &&
        !offline.length &&
        !renewals.length && <p>No new platform notifications.</p>}
    </div>
  );
}
