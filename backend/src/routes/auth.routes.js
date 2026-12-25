import { Router } from 'express';
import { protect } from '../middlewares/auth.js';
import {
  signup,
  login,
  refresh,
  logout,
  moi,
  patchMoi,
} from '../controllers/auth.controller.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/moi', protect, moi);
router.patch('/moi', protect, patchMoi);

export default router;