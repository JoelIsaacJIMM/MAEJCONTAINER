db = db.getSiblingDB("maej_inout_test");

const now = new Date();

db.maej_test.insertMany([
  // ---------- Transacciones ----------
  {
    _id: "seed-tx-0001-0000-0000-000000000001",
    recordType: "transaction",
    companyId: "default",
    type: "income",
    date: "2026-12-01",
    concept: "Venta de servicio",
    category: "Ventas",
    amount: 25000,
    method: "Transferencia",
    notes: "Dato inicial",
    supplier: "",
    expenseTransactionId: null,
    createdAt: now,
    updatedAt: now
  },
  {
    _id: "seed-tx-0002-0000-0000-000000000002",
    recordType: "transaction",
    companyId: "default",
    type: "expense",
    date: "2026-12-01",
    concept: "Pago de nómina",
    category: "Nómina",
    amount: 12000,
    method: "Efectivo",
    notes: "",
    supplier: "",
    expenseTransactionId: null,
    createdAt: now,
    updatedAt: now
  },
  {
    _id: "seed-tx-0003-0000-0000-000000000003",
    recordType: "transaction",
    companyId: "default",
    type: "expense",
    date: "2026-12-02",
    concept: "Compra de laptop",
    category: "Equipo",
    amount: 18000,
    method: "Tarjeta",
    notes: "Gasto vinculado al equipo",
    supplier: "TecnoMex",
    expenseTransactionId: null,
    createdAt: now,
    updatedAt: now
  }
]);