import { getDb } from '../db'
import type { Status, StatusInput, StatusKind } from '@shared/types'
import { cleanText, fail } from './validate'
import { moveRow } from './fields'
import { dataChanged } from '../events-bus'
import { recomputeEpisode } from './episodes'

interface StatusRow {
  id: number
  label: string
  color: string
  sort_order: number
  kind: StatusKind
  active: number
  locked: number
  usage_count: number
}

const KINDS: StatusKind[] = ['normal', 'appointment', 'exemption', 'final']
const COLOR_RE = /^#[0-9a-fA-F]{6}$/

function map(r: StatusRow): Status {
  return {
    id: r.id,
    label: r.label,
    color: r.color,
    sort_order: r.sort_order,
    kind: r.kind,
    active: !!r.active,
    locked: !!r.locked,
    usage_count: r.usage_count
  }
}

const SELECT = `SELECT s.*, (SELECT COUNT(*) FROM events e WHERE e.status_id = s.id) AS usage_count FROM statuses s`

export function listStatuses(includeInactive = false): Status[] {
  const rows = getDb()
    .prepare(`${SELECT} ${includeInactive ? '' : 'WHERE s.active = 1'} ORDER BY s.sort_order, s.id`)
    .all() as StatusRow[]
  return rows.map(map)
}

export function getStatus(id: number): Status {
  const row = getDb().prepare(`${SELECT} WHERE s.id = ?`).get(id) as StatusRow | undefined
  if (!row) fail('Statut introuvable.')
  return map(row)
}

function sanitize(input: StatusInput): StatusInput {
  const label = cleanText(input.label, 60)
  if (!label) fail('Le nom du statut est obligatoire.')
  if (!KINDS.includes(input.kind)) fail('Type de statut invalide.')
  const color = COLOR_RE.test(input.color) ? input.color.toLowerCase() : '#64748b'
  return { label, color, kind: input.kind }
}

function assertLabelFree(label: string, excludeId?: number): void {
  const row = getDb()
    .prepare('SELECT id FROM statuses WHERE lower(label) = lower(?) AND id != ?')
    .get(label, excludeId ?? -1)
  if (row) fail(`Un statut nommé « ${label} » existe déjà.`)
}

export function createStatus(input: StatusInput): Status {
  const clean = sanitize(input)
  assertLabelFree(clean.label)
  const db = getDb()
  const max = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM statuses').get() as { m: number }).m
  const info = db
    .prepare('INSERT INTO statuses (label, color, sort_order, kind, active, locked) VALUES (?, ?, ?, ?, 1, 0)')
    .run(clean.label, clean.color, max + 1, clean.kind)
  dataChanged()
  return getStatus(Number(info.lastInsertRowid))
}

export function updateStatus(id: number, input: StatusInput): Status {
  const current = getStatus(id)
  const clean = sanitize(input)
  if (current.locked && clean.kind !== current.kind) fail(`Le type du statut « ${current.label} » ne peut pas être modifié.`)
  assertLabelFree(clean.label, id)
  getDb().prepare('UPDATE statuses SET label = ?, color = ?, kind = ? WHERE id = ?').run(clean.label, clean.color, clean.kind, id)
  if (current.kind !== clean.kind) recomputeAllEpisodes()
  dataChanged()
  return getStatus(id)
}

export function setStatusActive(id: number, active: boolean): void {
  const s = getStatus(id)
  if (s.locked && !active) fail(`Le statut « ${s.label} » est utilisé par défaut et ne peut pas être masqué.`)
  getDb().prepare('UPDATE statuses SET active = ? WHERE id = ?').run(active ? 1 : 0, id)
  dataChanged()
}

export function moveStatus(id: number, direction: -1 | 1): void {
  moveRow('statuses', id, direction)
  dataChanged()
}

/** Hard delete, only allowed when no event uses the status. */
export function deleteStatus(id: number): void {
  const s = getStatus(id)
  if (s.locked) fail(`Le statut « ${s.label} » ne peut pas être supprimé.`)
  if (s.usage_count > 0)
    fail(`Le statut « ${s.label} » est utilisé dans ${s.usage_count} historique(s) : il peut seulement être masqué.`)
  getDb().prepare('DELETE FROM statuses WHERE id = ?').run(id)
  dataChanged()
}

/** The default status for a new dossier: the locked one ("Consulté"), else the first active. */
export function defaultStatusId(): number | null {
  const row = getDb()
    .prepare('SELECT id FROM statuses WHERE active = 1 ORDER BY locked DESC, sort_order, id LIMIT 1')
    .get() as { id: number } | undefined
  return row?.id ?? null
}

/** When a status kind changes (e.g. becomes "final"), dossier open/closed state is re-derived. */
function recomputeAllEpisodes(): void {
  const db = getDb()
  const ids = db.prepare('SELECT id FROM episodes').all() as { id: number }[]
  for (const { id } of ids) recomputeEpisode(id)
}
