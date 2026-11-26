// AEGIS – Advanced Emergency Guardian & Intelligent Safety
// Handles directories, search, siren synthesizers, GPS localizer, and SOS alerts.

// 1. Database of Indian Emergency Numbers
const EMERGENCY_DIRECTORY = [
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

// Real-Time SOS Session & Deduplication States
const CLIENT_ID_KEY = 'aegis_client_id';
const USER_PROFILE_KEY = 'aegis_user_profile';
let activeParentAlertId = null;
let initialSosHadLocation = false;
let lastSentCoords = null;
let lastLocationUpdateSentTs = 0;
let lastSosClickTs = 0;
let sosDispatchInFlight = false;
let sosDispatchSessionActive = false;
let queueFlushInFlight = false;

function getOrCreateClientUserId() {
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

function initUserProfileFields() {
  const nameEl = document.getElementById('user-name-input');
  const emailEl = document.getElementById('user-email-input');
  const phoneEl = document.getElementById('user-phone-input');
  if (!nameEl && !emailEl && !phoneEl) return;

  const profile = getUserProfile();
  if (nameEl) nameEl.value = profile.name;
  if (emailEl) emailEl.value = profile.email;
  if (phoneEl) phoneEl.value = profile.phone;

  const save = () => {
    try {
      localStorage.setItem(USER_PROFILE_KEY, JSON.stringify({
        name: nameEl ? nameEl.value.trim() : '',
        email: emailEl ? emailEl.value.trim() : '',
        phone: phoneEl ? phoneEl.value.trim() : ''
      }));
    } catch { /* ignore */ }
  };

  [nameEl, emailEl, phoneEl].forEach(el => {
    if (el) el.addEventListener('input', save);
  });
}

// Offline SOS queue (persisted in localStorage)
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
  showQueueBadge();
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
  if (queueFlushInFlight || !navigator.onLine) return;
  const queue = getEmailQueue();
  if (queue.length === 0) return;

  queueFlushInFlight = true;
  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge sending';
    emailStatusBadge.innerText = 'SENDING ALERT';
  }

  try {
    const remaining = [];
    let sentCount = 0;
    let lastError = null;
    for (const item of queue) {
      const useLat = item.lat || gpsData.lat || null;
      const useLng = item.lng || gpsData.lng || null;
      const useAcc = (useLat && useLng) ? (item.accuracy ?? gpsData.accuracy ?? null) : null;
      const res = await sendViaBackendSOS(useLat, useLng, useAcc, {
        eventType: item.eventType || 'initial',
        parentAlertId: item.parentAlertId || null,
        idempotencyKey: item.idempotencyKey || undefined
      });
      if (res.ok) {
        sentCount += 1;
      } else {
        lastError = res.error || lastError;
        remaining.push(item);
      }
    }
    saveEmailQueue(remaining);
    showQueueBadge();
    if (remaining.length === 0 && sentCount > 0) {
      if (emailStatusBadge) {
        emailStatusBadge.className = 'email-status-badge sent';
        emailStatusBadge.innerText = 'EMAIL ACCEPTED';
      }
      showToast(`EMAIL ACCEPTED (${sentCount} queued alert(s))`);
    } else if (remaining.length > 0) {
      if (emailStatusBadge) {
        emailStatusBadge.className = 'email-status-badge error';
        emailStatusBadge.innerText = 'ALERT FAILED – RETRY';
      }
      if (lastError) {
        showToast(`ALERT FAILED – RETRY (${lastError})`);
      }
    }
  } finally {
    queueFlushInFlight = false;
  }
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
  const filtered = EMERGENCY_DIRECTORY.filter(item => {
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
async function sendViaBackendSOS(lat, lng, accuracy = null, options = {}) {
  const eventType = options.eventType || 'initial';
  const payload = {
    eventType,
    clientUserId: getOrCreateClientUserId(),
    idempotencyKey: options.idempotencyKey || undefined,
    parentAlertId: options.parentAlertId || undefined,
    user: getUserProfile(),
    location: {
      latitude: lat,
      longitude: lng,
      accuracy
    },
    timestamp: new Date().toISOString()
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch('/api/sos-alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      signal: controller.signal
    });

    const data = await response.json().catch(() => ({}));
    if (response.ok && data.ok && data.status === 'accepted_by_provider') {
      return {
        ok: true,
        status: data.status,
        alertId: data.alertId,
        provider: data.provider || 'unknown',
        duplicate: Boolean(data.duplicate),
        locationAttached: Boolean(data.locationAttached)
      };
    }
    return {
      ok: false,
      status: data.status || 'provider_error',
      alertId: data.alertId || null,
      error: data.error || `Server error (${response.status})`,
      retryable: response.status >= 500 || response.status === 429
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
  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge sending';
    emailStatusBadge.innerText = isUpdate ? 'UPDATING LOCATION...' : 'SENDING ALERT';
  }

  if (!navigator.onLine) {
    enqueueEmail(lat, lng, accuracy, options);
    if (emailStatusBadge) {
      emailStatusBadge.className = 'email-status-badge sending';
      emailStatusBadge.innerText = 'OFFLINE – QUEUED';
    }
    showToast('Offline: SOS alert queued for automatic dispatch on reconnect.');
    return false;
  }

  if (!isUpdate) {
    showToast('SOS ACTIVATED • SENDING ALERT...');
  }

  const result = await sendViaBackendSOS(lat, lng, accuracy, options);
  if (result.ok) {
    if (!isUpdate) {
      activeParentAlertId = result.alertId;
      initialSosHadLocation = Boolean(result.locationAttached);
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
      emailStatusBadge.innerText = 'EMAIL ACCEPTED';
    }
    const providerNote = result.provider === 'formsubmit'
      ? ' (via FormSubmit)'
      : '';
    showToast(
      (result.locationAttached
        ? `EMAIL ACCEPTED • LOCATION ATTACHED (${result.alertId})`
        : `EMAIL ACCEPTED (${result.alertId})`) + providerNote
    );
    return true;
  }

  if (result.retryable) {
    enqueueEmail(lat, lng, accuracy, options);
  }
  if (emailStatusBadge) {
    emailStatusBadge.className = 'email-status-badge error';
    emailStatusBadge.innerText = 'ALERT FAILED – RETRY';
  }
  showToast(`ALERT FAILED – RETRY (${result.error})`);
  return false;
}

// 7. Instant Zero-Delay SOS Panic Handler (Never forces browser permission popup)
async function isGeolocationGranted() {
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

  // Only query browser GPS silently if permission is ALREADY granted (zero popup!)
  if (!(await isGeolocationGranted())) return;

  navigator.geolocation.getCurrentPosition(
    (pos) => updateLocationDisplay(pos),
    () => {},
    { enableHighAccuracy: false, timeout: 2500, maximumAge: 180000 }
  );
}

async function triggerEmailWithLiveGPS(idempotencyKey = null) {
  if (sosDispatchInFlight) return;
  sosDispatchInFlight = true;
  const finish = (promise) => Promise.resolve(promise).finally(() => { sosDispatchInFlight = false; });

  // Fast dispatch: use live or cached GPS immediately (0ms wait)
  if (gpsData.lat && gpsData.lng) {
    finish(sendEmailSOSAlert(gpsData.lat, gpsData.lng, gpsData.accuracy, { idempotencyKey }));
    return;
  }

  const cached = loadPersistedGPS();
  if (cached) {
    gpsData.lat = cached.lat;
    gpsData.lng = cached.lng;
    gpsData.accuracy = cached.accuracy || null;
    finish(sendEmailSOSAlert(cached.lat, cached.lng, cached.accuracy, { idempotencyKey }));
    return;
  }

  // Never ask for permission on SOS click — only read GPS if already granted; otherwise send SOS immediately
  if (await isGeolocationGranted()) {
    let dispatched = false;
    const quickTimer = setTimeout(() => {
      if (!dispatched) {
        dispatched = true;
        finish(sendEmailSOSAlert(null, null, null, { idempotencyKey }));
      }
    }, 400);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateLocationDisplay(pos);
        if (!dispatched) {
          dispatched = true;
          clearTimeout(quickTimer);
          finish(sendEmailSOSAlert(
            pos.coords.latitude.toFixed(6),
            pos.coords.longitude.toFixed(6),
            pos.coords.accuracy,
            { idempotencyKey }
          ));
        }
      },
      () => {
        if (!dispatched) {
          dispatched = true;
          clearTimeout(quickTimer);
          finish(sendEmailSOSAlert(null, null, null, { idempotencyKey }));
        }
      },
      { enableHighAccuracy: false, timeout: 400, maximumAge: 180000 }
    );
  } else {
    finish(sendEmailSOSAlert(null, null, null, { idempotencyKey }));
  }
}

function toggleSOS() {
  const container = document.getElementById('sos-view').querySelector('.sos-container');

  if (!isSirenActive && !isStrobeActive && !isEmailActive) {
    const now = Date.now();
    if (now - lastSosClickTs < 2500) {
      return; // protect against accidental double-tap
    }
    lastSosClickTs = now;
    const idempotencyKey = `${getOrCreateClientUserId()}-${now}`;

    // Turning SOS ON — trigger alert dispatch immediately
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
    sosTitleText.innerText = "SOS ACTIVATED";
    sosSubText.innerText = "Emergency alert triggered. Tap button again to stop.";
    sosBtn.querySelector('p').innerText = "STOP";

    triggerEmailWithLiveGPS(idempotencyKey);
    startWatchingLocation();

    if (isSirenActive) {
      try { startSirenAlert(); } catch (err) { console.warn('Audio error:', err); }
    }
    if (isStrobeActive) {
      strobeOverlay.classList.add('active');
    }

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

  if (!navigator.geolocation) {
    if (!gpsData.lat) {
      latDisplay.innerText = "Not Supported";
      lngDisplay.innerText = "Not Supported";
    }
    if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
    return;
  }

  // Fast coarse fix first (instant Wi-Fi/cell), then accurate GPS lock
  navigator.geolocation.getCurrentPosition(
    (position) => {
      updateLocationDisplay(position);
      if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
    },
    () => {
      // Fallback to high accuracy if coarse failed
      navigator.geolocation.getCurrentPosition(
        (position) => {
          updateLocationDisplay(position);
          if (refreshBtn) refreshBtn.classList.remove('refresh-spinning');
        },
        (error) => {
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
        },
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
      );
    },
    { enableHighAccuracy: false, timeout: 2000, maximumAge: 120000 }
  );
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
  if (!navigator.geolocation) return;
  if (!(await isGeolocationGranted())) return;

  stopWatchingLocation(); // Clear any existing watcher

  if (!gpsData.lat || !gpsData.lng) {
    latDisplay.innerText = 'Tracking GPS...';
    lngDisplay.innerText = 'Tracking GPS...';
  }

  // Use longer timeout & allow slightly stale fix (30s) so GPS works
  // even in satellite-only / no-network zones. GPS hardware doesn't
  // need internet — it talks directly to satellites.
  gpsWatchId = navigator.geolocation.watchPosition(
    (position) => {
      updateLocationDisplay(position);
    },
    (error) => {
      console.warn('Real-time tracking error:', error);
      // Don't clear the display — keep last known value
      const cached = loadPersistedGPS();
      if (cached) {
        latDisplay.innerText = `${cached.lat} (cached)`;
        lngDisplay.innerText = `${cached.lng} (cached)`;
      } else {
        latDisplay.innerText = 'Acquiring...';
        lngDisplay.innerText = 'Acquiring...';
      }
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,      // allow 20s for satellite fix in weak-signal zones
      maximumAge: 30000    // accept a fix up to 30s old to avoid blanks
    }
  );
}

function stopWatchingLocation() {
  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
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
  if (navigator.onLine) {
    connectionPill.className = "connection-pill online";
    connectionPill.querySelector('span').innerText = "Online";
  } else {
    connectionPill.className = "connection-pill offline";
    connectionPill.querySelector('span').innerText = "Offline — GPS Email Ready";
  }
  showQueueBadge();
}

window.addEventListener('online', () => {
  updateOnlineStatus();
  flushEmailQueue();
});
window.addEventListener('offline', updateOnlineStatus);

// 11. Initial App Setup Execution
document.addEventListener('DOMContentLoaded', () => {
  renderDirectory(EMERGENCY_DIRECTORY);
  updateOnlineStatus();
  showQueueBadge();
  initUserProfileFields();
  prewarmGPS();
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
      const now = Date.now();
      if (now - lastSosClickTs < 2500) return;
      lastSosClickTs = now;
      sosDispatchSessionActive = true;
      activeParentAlertId = null;
      initialSosHadLocation = false;
      triggerEmailWithLiveGPS(`${getOrCreateClientUserId()}-btn-${now}`);
      startWatchingLocation();
    });
  }

  // Register PWA Service Worker for offline capability
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('Service Worker Registered successfully', reg.scope))
      .catch(err => console.warn('Service Worker Registration failed', err));
  }

  if (navigator.onLine) flushEmailQueue();
});

// PWA Installation Prompts
let deferredPrompt = null;
const pwaInstallBtn = document.getElementById('pwa-install-btn');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (pwaInstallBtn) {
    pwaInstallBtn.style.display = 'flex';
  }
});

if (pwaInstallBtn) {
  pwaInstallBtn.addEventListener('click', () => {
    pwaInstallBtn.style.display = 'none';
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('User accepted the install prompt');
        } else {
          console.log('User dismissed the install prompt');
          pwaInstallBtn.style.display = 'flex';
        }
        deferredPrompt = null;
      });
    }
  });
}

window.addEventListener('appinstalled', (evt) => {
  console.log('AEGIS was installed.');
  if (pwaInstallBtn) {
    pwaInstallBtn.style.display = 'none';
  }
  showToast("App installed successfully! Check your home screen.");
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
- For life-threatening emergencies, advise calling 112 FIRST.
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
    const response = await fetch(AI_PROXY_ENDPOINT, {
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

