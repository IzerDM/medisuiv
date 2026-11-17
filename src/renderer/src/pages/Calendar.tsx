import { PageHeader, Card, EmptyState } from '../components/ui'

export default function Calendar(): React.JSX.Element {
  return (
    <div>
      <PageHeader title="Calendrier" />
      <Card><EmptyState text="Bientôt disponible." /></Card>
    </div>
  )
}
