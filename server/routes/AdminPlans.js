export function registerAdminPlansRoutes(
  app,
  { Plan, Shop, admin, audit, auth },
) {
  app.patch("/api/admin/plans/:id", auth, admin, async (req, res) => {
    const name = String(req.body.name || "")
        .trim()
        .slice(0, 50),
      price = Number(req.body.price),
      period = String(req.body.period || "monthly"),
      pageLimit = Number(req.body.pageLimit),
      months = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[period];
    if (
      !name ||
      !Number.isFinite(price) ||
      price < 0 ||
      !months ||
      !Number.isInteger(pageLimit) ||
      pageLimit < 0
    )
      return res
        .status(400)
        .json({ error: "Enter a plan name, price, duration, and page limit." });
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ error: "Plan not found." });
    const oldName = plan.name;
    plan.name = name;
    plan.price = price;
    plan.period = period;
    plan.pageLimit = pageLimit;
    plan.staffLimit = 0;
    await plan.save();
    const affectedShops = await Shop.find({ plan: oldName });
    const now = new Date();
    for (const shop of affectedShops) {
      const periodChanged = shop.subscriptionPeriod !== period;
      shop.plan = name;
      shop.subscriptionPrice = price;
      shop.subscriptionPeriod = period;
      shop.subscriptionPageLimit = pageLimit;
      if (periodChanged) {
        const months = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[
          period
        ];
        shop.subscriptionStartedAt = now;
        shop.renewal = new Date(now.getTime() + months * 30 * 86400000);
      }
      shop.subscriptionHistory.push({
        plan: shop.plan,
        status: shop.subscriptionStatus,
        price,
        period,
        pageLimit,
        startedAt: shop.subscriptionStartedAt,
        renewal: shop.renewal,
        changedAt: now,
        actor: req.user?.email || "admin",
      });
      await shop.save();
    }
    await audit(req, "plan.updated", plan.id, "Updated plan " + name);
    res.json(plan);
  });
  app.post("/api/admin/plans", auth, admin, async (req, res) => {
    const name = String(req.body.name || "")
        .trim()
        .slice(0, 50),
      price = Number(req.body.price),
      period = String(req.body.period || "monthly"),
      pageLimit = Number(req.body.pageLimit),
      staffLimit = Number(req.body.staffLimit || 0),
      months = { monthly: 1, quarterly: 3, half_yearly: 6, yearly: 12 }[period];
    if (
      !name ||
      !Number.isFinite(price) ||
      price < 0 ||
      !months ||
      !Number.isInteger(pageLimit) ||
      pageLimit < 0 ||
      !Number.isInteger(staffLimit) ||
      staffLimit < 0
    )
      return res.status(400).json({
        error:
          "Enter a plan name, price, valid duration, page limit, and staff limit.",
      });
    const p = await Plan.create({
      name,
      price,
      period,
      pageLimit,
      jobLimit: 0,
      staffLimit,
      storageGb: 10,
    });
    await audit(
      req,
      "plan.created",
      p.id,
      `Created ${months}-month plan ${p.name}`,
    );
    res.status(201).json(p);
  });
  app.patch("/api/admin/plans/:id/archive", auth, admin, async (req, res) => {
    if (typeof req.body.archived !== "boolean")
      return res
        .status(400)
        .json({ error: "Choose whether to archive this plan." });
    const plan = await Plan.findByIdAndUpdate(
      req.params.id,
      { $set: { enabled: !req.body.archived } },
      { new: true },
    );
    if (!plan) return res.status(404).json({ error: "Plan not found." });
    await audit(
      req,
      req.body.archived ? "plan.archived" : "plan.restored",
      plan.id,
      req.body.archived
        ? "Archived plan " + plan.name
        : "Restored plan " + plan.name,
    );
    res.json(plan);
  });
}
