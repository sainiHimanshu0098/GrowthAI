export function registerOwnerShopRoutes(
  app,
  { Job, PlatformSetting, Shop, auth, crypto, hasSubscriptionAccess, own },
) {
  app.get("/api/owner/summary", auth, own, async (req, res) => {
    const sid = req.shopId,
      jobs = await Job.find({ shop: sid, archivedAt: { $exists: false } })
        .sort({ createdAt: -1 })
        .limit(100);
    for (const job of jobs)
      if (!job.customerSrn) {
        job.customerSrn = String(crypto.randomInt(0, 10000)).padStart(4, "0");
        await job.save();
      }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const shop = await Shop.findById(sid).select("-printAgentTokenHash"),
      cycleStart = shop.subscriptionStartedAt || shop.createdAt || new Date(0),
      pageLimit = Number(shop.subscriptionPageLimit ?? 500),
      usageRows = await Job.aggregate([
        {
          $match: {
            shop: shop._id,
            paymentStatus: { $in: ["paid", "cash_due"] },
            createdAt: { $gte: cycleStart },
          },
        },
        { $group: { _id: null, pages: { $sum: "$pages" } } },
      ]),
      pagesUsed = usageRows[0]?.pages || 0,
      todayRows = await Job.aggregate([
        { $match: { shop: shop._id, createdAt: { $gte: today } } },
        {
          $group: {
            _id: null,
            jobs: { $sum: 1 },
            pages: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$pages", 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0],
              },
            },
            waiting: {
              $sum: {
                $cond: [{ $in: ["$status", ["queued", "printing"]] }, 1, 0],
              },
            },
            failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
          },
        },
      ]);
    const todayStats = todayRows[0] || {};
    const platformSettings = await PlatformSetting.findOne({ key: "platform" });
    res.json({
      shop: {
        ...shop.toObject(),
        subscriptionAccess: hasSubscriptionAccess(shop),
      },
      seasonalTheme: platformSettings?.seasonalTheme || "none",
      customerPageDesign: platformSettings?.customerPageDesign || "classic",
      renewalReminderDays: platformSettings?.renewalReminderDays ?? 7,
      subscription: {
        pagesUsed,
        pageLimit,
        pagesRemaining: pageLimit ? Math.max(0, pageLimit - pagesUsed) : null,
      },
      jobs: jobs.map((j) => {
        const x = j.toObject();
        delete x.customer;
        delete x.email;
        return x;
      }),
      jobsToday: todayStats.jobs || 0,
      pagesToday: todayStats.pages || 0,
      revenueToday: todayStats.revenue || 0,
      waiting: todayStats.waiting || 0,
      failed: todayStats.failed || 0,
    });
  });
}

export function registerOwnerShopRoutes2(app, { Shop, audit, auth, own }) {
  app.patch("/api/owner/shop", auth, own, async (req, res) => {
    const s = await Shop.findById(req.shopId);
    for (const key of [
      "name",
      "address",
      "city",
      "phone",
      "contactEmail",
      "hours",
      "services",
      "description",
      "gstNumber",
    ])
      if (typeof req.body[key] === "string") s[key] = req.body[key];
    s.retentionHours = 1;
    if (Array.isArray(req.body.allowedFileTypes)) {
      const allowed = ["PDF", "DOC", "DOCX", "JPG", "JPEG", "PNG"];
      s.allowedFileTypes = [
        ...new Set(
          req.body.allowedFileTypes
            .map((x) => String(x).toUpperCase())
            .filter((x) => allowed.includes(x)),
        ),
      ].slice(0, allowed.length);
    }
    if (req.body.pricing) {
      for (const key of [
        "bw",
        "color",
        "duplexMultiplier",
        "serviceFee",
        "tax",
      ]) {
        const n = Number(req.body.pricing[key]);
        if (Number.isFinite(n) && n >= 0 && n <= 100000) s.pricing[key] = n;
      }
    }
    if (req.body.printer) s.printer = { ...s.printer, ...req.body.printer };
    if (Array.isArray(req.body.pageRates))
      s.pageRates = req.body.pageRates.slice(0, 12).map((r) => ({
        paper: String(r.paper || "A4").slice(0, 20),
        bwSingle: Math.max(0, Number(r.bwSingle) || 0),
        bwDouble: Math.max(0, Number(r.bwDouble) || 0),
        colorSingle: Math.max(0, Number(r.colorSingle) || 0),
        colorDouble: Math.max(0, Number(r.colorDouble) || 0),
      }));
    if (req.body.payment)
      s.payment = {
        ...s.payment,
        upiId: String(req.body.payment.upiId || "").slice(0, 80),
        accountName: String(req.body.payment.accountName || "").slice(0, 80),
      };
    if (req.body.capabilities) {
      if (Array.isArray(req.body.capabilities.paper))
        s.capabilities.paper = req.body.capabilities.paper
          .map((x) => String(x).slice(0, 20))
          .slice(0, 12);
      if (typeof req.body.capabilities.color === "boolean")
        s.capabilities.color = req.body.capabilities.color;
      if (typeof req.body.capabilities.duplex === "boolean")
        s.capabilities.duplex = req.body.capabilities.duplex;
    }
    await s.save();
    await audit(
      req,
      "shop.settings.updated",
      s.slug,
      "Shop profile, pricing, or printer settings updated",
      s._id,
    );
    res.json(s);
  });
}
