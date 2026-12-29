export function registerOwnerOrdersRoutes(
  app,
  { Job, audit, auth, own, subscriptionRequired },
) {
  app.patch(
    "/api/owner/jobs/:id",
    auth,
    own,
    subscriptionRequired,
    async (req, res) => {
      const j = await Job.findOne({ _id: req.params.id, shop: req.shopId });
      if (!j) return res.status(404).json({ error: "Job not found." });
      if (
        !["queued", "printing", "completed", "failed"].includes(req.body.status)
      )
        return res.status(400).json({ error: "Invalid job status." });
      if (j.status === "cash_approval" || j.status === "awaiting_payment")
        return res.status(409).json({
          error:
            "Approve or confirm payment before moving this job into the print queue.",
        });
      if (
        req.body.status === "printing" &&
        (await Job.exists({
          shop: req.shopId,
          status: "printing",
          _id: { $ne: j._id },
        }))
      )
        return res.status(409).json({
          error:
            "Another job is printing. Finish it before starting the next queued job.",
        });
      if (
        req.body.status === "printing" &&
        j.queueNumber &&
        (await Job.exists({
          shop: req.shopId,
          status: "queued",
          queueNumber: { $lt: j.queueNumber },
        }))
      )
        return res.status(409).json({
          error: "Finish the earlier queue number before starting this job.",
        });
      j.status = req.body.status;
      if (j.status === "completed" && !j.completedAt)
        j.completedAt = new Date();
      j.events.push({
        status: j.status,
        actor: req.user.email,
        at: new Date(),
        note: String(req.body.note || ""),
      });
      await j.save();
      await audit(
        req,
        "job.status.updated",
        j.ref,
        `Job status changed to ${j.status}`,
        req.shopId,
      );
      res.json(j);
    },
  );
}

export function registerOwnerOrdersRoutes2(
  app,
  { Job, Shop, audit, auth, mongoose, own, subscriptionRequired },
) {
  app.patch(
    "/api/owner/jobs/:id/cash-approval",
    auth,
    own,
    subscriptionRequired,
    async (req, res) => {
      const job = await Job.findOne({ _id: req.params.id, shop: req.shopId });
      if (!job) return res.status(404).json({ error: "Job not found." });
      if (job.paymentMethod !== "cash" || job.paymentStatus !== "cash_pending")
        return res.status(409).json({
          error: "This cash request is no longer waiting for approval.",
        });
      const shop = await Shop.findById(req.shopId).select(
          "subscriptionPageLimit subscriptionStartedAt",
        ),
        pageLimit = Number(shop.subscriptionPageLimit ?? 500),
        cycleStart = shop.subscriptionStartedAt || new Date(0),
        usageRows = await Job.aggregate([
          {
            $match: {
              shop: new mongoose.Types.ObjectId(req.shopId),
              paymentStatus: { $in: ["paid", "cash_due"] },
              createdAt: { $gte: cycleStart },
            },
          },
          { $group: { _id: null, pages: { $sum: "$pages" } } },
        ]),
        pagesUsed = usageRows[0]?.pages || 0;
      if (pageLimit > 0 && pagesUsed + job.pages > pageLimit)
        return res.status(409).json({
          error:
            "Approving this order would exceed the shop’s monthly page limit.",
        });
      const queueRecord = await Shop.findByIdAndUpdate(
        req.shopId,
        { $inc: { nextQueueNumber: 1 } },
        { new: true },
      ).select("nextQueueNumber");
      job.status = "queued";
      job.paymentStatus = "cash_due";
      job.paymentVerified = true;
      job.queueNumber = queueRecord.nextQueueNumber;
      job.events.push({
        status: "queued",
        actor: req.user.email,
        at: new Date(),
        note: "Owner accepted cash request; payment due at pickup",
      });
      await job.save();
      await audit(
        req,
        "cash.request.approved",
        job.ref,
        "Cash request approved and added to print queue",
        req.shopId,
      );
      res.json(job);
    },
  );
  app.patch(
    "/api/owner/jobs/:id/cash-reject",
    auth,
    own,
    subscriptionRequired,
    async (req, res) => {
      const job = await Job.findOne({
        _id: req.params.id,
        shop: req.shopId,
        paymentMethod: "cash",
        paymentStatus: "cash_pending",
      });
      if (!job)
        return res.status(404).json({ error: "Cash request not found." });
      job.paymentStatus = "rejected";
      job.status = "rejected";
      job.events.push({
        status: "rejected",
        actor: req.user.email,
        at: new Date(),
        note: "Owner declined cash request",
      });
      await job.save();
      await audit(
        req,
        "cash.request.rejected",
        job.ref,
        "Cash request declined",
        req.shopId,
      );
      res.json(job);
    },
  );
  app.patch(
    "/api/owner/jobs/:id/payment",
    auth,
    own,
    subscriptionRequired,
    async (req, res) => {
      const job = await Job.findOne({ _id: req.params.id, shop: req.shopId });
      if (!job) return res.status(404).json({ error: "Job not found." });
      if (job.paymentStatus === "paid") return res.json(job);
      if (
        job.paymentStatus !== "pending" ||
        !["upi_qr", "upi_intent"].includes(job.paymentProvider)
      )
        return res.status(409).json({
          error: "This order has no verifiable online payment to confirm.",
        });
      const shop = await Shop.findById(req.shopId).select(
          "subscriptionPageLimit subscriptionStartedAt",
        ),
        pageLimit = Number(shop.subscriptionPageLimit ?? 500),
        cycleStart = shop.subscriptionStartedAt || new Date(0),
        usageRows = await Job.aggregate([
          {
            $match: {
              shop: new mongoose.Types.ObjectId(req.shopId),
              paymentStatus: { $in: ["paid", "cash_due"] },
              createdAt: { $gte: cycleStart },
              _id: { $ne: job._id },
            },
          },
          { $group: { _id: null, pages: { $sum: "$pages" } } },
        ]),
        pagesUsed = usageRows[0]?.pages || 0;
      if (pageLimit > 0 && pagesUsed + job.pages > pageLimit)
        return res.status(409).json({
          error:
            "Confirming this payment would exceed the shop’s monthly page limit.",
        });
      job.paymentStatus = "paid";
      job.paymentVerified = true;
      job.status = "queued";
      if (!job.queueNumber) {
        const queueRecord = await Shop.findByIdAndUpdate(
          req.shopId,
          { $inc: { nextQueueNumber: 1 } },
          { new: true },
        ).select("nextQueueNumber");
        job.queueNumber = queueRecord.nextQueueNumber;
      }
      job.events.push({
        status: "paid",
        actor: req.user.email,
        at: new Date(),
        note:
          job.paymentProvider === "upi_intent"
            ? "Owner verified direct UPI payment"
            : "Owner confirmed QR payment",
      });
      job.events.push({
        status: "queued",
        actor: req.user.email,
        at: new Date(),
      });
      await job.save();
      await audit(
        req,
        "payment.verified",
        job.ref,
        "Owner confirmed QR payment; job queued",
        req.shopId,
      );
      res.json(job);
    },
  );
}
