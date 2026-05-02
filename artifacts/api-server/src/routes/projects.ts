import { Router } from "express";
import { db, projectsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  CreateProjectBody,
  UpdateProjectBody,
  ListProjectsQueryParams,
  GetProjectParams,
  UpdateProjectParams,
  DeleteProjectParams,
} from "@workspace/api-zod";
import { logActivity } from "./activity";

const router = Router();

function parseProject(p: typeof projectsTable.$inferSelect) {
  return {
    ...p,
    budget: parseFloat(p.budget as unknown as string),
    spent: parseFloat(p.spent as unknown as string),
  };
}

router.get("/projects", async (req, res) => {
  const query = ListProjectsQueryParams.safeParse(req.query);
  let projects = await db.select().from(projectsTable).orderBy(projectsTable.createdAt);
  if (query.success && query.data.status) projects = projects.filter((p) => p.status === query.data.status);
  res.json(projects.map(parseProject));
});

router.post("/projects", async (req, res) => {
  const body = CreateProjectBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error }); return; }
  const [created] = await db.insert(projectsTable).values(body.data).returning();
  await logActivity("project", `New project created: ${body.data.name}`);
  res.status(201).json(parseProject(created));
});

router.get("/projects/stats/by-status", async (_req, res) => {
  const stats = await db
    .select({
      status: projectsTable.status,
      count: sql<number>`count(*)::int`,
      total: sql<number>`sum(budget::numeric)`,
    })
    .from(projectsTable)
    .groupBy(projectsTable.status);
  res.json(stats.map((s) => ({ ...s, total: parseFloat(String(s.total ?? 0)) })));
});

router.get("/projects/:id", async (req, res) => {
  const params = GetProjectParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  const [p] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!p) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseProject(p));
});

router.put("/projects/:id", async (req, res) => {
  const params = UpdateProjectParams.safeParse({ id: parseInt(req.params.id) });
  const body = UpdateProjectBody.safeParse(req.body);
  if (!params.success || !body.success) { res.status(400).json({ error: "Invalid data" }); return; }
  const [updated] = await db.update(projectsTable).set(body.data).where(eq(projectsTable.id, params.data.id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(parseProject(updated));
});

router.delete("/projects/:id", async (req, res) => {
  const params = DeleteProjectParams.safeParse({ id: parseInt(req.params.id) });
  if (!params.success) { res.status(400).json({ error: "Invalid ID" }); return; }
  await db.delete(projectsTable).where(eq(projectsTable.id, params.data.id));
  res.status(204).send();
});

export default router;
