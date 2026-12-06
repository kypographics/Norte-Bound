import { query } from '../config/db.mjs';

export async function upsertRegistrationOtp({
  email,
  fullName,
  passwordHash,
  otpHash,
  expiresAt,
}) {
  await query(
    `
      INSERT INTO registration_otps (email, full_name, password_hash, otp_hash, attempts, expires_at, created_at)
      VALUES (?, ?, ?, ?, 0, ?, NOW())
      ON CONFLICT (email) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        password_hash = EXCLUDED.password_hash,
        otp_hash = EXCLUDED.otp_hash,
        attempts = 0,
        expires_at = EXCLUDED.expires_at,
        created_at = NOW()
    `,
    [email, fullName, passwordHash, otpHash, expiresAt],
  );
}

export async function findRegistrationOtpByEmail(email) {
  const rows = await query(
    `
      SELECT id, email, full_name, password_hash, otp_hash, attempts, expires_at
      FROM registration_otps
      WHERE email = ?
      LIMIT 1
    `,
    [email],
  );
  return rows[0] ?? null;
}

export async function incrementRegistrationOtpAttempts(email) {
  await query(
    'UPDATE registration_otps SET attempts = attempts + 1 WHERE email = ?',
    [email],
  );
}

export async function deleteRegistrationOtp(email) {
  await query('DELETE FROM registration_otps WHERE email = ?', [email]);
}

export async function createPasswordResetToken({ userId, tokenHash, expiresAt }) {
  await query(
    'DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL',
    [userId],
  );
  await query(
    `
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES (?, ?, ?)
    `,
    [userId, tokenHash, expiresAt],
  );
}

export async function findValidPasswordResetToken(tokenHash) {
  const rows = await query(
    `
      SELECT id, user_id, expires_at, used_at
      FROM password_reset_tokens
      WHERE token_hash = ?
      LIMIT 1
    `,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function markPasswordResetTokenUsed(id) {
  await query(
    'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?',
    [id],
  );
}
