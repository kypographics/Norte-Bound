import { Router } from 'express';
import {
  parseIntent,
  recommendDestinations,
} from '../controllers/recommendation.controller.mjs';
import { verifyToken } from '../middlewares/auth.mjs';
import { createRateLimiter } from '../middlewares/rateLimit.mjs';
import { validate } from '../middlewares/validate.mjs';
import {
  parseIntentSchema,
  tripPreferencesBodySchema,
} from '../schemas/recommendation.schema.mjs';

const router = Router();
const aiIntentRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => String(req.user?.id ?? req.ip ?? 'unknown'),
  message: 'AI intent parsing limit reached. Please adjust filters manually or try again later.',
});

router.use(verifyToken);

router.post('/parse-intent', aiIntentRateLimiter, validate(parseIntentSchema), parseIntent);
router.post('/', validate(tripPreferencesBodySchema), recommendDestinations);

export default router;
