import { Router } from 'express';
import { protect, roleCheck } from '../middlewares/auth.js';
import {
  getSalles,
  createSalle,
  updateSalle,
  deleteSalle,
} from '../controllers/salles.controller.js';

const router = Router();

router.get('/', getSalles);
router.post('/', protect, roleCheck('gestionnaire'), createSalle);
router.patch('/:id', protect, roleCheck('gestionnaire'), updateSalle);
router.delete('/:id', protect, roleCheck('gestionnaire'), deleteSalle);

export default router;