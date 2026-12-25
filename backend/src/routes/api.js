import { Router } from 'express';
import authRoutes from './auth.routes.js';
import disciplinesRoutes from './disciplines.routes.js';
import sallesRoutes from './salles.routes.js';
import coachsRoutes from './coachs.routes.js';
const router = Router();

router.use('/auth', authRoutes);
router.use('/disciplines', disciplinesRoutes);
router.use('/salles', sallesRoutes);
router.use('/coachs', coachsRoutes);
export default router;