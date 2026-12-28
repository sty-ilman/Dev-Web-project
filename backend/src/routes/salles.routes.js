import { Router } from 'express';
import { roleCheck } from '../middlewares/auth.middleware.js';
import { Roles } from '../configs/configs.js';
import {
  getSalles,
  createSalle,
  updateSalle,
  deleteSalle,
} from '../controllers/salles.controller.js';

const router = Router();

router.get('/', getSalles);
router.post('/', roleCheck(Roles.manager), createSalle);
router.patch('/:id', roleCheck(Roles.manager), updateSalle);
router.delete('/:id', roleCheck(Roles.manager), deleteSalle);

export default router;