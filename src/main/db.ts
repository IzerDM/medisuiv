import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

let db: Database.Database | null = null

export function dbPath(): string {
  return join(app.getPath('userData'), 'medisuivi.db')
}

export function getDb(): Database.Database {
  if (!db) {
    db = openDatabase(dbPath())
  }
  return db
}

export function closeDb(): void {
  if (db) {
    try {
      db.pragma('wal_checkpoint(TRUNCATE)')
    } catch {
      /* ignore */
    }
    db.close()
    db = null
  }
}

export function openDatabase(file: string): Database.Database {
  const d = new Database(file)
  d.pragma('journal_mode = WAL')
  d.pragma('synchronous = NORMAL')
  d.pragma('foreign_keys = ON')
  migrate(d)
  return d
}

export function nowIso(): string {
  return new Date().toISOString()
}

// ---------------------------------------------------------------------------
// Migrations. NEVER edit a migration once released: append a new one.
// The current version is stored in settings.schema_version.
// ---------------------------------------------------------------------------

type Migration = (d: Database.Database) => void

const migrations: Migration[] = [
  // v1 — initial schema + seed data
  (d) => {
    d.exec(`
      CREATE TABLE fields (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        label TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('text','number','date','select')),
        options TEXT NOT NULL DEFAULT '[]',
        required INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        locked INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE patients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        data TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE statuses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        label TEXT NOT NULL,
        color TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL CHECK (kind IN ('normal','appointment','exemption','final')),
        active INTEGER NOT NULL DEFAULT 1,
        locked INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE episodes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        motif TEXT NOT NULL DEFAULT '',
        opened_at TEXT NOT NULL,
        current_status_id INTEGER REFERENCES statuses(id),
        closed_at TEXT,
        deleted_at TEXT
      );
      CREATE INDEX idx_episodes_patient ON episodes(patient_id);

      CREATE TABLE events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        episode_id INTEGER NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
        status_id INTEGER NOT NULL REFERENCES statuses(id),
        event_date TEXT NOT NULL,
        appointment_at TEXT,
        hospital TEXT,
        service TEXT,
        exemption_start TEXT,
        exemption_end TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX idx_events_episode ON events(episode_id);
      CREATE INDEX idx_events_appointment ON events(appointment_at);
      CREATE INDEX idx_events_exemption_end ON events(exemption_end);

      CREATE TABLE alerts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        type TEXT NOT NULL CHECK (type IN ('rdv_48h','rdv_24h','exemption_end_1d')),
        due_at INTEGER NOT NULL,
        fired_at INTEGER,
        seen_at INTEGER,
        missed INTEGER NOT NULL DEFAULT 0,
        UNIQUE (event_id, type)
      );
      CREATE INDEX idx_alerts_due ON alerts(due_at);
    `)

    const insField = d.prepare(
      'INSERT INTO fields (key, label, type, options, required, sort_order, active, locked) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    )
    insField.run('nom', 'Nom', 'text', '[]', 1, 1, 1)
    insField.run('prenom', 'Prénom', 'text', '[]', 1, 2, 1)
    insField.run('grade', 'Grade', 'text', '[]', 0, 3, 0)
    insField.run('matricule', 'Matricule', 'text', '[]', 0, 4, 0)

    const insStatus = d.prepare(
      'INSERT INTO statuses (label, color, sort_order, kind, active, locked) VALUES (?, ?, ?, ?, 1, ?)'
    )
    insStatus.run('Consulté', '#64748b', 1, 'normal', 1)
    insStatus.run('Orienté hôpital', '#0ea5e9', 2, 'normal', 0)
    insStatus.run('RDV fixé', '#6366f1', 3, 'appointment', 0)
    insStatus.run('Retour', '#14b8a6', 4, 'normal', 0)
    insStatus.run('Exempté', '#f59e0b', 5, 'exemption', 0)
    insStatus.run('Apte', '#10b981', 6, 'final', 0)
    insStatus.run('Hospitalisé', '#f43f5e', 7, 'normal', 0)
  },

  // v2 — views: the RDV / exemption that counts for each dossier is its latest one
  // (a rescheduled RDV replaces the previous). Deleted patients/dossiers are excluded.
  (d) => {
    d.exec(`
      CREATE VIEW v_appointments AS
      SELECT ev.id AS event_id, ev.episode_id, e.patient_id, p.data AS patient_data,
             ev.appointment_at, ev.hospital, ev.service, ev.created_at, ev.updated_at,
             e.motif, (e.closed_at IS NOT NULL) AS episode_closed
      FROM events ev
      JOIN statuses s ON s.id = ev.status_id AND s.kind = 'appointment'
      JOIN episodes e ON e.id = ev.episode_id AND e.deleted_at IS NULL
      JOIN patients p ON p.id = e.patient_id AND p.deleted_at IS NULL
      WHERE ev.appointment_at IS NOT NULL
        AND ev.id = (
          SELECT ev2.id FROM events ev2 JOIN statuses s2 ON s2.id = ev2.status_id AND s2.kind = 'appointment'
          WHERE ev2.episode_id = ev.episode_id AND ev2.appointment_at IS NOT NULL
          ORDER BY ev2.event_date DESC, ev2.id DESC LIMIT 1);

      CREATE VIEW v_exemptions AS
      SELECT ev.id AS event_id, ev.episode_id, e.patient_id, p.data AS patient_data,
             ev.exemption_start, ev.exemption_end, ev.created_at, ev.updated_at,
             e.motif, (e.closed_at IS NOT NULL) AS episode_closed
      FROM events ev
      JOIN statuses s ON s.id = ev.status_id AND s.kind = 'exemption'
      JOIN episodes e ON e.id = ev.episode_id AND e.deleted_at IS NULL
      JOIN patients p ON p.id = e.patient_id AND p.deleted_at IS NULL
      WHERE ev.exemption_end IS NOT NULL
        AND ev.id = (
          SELECT ev2.id FROM events ev2 JOIN statuses s2 ON s2.id = ev2.status_id AND s2.kind = 'exemption'
          WHERE ev2.episode_id = ev.episode_id AND ev2.exemption_end IS NOT NULL
          ORDER BY ev2.event_date DESC, ev2.id DESC LIMIT 1);
    `)
  }
]

function migrate(d: Database.Database): void {
  d.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)')
  const row = d.prepare("SELECT value FROM settings WHERE key = 'schema_version'").get() as { value: string } | undefined
  let version = row ? Number(row.value) : 0
  if (version > migrations.length) {
    throw new Error(
      `Cette base de données (version ${version}) provient d'une version plus récente de MédiSuivi. Mettez l'application à jour.`
    )
  }
  while (version < migrations.length) {
    const next = version + 1
    d.transaction(() => {
      migrations[version](d)
      d.prepare("INSERT INTO settings (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(
        String(next)
      )
    })()
    version = next
  }
}

export const SCHEMA_VERSION = migrations.length

// --- settings helpers -------------------------------------------------------

export function getSetting(key: string): string | null {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string | null } | undefined
  return row?.value ?? null
}

export function setSetting(key: string, value: string | null): void {
  getDb()
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value)
}
