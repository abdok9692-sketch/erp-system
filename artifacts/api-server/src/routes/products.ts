import { Router } from "express";
import { db, productsTable } from "@workspace/db";
import { eq, sql, lte } from "drizzle-orm";
import {
  CreateProductBody,
  UpdateProductBody,
  ListProductsQueryParams,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

router.get("/products", async (req, res) => {
  const query = ListProductsQueryParams.safeParse(req.query);
  let products = await db.select().from(productsTable).orderBy(productsTable.createdAt);
  if (query.success && query.data.category) {
    products = products.filter((p) => p.category === query.data.category);
  }
  if (query.success && query.data.search) {
    const s = query.data.search.toLowerCase();
    products = products.filter((p) => p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s));
  }
  if (query.success && query.data.lowStock === true) {
    products = products.filter((p) => p.stock <= p.minStock);
  }
  res.json(products.map((p) => ({
    ...p,
    price: parseFloat(p.price as unknown as string),
    cost: parseFloat(p.cost as unknown as string),
  })));
});

router.post("/products", async (req, res) => {
  const body = CreateProductBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const [created] = await db.insert(productsTable).values(body.data).returning();
  await logActivity("product", `New product added: ${body.data.name}`);
  res.status(201).json({ ...created, price: parseFloat(created.price as unknown as string), cost: parseFloat(created.cost as unknown as string) });
});

router.get("/products/stats/by-category", async (_req, res) => {
  const stats = await db
    .select({
      category: productsTable.category,
      count: sql<number>`count(*)::int`,
      totalValue: sql<number>`sum(price::numeric * stock)`,
    })
    .from(productsTable)
    .groupBy(productsTable.category);
  res.json(stats.map((s) => ({ ...s, totalValue: parseFloat(String(s.totalValue ?? 0)) })));
});

router.get("/products/:id", async (req, res) => {
  const params = GetProductParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [p] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!p) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...p, price: parseFloat(p.price as unknown as string), cost: parseFloat(p.cost as unknown as string) });
});

router.put("/products/:id", async (req, res) => {
  const params = UpdateProductParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateProductBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(productsTable).set(body.data).where(eq(productsTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...updated, price: parseFloat(updated.price as unknown as string), cost: parseFloat(updated.cost as unknown as string) });
});

router.delete("/products/:id", async (req, res) => {
  const params = DeleteProductParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(productsTable).where(eq(productsTable.id, params.data.id));
  res.status(204).send();
});

export default router;
