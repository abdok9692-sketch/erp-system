import { Router } from "express";
import { db, ordersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreateOrderBody,
  UpdateOrderBody,
  ListOrdersQueryParams,
  GetOrderParams,
  UpdateOrderParams,
  DeleteOrderParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

function parseOrder(o: typeof ordersTable.$inferSelect) {
  return {
    ...o,
    subtotal: parseFloat(o.subtotal as unknown as string),
    tax: parseFloat(o.tax as unknown as string),
    total: parseFloat(o.total as unknown as string),
  };
}

router.get("/orders", async (req, res) => {
  const query = ListOrdersQueryParams.safeParse(req.query);
  let orders = await db.select().from(ordersTable).orderBy(ordersTable.createdAt);
  if (query.success && query.data.status) {
    orders = orders.filter((o) => o.status === query.data.status);
  }
  if (query.success && query.data.customerId) {
    orders = orders.filter((o) => o.customerId === query.data.customerId);
  }
  res.json(orders.map(parseOrder));
});

router.post("/orders", async (req, res) => {
  const body = CreateOrderBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const items = body.data.items as Array<{ unitPrice: number; quantity: number; total: number }>;
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const tax = body.data.tax ?? 0;
  const total = subtotal + tax;
  const count = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable);
  const orderNumber = `ORD-${String((count[0]?.count ?? 0) + 1).padStart(4, "0")}`;

  // Resolve customerName from first customer if needed
  const customerName = `Customer #${body.data.customerId}`;
  const [created] = await db.insert(ordersTable).values({
    ...body.data,
    orderNumber,
    customerName,
    subtotal: subtotal.toString(),
    tax: tax.toString(),
    total: total.toString(),
  }).returning();
  await logActivity("order", `New order ${orderNumber} created`);
  res.status(201).json(parseOrder(created));
});

router.get("/orders/stats/by-status", async (_req, res) => {
  const stats = await db
    .select({
      status: ordersTable.status,
      count: sql<number>`count(*)::int`,
      total: sql<number>`sum(total::numeric)`,
    })
    .from(ordersTable)
    .groupBy(ordersTable.status);
  res.json(stats.map((s) => ({ ...s, total: parseFloat(String(s.total ?? 0)) })));
});

router.get("/orders/:id", async (req, res) => {
  const params = GetOrderParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [o] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id));
  if (!o) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseOrder(o));
});

router.put("/orders/:id", async (req, res) => {
  const params = UpdateOrderParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateOrderBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(ordersTable).set(body.data).where(eq(ordersTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseOrder(updated));
});

router.delete("/orders/:id", async (req, res) => {
  const params = DeleteOrderParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(ordersTable).where(eq(ordersTable.id, params.data.id));
  res.status(204).send();
});

export default router;
