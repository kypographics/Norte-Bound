import { Router } from 'express';
import {
  changePassword,
  getMe,
  login,
  register,
  updateProfile,
} from '../controllers/auth.controller.mjs';
import { verifyToken } from '../middlewares/auth.mjs';
import { createRateLimiter } from '../middlewares/rateLimit.mjs';
import { validate } from '../middlewares/validate.mjs';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../schemas/auth.schema.mjs';

const router = Router();
const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.get('/me', verifyToken, getMe);
router.put('/profile', verifyToken, validate(updateProfileSchema), updateProfile);
router.put(
  '/password',
  verifyToken,
  validate(changePasswordSchema),
  changePassword,
);

export default router;
