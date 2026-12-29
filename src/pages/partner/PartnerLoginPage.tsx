import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Handshake, LogIn } from 'lucide-react'
import { AuthShell } from '@/components/layout/AuthShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useApp } from '@/contexts/AppContext'

export default function PartnerLoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useApp()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const user = await login(email, password)
    setLoading(false)

    if (!user) {
      setError('Identifiants incorrects')
      return
    }

    if (user.role === 'partner' || user.accessPartner) {
      navigate('/partenaire/tableau-de-bord')
      return
    }
    const { data: partnerRow } = await (await import('@/lib/supabase/client')).getSupabase()
      .from('animal_partners')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle()
    if (partnerRow?.id) {
      navigate('/partenaire/tableau-de-bord')
      return
    }
    if (user.role === 'admin') {
      navigate('/admin/partenaires-animaliers')
      return
    }

    setError('Ce compte n’est pas un compte partenaire. Utilisez la connexion adaptée à votre espace.')
  }

  return (
    <AuthShell>
      <section className="py-8 sm:py-16">
        <div className="max-w-md mx-auto px-4">
          <Link
            to="/partenaire"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour
          </Link>

          <Card padding="lg">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-900 text-white text-xs font-semibold mb-4">
                <Handshake className="w-3.5 h-3.5" />
                Partenaire animalier
              </div>
              <h1 className="text-2xl font-bold text-slate-900 mb-2">Connexion partenaire</h1>
              <p className="text-slate-600 text-sm">
                Compte créé par SécurPats. Pas d’inscription publique.
              </p>
            </div>

            <form onSubmit={e => void handleSubmit(e)} className="space-y-5">
              <Input
                label="Email"
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="username"
              />
              <Input
                label="Mot de passe"
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              {error && (
                <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg p-3">{error}</p>
              )}
              <Button type="submit" className="w-full" icon={LogIn} loading={loading}>
                Se connecter
              </Button>
              <Link to="/mot-de-passe-oublie" className="block text-center text-sm text-brand-700 underline">
                Mot de passe oublié
              </Link>
            </form>
          </Card>
        </div>
      </section>
    </AuthShell>
  )
}
