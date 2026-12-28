import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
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
router.post('/logout',verifyJWT ,logout);

// router.get('/moi',moi);
// router.patch('/moi', patchMoi);

export default router;