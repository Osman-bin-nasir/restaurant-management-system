import express from "express";
import {
  createParcelOrder,
  getAllParcelOrders,
  getParcelOrderById,
  startPreparingItems,
  markItemsReady,
  markOrderCompleted,
  getParcelKitchenQueue,
  refundParcelOrder,
  getParcelOrderStats,
  deleteParcelOrder
} from "../controllers/ParcelOrderController.js";
import userAuth from "../middleware/userAuth.js";
import { authorizePermissions } from "../middleware/authorize.js";

const router = express.Router();

// CASHIER: Create & Bill Parcel Order
router.post(
  "/",
  userAuth,
  authorizePermissions("billing:process"),
  createParcelOrder
);

// GET ALL PARCEL ORDERS
router.get(
  "/",
  userAuth,
  authorizePermissions("orders:view"),
  getAllParcelOrders
);

// Static routes MUST be registered before /:id so Express does not match them as an order ID.
router.get(
  "/stats",
  userAuth,
  authorizePermissions("orders:view"),
  getParcelOrderStats
);

// KITCHEN: Get Parcel Queue
router.get(
  "/queue/kitchen",
  userAuth,
  authorizePermissions("kitchen:view"),
  getParcelKitchenQueue
);

// KITCHEN: Start Preparing Items
router.patch(
  "/:orderId/items/start",
  userAuth,
  authorizePermissions("kitchen:update"),
  startPreparingItems
);

// KITCHEN: Mark Items Ready
router.patch(
  "/:orderId/items/ready",
  userAuth,
  authorizePermissions("kitchen:update"),
  markItemsReady
);

// CASHIER: Mark Completed (Handed Over)
router.patch(
  "/:orderId/complete",
  userAuth,
  authorizePermissions("kitchen:update", "orders:update", "billing:process"),
  markOrderCompleted
);

// CASHIER: Refund Order
router.post(
  "/:orderId/refund",
  userAuth,
  authorizePermissions("billing:process"),
  refundParcelOrder
);

// GET/DELETE ORDER BY ID
router.route("/:id")
  .get(userAuth, authorizePermissions("orders:view"), getParcelOrderById)
  .delete(userAuth, authorizePermissions("orders:delete"), deleteParcelOrder);

export default router;
