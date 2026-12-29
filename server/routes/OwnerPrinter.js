export function registerOwnerPrinterRoutes(
  app,
  { Shop, audit, auth, own, subscriptionRequired },
) {
  app.patch(
    "/api/owner/printers",
    auth,
    own,
    subscriptionRequired,
    async (req, res) => {
      if (!Array.isArray(req.body.printers) || req.body.printers.length > 20)
        return res.status(400).json({ error: "Add up to 20 printers." });
      const printers = req.body.printers.map((p) => ({
        name: String(p.name || "")
          .trim()
          .slice(0, 100),
        model: String(p.model || "")
          .trim()
          .slice(0, 100),
        connectionType: p.connectionType === "wifi" ? "wifi" : "usb",
        status: p.status === "active" ? "active" : "inactive",
      }));
      if (printers.some((p) => !p.name))
        return res.status(400).json({ error: "Every printer needs a name." });
      const shop = await Shop.findById(req.shopId);
      shop.printers = printers;
      shop.printer = printers[0]
        ? { name: printers[0].name, status: printers[0].status }
        : undefined;
      await shop.save();
      await audit(
        req,
        "printers.updated",
        shop.slug,
        printers.length + " printer(s) updated",
        shop._id,
      );
      res.json({ printers: shop.printers });
    },
  );
  app.post(
    "/api/owner/printer",
    auth,
    own,
    subscriptionRequired,
    async (req, res) => {
      const name = String(req.body.name || "")
        .trim()
        .slice(0, 100);
      if (!name)
        return res.status(400).json({ error: "Printer name is required." });
      const shop = await Shop.findById(req.shopId);
      shop.printer = {
        name,
        status: req.body.status === "active" ? "active" : "inactive",
      };
      await shop.save();
      await audit(
        req,
        "printer.updated",
        shop.slug,
        "Printer set to " + shop.printer.status,
        shop._id,
      );
      res.json(shop.printer);
    },
  );
}
