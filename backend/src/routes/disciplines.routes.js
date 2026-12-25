import { Router } from 'express';
import { protect, roleCheck } from '../middlewares/auth.js';
import {
  getDisciplines,
  createDiscipline,
  updateDiscipline,
  deleteDiscipline,
} from '../controllers/disciplines.controller.js';

const router = Router();

router.get('/', getDisciplines);
router.post('/', protect, roleCheck('gestionnaire'), createDiscipline);
router.patch('/:id', protect, roleCheck('gestionnaire'), updateDiscipline);
router.delete('/:id', protect, roleCheck('gestionnaire'), deleteDiscipline);

export default router;