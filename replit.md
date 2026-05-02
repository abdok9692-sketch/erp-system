# Acme ERP System

A full-stack Enterprise Resource Planning (ERP) system built with React + Vite frontend and Express + PostgreSQL backend.

## Architecture

### Stack
- **Frontend**: React + Vite + Wouter (routing) + TanStack Query + shadcn/ui + Recharts
- **Backend**: Express 5 + Drizzle ORM + PostgreSQL
- **Codegen**: Orval for OpenAPI → React Query hooks + Zod schemas
- **Monorepo**: pnpm workspaces

### Artifacts
- `artifacts/erp-system` — React frontend (port 19692, preview at `/`)
- `artifacts/api-server` — Express API server (port 8080, routes at `/api`)

### Shared Libraries
- `lib/api-spec` — OpenAPI spec + codegen config
- `lib/api-client-react` — Generated TanStack Query hooks
- `lib/api-zod` — Generated Zod validation schemas
- `lib/db` — Drizzle ORM schema + database client

## Modules

1. **Dashboard** — KPI cards, revenue vs expenses chart, top products, recent activity feed
2. **Employees** — HR management with search, department/status filters, full CRUD
3. **Customers** — CRM with status tracking (active/inactive/lead), full CRUD
4. **Products** — Inventory management with low-stock alerts, category filters
5. **Sales Orders** — Order lifecycle management (pending → processing → shipped → delivered)
6. **Invoices** — Invoice tracking with paid/sent/overdue/draft statuses, summary stats
7. **Expenses** — Expense approval workflow with quick approve/reject
8. **Suppliers** — Supplier management with star ratings
9. **Purchase Orders** — PO lifecycle management (draft → sent → received)
10. **Projects** — Project cards with budget tracking, progress bars, status filters

## API Routes

All routes prefixed with `/api`:
- `GET/POST /api/employees` + `GET/PUT/DELETE /api/employees/:id`
- `GET/POST /api/customers` + `GET/PUT/DELETE /api/customers/:id`
- `GET/POST /api/products` + `GET/PUT/DELETE /api/products/:id`
- `GET/POST /api/orders` + `GET/PUT/DELETE /api/orders/:id` + `GET /api/orders/stats/by-status`
- `GET/POST /api/invoices` + `GET/PUT/DELETE /api/invoices/:id` + `GET /api/invoices/stats/summary`
- `GET/POST /api/expenses` + `GET/PUT/DELETE /api/expenses/:id`
- `GET/POST /api/suppliers` + `GET/PUT/DELETE /api/suppliers/:id`
- `GET/POST /api/purchase-orders` + `GET/PUT/DELETE /api/purchase-orders/:id`
- `GET/POST /api/projects` + `GET/PUT/DELETE /api/projects/:id`
- `GET /api/dashboard/summary` + `/recent-activity` + `/revenue-chart` + `/top-products`

## Database Schema

Tables: `employees`, `customers`, `products`, `suppliers`, `orders`, `invoices`, `expenses`, `purchase_orders`, `projects`, `activity_log`

## Important Notes

- API hooks return `UseQueryResult` — always use `.data` to access data and `.isPending` for loading state
- Stats/summary routes MUST be registered BEFORE `/:id` routes in Express to avoid route conflicts
- Orval codegen: `pnpm --filter @workspace/api-spec run codegen`
- Database migrations: `pnpm --filter @workspace/db run push`
- Demo data uses Gulf enterprise companies (Saudi Aramco, SABIC, Al-Futtaim, etc.)
