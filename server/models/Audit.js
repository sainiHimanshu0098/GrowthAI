import mongoose from "mongoose";
const { Schema, model } = mongoose;
const auditSchema = new Schema(
  {
    actor: String,
    action: String,
    record: String,
    shop: Schema.Types.ObjectId,
    summary: String,
  },
  { timestamps: true },
);
export const Audit = model("Audit", auditSchema);
