import { Trash2, RotateCcw, User, FolderOpen } from 'lucide-react'
import type { TrashItem } from '@shared/types'
import { Button, Card, EmptyState, PageHeader, Spinner } from '../components/ui'
import { useConfirm, useToast } from '../components/feedback'
import { useData } from '../lib/hooks'
import { fmtStamp, patientName, patientSub } from '../lib/format'

export default function Trash(): React.JSX.Element {
  const { data: items, reload } = useData(() => window.api.listTrash())
  const toast = useToast()
  const confirm = useConfirm()

  const label = (it: TrashItem): string => (it.kind === 'patient' ? patientName(it.patient_data) : `« ${it.motif} »`)

  const restore = async (it: TrashItem): Promise<void> => {
    try {
      await window.api.restoreTrash(it.kind, it.id)
      toast.success(it.kind === 'patient' ? 'Patient restauré.' : 'Dossier restauré.')
      await reload()
    } catch (e) {
      toast.error(e)
    }
  }

  const purge = async (it: TrashItem): Promise<void> => {
    const yes = await confirm({
      title: 'Supprimer définitivement ?',
      message: (
        <>
          {it.kind === 'patient' ? (
            <>
              Le patient <b>{label(it)}</b>, tous ses dossiers et tout son historique seront effacés.
            </>
          ) : (
            <>
              Le dossier <b>{label(it)}</b> de {patientName(it.patient_data)} et son historique seront effacés.
            </>
          )}
          <br />
          <b className="text-rose-700">Cette action est irréversible.</b>
        </>
      ),
      confirmLabel: 'Supprimer définitivement',
      danger: true
    })
    if (!yes) return
    try {
      await window.api.purgeTrash(it.kind, it.id)
      toast.success('Supprimé définitivement.')
      await reload()
    } catch (e) {
      toast.error(e)
    }
  }

  const emptyAll = async (): Promise<void> => {
    if (!items?.length) return
    const yes = await confirm({
      title: 'Vider la corbeille ?',
      message: (
        <>
          Les <b>{items.length}</b> élément{items.length > 1 ? 's' : ''} de la corbeille seront effacés définitivement.
          <br />
          <b className="text-rose-700">Cette action est irréversible.</b>
        </>
      ),
      confirmLabel: 'Vider la corbeille',
      danger: true
    })
    if (!yes) return
    try {
      const n = await window.api.emptyTrash()
      toast.success(`${n} élément${n > 1 ? 's' : ''} supprimé${n > 1 ? 's' : ''} définitivement.`)
      await reload()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div>
      <PageHeader
        title="Corbeille"
        subtitle="Les patients et dossiers supprimés. Vous pouvez les restaurer à tout moment."
        actions={
          items && items.length > 0 ? (
            <Button variant="danger-ghost" onClick={emptyAll}>
              <Trash2 className="w-4 h-4" /> Vider la corbeille
            </Button>
          ) : undefined
        }
      />
      <Card>
        {!items ? (
          <div className="p-10 flex justify-center">
            <Spinner />
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={<Trash2 className="w-10 h-10" />} text="La corbeille est vide." />
        ) : (
          <ul className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
            {items.map((it) => (
              <li key={`${it.kind}-${it.id}`} className="flex items-center gap-4 px-5 py-3.5">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                  {it.kind === 'patient' ? <User className="w-5 h-5" /> : <FolderOpen className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-800">
                    {it.kind === 'patient' ? `Patient : ${label(it)}` : `Dossier ${label(it)}`}
                  </div>
                  <div className="text-sm text-slate-500">
                    {it.kind === 'episode' ? `${patientName(it.patient_data)} · ` : patientSub(it.patient_data) ? `${patientSub(it.patient_data)} · ` : ''}
                    Supprimé le {fmtStamp(it.deleted_at)}
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => restore(it)}>
                  <RotateCcw className="w-4 h-4" /> Restaurer
                </Button>
                <Button variant="danger-ghost" size="sm" onClick={() => purge(it)}>
                  <Trash2 className="w-4 h-4" /> Supprimer définitivement
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
