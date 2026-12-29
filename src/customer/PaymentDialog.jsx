import React, { useEffect, useState } from "react";
import { ChevronRight, X } from "lucide-react";

import { money, api } from "./helpers.js";
export default function PaymentDialog({ slug, shop, order, go, onClose }) {
  const [hasQr, setHasQr] = useState(false);
  const upiId = shop.payment?.upiId;
  const upiUrl =
    upiId && order?.amount != null
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(shop.payment?.accountName || shop.name)}&am=${encodeURIComponent(Number(order.amount).toFixed(2))}&cu=INR&tn=${encodeURIComponent(`GrowthAI ${order.ref}`)}`
      : "";
  useEffect(() => {
    if (upiId) return;
    api(`/public/${encodeURIComponent(slug)}/payment-qr`)
      .then(() => setHasQr(true))
      .catch(() => setHasQr(false));
  }, [slug, upiId]);
  return (
    <div
      className="customer-payment-overlay"
      role="presentation"
      onClick={onClose}
    >
      <section
        className="customer-payment-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <span className="eyebrow">ONLINE PAYMENT</span>
        <h2 id="payment-dialog-title">Pay {shop.name}</h2>
        <div className="direct-payment-amount">
          <span>Amount to pay</span>
          <b>{money(order?.amount)}</b>
        </div>
        {upiUrl ? (
          <>
            <a className="direct-upi-pay" href={upiUrl}>
              Pay {money(order?.amount)} with UPI <ChevronRight size={17} />
            </a>
            <p>
              Opens a UPI app with the shop and exact amount filled in. Complete
              the payment there, then the shop owner verifies it before
              printing.
            </p>
            <p>
              UPI ID: <b>{upiId}</b>
              {shop.payment?.accountName
                ? ` · ${shop.payment.accountName}`
                : ""}
            </p>
          </>
        ) : hasQr ? (
          <>
            <img
              src={`/api/public/${encodeURIComponent(slug)}/payment-qr`}
              alt={`Payment QR for ${shop.name}`}
            />
            <p>
              Pay exactly {money(order?.amount)} and show the shop owner for
              verification.
            </p>
          </>
        ) : (
          <p>
            Online payment is not configured for this shop. Contact the shop
            owner or choose cash on the order page.
          </p>
        )}
        <p>Order {order?.ref} is waiting for payment confirmation.</p>
        <div className="customer-payment-dialog-actions">
          <button className="btn outline" onClick={onClose}>
            Close
          </button>
          <button
            className="btn dark"
            onClick={() =>
              go(
                `/status/${encodeURIComponent(order.ref)}?token=${encodeURIComponent(order.accessToken)}`,
              )
            }
          >
            Track order <ChevronRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}
