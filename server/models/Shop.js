import mongoose from "mongoose";
const { Schema, model } = mongoose;
const shopSchema = new Schema(
  {
    name: String,
    slug: { type: String, unique: true },
    shopSrn: { type: String, unique: true, sparse: true },
    address: String,
    city: String,
    phone: String,
    contactEmail: String,
    hours: String,
    services: String,
    description: String,
    gstNumber: String,
    allowedFileTypes: {
      type: [String],
      default: ["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"],
    },
    retentionHours: { type: Number, default: 1 },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    archivedAt: Date,
    pricing: {
      bw: { type: Number, default: 2 },
      color: { type: Number, default: 10 },
      duplexMultiplier: { type: Number, default: 1.6 },
      serviceFee: { type: Number, default: 5 },
      tax: { type: Number, default: 0 },
    },
    capabilities: {
      paper: { type: [String], default: ["A4", "A3", "Letter"] },
      color: { type: Boolean, default: true },
      duplex: { type: Boolean, default: true },
    },
    printer: {
      name: { type: String, default: "Main counter printer" },
      status: { type: String, default: "unknown" },
    },
    printers: [
      {
        name: String,
        status: { type: String, default: "inactive" },
        model: String,
        connectionType: { type: String, enum: ["usb", "wifi"], default: "usb" },
      },
    ],
    pageRates: {
      type: [
        {
          paper: String,
          bwSingle: Number,
          bwDouble: Number,
          colorSingle: Number,
          colorDouble: Number,
        },
      ],
      default: () =>
        ["A4", "A3", "Letter", "Legal"].map((paper) => ({
          paper,
          bwSingle: 2,
          bwDouble: 3,
          colorSingle: 10,
          colorDouble: 16,
        })),
    },
    payment: { upiId: String, accountName: String, qrImage: String },
    plan: { type: String, default: "Growth" },
    subscriptionStatus: {
      type: String,
      enum: ["trial", "active", "inactive", "cancelled"],
      default: "active",
    },
    trialStartedAt: Date,
    trialEndsAt: Date,
    subscriptionPeriod: {
      type: String,
      enum: ["monthly", "quarterly", "half_yearly", "yearly"],
      default: "monthly",
    },
    subscriptionPrice: { type: Number, default: 1299 },
    subscriptionPageLimit: { type: Number, default: 500 },
    subscriptionStartedAt: { type: Date, default: Date.now },
    renewal: {
      type: Date,
      default: () => new Date(Date.now() + 25 * 86400000),
    },
    nextQueueNumber: { type: Number, default: 0 },
    printAgentTokenHash: String,
    printAgentPairedAt: Date,
    printAgentLastSeen: Date,
    printAgentId: String,
    printAgentPrinterNames: { type: [String], default: [] },
    subscriptionHistory: [
      {
        plan: String,
        status: String,
        price: Number,
        period: String,
        pageLimit: Number,
        startedAt: Date,
        renewal: Date,
        changedAt: { type: Date, default: Date.now },
        actor: String,
      },
    ],
  },
  { timestamps: true },
);
export const Shop = model("Shop", shopSchema);
