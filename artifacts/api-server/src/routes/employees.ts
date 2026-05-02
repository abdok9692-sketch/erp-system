import { Router } from "express";
import { db, employeesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreateEmployeeBody,
  UpdateEmployeeBody,
  ListEmployeesQueryParams,
  GetEmployeeParams,
  UpdateEmployeeParams,
  DeleteEmployeeParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

router.get("/employees", async (req, res) => {
  const query = ListEmployeesQueryParams.safeParse(req.query);
  const employees = await db.select().from(employeesTable).orderBy(employeesTable.createdAt);
  let result = employees;
  if (query.success && query.data.department) {
    result = result.filter((e) => e.department === query.data.department);
  }
  if (query.success && query.data.status) {
    result = result.filter((e) => e.status === query.data.status);
  }
  res.json(result.map((e) => ({ ...e, salary: parseFloat(e.salary as unknown as string) })));
});

router.post("/employees", async (req, res) => {
  const body = CreateEmployeeBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error });
    return;
  }
  const [created] = await db.insert(employeesTable).values(body.data).returning();
  await logActivity("employee", `New employee added: ${body.data.firstName} ${body.data.lastName}`);
  res.status(201).json({ ...created, salary: parseFloat(created.salary as unknown as string) });
});

router.get("/employees/stats/by-department", async (_req, res) => {
  const stats = await db
    .select({
      department: employeesTable.department,
      count: sql<number>`count(*)::int`,
      totalSalary: sql<number>`sum(salary::numeric)`,
    })
    .from(employeesTable)
    .groupBy(employeesTable.department);
  res.json(stats.map((s) => ({ ...s, totalSalary: parseFloat(String(s.totalSalary ?? 0)) })));
});

router.get("/employees/:id", async (req, res) => {
  const params = GetEmployeeParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [emp] = await db.select().from(employeesTable).where(eq(employeesTable.id, params.data.id));
  if (!emp) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...emp, salary: parseFloat(emp.salary as unknown as string) });
});

router.put("/employees/:id", async (req, res) => {
  const params = UpdateEmployeeParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateEmployeeBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(employeesTable).set(body.data).where(eq(employeesTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...updated, salary: parseFloat(updated.salary as unknown as string) });
});

router.delete("/employees/:id", async (req, res) => {
  const params = DeleteEmployeeParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(employeesTable).where(eq(employeesTable.id, params.data.id));
  res.status(204).send();
});

export default router;
