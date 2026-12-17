import { useEffect, useState } from 'react'
import { Loader2, Plus, Shield } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { apiUrl } from '@/lib/platform'
import { getSupabase } from '@/lib/supabase/client'
import {
  fetchProAccessLogs,
  fetchProOrganizations,
  fetchProProfilesAdmin,
  setOrgCanProposeMission,
  upsertProOrganization,
  type ProOrg,
} from '@/lib/pro/services'

export default function AdminProsPage() {
  const [orgs, setOrgs] = useState<ProOrg[]>([])
  const [profiles, setProfiles] = useState<unknown[]>([])
  const [logs, setLogs] = useState<unknown[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [orgName, setOrgName] = useState('')
  const [orgKind, setOrgKind] = useState('partenaire')
  const [orgCity, setOrgCity] = useState('')

  const [proLoginId, setProLoginId] = useState('')
  const [proFirstName, setProFirstName] = useState('')
  const [proLastName, setProLastName] = useState('')
  const [proPhone, setProPhone] = useState('')
  const [proOrgId, setProOrgId] = useState('')
  const [proPermission, setProPermission] = useState<'read' | 'alert'>('alert')
  const [busy, setBusy] = useState(false)

  const reload = async () => {
    setLoading(true)
    const [o, p, l] = await Promise.all([
      fetchProOrganizations(),
      fetchProProfilesAdmin(),
      fetchProAccessLogs(40),
    ])
    setOrgs(o.orgs)
    setProfiles(p.rows)
    setLogs(l.logs)
    if (o.error || p.error || l.error) setError(o.error || p.error || l.error || '')
    setLoading(false)
  }

  useEffect(() => {
    void reload()
  }, [])

  const createOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error: err } = await upsertProOrganization({
      name: orgName,
      kind: orgKind,
      city: orgCity,
      validated: true,
    })
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    setOrgName('')
    setOrgCity('')
    setMessage('Organisation créée et validée.')
    await reload()
  }

  const createPro = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const session = await getSupabase().auth.getSession()
      const token = session.data.session?.access_token
      if (!token) {
        setError('Session admin expirée')
        setBusy(false)
        return
      }
      const res = await fetch(apiUrl('/api/admin/reset-password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'create-pro',
          loginId: proLoginId,
          firstName: proFirstName,
          lastName: proLastName,
          phone: proPhone,
          orgId: proOrgId || null,
          permissionLevel: proPermission,
        }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string
        tempPassword?: string
        loginId?: string
      }
      if (!res.ok) {
        setError(payload.error || 'Création impossible')
        setBusy(false)
        return
      }
      setMessage(
        payload.tempPassword
          ? `Compte pro créé.\nIdentifiant : ${payload.loginId || proLoginId}\nMot de passe temporaire : ${payload.tempPassword}`
          : 'Compte pro créé.',
      )
      setProLoginId('')
      setProFirstName('')
      setProLastName('')
      setProPhone('')
      await reload()
    } catch {
      setError('Erreur réseau')
    }
    setBusy(false)
  }

  return (
    <DashboardLayout variant="admin" title="Professionnels habilités">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-6 h-6" />
            Comptes pro & organisations
          </h2>
          <p className="text-slate-600 mt-1 text-sm">
            Pas d’inscription publique. Validez l’organisme puis créez des comptes nominatifs.
          </p>
        </div>

        {loading ? (
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        ) : (
          <>
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="space-y-4">
                <h3 className="font-bold text-slate-900">Nouvelle organisation</h3>
                <form onSubmit={createOrg} className="space-y-3">
                  <Input label="Nom" required value={orgName} onChange={e => setOrgName(e.target.value)} />
                  <label className="block text-sm font-medium text-slate-700">
                    Type
                    <select
                      className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-slate-200"
                      value={orgKind}
                      onChange={e => setOrgKind(e.target.value)}
                    >
                      <option value="sdis">SDIS / secours</option>
                      <option value="gendarmerie">Gendarmerie</option>
                      <option value="association">Association</option>
                      <option value="veterinaire">Vétérinaire</option>
                      <option value="partenaire">Partenaire</option>
                      <option value="autre">Autre</option>
                    </select>
                  </label>
                  <Input label="Ville" value={orgCity} onChange={e => setOrgCity(e.target.value)} />
                  <Button type="submit" disabled={busy} icon={Plus}>
                    Créer (validée)
                  </Button>
                </form>
              </Card>

              <Card className="space-y-4">
                <h3 className="font-bold text-slate-900">Nouveau professionnel</h3>
                <form onSubmit={createPro} className="space-y-3">
                  <Input
                    label="Identifiant de connexion"
                    required
                    value={proLoginId}
                    onChange={e => setProLoginId(e.target.value)}
                    placeholder="ex. sdis-le-mans"
                  />
                  <p className="text-xs text-slate-500 -mt-1">Pas d’email : l’agent se connecte avec cet identifiant + mot de passe.</p>
                  <div className="grid grid-cols-2 gap-3">
                    <Input label="Prénom" required value={proFirstName} onChange={e => setProFirstName(e.target.value)} />
                    <Input label="Nom" required value={proLastName} onChange={e => setProLastName(e.target.value)} />
                  </div>
                  <Input label="Téléphone" value={proPhone} onChange={e => setProPhone(e.target.value)} />
                  <label className="block text-sm font-medium text-slate-700">
                    Organisation
                    <select
                      className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-slate-200"
                      value={proOrgId}
                      onChange={e => setProOrgId(e.target.value)}
                    >
                      <option value="">—</option>
                      {orgs.map(o => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Permission
                    <select
                      className="mt-1.5 w-full px-4 py-2.5 rounded-xl border border-slate-200"
                      value={proPermission}
                      onChange={e => setProPermission(e.target.value as 'read' | 'alert')}
                    >
                      <option value="read">Lecture fiche</option>
                      <option value="alert">Lecture + déclencher alerte</option>
                    </select>
                  </label>
                  <Button type="submit" disabled={busy}>
                    Créer le compte nominatif
                  </Button>
                </form>
              </Card>
            </div>

            {error && <p className="text-sm text-red-700">{error}</p>}
            {message && <p className="text-sm text-emerald-700 whitespace-pre-wrap">{message}</p>}

            <Card>
              <h3 className="font-bold text-slate-900 mb-3">Organisations ({orgs.length})</h3>
              <p className="text-xs text-slate-500 mb-3">
                Activez « Proposer une mission animalière » org par org (tests d’abord, puis SDIS /
                gendarmerie après protocole).
              </p>
              <ul className="text-sm space-y-3">
                {orgs.map(o => (
                  <li key={o.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <span>
                      <strong>{o.name}</strong> · {o.kind}
                      {o.city ? ` · ${o.city}` : ''}
                      <span className="text-slate-500"> · {o.validatedAt ? 'validée' : 'en attente'}</span>
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 shrink-0">
                      <input
                        type="checkbox"
                        checked={Boolean(o.canProposeAnimalMission)}
                        onChange={async (e) => {
                          setError('')
                          setMessage('')
                          const { error: togErr } = await setOrgCanProposeMission(o.id, e.target.checked)
                          if (togErr) {
                            setError(togErr)
                            return
                          }
                          setMessage(
                            `${o.name} : proposition de mission ${e.target.checked ? 'activée' : 'désactivée'}.`,
                          )
                          await reload()
                        }}
                      />
                      Proposer mission
                    </label>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h3 className="font-bold text-slate-900 mb-3">Comptes pro ({profiles.length})</h3>
              <ul className="text-sm space-y-2">
                {profiles.map((row, i) => {
                  const r = row as {
                    user_id: string
                    permission_level: string
                    validated_at: string | null
                    profiles?: { email?: string; first_name?: string; last_name?: string }
                  }
                  return (
                    <li key={r.user_id || i} className="border-b border-slate-100 pb-2">
                      {(r.profiles?.first_name || '')} {(r.profiles?.last_name || '')} — {r.profiles?.email} ·{' '}
                      {r.permission_level} · {r.validated_at ? 'validé' : 'en attente'}
                    </li>
                  )
                })}
              </ul>
            </Card>

            <Card>
              <h3 className="font-bold text-slate-900 mb-3">Historique d’accès récent</h3>
              <ul className="text-xs space-y-2 font-mono text-slate-600">
                {logs.map((row, i) => {
                  const r = row as {
                    id?: string
                    created_at?: string
                    action?: string
                    qr_token?: string
                    user_id?: string
                  }
                  return (
                    <li key={r.id || i}>
                      {r.created_at} · {r.action} · {r.qr_token || '—'} · {r.user_id?.slice(0, 8)}
                    </li>
                  )
                })}
                {logs.length === 0 && <li>Aucun accès pour l’instant.</li>}
              </ul>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
