require("dotenv").config();
const express = require("express");
const { root, mongoose, Record, mongoUri } = require("./server");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "100kb" }));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

app.get("/api/health", (_req, res) => res.json(root.health()));

// ----- Transacciones -----
app.get("/api/transactions", wrap(async (req, res) =>
  res.json(await root.transactions({ type: req.query.type, month: req.query.month }))));
app.get("/api/transactions/:id", wrap(async (req, res) =>
  res.json(await root.transaction({ id: req.params.id }))));
app.post("/api/transactions", wrap(async (req, res) =>
  res.status(201).json(await root.createTransaction({ input: req.body }))));
app.put("/api/transactions/:id", wrap(async (req, res) =>
  res.json(await root.updateTransaction({ id: req.params.id, input: req.body }))));
app.delete("/api/transactions/:id", wrap(async (req, res) => {
  await root.deleteTransaction({ id: req.params.id });
  res.status(204).end();
}));

// ----- Equipos -----
app.get("/api/equipment", wrap(async (_req, res) => res.json(await root.equipment())));
app.post("/api/equipment", wrap(async (req, res) =>
  res.status(201).json(await root.createEquipment({ input: req.body }))));
app.put("/api/equipment/:id", wrap(async (req, res) =>
  res.json(await root.updateEquipment({ id: req.params.id, input: req.body }))));
app.delete("/api/equipment/:id", wrap(async (req, res) => {
  await root.deleteEquipment({ id: req.params.id });
  res.status(204).end();
}));

// ----- Fondo de inversión y reportes -----
app.get("/api/investment-fund", wrap(async (req, res) =>
  res.json(await root.investmentFund({ month: req.query.month }))));
app.put("/api/investment-fund", wrap(async (req, res) =>
  res.json(await root.setInvestmentFund({ input: req.body }))));
app.get("/api/dashboard", wrap(async (req, res) =>
  res.json(await root.dashboard({ month: req.query.month }))));
app.get("/api/monthly-summary", wrap(async (req, res) =>
  res.json(await root.monthlySummary({ year: req.query.year }))));

app.use((_req, res) => res.status(404).json({ error: "Ruta no encontrada." }));
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    error: error.status ? error.message : "Error interno del servidor.",
  });
});

async function start() {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  await Record.createCollection();
  app.listen(port, (error) => {
    if (error) {
      console.error(`No se pudo abrir el puerto ${port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`REST disponible en http://localhost:${port}/api`);
    console.log(`MongoDB conectado: ${mongoose.connection.name}`);
  });
}

start().catch((error) => {
  console.error("No se pudo iniciar el servidor REST.", error);
  process.exit(1);
});
