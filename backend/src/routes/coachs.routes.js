import { Router } from 'express';
import { roleCheck } from '../middlewares/auth.middleware.js'
import { Roles } from '../configs/configs.js';
import {
  getCoachs,
  createCoach,
  updateCoach,
} from '../controllers/coachs.controller.js';

const router = Router();

router.get('/', getCoachs);
router.post('/', roleCheck(Roles.manager), createCoach);
router.patch('/:id', roleCheck(Roles.manager), updateCoach);

export default router;