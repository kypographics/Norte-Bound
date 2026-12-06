import test from 'node:test';
import assert from 'node:assert/strict';

import { getManilaDateString, getManilaDayOfWeek } from '../src/utils/manila.time.mjs';
import { createRateLimiter } from '../src/middlewares/rateLimit.mjs';
import { requireRole } from '../src/middlewares/auth.mjs';
import { toPgSql } from '../src/config/db.mjs';
import { invalidateCatalogCache } from '../src/services/recommendation.service.mjs';

function mockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    set(key, value) {
      headers[key] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('Manila time helper uses UTC+8 across UTC midnight boundary', () => {
  // 2026-12-06T16:30:00Z is 2026-12-07 00:30:00 Asia/Manila (Monday = 1)
  const utcSundayLate = new Date('2026-12-06T16:30:00.000Z');
  assert.equal(getManilaDateString(utcSundayLate), '2026-12-07');
  assert.equal(getManilaDayOfWeek(utcSundayLate), 1);

  // 2026-12-06T15:59:00Z is 2026-12-06 23:59:00 Asia/Manila (Sunday = 0)
  const utcSundayBeforeMidnightPht = new Date('2026-12-06T15:59:00.000Z');
  assert.equal(getManilaDateString(utcSundayBeforeMidnightPht), '2026-12-06');
  assert.equal(getManilaDayOfWeek(utcSundayBeforeMidnightPht), 0);
});

test('createRateLimiter blocks requests exceeding max with 429 and Retry-After', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
  const req = { ip: '203.0.113.10' };

  let passed = 0;
  const next = () => {
    passed += 1;
  };

  limiter(req, mockRes(), next);
  limiter(req, mockRes(), next);
  assert.equal(passed, 2);

  const blockedRes = mockRes();
  limiter(req, blockedRes, next);
  assert.equal(passed, 2);
  assert.equal(blockedRes.statusCode, 429);
  assert.equal(blockedRes.body?.error?.code, 'RATE_LIMIT_EXCEEDED');
  assert.ok(Number(blockedRes.headers['Retry-After']) >= 1);
});

test('requireRole enforces admin RBAC and rejects tourist with 403', () => {
  const guard = requireRole('admin');

  const unauthRes = mockRes();
  let nextCalled = false;
  guard({}, unauthRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(unauthRes.statusCode, 401);

  const touristRes = mockRes();
  guard({ user: { id: 2, role: 'tourist' } }, touristRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(touristRes.statusCode, 403);
  assert.equal(touristRes.body?.error?.code, 'FORBIDDEN');

  const adminRes = mockRes();
  guard({ user: { id: 1, role: 'admin' } }, adminRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test('toPgSql converts ? placeholders outside single quotes only', () => {
  const sql = "SELECT * FROM destinations WHERE name = '?' AND lgu_code = ? AND id = ?";
  assert.equal(
    toPgSql(sql),
    "SELECT * FROM destinations WHERE name = '?' AND lgu_code = $1 AND id = $2",
  );
});

test('invalidateCatalogCache is callable without throwing', () => {
  assert.doesNotThrow(() => invalidateCatalogCache());
});
