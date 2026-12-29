import mongoose from "mongoose";
const { Schema, model } = mongoose;
const jobSchema = new Schema({
  shop: { type: Schema.Types.ObjectId, ref: "Shop", index: true },
  ref: { type: String, unique: true },
  idempotencyKey: { type: String, unique: true, sparse: true },
  accessToken: String,
  customerSrn: String,
  customer: String,
  email: String,
  files: [
    {
      originalName: String,
      storedName: String,
      size: Number,
      pages: Number,
      selectedPages: { type: [Number], default: undefined },
      mime: String,
      deletedAt: Date,
    },
  ],
  options: {
    color: String,
    sides: String,
    copies: Number,
    range: String,
    paper: String,
    orientation: String,
  },
  pages: Number,
  amount: Number,
  paymentMethod: { type: String, enum: ["online", "cash"], default: "online" },
  paymentVerified: { type: Boolean, default: false },
  paymentProvider: { type: String, default: "" },
  agentClaimedAt: Date,
  agentId: String,
  queueNumber: Number,
  paymentStatus: { type: String, default: "pending" },
  status: { type: String, default: "awaiting_payment" },
  archivedAt: Date,
  completedAt: Date,
  createdAt: { type: Date, default: Date.now },
  events: [{ status: String, actor: String, at: Date, note: String }],
});
jobSchema.index(
  { shop: 1, customerSrn: 1 },
  {
    unique: true,
    partialFilterExpression: { customerSrn: { $type: "string" } },
  },
);
export const Job = model("Job", jobSchema);
