import { Router } from "express";
import { db, expensesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateExpenseBody,
  UpdateExpenseBody,
  ListExpensesQueryParams,
  GetExpenseParams,
  UpdateExpenseParams,
  DeleteExpenseParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

function parseExpense(e: typeof expensesTable.$inferSelect) {
  return { ...e, amount: parseFloat(e.amount as unknown as string) };
}

router.get("/expenses", async (req, res) => {
  const query = ListExpensesQueryParams.safeParse(req.query);
  let expenses = await db.select().from(expensesTable).orderBy(expensesTable.createdAt);
  if (query.success && query.data.category) {
    expenses = expenses.filter((e) => e.category === query.data.category);
  }
  if (query.success && query.data.status) {
    expenses = expenses.filter((e) => e.status === query.data.status);
  }
  res.json(expenses.map(parseExpense));
});

router.post("/expenses", async (req, res) => {
  const body = CreateExpenseBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const [created] = await db.insert(expensesTable).values(body.data).returning();
  await logActivity("expense", `New expense: ${body.data.title} - ${body.data.amount} ${body.data.currency}`);
  res.status(201).json(parseExpense(created));
});

router.get("/expenses/:id", async (req, res) => {
  const params = GetExpenseParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [e] = await db.select().from(expensesTable).where(eq(expensesTable.id, params.data.id));
  if (!e) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseExpense(e));
});

router.put("/expenses/:id", async (req, res) => {
  const params = UpdateExpenseParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateExpenseBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(expensesTable).set(body.data).where(eq(expensesTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseExpense(updated));
});

router.delete("/expenses/:id", async (req, res) => {
  const params = DeleteExpenseParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(expensesTable).where(eq(expensesTable.id, params.data.id));
  res.status(204).send();
});

export default router;
