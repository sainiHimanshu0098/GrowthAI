import mongoose from "mongoose";
const { Schema, model } = mongoose;
const planSchema = new Schema(
  {
    name: String,
    price: Number,
    period: String,
    pageLimit: Number,
    jobLimit: Number,
    staffLimit: Number,
    storageGb: Number,
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const Plan = model("Plan", planSchema);
