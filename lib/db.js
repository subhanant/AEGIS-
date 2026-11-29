// AEGIS SQLite Database Module (Node.js built-in node:sqlite)

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

/**
 * Initialize SQLite database and ensure required users and sos_events tables exist.
 * @param {string} dbPath - File path or ':memory:' for tests.
 * @returns {DatabaseSync}
 */
function initDatabase(dbPath = process.env.DATABASE_URL || path.join(__dirname, '..', 'data', 'aegis.db')) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(path.resolve(dbPath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      emergency_contact_name TEXT NOT NULL,
      emergency_contact_phone TEXT NOT NULL,
      blood_group TEXT NOT NULL DEFAULT '',
      medical_conditions TEXT NOT NULL DEFAULT '',
      home_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sos_events (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'initial',
      parent_alert_id TEXT,
      latitude TEXT,
      longitude TEXT,
      accuracy TEXT,
      location_status TEXT NOT NULL,
      maps_link TEXT,
      provider TEXT,
      provider_message_id TEXT,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sos_events_user_created ON sos_events(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS sessions (
      jti TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      last_activity_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_active ON sessions(user_id, revoked, expires_at);
  `);

  return db;
}

/**
 * Convert a raw database user row into a safe client-facing profile object (without password_hash).
 */
function toPublicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    emergencyContactName: row.emergency_contact_name,
    emergencyContactPhone: row.emergency_contact_phone,
    bloodGroup: row.blood_group || '',
    medicalConditions: row.medical_conditions || '',
    homeAddress: row.home_address || '',
    createdAt: row.created_at
  };
}

/**
 * Insert a newly registered user into SQLite and return the public profile.
 */
function createUser(db, user) {
  const createdAt = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO users (
      full_name, phone, email, password_hash,
      emergency_contact_name, emergency_contact_phone,
      blood_group, medical_conditions, home_address, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    user.fullName,
    user.phone,
    user.email,
    user.passwordHash,
    user.emergencyContactName,
    user.emergencyContactPhone,
    user.bloodGroup || '',
    user.medicalConditions || '',
    user.homeAddress || '',
    createdAt
  );
  return findUserById(db, Number(info.lastInsertRowid));
}

function findUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ? LIMIT 1').get(String(email || '').trim().toLowerCase()) || null;
}

function findUserById(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(Number(id)) || null;
}

/**
 * Update editable profile and emergency fields for an authenticated user.
 */
function updateUserProfile(db, userId, profile) {
  const stmt = db.prepare(`
    UPDATE users
    SET full_name = ?,
        phone = ?,
        emergency_contact_name = ?,
        emergency_contact_phone = ?,
        blood_group = ?,
        medical_conditions = ?,
        home_address = ?
    WHERE id = ?
  `);
  stmt.run(
    profile.fullName,
    profile.phone,
    profile.emergencyContactName,
    profile.emergencyContactPhone,
    profile.bloodGroup || '',
    profile.medicalConditions || '',
    profile.homeAddress || '',
    Number(userId)
  );
  return findUserById(db, userId);
}

/**
 * Persist an SOS emergency dispatch event in SQLite for audit and admin visibility.
 */
function saveSosEvent(db, evt) {
  const stmt = db.prepare(`
    INSERT INTO sos_events (
      id, user_id, event_type, parent_alert_id,
      latitude, longitude, accuracy, location_status,
      maps_link, provider, provider_message_id, status, error, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    evt.alertId,
    evt.userId,
    evt.eventType || 'initial',
    evt.parentAlertId || null,
    evt.latitude || null,
    evt.longitude || null,
    evt.accuracy || null,
    evt.locationStatus || 'Not available',
    evt.mapsLink || null,
    evt.provider || null,
    evt.providerMessageId || null,
    evt.status,
    evt.error || null,
    evt.createdAt || new Date().toISOString()
  );
}

function listSosEventsByUser(db, userId, limit = 20) {
  return db.prepare(`
    SELECT id, user_id, event_type, parent_alert_id, latitude, longitude, accuracy,
           location_status, maps_link, provider, status, error, created_at
    FROM sos_events
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT ?
  `).all(Number(userId), Number(limit));
}

function listAllSosEvents(db, limit = 50) {
  return db.prepare(`
    SELECT s.id, s.user_id, u.full_name, u.phone, u.email,
           u.emergency_contact_name, u.emergency_contact_phone,
           s.event_type, s.latitude, s.longitude, s.accuracy,
           s.location_status, s.maps_link, s.provider, s.status, s.error, s.created_at
    FROM sos_events s
    JOIN users u ON u.id = s.user_id
    ORDER BY s.created_at DESC
    LIMIT ?
  `).all(Number(limit));
}

function createSession(db, { jti, userId, lastActivityAt, expiresAt }) {
  db.prepare(`
    INSERT INTO sessions (jti, user_id, last_activity_at, expires_at, revoked, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(String(jti), Number(userId), Number(lastActivityAt), Number(expiresAt), new Date().toISOString());
}

function findSessionByJti(db, jti) {
  if (!jti) return null;
  return db.prepare('SELECT * FROM sessions WHERE jti = ? LIMIT 1').get(String(jti)) || null;
}

function touchSession(db, jti, lastActivityAt, expiresAt) {
  if (!jti) return;
  db.prepare('UPDATE sessions SET last_activity_at = ?, expires_at = ? WHERE jti = ? AND revoked = 0')
    .run(Number(lastActivityAt), Number(expiresAt), String(jti));
}

function revokeSession(db, jti) {
  if (!jti) return;
  db.prepare('UPDATE sessions SET revoked = 1 WHERE jti = ?').run(String(jti));
}

module.exports = {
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
};
