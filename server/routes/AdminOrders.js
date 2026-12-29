export function registerAdminOrdersRoutes(app, { Job, admin, audit, auth }) {
  app.get("/api/admin/customer-records", auth, admin, async (req, res) => {
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
    const limit = Math.min(
      50,
      Math.max(1, Math.floor(Number(req.query.limit) || 10)),
    );
    const archived = req.query.archived === "true";
    const filter = archived
      ? { archivedAt: { $exists: true } }
      : { archivedAt: { $exists: false } };
    if (req.query.search) {
      const search = String(req.query.search)
        .trim()
        .slice(0, 80)
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { customerSrn: { $regex: search, $options: "i" } },
        { ref: { $regex: search, $options: "i" } },
      ];
    }
    const [records, total] = await Promise.all([
      Job.find(filter)
        .select(
          "customerSrn ref shop pages amount status paymentStatus paymentMethod createdAt archivedAt",
        )
        .populate("shop", "name slug")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Job.countDocuments(filter),
    ]);
    res.json({ records, total, page, limit, pages: Math.ceil(total / limit) });
  });
  app.patch(
    "/api/admin/customer-records/:id/archive",
    auth,
    admin,
    async (req, res) => {
      if (typeof req.body.archived !== "boolean")
        return res
          .status(400)
          .json({ error: "Choose whether to archive this customer order." });
      const record = await Job.findById(req.params.id);
      if (!record)
        return res.status(404).json({ error: "Customer order not found." });
      if (
        req.body.archived &&
        ["awaiting_payment", "cash_approval", "queued", "printing"].includes(
          record.status,
        )
      )
        return res
          .status(409)
          .json({ error: "Finish or decline this order before archiving it." });
      if (req.body.archived) record.archivedAt = new Date();
      else record.archivedAt = undefined;
      await record.save();
      await audit(
        req,
        req.body.archived
          ? "customer_order.archived"
          : "customer_order.restored",
        record.customerSrn || record.ref,
        req.body.archived
          ? "Customer order archived"
          : "Customer order restored",
        record.shop,
      );
      res.json({ id: record.id, archived: Boolean(record.archivedAt) });
    },
  );
}
