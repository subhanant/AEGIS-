// AEGIS Authentication, Input Validation, JWT Cookie & Rate-Limiting Module

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const AUTH_COOKIE_NAME = 'aegis_session';
const CSRF_COOKIE_NAME = 'aegis_csrf';
const SESSION_IDLE_SECONDS = 30 * 60;
const BCRYPT_COST = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BLOOD_GROUPS = new Set(['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

function sanitizeText(value, maxLen = 200) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\x00-\x1f\x7f]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function isStrongPassword(password) {
  if (typeof password !== 'string') return false;
  return password.length >= 8 && password.length <= 128 && /[a-zA-Z]/.test(password) && /\d/.test(password);
}

function isValidPhone(phone) {
  if (!phone || !/^[+\d\s().-]{7,20}$/.test(phone)) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Validate and sanitize all sign-up fields cleanly for both client feedback and DB insertion.
 */
function validateSignupInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Request body must be a JSON object.', fieldErrors: {} };
  }

  const fieldErrors = {};
  const fullName = sanitizeText(raw.fullName, 100);
  const phone = sanitizeText(raw.phone, 24);
  const email = sanitizeText(raw.email, 120).toLowerCase();
  const password = typeof raw.password === 'string' ? raw.password : '';
  const confirmPassword = typeof raw.confirmPassword === 'string' ? raw.confirmPassword : '';
  const emergencyContactName = sanitizeText(raw.emergencyContactName, 100);
  const emergencyContactPhone = sanitizeText(raw.emergencyContactPhone, 24);
  const bloodGroup = sanitizeText(raw.bloodGroup, 16).toUpperCase();
  const medicalConditions = sanitizeText(raw.medicalConditions, 300);
  const homeAddress = sanitizeText(raw.homeAddress, 300);

  if (fullName.length < 2) {
    fieldErrors.fullName = 'Full name is required (at least 2 characters).';
  }
  if (!isValidPhone(phone)) {
    fieldErrors.phone = 'Enter a valid phone number (7 to 15 digits).';
  }
  if (!EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Enter a valid email address.';
  }
  if (!isStrongPassword(password)) {
    fieldErrors.password = 'Password must be at least 8 characters and include letters and numbers.';
  }
  if (confirmPassword !== password) {
    fieldErrors.confirmPassword = 'Passwords do not match.';
  }
  if (emergencyContactName.length < 2) {
    fieldErrors.emergencyContactName = 'Emergency contact name is required.';
  }
  if (!isValidPhone(emergencyContactPhone)) {
    fieldErrors.emergencyContactPhone = 'Enter a valid emergency contact phone number.';
  }
  if (bloodGroup && !BLOOD_GROUPS.has(bloodGroup)) {
    fieldErrors.bloodGroup = 'Select a valid blood group (e.g. O+, A-, AB+).';
  }

  const errorKeys = Object.keys(fieldErrors);
  if (errorKeys.length > 0) {
    return { valid: false, error: fieldErrors[errorKeys[0]], fieldErrors };
  }

  return {
    valid: true,
    data: {
      fullName,
      phone,
      email,
      password,
      emergencyContactName,
      emergencyContactPhone,
      bloodGroup,
      medicalConditions,
      homeAddress
    }
  };
}

function validateLoginInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Request body must be a JSON object.', fieldErrors: {} };
  }
  const fieldErrors = {};
  const email = sanitizeText(raw.email, 120).toLowerCase();
  const password = typeof raw.password === 'string' ? raw.password : '';

  if (!EMAIL_REGEX.test(email)) {
    fieldErrors.email = 'Enter a valid email address.';
  }
  if (!password) {
    fieldErrors.password = 'Password is required.';
  }

  const errorKeys = Object.keys(fieldErrors);
  if (errorKeys.length > 0) {
    return { valid: false, error: fieldErrors[errorKeys[0]], fieldErrors };
  }

  return { valid: true, data: { email, password } };
}

function validateProfileUpdateInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Request body must be a JSON object.', fieldErrors: {} };
  }

  const fieldErrors = {};
  const fullName = sanitizeText(raw.fullName, 100);
  const phone = sanitizeText(raw.phone, 24);
  const emergencyContactName = sanitizeText(raw.emergencyContactName, 100);
  const emergencyContactPhone = sanitizeText(raw.emergencyContactPhone, 24);
  const bloodGroup = sanitizeText(raw.bloodGroup, 16).toUpperCase();
  const medicalConditions = sanitizeText(raw.medicalConditions, 300);
  const homeAddress = sanitizeText(raw.homeAddress, 300);

  if (fullName.length < 2) {
    fieldErrors.fullName = 'Full name is required (at least 2 characters).';
  }
  if (!isValidPhone(phone)) {
    fieldErrors.phone = 'Enter a valid phone number (7 to 15 digits).';
  }
  if (emergencyContactName.length < 2) {
    fieldErrors.emergencyContactName = 'Emergency contact name is required.';
  }
  if (!isValidPhone(emergencyContactPhone)) {
    fieldErrors.emergencyContactPhone = 'Enter a valid emergency contact phone number.';
  }
  if (bloodGroup && !BLOOD_GROUPS.has(bloodGroup)) {
    fieldErrors.bloodGroup = 'Select a valid blood group.';
  }

  const errorKeys = Object.keys(fieldErrors);
  if (errorKeys.length > 0) {
    return { valid: false, error: fieldErrors[errorKeys[0]], fieldErrors };
  }

  return {
    valid: true,
    data: {
      fullName,
      phone,
      emergencyContactName,
      emergencyContactPhone,
      bloodGroup,
      medicalConditions,
      homeAddress
    }
  };
}

async function hashPassword(password) {
  return bcrypt.hash(String(password), BCRYPT_COST);
}

async function verifyPassword(password, hash) {
  if (!password || !hash) return false;
  return bcrypt.compare(String(password), String(hash));
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(str) {
  return Buffer.from(str, 'base64url').toString('utf8');
}

function signJwt(payload, secret, ttlSeconds = SESSION_IDLE_SECONDS) {
  if (!secret || String(secret).length < 16) {
    throw new Error('JWT_SECRET must be configured with at least 16 characters.');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const jti = payload.jti || crypto.randomBytes(12).toString('hex');
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify({ ...payload, jti, iat: nowSec, exp: nowSec + ttlSeconds }));
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${signature}`;
}

function verifyJwt(token, secret) {
  if (!token || !secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, body, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed.exp || parsed.exp < nowSec) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function buildAuthCookieHeader(token, { isSecure = false, maxAgeSeconds = SESSION_IDLE_SECONDS } = {}) {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function buildClearAuthCookieHeader({ isSecure = false } = {}) {
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function generateCsrfToken(secret) {
  const nonce = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', secret).update(`csrf:${nonce}`).digest('base64url');
  return `${nonce}.${sig}`;
}

function buildCsrfCookieHeader(token, { isSecure = false, sameSite = 'Lax', maxAgeSeconds = 2 * 60 * 60 } = {}) {
  const parts = [
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `SameSite=${sameSite}`,
    `Max-Age=${maxAgeSeconds}`
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function verifyCsrfToken({ cookieToken, headerToken, secret, requireCookieMatch = true } = {}) {
  if (!headerToken || typeof headerToken !== 'string' || !secret) return false;
  const parts = headerToken.split('.');
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(`csrf:${nonce}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  if (requireCookieMatch) {
    if (!cookieToken || typeof cookieToken !== 'string') return false;
    const cBuf = Buffer.from(cookieToken);
    const hBuf = Buffer.from(headerToken);
    if (cBuf.length !== hBuf.length || !crypto.timingSafeEqual(cBuf, hBuf)) {
      return false;
    }
  }

  return true;
}

/**
 * In-memory sliding-window rate limiter to protect login/signup routes against brute force.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, maxRequests = 12 } = {}) {
  const buckets = new Map();

  function check(key) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const entries = (buckets.get(key) || []).filter((ts) => ts > cutoff);

    if (entries.length >= maxRequests) {
      const oldest = entries[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      buckets.set(key, entries);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    entries.push(now);
    buckets.set(key, entries);

    if (buckets.size > 5000) {
      for (const [k, list] of buckets.entries()) {
        if (!list.some((ts) => ts > cutoff)) buckets.delete(k);
      }
    }

    return { allowed: true, remaining: maxRequests - entries.length, retryAfterSeconds: 0 };
  }

  return { check };
}

/**
 * Tracks failed login attempts separately per account and per IP address.
 * - Requires CAPTCHA after `captchaThreshold` failures (default 3).
 * - Locks both account/IP for `lockDurationMs` (default 15 minutes) at `maxAttempts` (default 5).
 * - Triggers admin security alert when rapid failures hit `alertThreshold` within `alertWindowMs`.
 */
function createLoginLockoutTracker({
  maxAttempts = 5,
  lockDurationMs = 15 * 60 * 1000,
  captchaThreshold = 3,
  alertThreshold = 8,
  alertWindowMs = 5 * 60 * 1000,
  alertCooldownMs = 15 * 60 * 1000
} = {}) {
  const records = new Map();
  const recentSpikes = new Map();
  const lastAlertSent = new Map();

  function readState(key, now) {
    const rec = records.get(key);
    if (!rec) return { count: 0, lockedUntil: 0, lastFailAt: 0 };
    if (rec.lockedUntil && now >= rec.lockedUntil) {
      records.delete(key);
      return { count: 0, lockedUntil: 0, lastFailAt: 0 };
    }
    if (!rec.lockedUntil && rec.lastFailAt && now - rec.lastFailAt > lockDurationMs) {
      records.delete(key);
      return { count: 0, lockedUntil: 0, lastFailAt: 0 };
    }
    return rec;
  }

  function keysFor(email, ip) {
    const out = [];
    if (email) out.push(`acct:${String(email).toLowerCase()}`);
    if (ip) out.push(`ip:${String(ip)}`);
    return out;
  }

  function getStatus(email, ip) {
    const now = Date.now();
    let maxCount = 0;
    let maxLockedUntil = 0;
    for (const k of keysFor(email, ip)) {
      const st = readState(k, now);
      if (st.count > maxCount) maxCount = st.count;
      if (st.lockedUntil > maxLockedUntil) maxLockedUntil = st.lockedUntil;
    }
    const locked = maxLockedUntil > now;
    const retryAfterSeconds = locked ? Math.max(1, Math.ceil((maxLockedUntil - now) / 1000)) : 0;
    return {
      locked,
      retryAfterSeconds,
      failedCount: maxCount,
      captchaRequired: locked || maxCount >= captchaThreshold
    };
  }

  function recordFailure(email, ip) {
    const now = Date.now();
    let maxCount = 0;
    let lockedUntil = 0;
    for (const k of keysFor(email, ip)) {
      const st = readState(k, now);
      const nextCount = st.count + 1;
      const nextLock = nextCount >= maxAttempts ? now + lockDurationMs : st.lockedUntil;
      records.set(k, { count: nextCount, lockedUntil: nextLock, lastFailAt: now });
      if (nextCount > maxCount) maxCount = nextCount;
      if (nextLock > lockedUntil) lockedUntil = nextLock;
    }

    // Track burst across short window for optional admin alert email
    const spikeKey = ip ? `spike:${ip}` : `spike:${email}`;
    const cutoff = now - alertWindowMs;
    const arr = (recentSpikes.get(spikeKey) || []).filter((ts) => ts > cutoff);
    arr.push(now);
    recentSpikes.set(spikeKey, arr);

    const lastSent = lastAlertSent.get(spikeKey) || 0;
    const shouldAlertAdmin = arr.length >= alertThreshold && (now - lastSent > alertCooldownMs);
    if (shouldAlertAdmin) {
      lastAlertSent.set(spikeKey, now);
    }

    // Bound memory usage
    if (records.size > 5000) {
      for (const [k] of records) readState(k, now);
    }

    const locked = lockedUntil > now;
    const retryAfterSeconds = locked ? Math.max(1, Math.ceil((lockedUntil - now) / 1000)) : 0;
    return {
      locked,
      retryAfterSeconds,
      failedCount: maxCount,
      attemptsRemaining: Math.max(0, maxAttempts - maxCount),
      captchaRequired: locked || maxCount >= captchaThreshold,
      shouldAlertAdmin,
      burstCount: arr.length
    };
  }

  function recordSuccess(email) {
    if (email) {
      records.delete(`acct:${String(email).toLowerCase()}`);
    }
  }

  return { getStatus, recordFailure, recordSuccess };
}

module.exports = {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  SESSION_IDLE_SECONDS,
  sanitizeText,
  isStrongPassword,
  validateSignupInput,
  validateLoginInput,
  validateProfileUpdateInput,
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  parseCookies,
  buildAuthCookieHeader,
  buildClearAuthCookieHeader,
  generateCsrfToken,
  buildCsrfCookieHeader,
  verifyCsrfToken,
  createRateLimiter,
  createLoginLockoutTracker
};
