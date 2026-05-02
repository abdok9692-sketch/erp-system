import { Router } from "express";
import { db, invoicesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreateInvoiceBody,
  UpdateInvoiceBody,
  ListInvoicesQueryParams,
  GetInvoiceParams,
  UpdateInvoiceParams,
  DeleteInvoiceParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

function parseInvoice(inv: typeof invoicesTable.$inferSelect) {
  return {
    ...inv,
    subtotal: parseFloat(inv.subtotal as unknown as string),
    tax: parseFloat(inv.tax as unknown as string),
    total: parseFloat(inv.total as unknown as string),
  };
}

router.get("/invoices", async (req, res) => {
  const query = ListInvoicesQueryParams.safeParse(req.query);
  let invoices = await db.select().from(invoicesTable).orderBy(invoicesTable.createdAt);
  if (query.success && query.data.status) {
    invoices = invoices.filter((i) => i.status === query.data.status);
  }
  if (query.success && query.data.customerId) {
    invoices = invoices.filter((i) => i.customerId === query.data.customerId);
  }
  res.json(invoices.map(parseInvoice));
});

router.post("/invoices", async (req, res) => {
  const body = CreateInvoiceBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const items = body.data.items as Array<{ total: number }>;
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const tax = body.data.tax ?? 0;
  const total = subtotal + tax;
  const count = await db.select({ count: sql<number>`count(*)::int` }).from(invoicesTable);
  const invoiceNumber = `INV-${String((count[0]?.count ?? 0) + 1).padStart(4, "0")}`;
  const customerName = `Customer #${body.data.customerId}`;
  const [created] = await db.insert(invoicesTable).values({
    ...body.data,
    invoiceNumber,
    customerName,
    subtotal: subtotal.toString(),
    tax: tax.toString(),
    total: total.toString(),
  }).returning();
  await logActivity("invoice", `Invoice ${invoiceNumber} created`);
  res.status(201).json(parseInvoice(created));
});

router.get("/invoices/stats/summary", async (_req, res) => {
  const stats = await db
    .select({
      status: invoicesTable.status,
      count: sql<number>`count(*)::int`,
      total: sql<number>`sum(total::numeric)`,
    })
    .from(invoicesTable)
    .groupBy(invoicesTable.status);

  const result = { totalPaid: 0, totalOverdue: 0, totalDraft: 0, totalSent: 0, countPaid: 0, countOverdue: 0, countDraft: 0, countSent: 0 };
  for (const s of stats) {
    const amt = parseFloat(String(s.total ?? 0));
    if (s.status === "paid") { result.totalPaid = amt; result.countPaid = s.count; }
    if (s.status === "overdue") { result.totalOverdue = amt; result.countOverdue = s.count; }
    if (s.status === "draft") { result.totalDraft = amt; result.countDraft = s.count; }
    if (s.status === "sent") { result.totalSent = amt; result.countSent = s.count; }
  }
  res.json(result);
});

router.get("/invoices/:id", async (req, res) => {
  const params = GetInvoiceParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [inv] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, params.data.id));
  if (!inv) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseInvoice(inv));
});

router.put("/invoices/:id", async (req, res) => {
  const params = UpdateInvoiceParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateInvoiceBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(invoicesTable).set(body.data).where(eq(invoicesTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseInvoice(updated));
});

router.delete("/invoices/:id", async (req, res) => {
  const params = DeleteInvoiceParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(invoicesTable).where(eq(invoicesTable.id, params.data.id));
  res.status(204).send();
});

export default router;
