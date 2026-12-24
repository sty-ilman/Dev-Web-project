import { Router } from 'express';
import { protect, roleCheck } from '../middlewares/auth.js';
import {
  getCoachs,
  createCoach,
  updateCoach,
} from '../controllers/coachs.controller.js';

const router = Router();

router.get('/', getCoachs);
router.post('/', protect, roleCheck('gestionnaire'), createCoach);
router.patch('/:id', protect, roleCheck('gestionnaire'), updateCoach);

export default router;