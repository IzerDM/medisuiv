import { PageHeader, Card, EmptyState } from '../components/ui'

export default function Settings(): React.JSX.Element {
  return (
    <div>
      <PageHeader title="Paramètres" />
      <Card><EmptyState text="Bientôt disponible." /></Card>
    </div>
  )
}
