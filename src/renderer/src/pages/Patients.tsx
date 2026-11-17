import { PageHeader, Card, EmptyState } from '../components/ui'

export default function Patients(): React.JSX.Element {
  return (
    <div>
      <PageHeader title="Patients" />
      <Card><EmptyState text="Bientôt disponible." /></Card>
    </div>
  )
}
