import { Router } from 'express';
import {roleCheck } from '../middlewares/auth.middleware.js';
import { Roles } from '../configs/configs.js';
import {
  getDisciplines,
  createDiscipline,
  updateDiscipline,
  deleteDiscipline,
} from '../controllers/disciplines.controller.js';

const router = Router();

router.get('/', getDisciplines);
router.post('/', roleCheck(Roles.manager), createDiscipline);
router.patch('/:id', roleCheck(Roles.manager), updateDiscipline);
router.delete('/:id', roleCheck(Roles.manager), deleteDiscipline);

export default router;