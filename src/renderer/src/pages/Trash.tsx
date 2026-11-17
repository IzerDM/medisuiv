import { PageHeader, Card, EmptyState } from '../components/ui'

export default function Trash(): React.JSX.Element {
  return (
    <div>
      <PageHeader title="Corbeille" />
      <Card><EmptyState text="Bientôt disponible." /></Card>
    </div>
  )
}
