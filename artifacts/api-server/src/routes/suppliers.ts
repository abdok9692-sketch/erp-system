import { Router } from "express";
import { db, suppliersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateSupplierBody,
  UpdateSupplierBody,
  ListSuppliersQueryParams,
  GetSupplierParams,
  UpdateSupplierParams,
  DeleteSupplierParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

router.get("/suppliers", async (req, res) => {
  const query = ListSuppliersQueryParams.safeParse(req.query);
  let suppliers = await db.select().from(suppliersTable).orderBy(suppliersTable.createdAt);
  if (query.success && query.data.search) {
    const s = query.data.search.toLowerCase();
    suppliers = suppliers.filter((sup) => sup.name.toLowerCase().includes(s) || sup.email.toLowerCase().includes(s));
  }
  res.json(suppliers.map((s) => ({ ...s, rating: s.rating ? parseFloat(s.rating as unknown as string) : undefined })));
});

router.post("/suppliers", async (req, res) => {
  const body = CreateSupplierBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const [created] = await db.insert(suppliersTable).values(body.data).returning();
  await logActivity("employee", `New supplier added: ${body.data.name}`);
  res.status(201).json({ ...created, rating: created.rating ? parseFloat(created.rating as unknown as string) : undefined });
});

router.get("/suppliers/:id", async (req, res) => {
  const params = GetSupplierParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [s] = await db.select().from(suppliersTable).where(eq(suppliersTable.id, params.data.id));
  if (!s) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...s, rating: s.rating ? parseFloat(s.rating as unknown as string) : undefined });
});

router.put("/suppliers/:id", async (req, res) => {
  const params = UpdateSupplierParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateSupplierBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(suppliersTable).set(body.data).where(eq(suppliersTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...updated, rating: updated.rating ? parseFloat(updated.rating as unknown as string) : undefined });
});

router.delete("/suppliers/:id", async (req, res) => {
  const params = DeleteSupplierParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(suppliersTable).where(eq(suppliersTable.id, params.data.id));
  res.status(204).send();
});

export default router;
