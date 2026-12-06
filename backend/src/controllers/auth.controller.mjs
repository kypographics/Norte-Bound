import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.mjs';
import {
  createPasswordResetToken,
  deleteRegistrationOtp,
  findRegistrationOtpByEmail,
  findValidPasswordResetToken,
  incrementRegistrationOtpAttempts,
  markPasswordResetTokenUsed,
  upsertRegistrationOtp,
} from '../models/auth.token.model.mjs';
import {
  createUser,
  findUserByEmail,
  findUserById,
  updateUserPassword,
  updateUserProfile,
} from '../models/user.model.mjs';
import {
  sendPasswordResetEmail,
  sendRegistrationOtpEmail,
} from '../services/email.service.mjs';

const BCRYPT_ROUNDS = 10;
const TOKEN_EXPIRES_IN = '7d';
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function resolvePublicBaseUrl(req) {
  if (env.PUBLIC_BASE_URL) {
    return env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  }
  return `${req.protocol}://${req.get('host')}`.replace(/\/+$/, '');
}

function parseTravelPreferences(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  return value;
}

function toSafeUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    travelPreferences: parseTravelPreferences(user.travel_preferences),
    createdAt: user.created_at,
    updatedAt: user.updated_at,
  };
}

function generateToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: TOKEN_EXPIRES_IN },
  );
}

function invalidCredentials(res) {
  return res.status(401).json({
    success: false,
    error: {
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
    },
  });
}

export async function register(req, res, next) {
  try {
    const { email, password, full_name: fullName, adminInviteCode } = req.body;
    const role = req.body.role ?? 'tourist';

    if (role === 'admin' && adminInviteCode !== env.ADMIN_INVITE_CODE) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INVALID_ADMIN_INVITE_CODE',
          message: 'Invalid curator invite code',
        },
      });
    }

    const existingUser = await findUserByEmail(email);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email address already exists.',
        },
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await createUser({ email, passwordHash, fullName, role });
    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      user: toSafeUser(user),
      token,
    });
  } catch (error) {
    if (error.code === '23505' || error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email address already exists.',
        },
      });
    }

    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await findUserByEmail(email);

    if (!user) {
      return invalidCredentials(res);
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return invalidCredentials(res);
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      user: toSafeUser(user),
      token,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await findUserById(req.user.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'The authenticated user no longer exists.',
        },
      });
    }

    return res.status(200).json({
      success: true,
      user: toSafeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { fullName, travelPreferences } = req.body;
    const user = await updateUserProfile(req.user.id, {
      fullName,
      travelPreferences,
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'The authenticated user no longer exists.',
        },
      });
    }

    return res.status(200).json({
      success: true,
      user: toSafeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await findUserById(req.user.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'The authenticated user no longer exists.',
        },
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password_hash,
    );

    if (!passwordMatches) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Current password is incorrect.',
        },
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const updated = await updateUserPassword(user.id, passwordHash);

    if (!updated) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'The authenticated user no longer exists.',
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
}

export async function requestRegisterOtp(req, res, next) {
  try {
    const { email, password, full_name: fullName } = req.body;
    const existingUser = await findUserByEmail(email);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email address already exists.',
        },
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await upsertRegistrationOtp({
      email,
      fullName,
      passwordHash,
      otpHash: sha256Hex(otp),
      expiresAt,
    });

    await sendRegistrationOtpEmail({ to: email, fullName, otp });

    return res.status(200).json({
      success: true,
      message: 'A 6-digit verification code has been sent to your email.',
      expiresInMinutes: 10,
    });
  } catch (error) {
    return next(error);
  }
}

export async function verifyRegisterOtp(req, res, next) {
  try {
    const { email, otp } = req.body;
    const pending = await findRegistrationOtpByEmail(email);

    if (!pending) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'OTP_NOT_FOUND',
          message: 'No pending verification code found. Please request a new code.',
        },
      });
    }

    if (new Date(pending.expires_at).getTime() < Date.now()) {
      await deleteRegistrationOtp(email);
      return res.status(400).json({
        success: false,
        error: {
          code: 'OTP_EXPIRED',
          message: 'Your verification code has expired. Please request a new code.',
        },
      });
    }

    if (pending.attempts >= OTP_MAX_ATTEMPTS) {
      await deleteRegistrationOtp(email);
      return res.status(429).json({
        success: false,
        error: {
          code: 'OTP_TOO_MANY_ATTEMPTS',
          message: 'Too many incorrect attempts. Please request a new verification code.',
        },
      });
    }

    if (!safeEqualHex(sha256Hex(otp), pending.otp_hash)) {
      await incrementRegistrationOtpAttempts(email);
      return res.status(400).json({
        success: false,
        error: {
          code: 'OTP_INVALID',
          message: 'Incorrect verification code. Please check your email and try again.',
        },
      });
    }

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      await deleteRegistrationOtp(email);
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email address already exists.',
        },
      });
    }

    const user = await createUser({
      email: pending.email,
      passwordHash: pending.password_hash,
      fullName: pending.full_name,
      role: 'tourist',
    });

    await deleteRegistrationOtp(email);
    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      user: toSafeUser(user),
      token,
    });
  } catch (error) {
    if (error.code === '23505' || error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_REGISTERED',
          message: 'An account with this email address already exists.',
        },
      });
    }

    return next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await findUserByEmail(email);

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await createPasswordResetToken({
        userId: user.id,
        tokenHash: sha256Hex(rawToken),
        expiresAt,
      });

      const resetUrl = `${resolvePublicBaseUrl(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await sendPasswordResetEmail({
        to: user.email,
        fullName: user.full_name,
        resetUrl,
      });
    }

    return res.status(200).json({
      success: true,
      message:
        'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const record = await findValidPasswordResetToken(sha256Hex(token));

    if (
      !record
      || record.used_at !== null
      || new Date(record.expires_at).getTime() < Date.now()
    ) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'RESET_TOKEN_INVALID',
          message:
            'This password reset link is invalid or has expired. Please request a new one.',
        },
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await updateUserPassword(record.user_id, passwordHash);
    await markPasswordResetTokenUsed(record.id);

    return res.status(200).json({
      success: true,
      message: 'Your password has been updated. You can now sign in on NORTE BOUND.',
    });
  } catch (error) {
    return next(error);
  }
}
