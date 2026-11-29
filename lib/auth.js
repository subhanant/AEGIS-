// AEGIS Authentication, Input Validation, JWT Cookie & Rate-Limiting Module

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const AUTH_COOKIE_NAME = 'aegis_session';
const BCRYPT_COST = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BLOOD_GROUPS = new Set(['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

function sanitizeText(value, maxLen = 200) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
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
  if (password.length < 8 || password.length > 128) {
    fieldErrors.password = 'Password must be between 8 and 128 characters.';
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

function signJwt(payload, secret, ttlSeconds = 7 * 24 * 60 * 60) {
  if (!secret || String(secret).length < 16) {
    throw new Error('JWT_SECRET must be configured with at least 16 characters.');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify({ ...payload, iat: nowSec, exp: nowSec + ttlSeconds }));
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

function buildAuthCookieHeader(token, { isSecure = false, maxAgeSeconds = 7 * 24 * 60 * 60 } = {}) {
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

module.exports = {
  AUTH_COOKIE_NAME,
  sanitizeText,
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
  createRateLimiter
};
