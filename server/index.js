import {
  registerOwnerShopRoutes,
  registerOwnerShopRoutes2,
} from "./routes/OwnerShop.js";
import {
  registerOwnerOrdersRoutes,
  registerOwnerOrdersRoutes2,
} from "./routes/OwnerOrders.js";
import { registerOwnerPrinterRoutes } from "./routes/OwnerPrinter.js";
import {
  registerAdminReportsRoutes,
  registerAdminReportsRoutes2,
  registerAdminReportsRoutes3,
  registerAdminReportsRoutes4,
} from "./routes/AdminReports.js";
import {
  registerAdminShopsRoutes,
  registerAdminShopsRoutes2,
  registerAdminShopsRoutes3,
} from "./routes/AdminShops.js";
import { registerAdminPlansRoutes } from "./routes/AdminPlans.js";

import { registerAdminOrdersRoutes } from "./routes/AdminOrders.js";
import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import session from "express-session";
import MongoStore from "connect-mongo";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import multer from "multer";
import cors from "cors";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import {
  User,
  Shop,
  Job,
  Plan,
  Audit,
  PlatformSetting,
  SubscriptionPayment,
} from "./models.js";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import AdmZip from "adm-zip";
import {
  hosted, hostedUploadLimit, persistFile, fileInfo, removeFile,
  sendStoredFile, initializeHostedFiles, cleanHostedFiles,
} from "./deployment-files.js";
const production = process.env.NODE_ENV === "production";
if (
  production &&
  (!process.env.MONGODB_URI ||
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32)
)
  throw new Error(
    "Production requires MONGODB_URI and a SESSION_SECRET with at least 32 characters.",
  );
const app = express(),
  port = process.env.PORT || 4000,
  root = path.dirname(fileURLToPath(import.meta.url)),
  uploadDir = path.resolve(
    hosted ? path.join(os.tmpdir(), "growthai-uploads") :
      process.env.UPLOAD_DIR || path.join(root, "..", "private-uploads"),
  ),
  uri =
    process.env.MONGODB_URI ||
    (production ? "" : "mongodb://127.0.0.1:27017/papertrail");



fs.mkdirSync(uploadDir, { recursive: true });
const qrDir = path.join(uploadDir, "payment-qrs");
fs.mkdirSync(qrDir, { recursive: true });
if (production)
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 1));
const databasePromise = mongoose.connect(uri, {
  serverSelectionTimeoutMS: 15000,
});
const configuredOrigins = [process.env.APP_ORIGIN, process.env.PUBLIC_APP_URL]
  .filter(Boolean)
  .flatMap((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
const corsOptions = {
  credentials: true,
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (configuredOrigins.includes(origin)) return callback(null, true);
    if (!production) {
      try {
        const parsed = new URL(origin),
          host = parsed.hostname;
        if (
          ["localhost", "127.0.0.1", "::1"].includes(host) ||
          /^10\./.test(host) ||
          /^192\.168\./.test(host) ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(host)
        )
          return callback(null, true);
      } catch {}
    }
    return callback(new Error("Origin is not allowed."));
  },
};
app.use(cors(corsOptions));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (production)
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  next();
});
app.use(express.json({ limit: "100kb" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use(
  session({
    name: "growthai.sid",
    secret: process.env.SESSION_SECRET || "development-only-change-me",
    resave: false,
    saveUninitialized: false,
    rolling: true,
    proxy: production,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: production,
      maxAge: 8 * 60 * 60 * 1000,
    },
    store: MongoStore.create({
      clientPromise: databasePromise.then(() =>
        mongoose.connection.getClient(),
      ),
      autoRemove: "native",
    }),
  }),
);
const limiter = (max, windowMs, keyFn = (req) => req.ip) => {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now(),
      key = String(keyFn(req) || "unknown");
    let entry = hits.get(key);
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    if (hits.size > 10000)
      for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
    if (entry.count > max) {
      res.setHeader(
        "Retry-After",
        String(Math.ceil((entry.until - now) / 1000)),
      );
      return res
        .status(429)
        .json({ error: "Too many requests. Please try again later." });
    }
    next();
  };
};
const loginIpLimiter = limiter(40, 15 * 60 * 1000),
  loginLimiter = limiter(
    10,
    15 * 60 * 1000,
    (req) => req.ip + "|" + String(req.body?.email || "").toLowerCase(),
  ),
  forgotPasswordLimiter = limiter(
    12,
    15 * 60 * 1000,
    (req) =>
      req.ip +
      "|" +
      String(req.body?.email || "")
        .trim()
        .toLowerCase(),
  ),
  signupLimiter = limiter(6, 60 * 60 * 1000),
  uploadLimiter = limiter(40, 60 * 60 * 1000);
const audit = async (req, action, record, summary, shop) =>
  Audit.create({
    actor: req.user?.email || "system",
    action,
    record,
    summary,
    shop,
  });
const createShopSrn = async () => {
  for (let i = 0; i < 10000; i++) {
    const value = String(crypto.randomInt(0, 10000)).padStart(4, "0");
    if (!(await Shop.exists({ shopSrn: value }))) return value;
  }
  throw new Error("No shop SRN numbers are available.");
};

const auth = async (req, res, next) => {
  if (!req.session.uid)
    return res.status(401).json({ error: "Please sign in to continue." });
  req.user = await User.findById(req.session.uid);
  if (!req.user) return res.status(401).json({ error: "Session expired." });
  next();
};
const admin = (req, res, next) =>
  req.user?.role === "admin"
    ? next()
    : res.status(403).json({ error: "Administrator access required." });
const own = async (req, res, next) => {
  let shopId = req.user.shop;
  if (req.user.role === "admin" && !shopId) {
    const shops = await Shop.find().select("_id").limit(2);
    if (shops.length !== 1)
      return res.status(409).json({
        error:
          "This admin account has no owner shop context. Sign in with a shop owner account or select a shop.",
      });
    shopId = shops[0]._id;
  }
  if (!shopId) return res.status(403).json({ error: "No shop access." });
  const shop = await Shop.findById(shopId).select(
    "status subscriptionStatus subscriptionStartedAt renewal trialStartedAt trialEndsAt",
  );
  if (!shop || shop.status !== "active")
    return res
      .status(403)
      .json({ error: "This shop account is suspended or unavailable." });
  req.shopId = String(shopId);
  req.shop = shop;
  next();
};
const hasSubscriptionAccess = (shop, now = Date.now()) => {
  if (!shop || shop.status !== "active") return false;
  if (shop.subscriptionStatus === "trial")
    return Boolean(
      shop.trialEndsAt && new Date(shop.trialEndsAt).getTime() > now,
    );
  return (
    shop.subscriptionStatus === "active" &&
    (!shop.renewal || new Date(shop.renewal).getTime() > now)
  );
};
const subscriptionRequired = (req, res, next) =>
  hasSubscriptionAccess(req.shop)
    ? next()
    : res.status(402).json({
        error:
          "Your 3-day trial or subscription has ended. Open Subscription and contact the platform administrator to reactivate printing.",
        code: "SUBSCRIPTION_REQUIRED",
      });
const publicSubscriptionRequired = async (req, res, next) => {
  const shop = await Shop.findOne({
    slug: req.params.slug,
    status: "active",
    archivedAt: { $exists: false },
  });
  if (!shop) return res.status(404).json({ error: "Shop unavailable." });
  if (!hasSubscriptionAccess(shop))
    return res.status(403).json({
      error:
        "This shop's trial or subscription has ended. Please contact the shop owner.",
    });
  req.publicShop = shop;
  next();
};
const agentAuth = async (req, res, next) => {
  const token = String(req.get("authorization") || "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!/^[a-f0-9]{64}$/i.test(token))
    return res
      .status(401)
      .json({ error: "Print agent token is missing or invalid." });
  const hash = crypto.createHash("sha256").update(token).digest("hex"),
    shop = await Shop.findOne({
      printAgentTokenHash: hash,
      status: "active",
    }).select(
      "_id name printAgentPairedAt status subscriptionStatus renewal trialEndsAt",
    );
  if (!shop)
    return res
      .status(401)
      .json({ error: "Print agent is not paired with an active shop." });
  if (!hasSubscriptionAccess(shop))
    return res.status(402).json({ error: "Shop subscription is inactive." });
  req.agentShop = shop;
  next();
};
const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: hosted ? hostedUploadLimit : Number(process.env.MAX_FILE_MB || 200) * 1024 * 1024,
    files: 8,
  },
  fileFilter: (req, file, cb) =>
    cb(
      null,
      [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "image/jpeg",
        "image/png",
      ].includes(file.mimetype),
    ),
});
async function validateUploadedFile(file) {
  const head = await fs.promises.open(file.path, "r");
  const buffer = Buffer.alloc(8);
  try {
    await head.read(buffer, 0, 8, 0);
  } finally {
    await head.close();
  }
  const starts = (bytes) =>
    buffer.subarray(0, bytes.length).equals(Buffer.from(bytes));
  if (file.mimetype === "application/pdf") return starts("%PDF-");
  if (file.mimetype === "image/jpeg")
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (file.mimetype === "image/png")
    return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (file.mimetype === "application/msword")
    return starts([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  if (
    file.mimetype ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    if (!starts([0x50, 0x4b, 0x03, 0x04])) return false;
    const zip = new AdmZip(file.path),
      entries = zip.getEntries(),
      expanded = entries.reduce(
        (sum, entry) => sum + (Number(entry.header?.size) || 0),
        0,
      );
    return (
      expanded <= 500 * 1024 * 1024 &&
      zip.getEntry("[Content_Types].xml") !== null &&
      zip.getEntry("word/document.xml") !== null
    );
  }
  return false;
}
const publicShop = async (req, res) => {
  const s = await Shop.findOne({
    slug: req.params.slug,
    status: "active",
    archivedAt: { $exists: false },
  }).select("-__v");
  if (!s) return res.status(404).json({ error: "This shop is unavailable." });
  const data = s.toObject();
  data.uploadMaxBytes = hosted ? hostedUploadLimit : Number(process.env.MAX_FILE_MB || 200) * 1024 * 1024;
  data.sequentialUploads = hosted;
  const platformSettings = await PlatformSetting.findOne({ key: "platform" });
  data.seasonalTheme = platformSettings?.seasonalTheme || "none";
  data.customerPageDesign = platformSettings?.customerPageDesign || "classic";
  data.customerPage = {
    eyebrow:
      platformSettings?.customerPageEyebrow || "YOUR LOCAL PRINT COUNTER",
    title: platformSettings?.customerPageTitle || "Start a print order",
    intro:
      platformSettings?.customerPageIntro ||
      "Upload your document, choose print options, and see your total.",
    uploadHelp:
      platformSettings?.customerUploadHelp ||
      "PDF, DOC, DOCX, JPG, JPEG, PNG · Up to 200 MB each",
  };
  delete data.printAgentTokenHash;
  data.payment = {
    upiId: data.payment?.upiId || "",
    accountName: data.payment?.accountName || "",
    hasQr: Boolean(data.payment?.qrImage),
  };
  data.subscriptionAccess = hasSubscriptionAccess(s);
  data.trialEndsAt = s.trialEndsAt || null;
  res.json(data);
};
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.get("/api/public/app-origin", (req, res) => {
  const networkAddress = Object.values(os.networkInterfaces())
    .flat()
    .find((item) => item && item.family === "IPv4" && !item.internal)?.address;
  const host = String(req.get("host") || "").split(":")[0];
  const origin =
    process.env.PUBLIC_APP_URL ||
    (host && host !== "localhost" && host !== "127.0.0.1"
      ? `${req.protocol}://${host}:5173`
      : networkAddress
        ? `http://${networkAddress}:5173`
        : `${req.protocol}://${host || "localhost"}:5173`);
  res.json({ origin });
});
app.post("/api/auth/login", loginIpLimiter, loginLimiter, async (req, res) => {
  const u = await User.findOne({
    email: String(req.body.email || "").toLowerCase(),
  });
  if (
    !u ||
    !(await bcrypt.compare(String(req.body.password || ""), u.passwordHash))
  )
    return res.status(401).json({ error: "Email or password is incorrect." });
  await new Promise((resolve, reject) =>
    req.session.regenerate((error) => (error ? reject(error) : resolve())),
  );
  req.session.uid = u.id;
  await new Promise((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
  res.json({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    shop: u.shop,
  });
});
app.post("/api/auth/signup", signupLimiter, async (req, res) => {
  const name = String(req.body.name || "")
      .trim()
      .slice(0, 80),
    email = String(req.body.email || "")
      .trim()
      .toLowerCase()
      .slice(0, 160),
    password = String(req.body.password || ""),
    shopName = String(req.body.shopName || "")
      .trim()
      .slice(0, 100);
  if (
    !name ||
    !shopName ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    password.length < 8
  )
    return res.status(400).json({
      error:
        "Enter your name, shop name, valid email, and a password of at least 8 characters.",
    });
  if (await User.exists({ email }))
    return res
      .status(409)
      .json({ error: "An account already uses this email." });
  const platformSettings = await PlatformSetting.findOne({ key: "platform" });
  if (platformSettings && !platformSettings.signupEnabled)
    return res
      .status(403)
      .json({ error: "New shop signups are temporarily closed." });
  const base =
      shopName
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 45) || "print-shop",
    slug = base + "-" + crypto.randomBytes(2).toString("hex"),
    shopSrn = await createShopSrn(),
    trialStartedAt = new Date(),
    trialEndsAt = new Date(trialStartedAt.getTime() + 3 * 86400000);
  const shop = await Shop.create({
    name: shopName,
    slug,
    shopSrn,
    description: "Your local print shop.",
    subscriptionStatus: "trial",
    trialStartedAt,
    trialEndsAt,
    subscriptionStartedAt: trialStartedAt,
    renewal: trialEndsAt,
    subscriptionPageLimit: platformSettings?.defaultPageLimit ?? 500,
    pricing: { bw: 2, color: 10, duplexMultiplier: 1.6, serviceFee: 5, tax: 0 },
  });
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: "owner",
    shop: shop._id,
  });
  await new Promise((resolve, reject) =>
    req.session.regenerate((error) => (error ? reject(error) : resolve())),
  );
  req.session.uid = user.id;
  await new Promise((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
  res.status(201).json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    shop: user.shop,
    slug,
  });
});
app.post(
  "/api/auth/forgot-password/send-otp",
  loginIpLimiter,
  forgotPasswordLimiter,
  async (req, res) => {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase()
      .slice(0, 160);
    if (!/^\S+@\S+\.\S+$/.test(email))
      return res.status(400).json({ error: "Enter a valid account email." });
    const user = await User.findOne({
      email,
      role: { $in: ["admin", "owner"] },
    });
    const generic = {
      ok: true,
      message:
        "If this account exists, a reset code has been sent to its email.",
    };
    if (!user) return res.json(generic);
    if (
      user.passwordOtpSentAt &&
      Date.now() - user.passwordOtpSentAt.getTime() < 60000
    )
      return res.json(generic);
    const host = process.env.SMTP_HOST,
      from = process.env.SMTP_FROM;
    if (!host || !from)
      return res.status(503).json({
        error:
          "Password reset email is unavailable. Ask the platform administrator to check email settings.",
      });
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0"),
      secret = process.env.SESSION_SECRET || "development-only-change-me";
    user.passwordOtpHash = crypto
      .createHash("sha256")
      .update(user.id + ":" + code + ":" + secret)
      .digest("hex");
    user.passwordOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    user.passwordOtpSentAt = new Date();
    user.passwordOtpAttempts = 0;
    await user.save();
    try {
      const port = Number(process.env.SMTP_PORT || 587),
        transport = nodemailer.createTransport({
          host,
          port,
          secure: String(process.env.SMTP_SECURE || "false") === "true",
          auth: process.env.SMTP_USER
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
        });
      await transport.sendMail({
        from,
        to: user.email,
        subject: "Reset your Growth Ai password",
        text:
          "Your one-time password reset code is " +
          code +
          ". It expires in 10 minutes. If you did not request this, ignore this email.",
      });
      res.json(generic);
    } catch (error) {
      user.passwordOtpHash = undefined;
      user.passwordOtpExpiresAt = undefined;
      user.passwordOtpSentAt = undefined;
      await user.save();
      console.error("Password reset email failed:", error.message);
      res.status(503).json({
        error:
          "Could not send the reset code. Ask the platform administrator to check email settings.",
      });
    }
  },
);
app.post(
  "/api/auth/forgot-password/reset",
  loginIpLimiter,
  async (req, res) => {
    const email = String(req.body.email || "")
        .trim()
        .toLowerCase()
        .slice(0, 160),
      code = String(req.body.code || "").trim(),
      password = String(req.body.password || "");
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      !/^\d{6}$/.test(code) ||
      password.length < 8 ||
      password.length > 200
    )
      return res.status(400).json({
        error:
          "Enter the account email, six-digit code, and a password of at least 8 characters.",
      });
    const user = await User.findOne({
      email,
      role: { $in: ["admin", "owner"] },
    });
    if (
      !user ||
      !user.passwordOtpHash ||
      !user.passwordOtpExpiresAt ||
      user.passwordOtpExpiresAt.getTime() < Date.now()
    )
      return res.status(400).json({
        error: "That reset code is invalid or expired. Request a new one.",
      });
    if ((user.passwordOtpAttempts || 0) >= 5)
      return res
        .status(429)
        .json({ error: "Too many incorrect codes. Request a new reset code." });
    const expected = crypto
        .createHash("sha256")
        .update(
          user.id +
            ":" +
            code +
            ":" +
            (process.env.SESSION_SECRET || "development-only-change-me"),
        )
        .digest("hex"),
      valid = crypto.timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(user.passwordOtpHash),
      );
    if (!valid) {
      user.passwordOtpAttempts = (user.passwordOtpAttempts || 0) + 1;
      if (user.passwordOtpAttempts >= 5) {
        user.passwordOtpHash = undefined;
        user.passwordOtpExpiresAt = undefined;
      }
      await user.save();
      return res.status(400).json({
        error: "That reset code is invalid or expired. Request a new one.",
      });
    }
    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordOtpHash = undefined;
    user.passwordOtpExpiresAt = undefined;
    user.passwordOtpSentAt = undefined;
    user.passwordOtpAttempts = 0;
    await user.save();
    await mongoose.connection
      .collection("sessions")
      .deleteMany({ session: { $regex: user.id } });
    res.json({
      ok: true,
      message: "Password reset. Sign in with your new password.",
    });
  },
);
app.post("/api/auth/logout", (req, res) =>
  req.session.destroy(() => {
    res.clearCookie("growthai.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: production,
    });
    res.json({ ok: true });
  }),
);
app.get("/api/auth/me", auth, (req, res) =>
  res.json({
    id: req.user.id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
    shop: req.user.shop,
  }),
);
app.get("/api/public/plans", async (req, res) => {
  const plans = await Plan.find({ enabled: true })
    .select("name price period pageLimit")
    .sort({ price: 1 });
  res.json({ plans });
});
app.get("/api/shops/:slug", publicShop);
app.get("/api/public/:slug/srn", async (req, res) => {
  const shop = await Shop.findOne({
    slug: req.params.slug,
    status: "active",
  }).select("_id");
  if (!shop) return res.status(404).json({ error: "Shop unavailable." });
  let srn;
  for (let tries = 0; tries < 10000; tries++) {
    srn = String(crypto.randomInt(0, 10000)).padStart(4, "0");
    if (!(await Job.exists({ shop: shop._id, customerSrn: srn }))) break;
    if (tries === 9999)
      return res
        .status(409)
        .json({ error: "This shop has used all 4-digit SRN numbers." });
  }
  res.json({ srn });
});
app.get("/api/public/:slug/payment-qr", async (req, res) => {
  const shop = await Shop.findOne({
    slug: req.params.slug,
    status: "active",
  }).select("payment.qrImage");
  if (!shop?.payment?.qrImage) return res.status(404).end();
  return sendStoredFile(res, qrDir, shop.payment.qrImage, "qr");
});
app.post("/api/public/:slug/quote", async (req, res) => {
  const s = await Shop.findOne({ slug: req.params.slug, status: "active" });
  if (!s) return res.status(404).json({ error: "Shop unavailable." });
  if (!hasSubscriptionAccess(s))
    return res.status(403).json({
      error:
        "This shop's trial or subscription has ended. Please contact the shop owner.",
    });
  const { files = [], options = {} } = req.body;
  if (!files.length || files.length > 8)
    return res.status(400).json({ error: "Add between 1 and 8 files." });
  const selectedPageCounts = files.map((file) => {
    const totalPages = Math.max(1, Number(file.pages) || 1);
    if (file.selectedPages === undefined) return totalPages;
    if (!Array.isArray(file.selectedPages) || !file.selectedPages.length)
      return null;
    const unique = new Set(file.selectedPages);
    if (
      unique.size !== file.selectedPages.length ||
      [...unique].some(
        (page) => !Number.isInteger(page) || page < 1 || page > totalPages,
      )
    )
      return null;
    return unique.size;
  });
  if (selectedPageCounts.some((count) => count === null))
    return res.status(400).json({ error: "Choose valid pages to print." });
  const pages = selectedPageCounts.reduce((sum, count) => sum + count, 0),
    copies = Math.max(1, Math.min(50, Number(options.copies) || 1)),
    printed = pages * copies,
    rate =
      s.pageRates?.find((p) => p.paper === (options.paper || "A4")) ||
      s.pageRates?.[0],
    duplex = options.sides === "duplex" && s.capabilities.duplex,
    mult = rate
      ? options.color === "color"
        ? duplex
          ? rate.colorDouble
          : rate.colorSingle
        : duplex
          ? rate.bwDouble
          : rate.bwSingle
      : options.color === "color"
        ? s.pricing.color
        : s.pricing.bw,
    side = rate ? 1 : duplex ? s.pricing.duplexMultiplier : 1,
    subtotal = printed * mult * side,
    fee = s.pricing.serviceFee || 0,
    taxRate = s.pricing.tax || 0,
    taxAmount = Math.round((subtotal + fee) * taxRate) / 100,
    total = Math.round((subtotal + fee + taxAmount) * 100) / 100,
    cycleStart = s.subscriptionStartedAt || s.createdAt || new Date(0),
    pageLimit = Number(s.subscriptionPageLimit ?? 500),
    usageRows = await Job.aggregate([
      {
        $match: {
          shop: s._id,
          paymentStatus: { $in: ["paid", "cash_due"] },
          createdAt: { $gte: cycleStart },
        },
      },
      { $group: { _id: null, pages: { $sum: "$pages" } } },
    ]),
    pagesUsed = usageRows[0]?.pages || 0;
  const pagesRemaining = pageLimit ? Math.max(0, pageLimit - pagesUsed) : null;
  res.json({
    pages: printed,
    subtotal,
    fee,
    tax: taxRate,
    taxRate,
    taxAmount,
    total,
    pageLimit,
    pagesRemaining,
    quotaExceeded: pageLimit > 0 && printed > pagesRemaining,
  });
});
app.post(
  "/api/public/:slug/upload",
  uploadLimiter,
  publicSubscriptionRequired,
  upload.array("files", 8),
  async (req, res) => {
    const s = await Shop.findOne({ slug: req.params.slug, status: "active" });
    if (!s) return res.status(404).json({ error: "Shop unavailable." });
    if (!hasSubscriptionAccess(s))
      return res.status(403).json({
        error:
          "This shop's trial or subscription has ended. Please contact the shop owner.",
      });
    if (!req.files?.length)
      return res
        .status(400)
        .json({ error: "Choose supported documents to upload." });
    const types = {
        "application/pdf": ["PDF"],
        "application/msword": ["DOC"],
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
          ["DOCX"],
        "image/jpeg": ["JPG", "JPEG"],
        "image/png": ["PNG"],
      },
      allowed = new Set(
        (
          s.allowedFileTypes || ["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"]
        ).map((x) => x.toUpperCase()),
      ),
      filesOk = req.files.filter((f) =>
        (types[f.mimetype] || []).some((type) => allowed.has(type)),
      );
    for (const f of req.files.filter((f) => !filesOk.includes(f)))
      await fs.promises.unlink(f.path).catch(() => {});
    if (!filesOk.length)
      return res
        .status(400)
        .json({ error: "This shop is not accepting those file types." });
    req.session.uploads ||= {};
    for (const [id, entry] of Object.entries(req.session.uploads))
      if (!(await fileInfo(uploadDir, id, "customer")))
        delete req.session.uploads[id];
    if (Object.keys(req.session.uploads).length + filesOk.length > 8) {
      for (const f of req.files)
        await fs.promises.unlink(f.path).catch(() => {});
      return res.status(413).json({
        error: "A customer session can hold up to 8 uploaded files at a time.",
      });
    }
    let files = [];
    try {
      for (const f of filesOk) {
        if (!(await validateUploadedFile(f)))
          throw new Error("Invalid file signature");
        let pages = 1;
        if (f.mimetype === "application/pdf") {
          const data = new Uint8Array(await fs.promises.readFile(f.path));
          const doc = await pdfjs.getDocument({
            data,
            useSystemFonts: false,
            isEvalSupported: false,
            verbosity: 0,
          }).promise;
          pages = doc.numPages;
          await doc.destroy();
        } else if (
          f.mimetype ===
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ) {
          const archive = new AdmZip(f.path),
            metadata = archive.getEntry("docProps/app.xml");
          if (metadata) {
            const xml = metadata.getData().toString("utf8"),
              match = xml.match(/<Pages>\s*(\d+)\s*<\/Pages>/i);
            if (match) pages = Math.max(1, Number(match[1]));
          }
          if (
            !metadata ||
            !/<Pages>\s*\d+\s*<\/Pages>/i.test(
              metadata.getData().toString("utf8"),
            )
          )
            throw new Error("Word page count unavailable");
        } else if (
          f.mimetype === "application/msword" ||
          /\.doc$/i.test(f.originalname)
        ) {
          throw new Error("Legacy Word page count unavailable");
        }
        files.push({
          originalName: f.originalname,
          storedName: f.filename,
          size: f.size,
          pages,
          mime: f.mimetype,
        });
      }
    } catch (error) {
      for (const f of req.files)
        await fs.promises.unlink(f.path).catch(() => {});
      return res.status(400).json({
        error:
          "This document could not be counted safely. Save Word files as PDF and upload again; PDFs are counted exactly.",
      });
    }
    try {
      for (const f of filesOk) await persistFile(f, "customer");
    } catch (error) {
      for (const f of filesOk) {
        await removeFile(uploadDir, f.filename, "customer");
        await fs.promises.unlink(f.path).catch(() => {});
      }
      throw error;
    }
    for (const f of files)
      req.session.uploads[f.storedName] = {
        shop: String(s._id),
        name: f.originalName,
        pages: f.pages,
      };
    res.json({
      files: files.map(({ storedName, ...safe }) => safe),
      uploadIds: files.map((f) => f.storedName),
    });
  },
);
app.post("/api/public/:slug/checkout", async (req, res) => {
  const s = await Shop.findOne({ slug: req.params.slug, status: "active" });
  if (!s) return res.status(404).json({ error: "Shop unavailable." });
  if (!hasSubscriptionAccess(s))
    return res.status(403).json({
      error:
        "This shop's trial or subscription has ended. Please contact the shop owner.",
    });
  const {
      uploadIds = [],
      pageSelections = {},
      customer = "",
      email = "",
      options = {},
      idempotencyKey,
    } = req.body,
    paymentMethod = String(req.body.paymentMethod || "online");
  if (!["online", "cash"].includes(paymentMethod))
    return res.status(400).json({ error: "Choose online payment or cash." });
  if (paymentMethod === "online" && !s.payment?.upiId && !s.payment?.qrImage)
    return res.status(503).json({
      error:
        "This shop has not set up online payment yet. Choose cash or contact the shop.",
      code: "ONLINE_PAYMENT_NOT_CONFIGURED",
    });
  let customerSrn = String(req.body.customerSrn || "");
  if (!/^\d{4}$/.test(customerSrn))
    return res.status(400).json({ error: "A 4-digit SRN is required." });
  if (await Job.exists({ shop: s._id, customerSrn })) {
    let found = false;
    for (let tries = 0; tries < 10000; tries++) {
      customerSrn = String(crypto.randomInt(0, 10000)).padStart(4, "0");
      if (!(await Job.exists({ shop: s._id, customerSrn }))) {
        found = true;
        break;
      }
    }
    if (!found)
      return res
        .status(409)
        .json({ error: "This shop has used all 4-digit SRN numbers." });
  }
  if (!/^[\w-]{16,100}$/.test(String(idempotencyKey || "")))
    return res
      .status(400)
      .json({ error: "Checkout idempotency key is required." });
  const previous = await Job.findOne({ idempotencyKey });
  if (previous) {
    if (String(previous.shop) !== String(s._id))
      return res
        .status(409)
        .json({ error: "Checkout key belongs to another shop." });
    return res.json({
      ref: previous.ref,
      accessToken: previous.accessToken,
      status: previous.status,
      paymentStatus: previous.paymentStatus,
      paymentMethod: previous.paymentMethod,
      queueNumber: previous.queueNumber,
      customerSrn: previous.customerSrn,
      pages: previous.pages,
      amount: previous.amount,
      shop: s.name,
      createdAt: previous.createdAt,
      testMode: false,
      paymentProvider: previous.paymentProvider,
    });
  }
  if (!Array.isArray(uploadIds) || !uploadIds.length || uploadIds.length > 8)
    return res.status(400).json({ error: "Upload between 1 and 8 files." });
  let files;
  try {
    files = await Promise.all(uploadIds.map(async (id) => {
      const entry = req.session.uploads?.[id];
      if (!/^[a-f0-9]+$/i.test(id) || !entry || entry.shop !== String(s._id))
        throw new Error(
          "An upload is invalid or expired. Upload the file again.",
        );
      const info = await fileInfo(uploadDir, id, "customer");
      if (!info)
        throw new Error("An uploaded file expired. Upload it again.");
      const totalPages = Number(entry.pages) || 1;
      const selectedPages = pageSelections?.[id];
      if (
        selectedPages !== undefined &&
        (!Array.isArray(selectedPages) ||
          !selectedPages.length ||
          new Set(selectedPages).size !== selectedPages.length ||
          selectedPages.some(
            (page) => !Number.isInteger(page) || page < 1 || page > totalPages,
          ))
      )
        throw new Error("Choose valid pages to print.");
      return {
        originalName: entry.name,
        storedName: id,
        size: info.size,
        pages: selectedPages === undefined ? totalPages : selectedPages.length,
        selectedPages: selectedPages === undefined ? undefined : selectedPages,
        mime: "application/octet-stream",
      };
    }));
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  const copies = Math.max(1, Math.min(50, Number(options.copies) || 1)),
    pages =
      files.reduce((sum, file) => sum + (Number(file.pages) || 1), 0) * copies,
    rate =
      s.pageRates?.find((p) => p.paper === (options.paper || "A4")) ||
      s.pageRates?.[0],
    duplex = options.sides === "duplex" && s.capabilities.duplex,
    per = rate
      ? options.color === "color"
        ? duplex
          ? rate.colorDouble
          : rate.colorSingle
        : duplex
          ? rate.bwDouble
          : rate.bwSingle
      : options.color === "color"
        ? s.pricing.color
        : s.pricing.bw,
    subtotal =
      pages * per * (rate ? 1 : duplex ? s.pricing.duplexMultiplier : 1),
    amount =
      Math.round(
        (subtotal + (s.pricing.serviceFee || 0)) *
          (1 + (s.pricing.tax || 0) / 100) *
          100,
      ) / 100,
    ref = "PT-" + crypto.randomBytes(4).toString("hex").toUpperCase(),
    accessToken = crypto.randomBytes(24).toString("hex");
  const pageLimit = Number(s.subscriptionPageLimit ?? 500),
    cycleStart = s.subscriptionStartedAt || s.createdAt || new Date(0),
    usageRows = await Job.aggregate([
      {
        $match: {
          shop: s._id,
          paymentStatus: { $in: ["paid", "cash_due"] },
          createdAt: { $gte: cycleStart },
        },
      },
      { $group: { _id: null, pages: { $sum: "$pages" } } },
    ]),
    pagesUsed = usageRows[0]?.pages || 0;
  if (pageLimit > 0 && pagesUsed + pages > pageLimit)
    return res.status(409).json({
      error:
        "This shop has " +
        Math.max(0, pageLimit - pagesUsed) +
        " subscription pages remaining this month.",
    });
  const cashRequest = paymentMethod === "cash",
    onlinePaymentPending = paymentMethod === "online",
    paymentProvider = cashRequest
      ? "cash"
      : s.payment?.upiId
        ? "upi_intent"
        : "upi_qr",
    paymentStatus = cashRequest ? "cash_pending" : "pending",
    status = cashRequest
      ? "cash_approval"
      : onlinePaymentPending
        ? "awaiting_payment"
        : "queued",
    queueRecord = null,
    queueNumber = undefined,
    job = await Job.create({
      shop: s._id,
      ref,
      idempotencyKey,
      accessToken,
      customerSrn,
      customer: String(customer).slice(0, 80),
      email: String(email).slice(0, 160),
      files,
      options,
      pages,
      amount,
      paymentMethod,
      queueNumber,
      paymentStatus,
      paymentProvider,
      status,
      events: cashRequest
        ? [
            {
              status: "cash_approval",
              actor: "customer",
              at: new Date(),
              note: "Customer requested cash payment; awaiting shop approval",
            },
          ]
        : onlinePaymentPending
          ? [
              {
                status: "awaiting_payment",
                actor: "customer",
                at: new Date(),
                note:
                  paymentProvider === "upi_intent"
                    ? "Customer opened a direct UPI payment request; awaiting shop verification"
                    : "Customer submitted order after scanning shop QR",
              },
            ]
          : [],
    });
  files.forEach((f) => delete req.session.uploads[f.storedName]);
  res.json({
    ref,
    accessToken,
    status: job.status,
    paymentStatus: job.paymentStatus,
    paymentMethod: job.paymentMethod,
    queueNumber: job.queueNumber,
    customerSrn: job.customerSrn,
    pages,
    amount,
    shop: s.name,
    createdAt: job.createdAt,
    testMode: false,
    paymentProvider: job.paymentProvider,
  });
});
app.get("/api/public/status/:ref", async (req, res) => {
  const j = await Job.findOne({
    ref: req.params.ref,
    accessToken: req.query.token,
  }).populate("shop", "name");
  if (!j)
    return res
      .status(404)
      .json({ error: "Job not found or access token is invalid." });
  res.json({
    ref: j.ref,
    status: j.status,
    paymentStatus: j.paymentStatus,
    paymentMethod: j.paymentMethod,
    queueNumber: j.queueNumber,
    pages: j.pages,
    amount: j.amount,
    shop: j.shop.name,
    options: j.options,
    createdAt: j.createdAt,
  });
});
registerOwnerShopRoutes(app, {
  Job,
  PlatformSetting,
  Shop,
  auth,
  crypto,
  hasSubscriptionAccess,
  own,
});
const subscriptionPlanSnapshot = async (planId) => {
  const plan = await Plan.findOne({ _id: planId, enabled: true });
  if (!plan) return null;
  return {
    planId: plan._id,
    plan: plan.name,
    period: plan.period,
    price: Number(plan.price),
    pageLimit: Number(plan.pageLimit || 0),
  };
};
app.get("/api/owner/subscription-payments", auth, own, async (req, res) => {
  const requests = await SubscriptionPayment.find({ shop: req.shopId })
    .sort({ createdAt: -1 })
    .limit(20)
    .select(
      "plan period price pageLimit method status utr reviewNote reviewedAt createdAt",
    );
  const settings = await PlatformSetting.findOne({ key: "platform" }).select(
    "subscriptionPayment",
  );
  const payment = settings?.subscriptionPayment || {};
  res.json({
    requests,
    upiId: payment.upiId || process.env.SUBSCRIPTION_UPI_ID || "",
    upiName: payment.upiName || process.env.SUBSCRIPTION_UPI_NAME || "GrowthAI",
    hasQr: Boolean(payment.qrImage),
  });
});
app.post(
  "/api/owner/subscription-payments/upi",
  auth,
  own,
  async (req, res) => {
    const selected = await subscriptionPlanSnapshot(
        String(req.body.planId || ""),
      ),
      utr = String(req.body.utr || "")
        .trim()
        .slice(0, 80);
    if (!selected)
      return res
        .status(404)
        .json({ error: "Choose an available subscription plan." });
    const paymentSettings = await PlatformSetting.findOne({
      key: "platform",
    }).select("subscriptionPayment.upiId subscriptionPayment.qrImage");
    if (
      !paymentSettings?.subscriptionPayment?.upiId &&
      !paymentSettings?.subscriptionPayment?.qrImage &&
      !process.env.SUBSCRIPTION_UPI_ID
    )
      return res.status(503).json({
        error:
          "Platform UPI QR or UPI ID is not configured yet. Ask the admin to set it in Admin → Plans.",
      });
    if (utr.length < 6)
      return res
        .status(400)
        .json({ error: "Enter the UPI transaction ID / UTR after paying." });
    const pending = await SubscriptionPayment.exists({
      shop: req.shopId,
      status: { $in: ["pending", "processing"] },
    });
    if (pending)
      return res.status(409).json({
        error: "A subscription payment is already waiting for review.",
      });
    const request = await SubscriptionPayment.create({
      shop: req.shopId,
      owner: req.user._id,
      ...selected,
      method: "upi_qr",
      status: "pending",
      utr,
    });
    await audit(
      req,
      "subscription.payment.submitted",
      String(request._id),
      "Owner submitted UPI subscription payment for admin review",
      req.shopId,
    );
    res.status(201).json({ request });
  },
);


app.post(
  "/api/owner/print-agent/token",
  auth,
  own,
  subscriptionRequired,
  async (req, res) => {
    const token = crypto.randomBytes(32).toString("hex"),
      shop = await Shop.findById(req.shopId);
    shop.printAgentTokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");
    shop.printAgentPairedAt = new Date();
    await shop.save();
    await audit(
      req,
      "print_agent.paired",
      shop.slug,
      "Windows print agent pairing token generated",
      shop._id,
    );
    res.json({ token, shop: shop.name });
  },
);
app.post("/api/agent/jobs/claim", agentAuth, async (req, res) => {
  const agentId = String(req.body.agentId || "windows-agent").slice(0, 80);
  const printerNames = Array.isArray(req.body.printers)
    ? req.body.printers
        .map((name) => String(name).slice(0, 120))
        .filter(Boolean)
        .slice(0, 30)
    : [];
  await Shop.updateOne(
    { _id: req.agentShop._id },
    {
      $set: {
        printAgentLastSeen: new Date(),
        printAgentId: agentId,
        printAgentPrinterNames: printerNames,
      },
    },
  );
  const job = await Job.findOneAndUpdate(
    {
      shop: req.agentShop._id,
      status: "queued",
      archivedAt: { $exists: false },
      createdAt: { $gte: req.agentShop.printAgentPairedAt || new Date() },
      $or: [
        { paymentStatus: "cash_due", paymentMethod: "cash" },
        {
          paymentStatus: "paid",
          paymentVerified: true,
          paymentMethod: "online",
          paymentProvider: { $in: ["live", "upi_qr"] },
        },
      ],
    },
    {
      $set: {
        status: "printing",
        agentClaimedAt: new Date(),
        agentId,
      },
      $push: {
        events: {
          status: "printing",
          actor: "print agent",
          at: new Date(),
          note: "Agent claimed job from the shop queue",
        },
      },
    },
    { new: true, sort: { queueNumber: 1, createdAt: 1 } },
  );
  if (!job) return res.json({ job: null });
  const files = job.files.map((file, index) => ({
    name: file.originalName,
    pages: file.pages || 1,
    selectedPages: file.selectedPages,
    url: `/api/agent/jobs/${job._id}/files/${index}`,
  }));
  res.json({
    job: {
      id: job.id,
      ref: job.ref,
      srn: job.customerSrn,
      queueNumber: job.queueNumber,
      paymentMethod: job.paymentMethod,
      pages: job.pages,
      options: job.options,
      files,
    },
  });
});
app.get("/api/agent/jobs/:id/files/:index", agentAuth, async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    shop: req.agentShop._id,
    status: "printing",
  });
  const index = Number(req.params.index),
    file = Number.isInteger(index) ? job?.files?.[index] : null;
  if (!file) return res.status(404).json({ error: "Print file not found." });
  if (!(await fileInfo(uploadDir, file.storedName, "customer")))
    return res.status(410).json({ error: "Customer file has expired." });
  return sendStoredFile(res, uploadDir, file.storedName, "customer", file.originalName);
});
app.post("/api/agent/jobs/:id/complete", agentAuth, async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    shop: req.agentShop._id,
    status: "printing",
  });
  if (!job)
    return res.status(404).json({ error: "Claimed print job not found." });
  job.status = "completed";
  job.completedAt = new Date();
  job.events.push({
    status: "completed",
    actor: "print agent",
    at: new Date(),
    note: "Files sent to the Windows printer queue",
  });
  await job.save();
  res.json({ ok: true });
});
app.post("/api/agent/jobs/:id/failed", agentAuth, async (req, res) => {
  const job = await Job.findOne({
    _id: req.params.id,
    shop: req.agentShop._id,
    status: "printing",
  });
  if (!job)
    return res.status(404).json({ error: "Claimed print job not found." });
  job.status = "failed";
  job.events.push({
    status: "failed",
    actor: "print agent",
    at: new Date(),
    note: String(req.body.error || "Windows print submission failed").slice(
      0,
      300,
    ),
  });
  await job.save();
  res.json({ ok: true });
});
registerOwnerOrdersRoutes(app, { Job, audit, auth, own, subscriptionRequired });
registerOwnerShopRoutes2(app, { Shop, audit, auth, own });
const qrUpload = multer({
  dest: qrDir,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    cb(null, ["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)),
});
registerOwnerPrinterRoutes(app, {
  Shop,
  audit,
  auth,
  own,
  subscriptionRequired,
});
app.post(
  "/api/owner/payment-qr",
  auth,
  own,
  qrUpload.single("qr"),
  async (req, res) => {
    if (!req.file)
      return res
        .status(400)
        .json({ error: "Choose a PNG, JPG, or WEBP QR image up to 2 MB." });
    await persistFile(req.file, "qr");
    const shop = await Shop.findById(req.shopId);
    if (shop.payment?.qrImage)
      await removeFile(qrDir, shop.payment.qrImage, "qr");
    shop.payment = { ...shop.payment, qrImage: req.file.filename };
    await shop.save();
    await audit(
      req,
      "payment.qr.updated",
      shop.slug,
      "Payment QR image updated",
      shop._id,
    );
    res.json({ ok: true });
  },
);
app.get("/api/owner/payment-qr", auth, own, async (req, res) => {
  const shop = await Shop.findById(req.shopId).select("payment.qrImage");
  if (!shop?.payment?.qrImage) return res.status(404).end();
  return sendStoredFile(res, qrDir, shop.payment.qrImage, "qr");
});
registerOwnerOrdersRoutes2(app, {
  Job,
  Shop,
  audit,
  auth,
  mongoose,
  own,
  subscriptionRequired,
});
app.post("/api/owner/account/send-otp", auth, own, async (req, res) => {
  const host = process.env.SMTP_HOST,
    from = process.env.SMTP_FROM;
  if (!host || !from)
    return res.status(503).json({
      error:
        "Email OTP is not configured yet. Add SMTP_HOST and SMTP_FROM in .env.",
    });
  if (
    req.user.passwordOtpSentAt &&
    Date.now() - req.user.passwordOtpSentAt.getTime() < 60000
  )
    return res
      .status(429)
      .json({ error: "Wait one minute before requesting another code." });
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0"),
    secret = process.env.SESSION_SECRET || "development-only-change-me";
  req.user.passwordOtpHash = crypto
    .createHash("sha256")
    .update(req.user.id + ":" + code + ":" + secret)
    .digest("hex");
  req.user.passwordOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  req.user.passwordOtpSentAt = new Date();
  await req.user.save();
  try {
    const port = Number(process.env.SMTP_PORT || 587),
      transport = nodemailer.createTransport({
        host,
        port,
        secure: String(process.env.SMTP_SECURE || "false") === "true",
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
    await transport.sendMail({
      from,
      to: req.user.email,
      subject: "Your Growth Ai password change code",
      text:
        "Your one-time code is " +
        code +
        ". It expires in 10 minutes. If you did not request this, ignore this email.",
    });
    res.json({ ok: true, expiresIn: 600 });
  } catch (error) {
    req.user.passwordOtpHash = undefined;
    req.user.passwordOtpExpiresAt = undefined;
    await req.user.save();
    console.error("Password OTP email failed:", error.message);
    res.status(503).json({
      error: "Could not send the email code. Check SMTP settings in .env.",
    });
  }
});
app.patch("/api/owner/account", auth, own, async (req, res) => {
  const name = String(req.body.name || "")
      .trim()
      .slice(0, 80),
    email = String(req.body.email || "")
      .trim()
      .toLowerCase()
      .slice(0, 160);
  if (!name || !email)
    return res.status(400).json({ error: "Name and email are required." });
  if (req.body.password) {
    const supplied = String(req.body.otp || ""),
      secret = process.env.SESSION_SECRET || "development-only-change-me",
      expected = crypto
        .createHash("sha256")
        .update(req.user.id + ":" + supplied + ":" + secret)
        .digest("hex");
    if (
      !/^\d{6}$/.test(supplied) ||
      !req.user.passwordOtpHash ||
      !req.user.passwordOtpExpiresAt ||
      req.user.passwordOtpExpiresAt < Date.now() ||
      !crypto.timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(req.user.passwordOtpHash),
      )
    )
      return res
        .status(400)
        .json({ error: "Enter a valid, unexpired email code." });
    if (String(req.body.password).length < 8)
      return res
        .status(400)
        .json({ error: "New password must be at least 8 characters." });
    req.user.passwordHash = await bcrypt.hash(String(req.body.password), 12);
    req.user.passwordOtpHash = undefined;
    req.user.passwordOtpExpiresAt = undefined;
  }
  req.user.name = name;
  req.user.email = email;
  await req.user.save();
  await audit(
    req,
    "owner.account.updated",
    req.user.id,
    "Owner account profile updated",
    req.shopId,
  );
  res.json({
    id: req.user.id,
    name,
    email,
    role: req.user.role,
    shop: req.user.shop,
  });
});
app.get("/api/admin/settings", auth, admin, async (req, res) => {
  let settings = await PlatformSetting.findOne({ key: "platform" });
  if (!settings) settings = await PlatformSetting.create({ key: "platform" });
  const safe = settings.toObject();
  delete safe.subscriptionPayment;
  res.json(safe);
});
app.patch("/api/admin/settings", auth, admin, async (req, res) => {
  const signupEnabled = req.body.signupEnabled,
    defaultPageLimit = Number(req.body.defaultPageLimit),
    renewalReminderDays = Number(req.body.renewalReminderDays);
  if (
    typeof signupEnabled !== "boolean" ||
    !Number.isInteger(defaultPageLimit) ||
    defaultPageLimit < 0 ||
    defaultPageLimit > 1000000 ||
    !Number.isInteger(renewalReminderDays) ||
    renewalReminderDays < 1 ||
    renewalReminderDays > 30
  )
    return res.status(400).json({
      error: "Check signup, page limit, and renewal reminder settings.",
    });
  const settings = await PlatformSetting.findOneAndUpdate(
    { key: "platform" },
    { $set: { signupEnabled, defaultPageLimit, renewalReminderDays } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  await audit(
    req,
    "platform.settings.updated",
    "platform",
    "Platform settings updated",
  );
  const safe = settings.toObject();
  delete safe.subscriptionPayment;
  res.json(safe);
});
app.get(
  "/api/admin/subscription-payment-settings",
  auth,
  admin,
  async (_req, res) => {
    let settings = await PlatformSetting.findOne({ key: "platform" });
    if (!settings) settings = await PlatformSetting.create({ key: "platform" });
    const payment = settings.subscriptionPayment || {};
    res.json({
      upiId: payment.upiId || "",
      upiName: payment.upiName || "GrowthAI",
      hasQr: Boolean(payment.qrImage),
    });
  },
);
app.patch(
  "/api/admin/subscription-payment-settings",
  auth,
  admin,
  async (req, res) => {
    const upiId = String(req.body.upiId || "")
        .trim()
        .slice(0, 100),
      upiName = String(req.body.upiName || "GrowthAI")
        .trim()
        .slice(0, 100);
    if (upiId && !/^[^\s@]+@[^\s@]+$/.test(upiId))
      return res.status(400).json({ error: "Enter a valid UPI ID." });
    const settings = await PlatformSetting.findOneAndUpdate(
      { key: "platform" },
      {
        $set: {
          "subscriptionPayment.upiId": upiId,
          "subscriptionPayment.upiName": upiName || "GrowthAI",
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
    await audit(
      req,
      "platform.subscription-payment.updated",
      "platform",
      "Platform subscription payment methods updated",
    );
    res.json({
      upiId: settings.subscriptionPayment.upiId,
      upiName: settings.subscriptionPayment.upiName,
      hasQr: Boolean(settings.subscriptionPayment.qrImage),
    });
  },
);
app.post(
  "/api/admin/subscription-payment-qr",
  auth,
  admin,
  qrUpload.single("qr"),
  async (req, res) => {
    if (!req.file)
      return res
        .status(400)
        .json({ error: "Upload a PNG, JPG, or WebP payment QR image." });
    await persistFile(req.file, "qr");
    let settings = await PlatformSetting.findOne({ key: "platform" });
    if (!settings) settings = await PlatformSetting.create({ key: "platform" });
    const old = settings.subscriptionPayment?.qrImage;
    settings.subscriptionPayment.qrImage = req.file.filename;
    await settings.save();
    if (old && old !== req.file.filename)
      await removeFile(qrDir, old, "qr");
    await audit(
      req,
      "platform.subscription-payment.qr.updated",
      "platform",
      "Platform subscription QR image uploaded",
    );
    res.json({ hasQr: true });
  },
);
app.get("/api/public/subscription-payment-qr", async (_req, res) => {
  const settings = await PlatformSetting.findOne({ key: "platform" }).select(
    "subscriptionPayment.qrImage",
  );
  const filename = settings?.subscriptionPayment?.qrImage;
  if (!filename || path.basename(filename) !== filename)
    return res.status(404).end();
  return sendStoredFile(res, qrDir, filename, "qr");
});
registerAdminReportsRoutes(app, { Job, admin, auth });
app.get("/api/admin/customer-page", auth, admin, async (req, res) => {
  const p = await PlatformSetting.findOne({ key: "platform" });
  res.json({
    eyebrow: p?.customerPageEyebrow || "YOUR LOCAL PRINT COUNTER",
    title: p?.customerPageTitle || "Start a print order",
    intro:
      p?.customerPageIntro ||
      "Upload your document, choose print options, and see your total.",
    uploadHelp:
      p?.customerUploadHelp ||
      "PDF, DOC, DOCX, JPG, JPEG, PNG · Up to 200 MB each",
  });
});
app.patch("/api/admin/customer-page", auth, admin, async (req, res) => {
  const customerPageEyebrow = String(req.body.eyebrow || "")
      .trim()
      .slice(0, 60),
    customerPageTitle = String(req.body.title || "")
      .trim()
      .slice(0, 100),
    customerPageIntro = String(req.body.intro || "")
      .trim()
      .slice(0, 200),
    customerUploadHelp = String(req.body.uploadHelp || "")
      .trim()
      .slice(0, 140);
  if (
    !customerPageEyebrow ||
    !customerPageTitle ||
    !customerPageIntro ||
    !customerUploadHelp
  )
    return res
      .status(400)
      .json({ error: "Fill in all customer page text fields." });
  const p = await PlatformSetting.findOneAndUpdate(
    { key: "platform" },
    {
      $set: {
        customerPageEyebrow,
        customerPageTitle,
        customerPageIntro,
        customerUploadHelp,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  await audit(
    req,
    "platform.customer_page.updated",
    "platform",
    "Customer page content updated",
  );
  res.json({
    eyebrow: p.customerPageEyebrow,
    title: p.customerPageTitle,
    intro: p.customerPageIntro,
    uploadHelp: p.customerUploadHelp,
  });
});
app.get("/api/admin/theme", auth, admin, async (req, res) => {
  const settings = await PlatformSetting.findOne({ key: "platform" });
  res.json({ design: settings?.customerPageDesign || "classic" });
});
app.patch("/api/admin/theme", auth, admin, async (req, res) => {
  const design = String(req.body.design || "classic");
  if (!["classic", "counter", "editorial", "bold"].includes(design))
    return res.status(400).json({ error: "Choose a supported page design." });
  const settings = await PlatformSetting.findOneAndUpdate(
    { key: "platform" },
    { $set: { customerPageDesign: design } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  await audit(
    req,
    "platform.design.updated",
    "platform",
    "Page design set to " + design,
  );
  res.json({ design: settings.customerPageDesign });
});
registerAdminReportsRoutes2(app, {
  Audit,
  Job,
  Plan,
  Shop,
  admin,
  auth,
  createShopSrn,
});
registerAdminShopsRoutes(app, {
  Audit,
  Job,
  Shop,
  User,
  admin,
  auth,
  mongoose,
});
registerAdminReportsRoutes3(app, { Job, Shop, admin, auth });
registerAdminShopsRoutes2(app, {
  Plan,
  PlatformSetting,
  Shop,
  User,
  admin,
  audit,
  auth,
  bcrypt,
  createShopSrn,
  crypto,
});
app.get("/api/admin/subscription-payments", auth, admin, async (_req, res) => {
  const requests = await SubscriptionPayment.find({ status: "pending" })
    .sort({ createdAt: 1 })
    .populate("shop", "name slug shopSrn")
    .populate("owner", "name email");
  res.json({ requests });
});
app.patch(
  "/api/admin/subscription-payments/:id",
  auth,
  admin,
  async (req, res) => {
    const decision = String(req.body.decision || ""),
      note = String(req.body.note || "")
        .trim()
        .slice(0, 300);
    if (!["approve", "reject"].includes(decision))
      return res.status(400).json({ error: "Choose approve or reject." });
    if (decision === "reject") {
      const request = await SubscriptionPayment.findOneAndUpdate(
        { _id: req.params.id, status: "pending" },
        {
          $set: {
            status: "rejected",
            reviewNote: note,
            reviewedBy: req.user.email,
            reviewedAt: new Date(),
          },
        },
        { new: true },
      );
      if (!request)
        return res
          .status(404)
          .json({ error: "Pending subscription payment not found." });
      await audit(
        req,
        "subscription.payment.rejected",
        String(request._id),
        "Admin rejected subscription payment" + (note ? ": " + note : ""),
        request.shop,
      );
      return res.json({ request });
    }
    const request = await SubscriptionPayment.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      {
        $set: {
          status: "processing",
          reviewedBy: req.user.email,
          reviewedAt: new Date(),
        },
      },
      { new: true },
    );
    if (!request)
      return res.status(404).json({
        error: "Pending subscription payment not found or already reviewed.",
      });
    try {
      const shop = await Shop.findById(request.shop);
      if (!shop) throw new Error("Shop for this payment no longer exists.");
      const now = new Date(),
        oldRenewal = shop.renewal ? new Date(shop.renewal) : null,
        startsAt = oldRenewal && oldRenewal > now ? oldRenewal : now;
      const days =
        { monthly: 30, quarterly: 90, half_yearly: 180, yearly: 365 }[
          request.period
        ] || 30;
      shop.plan = request.plan;
      shop.subscriptionPeriod = request.period;
      shop.subscriptionPrice = request.price;
      shop.subscriptionPageLimit = request.pageLimit;
      shop.subscriptionStatus = "active";
      shop.subscriptionStartedAt = startsAt;
      shop.renewal = new Date(startsAt.getTime() + days * 86400000);
      shop.subscriptionHistory.push({
        plan: shop.plan,
        status: "active",
        price: shop.subscriptionPrice,
        period: shop.subscriptionPeriod,
        pageLimit: shop.subscriptionPageLimit,
        startedAt: startsAt,
        renewal: shop.renewal,
        changedAt: now,
        actor: req.user.email || "admin",
      });
      await shop.save();
      request.status = "approved";
      request.reviewedAt = now;
      request.reviewNote = note;
      await request.save();
      await audit(
        req,
        "subscription.payment.approved",
        String(request._id),
        "Admin approved subscription payment; renewal date extended",
        shop._id,
      );
      return res.json({
        request,
        shop: {
          _id: shop._id,
          renewal: shop.renewal,
          subscriptionStatus: shop.subscriptionStatus,
        },
      });
    } catch (error) {
      await SubscriptionPayment.updateOne(
        { _id: request._id, status: "processing" },
        {
          $set: { status: "pending" },
          $unset: { reviewedBy: 1, reviewedAt: 1 },
        },
      );
      throw error;
    }
  },
);
registerAdminShopsRoutes3(app, {
  Plan, Shop, Job, User, admin, audit, auth, mongoose,
  removeShopFile: (name, kind) => removeFile(kind === "qr" ? qrDir : uploadDir, name, kind),
});
registerAdminPlansRoutes(app, { Plan, Shop, admin, audit, auth });

registerAdminOrdersRoutes(app, { Job, admin, audit, auth });
registerAdminReportsRoutes4(app, { Audit, admin, auth, mongoose });
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError)
    return res.status(400).json({
      error:
        err.code === "LIMIT_FILE_SIZE"
          ? "File exceeds the configured per-file limit."
          : "Upload limit reached.",
    });
  if (err.message === "Origin is not allowed.")
    return res.status(403).json({ error: "Request origin is not allowed." });
  console.error("Request failed:", err.message);
  res.status(500).json({ error: "Request could not be completed." });
});
const retentionMs = 60 * 60 * 1000;
async function cleanupExpiredFiles() {
  if (hosted) return cleanHostedFiles(Job);
  const cutoff = Date.now() - retentionMs;
  let removed = 0;
  const entries = await fs.promises.readdir(uploadDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const target = path.join(uploadDir, entry.name);
    let stat;
    try {
      stat = await fs.promises.stat(target);
    } catch {
      continue;
    }
    if (stat.mtimeMs > cutoff) continue;
    try {
      await fs.promises.unlink(target);
    } catch {
      continue;
    }
    await Job.updateMany(
      { "files.storedName": entry.name },
      {
        $set: {
          "files.$[file].storedName": "",
          "files.$[file].deletedAt": new Date(),
        },
      },
      { arrayFilters: [{ "file.storedName": entry.name }] },
    );
    removed++;
  }
  if (removed)
    console.log(
      "One-hour file cleanup removed " + removed + " customer file(s).",
    );
}
async function seed() {
  if (await User.countDocuments()) return;
  if (hosted && production) return;
  if (production)
    throw new Error(
      "Production database has no admin. Provision an admin account securely before starting the API.",
    );
  const shop = await Shop.findOneAndUpdate(
    { slug: "cedar-ink" },
    {
      $setOnInsert: {
        name: "Cedar & Ink Print House",
        slug: "cedar-ink",
        address: "18 Market Road, Jaipur",
        phone: "+91 98765 43210",
        hours: "Mon–Sat, 9:00 AM–7:00 PM",
        description: "Thoughtful printing, right around the corner.",
        pricing: {
          bw: 2,
          color: 10,
          duplexMultiplier: 1.6,
          serviceFee: 5,
          tax: 0,
        },
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const hash = await bcrypt.hash("print1234", 12);
  await User.create([
    {
      name: "Maya Sharma",
      email: "owner@demo.com",
      passwordHash: hash,
      role: "owner",
      shop: shop._id,
    },
    {
      name: "Platform Admin",
      email: "admin@demo.com",
      passwordHash: hash,
      role: "admin",
    },
  ]);
  await Plan.create([
    {
      name: "Starter",
      price: 499,
      period: "monthly",
      pageLimit: 1000,
      jobLimit: 300,
      staffLimit: 2,
      storageGb: 5,
    },
    {
      name: "Growth",
      price: 1299,
      period: "monthly",
      pageLimit: 5000,
      jobLimit: 1500,
      staffLimit: 8,
      storageGb: 25,
    },
    {
      name: "Enterprise",
      price: 3499,
      period: "monthly",
      pageLimit: 0,
      jobLimit: 0,
      staffLimit: 0,
      storageGb: 100,
    },
  ]);
}
try {
  await databasePromise;
  await initializeHostedFiles();
  await seed();
  await cleanupExpiredFiles();
  if (!hosted) {
    const timer = setInterval(
      () =>
        cleanupExpiredFiles().catch((e) =>
          console.error("File cleanup failed:", e.message),
        ),
      60 * 1000,
    );
    timer.unref();
    app.listen(port, () => console.log("Growth Ai API listening on " + port));
  }
} catch (e) {
  console.error("MongoDB startup failed:", e.message);
  if (hosted) throw e;
  process.exit(1);
}

export default app;
