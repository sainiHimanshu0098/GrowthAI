export function registerAdminReportsRoutes(app, { Job, admin, auth }) {
  app.get("/api/admin/jobs", auth, admin, async (req, res) => {
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1)),
      limit = Math.min(
        10,
        Math.max(1, Math.floor(Number(req.query.limit) || 10)),
      ),
      today = new Date();
    today.setHours(0, 0, 0, 0);
    const filter = { createdAt: { $gte: today } },
      [jobs, total] = await Promise.all([
        Job.find(filter)
          .populate("shop", "name")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        Job.countDocuments(filter),
      ]);
    res.json({ jobs, total, page, limit, pages: Math.ceil(total / limit) });
  });
}

export function registerAdminReportsRoutes2(
  app,
  { Audit, Job, Plan, Shop, admin, auth, createShopSrn },
) {
  app.get("/api/admin/overview", auth, admin, async (req, res) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [shops, jobs, plans, audits, daily, attentionJobs] =
        await Promise.all([
          Shop.find().select("-printAgentTokenHash").sort({ createdAt: -1 }),
          Job.find({ createdAt: { $gte: today } })
            .populate("shop", "name")
            .sort({ createdAt: -1 })
            .limit(500),
          Plan.find().sort({ price: 1 }),
          Audit.find().sort({ createdAt: -1 }).limit(100),
          Job.aggregate([
            { $match: { createdAt: { $gte: today } } },
            {
              $group: {
                _id: "$shop",
                orders: { $sum: 1 },
                printedPages: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "completed"] }, "$pages", 0],
                  },
                },
                completedJobs: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                paidRevenue: {
                  $sum: {
                    $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0],
                  },
                },
              },
            },
          ]),
          Job.find({
            $or: [
              {
                status: {
                  $in: [
                    "awaiting_payment",
                    "cash_approval",
                    "queued",
                    "printing",
                  ],
                },
              },
              { status: "failed", createdAt: { $gte: today } },
            ],
          })
            .populate("shop", "name")
            .sort({ createdAt: -1 })
            .limit(100),
        ]),
      shopToday = Object.fromEntries(
        daily.map((row) => [
          String(row._id),
          {
            orders: row.orders,
            printedPages: row.printedPages,
            completedJobs: row.completedJobs,
            paidRevenue: row.paidRevenue,
          },
        ]),
      );
    for (const shop of shops)
      if (!shop.shopSrn) {
        shop.shopSrn = await createShopSrn();
        await shop.save();
      }
    res.json({
      shops,
      jobs,
      plans,
      audits,
      attentionJobs,
      shopToday,
      jobsToday: daily.reduce((sum, row) => sum + row.orders, 0),
      active: shops.filter((s) => s.status === "active").length,
      suspended: shops.filter((s) => s.status === "suspended").length,
      revenue: daily.reduce((sum, row) => sum + row.paidRevenue, 0),
    });
  });
}

export function registerAdminReportsRoutes3(app, { Job, Shop, admin, auth }) {
  app.get("/api/admin/reports", auth, admin, async (req, res) => {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const fromText = String(req.query.from || "");
    const toText = String(req.query.to || "");
    if (!datePattern.test(fromText) || !datePattern.test(toText))
      return res
        .status(400)
        .json({ error: "Choose a valid report date range." });
    const from = new Date(fromText + "T00:00:00.000Z");
    const to = new Date(toText + "T00:00:00.000Z");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to)
      return res
        .status(400)
        .json({ error: "The report start date must be before its end date." });
    const until = new Date(to.getTime() + 86400000);
    const rows = await Job.aggregate([
      { $match: { createdAt: { $gte: from, $lt: until } } },
      {
        $group: {
          _id: "$shop",
          orders: { $sum: 1 },
          pagesPrinted: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, "$pages", 0] },
          },
          paidRevenue: {
            $sum: {
              $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0],
            },
          },
          failedJobs: {
            $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] },
          },
        },
      },
    ]);
    const shops = await Shop.find({
      _id: { $in: rows.map((row) => row._id) },
    }).select("name slug");
    const shopById = new Map(shops.map((shop) => [String(shop._id), shop]));
    const shopRows = rows.map((row) => ({
      shopId: String(row._id),
      shopName: shopById.get(String(row._id))?.name || "Shop unavailable",
      slug: shopById.get(String(row._id))?.slug || "",
      orders: row.orders,
      pagesPrinted: row.pagesPrinted,
      paidRevenue: row.paidRevenue,
      failedJobs: row.failedJobs,
    }));
    res.json({
      from: fromText,
      to: toText,
      totals: shopRows.reduce(
        (total, row) => ({
          orders: total.orders + row.orders,
          pagesPrinted: total.pagesPrinted + row.pagesPrinted,
          paidRevenue: total.paidRevenue + row.paidRevenue,
          failedJobs: total.failedJobs + row.failedJobs,
        }),
        { orders: 0, pagesPrinted: 0, paidRevenue: 0, failedJobs: 0 },
      ),
      shops: shopRows.sort((a, b) => b.orders - a.orders),
    });
  });
}

export function registerAdminReportsRoutes4(
  app,
  { Audit, admin, auth, mongoose },
) {
  app.get("/api/admin/audit", auth, admin, async (req, res) => {
    const filter = {};
    if (req.query.shop) {
      if (!mongoose.isValidObjectId(req.query.shop))
        return res.status(400).json({ error: "Invalid shop filter." });
      filter.shop = req.query.shop;
    }
    if (req.query.action)
      filter.action = String(req.query.action).trim().slice(0, 100);
    const dateFilter = {};
    if (req.query.from) {
      const from = new Date(String(req.query.from) + "T00:00:00.000Z");
      if (Number.isNaN(from.getTime()))
        return res.status(400).json({ error: "Invalid audit start date." });
      dateFilter.$gte = from;
    }
    if (req.query.to) {
      const to = new Date(String(req.query.to) + "T00:00:00.000Z");
      if (Number.isNaN(to.getTime()))
        return res.status(400).json({ error: "Invalid audit end date." });
      dateFilter.$lt = new Date(to.getTime() + 86400000);
    }
    if (Object.keys(dateFilter).length) filter.createdAt = dateFilter;
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1)),
      limit = Math.min(
        50,
        Math.max(1, Math.floor(Number(req.query.limit) || 10)),
      ),
      [events, total] = await Promise.all([
        Audit.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .populate("shop", "name slug"),
        Audit.countDocuments(filter),
      ]);
    res.json({ events, total, page, limit, pages: Math.ceil(total / limit) });
  });
}
