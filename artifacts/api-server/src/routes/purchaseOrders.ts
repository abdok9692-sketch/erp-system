import { Router } from "express";
import { db, purchaseOrdersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreatePurchaseOrderBody,
  UpdatePurchaseOrderBody,
  ListPurchaseOrdersQueryParams,
  GetPurchaseOrderParams,
  UpdatePurchaseOrderParams,
  DeletePurchaseOrderParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

function parsePO(po: typeof purchaseOrdersTable.$inferSelect) {
  return {
    ...po,
    subtotal: parseFloat(po.subtotal as unknown as string),
    tax: parseFloat(po.tax as unknown as string),
    total: parseFloat(po.total as unknown as string),
  };
}

router.get("/purchase-orders", async (req, res) => {
  const query = ListPurchaseOrdersQueryParams.safeParse(req.query);
  let pos = await db.select().from(purchaseOrdersTable).orderBy(purchaseOrdersTable.createdAt);
  if (query.success && query.data.status) pos = pos.filter((p) => p.status === query.data.status);
  if (query.success && query.data.supplierId) pos = pos.filter((p) => p.supplierId === query.data.supplierId);
  res.json(pos.map(parsePO));
});

router.post("/purchase-orders", async (req, res) => {
  const body = CreatePurchaseOrderBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const items = body.data.items as Array<{ total: number }>;
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const tax = body.data.tax ?? 0;
  const total = subtotal + tax;
  const count = await db.select({ count: sql<number>`count(*)::int` }).from(purchaseOrdersTable);
  const poNumber = `PO-${String((count[0]?.count ?? 0) + 1).padStart(4, "0")}`;
  const supplierName = `Supplier #${body.data.supplierId}`;
  const [created] = await db.insert(purchaseOrdersTable).values({
    ...body.data,
    poNumber,
    supplierName,
    subtotal: subtotal.toString(),
    tax: tax.toString(),
    total: total.toString(),
  }).returning();
  await logActivity("expense", `Purchase order ${poNumber} created`);
  res.status(201).json(parsePO(created));
});

router.get("/purchase-orders/:id", async (req, res) => {
  const params = GetPurchaseOrderParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [po] = await db.select().from(purchaseOrdersTable).where(eq(purchaseOrdersTable.id, params.data.id));
  if (!po) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parsePO(po));
});

router.put("/purchase-orders/:id", async (req, res) => {
  const params = UpdatePurchaseOrderParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdatePurchaseOrderBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(purchaseOrdersTable).set(body.data).where(eq(purchaseOrdersTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parsePO(updated));
});

router.delete("/purchase-orders/:id", async (req, res) => {
  const params = DeletePurchaseOrderParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(purchaseOrdersTable).where(eq(purchaseOrdersTable.id, params.data.id));
  res.status(204).send();
});

export default router;
