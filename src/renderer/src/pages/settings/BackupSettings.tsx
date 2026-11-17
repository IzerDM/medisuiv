import { useState } from 'react'
import { HardDriveDownload, History, FolderOpen, Usb, AlertTriangle } from 'lucide-react'
import type { BackupFileInfo } from '@shared/types'
import { Button, Card, CardHeader, Modal } from '../../components/ui'
import { useToast } from '../../components/feedback'
import { useData } from '../../lib/hooks'
import { fmtStamp } from '../../lib/format'

export default function BackupSettings(): React.JSX.Element {
  const { data: settings, reload } = useData(() => window.api.getSettings())
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<BackupFileInfo | null>(null)
  const toast = useToast()

  const backup = async (): Promise<void> => {
    setBusy(true)
    try {
      const res = await window.api.backupNow()
      if (res.saved) toast.success('Sauvegarde terminée.')
      await reload()
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  const pick = async (): Promise<void> => {
    try {
      const info = await window.api.pickBackupFile()
      if (info) setPending(info)
    } catch (e) {
      toast.error(e)
    }
  }

  const restore = async (): Promise<void> => {
    if (!pending) return
    setBusy(true)
    try {
      await window.api.restoreBackup(pending.filePath)
      setPending(null)
      toast.success('Sauvegarde restaurée. Rechargement…')
      setTimeout(() => {
        window.location.hash = '/'
        window.location.reload()
      }, 900)
    } catch (e) {
      toast.error(e)
      setBusy(false)
    }
  }

  const overdue = !settings?.lastBackupAt || Date.now() - Date.parse(settings.lastBackupAt) > 7 * 24 * 3600_000

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Sauvegarder" icon={<HardDriveDownload className="w-5 h-5" />} subtitle="Copie complète de vos données, par exemple sur une clé USB." />
        <div className="px-5 py-5 flex items-center gap-6">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${overdue ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
            <Usb className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-medium text-slate-800">
              {settings?.lastBackupAt ? <>Dernière sauvegarde : {fmtStamp(settings.lastBackupAt)}</> : 'Aucune sauvegarde pour le moment'}
            </div>
            <div className="text-sm text-slate-500 truncate">
              {settings?.backupFolder ? <>Dossier : {settings.backupFolder}</> : 'Branchez votre clé USB puis cliquez sur « Sauvegarder maintenant ».'}
            </div>
            {overdue && <div className="text-sm text-amber-700 mt-1">Conseil : sauvegardez au moins une fois par semaine.</div>}
          </div>
          {settings?.backupFolder && (
            <Button variant="ghost" onClick={() => window.api.openBackupFolder('backup').catch((e) => toast.error(e))}>
              <FolderOpen className="w-4 h-4" /> Ouvrir le dossier
            </Button>
          )}
          <Button onClick={backup} disabled={busy}>
            <HardDriveDownload className="w-5 h-5" /> Sauvegarder maintenant
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Restaurer" icon={<History className="w-5 h-5" />} subtitle="Remplacer les données actuelles par celles d’une sauvegarde." />
        <div className="px-5 py-5 flex items-center gap-6">
          <div className="flex-1 text-[15px] text-slate-600">
            Avant de restaurer, MédiSuivi fait automatiquement une <b>copie de sécurité</b> de vos données actuelles.
          </div>
          <Button variant="ghost" onClick={() => window.api.openBackupFolder('safety').catch((e) => toast.error(e))}>
            <FolderOpen className="w-4 h-4" /> Copies de sécurité
          </Button>
          <Button variant="secondary" onClick={pick} disabled={busy}>
            <History className="w-5 h-5" /> Restaurer une sauvegarde…
          </Button>
        </div>
      </Card>

      <Modal
        open={!!pending}
        title="Restaurer cette sauvegarde ?"
        onClose={() => !busy && setPending(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={busy}>
              Annuler
            </Button>
            <Button variant="danger" onClick={restore} disabled={busy}>
              Remplacer mes données
            </Button>
          </>
        }
      >
        {pending && (
          <div className="space-y-4">
            <div className="flex gap-3 rounded-xl bg-rose-50 text-rose-800 px-4 py-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <b>Toutes les données actuelles seront remplacées</b> par celles de cette sauvegarde. Les modifications faites depuis cette sauvegarde
                seront perdues.
              </div>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
              <dt className="text-slate-500">Fichier</dt>
              <dd className="font-medium text-slate-800 break-all">{pending.fileName}</dd>
              <dt className="text-slate-500">Date</dt>
              <dd className="text-slate-800">{fmtStamp(pending.modifiedAt)}</dd>
              <dt className="text-slate-500">Contenu</dt>
              <dd className="text-slate-800">
                {pending.patients} patient{pending.patients > 1 ? 's' : ''}, {pending.dossiers} dossier{pending.dossiers > 1 ? 's' : ''}
              </dd>
            </dl>
            <p className="text-sm text-slate-500">Une copie de sécurité de vos données actuelles sera faite automatiquement juste avant.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
