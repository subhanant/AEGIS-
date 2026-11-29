// AEGIS – Backend Server & Real-Time SOS Email Notification API
// Zero external dependencies (Node.js built-ins only)

const http = require('http');
const tls = require('tls');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const {
  initDatabase,
  toPublicUser,
  createUser,
  findUserByEmail,
  findUserById,
  updateUserProfile,
  saveSosEvent,
  listSosEventsByUser,
  listAllSosEvents,
  createSession,
  findSessionByJti,
  touchSession,
  revokeSession
} = require('./lib/db');

const {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  SESSION_IDLE_SECONDS,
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
} = require('./lib/auth');

const ROOT_DIR = __dirname;
const LOGS_DIR = path.join(ROOT_DIR, 'logs');
const SOS_LOG_FILE = path.join(LOGS_DIR, 'sos-events.jsonl');
const FAILED_LOGIN_LOG_FILE = path.join(LOGS_DIR, 'failed-logins.jsonl');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg'
};

const BLOCKED_FILES = new Set([
  '.env',
  '.env.example',
  '.gitignore',
  'package.json',
  'package-lock.json',
  'capacitor.config.json',
  'render.yaml',
  'dockerfile',
  '.dockerignore',
  'readme.md',
  'server.js',
  'start-server.ps1',
  'start-tunnel.ps1',
  'resqindia.zip'
]);

function loadEnvFile(envPath = path.join(ROOT_DIR, '.env'), { override = false } = {}) {
  const parsed = {};
  if (!fs.existsSync(envPath)) return parsed;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const key = match[1];
    let val = match[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    parsed[key] = val;
    if (override || !process.env[key]) {
      process.env[key] = val;
    }
  }
  return parsed;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value, maxLen = 200) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function generateAlertId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `AEGIS-${ts}-${rand}`;
}

function appendSosLog(entry) {
  try {
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }
    fs.appendFileSync(SOS_LOG_FILE, JSON.stringify(entry) + '\n', 'utf8');
  } catch (err) {
    console.error('Failed to write SOS log:', err.message);
  }
}

function parseCoordinate(val, min, max) {
  if (val === null || val === undefined || val === '' || val === 'N/A') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num.toFixed(6);
}

function validateSosPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const eventType = raw.eventType === 'location_update' ? 'location_update' : 'initial';
  const clientUserId = cleanText(raw.clientUserId, 80) || 'anonymous-device';
  const idempotencyKey = cleanText(raw.idempotencyKey, 100) || null;
  const parentAlertId = cleanText(raw.parentAlertId, 64) || null;

  const userObj = (raw.user && typeof raw.user === 'object') ? raw.user : {};
  const userName = cleanText(userObj.name || raw.userName, 100) || 'Not provided';
  const userEmail = cleanText(userObj.email || raw.userEmail, 120) || 'Not provided';
  const userPhone = cleanText(userObj.phone || raw.userPhone, 40) || 'Not provided';
  const emergencyContactName = cleanText(userObj.emergencyContactName, 100) || 'Not provided';
  const emergencyContactPhone = cleanText(userObj.emergencyContactPhone, 40) || 'Not provided';
  const bloodGroup = cleanText(userObj.bloodGroup, 16) || '';
  const medicalConditions = cleanText(userObj.medicalConditions, 300) || '';
  const homeAddress = cleanText(userObj.homeAddress, 300) || '';

  const locObj = (raw.location && typeof raw.location === 'object') ? raw.location : raw;
  const latitude = parseCoordinate(locObj.latitude ?? raw.latitude, -90, 90);
  const longitude = parseCoordinate(locObj.longitude ?? raw.longitude, -180, 180);
  const hasCoordinates = Boolean(latitude !== null && longitude !== null);

  let accuracy = null;
  const rawAcc = locObj.accuracy ?? raw.accuracy ?? raw.gps_accuracy;
  if (rawAcc !== null && rawAcc !== undefined && rawAcc !== '' && rawAcc !== 'N/A') {
    const accNum = Number(String(rawAcc).replace(/[^0-9.]/g, ''));
    if (Number.isFinite(accNum) && accNum >= 0) {
      accuracy = `±${Math.round(accNum)}m`;
    }
  }

  const mapsLink = hasCoordinates
    ? `https://www.google.com/maps?q=${latitude},${longitude}`
    : null;
  const locationStatus = hasCoordinates
    ? 'GPS coordinates attached'
    : (cleanText(locObj.status || raw.locationStatus, 100) || 'Not available');

  const clientTimestamp = cleanText(raw.timestamp || raw.alert_timestamp, 80);
  const clientLocalDate = cleanText(raw.localDate, 20);
  const clientLocalTime = cleanText(raw.localTime, 20);
  const clientTimezone = cleanText(raw.timezone, 60);
  const now = new Date();
  const serverIsoTime = now.toISOString();
  const utcParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(now).reduce((acc, p) => {
    acc[p.type] = p.value;
    return acc;
  }, {});
  const formattedDate = clientLocalDate || `${utcParts.year}-${utcParts.month}-${utcParts.day}`;
  const formattedTime = clientLocalTime || `${utcParts.hour}:${utcParts.minute}:${utcParts.second}`;
  const formattedTimezone = clientTimezone || 'UTC';
  const displayTime = `${formattedDate} ${formattedTime} ${formattedTimezone}`;

  return {
    valid: true,
    data: {
      eventType,
      clientUserId,
      idempotencyKey,
      parentAlertId,
      user: {
        name: userName,
        email: userEmail,
        phone: userPhone,
        emergencyContactName,
        emergencyContactPhone,
        bloodGroup,
        medicalConditions,
        homeAddress
      },
      location: {
        available: hasCoordinates,
        status: locationStatus,
        latitude: latitude || 'Not available',
        longitude: longitude || 'Not available',
        accuracy: accuracy || 'N/A',
        mapsLink
      },
      clientTimestamp,
      formattedDate,
      formattedTime,
      formattedTimezone,
      serverIsoTime,
      displayTime
    }
  };
}

function buildEmergencyEmail(alertId, data) {
  const isUpdate = data.eventType === 'location_update';
  const subject = isUpdate
    ? `🚨 EMERGENCY ALERT: Updated GPS Location – ${data.user.name}`
    : `🚨 EMERGENCY ALERT: Help Requested – ${data.user.name}`;

  const statusText = isUpdate ? 'SOS ACTIVE – LOCATION UPDATED' : 'SOS ACTIVATED';
  const locText = data.location.available
    ? `${data.location.latitude}, ${data.location.longitude}`
    : data.location.status;
  const mapsHtml = data.location.mapsLink
    ? `<a href="${escapeHtml(data.location.mapsLink)}" style="display:inline-block;padding:12px 20px;background:#dc2626;color:#ffffff;text-decoration:none;font-weight:700;border-radius:8px;font-size:14px;">Open Live Location in Google Maps</a><div style="margin-top:8px;font-size:12px;color:#475569;word-break:break-all;">${escapeHtml(data.location.mapsLink)}</div>`
    : `<span style="color:#b91c1c;font-weight:600;">Not available — contact user immediately</span>`;

  const optionalRowsHtml = [
    data.user.bloodGroup ? `<tr><td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Blood Group</td><td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#be123c;">${escapeHtml(data.user.bloodGroup)}</td></tr>` : '',
    data.user.medicalConditions ? `<tr><td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Medical Conditions / Allergies</td><td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.medicalConditions)}</td></tr>` : '',
    data.user.homeAddress ? `<tr><td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Home Address</td><td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.homeAddress)}</td></tr>` : ''
  ].join('');

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #fecdd3;border-radius:14px;overflow:hidden;box-shadow:0 10px 25px rgba(15,23,42,0.08);">
    <div style="background:linear-gradient(135deg,#dc2626,#be123c);padding:20px 24px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">AEGIS – Advanced Emergency Guardian &amp; Intelligent Safety</div>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">🚨 ${escapeHtml(statusText)}</h1>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 18px;font-size:15px;line-height:1.5;color:#1e293b;">
        An emergency SOS alert was triggered by <strong>${escapeHtml(data.user.name)}</strong>. Please review their profile, emergency contact, and location details below and respond immediately.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;width:42%;font-weight:600;">Emergency Status</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#dc2626;font-weight:800;">${escapeHtml(statusText)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Unique SOS Alert ID</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:700;">${escapeHtml(alertId)}${data.parentAlertId ? ` (Ref: ${escapeHtml(data.parentAlertId)})` : ''}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Date &amp; Time</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.displayTime)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Full Name</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;">${escapeHtml(data.user.name)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Phone Number</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.phone)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Email Address</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.email)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Emergency Contact</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.emergencyContactName)} (${escapeHtml(data.user.emergencyContactPhone)})</td>
        </tr>
        ${optionalRowsHtml}
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">GPS Coordinates</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:700;">${escapeHtml(locText)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Location Accuracy</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.location.accuracy)}</td>
        </tr>
      </table>
      <div style="text-align:center;padding:14px;background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;">
        ${mapsHtml}
      </div>
    </div>
    <div style="padding:14px 24px;background:#f1f5f9;font-size:12px;color:#64748b;text-align:center;">
      AEGIS Automated Emergency Dispatch • ${escapeHtml(data.serverIsoTime)}
    </div>
  </div>
</body>
</html>`;

  const textLines = [
    `🚨 ${statusText}`,
    `========================================`,
    `Emergency Status  : ${statusText}`,
    `Unique SOS ID     : ${alertId}${data.parentAlertId ? ` (Ref: ${data.parentAlertId})` : ''}`,
    `Date              : ${data.formattedDate}`,
    `Time              : ${data.formattedTime} (${data.formattedTimezone})`,
    `Full Name         : ${data.user.name}`,
    `Phone             : ${data.user.phone}`,
    `Email             : ${data.user.email}`,
    `Emergency Contact : ${data.user.emergencyContactName} (${data.user.emergencyContactPhone})`
  ];
  if (data.user.bloodGroup) textLines.push(`Blood Group       : ${data.user.bloodGroup}`);
  if (data.user.medicalConditions) textLines.push(`Medical Info      : ${data.user.medicalConditions}`);
  if (data.user.homeAddress) textLines.push(`Home Address      : ${data.user.homeAddress}`);
  textLines.push(
    `GPS Latitude      : ${data.location.latitude}`,
    `GPS Longitude     : ${data.location.longitude}`,
    `Location Accuracy : ${data.location.accuracy}`,
    `Google Maps Link  : ${data.location.mapsLink || 'Not available'}`,
    `========================================`,
    `Sent automatically by AEGIS Emergency System`
  );
  const text = textLines.join('\n');

  return { subject, html, text };
}

async function sendViaResend({ apiKey, fromEmail, toEmail, subject, html, text, endpointUrl, timeoutMs = 2600, maxRetries = 2 }) {
  const url = endpointUrl || 'https://api.resend.com/emails';
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [toEmail],
          subject,
          html,
          text
        }),
        signal: controller.signal
      });

      const body = await response.json().catch(() => ({}));
      if (response.ok && body && body.id) {
        return { ok: true, status: response.status, providerMessageId: body.id, attempts: attempt };
      }

      lastError = new Error(body?.message || body?.error?.message || `Provider returned HTTP ${response.status}`);
      // Do not retry permanent 4xx validation/auth errors (except 429)
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        return { ok: false, status: response.status, error: lastError.message, attempts: attempt };
      }
    } catch (err) {
      lastError = err.name === 'AbortError'
        ? new Error(`Provider request timed out after ${timeoutMs}ms`)
        : err;
    } finally {
      clearTimeout(timer);
    }

    if (attempt < maxRetries) {
      await new Promise(r => setTimeout(r, 150));
    }
  }

  return { ok: false, status: 502, error: lastError ? lastError.message : 'Email provider failed', attempts: maxRetries };
}

function sendViaSmtp({ host = 'smtp.gmail.com', port = 465, user, pass, fromEmail, toEmail, subject, html, text, timeoutMs = 8000, rejectUnauthorized = true }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      resolve(res);
    };

    const socket = tls.connect({ host, port, servername: host, rejectUnauthorized });
    socket.setTimeout(timeoutMs);

    let buffer = '';
    const queue = [];
    let currentResolve = null;

    function nextResponse() {
      return new Promise((resFn, rejFn) => {
        if (queue.length > 0) return resFn(queue.shift());
        currentResolve = { resFn, rejFn };
      });
    }

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r\n/);
      buffer = lines.pop() || '';

      let multiline = [];
      for (const line of lines) {
        if (!line) continue;
        multiline.push(line);
        if (/^\d{3} /.test(line)) {
          const code = Number(line.slice(0, 3));
          const msg = multiline.join('\n');
          multiline = [];
          if (currentResolve) {
            const { resFn } = currentResolve;
            currentResolve = null;
            resFn({ code, msg });
          } else {
            queue.push({ code, msg });
          }
        }
      }
    });

    socket.on('timeout', () => finish({ ok: false, status: 502, error: `SMTP timed out after ${timeoutMs}ms`, attempts: 1 }));
    socket.on('error', (err) => finish({ ok: false, status: 502, error: err.message, attempts: 1 }));

    function sendCmd(cmd) {
      socket.write(cmd + '\r\n');
      return nextResponse();
    }

    (async () => {
      try {
        const greet = await nextResponse();
        if (greet.code !== 220) return finish({ ok: false, status: 502, error: `SMTP greeting ${greet.code}`, attempts: 1 });

        const ehlo = await sendCmd('EHLO aegis.local');
        if (ehlo.code !== 250) return finish({ ok: false, status: 502, error: `EHLO failed: ${ehlo.msg}`, attempts: 1 });

        const authToken = Buffer.from(`\0${user}\0${pass}`, 'utf8').toString('base64');
        const auth = await sendCmd(`AUTH PLAIN ${authToken}`);
        if (auth.code !== 235) return finish({ ok: false, status: 401, error: `SMTP auth failed: ${auth.msg}`, attempts: 1 });

        const fromAddrMatch = fromEmail.match(/<([^>]+)>/);
        const envelopeFrom = fromAddrMatch ? fromAddrMatch[1] : user;
        const mailFrom = await sendCmd(`MAIL FROM:<${envelopeFrom}>`);
        if (mailFrom.code !== 250) return finish({ ok: false, status: 502, error: `MAIL FROM failed: ${mailFrom.msg}`, attempts: 1 });

        const rcpt = await sendCmd(`RCPT TO:<${toEmail}>`);
        if (rcpt.code !== 250 && rcpt.code !== 251) return finish({ ok: false, status: 502, error: `RCPT TO failed: ${rcpt.msg}`, attempts: 1 });

        const dataStart = await sendCmd('DATA');
        if (dataStart.code !== 354) return finish({ ok: false, status: 502, error: `DATA failed: ${dataStart.msg}`, attempts: 1 });

        const boundary = `----AEGIS_${crypto.randomBytes(8).toString('hex')}`;
        const mimeHeaders = [
          `From: ${fromEmail || user}`,
          `To: <${toEmail}>`,
          `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
          `MIME-Version: 1.0`,
          `Content-Type: multipart/alternative; boundary="${boundary}"`,
          ``,
          `--${boundary}`,
          `Content-Type: text/plain; charset=utf-8`,
          `Content-Transfer-Encoding: base64`,
          ``,
          Buffer.from(text, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n'),
          ``,
          `--${boundary}`,
          `Content-Type: text/html; charset=utf-8`,
          `Content-Transfer-Encoding: base64`,
          ``,
          Buffer.from(html, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n'),
          ``,
          `--${boundary}--`
        ].join('\r\n');

        const stuffed = mimeHeaders.replace(/\r\n\./g, '\r\n..');
        socket.write(stuffed + '\r\n.\r\n');
        const sentRes = await nextResponse();
        try { socket.write('QUIT\r\n'); } catch {}

        if (sentRes.code === 250) {
          return finish({ ok: true, status: 200, providerMessageId: sentRes.msg, attempts: 1 });
        }
        return finish({ ok: false, status: 502, error: `SMTP send failed: ${sentRes.msg}`, attempts: 1 });
      } catch (err) {
        return finish({ ok: false, status: 502, error: err.message, attempts: 1 });
      }
    })();
  });
}

async function sendViaEmailJS({ serviceId, templateId, publicKey, privateKey, toEmail, subject, text, html, alertId, data, endpointUrl, timeoutMs = 3500 }) {
  const url = endpointUrl || 'https://api.emailjs.com/api/v1.0/email/send';
  const payload = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    template_params: {
      to_email: toEmail,
      subject,
      alert_id: alertId,
      emergency_status: data.eventType === 'location_update' ? 'SOS ACTIVE – LOCATION UPDATED' : 'SOS ACTIVATED',
      date: data.formattedDate,
      time: `${data.formattedTime} ${data.formattedTimezone}`,
      date_time: data.displayTime,
      user_name: data.user.name,
      user_email: data.user.email,
      user_phone: data.user.phone,
      latitude: data.location.latitude,
      longitude: data.location.longitude,
      accuracy: data.location.accuracy,
      maps_link: data.location.mapsLink || data.location.status,
      location_status: data.location.status,
      message: text,
      message_html: html
    }
  };
  if (privateKey) {
    payload.accessToken = privateKey;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const rawText = await response.text().catch(() => '');
    if (response.ok) {
      return { ok: true, status: response.status, providerMessageId: `ejs_${alertId}`, attempts: 1 };
    }
    return { ok: false, status: response.status || 502, error: rawText || `EmailJS returned HTTP ${response.status}`, attempts: 1 };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err.name === 'AbortError' ? `EmailJS timed out after ${timeoutMs}ms` : err.message,
      attempts: 1
    };
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaFormspree({ endpointUrl, toEmail, subject, text, alertId, data, timeoutMs = 3500 }) {
  const payload = {
    _subject: subject,
    to_email: toEmail,
    alert_id: alertId,
    emergency_status: data.eventType === 'location_update' ? 'SOS ACTIVE – LOCATION UPDATED' : 'SOS ACTIVATED',
    date: data.formattedDate,
    time: `${data.formattedTime} ${data.formattedTimezone}`,
    user_name: data.user.name,
    user_email: data.user.email,
    user_phone: data.user.phone,
    latitude: data.location.latitude,
    longitude: data.location.longitude,
    location_accuracy: data.location.accuracy,
    maps_link: data.location.mapsLink || data.location.status,
    message: text
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok && (body.ok === true || response.status === 200)) {
      return { ok: true, status: response.status, providerMessageId: `fspr_${alertId}`, attempts: 1 };
    }
    const errMsg = body?.error || (Array.isArray(body?.errors) ? body.errors.map(e => e.message).join(', ') : '') || `Formspree returned HTTP ${response.status}`;
    return { ok: false, status: response.status || 502, error: errMsg, attempts: 1 };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err.name === 'AbortError' ? `Formspree timed out after ${timeoutMs}ms` : err.message,
      attempts: 1
    };
  } finally {
    clearTimeout(timer);
  }
}

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function appendFailedLoginLog(entry) {
  try {
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }
    fs.appendFileSync(FAILED_LOGIN_LOG_FILE, JSON.stringify(entry) + '\n', 'utf8');
  } catch (err) {
    console.error('Failed to write failed-login log:', err.message);
  }
}

async function verifyTurnstileToken({ secretKey, token, remoteIp, endpointUrl }) {
  if (!secretKey || !token) return false;
  const url = endpointUrl || 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const form = new URLSearchParams({
      secret: String(secretKey),
      response: String(token),
      remoteip: String(remoteIp || '')
    });
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    return Boolean(res.ok && data.success);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function buildSecurityHeaders(req) {
  const headers = {
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' https://unpkg.com https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://challenges.cloudflare.com https://unpkg.com https://fonts.googleapis.com https://fonts.gstatic.com",
      "frame-src 'self' https://challenges.cloudflare.com",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self), microphone=(), camera=()'
  };
  if (isHttpsRequest(req)) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

function sendJson(res, statusCode, data, extraHeaders = {}, req = null) {
  const json = JSON.stringify(data);
  res.writeHead(statusCode, {
    ...(req ? buildSecurityHeaders(req) : {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    }),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(json),
    ...extraHeaders
  });
  res.end(json);
}

function resolveCorsHeaders(req, options = {}) {
  const origin = req.headers.origin;
  if (!origin) return {};

  const defaultAllowed = new Set([
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    'http://127.0.0.1',
    'http://localhost:5500',
    'http://127.0.0.1:5500'
  ]);
  for (const raw of [
    options.corsAllowedOrigins,
    process.env.CORS_ALLOWED_ORIGINS,
    process.env.PUBLIC_URL,
    process.env.API_BASE_URL
  ]) {
    if (!raw) continue;
    for (const entry of String(raw).split(',')) {
      const cleaned = entry.trim().replace(/\/+$/, '');
      if (cleaned) defaultAllowed.add(cleaned);
    }
  }

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const isTryCloudflare = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(normalizedOrigin);
  if (!defaultAllowed.has(normalizedOrigin) && !isTryCloudflare) {
    return {};
  }

  return {
    'Access-Control-Allow-Origin': normalizedOrigin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-AEGIS-Client, X-CSRF-Token',
    'Vary': 'Origin'
  };
}

function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  const xff = req.headers['x-forwarded-for'];
  const raw = cfIp || (typeof xff === 'string' ? xff.split(',')[0] : '') || req.socket?.remoteAddress || 'unknown';
  return String(raw).trim();
}

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return proto.includes('https') || Boolean(req.socket?.encrypted);
}

function createAppServer(options = {}) {
  loadEnvFile();

  const dbPath = options.dbPath ?? process.env.DATABASE_URL ?? path.join(ROOT_DIR, 'data', 'aegis.db');
  const db = initDatabase(dbPath);
  const recentInitialSos = new Map();
  const userCooldownMap = new Map();
  const DEDUPE_WINDOW_MS = options.dedupeWindowMs ?? 4000;
  const SOS_COOLDOWN_MS = options.sosCooldownMs ?? 10000;
  const SESSION_IDLE_MS = options.sessionIdleMs ?? SESSION_IDLE_SECONDS * 1000;
  const SESSION_IDLE_SEC = Math.max(1, Math.ceil(SESSION_IDLE_MS / 1000));

  const apiLimiter = createRateLimiter({ windowMs: 60 * 1000, maxRequests: options.apiRateLimitMax ?? 100 });
  const signupLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: options.signupRateLimitMax ?? 8 });
  const loginLockout = createLoginLockoutTracker({
    maxAttempts: options.loginMaxAttempts ?? options.loginRateLimitMax ?? 5,
    lockDurationMs: options.loginLockMs ?? 15 * 60 * 1000,
    captchaThreshold: options.loginCaptchaThreshold ?? 3,
    alertThreshold: options.loginAlertThreshold ?? 8
  });

  function getJwtSecret() {
    const secret = (options.jwtSecret ?? process.env.JWT_SECRET ?? '').trim();
    if (!secret || secret.length < 16) {
      throw new Error('JWT_SECRET must be set in .env (at least 16 characters).');
    }
    return secret;
  }

  function extractAuthToken(req) {
    const cookies = parseCookies(req.headers.cookie || '');
    let token = cookies[AUTH_COOKIE_NAME];
    if (!token && typeof req.headers.authorization === 'string') {
      const m = req.headers.authorization.match(/^Bearer\s+(.+)$/i);
      if (m) token = m[1].trim();
    }
    return token || null;
  }

  function buildSessionCookie(req, token) {
    const isSecure = isHttpsRequest(req);
    const isCrossOriginHttps = isSecure && Boolean(req.headers.origin) && !String(req.headers.origin).includes(String(req.headers.host || ''));
    const base = buildAuthCookieHeader(token, { isSecure, maxAgeSeconds: SESSION_IDLE_SEC });
    return isCrossOriginHttps ? base.replace('SameSite=Lax', 'SameSite=None') : base;
  }

  function issueUserSession(req, user) {
    const now = Date.now();
    const jti = crypto.randomBytes(16).toString('hex');
    createSession(db, {
      jti,
      userId: user.id,
      lastActivityAt: now,
      expiresAt: now + SESSION_IDLE_MS
    });
    const token = signJwt({ sub: user.id, email: user.email, jti }, getJwtSecret(), SESSION_IDLE_SEC);
    return { token, cookie: buildSessionCookie(req, token) };
  }

  function getAuthenticatedSession(req) {
    const token = extractAuthToken(req);
    if (!token) return null;
    const payload = verifyJwt(token, getJwtSecret());
    if (!payload || !payload.sub || !payload.jti) return null;

    const session = findSessionByJti(db, payload.jti);
    const now = Date.now();
    if (!session || session.revoked || now > session.expires_at || (now - session.last_activity_at > SESSION_IDLE_MS)) {
      if (session && !session.revoked) revokeSession(db, payload.jti);
      return null;
    }

    const user = findUserById(db, payload.sub);
    if (!user) return null;

    // Sliding 30-minute idle expiration refresh
    touchSession(db, payload.jti, now, now + SESSION_IDLE_MS);
    const refreshedJwt = signJwt({ sub: user.id, email: user.email, jti: payload.jti }, getJwtSecret(), SESSION_IDLE_SEC);
    return {
      user,
      jti: payload.jti,
      refreshedCookie: req.headers['x-aegis-client'] === 'capacitor' ? null : buildSessionCookie(req, refreshedJwt)
    };
  }

  function getAuthenticatedUser(req) {
    const auth = getAuthenticatedSession(req);
    return auth ? auth.user : null;
  }

  function validateCsrfForRequest(req) {
    const cookies = parseCookies(req.headers.cookie || '');
    const hasBearer = typeof req.headers.authorization === 'string' && /^Bearer\s+\S+/i.test(req.headers.authorization);
    // Explicit Bearer-authenticated API requests without ambient session cookies are immune to CSRF
    if (hasBearer && !cookies[AUTH_COOKIE_NAME]) {
      return true;
    }
    // Native Capacitor login/signup calls before any browser cookies exist
    if (req.headers['x-aegis-client'] === 'capacitor' && !cookies[AUTH_COOKIE_NAME] && !req.headers.cookie) {
      return true;
    }
    return verifyCsrfToken({
      cookieToken: cookies[CSRF_COOKIE_NAME],
      headerToken: req.headers['x-csrf-token'],
      secret: getJwtSecret(),
      requireCookieMatch: true
    });
  }

  async function sendSecurityBurstAlert({ ip, email, burstCount }) {
    try {
      const recipientEmail = (options.recipientEmail || process.env.ADMIN_EMAIL || process.env.SOS_RECIPIENT_EMAIL || '').trim();
      const resendApiKey = (options.resendApiKey ?? process.env.RESEND_API_KEY ?? '').trim();
      const fromEmail = (options.fromEmail ?? process.env.SOS_FROM_EMAIL ?? '').trim() || 'AEGIS Security <onboarding@resend.dev>';
      const resendEndpoint = options.resendEndpoint || process.env.RESEND_ENDPOINT || 'https://api.resend.com/emails';
      if (!recipientEmail || !resendApiKey) return;
      const nowIso = new Date().toISOString();
      await sendViaResend({
        apiKey: resendApiKey,
        fromEmail,
        toEmail: recipientEmail,
        subject: `[AEGIS SECURITY ALERT] ${burstCount} failed logins detected`,
        html: `<div style="font-family:sans-serif;padding:16px"><h2>Repeated Failed Login Alert</h2><p><strong>IP:</strong> ${escapeHtml(ip)}</p><p><strong>Target Email:</strong> ${escapeHtml(email || 'unknown')}</p><p><strong>Attempts in 5 min:</strong> ${burstCount}</p><p><strong>Time (UTC):</strong> ${nowIso}</p></div>`,
        text: `AEGIS SECURITY ALERT\nIP: ${ip}\nEmail: ${email || 'unknown'}\nAttempts (5m): ${burstCount}\nTime: ${nowIso}`,
        endpointUrl: resendEndpoint,
        timeoutMs: 4000,
        maxRetries: 1
      });
    } catch { /* best-effort background alert */ }
  }

  const server = http.createServer(async (req, res) => {
    const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || 'localhost:5500').split(',')[0].trim();
    const rawProto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim().toLowerCase();
    const isLocalLoopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(rawHost);

    // Force HTTPS everywhere behind reverse proxies / when FORCE_HTTPS=true (except local loopback tests)
    const shouldForceHttps =
      !isHttpsRequest(req) &&
      ((req.headers['x-forwarded-proto'] && rawProto === 'http' && !isLocalLoopback) ||
       (process.env.FORCE_HTTPS === 'true' && !isLocalLoopback));
    if (shouldForceHttps) {
      res.writeHead(301, {
        Location: `https://${rawHost}${req.url}`,
        'Cache-Control': 'no-store'
      });
      return res.end();
    }

    const reqOrigin = (process.env.PUBLIC_URL || `${rawProto}://${rawHost}`).replace(/\/+$/, '');
    const reqUrl = new URL(req.url, reqOrigin);
    const pathname = reqUrl.pathname;
    const corsHeaders = resolveCorsHeaders(req, options);
    const clientIp = getClientIp(req);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...buildSecurityHeaders(req), ...corsHeaders, 'Content-Length': 0 });
      return res.end();
    }

    const sendApiJson = (statusCode, data, extraHeaders = {}) =>
      sendJson(res, statusCode, data, { ...corsHeaders, ...extraHeaders }, req);

    try {
      // Global rate limiting across all API endpoints (default 100 req/min per IP)
      if (pathname.startsWith('/api/')) {
        const globalRate = apiLimiter.check(clientIp);
        if (!globalRate.allowed) {
          return sendApiJson(
            429,
            { ok: false, error: 'Too many requests. Please slow down and try again shortly.' },
            { 'Retry-After': String(globalRate.retryAfterSeconds) }
          );
        }
      }

      // CSRF token endpoint (issues double-submit HMAC cookie + JSON token)
      if (req.method === 'GET' && pathname === '/api/csrf-token') {
        const csrfToken = generateCsrfToken(getJwtSecret());
        const isSecure = isHttpsRequest(req);
        const sameSite = isSecure && Boolean(req.headers.origin) && !String(req.headers.origin).includes(String(req.headers.host || '')) ? 'None' : 'Lax';
        return sendApiJson(
          200,
          { ok: true, csrfToken },
          { 'Set-Cookie': buildCsrfCookieHeader(csrfToken, { isSecure, sameSite }) }
        );
      }

      // Enforce CSRF verification on all state-changing API routes
      if (pathname.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        if (!validateCsrfForRequest(req)) {
          return sendApiJson(403, { ok: false, error: 'Invalid or missing CSRF token. Please refresh and try again.' });
        }
      }

      // ── Auth: Sign Up (Creates user in SQLite + sets httpOnly JWT cookie) ─
      if (req.method === 'POST' && pathname === '/api/auth/signup') {
        const rate = signupLimiter.check(clientIp);
        if (!rate.allowed) {
          return sendApiJson(
            429,
            { ok: false, error: `Too many sign-up attempts. Please try again in ${rate.retryAfterSeconds}s.` },
            { 'Retry-After': String(rate.retryAfterSeconds) }
          );
        }

        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendApiJson(400, { ok: false, error: err.message });
        }

        const validation = validateSignupInput(body);
        if (!validation.valid) {
          return sendApiJson(400, { ok: false, error: validation.error, fieldErrors: validation.fieldErrors });
        }

        const existing = findUserByEmail(db, validation.data.email);
        if (existing) {
          return sendApiJson(409, {
            ok: false,
            error: 'An account with this email already exists.',
            fieldErrors: { email: 'An account with this email already exists.' }
          });
        }

        const passwordHash = await hashPassword(validation.data.password);
        const created = createUser(db, { ...validation.data, passwordHash });
        const { token, cookie } = issueUserSession(req, created);
        const isCapacitorClient = req.headers['x-aegis-client'] === 'capacitor';
        const bodyOut = isCapacitorClient ? { ok: true, user: toPublicUser(created), token } : { ok: true, user: toPublicUser(created) };
        return sendApiJson(201, bodyOut, { 'Set-Cookie': cookie });
      }

      // ── Auth: Login (Lockout 5 attempts / 15m, CAPTCHA after 3, uniform error) ─
      if (req.method === 'POST' && pathname === '/api/auth/login') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendApiJson(400, { ok: false, error: err.message });
        }

        const emailRaw = String(body?.email || '').trim().toLowerCase();
        const passwordRaw = typeof body?.password === 'string' ? body.password : '';
        const captchaToken = String(body?.captchaToken || '').trim();
        const turnstileSiteKey = (options.turnstileSiteKey ?? process.env.TURNSTILE_SITE_KEY ?? '').trim();
        const turnstileSecretKey = (options.turnstileSecretKey ?? process.env.TURNSTILE_SECRET_KEY ?? '').trim();

        const preStatus = loginLockout.getStatus(emailRaw, clientIp);
        if (preStatus.locked) {
          appendFailedLoginLog({
            timestamp: new Date().toISOString(),
            ip: clientIp,
            email: emailRaw || '(empty)',
            reason: 'account_or_ip_locked',
            failedCount: preStatus.failedCount,
            locked: true
          });
          return sendApiJson(
            429,
            {
              ok: false,
              error: 'Too many attempts. Try again in 15 minutes.',
              locked: true,
              captchaRequired: true,
              turnstileSiteKey,
              retryAfterSeconds: preStatus.retryAfterSeconds
            },
            { 'Retry-After': String(preStatus.retryAfterSeconds) }
          );
        }

        if (preStatus.captchaRequired && (turnstileSecretKey || typeof options.verifyCaptcha === 'function')) {
          const captchaOk = typeof options.verifyCaptcha === 'function'
            ? await options.verifyCaptcha({ token: captchaToken, remoteIp: clientIp })
            : await verifyTurnstileToken({ secretKey: turnstileSecretKey, token: captchaToken, remoteIp: clientIp });
          if (!captchaOk) {
            appendFailedLoginLog({
              timestamp: new Date().toISOString(),
              ip: clientIp,
              email: emailRaw || '(empty)',
              reason: 'captcha_failed',
              failedCount: preStatus.failedCount,
              locked: false
            });
            return sendApiJson(403, {
              ok: false,
              error: 'Please complete the CAPTCHA verification.',
              captchaRequired: true,
              turnstileSiteKey
            });
          }
        }

        const validation = validateLoginInput(body);
        const user = validation.valid ? findUserByEmail(db, validation.data.email) : null;
        const validPass = user ? await verifyPassword(passwordRaw, user.password_hash) : false;

        if (!validation.valid || !user || !validPass) {
          const failState = loginLockout.recordFailure(emailRaw, clientIp);
          const failDelay = typeof options.failDelayMs === 'number'
            ? options.failDelayMs
            : Math.min(2000, 400 * failState.failedCount);
          if (failDelay > 0) {
            await new Promise((r) => setTimeout(r, failDelay));
          }

          appendFailedLoginLog({
            timestamp: new Date().toISOString(),
            ip: clientIp,
            email: emailRaw || '(empty)',
            reason: 'invalid_credentials',
            failedCount: failState.failedCount,
            locked: failState.locked
          });
          console.warn(`[AUTH] Failed login from ${clientIp} for ${emailRaw || '(empty)'} (count=${failState.failedCount}, locked=${failState.locked})`);

          if (failState.shouldAlertAdmin) {
            sendSecurityBurstAlert({ ip: clientIp, email: emailRaw, burstCount: failState.burstCount });
          }

          if (failState.locked) {
            return sendApiJson(
              429,
              {
                ok: false,
                error: 'Too many attempts. Try again in 15 minutes.',
                locked: true,
                captchaRequired: true,
                turnstileSiteKey,
                retryAfterSeconds: failState.retryAfterSeconds
              },
              { 'Retry-After': String(failState.retryAfterSeconds) }
            );
          }

          return sendApiJson(401, {
            ok: false,
            error: 'Invalid credentials',
            captchaRequired: failState.captchaRequired,
            turnstileSiteKey: failState.captchaRequired ? turnstileSiteKey : '',
            attemptsRemaining: failState.attemptsRemaining
          });
        }

        loginLockout.recordSuccess(user.email);
        const { token, cookie } = issueUserSession(req, user);
        const isCapacitorClient = req.headers['x-aegis-client'] === 'capacitor';
        const bodyOut = isCapacitorClient ? { ok: true, user: toPublicUser(user), token } : { ok: true, user: toPublicUser(user) };
        return sendApiJson(200, bodyOut, { 'Set-Cookie': cookie });
      }

      // ── Auth: Logout (clears cookie AND revokes SQLite session) ────────────
      if (req.method === 'POST' && pathname === '/api/auth/logout') {
        const token = extractAuthToken(req);
        if (token) {
          const payload = verifyJwt(token, getJwtSecret());
          if (payload && payload.jti) {
            revokeSession(db, payload.jti);
          }
        }
        const clearCookie = buildClearAuthCookieHeader({ isSecure: isHttpsRequest(req) });
        return sendApiJson(200, { ok: true }, { 'Set-Cookie': clearCookie });
      }

      // ── Auth: Current Session Profile (30m idle expiration enforced) ───────
      if (req.method === 'GET' && pathname === '/api/auth/me') {
        const auth = getAuthenticatedSession(req);
        if (!auth) {
          const clearCookie = buildClearAuthCookieHeader({ isSecure: isHttpsRequest(req) });
          return sendApiJson(401, { ok: false, error: 'Not authenticated.' }, { 'Set-Cookie': clearCookie });
        }
        const extra = auth.refreshedCookie ? { 'Set-Cookie': auth.refreshedCookie } : {};
        return sendApiJson(200, { ok: true, user: toPublicUser(auth.user) }, extra);
      }

      // ── Auth: Update Logged-In User Emergency Profile ──────────────────────
      if ((req.method === 'PUT' || req.method === 'POST') && pathname === '/api/auth/profile') {
        const auth = getAuthenticatedSession(req);
        if (!auth) {
          return sendApiJson(401, { ok: false, error: 'Authentication required.' });
        }
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendApiJson(400, { ok: false, error: err.message });
        }
        const validation = validateProfileUpdateInput(body);
        if (!validation.valid) {
          return sendApiJson(400, { ok: false, error: validation.error, fieldErrors: validation.fieldErrors });
        }
        const updated = updateUserProfile(db, auth.user.id, validation.data);
        const extra = auth.refreshedCookie ? { 'Set-Cookie': auth.refreshedCookie } : {};
        return sendApiJson(200, { ok: true, user: toPublicUser(updated) }, extra);
      }

      // ── Authenticated SOS Event History (strictly scoped to user.id) ───────
      if (req.method === 'GET' && pathname === '/api/sos-events') {
        const auth = getAuthenticatedSession(req);
        if (!auth) {
          return sendApiJson(401, { ok: false, error: 'Authentication required.' });
        }
        const adminEmail = ((options.recipientEmail || process.env.ADMIN_EMAIL || process.env.SOS_RECIPIENT_EMAIL || '').trim()).toLowerCase();
        const isAdmin = Boolean(adminEmail && auth.user.email.toLowerCase() === adminEmail);
        const events = isAdmin ? listAllSosEvents(db, 50) : listSosEventsByUser(db, auth.user.id, 20);
        const extra = auth.refreshedCookie ? { 'Set-Cookie': auth.refreshedCookie } : {};
        return sendApiJson(200, { ok: true, isAdmin, events }, extra);
      }

      // ── SOS Real-Time Email Notification Endpoint (Authenticated) ──────────
      if (req.method === 'POST' && (pathname === '/api/sos-alert' || pathname === '/api/sos')) {
        const startedAt = Date.now();
        const authUser = getAuthenticatedUser(req);
        if (!authUser) {
          return sendApiJson(401, {
            ok: false,
            status: 'unauthorized',
            error: 'Authentication required. Please log in to send an SOS alert.'
          });
        }

        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendApiJson(400, { ok: false, status: 'invalid_request', error: err.message });
        }

        const validation = validateSosPayload(body);
        if (!validation.valid) {
          return sendApiJson(400, { ok: false, status: 'validation_error', error: validation.error });
        }

        const data = validation.data;
        // Always source authoritative emergency profile from SQLite user record
        data.clientUserId = `user-${authUser.id}`;
        data.user = {
          name: authUser.full_name,
          phone: authUser.phone,
          email: authUser.email,
          emergencyContactName: authUser.emergency_contact_name,
          emergencyContactPhone: authUser.emergency_contact_phone,
          bloodGroup: authUser.blood_group || '',
          medicalConditions: authUser.medical_conditions || '',
          homeAddress: authUser.home_address || ''
        };

        // Duplicate rapid-click protection (scoped per user & idempotency key)
        if (data.eventType === 'initial') {
          const dedupeKey = data.idempotencyKey ? `${authUser.id}:${data.idempotencyKey}` : `${authUser.id}:initial`;
          const prev = recentInitialSos.get(dedupeKey);
          if (prev && (Date.now() - prev.ts) < DEDUPE_WINDOW_MS) {
            return sendApiJson(200, {
              ok: true,
              duplicate: true,
              status: prev.status,
              alertId: prev.alertId,
              provider: prev.provider,
              providerMessageId: prev.providerMessageId,
              locationAttached: data.location.available,
              elapsedMs: Date.now() - startedAt
            });
          }

          // Server-side per-user cooldown against accidental/spam SOS triggers
          const lastCooldownTs = userCooldownMap.get(authUser.id) || 0;
          const remainingMs = SOS_COOLDOWN_MS - (Date.now() - lastCooldownTs);
          if (remainingMs > 0) {
            const retryAfterSeconds = Math.ceil(remainingMs / 1000);
            return sendApiJson(
              429,
              {
                ok: false,
                status: 'cooldown_active',
                error: `Cooldown active. Please wait ${retryAfterSeconds}s before sending another SOS alert.`,
                retryAfterSeconds
              },
              { 'Retry-After': String(retryAfterSeconds) }
            );
          }
        }

        if (options.resendApiKey === undefined && options.gmailAppPassword === undefined && options.emailJsServiceId === undefined && options.formspreeEndpoint === undefined) {
          loadEnvFile(undefined, { override: true });
        }

        const alertId = generateAlertId();
        const resendApiKey = (options.resendApiKey ?? process.env.RESEND_API_KEY ?? '').trim();
        const recipientEmail = (options.recipientEmail || process.env.ADMIN_EMAIL || process.env.SOS_RECIPIENT_EMAIL || process.env.SOS_EMAIL || '').trim();
        const rawFromEmail = (options.fromEmail ?? process.env.SOS_FROM_EMAIL ?? '').trim();
        const fromEmail = rawFromEmail || (resendApiKey ? 'AEGIS SOS <onboarding@resend.dev>' : '');
        const gmailUser = (options.gmailUser ?? process.env.GMAIL_USER ?? recipientEmail).trim();
        const gmailAppPass = (options.gmailAppPassword ?? process.env.GMAIL_APP_PASSWORD ?? '').replace(/\s+/g, '').trim();
        const emailJsServiceId = (options.emailJsServiceId ?? process.env.EMAILJS_SERVICE_ID ?? '').trim();
        const emailJsTemplateId = (options.emailJsTemplateId ?? process.env.EMAILJS_TEMPLATE_ID ?? '').trim();
        const emailJsPublicKey = (options.emailJsPublicKey ?? process.env.EMAILJS_PUBLIC_KEY ?? '').trim();
        const emailJsPrivateKey = (options.emailJsPrivateKey ?? process.env.EMAILJS_PRIVATE_KEY ?? '').trim();
        const emailJsEndpoint = options.emailJsEndpoint || process.env.EMAILJS_ENDPOINT || 'https://api.emailjs.com/api/v1.0/email/send';
        const formspreeEndpoint = (options.formspreeEndpoint ?? process.env.FORMSPREE_ENDPOINT ?? '').trim();
        const resendEndpoint = options.resendEndpoint || process.env.RESEND_ENDPOINT || 'https://api.resend.com/emails';
        const useResend = Boolean(resendApiKey && (rawFromEmail || options.fromEmail === undefined));
        const useGmailSmtp = Boolean(!useResend && gmailUser && gmailAppPass);
        const useEmailJS = Boolean(!useResend && !useGmailSmtp && emailJsServiceId && emailJsTemplateId && emailJsPublicKey);
        const useFormspree = Boolean(!useResend && !useGmailSmtp && !useEmailJS && formspreeEndpoint);

        if (!recipientEmail || (!useResend && !useGmailSmtp && !useEmailJS && !useFormspree)) {
          const errorMsg = 'Email provider not configured. Set RESEND_API_KEY, GMAIL_APP_PASSWORD, EMAILJS_* (SERVICE_ID/TEMPLATE_ID/PUBLIC_KEY), or FORMSPREE_ENDPOINT in .env';
          appendSosLog({
            alertId,
            eventType: data.eventType,
            clientUserId: data.clientUserId,
            locationAvailable: data.location.available,
            status: 'provider_not_configured',
            error: errorMsg,
            timestamp: data.serverIsoTime
          });

          return sendApiJson(503, {
            ok: false,
            status: 'provider_not_configured',
            alertId,
            locationAttached: data.location.available,
            error: errorMsg,
            elapsedMs: Date.now() - startedAt
          });
        }

        const emailContent = buildEmergencyEmail(alertId, data);
        const providerName = useResend ? 'resend' : (useGmailSmtp ? 'gmail_smtp' : (useEmailJS ? 'emailjs' : 'formspree'));
        let result;
        if (useResend) {
          result = await sendViaResend({
            apiKey: resendApiKey,
            fromEmail,
            toEmail: recipientEmail,
            subject: emailContent.subject,
            html: emailContent.html,
            text: emailContent.text,
            endpointUrl: resendEndpoint,
            timeoutMs: options.providerTimeoutMs ?? 6500,
            maxRetries: options.maxRetries ?? 2
          });
        } else if (useGmailSmtp) {
          result = await sendViaSmtp({
            host: options.smtpHost || 'smtp.gmail.com',
            port: options.smtpPort || 465,
            user: gmailUser,
            pass: gmailAppPass,
            fromEmail: fromEmail || `AEGIS SOS <${gmailUser}>`,
            toEmail: recipientEmail,
            subject: emailContent.subject,
            html: emailContent.html,
            text: emailContent.text,
            timeoutMs: options.providerTimeoutMs ?? 6500,
            rejectUnauthorized: options.smtpRejectUnauthorized ?? true
          });
        } else if (useEmailJS) {
          result = await sendViaEmailJS({
            serviceId: emailJsServiceId,
            templateId: emailJsTemplateId,
            publicKey: emailJsPublicKey,
            privateKey: emailJsPrivateKey,
            toEmail: recipientEmail,
            subject: emailContent.subject,
            text: emailContent.text,
            html: emailContent.html,
            alertId,
            data,
            endpointUrl: emailJsEndpoint,
            timeoutMs: options.providerTimeoutMs ?? 6500
          });
        } else {
          result = await sendViaFormspree({
            endpointUrl: formspreeEndpoint,
            toEmail: recipientEmail,
            subject: emailContent.subject,
            text: emailContent.text,
            alertId,
            data,
            timeoutMs: options.providerTimeoutMs ?? 6500
          });
        }

        const elapsedMs = Date.now() - startedAt;

        if (result.ok) {
          saveSosEvent(db, {
            alertId,
            userId: authUser.id,
            eventType: data.eventType,
            parentAlertId: data.parentAlertId,
            latitude: data.location.latitude,
            longitude: data.location.longitude,
            accuracy: data.location.accuracy,
            locationStatus: data.location.status,
            mapsLink: data.location.mapsLink,
            provider: providerName,
            providerMessageId: result.providerMessageId,
            status: 'accepted_by_provider',
            createdAt: data.serverIsoTime
          });

          const logEntry = {
            alertId,
            userId: authUser.id,
            parentAlertId: data.parentAlertId,
            eventType: data.eventType,
            clientUserId: data.clientUserId,
            locationAvailable: data.location.available,
            status: 'accepted_by_provider',
            provider: providerName,
            providerMessageId: result.providerMessageId,
            attempts: result.attempts,
            elapsedMs,
            timestamp: data.serverIsoTime
          };
          appendSosLog(logEntry);

          if (data.eventType === 'initial') {
            const dedupeKey = data.idempotencyKey ? `${authUser.id}:${data.idempotencyKey}` : `${authUser.id}:initial`;
            recentInitialSos.set(dedupeKey, {
              ts: Date.now(),
              status: 'accepted_by_provider',
              alertId,
              provider: providerName,
              providerMessageId: result.providerMessageId
            });
            userCooldownMap.set(authUser.id, Date.now());
          }

          console.log(`[SOS] ${alertId} (${data.eventType}) ACCEPTED by ${providerName} (${result.providerMessageId}) in ${elapsedMs}ms`);
          return sendApiJson(202, {
            ok: true,
            status: 'accepted_by_provider',
            alertId,
            provider: providerName,
            providerMessageId: result.providerMessageId,
            locationAttached: data.location.available,
            cooldownSeconds: Math.ceil(SOS_COOLDOWN_MS / 1000),
            elapsedMs
          });
        }

        saveSosEvent(db, {
          alertId,
          userId: authUser.id,
          eventType: data.eventType,
          parentAlertId: data.parentAlertId,
          latitude: data.location.latitude,
          longitude: data.location.longitude,
          accuracy: data.location.accuracy,
          locationStatus: data.location.status,
          mapsLink: data.location.mapsLink,
          provider: providerName,
          status: 'provider_error',
          error: result.error,
          createdAt: data.serverIsoTime
        });

        appendSosLog({
          alertId,
          userId: authUser.id,
          parentAlertId: data.parentAlertId,
          eventType: data.eventType,
          clientUserId: data.clientUserId,
          locationAvailable: data.location.available,
          status: 'provider_error',
          provider: providerName,
          attempts: result.attempts,
          error: result.error,
          elapsedMs,
          timestamp: data.serverIsoTime
        });

        console.error(`[SOS] ${alertId} FAILED (${providerName}): ${result.error} (${elapsedMs}ms)`);
        return sendApiJson(503, {
          ok: false,
          status: 'provider_error',
          alertId,
          locationAttached: data.location.available,
          error: result.error,
          elapsedMs
        });
      }

      // ── Health & Config Readiness Check (no secrets exposed) ───────────────
      if (req.method === 'GET' && pathname === '/api/health') {
        if (options.resendApiKey === undefined && options.gmailAppPassword === undefined) {
          loadEnvFile(undefined, { override: true });
        }
        const hasResend = Boolean((process.env.RESEND_API_KEY || '').trim());
        const hasGmailSmtp = Boolean((process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim());
        const hasEmailJS = Boolean((process.env.EMAILJS_SERVICE_ID || '').trim() && (process.env.EMAILJS_TEMPLATE_ID || '').trim() && (process.env.EMAILJS_PUBLIC_KEY || '').trim());
        const hasFormspree = Boolean((process.env.FORMSPREE_ENDPOINT || '').trim());
        const activeProvider = hasResend ? 'resend' : (hasGmailSmtp ? 'gmail_smtp' : (hasEmailJS ? 'emailjs' : (hasFormspree ? 'formspree' : 'none')));
        return sendApiJson(200, {
          ok: true,
          service: 'AEGIS',
          publicUrl: (process.env.PUBLIC_URL || reqOrigin).replace(/\/+$/, ''),
          emailConfigured: activeProvider !== 'none',
          emailProvider: activeProvider,
          geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
          turnstileConfigured: Boolean((options.turnstileSiteKey ?? process.env.TURNSTILE_SITE_KEY ?? '').trim())
        });
      }

      // ── Gemini AI Proxy Endpoint (Authenticated) ───────────────────────────
      if (req.method === 'POST' && pathname === '/api/gemini') {
        const authUser = getAuthenticatedUser(req);
        if (!authUser) {
          return sendApiJson(401, { error: { message: 'Please log in to use the AI assistant.' } });
        }
        const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!geminiApiKey) {
          return sendApiJson(500, { error: { message: 'GEMINI_API_KEY is not configured in .env' } });
        }

        let parsed;
        try {
          parsed = await readJsonBody(req, 6 * 1024 * 1024);
        } catch (err) {
          return sendApiJson(400, { error: { message: err.message } });
        }

        const model = (parsed.model && /^[a-zA-Z0-9._-]+$/.test(parsed.model))
          ? parsed.model
          : 'gemini-3-flash-preview';
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        try {
          const apiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(parsed.payload || {}),
            signal: controller.signal
          });
          const rawText = await apiRes.text();
          res.writeHead(apiRes.status, {
            ...buildSecurityHeaders(req),
            ...corsHeaders,
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          });
          return res.end(rawText);
        } catch (err) {
          return sendApiJson(503, { error: { message: err.message || 'Failed to reach Gemini API' } });
        } finally {
          clearTimeout(timer);
        }
      }

      // ── Static File Server ─────────────────────────────────────────────────
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, buildSecurityHeaders(req));
        return res.end();
      }

      let relPath = decodeURIComponent(pathname).replace(/^\/+/, '');
      if (!relPath) relPath = 'index.html';

      const normalized = path.normalize(relPath);
      if (
        normalized.startsWith('..') ||
        path.isAbsolute(normalized) ||
        normalized.startsWith('.') ||
        normalized.startsWith('logs') ||
        normalized.startsWith('lib') ||
        normalized.startsWith('data') ||
        normalized.startsWith('scripts') ||
        normalized.startsWith('www') ||
        normalized.startsWith('android') ||
        normalized.startsWith('node_modules') ||
        BLOCKED_FILES.has(normalized.toLowerCase())
      ) {
        res.writeHead(403, buildSecurityHeaders(req));
        return res.end('Forbidden');
      }

      const filePath = path.join(ROOT_DIR, normalized);
      if (!filePath.startsWith(ROOT_DIR) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, buildSecurityHeaders(req));
        return res.end('Not Found');
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const content = fs.readFileSync(filePath);
      res.writeHead(200, {
        ...buildSecurityHeaders(req),
        'Content-Type': mime,
        'Cache-Control': 'no-cache',
        'Content-Length': content.length
      });
      return res.end(req.method === 'HEAD' ? undefined : content);
    } catch (err) {
      console.error('Server error:', err);
      return sendApiJson(500, { ok: false, error: 'Internal server error' });
    }
  });

  server.on('close', () => {
    try { db.close(); } catch { /* ignore */ }
  });

  return server;
}

if (require.main === module) {
  loadEnvFile();
  const port = Number(process.env.PORT || 5500);
  const host = (process.env.HOST || '').trim();
  const server = createAppServer();
  const onListen = () => {
    const lanIps = Object.values(os.networkInterfaces())
      .flat()
      .filter((iface) => iface && iface.family === 'IPv4' && !iface.internal)
      .map((iface) => iface.address);
    const publicUrl = (process.env.PUBLIC_URL || '').trim();
    console.log('');
    console.log('============================================');
    console.log('   AEGIS - Server RUNNING                 ');
    if (publicUrl) {
      console.log(`   Domain : ${publicUrl}`);
    }
    for (const ip of lanIps) {
      console.log(`   Network: http://${ip}:${port}`);
    }
    console.log(`   Local  : http://localhost:${port}`);
    console.log('   Press Ctrl+C to stop the server        ');
    console.log('============================================');
    console.log('');
  };
  if (host) {
    server.listen(port, host, onListen);
  } else {
    server.listen(port, onListen);
  }
}

module.exports = {
  createAppServer,
  validateSosPayload,
  buildEmergencyEmail,
  sendViaResend,
  sendViaSmtp,
  sendViaEmailJS,
  sendViaFormspree,
  loadEnvFile
};
