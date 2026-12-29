import mongoose from "mongoose";
const { Schema, model } = mongoose;
const platformSettingSchema = new Schema(
  {
    key: { type: String, unique: true, default: "platform" },
    signupEnabled: { type: Boolean, default: true },
    defaultPageLimit: { type: Number, default: 500 },
    renewalReminderDays: { type: Number, default: 7 },
    seasonalTheme: {
      type: String,
      enum: ["none", "holi", "diwali", "eid", "christmas"],
      default: "none",
    },
    customerPageTitle: { type: String, default: "Start a print order" },
    customerPageIntro: {
      type: String,
      default:
        "Upload your document, choose print options, and see your total.",
    },
    customerPageEyebrow: { type: String, default: "YOUR LOCAL PRINT COUNTER" },
    customerUploadHelp: {
      type: String,
      default: "PDF, DOC, DOCX, JPG, JPEG, PNG · Up to 200 MB each",
    },
    customerPageDesign: {
      type: String,
      enum: ["classic", "counter", "editorial", "bold"],
      default: "classic",
    },
    subscriptionPayment: {
      upiId: { type: String, default: "" },
      upiName: { type: String, default: "GrowthAI" },
      qrImage: { type: String, default: "" },
    },
  },
  { timestamps: true },
);
export const PlatformSetting = model("PlatformSetting", platformSettingSchema);
