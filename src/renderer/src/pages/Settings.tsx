import { useState } from 'react'
import { PageHeader } from '../components/ui'
import FieldsManager from './settings/FieldsManager'
import StatusesManager from './settings/StatusesManager'

const TABS = [
  { id: 'fields', label: 'Champs patient' },
  { id: 'statuses', label: 'Statuts' }
] as const

type TabId = (typeof TABS)[number]['id']

export default function Settings(): React.JSX.Element {
  const [tab, setTab] = useState<TabId>('fields')
  return (
    <div>
      <PageHeader title="Paramètres" subtitle="Adaptez MédiSuivi à votre façon de travailler." />
      <div className="flex gap-1 mb-6 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 -mb-px border-b-2 font-medium text-[15px] transition-colors ${
              tab === t.id ? 'border-sky-600 text-sky-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'fields' && <FieldsManager />}
      {tab === 'statuses' && <StatusesManager />}
    </div>
  )
}
