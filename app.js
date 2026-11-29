// AEGIS – Advanced Emergency Guardian & Intelligent Safety
// Handles directories, search, siren synthesizers, GPS localizer, and SOS alerts.

const INDIA_DIRECTORY = [
  {
    name: "Integrated National Emergency Line",
    number: "112",
    category: "sos",
    desc: "Single unified emergency response line (Police, Fire, Medical, Women) across India.",
    icon: "phone"
  },
  {
    name: "Police Emergency",
    number: "100",
    category: "sos",
    desc: "Direct contact line to reach the local Police Control Room.",
    icon: "shield"
  },
  {
    name: "Fire Services",
    number: "101",
    category: "sos",
    desc: "Direct hotline for regional fire stations and fire fighting forces.",
    icon: "flame"
  },
  {
    name: "Ambulance Services (Maternal/Child)",
    number: "102",
    category: "medical",
    desc: "Free ambulance transport for maternal, neonatal, and pediatric needs.",
    icon: "ambulance"
  },
  {
    name: "Disaster Ambulance & Healthcare",
    number: "108",
    category: "medical",
    desc: "Integrated critical medical response services in multiple states.",
    icon: "activity"
  },
  {
    name: "Women Helpline (National)",
    number: "1091",
    category: "women",
    desc: "24/7 dedicated helpline for women in distress, harassment, or unsafe situations.",
    icon: "sparkles"
  },
  {
    name: "Domestic Abuse Helpline",
    number: "181",
    category: "women",
    desc: "Crisis intervention and counseling for women facing domestic violence.",
    icon: "alert-triangle"
  },
  {
    name: "Child Helpline (Childline India)",
    number: "1098",
    category: "women",
    desc: "Free 24/7 helpline for children in need of protection, shelter, or support.",
    icon: "heart"
  },
  {
    name: "National Cyber Crime Helpline",
    number: "1930",
    category: "safety",
    desc: "Urgent response to report financial cyber fraud, online scams, and identity theft.",
    icon: "laptop"
  },
  {
    name: "Senior Citizen Helpline (Elderline)",
    number: "14567",
    category: "safety",
    desc: "A safe space for elderly support, information sharing, and rescue assistance.",
    icon: "user-check"
  },
  {
    name: "Mental Health Support (KIRAN)",
    number: "1800-599-0019",
    category: "medical",
    desc: "National helpline for mental health assessment, anxiety, and suicide prevention.",
    icon: "smile"
  },
  {
    name: "Disaster Management Force (NDRF)",
    number: "1078",
    category: "utility",
    desc: "Central command control for relief operations during natural hazards or collapses.",
    icon: "landmark"
  },
  {
    name: "Railway Inquiry & Security",
    number: "139",
    category: "utility",
    desc: "Unified helpline for train accidents, updates, and general passenger security.",
    icon: "subway"
  },
  {
    name: "National Highway Emergency Line",
    number: "1073",
    category: "utility",
    desc: "Emergency roadside assistance and crash recovery services on major highways.",
    icon: "car"
  },
  {
    name: "LPG Gas Leakage Helpline",
    number: "1906",
    category: "utility",
    desc: "Integrated emergency contact to report hazardous domestic gas leaks.",
    icon: "droplet"
  },
  {
    name: "AIIMS National Poison Center",
    number: "011-26589391",
    category: "medical",
    desc: "24-hour telephone service providing medical toxicological advice.",
    icon: "skull"
  },
  {
    name: "PETA India Animal Rescue",
    number: "022-40727382",
    category: "medical",
    desc: "Immediate animal rescue intervention, vet referrals, and abuse reporting.",
    icon: "dog"
  }
];
const REGIONAL_DIRECTORIES = {
  global: [
    { name: "International GSM Emergency", number: "112", category: "sos", desc: "Works on mobile networks in Europe, India, and 80+ countries worldwide.", icon: "phone" },
    { name: "North America Emergency", number: "911", category: "sos", desc: "Unified police, fire, and ambulance line in USA, Canada, and Mexico.", icon: "shield" },
    { name: "UK / Commonwealth Emergency", number: "999", category: "sos", desc: "Emergency dispatch in the United Kingdom, UAE, Hong Kong, Malaysia, Singapore.", icon: "phone-call" },
    { name: "Australia Emergency (Triple Zero)", number: "000", category: "sos", desc: "Police, fire, and ambulance across all Australian states.", icon: "ambulance" },
    { name: "EU / UK Medical Helpline", number: "116117", category: "medical", desc: "Non-life-threatening urgent medical on-call support across Europe.", icon: "activity" },
    { name: "Global Suicide & Crisis (US/CA)", number: "988", category: "medical", desc: "24/7 confidential mental health & crisis support in North America.", icon: "smile" },
    { name: "European Child Helpline", number: "116111", category: "women", desc: "Free support line for children and youth in distress across the EU.", icon: "heart" },
    { name: "Missing Children Europe", number: "116000", category: "women", desc: "24/7 hotline to report missing children across European member states.", icon: "alert-triangle" }
  ],
  in: INDIA_DIRECTORY,
  us: [
    { name: "Emergency Services (Police/Fire/EMS)", number: "911", category: "sos", desc: "24/7 national emergency dispatch across the United States and Canada.", icon: "phone" },
    { name: "Suicide & Crisis Lifeline", number: "988", category: "medical", desc: "24/7 free, confidential mental health & crisis support (call or text).", icon: "smile" },
    { name: "Poison Control Center", number: "1-800-222-1222", category: "medical", desc: "24/7 emergency poison and toxin guidance.", icon: "skull" },
    { name: "National Domestic Violence Hotline", number: "1-800-799-7233", category: "women", desc: "24/7 confidential support and safety planning.", icon: "sparkles" },
    { name: "Childhelp National Hotline", number: "1-800-422-4453", category: "women", desc: "24/7 crisis intervention and child protection assistance.", icon: "heart" },
    { name: "Non-Emergency Municipal Services", number: "311", category: "utility", desc: "Local non-emergency police, road hazards, and city assistance.", icon: "landmark" }
  ],
  uk: [
    { name: "Emergency Services (999)", number: "999", category: "sos", desc: "UK Police, Ambulance, Fire & Coastguard emergency dispatch.", icon: "phone" },
    { name: "European Emergency Line", number: "112", category: "sos", desc: "Works across the UK and all EU countries from any mobile phone.", icon: "shield" },
    { name: "NHS Non-Emergency Medical", number: "111", category: "medical", desc: "24/7 urgent medical advice when it is not a 999 emergency.", icon: "activity" },
    { name: "Samaritans Crisis Support", number: "116123", category: "medical", desc: "Free 24/7 confidential emotional support helpline.", icon: "smile" },
    { name: "National Domestic Abuse Helpline", number: "0808-2000-247", category: "women", desc: "Free 24/7 support operated by Refuge.", icon: "sparkles" },
    { name: "Non-Emergency Police", number: "101", category: "safety", desc: "Report non-urgent crime or safety concerns across the UK.", icon: "user-check" }
  ],
  eu: [
    { name: "EU Universal Emergency Number", number: "112", category: "sos", desc: "Free 24/7 police, ambulance, and fire across all 27 EU countries.", icon: "phone" },
    { name: "Medical On-Call Service", number: "116117", category: "medical", desc: "Urgent out-of-hours medical care helpline across EU states.", icon: "activity" },
    { name: "Emotional Support Helpline", number: "116123", category: "medical", desc: "EU-wide harmonized emotional support and crisis counseling.", icon: "smile" },
    { name: "Child Helpline", number: "116111", category: "women", desc: "Free confidential support for children and young people.", icon: "heart" },
    { name: "Missing Children Hotline", number: "116000", category: "women", desc: "24/7 European hotline for missing children reports.", icon: "alert-triangle" }
  ],
  au: [
    { name: "Triple Zero Emergency", number: "000", category: "sos", desc: "Police, Fire, and Ambulance anywhere in Australia.", icon: "phone" },
    { name: "Mobile Emergency Line", number: "112", category: "sos", desc: "Works on GSM mobile phones even when outside your carrier network.", icon: "shield" },
    { name: "Lifeline Crisis Support", number: "13-11-14", category: "medical", desc: "24/7 national crisis support and suicide prevention.", icon: "smile" },
    { name: "Poisons Information Centre", number: "13-11-26", category: "medical", desc: "24/7 toxicology & poisoning advice across Australia.", icon: "skull" },
    { name: "1800RESPECT Support", number: "1800-737-732", category: "women", desc: "24/7 domestic, family, and sexual violence counseling.", icon: "sparkles" }
  ],
  ae: [
    { name: "UAE Police Emergency", number: "999", category: "sos", desc: "Immediate police dispatch across the United Arab Emirates.", icon: "shield" },
    { name: "National Ambulance", number: "998", category: "medical", desc: "24/7 emergency medical and ambulance dispatch in the UAE.", icon: "ambulance" },
    { name: "Civil Defence / Fire", number: "997", category: "sos", desc: "24/7 fire and rescue services across the UAE.", icon: "flame" },
    { name: "Coast Guard Rescue", number: "996", category: "safety", desc: "Maritime distress and coast guard emergency dispatch.", icon: "landmark" }
  ],
  jp: [
    { name: "Japan Police Emergency", number: "110", category: "sos", desc: "24/7 nationwide police emergency hotline in Japan.", icon: "shield" },
    { name: "Fire & Ambulance", number: "119", category: "medical", desc: "24/7 medical ambulance and fire rescue in Japan.", icon: "ambulance" },
    { name: "Maritime Emergency", number: "118", category: "safety", desc: "Japan Coast Guard emergency reporting number.", icon: "landmark" },
    { name: "Tokyo Medical Advice", number: "#7119", category: "medical", desc: "24/7 consultation to check whether to call an ambulance.", icon: "activity" }
  ]
};
const EMERGENCY_DIRECTORY = REGIONAL_DIRECTORIES.global;

function detectDefaultRegion() {
  try {
    const saved = localStorage.getItem('aegis_region');
    if (saved && REGIONAL_DIRECTORIES[saved]) return saved;
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').toLowerCase();
    const lang = (navigator.language || '').toLowerCase();
    if (tz.includes('kolkata') || tz.includes('calcutta') || lang.endsWith('-in')) return 'in';
    if (tz.startsWith('america/')) return 'us';
    if (tz.includes('london') || lang === 'en-gb') return 'uk';
    if (tz.startsWith('australia/') || lang === 'en-au') return 'au';
    if (tz.includes('dubai') || tz.includes('riyadh')) return 'ae';
    if (tz.includes('tokyo') || lang.startsWith('ja')) return 'jp';
    if (tz.startsWith('europe/')) return 'eu';
  } catch { /* ignore */ }
  return 'global';
}

let activeRegion = detectDefaultRegion();

function getActiveDirectory() {
  return REGIONAL_DIRECTORIES[activeRegion] || REGIONAL_DIRECTORIES.global;
}

// App States
let isSirenActive = false;
let isStrobeActive = false;
let isEmailActive = false;
let audioCtx = null;
let sirenOsc = null;
let modulator = null;
let sirenGain = null;
let gpsData = { lat: null, lng: null, accuracy: null };
let gpsWatchId = null;

// Real-Time SOS Session, Auth, Capacitor Mobile & Deduplication States
const CLIENT_ID_KEY = 'aegis_client_id';
const USER_PROFILE_KEY = 'aegis_user_profile';
const NATIVE_TOKEN_KEY = 'aegis_native_token';
let currentUser = null;
let activeParentAlertId = null;
let initialSosHadLocation = false;
let lastSentCoords = null;
let lastLocationUpdateSentTs = 0;
let lastSosClickTs = 0;
let sosCooldownUntilTs = 0;
let sosDispatchInFlight = false;
let sosDispatchSessionActive = false;
let queueFlushInFlight = false;
let lastFailedSosAttempt = null;
let gpsWatchMode = 'browser';

function isCapacitorNative() {
  return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
}

function getCapacitorGeolocation() {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Geolocation) || null;
}

function getApiBaseUrl() {
  const configured = (window.AEGIS_CONFIG && typeof window.AEGIS_CONFIG.API_BASE_URL === 'string')
    ? window.AEGIS_CONFIG.API_BASE_URL.trim().replace(/\/+$/, '')
    : '';
  if (configured) return configured;
  return '';
}

function apiUrl(endpointPath) {
  const base = getApiBaseUrl();
  if (!base) return endpointPath;
  return `${base}${endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`}`;
}

function getStoredNativeToken() {
  try { return localStorage.getItem(NATIVE_TOKEN_KEY) || ''; }
  catch { return ''; }
}

function setStoredNativeToken(token) {
  try {
    if (token) localStorage.setItem(NATIVE_TOKEN_KEY, token);
    else localStorage.removeItem(NATIVE_TOKEN_KEY);
  } catch { /* ignore */ }
}

let csrfTokenValue = '';
let csrfFetchPromise = null;

function syncCsrfHiddenInputs(token) {
  ['login-csrf-token', 'signup-csrf-token'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = token || '';
  });
}

async function ensureCsrfToken(forceRefresh = false) {
  if (!forceRefresh && csrfTokenValue) return csrfTokenValue;
  if (!navigator.onLine) return csrfTokenValue || '';
  if (!forceRefresh && csrfFetchPromise) return csrfFetchPromise;

  csrfFetchPromise = fetch(apiUrl('/api/csrf-token'), { credentials: 'include' })
    .then((res) => (res.ok ? res.json() : {}))
    .then((data) => {
      if (data && data.csrfToken) {
        csrfTokenValue = data.csrfToken;
        syncCsrfHiddenInputs(csrfTokenValue);
      }
      return csrfTokenValue;
    })
    .catch(() => csrfTokenValue || '')
    .finally(() => { csrfFetchPromise = null; });

  return csrfFetchPromise;
}

async function apiFetch(endpointPath, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const headers = { ...(options.headers || {}) };
  if (isCapacitorNative()) {
    headers['X-AEGIS-Client'] = 'capacitor';
    const nativeToken = getStoredNativeToken();
    if (nativeToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${nativeToken}`;
    }
  }
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const token = await ensureCsrfToken(false);
    if (token && !headers['X-CSRF-Token']) {
      headers['X-CSRF-Token'] = token;
    }
  }

  let res = await fetch(apiUrl(endpointPath), {
    ...options,
    credentials: 'include',
    headers
  });

  if (res.status === 403 && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && navigator.onLine) {
    const cloned = await res.clone().json().catch(() => ({}));
    if (String(cloned.error || '').toLowerCase().includes('csrf')) {
      const fresh = await ensureCsrfToken(true);
      if (fresh) {
        headers['X-CSRF-Token'] = fresh;
        res = await fetch(apiUrl(endpointPath), {
          ...options,
          credentials: 'include',
          headers
        });
      }
    }
  }
  return res;
}

async function getCurrentPositionUnified(geoOptions) {
  const nativeGeo = isCapacitorNative() ? getCapacitorGeolocation() : null;
  if (nativeGeo) {
    try {
      const perm = await nativeGeo.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        await nativeGeo.requestPermissions();
      }
    } catch { /* proceed to getCurrentPosition which surfaces permission error cleanly */ }
    return nativeGeo.getCurrentPosition(geoOptions);
  }
  if (!navigator.geolocation) {
    throw new Error('Geolocation unavailable');
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, geoOptions);
  });
}

function getOrCreateClientUserId() {
  if (currentUser && currentUser.id) return `user-${currentUser.id}`;
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return 'anonymous-device';
  }
}

function getUserProfile() {
  if (currentUser) {
    return {
      name: currentUser.fullName || '',
      email: currentUser.email || '',
      phone: currentUser.phone || '',
      emergencyContactName: currentUser.emergencyContactName || '',
      emergencyContactPhone: currentUser.emergencyContactPhone || '',
      bloodGroup: currentUser.bloodGroup || '',
      medicalConditions: currentUser.medicalConditions || '',
      homeAddress: currentUser.homeAddress || ''
    };
  }
  try {
    const stored = JSON.parse(localStorage.getItem(USER_PROFILE_KEY) || '{}');
    return {
      name: (stored.name || '').trim(),
      email: (stored.email || '').trim(),
      phone: (stored.phone || '').trim()
    };
  } catch {
    return { name: '', email: '', phone: '' };
  }
}

function escapeClientHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSosProfileSummary() {
  const summaryEl = document.getElementById('sos-profile-summary');
  if (!summaryEl) return;
  if (!currentUser) {
    summaryEl.textContent = 'Sign in required before dispatching SOS alerts.';
    return;
  }
  const extraParts = [];
  if (currentUser.bloodGroup) extraParts.push(`Blood: ${escapeClientHtml(currentUser.bloodGroup)}`);
  if (currentUser.medicalConditions) extraParts.push(`Medical: ${escapeClientHtml(currentUser.medicalConditions)}`);
  summaryEl.innerHTML = [
    `<strong>${escapeClientHtml(currentUser.fullName)}</strong> (${escapeClientHtml(currentUser.phone)})`,
    `Emergency Contact: <strong>${escapeClientHtml(currentUser.emergencyContactName)}</strong> (${escapeClientHtml(currentUser.emergencyContactPhone)})`,
    extraParts.length ? extraParts.join(' • ') : null
  ].filter(Boolean).join('<br>');
}

function renderSosHistoryList(events, pendingSosItems = []) {
  const box = document.getElementById('sos-history-box');
  const list = document.getElementById('sos-history-list');
  if (!box || !list) return;

  const combined = [
    ...pendingSosItems.map((item) => ({
      id: 'Pending SOS',
      status: 'queued_offline',
      maps_link: item.payload?.lat && item.payload?.lng ? '1' : '',
      created_at: item.createdAt || item.payload?.timestamp || new Date().toISOString()
    })),
    ...(Array.isArray(events) ? events : [])
  ];

  if (combined.length === 0) {
    box.style.display = 'none';
    return;
  }

  list.innerHTML = '';
  for (const evt of combined.slice(0, 5)) {
    const li = document.createElement('li');
    const timeStr = evt.created_at ? new Date(evt.created_at).toLocaleString() : '';
    const locLabel = evt.maps_link ? 'GPS' : 'No GPS';
    const statusLabel =
      evt.status === 'accepted_by_provider'
        ? 'Sent'
        : evt.status === 'queued_offline'
          ? 'Queued offline'
          : 'Failed';
    li.textContent = `${evt.id} • ${statusLabel} (${locLabel}) • ${timeStr}`;
    list.appendChild(li);
  }
  box.style.display = 'block';
}

async function loadSosHistory() {
  if (!currentUser) return;
  const idb = window.AegisIDB;
  const pending = idb ? (await idb.getPendingSync()).filter((x) => x.kind === 'sos_alert') : [];

  // Always show cached IndexedDB history immediately (essential when offline)
  if (idb) {
    const cachedEvents = await idb.getCachedSosEvents();
    if (cachedEvents.length > 0 || pending.length > 0) {
      renderSosHistoryList(cachedEvents, pending);
    }
  }

  if (!navigator.onLine) return;

  try {
    const res = await apiFetch('/api/sos-events');
    if (!res.ok) return;
    const data = await res.json();
    if (data.ok && Array.isArray(data.events)) {
      if (idb) await idb.setCachedSosEvents(data.events);
      const latestPending = idb ? (await idb.getPendingSync()).filter((x) => x.kind === 'sos_alert') : [];
      renderSosHistoryList(data.events, latestPending);
    }
  } catch {
    /* keep cached IndexedDB history when network fails */
  }
}

// Offline SOS queue (persisted in localStorage + IndexedDB)
const EMAIL_QUEUE_KEY = 'aegis_sos_queue';

function getEmailQueue() {
  try { return JSON.parse(localStorage.getItem(EMAIL_QUEUE_KEY) || '[]'); }
  catch { return []; }
}

function saveEmailQueue(queue) {
  try { localStorage.setItem(EMAIL_QUEUE_KEY, JSON.stringify(queue)); }
  catch { /* storage full — ignore */ }
}

function enqueueEmail(lat, lng, accuracy, options = {}) {
  const queue = getEmailQueue();
  const idempotencyKey = options.idempotencyKey || `${getOrCreateClientUserId()}-q-${Date.now()}`;
  const existingIdx = queue.findIndex((item) => item.idempotencyKey && item.idempotencyKey === idempotencyKey);
  const entry = {
    lat,
    lng,
    accuracy,
    locationStatus: options.locationStatus || null,
    idempotencyKey,
    eventType: options.eventType || 'initial',
    parentAlertId: options.parentAlertId || null,
    timestamp: new Date().toISOString()
  };
  if (existingIdx >= 0) {
    queue[existingIdx] = entry;
  } else {
    queue.push(entry);
  }
  saveEmailQueue(queue);
  if (window.AegisIDB) {
    window.AegisIDB.addPendingSync('sos_alert', entry, idempotencyKey)
      .then(() => {
        loadSosHistory();
        updateOnlineStatus();
      })
      .catch(() => {});
  }
  showQueueBadge();
}

async function removeQueuedSosByKey(idempotencyKey) {
  if (!idempotencyKey) return;
  const filtered = getEmailQueue().filter((item) => item.idempotencyKey !== idempotencyKey);
  saveEmailQueue(filtered);
  showQueueBadge();
  if (window.AegisIDB) {
    const items = await window.AegisIDB.getPendingSync().catch(() => []);
    for (const rec of items) {
      if (rec.kind === 'sos_alert' && (rec.payload?.idempotencyKey === idempotencyKey || rec.dedupeKey === idempotencyKey)) {
        await window.AegisIDB.removePendingSync(rec.id).catch(() => {});
      }
    }
  }
}

function showQueueBadge() {
  const q = getEmailQueue();
  const badge = document.getElementById('offline-queue-badge');
  if (!badge) return;
  if (q.length > 0) {
    badge.style.display = 'inline-flex';
    badge.innerText = `📤 ${q.length} SOS queued (will send on reconnect)`;
  } else {
    badge.style.display = 'none';
  }
}

async function flushEmailQueue() {
  if (!currentUser || queueFlushInFlight || !navigator.onLine) return;

  // Merge localStorage queue with any SOS items stored only in IndexedDB
  const idb = window.AegisIDB;
  const idbItems = idb ? (await idb.getPendingSync()).filter((x) => x.kind === 'sos_alert') : [];
  const localQueue = getEmailQueue();
  const mergedMap = new Map();
  for (const item of localQueue) {
    mergedMap.set(item.idempotencyKey || `${item.timestamp}-${mergedMap.size}`, { item, idbId: null });
  }
  for (const rec of idbItems) {
    const key = rec.payload?.idempotencyKey || rec.dedupeKey || `idb-${rec.id}`;
    if (mergedMap.has(key)) {
      mergedMap.get(key).idbId = rec.id;
    } else if (rec.payload) {
      mergedMap.set(key, { item: rec.payload, idbId: rec.id });
    }
  }
  const combinedQueue = Array.from(mergedMap.values());
  if (combinedQueue.length === 0) return;

  queueFlushInFlight = true;
  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge sending';
    emailStatusBadge.innerText = 'Sending SOS...';
  }

  try {
    const remaining = [];
    let sentCount = 0;
    let lastError = null;
    let cooldownDelaySec = 0;
    for (const { item, idbId } of combinedQueue) {
      const useLat = item.lat || gpsData.lat || null;
      const useLng = item.lng || gpsData.lng || null;
      const useAcc = (useLat && useLng) ? (item.accuracy ?? gpsData.accuracy ?? null) : null;
      const res = await sendViaBackendSOS(useLat, useLng, useAcc, {
        eventType: item.eventType || 'initial',
        parentAlertId: item.parentAlertId || null,
        idempotencyKey: item.idempotencyKey || undefined,
        locationStatus: item.locationStatus || undefined
      });
      if (res.ok) {
        sentCount += 1;
        if (idb && typeof idbId !== 'undefined' && idbId !== null) {
          await idb.removePendingSync(idbId);
        }
      } else {
        if (res.status === 'cooldown_active' && res.retryAfterSeconds) {
          cooldownDelaySec = Math.max(cooldownDelaySec, Number(res.retryAfterSeconds) || 5);
        }
        lastError = res.error || lastError;
        remaining.push(item);
      }
    }
    saveEmailQueue(remaining);
    showQueueBadge();
    if (remaining.length === 0 && sentCount > 0) {
      if (emailStatusBadge) {
        emailStatusBadge.className = 'email-status-badge sent';
        emailStatusBadge.innerText = 'Help request sent';
      }
      const retryBtn = document.getElementById('sos-retry-btn');
      if (retryBtn) retryBtn.style.display = 'none';
      showToast(`Help request sent (${sentCount} queued alert(s))`);
      loadSosHistory();
    } else if (remaining.length > 0) {
      if (cooldownDelaySec > 0 && navigator.onLine) {
        setTimeout(() => { flushEmailQueue(); }, (cooldownDelaySec + 1) * 1000);
      }
      if (emailStatusBadge) {
        emailStatusBadge.className = 'email-status-badge error';
        emailStatusBadge.innerText = 'Failed - Retry';
      }
      if (lastError) {
        showToast(`Failed - Retry (${lastError})`);
      }
    }
  } finally {
    queueFlushInFlight = false;
  }
}

async function flushPendingProfileUpdates() {
  if (!currentUser || !navigator.onLine || !window.AegisIDB) return;
  const pending = (await window.AegisIDB.getPendingSync()).filter((x) => x.kind === 'profile_update');
  if (pending.length === 0) return;

  let syncedAny = false;
  for (const record of pending) {
    try {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record.payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.user) {
        currentUser = data.user;
        await window.AegisIDB.setCachedProfile(data.user);
        await window.AegisIDB.removePendingSync(record.id);
        syncedAny = true;
      } else if (res.status >= 400 && res.status < 500) {
        // Validation/permanent failure — drop bad pending item so it doesn't loop forever
        await window.AegisIDB.removePendingSync(record.id);
      }
    } catch {
      // Still unreachable; keep in IndexedDB for next reconnect
      return;
    }
  }

  if (syncedAny) {
    const userPill = document.getElementById('auth-user-pill');
    if (userPill) userPill.textContent = currentUser.fullName;
    renderSosProfileSummary();
    populateProfileEditForm(currentUser);
    showToast('Offline profile updates synced to server.');
  }
}

async function flushPendingSync() {
  if (!currentUser || !navigator.onLine) return;
  await flushPendingProfileUpdates();
  await flushEmailQueue();
  updateOnlineStatus();
}

// ── GPS Persistence (survives page refresh, works 100% offline) ───────────────
// Device GPS chip uses satellite signals — ZERO internet required.
// We cache every fix in localStorage so it's instantly available on SOS press.
const GPS_STORE_KEY = 'aegis_last_gps';

function persistGPS(lat, lng, accuracy) {
  try {
    localStorage.setItem(GPS_STORE_KEY, JSON.stringify({
      lat, lng, accuracy,
      ts: Date.now()
    }));
  } catch { /* storage full — ignore */ }
}

function loadPersistedGPS() {
  try {
    const stored = JSON.parse(localStorage.getItem(GPS_STORE_KEY) || 'null');
    if (stored && stored.lat && stored.lng) {
      // Use persisted GPS if it's less than 30 minutes old
      if (Date.now() - stored.ts < 30 * 60 * 1000) {
        return stored;
      }
    }
  } catch { /* ignore */ }
  return null;
}



// DOM Elements
const searchInput = document.getElementById('search-input');
const contactsContainer = document.getElementById('directory-list');
const toast = document.getElementById('toast');
const navTabs = document.querySelectorAll('.nav-tab');
const viewPanels = document.querySelectorAll('.view-panel');
const connectionPill = document.getElementById('connection-pill');
const tickerBanner = document.getElementById('emergency-ticker-banner');

// SOS View Elements
const sosBtn = document.getElementById('sos-btn');
const sirenToggle = document.getElementById('siren-toggle');
const strobeToggle = document.getElementById('strobe-toggle');
const volumeSlider = document.getElementById('volume-slider');
const strobeOverlay = document.getElementById('strobe-overlay');
const sosTitleText = document.getElementById('sos-title-text');
const sosSubText = document.getElementById('sos-sub-text');

// Email SOS Elements
const emailStatusBadge = document.getElementById('email-status-badge');
const sendEmailBtn = document.getElementById('send-email-btn');

// Location UI Elements
const latDisplay = document.getElementById('lat-display');
const lngDisplay = document.getElementById('lng-display');
const copyGpsBtn = document.getElementById('copy-gps-btn');
const shareGpsBtn = document.getElementById('share-gps-btn');
const refreshGpsBtn = document.getElementById('refresh-gps-btn');

// Personal Contacts View Elements — removed

// Initialize Lucide Icons Helper
function renderIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// 2. Load Emergency Directory with Category Filter + Visible Numbers
let activeCategory = 'all';

function renderDirectory(data) {
  contactsContainer.innerHTML = '';
  const countPill = document.getElementById('directory-count');
  if (countPill) {
    countPill.textContent = `${data.length} ${data.length === 1 ? 'service' : 'services'}`;
  }

  if (data.length === 0) {
    contactsContainer.innerHTML = `
      <div class="empty-placeholder">
        <i data-lucide="search-code"></i>
        <p>No matching contacts found. Try a different query.</p>
      </div>
    `;
    renderIcons();
    return;
  }

  data.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = `emergency-card ${item.category}`;
    card.style.animationDelay = `${index * 0.03}s`;

    let cardIconHTML = `<i data-lucide="${item.icon}"></i>`;
    if (item.number === "139") {
      cardIconHTML = `
        <svg class="railway-logo-svg" viewBox="0 0 100 100" fill="none" stroke="currentColor" xmlns="http://www.w3.org/2000/svg">
          <path d="M25 74 h50 M30 80 h40" stroke-width="2.5" stroke-linecap="round" />
          <polygon points="50,15 52.5,21.5 59.5,21.5 54,25 56,31.5 50,27.5 44,31.5 46,25 40.5,21.5 47.5,21.5" fill="currentColor" stroke="none" />
          <circle cx="50" cy="50" r="43" stroke-width="2.5" stroke-dasharray="6 4" />
          <circle cx="50" cy="50" r="37" stroke-width="1.5" />
          <path d="M34 65 h32 v-14 h-3 v-6 h-8 v4 h-10 v-4 h-8 v14 h-3 v6 Z" fill="currentColor" stroke="none" />
          <path class="steam-wave-1" d="M43 40 q2.5 -4.5 0 -8" stroke-width="2" stroke-linecap="round" />
          <path class="steam-wave-2" d="M48 40 q-2.5 -4.5 0 -8" stroke-width="2" stroke-linecap="round" />
          <path class="steam-wave-3" d="M53 40 q2.5 -4.5 0 -8" stroke-width="2" stroke-linecap="round" />
        </svg>
      `;
    }

    card.innerHTML = `
      <div class="card-info">
        <div class="card-icon">
          ${cardIconHTML}
        </div>
        <div class="card-details">
          <div class="card-title-row">
            <h3>${item.name}</h3>
            <span class="card-number-badge">${item.number}</span>
          </div>
          <p>${item.desc}</p>
        </div>
      </div>
      <div class="card-actions">
        <button class="action-btn copy-btn" data-number="${item.number}" data-name="${item.name}" title="Copy Number">
          <i data-lucide="copy"></i>
        </button>
        <a href="tel:${item.number}" class="action-btn call-btn" title="Call Service">
          <i data-lucide="phone-call"></i>
        </a>
      </div>
    `;

    card.querySelector('.copy-btn').addEventListener('click', () => {
      window.copyText(item.number, item.name);
    });
    contactsContainer.appendChild(card);
  });
  renderIcons();
}

// 3. Search and Category Filter
function applyDirectoryFilters() {
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
  const sourceList = getActiveDirectory();
  const filtered = sourceList.filter(item => {
    const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
    const matchesQuery = !query ||
      item.name.toLowerCase().includes(query) ||
      item.number.toLowerCase().includes(query) ||
      item.desc.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });
  renderDirectory(filtered);
}

function handleSearch() {
  applyDirectoryFilters();
}

// Copy Action Helper with Toast Alert
window.copyText = function (text, name) {
  if (!navigator.clipboard || !navigator.clipboard.writeText) {
    showToast("Clipboard unavailable. Please dial manually.");
    return;
  }
  navigator.clipboard.writeText(text).then(() => {
    showToast(`Copied ${name} (${text}) to clipboard!`);
  }).catch(() => {
    showToast("Failed to copy. Please dial manually.");
  });
};

let toastTimer = null;
function showToast(message) {
  toast.querySelector('.toast-text').innerText = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}

// 4. Tab Swapping Logic
navTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.tab;

    navTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    viewPanels.forEach(panel => {
      panel.classList.remove('active');
      if (panel.id === `${target}-view`) {
        panel.classList.add('active');
      }
    });

    // Lazy load GPS only if permission was already granted (never prompt unexpectedly)
    if (target === 'sos') {
      fetchLocation({ allowPrompt: false });
    }
  });
});

// 5. Synthesized Siren (Web Audio API)
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function startSirenAlert() {
  initAudio();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  sirenOsc = audioCtx.createOscillator();
  modulator = audioCtx.createOscillator();
  const modGain = audioCtx.createGain();
  sirenGain = audioCtx.createGain();

  // Wailing yelp wave
  sirenOsc.type = 'sawtooth';
  sirenOsc.frequency.value = 750; // central frequency

  // Modulator creates the frequency swing (siren effect)
  modulator.type = 'sine';
  modulator.frequency.value = 2.2; // rate of oscillation (cycles per second)
  modGain.gain.value = 250; // sweep width +/- 250Hz

  // Connect modulator to carrier oscillator frequency
  modulator.connect(modGain);
  modGain.connect(sirenOsc.frequency);

  // Set gain node and connect to output
  const vol = parseFloat(volumeSlider.value);
  sirenGain.gain.setValueAtTime(0, audioCtx.currentTime);
  sirenGain.gain.linearRampToValueAtTime(vol, audioCtx.currentTime + 0.1);

  sirenOsc.connect(sirenGain);
  sirenGain.connect(audioCtx.destination);

  sirenOsc.start();
  modulator.start();
}

function stopSirenAlert() {
  try {
    if (sirenOsc) {
      sirenOsc.stop();
      sirenOsc.disconnect();
      sirenOsc = null;
    }
    if (modulator) {
      modulator.stop();
      modulator.disconnect();
      modulator = null;
    }
    if (sirenGain) {
      sirenGain.disconnect();
      sirenGain = null;
    }
  } catch (err) {
    console.error("Audio cleanup error:", err);
  }
}

// 6. Real-Time Backend SOS Email Notification Dispatcher
function formatLocalDateTime(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const localDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const localTime = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const offsetMin = -now.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  const utcOffset = `UTC${sign}${pad(Math.floor(absMin / 60))}:${pad(absMin % 60)}`;
  let tzName = '';
  try {
    tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch { /* ignore */ }
  const timezone = tzName ? `${tzName} (${utcOffset})` : utcOffset;
  return { localDate, localTime, timezone, isoTimestamp: now.toISOString() };
}

async function sendViaBackendSOS(lat, lng, accuracy = null, options = {}) {
  const eventType = options.eventType || 'initial';
  const dt = formatLocalDateTime();
  const payload = {
    eventType,
    clientUserId: getOrCreateClientUserId(),
    idempotencyKey: options.idempotencyKey || undefined,
    parentAlertId: options.parentAlertId || undefined,
    user: getUserProfile(),
    location: {
      latitude: lat,
      longitude: lng,
      accuracy,
      status: (lat && lng) ? 'GPS coordinates attached' : (options.locationStatus || 'Not available')
    },
    localDate: dt.localDate,
    localTime: dt.localTime,
    timezone: dt.timezone,
    timestamp: dt.isoTimestamp
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const response = await apiFetch('/api/sos-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      signal: controller.signal
    });

    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      showAuthScreen('Session expired. Please log in again.');
      return { ok: false, status: 'unauthorized', error: 'Please log in first.', retryable: false };
    }
    if (response.ok && data.ok && data.status === 'accepted_by_provider') {
      return {
        ok: true,
        status: data.status,
        alertId: data.alertId,
        provider: data.provider || 'unknown',
        duplicate: Boolean(data.duplicate),
        locationAttached: Boolean(data.locationAttached),
        cooldownSeconds: data.cooldownSeconds || 10
      };
    }
    return {
      ok: false,
      status: data.status || 'provider_error',
      alertId: data.alertId || null,
      retryAfterSeconds: data.retryAfterSeconds || 0,
      error: data.error || `Server error (${response.status})`,
      retryable: response.status >= 500
    };
  } catch (err) {
    return {
      ok: false,
      status: 'network_error',
      error: err.name === 'AbortError' ? 'Request timed out' : 'Network unavailable',
      retryable: true
    };
  } finally {
    clearTimeout(timer);
  }
}

async function sendEmailSOSAlert(lat, lng, accuracy = null, options = {}) {
  const isUpdate = options.eventType === 'location_update';
  const retryBtn = document.getElementById('sos-retry-btn');
  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge sending';
    emailStatusBadge.innerText = 'Sending SOS...';
  }
  if (retryBtn && !isUpdate) retryBtn.style.display = 'none';

  if (!navigator.onLine) {
    lastFailedSosAttempt = { lat, lng, accuracy, options };
    enqueueEmail(lat, lng, accuracy, options);
    if (emailStatusBadge) {
      emailStatusBadge.className = 'email-status-badge error';
      emailStatusBadge.innerText = 'Failed - Retry';
    }
    if (retryBtn) retryBtn.style.display = 'flex';
    showToast('Offline: SOS queued and will retry automatically on reconnect.');
    return false;
  }

  if (!isUpdate) {
    showToast('Sending SOS...');
  }

  const result = await sendViaBackendSOS(lat, lng, accuracy, options);
  if (result.ok) {
    lastFailedSosAttempt = null;
    if (options.replacesKey) {
      await removeQueuedSosByKey(options.replacesKey);
    }
    if (options.idempotencyKey) {
      await removeQueuedSosByKey(options.idempotencyKey);
    }
    if (!isUpdate) {
      activeParentAlertId = result.alertId;
      initialSosHadLocation = Boolean(result.locationAttached);
      sosCooldownUntilTs = Date.now() + ((result.cooldownSeconds || 10) * 1000);
      if (lat && lng) {
        lastSentCoords = { lat: Number(lat), lng: Number(lng) };
        lastLocationUpdateSentTs = Date.now();
      }
    } else if (lat && lng) {
      lastSentCoords = { lat: Number(lat), lng: Number(lng) };
      lastLocationUpdateSentTs = Date.now();
      initialSosHadLocation = true;
    }

    if (emailStatusBadge) {
      emailStatusBadge.className = 'email-status-badge sent';
      emailStatusBadge.innerText = 'Help request sent';
    }
    if (retryBtn) retryBtn.style.display = 'none';
    showToast(
      result.locationAttached
        ? `Help request sent • Live Map Link Attached (${result.alertId})`
        : `Help request sent (${result.alertId}) — GPS Not available`
    );
    loadSosHistory();
    return true;
  }

  lastFailedSosAttempt = { lat, lng, accuracy, options };
  if (result.retryable) {
    enqueueEmail(lat, lng, accuracy, options);
  }
  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge error';
    emailStatusBadge.innerText = 'Failed - Retry';
  }
  if (retryBtn && result.status !== 'cooldown_active') {
    retryBtn.style.display = 'flex';
  }
  showToast(`Failed - Retry (${result.error})`);
  return false;
}

// 7. Instant Zero-Delay SOS Panic Handler (Never forces browser permission popup)
async function isGeolocationGranted() {
  const nativeGeo = isCapacitorNative() ? getCapacitorGeolocation() : null;
  if (nativeGeo) {
    try {
      const perm = await nativeGeo.checkPermissions();
      return perm.location === 'granted' || perm.coarseLocation === 'granted';
    } catch {
      return false;
    }
  }
  if (!navigator.geolocation) return false;
  if (!navigator.permissions || !navigator.permissions.query) return false;
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state === 'granted';
  } catch {
    return false;
  }
}

async function prewarmGPS() {
  const cached = loadPersistedGPS();
  if (cached) {
    gpsData.lat = cached.lat;
    gpsData.lng = cached.lng;
    gpsData.accuracy = cached.accuracy || null;
    if (latDisplay && lngDisplay) {
      latDisplay.innerText = cached.lat;
      lngDisplay.innerText = cached.lng;
    }
    const sosLiveGpsText = document.getElementById('sos-live-gps-text');
    if (sosLiveGpsText) {
      sosLiveGpsText.innerText = `GPS LIVE: ${cached.lat}, ${cached.lng}`;
    }
  }

  // Only query GPS silently if permission is ALREADY granted (zero popup!)
  if (!(await isGeolocationGranted())) return;

  getCurrentPositionUnified({ enableHighAccuracy: false, timeout: 2500, maximumAge: 180000 })
    .then((pos) => updateLocationDisplay(pos))
    .catch(() => {});
}

async function triggerEmailWithLiveGPS(idempotencyKey = null) {
  if (sosDispatchInFlight) return;
  sosDispatchInFlight = true;
  const finish = (promise) => Promise.resolve(promise).finally(() => { sosDispatchInFlight = false; });

  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge sending';
    emailStatusBadge.innerText = 'Sending SOS...';
  }

  try {
    const pos = await getCurrentPositionUnified({ enableHighAccuracy: true, timeout: 5000, maximumAge: 10000 });
    updateLocationDisplay(pos);
    finish(sendEmailSOSAlert(
      pos.coords.latitude.toFixed(6),
      pos.coords.longitude.toFixed(6),
      pos.coords.accuracy,
      { idempotencyKey }
    ));
  } catch {
    showToast('Location unavailable or denied — sending SOS anyway.');
    finish(sendEmailSOSAlert(null, null, null, {
      idempotencyKey,
      locationStatus: 'Not available'
    }));
  }
}

let confirmIntervalId = null;
function requestSosConfirmation(onConfirm) {
  if (!currentUser) {
    showAuthScreen('Please log in to use SOS.');
    return;
  }
  const waitMs = sosCooldownUntilTs - Date.now();
  if (waitMs > 0) {
    showToast(`Please wait ${Math.ceil(waitMs / 1000)}s before triggering another SOS.`);
    return;
  }

  const modal = document.getElementById('sos-confirm-modal');
  const numEl = document.getElementById('sos-countdown-num');
  const sendNowBtn = document.getElementById('sos-confirm-send-btn');
  const cancelBtn = document.getElementById('sos-confirm-cancel-btn');
  if (!modal || !numEl || !sendNowBtn || !cancelBtn) {
    onConfirm();
    return;
  }

  let secondsLeft = 3;
  numEl.innerText = String(secondsLeft);
  modal.style.display = 'flex';

  const cleanup = () => {
    clearInterval(confirmIntervalId);
    confirmIntervalId = null;
    modal.style.display = 'none';
    sendNowBtn.onclick = null;
    cancelBtn.onclick = null;
  };

  sendNowBtn.onclick = () => {
    cleanup();
    onConfirm();
  };

  cancelBtn.onclick = () => {
    cleanup();
    showToast('SOS canceled.');
  };

  confirmIntervalId = setInterval(() => {
    secondsLeft -= 1;
    if (secondsLeft <= 0) {
      cleanup();
      onConfirm();
    } else {
      numEl.innerText = String(secondsLeft);
    }
  }, 1000);
}

function activatePanicSOS() {
  const container = document.getElementById('sos-view').querySelector('.sos-container');
  const now = Date.now();
  if (now - lastSosClickTs < 2500) return;
  lastSosClickTs = now;
  const idempotencyKey = `${getOrCreateClientUserId()}-${now}`;

  isSirenActive = sirenToggle.checked;
  isStrobeActive = strobeToggle.checked;
  isEmailActive = true;
  sosDispatchSessionActive = true;
  activeParentAlertId = null;
  initialSosHadLocation = false;
  lastSentCoords = null;
  lastLocationUpdateSentTs = 0;

  container.classList.add('active');
  if (tickerBanner) tickerBanner.classList.add('active');
  sosTitleText.innerText = 'SOS ACTIVATED';
  sosSubText.innerText = 'Emergency alert triggered. Tap button again to stop.';
  sosBtn.querySelector('p').innerText = 'STOP';

  triggerEmailWithLiveGPS(idempotencyKey);
  startWatchingLocation();

  if (isSirenActive) {
    try { startSirenAlert(); } catch (err) { console.warn('Audio error:', err); }
  }
  if (isStrobeActive) {
    strobeOverlay.classList.add('active');
  }
}

function toggleSOS() {
  const container = document.getElementById('sos-view').querySelector('.sos-container');

  if (!isSirenActive && !isStrobeActive && !isEmailActive) {
    requestSosConfirmation(activatePanicSOS);
  } else {
    // Turning SOS OFF
    container.classList.remove('active');
    if (tickerBanner) tickerBanner.classList.remove('active');
    sosTitleText.innerText = "Emergency SOS Panic";
    sosSubText.innerText = "Tap button in danger to trigger loud alerts & visuals.";
    sosBtn.querySelector('p').innerText = "SOS";

    const sosBtnSubtext = document.getElementById('sos-btn-subtext');
    if (sosBtnSubtext) {
      sosBtnSubtext.innerText = "TAP IN CRISIS";
    }

    stopSirenAlert();
    strobeOverlay.classList.remove('active');
    isSirenActive = false;
    isStrobeActive = false;
    isEmailActive = false;
    sosDispatchSessionActive = false;
    activeParentAlertId = null;
    lastSentCoords = null;

    stopWatchingLocation();

    if (emailStatusBadge) {
      emailStatusBadge.className = 'email-status-badge idle';
      emailStatusBadge.innerText = 'Ready';
    }
  }
}

// Handle live adjustments during active siren
volumeSlider.addEventListener('input', (e) => {
  if (isSirenActive && sirenGain) {
    sirenGain.gain.setValueAtTime(parseFloat(e.target.value), audioCtx.currentTime);
  }
});

// Auto-stop audio if toggles are clicked off
sirenToggle.addEventListener('change', () => {
  if (!sirenToggle.checked && isSirenActive) {
    stopSirenAlert();
    isSirenActive = false;
  } else if (sirenToggle.checked && document.getElementById('sos-view').querySelector('.sos-container').classList.contains('active')) {
    startSirenAlert();
    isSirenActive = true;
  }
});

strobeToggle.addEventListener('change', () => {
  if (!strobeToggle.checked && isStrobeActive) {
    strobeOverlay.classList.remove('active');
    isStrobeActive = false;
  } else if (strobeToggle.checked && document.getElementById('sos-view').querySelector('.sos-container').classList.contains('active')) {
    strobeOverlay.classList.add('active');
    isStrobeActive = true;
  }
});

sosBtn.addEventListener('click', toggleSOS);

// 7. Geolocation Tracker
async function fetchLocation({ allowPrompt = false } = {}) {
  if (!allowPrompt && !(await isGeolocationGranted())) {
    const cached = loadPersistedGPS();
    if (cached) {
      gpsData.lat = cached.lat;
      gpsData.lng = cached.lng;
      gpsData.accuracy = cached.accuracy || null;
      latDisplay.innerText = cached.lat;
      lngDisplay.innerText = cached.lng;
    } else if (!gpsData.lat) {
      latDisplay.innerText = "Tap refresh for GPS";
      lngDisplay.innerText = "Optional";
      const sosLiveGpsText = document.getElementById('sos-live-gps-text');
      if (sosLiveGpsText) {
        sosLiveGpsText.innerText = 'GPS: Optional (SOS ready)';
      }
    }
    return;
  }

  if (!gpsData.lat || !gpsData.lng) {
    latDisplay.innerText = "Locating...";
    lngDisplay.innerText = "Locating...";
  }

  const refreshBtn = document.getElementById('refresh-gps-btn');
  if (refreshBtn) refreshBtn.classList.add('refresh-spinning');

  if (!isCapacitorNative() && !navigator.geolocation) {
    if (!gpsData.lat) {
      latDisplay.innerText = "Not Supported";
      lngDisplay.innerText = "Not Supported";
    }
    if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
    return;
  }

  try {
    const position = await getCurrentPositionUnified({ enableHighAccuracy: false, timeout: 2000, maximumAge: 120000 });
    updateLocationDisplay(position);
    if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
  } catch {
    try {
      const position = await getCurrentPositionUnified({ enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 });
      updateLocationDisplay(position);
      if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
    } catch (error) {
      console.warn("Location error:", error);
      const cached = loadPersistedGPS();
      if (cached) {
        gpsData.lat = cached.lat;
        gpsData.lng = cached.lng;
        latDisplay.innerText = `${cached.lat} (cached)`;
        lngDisplay.innerText = `${cached.lng} (cached)`;
      } else {
        latDisplay.innerText = "Permission Denied";
        lngDisplay.innerText = "Unavailable";
      }
      if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
    }
  }
}

function haversineMeters(a, b) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function updateLocationDisplay(position) {
  gpsData.lat = position.coords.latitude.toFixed(6);
  gpsData.lng = position.coords.longitude.toFixed(6);
  gpsData.accuracy = position.coords.accuracy;

  // ✅ Persist every GPS fix to localStorage — survives offline/refresh
  persistGPS(gpsData.lat, gpsData.lng, position.coords.accuracy);

  latDisplay.innerText = gpsData.lat;
  lngDisplay.innerText = gpsData.lng;

  // Live Location Badge & Button Subtext Updates
  const sosLiveGpsText = document.getElementById('sos-live-gps-text');
  const sosBtnSubtext = document.getElementById('sos-btn-subtext');

  if (sosLiveGpsText) {
    sosLiveGpsText.innerText = `GPS LIVE: ${gpsData.lat}, ${gpsData.lng}`;
  }

  const sosContainer = document.getElementById('sos-view')?.querySelector('.sos-container');
  if (sosBtnSubtext && sosContainer && sosContainer.classList.contains('active')) {
    sosBtnSubtext.innerText = `📍 ${gpsData.lat}, ${gpsData.lng}`;
  }

  // Send follow-up location update if initial SOS had no GPS or user moved > 50m while SOS is active
  if ((isEmailActive || sosDispatchSessionActive) && navigator.onLine && !sosDispatchInFlight) {
    const newCoords = { lat: Number(gpsData.lat), lng: Number(gpsData.lng) };
    const needInitialLoc = !initialSosHadLocation && activeParentAlertId;
    const movedEnough = lastSentCoords && haversineMeters(lastSentCoords, newCoords) > 50 && (Date.now() - lastLocationUpdateSentTs > 15000);
    if (needInitialLoc || movedEnough) {
      sendEmailSOSAlert(gpsData.lat, gpsData.lng, gpsData.accuracy, {
        eventType: 'location_update',
        parentAlertId: activeParentAlertId
      });
    }
  }
}

async function startWatchingLocation() {
  const nativeGeo = isCapacitorNative() ? getCapacitorGeolocation() : null;
  if (!nativeGeo && !navigator.geolocation) return;
  if (!(await isGeolocationGranted())) return;

  await stopWatchingLocation(); // Clear any existing watcher

  if (!gpsData.lat || !gpsData.lng) {
    latDisplay.innerText = 'Tracking GPS...';
    lngDisplay.innerText = 'Tracking GPS...';
  }

  const watchOpts = {
    enableHighAccuracy: true,
    timeout: 20000,
    maximumAge: 30000
  };

  if (nativeGeo) {
    gpsWatchMode = 'capacitor';
    gpsWatchId = await nativeGeo.watchPosition(watchOpts, (position, err) => {
      if (position) {
        updateLocationDisplay(position);
      } else if (err) {
        console.warn('Native tracking error:', err);
      }
    });
    return;
  }

  gpsWatchMode = 'browser';
  gpsWatchId = navigator.geolocation.watchPosition(
    (position) => {
      updateLocationDisplay(position);
    },
    (error) => {
      console.warn('Real-time tracking error:', error);
      const cached = loadPersistedGPS();
      if (cached) {
        latDisplay.innerText = `${cached.lat} (cached)`;
        lngDisplay.innerText = `${cached.lng} (cached)`;
      } else {
        latDisplay.innerText = 'Acquiring...';
        lngDisplay.innerText = 'Acquiring...';
      }
    },
    watchOpts
  );
}

async function stopWatchingLocation() {
  if (gpsWatchId !== null) {
    const id = gpsWatchId;
    gpsWatchId = null;
    const nativeGeo = (gpsWatchMode === 'capacitor') ? getCapacitorGeolocation() : null;
    if (nativeGeo) {
      try { await nativeGeo.clearWatch({ id }); } catch { /* ignore */ }
    } else if (navigator.geolocation) {
      navigator.geolocation.clearWatch(id);
    }
  }
}

function copyLocation() {
  if (!gpsData.lat || !gpsData.lng) {
    showToast("Retrieve valid coordinates first!");
    return;
  }
  const text = `Emergency! Here is my location: https://www.google.com/maps?q=${gpsData.lat},${gpsData.lng} (Lat: ${gpsData.lat}, Lng: ${gpsData.lng})`;
  if (!navigator.clipboard || !navigator.clipboard.writeText) {
    showToast("Clipboard unavailable.");
    return;
  }
  navigator.clipboard.writeText(text).then(() => {
    showToast("Location copy successful!");
  }).catch(() => {
    showToast("Failed to copy location.");
  });
}

function shareLocation() {
  if (!gpsData.lat || !gpsData.lng) {
    showToast("Retrieve valid coordinates first!");
    return;
  }
  const text = `Emergency! Here is my location: https://www.google.com/maps?q=${gpsData.lat},${gpsData.lng}`;

  if (navigator.share) {
    navigator.share({
      title: 'Emergency GPS Location',
      text: text,
      url: window.location.href
    }).catch(err => console.log('Share canceled', err));
  } else {
    // Copy fallback for browsers without Web Share
    copyLocation();
  }
}

copyGpsBtn.addEventListener('click', copyLocation);
shareGpsBtn.addEventListener('click', shareLocation);
refreshGpsBtn.addEventListener('click', () => fetchLocation({ allowPrompt: true }));


// 9. First Aid FAQ Accordion logic
window.toggleFirstAid = function (element) {
  const parent = element.closest('.first-aid-card');
  const isActive = parent.classList.contains('active');

  // Collapse all others
  document.querySelectorAll('.first-aid-card').forEach(card => {
    card.classList.remove('active');
  });

  // Toggle active state
  if (!isActive) {
    parent.classList.add('active');
  }
};

// 10. Device Connectivity / Online-Offline Banner Detection
function updateOnlineStatus() {
  const banner = document.getElementById('offline-banner');
  const bannerText = document.getElementById('offline-banner-text');

  if (navigator.onLine) {
    connectionPill.className = "connection-pill online";
    connectionPill.querySelector('span').innerText = "Online";
    if (banner) banner.style.display = 'none';
  } else {
    connectionPill.className = "connection-pill offline";
    connectionPill.querySelector('span').innerText = "Offline — Saved Data";
    if (banner) {
      banner.style.display = 'flex';
      if (bannerText) {
        bannerText.textContent = 'Offline mode';
        if (window.AegisIDB) {
          window.AegisIDB.getPendingSync().then((pending) => {
            if (!navigator.onLine && bannerText) {
              bannerText.textContent =
                pending.length > 0
                  ? `Offline mode (${pending.length} pending sync)`
                  : 'Offline mode';
            }
          }).catch(() => {});
        }
      }
    }
  }
  showQueueBadge();
}

window.addEventListener('online', () => {
  updateOnlineStatus();
  flushPendingSync();
});
window.addEventListener('offline', updateOnlineStatus);

// 11. Authentication Gate, Form Validation & Session Boot
function showAuthScreen(message = '') {
  clearInactivityTimer();
  currentUser = null;
  const authScreen = document.getElementById('auth-screen');
  const appShell = document.getElementById('main-app-shell');
  const userPill = document.getElementById('auth-user-pill');
  const loginErr = document.getElementById('login-form-error');
  if (appShell) appShell.style.display = 'none';
  if (authScreen) authScreen.style.display = 'flex';
  if (userPill) userPill.style.display = 'none';
  if (loginErr) {
    loginErr.textContent = message;
    loginErr.style.display = message ? 'block' : 'none';
  }
  renderIcons();
}

function populateProfileEditForm(user) {
  if (!user) return;
  const map = {
    'edit-fullname': user.fullName || '',
    'edit-phone': user.phone || '',
    'edit-emergency-name': user.emergencyContactName || '',
    'edit-emergency-phone': user.emergencyContactPhone || '',
    'edit-blood-group': user.bloodGroup || '',
    'edit-medical': user.medicalConditions || '',
    'edit-address': user.homeAddress || ''
  };
  for (const [id, val] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.value = val;
  }
}

const INACTIVITY_LOGOUT_MS = 30 * 60 * 1000;
let inactivityTimerId = null;
let lastActivityResetTs = 0;

function clearInactivityTimer() {
  if (inactivityTimerId) {
    clearTimeout(inactivityTimerId);
    inactivityTimerId = null;
  }
}

async function performLogout(reasonMsg = 'Logged out safely.') {
  clearInactivityTimer();
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch { /* ignore */ }
  setStoredNativeToken('');
  try { localStorage.removeItem(EMAIL_QUEUE_KEY); } catch { /* ignore */ }
  if (window.AegisIDB) {
    await window.AegisIDB.clearCachedUserData().catch(() => {});
  }
  stopSirenAlert();
  strobeOverlay.classList.remove('active');
  stopWatchingLocation();
  isSirenActive = false;
  isStrobeActive = false;
  isEmailActive = false;
  sosDispatchSessionActive = false;
  showQueueBadge();
  showAuthScreen(reasonMsg && reasonMsg.includes('inactivity') ? reasonMsg : '');
  showToast(reasonMsg);
}

function resetInactivityTimer(force = false) {
  if (!currentUser) return;
  const now = Date.now();
  if (!force && (now - lastActivityResetTs) < 5000) return;
  lastActivityResetTs = now;
  clearInactivityTimer();
  inactivityTimerId = setTimeout(() => {
    if (currentUser) {
      performLogout('Logged out automatically after 30 minutes of inactivity.');
    }
  }, INACTIVITY_LOGOUT_MS);
}

function showAuthenticatedApp(user) {
  currentUser = user;
  if (window.AegisIDB) {
    window.AegisIDB.setCachedProfile(user).catch(() => {});
  }
  const authScreen = document.getElementById('auth-screen');
  const appShell = document.getElementById('main-app-shell');
  const userPill = document.getElementById('auth-user-pill');
  if (authScreen) authScreen.style.display = 'none';
  if (appShell) appShell.style.display = 'block';
  if (userPill) {
    userPill.textContent = user.fullName;
    userPill.style.display = 'inline-flex';
  }
  renderSosProfileSummary();
  populateProfileEditForm(user);
  loadSosHistory();
  prewarmGPS();
  if (navigator.onLine) flushPendingSync();
  resetInactivityTimer(true);
  renderIcons();
}

function switchAuthTab(mode) {
  const isLogin = mode === 'login';
  const tabLogin = document.getElementById('auth-tab-login');
  const tabSignup = document.getElementById('auth-tab-signup');
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  if (tabLogin) {
    tabLogin.classList.toggle('active', isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
  }
  if (tabSignup) {
    tabSignup.classList.toggle('active', !isLogin);
    tabSignup.setAttribute('aria-selected', String(!isLogin));
  }
  if (loginForm) loginForm.style.display = isLogin ? 'flex' : 'none';
  if (signupForm) signupForm.style.display = isLogin ? 'none' : 'flex';
}

function setFieldError(inputId, errorId, msg) {
  const input = document.getElementById(inputId);
  const errEl = document.getElementById(errorId);
  if (input) input.classList.toggle('invalid', Boolean(msg));
  if (errEl) errEl.textContent = msg || '';
}

function setAuthLoading(btnId, loading) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  const spinner = btn.querySelector('.btn-spinner');
  if (spinner) spinner.style.display = loading ? 'inline-block' : 'none';
}

function validateEmailClient(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(val || '').trim());
}

function validatePhoneClient(val) {
  const s = String(val || '').trim();
  if (!/^[+\d\s().-]{7,20}$/.test(s)) return false;
  const digits = s.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function initAuthUI() {
  const tabLogin = document.getElementById('auth-tab-login');
  const tabSignup = document.getElementById('auth-tab-signup');
  const toSignupBtn = document.getElementById('switch-to-signup');
  const toLoginBtn = document.getElementById('switch-to-login');
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const logoutBtn = document.getElementById('logout-btn');

  if (tabLogin) tabLogin.addEventListener('click', () => switchAuthTab('login'));
  if (tabSignup) tabSignup.addEventListener('click', () => switchAuthTab('signup'));
  if (toSignupBtn) toSignupBtn.addEventListener('click', () => switchAuthTab('signup'));
  if (toLoginBtn) toLoginBtn.addEventListener('click', () => switchAuthTab('login'));

  document.querySelectorAll('.toggle-pw-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.target);
      if (!target) return;
      const isHidden = target.type === 'password';
      target.type = isHidden ? 'text' : 'password';
      btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      btn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}"></i>`;
      renderIcons();
    });
  });

  let loginCaptchaToken = '';
  let turnstileWidgetId = null;

  function clearLoginCaptcha() {
    loginCaptchaToken = '';
    const box = document.getElementById('login-captcha-box');
    if (box) {
      box.style.display = 'none';
      box.innerHTML = '';
    }
    if (window.turnstile && turnstileWidgetId !== null) {
      try { window.turnstile.remove(turnstileWidgetId); } catch { /* ignore */ }
      turnstileWidgetId = null;
    }
  }

  function showLoginCaptcha(siteKey) {
    const box = document.getElementById('login-captcha-box');
    if (!box) return;
    box.style.display = 'flex';
    if (!siteKey) {
      box.textContent = 'Security verification required after 3 failed attempts (configure TURNSTILE_SITE_KEY & TURNSTILE_SECRET_KEY in .env).';
      return;
    }

    const renderWidget = () => {
      if (!window.turnstile || turnstileWidgetId !== null) {
        if (window.turnstile && turnstileWidgetId !== null) {
          try { window.turnstile.reset(turnstileWidgetId); } catch { /* ignore */ }
        }
        return;
      }
      box.innerHTML = '<div id="turnstile-widget-slot"></div>';
      turnstileWidgetId = window.turnstile.render('#turnstile-widget-slot', {
        sitekey: siteKey,
        callback: (token) => { loginCaptchaToken = token || ''; },
        'expired-callback': () => { loginCaptchaToken = ''; }
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else if (!document.querySelector('#cf-turnstile-script')) {
      const s = document.createElement('script');
      s.id = 'cf-turnstile-script';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      s.onload = renderWidget;
      document.head.appendChild(s);
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim().toLowerCase();
      const password = document.getElementById('login-password').value;
      const banner = document.getElementById('login-form-error');
      if (banner) banner.style.display = 'none';

      let ok = true;
      setFieldError('login-email', 'login-email-error', '');
      setFieldError('login-password', 'login-password-error', '');
      if (!validateEmailClient(email)) {
        setFieldError('login-email', 'login-email-error', 'Enter a valid email address.');
        ok = false;
      }
      if (!password) {
        setFieldError('login-password', 'login-password-error', 'Password is required.');
        ok = false;
      }
      if (!ok) return;

      setAuthLoading('login-submit-btn', true);
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, captchaToken: loginCaptchaToken })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok && data.user) {
          if (data.token) setStoredNativeToken(data.token);
          loginForm.reset();
          clearLoginCaptcha();
          showAuthenticatedApp(data.user);
          showToast(`Welcome back, ${data.user.fullName}`);
        } else {
          if (data.captchaRequired) {
            showLoginCaptcha(data.turnstileSiteKey || '');
          }
          if (banner) {
            banner.textContent = data.error || 'Invalid credentials';
            banner.style.display = 'block';
          }
        }
      } catch {
        if (banner) {
          banner.textContent = 'Network error while logging in. Check your connection.';
          banner.style.display = 'block';
        }
      } finally {
        setAuthLoading('login-submit-btn', false);
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const banner = document.getElementById('signup-form-error');
      if (banner) banner.style.display = 'none';

      const payload = {
        fullName: document.getElementById('signup-fullname').value.trim(),
        phone: document.getElementById('signup-phone').value.trim(),
        email: document.getElementById('signup-email').value.trim().toLowerCase(),
        password: document.getElementById('signup-password').value,
        confirmPassword: document.getElementById('signup-confirm-password').value,
        emergencyContactName: document.getElementById('signup-emergency-name').value.trim(),
        emergencyContactPhone: document.getElementById('signup-emergency-phone').value.trim(),
        bloodGroup: document.getElementById('signup-blood-group').value.trim(),
        medicalConditions: document.getElementById('signup-medical').value.trim(),
        homeAddress: document.getElementById('signup-address').value.trim()
      };

      const errFields = [
        ['signup-fullname', 'signup-fullname-error'],
        ['signup-phone', 'signup-phone-error'],
        ['signup-email', 'signup-email-error'],
        ['signup-password', 'signup-password-error'],
        ['signup-confirm-password', 'signup-confirm-password-error'],
        ['signup-emergency-name', 'signup-emergency-name-error'],
        ['signup-emergency-phone', 'signup-emergency-phone-error']
      ];
      errFields.forEach(([i, err]) => setFieldError(i, err, ''));

      let ok = true;
      if (payload.fullName.length < 2) {
        setFieldError('signup-fullname', 'signup-fullname-error', 'Full name is required.');
        ok = false;
      }
      if (!validatePhoneClient(payload.phone)) {
        setFieldError('signup-phone', 'signup-phone-error', 'Enter a valid phone number.');
        ok = false;
      }
      if (!validateEmailClient(payload.email)) {
        setFieldError('signup-email', 'signup-email-error', 'Enter a valid email address.');
        ok = false;
      }
      if (payload.password.length < 8 || !/[a-zA-Z]/.test(payload.password) || !/\d/.test(payload.password)) {
        setFieldError('signup-password', 'signup-password-error', 'Minimum 8 characters with letters and numbers.');
        ok = false;
      }
      if (payload.confirmPassword !== payload.password) {
        setFieldError('signup-confirm-password', 'signup-confirm-password-error', 'Passwords do not match.');
        ok = false;
      }
      if (payload.emergencyContactName.length < 2) {
        setFieldError('signup-emergency-name', 'signup-emergency-name-error', 'Emergency contact name is required.');
        ok = false;
      }
      if (!validatePhoneClient(payload.emergencyContactPhone)) {
        setFieldError('signup-emergency-phone', 'signup-emergency-phone-error', 'Enter a valid emergency phone number.');
        ok = false;
      }
      if (!ok) return;

      setAuthLoading('signup-submit-btn', true);
      try {
        const res = await apiFetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok && data.user) {
          if (data.token) setStoredNativeToken(data.token);
          signupForm.reset();
          showAuthenticatedApp(data.user);
          showToast(`Account created! Signed in as ${data.user.fullName}`);
        } else {
          if (data.fieldErrors && data.fieldErrors.email) {
            setFieldError('signup-email', 'signup-email-error', data.fieldErrors.email);
          }
          if (banner) {
            banner.textContent = data.error || 'Could not create account.';
            banner.style.display = 'block';
          }
        }
      } catch {
        if (banner) {
          banner.textContent = 'Network error while creating account.';
          banner.style.display = 'block';
        }
      } finally {
        setAuthLoading('signup-submit-btn', false);
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      performLogout('Logged out safely.');
    });
  }

  function applyProfileUpdateLocally(updatedUser, toastMsg) {
    currentUser = updatedUser;
    if (window.AegisIDB) {
      window.AegisIDB.setCachedProfile(updatedUser).catch(() => {});
    }
    const userPill = document.getElementById('auth-user-pill');
    if (userPill) userPill.textContent = updatedUser.fullName;
    renderSosProfileSummary();
    populateProfileEditForm(updatedUser);
    const detailsEl = document.getElementById('edit-profile-details');
    if (detailsEl) detailsEl.open = false;
    showToast(toastMsg);
  }

  async function saveProfileOffline(payload) {
    if (window.AegisIDB) {
      await window.AegisIDB.addPendingSync('profile_update', payload, 'profile');
    }
    const updatedUser = { ...(currentUser || {}), ...payload };
    applyProfileUpdateLocally(updatedUser, 'Saved offline — will sync automatically when online.');
    updateOnlineStatus();
  }

  const profileEditForm = document.getElementById('profile-edit-form');
  if (profileEditForm) {
    profileEditForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('profile-save-btn');
      if (saveBtn) saveBtn.disabled = true;
      const payload = {
        fullName: document.getElementById('edit-fullname')?.value.trim() || '',
        phone: document.getElementById('edit-phone')?.value.trim() || '',
        emergencyContactName: document.getElementById('edit-emergency-name')?.value.trim() || '',
        emergencyContactPhone: document.getElementById('edit-emergency-phone')?.value.trim() || '',
        bloodGroup: document.getElementById('edit-blood-group')?.value.trim() || '',
        medicalConditions: document.getElementById('edit-medical')?.value.trim() || '',
        homeAddress: document.getElementById('edit-address')?.value.trim() || ''
      };

      if (!navigator.onLine) {
        try {
          await saveProfileOffline(payload);
        } finally {
          if (saveBtn) saveBtn.disabled = false;
        }
        return;
      }

      try {
        const res = await apiFetch('/api/auth/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok && data.user) {
          applyProfileUpdateLocally(data.user, 'Emergency profile updated.');
        } else {
          showToast(data.error || 'Could not update profile.');
        }
      } catch {
        await saveProfileOffline(payload);
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  }
}

async function checkAuthSession() {
  if (navigator.onLine) {
    try {
      const res = await apiFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.user) {
          showAuthenticatedApp(data.user);
          return;
        }
      } else if (res.status === 401) {
        setStoredNativeToken('');
        if (window.AegisIDB) {
          await window.AegisIDB.clearCachedUserData().catch(() => {});
        }
        showAuthScreen('');
        return;
      }
    } catch { /* offline or server unreachable — fall through to IndexedDB cache */ }
  }

  // Offline / unreachable fallback: restore saved profile from IndexedDB
  if (window.AegisIDB) {
    const cachedUser = await window.AegisIDB.getCachedProfile().catch(() => null);
    if (cachedUser) {
      showAuthenticatedApp(cachedUser);
      showToast('Offline mode: viewing saved data.');
      return;
    }
  }
  showAuthScreen('');
}

document.addEventListener('DOMContentLoaded', () => {
  initAuthUI();
  const regionSelect = document.getElementById('region-select');
  if (regionSelect) {
    regionSelect.value = activeRegion;
    regionSelect.addEventListener('change', () => {
      activeRegion = regionSelect.value || 'global';
      try { localStorage.setItem('aegis_region', activeRegion); } catch { /* ignore */ }
      applyDirectoryFilters();
    });
  }
  applyDirectoryFilters();
  updateOnlineStatus();
  showQueueBadge();
  searchInput.addEventListener('input', handleSearch);

  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activeCategory = chip.dataset.category || 'all';
      applyDirectoryFilters();
    });
  });

  if (sendEmailBtn) {
    sendEmailBtn.addEventListener('click', () => {
      requestSosConfirmation(() => {
        const now = Date.now();
        if (now - lastSosClickTs < 2500) return;
        lastSosClickTs = now;
        sosDispatchSessionActive = true;
        activeParentAlertId = null;
        initialSosHadLocation = false;
        triggerEmailWithLiveGPS(`${getOrCreateClientUserId()}-btn-${now}`);
        startWatchingLocation();
      });
    });
  }

  const retryBtn = document.getElementById('sos-retry-btn');
  if (retryBtn) {
    retryBtn.addEventListener('click', () => {
      if (sosDispatchInFlight) return;
      if (lastFailedSosAttempt) {
        const { lat, lng, accuracy, options } = lastFailedSosAttempt;
        sendEmailSOSAlert(lat, lng, accuracy, {
          ...options,
          replacesKey: options?.idempotencyKey || null,
          idempotencyKey: `${getOrCreateClientUserId()}-retry-${Date.now()}`
        });
      } else {
        triggerEmailWithLiveGPS(`${getOrCreateClientUserId()}-retry-${Date.now()}`);
      }
    });
  }

  document.querySelectorAll('.first-aid-header').forEach((header) => {
    header.addEventListener('click', () => window.toggleFirstAid(header));
  });

  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach((evtName) => {
    window.addEventListener(evtName, () => resetInactivityTimer(false), { passive: true });
  });

  ensureCsrfToken();

  // Register PWA Service Worker for web offline capability (skip inside Capacitor WebView)
  if ('serviceWorker' in navigator && !isCapacitorNative()) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('Service Worker Registered successfully', reg.scope))
      .catch(err => console.warn('Service Worker Registration failed', err));
  }

  if (isCapacitorNative() && window.Capacitor?.Plugins?.SplashScreen?.hide) {
    window.Capacitor.Plugins.SplashScreen.hide().catch(() => {});
  }

  checkAuthSession();
});

// PWA Installation Prompts (Header + Login Page)
let deferredPrompt = null;
const pwaInstallBtn = document.getElementById('pwa-install-btn');
const authPwaInstallBtn = document.getElementById('auth-pwa-install-btn');

function setInstallButtonsVisible(show) {
  if (pwaInstallBtn) pwaInstallBtn.style.display = show ? 'flex' : 'none';
  if (authPwaInstallBtn) authPwaInstallBtn.style.display = show ? 'inline-flex' : 'none';
}

function isIosSafari() {
  const ua = navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) && !window.MSStream;
}

function isStandaloneMode() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function handleInstallClick() {
  if (deferredPrompt) {
    setInstallButtonsVisible(false);
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        console.log('User accepted the install prompt');
      } else {
        setInstallButtonsVisible(true);
      }
      deferredPrompt = null;
    });
  } else if (isIosSafari()) {
    showToast('On iPhone/iPad: tap Share (↑) → Add to Home Screen.');
  }
}

if (!isCapacitorNative() && !isStandaloneMode() && isIosSafari()) {
  setInstallButtonsVisible(true);
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (!isCapacitorNative()) {
    setInstallButtonsVisible(true);
  }
});

if (pwaInstallBtn) pwaInstallBtn.addEventListener('click', handleInstallClick);
if (authPwaInstallBtn) authPwaInstallBtn.addEventListener('click', handleInstallClick);

window.addEventListener('appinstalled', () => {
  console.log('AEGIS was installed.');
  setInstallButtonsVisible(false);
  showToast('App installed successfully! Check your home screen.');
});


// ════════════════════════════════════════════════════════════════════
//  GEMINI AI CHATBOT — Issues & Recovery Assistant (text + vision)
// ════════════════════════════════════════════════════════════════════

const AI_PROXY_ENDPOINT = '/api/gemini';
const AI_DEFAULT_MODEL = 'gemini-3-flash-preview';

// Strict system prompt for issues & recovery only
const AI_SYSTEM_CONTEXT = `You are AEGIS Gemini AI — a specialized assistant for solving problems related to issues, emergencies, injuries, health/medical concerns, medicines, safety crises, disaster response, and recovery.

STRICT TOPIC RULE:
- ONLY answer questions or analyze images related to: emergencies, personal/safety issues, injuries, first aid, medical/health problems, medicines, mental distress, disasters, and physical/medical/crisis recovery.
- If the user asks ANY unrelated question (such as general trivia, coding, math, movies, sports, jokes, politics, history, or anything not about an issue or recovery), you MUST reply with EXACTLY:
I can't answer this question.
- Do not add explanations, apologies, or extra text when refusing an unrelated question.

GUIDELINES FOR VALID ISSUE & RECOVERY QUESTIONS:
- For life-threatening emergencies, advise calling the local emergency number (e.g., 112, 911, 999, or 000) FIRST.
- Give calm, clear, step-by-step numbered instructions to solve the problem or support recovery.
- Keep responses concise and easy to read.
- For medicine or medical advice, remind the user to consult a doctor or pharmacist.`;

// AI state
let aiCameraStream = null;
let aiCapturedImageBase64 = null;
let aiIsLoading = false;
const aiChatHistory = [];

// DOM references (post-DOM-load)
let aiModalOverlay, aiModalClose, aiAssistantBtn;
let aiModelSelect, aiFabLabel;
let aiChatMessages, aiChatInput, aiSendBtn;
let aiCamStartBtn, aiCamSnapBtn, aiCamStopBtn, aiCamUploadBtn, aiImageUpload;
let aiCameraFeed, aiSnapshotCanvas, aiSnapshotPreview, aiCameraWrapper, aiCameraHint;

function getSelectedGeminiModel() {
  return aiModelSelect ? aiModelSelect.value : AI_DEFAULT_MODEL;
}

function updateGeminiFabLabel() {
  if (!aiFabLabel || !aiModelSelect) return;
  const labelMap = {
    'gemini-3-flash-preview': 'Gemini 3',
    'gemini-3.8-flash': 'Gemini 3.8',
    'gemini-flash-latest': 'Gemini Latest',
    'gemini-flash-lite-latest': 'Gemini Lite'
  };
  aiFabLabel.textContent = labelMap[aiModelSelect.value] || 'Gemini AI';
}

function initAIAssistant() {
  aiModalOverlay   = document.getElementById('ai-modal-overlay');
  aiModalClose     = document.getElementById('ai-modal-close');
  aiAssistantBtn   = document.getElementById('ai-assistant-btn');
  aiModelSelect    = document.getElementById('ai-model-select');
  aiFabLabel       = document.getElementById('ai-fab-label');
  aiChatMessages   = document.getElementById('ai-chat-messages');
  aiChatInput      = document.getElementById('ai-chat-input');
  aiSendBtn        = document.getElementById('ai-send-btn');
  aiCamStartBtn    = document.getElementById('ai-cam-start-btn');
  aiCamSnapBtn     = document.getElementById('ai-cam-snap-btn');
  aiCamStopBtn     = document.getElementById('ai-cam-stop-btn');
  aiCamUploadBtn   = document.getElementById('ai-cam-upload-btn');
  aiImageUpload    = document.getElementById('ai-image-upload');
  aiCameraFeed     = document.getElementById('ai-camera-feed');
  aiSnapshotCanvas = document.getElementById('ai-snapshot-canvas');
  aiSnapshotPreview= document.getElementById('ai-snapshot-preview');
  aiCameraWrapper  = document.getElementById('ai-camera-wrapper');
  aiCameraHint     = document.getElementById('ai-camera-hint');

  if (!aiModalOverlay) return;

  if (aiModelSelect) {
    updateGeminiFabLabel();
    aiModelSelect.addEventListener('change', updateGeminiFabLabel);
  }

  // Open modal
  aiAssistantBtn.addEventListener('click', () => {
    aiModalOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    renderIcons();
  });

  // Close modal
  aiModalClose.addEventListener('click', closeAIModal);
  aiModalOverlay.addEventListener('click', (e) => {
    if (e.target === aiModalOverlay) closeAIModal();
  });

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && aiModalOverlay.classList.contains('open')) closeAIModal();
  });

  // Chat send
  aiSendBtn.addEventListener('click', handleAISend);
  aiChatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAISend();
    }
  });

  // Auto-grow textarea
  aiChatInput.addEventListener('input', () => {
    aiChatInput.style.height = 'auto';
    aiChatInput.style.height = Math.min(aiChatInput.scrollHeight, 120) + 'px';
  });

  // Quick chips
  document.querySelectorAll('.ai-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const prompt = chip.dataset.prompt;
      if (prompt && !aiIsLoading) {
        aiChatInput.value = prompt;
        handleAISend();
      }
    });
  });

  // Camera controls
  aiCamStartBtn.addEventListener('click', startAICamera);
  aiCamSnapBtn.addEventListener('click', captureAISnapshot);
  aiCamStopBtn.addEventListener('click', stopAICamera);
  aiCamUploadBtn.addEventListener('click', () => aiImageUpload.click());
  aiImageUpload.addEventListener('change', handleAIImageUpload);
}

function closeAIModal() {
  aiModalOverlay.classList.remove('open');
  document.body.style.overflow = '';
  stopAICamera();
}

// ── Camera ───────────────────────────────────────────────────────────
async function startAICamera() {
  try {
    aiCameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    aiCameraFeed.srcObject = aiCameraStream;
    aiCameraFeed.style.display = 'block';
    aiSnapshotPreview.style.display = 'none';
    aiCapturedImageBase64 = null;
    aiCameraWrapper.classList.add('active');

    aiCamStartBtn.style.display = 'none';
    aiCamSnapBtn.style.display  = 'flex';
    aiCamStopBtn.style.display  = 'flex';

    aiCameraHint.textContent = 'Point at medicine label, pill, or injury → tap Scan & Analyze';
  } catch (err) {
    console.error('Camera error:', err);
    showToast('⚠️ Camera access denied. Please allow camera in browser settings.');
  }
}

function captureAISnapshot() {
  if (!aiCameraStream) return;

  const video = aiCameraFeed;
  const canvas = aiSnapshotCanvas;
  canvas.width  = video.videoWidth  || 640;
  canvas.height = video.videoHeight || 480;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  aiCapturedImageBase64 = dataUrl.split(',')[1]; // raw base64

  // Show preview
  aiSnapshotPreview.src = dataUrl;
  aiCameraFeed.style.display = 'none';
  aiSnapshotPreview.style.display = 'block';
  aiCameraWrapper.classList.add('scanning');

  // Stop stream (keep preview)
  stopAICameraStream();

  aiCamSnapBtn.style.display  = 'none';
  aiCamStopBtn.style.display  = 'flex';
  aiCameraHint.textContent = '✅ Image captured! Ask your question below or send to analyze.';

  // Auto-analyze after short delay
  setTimeout(() => {
    if (aiCapturedImageBase64 && !aiIsLoading) {
      aiChatInput.value = 'Analyze this image. If it is a medicine, identify it and explain its use, dosage, and warnings. If it is an injury or medical situation, describe what you see and provide immediate first aid steps.';
      handleAISend();
    }
  }, 600);
}

function stopAICamera() {
  stopAICameraStream();
  aiCameraWrapper.classList.remove('active', 'scanning');
  aiCameraFeed.style.display = 'block';
  aiSnapshotPreview.style.display = 'none';
  aiCapturedImageBase64 = null;

  aiCamStartBtn.style.display = 'flex';
  aiCamSnapBtn.style.display  = 'none';
  aiCamStopBtn.style.display  = 'none';
  aiCameraHint.textContent = 'Point camera at medicine label, pill, or injury';
}

function stopAICameraStream() {
  if (aiCameraStream) {
    aiCameraStream.getTracks().forEach(t => t.stop());
    aiCameraStream = null;
  }
  aiCameraFeed.srcObject = null;
}

function handleAIImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (ev) => {
    const dataUrl = ev.target.result;
    aiCapturedImageBase64 = dataUrl.split(',')[1];

    // Show the image in the camera preview area
    aiSnapshotPreview.src = dataUrl;
    aiCameraFeed.style.display = 'none';
    aiSnapshotPreview.style.display = 'block';
    aiCameraWrapper.classList.add('active');

    aiCamStartBtn.style.display = 'none';
    aiCamSnapBtn.style.display  = 'none';
    aiCamStopBtn.style.display  = 'flex';
    aiCameraHint.textContent = '✅ Image loaded! Ask your question or send to analyze.';

    // Auto-send
    setTimeout(() => {
      if (aiCapturedImageBase64 && !aiIsLoading) {
        aiChatInput.value = 'Analyze this image. If it is a medicine, identify it and explain its use, dosage, and warnings. If it is an injury or medical situation, describe what you see and provide immediate first aid steps.';
        handleAISend();
      }
    }, 400);
  };
  reader.readAsDataURL(file);
  e.target.value = ''; // reset so same file can be re-uploaded
}

// ── Chat Rendering ────────────────────────────────────────────────────
function appendAIMessage(role, content, imageDataUrl = null) {
  const wrapper = document.createElement('div');
  wrapper.className = `ai-message ai-message-${role === 'user' ? 'user' : 'bot'}`;

  const avatar = document.createElement('div');
  avatar.className = 'ai-msg-avatar';
  avatar.textContent = role === 'user' ? '🧑' : '✦';

  const bubble = document.createElement('div');
  bubble.className = 'ai-msg-bubble';

  if (imageDataUrl) {
    const img = document.createElement('img');
    img.src = imageDataUrl;
    img.className = 'ai-scan-preview-thumb';
    img.alt = 'Uploaded image for analysis';
    bubble.appendChild(img);
  }

  if (content) {
    // Simple markdown-like rendering
    const formatted = formatAIResponse(content);
    const contentDiv = document.createElement('div');
    contentDiv.innerHTML = formatted;
    bubble.appendChild(contentDiv);
  }

  wrapper.appendChild(avatar);
  wrapper.appendChild(bubble);
  aiChatMessages.appendChild(wrapper);
  aiChatMessages.scrollTop = aiChatMessages.scrollHeight;
  return wrapper;
}

function formatAIResponse(text) {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return escaped
    // Bold **text**
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    // Headers ###
    .replace(/^### (.+)$/gm, '<strong style="font-size:0.95rem;display:block;margin-top:0.5rem;color:#4338ca;">$1</strong>')
    .replace(/^## (.+)$/gm, '<strong style="font-size:1rem;display:block;margin-top:0.6rem;color:#3730a3;">$1</strong>')
    // Numbered list items "1. item"
    .replace(/^\d+\. (.+)$/gm, '<li style="margin-bottom:0.3rem;">$1</li>')
    // Bullet items "- item" or "• item"
    .replace(/^[-•] (.+)$/gm, '<li style="margin-bottom:0.3rem;">$1</li>')
    // Wrap consecutive <li> in <ol>
    .replace(/(<li[\s\S]*?<\/li>\n?)+/g, '<ol style="padding-left:1.2rem;margin:0.35rem 0;">$&</ol>')
    // Paragraph breaks
    .replace(/\n\n/g, '</p><p style="margin-bottom:0.35rem;">')
    // Single newlines to br
    .replace(/\n/g, '<br>')
    // Wrap in p
    .replace(/^(?!<)/, '<p style="margin-bottom:0;">')
    + '</p>';
}

function showAITypingIndicator() {
  const wrapper = document.createElement('div');
  wrapper.className = 'ai-message ai-message-bot';
  wrapper.id = 'ai-typing-wrapper';

  const avatar = document.createElement('div');
  avatar.className = 'ai-msg-avatar';
  avatar.textContent = '✦';

  const indicator = document.createElement('div');
  indicator.className = 'ai-typing-indicator';
  indicator.innerHTML = `
    <div class="ai-typing-dot"></div>
    <div class="ai-typing-dot"></div>
    <div class="ai-typing-dot"></div>
  `;

  wrapper.appendChild(avatar);
  wrapper.appendChild(indicator);
  aiChatMessages.appendChild(wrapper);
  aiChatMessages.scrollTop = aiChatMessages.scrollHeight;
}

function removeAITypingIndicator() {
  const el = document.getElementById('ai-typing-wrapper');
  if (el) el.remove();
}

// ── Gemini API Call (via local /api/gemini proxy) ──────────────────────
async function callGeminiAI(userMessage, imageBase64 = null) {
  const parts = [];

  // Add image if present
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: 'image/jpeg',
        data: imageBase64
      }
    });
  }

  // Add user message
  parts.push({ text: userMessage });

  const payload = {
    systemInstruction: {
      parts: [{ text: AI_SYSTEM_CONTEXT }]
    },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 1024,
      topP: 0.9
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
    ]
  };

  const selectedModel = getSelectedGeminiModel();
  const modelsToTry = selectedModel === AI_DEFAULT_MODEL
    ? [selectedModel]
    : [selectedModel, AI_DEFAULT_MODEL];

  let data = null;
  let lastError = null;

  for (const model of modelsToTry) {
    const response = await apiFetch(AI_PROXY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, payload })
    });

    if (response.ok) {
      data = await response.json();
      break;
    }

    const errData = await response.json().catch(() => ({}));
    lastError = new Error(errData?.error?.message || `API error ${response.status}`);
    if (![404, 429, 502, 503].includes(response.status)) {
      throw lastError;
    }
  }

  if (!data) {
    throw lastError || new Error('Failed to reach Gemini AI.');
  }

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('No response from Gemini AI. Please try again.');

  return text;
}

// ── Main Send Handler ──────────────────────────────────────────────────
async function handleAISend() {
  if (aiIsLoading) return;

  const userText = aiChatInput.value.trim();
  const imageToSend = aiCapturedImageBase64;

  if (!userText && !imageToSend) return;

  // Disable inputs
  aiIsLoading = true;
  aiSendBtn.disabled = true;
  aiChatInput.disabled = true;

  // Show user message
  const userImagePreview = imageToSend
    ? (aiSnapshotPreview.src || null)
    : null;

  appendAIMessage('user', userText || '📷 [Image uploaded for analysis]', userImagePreview);

  // Clear input
  aiChatInput.value = '';
  aiChatInput.style.height = 'auto';

  // Reset camera state after sending
  if (imageToSend) {
    aiCapturedImageBase64 = null;
    setTimeout(() => stopAICamera(), 800);
  }

  // Show typing
  showAITypingIndicator();

  try {
    const response = await callGeminiAI(
      userText || 'Please analyze this image for medicine identification or injury assessment.',
      imageToSend || null
    );

    removeAITypingIndicator();
    appendAIMessage('bot', response);

  } catch (err) {
    console.error('AI Error:', err);
    removeAITypingIndicator();

    const errEl = appendAIMessage('bot', null);
    const bubble = errEl.querySelector('.ai-msg-bubble');
    bubble.classList.add('ai-error-bubble');
    const title = document.createElement('strong');
    title.textContent = '⚠️ Connection Error';
    const br = document.createElement('br');
    const msg = document.createTextNode(
      navigator.onLine
        ? `Could not reach AI: ${err.message}. Please try again.`
        : '📵 You appear to be offline. AI requires internet. Use the First Aid tab for offline guidance.'
    );
    bubble.append(title, br, msg);
  }

  // Re-enable
  aiIsLoading = false;
  aiSendBtn.disabled = false;
  aiChatInput.disabled = false;
  aiChatInput.focus();
}

// ── 3D Interactive Card Tilt (subtle & smooth) ──────────────────────────
function init3DTilt() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const selector = '.emergency-card';
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest(selector);
    if (!card || e.pointerType === 'touch') return;
    if (e.target.closest('button, a, input, select, label')) {
      card.style.transform = '';
      return;
    }

    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateX = (-y * 3).toFixed(2);
    const rotateY = (x * 3).toFixed(2);

    card.style.transform = `perspective(1000px) translateY(-3px) translateZ(10px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
  });

  document.addEventListener('pointerout', (e) => {
    const card = e.target.closest(selector);
    if (card && !card.contains(e.relatedTarget)) {
      card.style.transform = '';
    }
  });
}

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  initAIAssistant();
  init3DTilt();
});

