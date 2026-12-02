import { useEffect, useState } from 'react'
import { FileDown, FileUp, Users, CalendarClock, ShieldCheck, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react'
import { endOfMonth, startOfMonth } from 'date-fns'
import type { ExportKind, Field, ImportMapping, ImportPreview, ImportSummary } from '@shared/types'
import { Button, Card, CardHeader, Input, Select } from '../../components/ui'
import { useToast } from '../../components/feedback'
import { toDateStr } from '../../lib/format'

function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

export default function ExcelTools(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <ExportCard />
      <ImportCard />
    </div>
  )
}

function ExportCard(): React.JSX.Element {
  const toast = useToast()
  const [busy, setBusy] = useState<ExportKind | null>(null)
  const [rdv, setRdv] = useState({ from: toDateStr(startOfMonth(new Date())), to: toDateStr(endOfMonth(new Date())) })
  const [exo, setExo] = useState({ from: toDateStr(startOfMonth(new Date())), to: toDateStr(endOfMonth(new Date())) })

  const run = async (kind: ExportKind, range?: { from: string; to: string }): Promise<void> => {
    if (range && range.from && range.to && range.to < range.from) {
      toast.error('La date de fin doit être après la date de début.')
      return
    }
    setBusy(kind)
    try {
      const res = await window.api.exportExcel({ kind, from: range?.from || null, to: range?.to || null })
      if (res.saved) toast.success(`Fichier Excel enregistré (${res.count} ligne${res.count > 1 ? 's' : ''}).`)
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card>
      <CardHeader title="Exporter vers Excel" icon={<FileDown className="w-5 h-5" />} subtitle="Choisissez ensuite où enregistrer le fichier." />
      <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
        <div className="flex items-center gap-4 px-5 py-4">
          <Users className="w-5 h-5 text-sky-600" />
          <div className="flex-1">
            <div className="font-medium text-slate-800">Liste des patients</div>
            <div className="text-sm text-slate-500">Tous les champs patient et le statut actuel.</div>
          </div>
          <Button variant="secondary" disabled={!!busy} onClick={() => run('patients')}>
            <FileSpreadsheet className="w-4 h-4" /> Exporter
          </Button>
        </div>
        <RangeRow
          icon={<CalendarClock className="w-5 h-5 text-indigo-600" />}
          title="Rendez-vous"
          hint="Rendez-vous compris dans la période."
          range={rdv}
          setRange={setRdv}
          disabled={!!busy}
          onExport={() => run('appointments', rdv)}
        />
        <RangeRow
          icon={<ShieldCheck className="w-5 h-5 text-amber-600" />}
          title="Exemptions"
          hint="Exemptions en cours pendant la période."
          range={exo}
          setRange={setExo}
          disabled={!!busy}
          onExport={() => run('exemptions', exo)}
        />
      </div>
    </Card>
  )
}

function RangeRow({
  icon,
  title,
  hint,
  range,
  setRange,
  disabled,
  onExport
}: {
  icon: React.ReactNode
  title: string
  hint: string
  range: { from: string; to: string }
  setRange: (r: { from: string; to: string }) => void
  disabled: boolean
  onExport: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      {icon}
      <div className="flex-1 min-w-0">
        <div className="font-medium text-slate-800">{title}</div>
        <div className="text-sm text-slate-500">{hint} Laissez vide pour tout exporter.</div>
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-500">
        du
        <Input type="date" className="w-40" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        au
        <Input type="date" className="w-40" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
      </div>
      <Button variant="secondary" disabled={disabled} onClick={onExport}>
        <FileSpreadsheet className="w-4 h-4" /> Exporter
      </Button>
    </div>
  )
}

function ImportCard(): React.JSX.Element {
  const toast = useToast()
  const [fields, setFields] = useState<Field[]>([])
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [mapping, setMapping] = useState<ImportMapping>({})
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    window.api.listFields().then(setFields).catch(() => setFields([]))
  }, [])

  const pick = async (): Promise<void> => {
    setSummary(null)
    try {
      const p = await window.api.pickImportFile()
      if (!p) return
      // Auto-match columns with fields by name.
      const m: ImportMapping = {}
      const used = new Set<string>()
      p.headers.forEach((h, i) => {
        const n = norm(h)
        const f = fields.find((f) => !used.has(f.key) && (norm(f.label) === n || norm(f.key) === n))
        m[i] = f ? f.key : null
        if (f) used.add(f.key)
      })
      setMapping(m)
      setPreview(p)
    } catch (e) {
      toast.error(e)
    }
  }

  const doImport = async (): Promise<void> => {
    if (!preview) return
    setBusy(true)
    try {
      const s = await window.api.runImport(preview.filePath, mapping)
      setSummary(s)
      setPreview(null)
      toast.success(`${s.imported} patient${s.imported > 1 ? 's' : ''} importé${s.imported > 1 ? 's' : ''}.`)
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  const mappedKeys = Object.values(mapping).filter(Boolean) as string[]
  const missingRequired = fields.filter((f) => f.required && !mappedKeys.includes(f.key))
  const duplicateTargets = mappedKeys.filter((k, i) => mappedKeys.indexOf(k) !== i)
  const mappedCols = preview ? preview.headers.map((_, i) => i).filter((i) => mapping[i]) : []

  return (
    <Card>
      <CardHeader
        title="Importer des patients depuis Excel"
        icon={<FileUp className="w-5 h-5" />}
        subtitle="La première ligne du fichier doit contenir les titres des colonnes."
        actions={
          <Button variant={preview ? 'secondary' : 'primary'} size="sm" onClick={pick}>
            <FileSpreadsheet className="w-4 h-4" /> {preview ? 'Choisir un autre fichier' : 'Choisir un fichier…'}
          </Button>
        }
      />

      {summary && (
        <div className="px-5 py-4 space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-emerald-50 text-emerald-800 px-4 py-3">
            <CheckCircle2 className="w-5 h-5" />
            <span>
              <b>{summary.imported}</b> importé{summary.imported > 1 ? 's' : ''}, <b>{summary.duplicates}</b> doublon{summary.duplicates > 1 ? 's' : ''} ignoré
              {summary.duplicates > 1 ? 's' : ''}
              {summary.invalid > 0 && (
                <>
                  , <b>{summary.invalid}</b> ligne{summary.invalid > 1 ? 's' : ''} invalide{summary.invalid > 1 ? 's' : ''}
                </>
              )}
              .
            </span>
          </div>
          {summary.messages.length > 0 && (
            <details className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-700">Détails ({summary.messages.length})</summary>
              <ul className="mt-2 space-y-1 max-h-60 overflow-y-auto">
                {summary.messages.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      {preview && (
        <div className="px-5 py-4 space-y-5">
          <div className="text-slate-600">
            Fichier : <b className="text-slate-800">{preview.fileName}</b> — {preview.totalRows} ligne{preview.totalRows > 1 ? 's' : ''} de données.
          </div>

          <div>
            <h3 className="font-medium text-slate-800 mb-2">1. Associez chaque colonne à un champ patient</h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {preview.headers.map((h, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-1/2 truncate text-slate-700" title={h}>
                    {h}
                  </div>
                  <Select
                    className="py-2"
                    value={mapping[i] ?? ''}
                    onChange={(e) => setMapping({ ...mapping, [i]: e.target.value || null })}
                  >
                    <option value="">— Ignorer —</option>
                    {fields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>
            {(missingRequired.length > 0 || duplicateTargets.length > 0) && (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 text-amber-800 px-4 py-3 text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <div>
                  {missingRequired.length > 0 && <div>Champ obligatoire non associé : {missingRequired.map((f) => f.label).join(', ')}.</div>}
                  {duplicateTargets.length > 0 && <div>Un même champ est associé à plusieurs colonnes.</div>}
                </div>
              </div>
            )}
          </div>

          <div>
            <h3 className="font-medium text-slate-800 mb-2">2. Vérifiez l’aperçu (10 premières lignes)</h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    {mappedCols.map((i) => (
                      <th key={i} className="text-left font-medium px-3 py-2 whitespace-nowrap">
                        {fields.find((f) => f.key === mapping[i])?.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                  {preview.rows.map((r, ri) => (
                    <tr key={ri}>
                      {mappedCols.map((i) => (
                        <td key={i} className="px-3 py-2 whitespace-nowrap text-slate-700">
                          {r[i]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-slate-500 mt-2">Les patients dont le matricule existe déjà seront ignorés.</p>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPreview(null)}>
              Annuler
            </Button>
            <Button disabled={busy || missingRequired.length > 0 || duplicateTargets.length > 0 || !mappedCols.length} onClick={doImport}>
              <FileUp className="w-4 h-4" /> Importer {preview.totalRows} ligne{preview.totalRows > 1 ? 's' : ''}
            </Button>
          </div>
        </div>
      )}

      {!preview && !summary && (
        <div className="px-5 py-6 text-slate-500 text-[15px]">
          Choisissez un fichier <b>.xlsx</b>. Vous pourrez associer ses colonnes aux champs patient et vérifier un aperçu avant l’import.
        </div>
      )}
    </Card>
  )
}
