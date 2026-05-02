import { Router } from "express";
import { db, customersTable } from "@workspace/db";
import { eq, ilike } from "drizzle-orm";
import {
  CreateCustomerBody,
  UpdateCustomerBody,
  ListCustomersQueryParams,
  GetCustomerParams,
  UpdateCustomerParams,
  DeleteCustomerParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

router.get("/customers", async (req, res) => {
  const query = ListCustomersQueryParams.safeParse(req.query);
  let customers = await db.select().from(customersTable).orderBy(customersTable.createdAt);
  if (query.success && query.data.status) {
    customers = customers.filter((c) => c.status === query.data.status);
  }
  if (query.success && query.data.search) {
    const s = query.data.search.toLowerCase();
    customers = customers.filter((c) => c.name.toLowerCase().includes(s) || c.email.toLowerCase().includes(s));
  }
  res.json(customers.map((c) => ({ ...c, totalSpent: parseFloat(c.totalSpent as unknown as string) })));
});

router.post("/customers", async (req, res) => {
  const body = CreateCustomerBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const [created] = await db.insert(customersTable).values(body.data).returning();
  await logActivity("customer", `New customer added: ${body.data.name}`);
  res.status(201).json({ ...created, totalSpent: parseFloat(created.totalSpent as unknown as string) });
});

router.get("/customers/:id", async (req, res) => {
  const params = GetCustomerParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [c] = await db.select().from(customersTable).where(eq(customersTable.id, params.data.id));
  if (!c) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...c, totalSpent: parseFloat(c.totalSpent as unknown as string) });
});

router.put("/customers/:id", async (req, res) => {
  const params = UpdateCustomerParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateCustomerBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(customersTable).set(body.data).where(eq(customersTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...updated, totalSpent: parseFloat(updated.totalSpent as unknown as string) });
});

router.delete("/customers/:id", async (req, res) => {
  const params = DeleteCustomerParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(customersTable).where(eq(customersTable.id, params.data.id));
  res.status(204).send();
});

export default router;
