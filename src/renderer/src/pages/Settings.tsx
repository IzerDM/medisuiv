import { PageHeader } from '../components/ui'
import { navigate } from '../lib/router'
import FieldsManager from './settings/FieldsManager'
import StatusesManager from './settings/StatusesManager'
import GeneralSettings from './settings/GeneralSettings'
import ExcelTools from './settings/ExcelTools'
import BackupSettings from './settings/BackupSettings'

const TABS = [
  { id: 'champs', label: 'Champs patient' },
  { id: 'statuts', label: 'Statuts' },
  { id: 'excel', label: 'Excel' },
  { id: 'sauvegarde', label: 'Sauvegarde' },
  { id: 'general', label: 'Général' }
] as const

type TabId = (typeof TABS)[number]['id']

export default function Settings({ tab: tabParam }: { tab?: string }): React.JSX.Element {
  const tab: TabId = (TABS.find((t) => t.id === tabParam)?.id ?? 'champs') as TabId
  return (
    <div>
      <PageHeader title="Paramètres" subtitle="Adaptez MédiSuivi à votre façon de travailler." />
      <div className="flex gap-1 mb-6 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => navigate(`/parametres/${t.id}`)}
            className={`px-4 py-2.5 -mb-px border-b-2 font-medium text-[15px] transition-colors ${
              tab === t.id ? 'border-sky-600 text-sky-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'champs' && <FieldsManager />}
      {tab === 'statuts' && <StatusesManager />}
      {tab === 'excel' && <ExcelTools />}
      {tab === 'sauvegarde' && <BackupSettings />}
      {tab === 'general' && <GeneralSettings />}
    </div>
  )
}
