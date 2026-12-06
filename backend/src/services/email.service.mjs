import nodemailer from 'nodemailer';
import { env } from '../config/env.mjs';

let cachedTransporter = null;

function getSmtpTransporter() {
  if (!env.SMTP_USER || !env.SMTP_PASS) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST || 'smtp.gmail.com',
      port: env.SMTP_PORT || 465,
      secure: (env.SMTP_PORT || 465) === 465,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

function getFromAddress() {
  if (env.EMAIL_FROM) return env.EMAIL_FROM;
  if (env.SMTP_USER) return `NORTE BOUND <${env.SMTP_USER}>`;
  return 'NORTE BOUND <no-reply@nortebound.ph>';
}

function parseSender(rawFrom) {
  const match = String(rawFrom).match(/^(.*)<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim() || 'NORTE BOUND', email: match[2].trim() };
  }
  return { name: 'NORTE BOUND', email: String(rawFrom).trim() };
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendEmail({ to, subject, text, html, devPreview }) {
  if (env.EMAIL_WEBHOOK_URL) {
    const res = await fetch(env.EMAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify({
        secret: env.EMAIL_WEBHOOK_SECRET || '',
        to,
        subject,
        text,
        html,
        name: 'NORTE BOUND',
      }),
      signal: AbortSignal.timeout(15000),
    });
    const raw = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!res.ok || parsed?.ok === false) {
      throw new Error(
        `Webhook email delivery failed (${res.status}): ${parsed?.error || raw.slice(0, 200)}`,
      );
    }
    return { provider: 'webhook' };
  }

  if (env.BREVO_API_KEY) {
    const sender = parseSender(getFromAddress());
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Brevo email delivery failed (${res.status}): ${errBody}`);
    }
    return { provider: 'brevo' };
  }

  if (env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: getFromAddress(),
        to: [to],
        subject,
        text,
        html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Resend email delivery failed (${res.status}): ${errBody}`);
    }
    return { provider: 'resend' };
  }

  const transporter = getSmtpTransporter();
  if (transporter) {
    await transporter.sendMail({
      from: getFromAddress(),
      to,
      subject,
      text,
      html,
    });
    return { provider: 'smtp' };
  }

  if (env.NODE_ENV !== 'production') {
    console.log(`[email:dev-preview] To: ${to} | Subject: ${subject} | ${devPreview}`);
    return { provider: 'console-dev' };
  }

  const err = new Error(
    'Email delivery is not configured on the server. Set BREVO_API_KEY (recommended on Render), RESEND_API_KEY, or SMTP credentials.',
  );
  err.statusCode = 503;
  err.code = 'EMAIL_NOT_CONFIGURED';
  throw err;
}

export async function sendRegistrationOtpEmail({ to, fullName, otp }) {
  const safeName = escapeHtml(fullName);
  const safeOtp = escapeHtml(otp);
  const subject = `${otp} is your NORTE BOUND verification code`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Your NORTE BOUND email verification code is: ${otp}`,
    '',
    'This code expires in 10 minutes. If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#F5E6D3;padding:32px 16px;color:#092008;">
      <div style="max-width:480px;margin:0 auto;background:#FAF4EC;border:1px solid rgba(9,32,8,0.12);border-radius:20px;padding:28px;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(9,32,8,0.6);">NORTE BOUND · ILOCOS NORTE</p>
        <h1 style="margin:0 0 12px;font-size:22px;letter-spacing:-0.02em;">Verify your email</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:rgba(9,32,8,0.78);">
          Hi ${safeName}, enter this 6-digit code in the NORTE BOUND app to complete your traveler account:
        </p>
        <div style="background:#092008;color:#FAF4EC;border-radius:14px;padding:18px;text-align:center;font-size:32px;font-weight:700;letter-spacing:0.22em;font-variant-numeric:tabular-nums;">
          ${safeOtp}
        </div>
        <p style="margin:18px 0 0;font-size:12px;color:rgba(9,32,8,0.6);">
          This code expires in 10 minutes. If you didn't request this, ignore this message.
        </p>
      </div>
    </div>
  `;

  return sendEmail({ to, subject, text, html, devPreview: `OTP=${otp}` });
}

export async function sendPasswordResetEmail({ to, fullName, resetUrl }) {
  const safeName = escapeHtml(fullName || 'Traveler');
  const safeUrl = escapeHtml(resetUrl);
  const subject = 'Reset your NORTE BOUND password';
  const text = [
    `Hi ${fullName || 'Traveler'},`,
    '',
    'We received a request to reset your NORTE BOUND password.',
    `Open this link within 30 minutes to choose a new password: ${resetUrl}`,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#F5E6D3;padding:32px 16px;color:#092008;">
      <div style="max-width:480px;margin:0 auto;background:#FAF4EC;border:1px solid rgba(9,32,8,0.12);border-radius:20px;padding:28px;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(9,32,8,0.6);">NORTE BOUND · ILOCOS NORTE</p>
        <h1 style="margin:0 0 12px;font-size:22px;letter-spacing:-0.02em;">Reset your password</h1>
        <p style="margin:0 0 22px;font-size:14px;line-height:1.5;color:rgba(9,32,8,0.78);">
          Hi ${safeName}, tap the button below to verify your email and set a new password. This link expires in 30 minutes.
        </p>
        <div style="text-align:center;margin:0 0 22px;">
          <a href="${safeUrl}" style="display:inline-block;background:#E27D5A;color:#FAF4EC;text-decoration:none;font-weight:700;font-size:14px;padding:13px 26px;border-radius:999px;">
            Reset Password
          </a>
        </div>
        <p style="margin:0 0 8px;font-size:12px;color:rgba(9,32,8,0.6);word-break:break-all;">
          Or paste this link into your browser:<br />${safeUrl}
        </p>
        <p style="margin:14px 0 0;font-size:12px;color:rgba(9,32,8,0.6);">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    </div>
  `;

  return sendEmail({ to, subject, text, html, devPreview: `RESET_URL=${resetUrl}` });
}
