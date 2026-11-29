import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  adminAddTable,
  adminCreateRestaurant,
  adminListRestaurants,
  adminUpdateRestaurant,
  adminUpdateTable,
  getAvailability,
  getRestaurant,
  listRestaurants
} from '../controllers/restaurantController.js';

const router = Router();
router.get('/', asyncHandler(listRestaurants));
router.get('/admin/all', requireAuth, requireAdmin, asyncHandler(adminListRestaurants));
router.get('/:id/availability', asyncHandler(getAvailability));
router.get('/:id', asyncHandler(getRestaurant));
router.post('/', requireAuth, requireAdmin, asyncHandler(adminCreateRestaurant));
router.patch('/:id', requireAuth, requireAdmin, asyncHandler(adminUpdateRestaurant));
router.post('/:id/tables', requireAuth, requireAdmin, asyncHandler(adminAddTable));
router.patch('/:id/tables/:tableId', requireAuth, requireAdmin, asyncHandler(adminUpdateTable));
export default router;
