import { useState } from 'react'
import { PublicLayout } from '@/components/layout/PublicLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
export default function AccessibilityPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const subject = encodeURIComponent('Signalement accessibilité SécurPats')
    const body = encodeURIComponent(
      `Nom : ${name}\nEmail : ${email}\n\nDifficulté rencontrée :\n${message}`,
    )
    window.location.href = `mailto:contact@securpats.fr?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <h1 className="text-3xl font-bold text-slate-900">Accessibilité</h1>
        <Card padding="lg" className="space-y-4 text-slate-700 leading-relaxed">
          <p>
            Chez SecurPats, nous considérons que la protection des animaux doit être accessible à tous
            leurs propriétaires, quelles que soient leurs capacités visuelles, auditives, motrices ou
            cognitives.
          </p>
          <p>
            Nous nous engageons dans une démarche d&apos;amélioration continue de l&apos;accessibilité
            de notre plateforme afin de permettre à chacun d&apos;anticiper les imprévus et de
            protéger ses animaux.
          </p>
          <p>
            Si vous rencontrez une difficulté dans l&apos;utilisation de notre plateforme, vous pouvez
            nous contacter afin que nous puissions vous accompagner et améliorer nos services.
          </p>
          <p className="text-sm text-slate-500">
            Cette page décrit notre engagement. Le site n&apos;est pas déclaré entièrement conforme
            WCAG 2.2 AA tant qu&apos;un audit approprié n&apos;a pas été réalisé.
          </p>
          <p className="text-sm">
            Utilisez le bouton Accessibilité (bas à droite) pour agrandir les textes, activer le
            contraste élevé, le mode sombre, la lecture vocale, etc. Vos préférences sont enregistrées
            localement sur cet appareil.
          </p>
          <p className="text-sm text-slate-600">
            Application mobile : les améliorations d&apos;accessibilité (TalkBack / VoiceOver, taille
            des textes système, boutons tactiles, notifications visuelles) seront intégrées
            progressivement dans les builds Capacitor, en s&apos;appuyant sur les paramètres natifs
            du téléphone.
          </p>
        </Card>

        <Card padding="lg" className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Signaler une difficulté d&apos;accessibilité</h2>
          {sent ? (
            <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
              Votre client mail va s&apos;ouvrir. Merci pour votre retour.
            </p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <Input label="Nom" value={name} onChange={(e) => setName(e.target.value)} />
              <Input label="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Textarea
                label="Décrivez la difficulté"
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <Button type="submit">Envoyer à contact@securpats.fr</Button>
            </form>
          )}
        </Card>
      </div>
    </PublicLayout>
  )
}
