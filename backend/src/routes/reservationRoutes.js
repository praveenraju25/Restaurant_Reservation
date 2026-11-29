import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { adminListReservations, cancelReservation, createReservation, getMyReservations } from '../controllers/reservationController.js';

const router = Router();
router.use(requireAuth);
router.post('/', asyncHandler(createReservation));
router.get('/mine', asyncHandler(getMyReservations));
router.patch('/:id/cancel', asyncHandler(cancelReservation));
router.get('/admin/all', requireAdmin, asyncHandler(adminListReservations));
export default router;
