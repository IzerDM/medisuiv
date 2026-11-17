import { useEffect, useState } from 'react'
import { Power, FlaskConical, BellRing } from 'lucide-react'
import { Button, Card, CardHeader, Toggle } from '../../components/ui'
import { useToast } from '../../components/feedback'
import { useData } from '../../lib/hooks'

export default function GeneralSettings(): React.JSX.Element {
  const { data: settings, reload } = useData(() => window.api.getSettings())
  const [dev, setDev] = useState(false)
  const toast = useToast()

  useEffect(() => {
    window.api.appInfo().then((i) => setDev(i.dev)).catch(() => setDev(false))
  }, [])

  const toggleAutoStart = async (v: boolean): Promise<void> => {
    try {
      await window.api.setAutoStart(v)
      toast.success(v ? 'MédiSuivi se lancera au démarrage de Windows.' : 'Lancement automatique désactivé.')
      await reload()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Démarrage" icon={<Power className="w-5 h-5" />} />
        <div className="flex items-center justify-between gap-6 px-5 py-4">
          <div>
            <div className="font-medium text-slate-800">Lancer au démarrage de Windows</div>
            <div className="text-sm text-slate-500 mt-0.5">
              Recommandé : MédiSuivi démarre discrètement dans la barre des tâches (près de l’horloge) pour ne manquer aucun rappel.
            </div>
          </div>
          <Toggle checked={!!settings?.autoStart} disabled={!settings} onChange={toggleAutoStart} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Rappels" icon={<BellRing className="w-5 h-5" />} />
        <div className="px-5 py-4 text-slate-600 space-y-1.5 text-[15px]">
          <p>• Rendez-vous : une notification <b>48 h</b> puis <b>24 h</b> avant.</p>
          <p>• Exemption : une notification <b>la veille de la fin</b>, à 08:00.</p>
          <p>• Fermer la fenêtre ne quitte pas MédiSuivi : il reste actif près de l’horloge. Pour le quitter : clic droit sur son icône, puis « Quitter ».</p>
          <p>• Les rappels arrivés pendant que l’ordinateur était éteint s’affichent dans « Alertes manquées » sur le tableau de bord.</p>
        </div>
      </Card>

      {dev && (
        <Card className="border-dashed border-violet-300">
          <CardHeader title="Outils de développement" icon={<FlaskConical className="w-5 h-5" />} subtitle="Visible uniquement en mode développement." />
          <div className="flex items-center justify-between gap-6 px-5 py-4">
            <div className="text-sm text-slate-600">
              Crée un patient de test avec deux RDV (dans 48 h et dans 24 h, + 2 min) : les notifications « 48 h » et « 24 h » doivent
              apparaître d’ici 1 à 2 minutes.
            </div>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  toast.info(await window.api.devCreateTestAppointments())
                } catch (e) {
                  toast.error(e)
                }
              }}
            >
              Créer un RDV de test
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
