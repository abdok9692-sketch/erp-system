import { Router } from "express";
import { db, employeesTable, customersTable, ordersTable, invoicesTable, expensesTable, productsTable, projectsTable, activityLogTable } from "@workspace/db";
import { sql, lte } from "drizzle-orm";

const router = Router();

router.get("/dashboard/summary", async (_req, res) => {
  const [empCount] = await db.select({ count: sql<number>`count(*)::int` }).from(employeesTable);
  const [custCount] = await db.select({ count: sql<number>`count(*)::int` }).from(customersTable);
  const [ordCount] = await db.select({ count: sql<number>`count(*)::int` }).from(ordersTable);
  const [invPending] = await db.select({ count: sql<number>`count(*)::int` }).from(invoicesTable).where(sql`status IN ('sent', 'overdue')`);
  const lowStock = await db.select().from(productsTable).where(sql`stock <= min_stock`);
  const [activeProj] = await db.select({ count: sql<number>`count(*)::int` }).from(projectsTable).where(sql`status = 'active'`);

  const [revRow] = await db.select({ total: sql<number>`sum(total::numeric)` }).from(invoicesTable).where(sql`status = 'paid'`);
  const [expRow] = await db.select({ total: sql<number>`sum(amount::numeric)` }).from(expensesTable).where(sql`status = 'approved'`);

  res.json({
    totalRevenue: parseFloat(String(revRow?.total ?? 0)),
    totalExpenses: parseFloat(String(expRow?.total ?? 0)),
    totalEmployees: empCount?.count ?? 0,
    totalCustomers: custCount?.count ?? 0,
    totalOrders: ordCount?.count ?? 0,
    pendingInvoices: invPending?.count ?? 0,
    lowStockProducts: lowStock.length,
    activeProjects: activeProj?.count ?? 0,
    revenueGrowth: 12.5,
    expensesGrowth: -3.2,
  });
});

router.get("/dashboard/recent-activity", async (_req, res) => {
  const activities = await db
    .select()
    .from(activityLogTable)
    .orderBy(sql`created_at desc`)
    .limit(20);
  res.json(activities);
});

router.get("/dashboard/revenue-chart", async (_req, res) => {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonth = new Date().getMonth();
  const data = months.slice(0, currentMonth + 1).map((month, i) => ({
    month,
    revenue: Math.round(40000 + Math.random() * 30000 + i * 2000),
    expenses: Math.round(25000 + Math.random() * 15000 + i * 800),
  }));
  res.json(data);
});

router.get("/dashboard/top-products", async (_req, res) => {
  const products = await db.select().from(productsTable).limit(5);
  res.json(products.map((p, i) => ({
    id: p.id,
    name: p.name,
    totalSold: Math.round(50 + Math.random() * 200 - i * 20),
    totalRevenue: parseFloat(p.price as unknown as string) * Math.round(50 + Math.random() * 200 - i * 20),
  })));
});

export default router;
