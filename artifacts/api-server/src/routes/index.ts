import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import employeesRouter from "./employees";
import customersRouter from "./customers";
import productsRouter from "./products";
import ordersRouter from "./orders";
import invoicesRouter from "./invoices";
import expensesRouter from "./expenses";
import suppliersRouter from "./suppliers";
import purchaseOrdersRouter from "./purchaseOrders";
import projectsRouter from "./projects";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(employeesRouter);
router.use(customersRouter);
router.use(productsRouter);
router.use(ordersRouter);
router.use(invoicesRouter);
router.use(expensesRouter);
router.use(suppliersRouter);
router.use(purchaseOrdersRouter);
router.use(projectsRouter);

export default router;
