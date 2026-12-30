import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import {
    signup,
    login,
    refresh,
    logout,
    getProfile,
    updateProfile

} from '../controllers/auth.controller.js';

const router = Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/refresh', refresh);

router.post('/logout',verifyJWT ,logout);

router.get('/moi',verifyJWT, getProfile);
router.patch('/moi',verifyJWT, updateProfile);

export default router;