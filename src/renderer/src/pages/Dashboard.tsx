import { useEffect, useState } from 'react'
import { PageHeader, Card } from '../components/ui'

export default function Dashboard(): React.JSX.Element {
  const [info, setInfo] = useState<string>('…')
  useEffect(() => {
    window.api.appInfo().then((i) => setInfo(`SQLite ${i.sqlite} — ${i.dbPath}`)).catch((e) => setInfo(String(e)))
  }, [])
  return (
    <div>
      <PageHeader title="Tableau de bord" />
      <Card className="p-6 text-slate-500">{info}</Card>
    </div>
  )
}
