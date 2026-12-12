import express from "express";
import { listVendorMarketplaceEnquiries } from "../controllers/marketplaceEnquiryController.js";
import { requireApprovedVendor } from "../middleware/auth.js";
import authMiddleware, { requireRole } from "../middleware/auth.js";
import {
    applyAsVendor,
    getOwnVendorApplication,
    getVendorApplication,
    listVendorApplications,
    adminUpdateVendorApplication,
    registerVendor,
    reviewVendorApplication
} from "../controllers/vendorController.js";

const vendorRouter = express.Router();
vendorRouter.post("/register", registerVendor);
vendorRouter.post("/apply", authMiddleware, requireRole("customer"), applyAsVendor);
vendorRouter.get("/me", authMiddleware, getOwnVendorApplication);
vendorRouter.get("/enquiries", authMiddleware, ...requireApprovedVendor, listVendorMarketplaceEnquiries);
vendorRouter.get("/admin-list", authMiddleware, requireRole("admin"), listVendorApplications);
vendorRouter.get("/admin/:id", authMiddleware, requireRole("admin"), getVendorApplication);
vendorRouter.patch("/admin/:id", authMiddleware, requireRole("admin"), adminUpdateVendorApplication);
vendorRouter.post("/:id/review", authMiddleware, requireRole("admin"), reviewVendorApplication);
export default vendorRouter;
