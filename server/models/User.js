import mongoose from "mongoose";
const { Schema, model } = mongoose;
const userSchema = new Schema(
  {
    name: String,
    email: { type: String, unique: true, lowercase: true },
    passwordHash: String,
    role: { type: String, enum: ["admin", "owner", "staff"], default: "owner" },
    shop: { type: Schema.Types.ObjectId, ref: "Shop" },
    permissions: [String],
    passwordOtpHash: String,
    passwordOtpExpiresAt: Date,
    passwordOtpSentAt: Date,
    passwordOtpAttempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);
export const User = model("User", userSchema);
