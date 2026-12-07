import express from 'express';
import {
  getAllVendors,
  updateVendorStatus,
  getSystemStats,
  getNAtlasUsageStats
} from '../controllers/adminController.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { createHouseSale, listHouseSales } from '../controllers/houseSalesController.js';
import { listPrivacyRequests, updatePrivacyRequest } from '../controllers/privacyRequestController.js';
import { listBuyerRequirementInterests } from '../controllers/buyerRequirementsController.js';
import { listMarketplaceDeals, createMarketplaceQuote, updateMarketplaceDeal, getMarketplaceSettings, updateMarketplaceSettings } from '../controllers/marketplaceDealController.js';
import { listMarketplaceCustomerOrdersAdmin, updateMarketplaceCustomerOrderAdmin } from '../controllers/marketplaceCustomerOrderController.js';

const router = express.Router();

// Enforce authentication & admin privileges for all routes in this router
router.use(verifyToken, requireRole('admin'));

// Admin Vendor Governance Routes
router.get('/vendors', getAllVendors);
router.patch('/vendors/:id/status', updateVendorStatus);

// Platform System Analytics Route
router.get('/stats', getSystemStats);
router.get('/natlas-usage', getNAtlasUsageStats);
router.post('/house-sales', createHouseSale);
router.get('/house-sales', listHouseSales);
router.get('/privacy-requests', listPrivacyRequests);
router.get('/marketplace/buyer-interests', listBuyerRequirementInterests);
router.get('/marketplace/settings', getMarketplaceSettings);
router.put('/marketplace/settings', updateMarketplaceSettings);
router.get('/marketplace/customer-orders', listMarketplaceCustomerOrdersAdmin);
router.patch('/marketplace/customer-orders/:id', updateMarketplaceCustomerOrderAdmin);
router.get('/marketplace/deals', listMarketplaceDeals);
router.post('/marketplace/quotes', createMarketplaceQuote);
router.patch('/marketplace/deals/:id', updateMarketplaceDeal);
router.patch('/privacy-requests/:id', updatePrivacyRequest);

export default router;