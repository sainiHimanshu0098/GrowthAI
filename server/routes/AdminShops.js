export function registerAdminShopsRoutes(
  app,
  { Audit, Job, Shop, User, admin, auth, mongoose },
) {
  app.get("/api/admin/shops/:id/detail", auth, admin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ error: "Invalid shop id." });
    const shop = await Shop.findById(req.params.id).select(
      "-printAgentTokenHash",
    );
    if (!shop) return res.status(404).json({ error: "Shop not found." });
    const cycleStart =
      shop.subscriptionStartedAt || shop.createdAt || new Date(0);
    const [owner, usageRows, pendingJobs, auditEvents] = await Promise.all([
      User.findOne({ shop: shop._id, role: "owner" }).select("name email"),
      Job.aggregate([
        {
          $match: {
            shop: shop._id,
            createdAt: { $gte: cycleStart },
            paymentStatus: { $in: ["paid", "cash_due"] },
          },
        },
        { $group: { _id: null, pagesUsed: { $sum: "$pages" } } },
      ]),
      Job.countDocuments({
        shop: shop._id,
        archivedAt: { $exists: false },
        status: {
          $in: ["awaiting_payment", "cash_approval", "queued", "printing"],
        },
      }),
      Audit.find({ shop: shop._id }).sort({ createdAt: -1 }).limit(12),
    ]);
    const pagesUsed = usageRows[0]?.pagesUsed || 0;
    const pageLimit = Number(shop.subscriptionPageLimit || 0);
    const history = shop.subscriptionHistory?.length
      ? shop.subscriptionHistory
      : [
          {
            plan: shop.plan,
            status: shop.subscriptionStatus,
            price: shop.subscriptionPrice,
            period: shop.subscriptionPeriod,
            pageLimit: shop.subscriptionPageLimit,
            startedAt: shop.subscriptionStartedAt,
            renewal: shop.renewal,
            changedAt: shop.createdAt,
            actor: "Current subscription record",
          },
        ];
    res.json({
      shop,
      owner,
      subscription: {
        pagesUsed,
        pageLimit,
        pagesRemaining: pageLimit ? Math.max(0, pageLimit - pagesUsed) : null,
        history,
      },
      agent: {
        online: Boolean(
          shop.printAgentLastSeen &&
          Date.now() - new Date(shop.printAgentLastSeen).getTime() <= 45000,
        ),
        lastSeen: shop.printAgentLastSeen,
        id: shop.printAgentId,
        printers: shop.printAgentPrinterNames || [],
        paired: Boolean(shop.printAgentPairedAt),
      },
      pendingJobs,
      auditEvents,
    });
  });
}

export function registerAdminShopsRoutes2(
  app,
  {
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
  },
) {
  app.post("/api/admin/shops", auth, admin, async (req, res) => {
    const shopName = String(req.body.shopName || "")
        .trim()
        .slice(0, 100),
      ownerName = String(req.body.ownerName || "")
        .trim()
        .slice(0, 80),
      email = String(req.body.email || "")
        .trim()
        .toLowerCase()
        .slice(0, 160),
      phone = String(req.body.phone || "")
        .trim()
        .slice(0, 40),
      address = String(req.body.address || "")
        .trim()
        .slice(0, 200),
      planId = String(req.body.planId || "");
    if (!shopName || !ownerName || !/^\S+@\S+\.\S+$/.test(email))
      return res
        .status(400)
        .json({ error: "Enter a shop name, owner name, and valid email." });
    if (await User.exists({ email }))
      return res
        .status(409)
        .json({ error: "An account already uses this email." });
    const plan = planId ? await Plan.findById(planId) : null;
    if (planId && !plan)
      return res.status(404).json({ error: "Selected plan was not found." });
    const settings = await PlatformSetting.findOne({ key: "platform" }),
      shopSrn = await createShopSrn(),
      period = plan?.period || "monthly",
      months =
        { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[period] || 1,
      now = new Date(),
      base =
        shopName
          .toLowerCase()
          .normalize("NFKD")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 40) || "print-shop",
      slug = base + "-" + crypto.randomBytes(3).toString("hex"),
      temporaryPassword = crypto.randomBytes(9).toString("base64url");
    const shop = await Shop.create({
      name: shopName,
      slug,
      shopSrn,
      address,
      phone,
      plan: plan?.name || "Growth",
      subscriptionPeriod: period,
      subscriptionPrice: plan?.price ?? 1299,
      subscriptionPageLimit:
        plan?.pageLimit ?? settings?.defaultPageLimit ?? 500,
      subscriptionStartedAt: now,
      renewal: new Date(now.getTime() + months * 30 * 86400000),
    });
    const owner = await User.create({
      name: ownerName,
      email,
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      role: "owner",
      shop: shop._id,
    });
    await audit(
      req,
      "shop.created",
      shop.slug,
      "Admin created shop and owner account",
      shop._id,
    );
    res.status(201).json({
      shop,
      owner: { name: owner.name, email: owner.email },
      temporaryPassword,
    });
  });
}

export function registerAdminShopsRoutes3(
  app,
  { Plan, Shop, Job, User, admin, audit, auth, mongoose, removeShopFile },
) {
  app.delete("/api/admin/shops/:id", auth, admin, async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ error: "Invalid shop id." });
    const shop = await Shop.findById(req.params.id);
    if (!shop) return res.status(404).json({ error: "Shop not found." });
    if (req.body?.confirmation !== shop.name)
      return res.status(400).json({ error: "Shop name confirmation did not match." });

    const jobs = await Job.find({ shop: shop._id }).select("files.storedName").lean();
    const files = jobs.flatMap((job) =>
      (job.files || []).map((file) => ({ name: file.storedName, kind: "customer" })),
    );
    if (shop.payment?.qrImage) files.push({ name: shop.payment.qrImage, kind: "qr" });

    await Job.deleteMany({ shop: shop._id });
    await User.deleteMany({ shop: shop._id, role: { $in: ["owner", "staff"] } });
    await Shop.deleteOne({ _id: shop._id });
    const cleanup = await Promise.allSettled(
      files.filter((file) => file.name).map((file) => removeShopFile(file.name, file.kind)),
    );
    await audit(req, "shop.deleted", shop.slug, "Shop permanently deleted by admin", shop._id)
      .catch((error) => console.error("Shop deletion audit failed:", error.message));
    res.json({ ok: true, filesPending: cleanup.some((result) => result.status === "rejected") });
  });
  app.patch(
    "/api/admin/shops/:id/subscription",
    auth,
    admin,
    async (req, res) => {
      const subscriptionStatus = String(req.body.subscriptionStatus || "");
      if (!["active", "inactive"].includes(subscriptionStatus))
        return res
          .status(400)
          .json({ error: "Choose active or inactive subscription status." });
      const shop = await Shop.findById(req.params.id);
      if (!shop) return res.status(404).json({ error: "Shop not found." });
      const wasActive = shop.subscriptionStatus === "active",
        wasScheduled =
          shop.renewal && new Date(shop.renewal).getTime() > Date.now();
      shop.subscriptionStatus = subscriptionStatus;
      if (subscriptionStatus === "active" && (!wasActive || !wasScheduled)) {
        const months =
          { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[
            shop.subscriptionPeriod
          ] || 1;
        shop.subscriptionStartedAt = new Date();
        shop.renewal = new Date(Date.now() + months * 30 * 86400000);
      }
      if (req.body.planId) {
        const plan = await Plan.findById(req.body.planId);
        if (!plan) return res.status(404).json({ error: "Plan not found." });
        const months =
          { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[
            plan.period
          ] || 1;
        shop.plan = plan.name;
        shop.subscriptionPeriod = plan.period;
        shop.subscriptionPrice = plan.price;
        shop.subscriptionPageLimit = plan.pageLimit;
        shop.subscriptionStartedAt = new Date();
        shop.renewal = new Date(Date.now() + months * 30 * 86400000);
      }
      shop.subscriptionHistory.push({
        plan: shop.plan,
        status: shop.subscriptionStatus,
        price: shop.subscriptionPrice,
        period: shop.subscriptionPeriod,
        pageLimit: shop.subscriptionPageLimit,
        startedAt: shop.subscriptionStartedAt,
        renewal: shop.renewal,
        changedAt: new Date(),
        actor: req.user?.email || "admin",
      });
      await shop.save();
      await audit(
        req,
        "shop.subscription.updated",
        shop.slug,
        "Subscription " + subscriptionStatus,
        shop._id,
      );
      res.json(shop);
    },
  );
  app.patch("/api/admin/shops/:id/status", auth, admin, async (req, res) => {
    if (
      !["active", "suspended"].includes(req.body.status) ||
      !String(req.body.reason || "").trim()
    )
      return res
        .status(400)
        .json({ error: "Choose a status and provide a reason." });
    const s = await Shop.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true },
    );
    if (!s) return res.status(404).json({ error: "Shop not found." });
    await audit(req, `shop.${s.status}`, s.slug, req.body.reason, s._id);
    res.json(s);
  });
  app.patch("/api/admin/shops/:id/archive", auth, admin, async (req, res) => {
    if (typeof req.body.archived !== "boolean")
      return res
        .status(400)
        .json({ error: "Choose whether to archive this shop." });
    const shop = await Shop.findById(req.params.id);
    if (!shop) return res.status(404).json({ error: "Shop not found." });
    shop.archivedAt = req.body.archived ? new Date() : undefined;
    if (req.body.archived) shop.status = "suspended";
    await shop.save();
    await audit(
      req,
      req.body.archived ? "shop.archived" : "shop.restored",
      shop.slug,
      req.body.archived ? "Shop archived by admin" : "Shop restored by admin",
      shop._id,
    );
    res.json(shop);
  });
}
