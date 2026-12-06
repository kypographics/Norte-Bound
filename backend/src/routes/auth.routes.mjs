import { Router } from 'express';
import {
  changePassword,
  forgotPassword,
  getMe,
  login,
  register,
  requestRegisterOtp,
  resetPassword,
  updateProfile,
  verifyRegisterOtp,
} from '../controllers/auth.controller.mjs';
import { verifyToken } from '../middlewares/auth.mjs';
import { createRateLimiter } from '../middlewares/rateLimit.mjs';
import { validate } from '../middlewares/validate.mjs';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  requestRegisterOtpSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyRegisterOtpSchema,
} from '../schemas/auth.schema.mjs';

const router = Router();
const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post(
  '/register/request-otp',
  authRateLimiter,
  validate(requestRegisterOtpSchema),
  requestRegisterOtp,
);
router.post(
  '/register/verify-otp',
  authRateLimiter,
  validate(verifyRegisterOtpSchema),
  verifyRegisterOtp,
);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post(
  '/forgot-password',
  authRateLimiter,
  validate(forgotPasswordSchema),
  forgotPassword,
);
router.post(
  '/reset-password',
  authRateLimiter,
  validate(resetPasswordSchema),
  resetPassword,
);
router.get('/me', verifyToken, getMe);
router.put('/profile', verifyToken, validate(updateProfileSchema), updateProfile);
router.put(
  '/password',
  verifyToken,
  validate(changePasswordSchema),
  changePassword,
);

export default router;
