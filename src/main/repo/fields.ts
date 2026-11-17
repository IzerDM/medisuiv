import { getDb } from '../db'
import type { Field, FieldInput, FieldType } from '@shared/types'
import { cleanText, fail } from './validate'
import { dataChanged } from '../events-bus'

interface FieldRow {
  id: number
  key: string
  label: string
  type: FieldType
  options: string
  required: number
  sort_order: number
  active: number
  locked: number
}

const TYPES: FieldType[] = ['text', 'number', 'date', 'select']

function map(r: FieldRow): Field {
  let options: string[] = []
  try {
    const parsed = JSON.parse(r.options)
    if (Array.isArray(parsed)) options = parsed.map(String)
  } catch {
    /* ignore */
  }
  return {
    id: r.id,
    key: r.key,
    label: r.label,
    type: r.type,
    options,
    required: !!r.required,
    sort_order: r.sort_order,
    active: !!r.active,
    locked: !!r.locked
  }
}

export function listFields(includeInactive = false): Field[] {
  const rows = getDb()
    .prepare(`SELECT * FROM fields ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY sort_order, id`)
    .all() as FieldRow[]
  return rows.map(map)
}

export function getField(id: number): Field {
  const row = getDb().prepare('SELECT * FROM fields WHERE id = ?').get(id) as FieldRow | undefined
  if (!row) fail('Champ introuvable.')
  return map(row)
}

function slugify(label: string): string {
  const base = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return base || 'champ'
}

function sanitize(input: FieldInput): FieldInput {
  const label = cleanText(input.label, 80)
  if (!label) fail('Le nom du champ est obligatoire.')
  if (!TYPES.includes(input.type)) fail('Type de champ invalide.')
  const options =
    input.type === 'select'
      ? Array.from(new Set((input.options || []).map((o) => cleanText(o, 120)).filter(Boolean)))
      : []
  if (input.type === 'select' && options.length === 0) fail('Ajoutez au moins une option à la liste.')
  return { label, type: input.type, options, required: !!input.required }
}

function assertLabelFree(label: string, excludeId?: number): void {
  const row = getDb()
    .prepare('SELECT id FROM fields WHERE lower(label) = lower(?) AND id != ?')
    .get(label, excludeId ?? -1)
  if (row) fail(`Un champ nommé « ${label} » existe déjà.`)
}

export function createField(input: FieldInput): Field {
  const clean = sanitize(input)
  assertLabelFree(clean.label)
  const db = getDb()
  let key = slugify(clean.label)
  const base = key
  let n = 2
  while (db.prepare('SELECT 1 FROM fields WHERE key = ?').get(key)) key = `${base}_${n++}`
  const max = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM fields').get() as { m: number }).m
  const info = db
    .prepare('INSERT INTO fields (key, label, type, options, required, sort_order, active, locked) VALUES (?, ?, ?, ?, ?, ?, 1, 0)')
    .run(key, clean.label, clean.type, JSON.stringify(clean.options), clean.required ? 1 : 0, max + 1)
  dataChanged()
  return getField(Number(info.lastInsertRowid))
}

export function updateField(id: number, input: FieldInput): Field {
  const current = getField(id)
  const clean = sanitize(current.locked ? { ...input, type: current.type, required: true } : input)
  assertLabelFree(clean.label, id)
  getDb()
    .prepare('UPDATE fields SET label = ?, type = ?, options = ?, required = ? WHERE id = ?')
    .run(clean.label, clean.type, JSON.stringify(clean.options), clean.required ? 1 : 0, id)
  dataChanged()
  return getField(id)
}

/** Hiding a field keeps all existing patient data (nothing is lost). */
export function setFieldActive(id: number, active: boolean): void {
  const f = getField(id)
  if (f.locked && !active) fail(`Le champ « ${f.label} » est indispensable : il peut être renommé mais pas retiré.`)
  getDb().prepare('UPDATE fields SET active = ? WHERE id = ?').run(active ? 1 : 0, id)
  dataChanged()
}

export function moveField(id: number, direction: -1 | 1): void {
  moveRow('fields', id, direction)
  dataChanged()
}

/** Swap sort_order with the neighbouring row (shared with statuses). */
export function moveRow(table: 'fields' | 'statuses', id: number, direction: -1 | 1): void {
  const db = getDb()
  db.transaction(() => {
    const rows = db.prepare(`SELECT id FROM ${table} ORDER BY sort_order, id`).all() as { id: number }[]
    const idx = rows.findIndex((r) => r.id === id)
    const target = idx + direction
    if (idx < 0 || target < 0 || target >= rows.length) return
    const ids = rows.map((r) => r.id)
    ;[ids[idx], ids[target]] = [ids[target], ids[idx]]
    const upd = db.prepare(`UPDATE ${table} SET sort_order = ? WHERE id = ?`)
    ids.forEach((rowId, i) => upd.run(i + 1, rowId))
  })()
}
