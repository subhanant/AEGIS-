// AEGIS – Backend Server & Real-Time SOS Email Notification API
// Zero external dependencies (Node.js built-ins only)

const http = require('http');
const tls = require('tls');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = __dirname;
const LOGS_DIR = path.join(ROOT_DIR, 'logs');
const SOS_LOG_FILE = path.join(LOGS_DIR, 'sos-events.jsonl');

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
    ? `https://maps.google.com/?q=${latitude},${longitude}`
    : null;

  const clientTimestamp = cleanText(raw.timestamp || raw.alert_timestamp, 80);
  const serverIsoTime = new Date().toISOString();
  const displayTime = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    hour12: true,
    timeZone: 'Asia/Kolkata'
  }) + ' IST';

  return {
    valid: true,
    data: {
      eventType,
      clientUserId,
      idempotencyKey,
      parentAlertId,
      user: { name: userName, email: userEmail, phone: userPhone },
      location: {
        available: hasCoordinates,
        latitude: latitude || 'Location unavailable',
        longitude: longitude || 'Location unavailable',
        accuracy: accuracy || 'N/A',
        mapsLink
      },
      clientTimestamp,
      serverIsoTime,
      displayTime
    }
  };
}

function buildEmergencyEmail(alertId, data) {
  const isUpdate = data.eventType === 'location_update';
  const subject = isUpdate
    ? '🚨 AEGIS EMERGENCY SOS ALERT – UPDATED GPS LOCATION'
    : '🚨 AEGIS EMERGENCY SOS ALERT – IMMEDIATE ATTENTION REQUIRED';

  const statusText = isUpdate ? 'SOS ACTIVE – LOCATION UPDATED' : 'SOS ACTIVATED';
  const locText = data.location.available
    ? `${data.location.latitude}, ${data.location.longitude}`
    : 'Location unavailable (device GPS denied or unavailable)';
  const mapsHtml = data.location.mapsLink
    ? `<a href="${escapeHtml(data.location.mapsLink)}" style="display:inline-block;padding:12px 20px;background:#dc2626;color:#ffffff;text-decoration:none;font-weight:700;border-radius:8px;font-size:14px;">Open Live Location in Google Maps</a><div style="margin-top:8px;font-size:12px;color:#475569;word-break:break-all;">${escapeHtml(data.location.mapsLink)}</div>`
    : `<span style="color:#b91c1c;font-weight:600;">Location unavailable — contact user immediately</span>`;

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
        An emergency SOS trigger was activated in <strong>AEGIS</strong>. Please review the details below and respond immediately.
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
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">User Name</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.name)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Registered Email</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.email)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Registered Phone</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.user.phone)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">GPS Coordinates</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:700;">${escapeHtml(locText)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:600;">Location Accuracy</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(data.location.accuracy)}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;color:#64748b;font-weight:600;">Device Session ID</td>
          <td style="padding:10px 12px;font-family:monospace;font-size:12px;color:#475569;">${escapeHtml(data.clientUserId)}</td>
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

  const text = [
    `🚨 ${statusText}`,
    `========================================`,
    `Emergency Status : ${statusText}`,
    `Unique SOS ID    : ${alertId}${data.parentAlertId ? ` (Ref: ${data.parentAlertId})` : ''}`,
    `Date & Time      : ${data.displayTime} (${data.serverIsoTime})`,
    `User Name        : ${data.user.name}`,
    `Registered Email : ${data.user.email}`,
    `Registered Phone : ${data.user.phone}`,
    `GPS Latitude     : ${data.location.latitude}`,
    `GPS Longitude    : ${data.location.longitude}`,
    `Location Accuracy: ${data.location.accuracy}`,
    `Google Maps Link : ${data.location.mapsLink || 'Location unavailable'}`,
    `Device Session   : ${data.clientUserId}`,
    `========================================`,
    `Sent automatically by AEGIS Emergency System`
  ].join('\n');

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

async function sendViaFormSubmit({ toEmail, subject, text, alertId, data, endpointUrl, originUrl, timeoutMs = 3500 }) {
  const url = endpointUrl || `https://formsubmit.co/ajax/${encodeURIComponent(toEmail)}`;
  const effectiveOrigin = (originUrl || process.env.PUBLIC_URL || 'http://localhost:5500').replace(/\/+$/, '');
  const payload = {
    _subject: subject,
    _captcha: 'false',
    _template: 'table',
    alert_id: alertId,
    emergency_status: data.eventType === 'location_update' ? 'SOS ACTIVE – LOCATION UPDATED' : 'SOS ACTIVATED',
    user_name: data.user.name,
    user_email: data.user.email,
    user_phone: data.user.phone,
    latitude: data.location.latitude,
    longitude: data.location.longitude,
    location_accuracy: data.location.accuracy,
    google_maps_url: data.location.mapsLink || 'Location unavailable',
    alert_timestamp: data.displayTime,
    summary_text: text
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Origin': effectiveOrigin,
        'Referer': `${effectiveOrigin}/`
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const body = await response.json().catch(() => ({}));
    const msg = String(body?.message || '');
    if (msg.toLowerCase().includes('activat')) {
      return { ok: false, status: 502, error: `FormSubmit requires one-time activation in ${toEmail}: ${msg}`, attempts: 1 };
    }
    if (response.ok && (body.success === 'true' || body.success === true)) {
      return { ok: true, status: response.status, providerMessageId: `fs_${alertId}`, attempts: 1 };
    }
    return { ok: false, status: response.status || 502, error: msg || `FormSubmit returned HTTP ${response.status}`, attempts: 1 };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err.name === 'AbortError' ? `FormSubmit timed out after ${timeoutMs}ms` : err.message,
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

function sendJson(res, statusCode, data) {
  const json = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(json)
  });
  res.end(json);
}

function createAppServer(options = {}) {
  loadEnvFile();

  const recentInitialSos = new Map();
  const DEDUPE_WINDOW_MS = options.dedupeWindowMs ?? 4000;

  return http.createServer(async (req, res) => {
    const rawHost = (req.headers['x-forwarded-host'] || req.headers.host || 'localhost:5500').split(',')[0].trim();
    const rawProto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const reqOrigin = (process.env.PUBLIC_URL || `${rawProto}://${rawHost}`).replace(/\/+$/, '');
    const reqUrl = new URL(req.url, reqOrigin);
    const pathname = reqUrl.pathname;

    try {
      // ── SOS Real-Time Email Notification Endpoint ──────────────────────────
      if (req.method === 'POST' && (pathname === '/api/sos-alert' || pathname === '/api/sos')) {
        const startedAt = Date.now();
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendJson(res, 400, { ok: false, status: 'invalid_request', error: err.message });
        }

        const validation = validateSosPayload(body);
        if (!validation.valid) {
          return sendJson(res, 400, { ok: false, status: 'validation_error', error: validation.error });
        }

        const data = validation.data;

        // Duplicate rapid-click protection (scoped per user/session & eventType)
        if (data.eventType === 'initial') {
          const dedupeKey = data.idempotencyKey || `${data.clientUserId}:initial`;
          const prev = recentInitialSos.get(dedupeKey);
          if (prev && (Date.now() - prev.ts) < DEDUPE_WINDOW_MS) {
            return sendJson(res, 200, {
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
        }

        const alertId = generateAlertId();
        const resendApiKey = (options.resendApiKey ?? process.env.RESEND_API_KEY ?? '').trim();
        const recipientEmail = (options.recipientEmail ?? process.env.SOS_RECIPIENT_EMAIL ?? process.env.SOS_EMAIL ?? 'subhanant5@gmail.com').trim();
        const rawFromEmail = (options.fromEmail ?? process.env.SOS_FROM_EMAIL ?? '').trim();
        const fromEmail = rawFromEmail || (resendApiKey ? 'AEGIS SOS <onboarding@resend.dev>' : '');
        const gmailUser = (options.gmailUser ?? process.env.GMAIL_USER ?? recipientEmail).trim();
        const gmailAppPass = (options.gmailAppPassword ?? process.env.GMAIL_APP_PASSWORD ?? '').replace(/\s+/g, '').trim();
        const resendEndpoint = options.resendEndpoint || process.env.RESEND_ENDPOINT || 'https://api.resend.com/emails';
        const useResend = Boolean(resendApiKey && (rawFromEmail || options.fromEmail === undefined));
        const useGmailSmtp = Boolean(!useResend && gmailUser && gmailAppPass);

        if (!recipientEmail || (!useResend && !useGmailSmtp && options.disableFormSubmitFallback)) {
          const missing = [];
          if (!resendApiKey) missing.push('RESEND_API_KEY');
          if (!fromEmail) missing.push('SOS_FROM_EMAIL');
          if (!recipientEmail) missing.push('SOS_RECIPIENT_EMAIL');

          const errorMsg = `Email provider not configured. Missing in .env: ${missing.join(', ')}`;
          appendSosLog({
            alertId,
            eventType: data.eventType,
            clientUserId: data.clientUserId,
            locationAvailable: data.location.available,
            status: 'provider_not_configured',
            error: errorMsg,
            timestamp: data.serverIsoTime
          });

          return sendJson(res, 503, {
            ok: false,
            status: 'provider_not_configured',
            alertId,
            locationAttached: data.location.available,
            error: errorMsg,
            elapsedMs: Date.now() - startedAt
          });
        }

        const emailContent = buildEmergencyEmail(alertId, data);
        const providerName = useResend ? 'resend' : (useGmailSmtp ? 'gmail_smtp' : 'formsubmit');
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
            timeoutMs: options.providerTimeoutMs ?? 2600,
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
            timeoutMs: options.providerTimeoutMs ?? 8000,
            rejectUnauthorized: options.smtpRejectUnauthorized ?? true
          });
        } else {
          result = await sendViaFormSubmit({
            toEmail: recipientEmail,
            subject: emailContent.subject,
            text: emailContent.text,
            alertId,
            data,
            endpointUrl: options.formSubmitEndpoint,
            originUrl: reqOrigin,
            timeoutMs: options.formSubmitTimeoutMs ?? 12000
          });
        }

        const elapsedMs = Date.now() - startedAt;

        if (result.ok) {
          const logEntry = {
            alertId,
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
            const dedupeKey = data.idempotencyKey || `${data.clientUserId}:initial`;
            recentInitialSos.set(dedupeKey, {
              ts: Date.now(),
              status: 'accepted_by_provider',
              alertId,
              provider: providerName,
              providerMessageId: result.providerMessageId
            });
          }

          console.log(`[SOS] ${alertId} (${data.eventType}) ACCEPTED by ${providerName} (${result.providerMessageId}) in ${elapsedMs}ms`);
          return sendJson(res, 202, {
            ok: true,
            status: 'accepted_by_provider',
            alertId,
            provider: providerName,
            providerMessageId: result.providerMessageId,
            locationAttached: data.location.available,
            elapsedMs
          });
        }

        appendSosLog({
          alertId,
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
        return sendJson(res, 503, {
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
        const hasResend = Boolean((process.env.RESEND_API_KEY || '').trim());
        const hasGmailSmtp = Boolean((process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim());
        const hasRecipient = Boolean((process.env.SOS_RECIPIENT_EMAIL || process.env.SOS_EMAIL || '').trim());
        return sendJson(res, 200, {
          ok: true,
          service: 'AEGIS',
          publicUrl: (process.env.PUBLIC_URL || reqOrigin).replace(/\/+$/, ''),
          emailConfigured: hasResend || hasGmailSmtp || hasRecipient,
          emailProvider: hasResend ? 'resend' : (hasGmailSmtp ? 'gmail_smtp' : (hasRecipient ? 'formsubmit' : 'none')),
          geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim())
        });
      }

      // ── Gemini AI Proxy Endpoint ───────────────────────────────────────────
      if (req.method === 'POST' && pathname === '/api/gemini') {
        const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!geminiApiKey) {
          return sendJson(res, 500, { error: { message: 'GEMINI_API_KEY is not configured in .env' } });
        }

        let parsed;
        try {
          parsed = await readJsonBody(req, 6 * 1024 * 1024);
        } catch (err) {
          return sendJson(res, 400, { error: { message: err.message } });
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
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
          });
          return res.end(rawText);
        } catch (err) {
          return sendJson(res, 503, { error: { message: err.message || 'Failed to reach Gemini API' } });
        } finally {
          clearTimeout(timer);
        }
      }

      // ── Static File Server ─────────────────────────────────────────────────
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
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
        BLOCKED_FILES.has(normalized.toLowerCase())
      ) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      const filePath = path.join(ROOT_DIR, normalized);
      if (!filePath.startsWith(ROOT_DIR) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404);
        return res.end('Not Found');
      }

      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const content = fs.readFileSync(filePath);
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': 'no-cache',
        'Content-Length': content.length
      });
      return res.end(req.method === 'HEAD' ? undefined : content);
    } catch (err) {
      console.error('Server error:', err);
      return sendJson(res, 500, { ok: false, error: 'Internal server error' });
    }
  });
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
  loadEnvFile
};
