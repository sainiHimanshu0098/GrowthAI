import mongoose from "mongoose";
const { Schema, model } = mongoose;
const subscriptionPaymentSchema = new Schema(
  {
    shop: {
      type: Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
      index: true,
    },
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan" },
    plan: { type: String, required: true },
    period: { type: String, required: true },
    price: { type: Number, required: true },
    pageLimit: { type: Number, default: 0 },
    method: { type: String, enum: ["razorpay", "upi_qr"], required: true },
    status: {
      type: String,
      enum: ["started", "pending", "processing", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    utr: String,
    razorpayOrderId: String,
    razorpayPaymentId: String,
    razorpaySignature: String,
    refundId: String,
    refundStatus: String,
    refundRequestedAt: Date,
    refundUpdatedAt: Date,
    reviewedBy: String,
    reviewedAt: Date,
    reviewNote: String,
  },
  { timestamps: true },
);
export const SubscriptionPayment = model(
  "SubscriptionPayment",
  subscriptionPaymentSchema,
);
