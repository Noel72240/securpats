import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, FolderOpen, Handshake, Users } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card, StatCard } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { useApp } from '@/contexts/AppContext'
import {
  fetchDirectoryAdmin,
  fetchOrientationsAdmin,
  fetchSupportRequestsAdmin,
  type DirectoryRow,
  type OrientationRow,
  type SupportRequestRow,
} from '@/lib/protection/api'
import { DIRECTORY_TYPES, directoryTypeLabel, planStatusLabel, PROTECTION_SITUATIONS } from '@/lib/protection/types'

type PlanLite = { owner_id: string; status: string; situations: string[]; updated_at: string }
type ProfileLite = { id: string; email: string; first_name: string; last_name: string }

const emptyDir = {
  name: '',
  structure_type: 'animal_protection_assoc',
  contact_email: '',
  contact_phone: '',
  website: '',
  address: '',
  geo_zone: '',
  species_accepted: '',
  care_conditions: '',
  financial_conditions: '',
  situations_handled: '',
  extra_info: '',
  status: 'referenced' as 'referenced' | 'official_partner',
}

export default function AdminProtectionPage() {
  const { currentUser } = useApp()
  const [tab, setTab] = useState<'dashboard' | 'requests' | 'directory' | 'orientations'>('dashboard')
  const [requests, setRequests] = useState<SupportRequestRow[]>([])
  const [directory, setDirectory] = useState<DirectoryRow[]>([])
  const [orientations, setOrientations] = useState<OrientationRow[]>([])
  const [plans, setPlans] = useState<PlanLite[]>([])
  const [profiles, setProfiles] = useState<Map<string, ProfileLite>>(new Map())
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [dirForm, setDirForm] = useState(emptyDir)
  const [orientForm, setOrientForm] = useState({
    owner_id: '',
    request_id: '',
    directory_id: '',
    org_name: '',
    solution_summary: '',
    contact_info: '',
    known_conditions: '',
    steps_to_take: '',
    admin_comment: '',
  })
  const [noteOwnerId, setNoteOwnerId] = useState('')
  const [noteText, setNoteText] = useState('')
  const [notes, setNotes] = useState<Array<{ id: string; note: string; created_at: string }>>([])

  const ownerLabel = (id: string) => {
    const p = profiles.get(id)
    if (!p) return id.slice(0, 8)
    return `${p.first_name} ${p.last_name} · ${p.email}`
  }

  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) return
    setErr('')
    const sb = getSupabase()
    const [req, dir, ori, planRes] = await Promise.all([
      fetchSupportRequestsAdmin(),
      fetchDirectoryAdmin(),
      fetchOrientationsAdmin(),
      sb.from('owner_protection_plans').select('owner_id, status, situations, updated_at'),
    ])
    if (req.error || dir.error || ori.error || planRes.error) {
      const msg = req.error?.message || dir.error?.message || ori.error?.message || planRes.error?.message || ''
      if (/does not exist|schema cache/i.test(msg)) {
        setErr('Appliquez docs/A_APPLIQUER_SQL_058_owner_protection_plan.sql')
        return
      }
      setErr(msg)
      return
    }
    setRequests((req.data || []) as SupportRequestRow[])
    setDirectory((dir.data || []) as DirectoryRow[])
    setOrientations((ori.data || []) as OrientationRow[])
    setPlans((planRes.data || []) as PlanLite[])

    const ids = new Set<string>()
    for (const r of req.data || []) ids.add(r.owner_id)
    for (const p of planRes.data || []) ids.add(p.owner_id)
    for (const o of ori.data || []) ids.add(o.owner_id)
    if (ids.size) {
      const { data: profs } = await sb
        .from('profiles')
        .select('id, email, first_name, last_name')
        .in('id', [...ids])
      const map = new Map<string, ProfileLite>()
      for (const p of profs || []) map.set(p.id, p as ProfileLite)
      setProfiles(map)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const counts = useMemo(() => {
    const open = requests.filter((r) => r.status === 'open' || r.status === 'in_progress').length
    const noSolution = plans.filter((p) => p.status === 'to_complete' || p.status === 'to_organize').length
    const incomplete = plans.filter((p) => p.status === 'to_complete' || p.status === 'to_update').length
    const awaiting = orientations.filter((o) => o.status === 'proposed' || o.status === 'viewed' || o.status === 'in_progress').length
    const confirmed = orientations.filter((o) => o.status === 'confirmed').length
    const urgent = requests.filter((r) => r.urgent && r.status !== 'closed').length
    return { open, noSolution, incomplete, awaiting, confirmed, urgent, totalPlans: plans.length }
  }, [requests, plans, orientations])

  const saveDirectory = async () => {
    if (!dirForm.name.trim()) {
      setErr('Nom de structure obligatoire')
      return
    }
    setOk('')
    const payload = {
      name: dirForm.name.trim(),
      structure_type: dirForm.structure_type,
      contact_email: dirForm.contact_email.trim(),
      contact_phone: dirForm.contact_phone.trim(),
      website: dirForm.website.trim(),
      address: dirForm.address.trim(),
      geo_zone: dirForm.geo_zone.trim(),
      species_accepted: dirForm.species_accepted.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
      care_conditions: dirForm.care_conditions,
      financial_conditions: dirForm.financial_conditions,
      situations_handled: dirForm.situations_handled.split(/[,;]/).map((s) => s.trim()).filter(Boolean),
      extra_info: dirForm.extra_info,
      status: dirForm.status,
      verified_at: new Date().toISOString(),
      active: true,
      updated_at: new Date().toISOString(),
    }
    const { error } = await getSupabase().from('orientation_directory').insert(payload)
    if (error) setErr(error.message)
    else {
      setOk('Organisme ajouté à l’annuaire.')
      setDirForm(emptyDir)
      await load()
    }
  }

  const proposeOrientation = async () => {
    if (!orientForm.owner_id || !orientForm.org_name.trim()) {
      setErr('Propriétaire et nom d’organisme requis')
      return
    }
    setOk('')
    const { error } = await getSupabase().from('owner_orientations').insert({
      owner_id: orientForm.owner_id,
      request_id: orientForm.request_id || null,
      directory_id: orientForm.directory_id || null,
      org_name: orientForm.org_name.trim(),
      solution_summary: orientForm.solution_summary,
      contact_info: orientForm.contact_info,
      known_conditions: orientForm.known_conditions,
      steps_to_take: orientForm.steps_to_take,
      admin_comment: orientForm.admin_comment,
      status: 'proposed',
      created_by: currentUser?.id || null,
      updated_at: new Date().toISOString(),
    })
    if (error) {
      setErr(error.message)
      return
    }
    await getSupabase()
      .from('owner_protection_plans')
      .update({
        status: 'orientation_proposed',
        securpats_recommendations: orientForm.admin_comment || orientForm.solution_summary,
        oriented_organizations: orientForm.org_name.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('owner_id', orientForm.owner_id)
    if (orientForm.request_id) {
      await getSupabase()
        .from('owner_support_requests')
        .update({ status: 'oriented', updated_at: new Date().toISOString() })
        .eq('id', orientForm.request_id)
    }
    setOk('Orientation proposée au propriétaire.')
    setOrientForm({
      owner_id: '',
      request_id: '',
      directory_id: '',
      org_name: '',
      solution_summary: '',
      contact_info: '',
      known_conditions: '',
      steps_to_take: '',
      admin_comment: '',
    })
    await load()
  }

  const setRequestStatus = async (id: string, status: string) => {
    const { error } = await getSupabase()
      .from('owner_support_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) setErr(error.message)
    else await load()
  }

  const loadNotes = async (ownerId: string) => {
    setNoteOwnerId(ownerId)
    const { data, error } = await getSupabase()
      .from('admin_case_notes')
      .select('id, note, created_at')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: false })
    if (error) setErr(error.message)
    else setNotes((data || []) as typeof notes)
  }

  const addNote = async () => {
    if (!noteOwnerId || !noteText.trim()) return
    const { error } = await getSupabase().from('admin_case_notes').insert({
      owner_id: noteOwnerId,
      related_type: 'protection_plan',
      note: noteText.trim(),
      created_by: currentUser?.id || null,
    })
    if (error) setErr(error.message)
    else {
      setNoteText('')
      setOk('Note confidentielle enregistrée (invisible propriétaire).')
      await loadNotes(noteOwnerId)
    }
  }

  const fillOrientationFromDir = (id: string) => {
    const d = directory.find((x) => x.id === id)
    if (!d) {
      setOrientForm((f) => ({ ...f, directory_id: id }))
      return
    }
    setOrientForm((f) => ({
      ...f,
      directory_id: id,
      org_name: d.name,
      contact_info: [d.contact_phone, d.contact_email, d.website, d.address].filter(Boolean).join(' · '),
      known_conditions: [d.care_conditions, d.financial_conditions].filter(Boolean).join('\n'),
    }))
  }

  return (
    <DashboardLayout variant="admin" title="Plan de protection & orientations">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {([
            ['dashboard', 'Tableau de bord'],
            ['requests', 'Demandes'],
            ['directory', 'Annuaire'],
            ['orientations', 'Orientations'],
          ] as const).map(([id, label]) => (
            <Button key={id} size="sm" variant={tab === id ? 'primary' : 'outline'} type="button" onClick={() => setTab(id)}>
              {label}
            </Button>
          ))}
        </div>

        {err && <p className="text-sm text-red-600">{err}</p>}
        {ok && <p className="text-sm text-emerald-700">{ok}</p>}

        {tab === 'dashboard' && (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard icon={FolderOpen} label="Demandes ouvertes" value={counts.open} color="brand" />
              <StatCard icon={ClipboardList} label="Sans solution / à organiser" value={counts.noSolution} color="accent" />
              <StatCard icon={Clock} label="Dossiers incomplets" value={counts.incomplete} color="purple" />
              <StatCard icon={Handshake} label="Orientations en attente" value={counts.awaiting} color="blue" />
              <StatCard icon={CheckCircle2} label="Solutions confirmées" value={counts.confirmed} color="brand" />
              <StatCard icon={AlertTriangle} label="Urgentes" value={counts.urgent} color="accent" />
              <StatCard icon={Users} label="Plans suivis" value={counts.totalPlans} color="blue" />
            </div>
            <Card padding="lg" className="space-y-3">
              <h3 className="font-semibold">Notes admin confidentielles</h3>
              <p className="text-xs text-slate-500">Non visibles par le propriétaire ni les partenaires.</p>
              <Input label="Owner ID" value={noteOwnerId} onChange={(e) => setNoteOwnerId(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" type="button" onClick={() => void loadNotes(noteOwnerId)}>Charger</Button>
              </div>
              <Textarea label="Nouvelle note" rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
              <Button type="button" onClick={() => void addNote()}>Ajouter la note</Button>
              <ul className="space-y-2 text-sm">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2">
                    <p className="text-xs text-slate-400">{new Date(n.created_at).toLocaleString('fr-FR')}</p>
                    <p className="whitespace-pre-wrap">{n.note}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}

        {tab === 'requests' && (
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id}>
                <Card padding="lg" className="space-y-2">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-semibold">{ownerLabel(r.owner_id)}</p>
                      <p className="text-xs text-slate-500">{new Date(r.created_at).toLocaleString('fr-FR')} · {r.status}{r.urgent ? ' · urgent' : ''}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" type="button" onClick={() => void setRequestStatus(r.id, 'in_progress')}>En cours</Button>
                      <Button size="sm" variant="outline" type="button" onClick={() => void setRequestStatus(r.id, 'closed')}>Clôturer</Button>
                      <Button
                        size="sm"
                        type="button"
                        onClick={() => {
                          setTab('orientations')
                          setOrientForm((f) => ({ ...f, owner_id: r.owner_id, request_id: r.id }))
                        }}
                      >
                        Proposer orientation
                      </Button>
                      <Button size="sm" variant="outline" type="button" onClick={() => void loadNotes(r.owner_id)}>Notes</Button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{r.message}</p>
                  <p className="text-xs text-slate-500">
                    Situations : {(r.situations || []).map((id) => PROTECTION_SITUATIONS.find((s) => s.id === id)?.label || id).join(', ') || '—'}
                  </p>
                </Card>
              </li>
            ))}
            {requests.length === 0 && <p className="text-sm text-slate-500">Aucune demande.</p>}
          </ul>
        )}

        {tab === 'directory' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <Card padding="lg" className="space-y-3">
              <h3 className="font-semibold">Ajouter un organisme</h3>
              <Input label="Nom" value={dirForm.name} onChange={(e) => setDirForm((f) => ({ ...f, name: e.target.value }))} />
              <label className="block text-sm">
                Type
                <select
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  value={dirForm.structure_type}
                  onChange={(e) => setDirForm((f) => ({ ...f, structure_type: e.target.value }))}
                >
                  {DIRECTORY_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
              <Input label="E-mail" value={dirForm.contact_email} onChange={(e) => setDirForm((f) => ({ ...f, contact_email: e.target.value }))} />
              <Input label="Téléphone" value={dirForm.contact_phone} onChange={(e) => setDirForm((f) => ({ ...f, contact_phone: e.target.value }))} />
              <Input label="Site internet" value={dirForm.website} onChange={(e) => setDirForm((f) => ({ ...f, website: e.target.value }))} />
              <Input label="Adresse" value={dirForm.address} onChange={(e) => setDirForm((f) => ({ ...f, address: e.target.value }))} />
              <Input label="Zone géographique" value={dirForm.geo_zone} onChange={(e) => setDirForm((f) => ({ ...f, geo_zone: e.target.value }))} />
              <Input label="Espèces (virgules)" value={dirForm.species_accepted} onChange={(e) => setDirForm((f) => ({ ...f, species_accepted: e.target.value }))} />
              <Textarea label="Conditions de prise en charge" rows={2} value={dirForm.care_conditions} onChange={(e) => setDirForm((f) => ({ ...f, care_conditions: e.target.value }))} />
              <Textarea label="Conditions financières" rows={2} value={dirForm.financial_conditions} onChange={(e) => setDirForm((f) => ({ ...f, financial_conditions: e.target.value }))} />
              <Input label="Situations prises en charge (virgules)" value={dirForm.situations_handled} onChange={(e) => setDirForm((f) => ({ ...f, situations_handled: e.target.value }))} />
              <Textarea label="Informations complémentaires" rows={2} value={dirForm.extra_info} onChange={(e) => setDirForm((f) => ({ ...f, extra_info: e.target.value }))} />
              <label className="block text-sm">
                Statut
                <select
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  value={dirForm.status}
                  onChange={(e) => setDirForm((f) => ({ ...f, status: e.target.value as typeof dirForm.status }))}
                >
                  <option value="referenced">Organisme référencé</option>
                  <option value="official_partner">Partenaire officiel</option>
                </select>
              </label>
              <Button type="button" onClick={() => void saveDirectory()}>Enregistrer dans l’annuaire</Button>
              <p className="text-xs text-slate-500">Aucun accès externe à la base abonnés. Pas d’usage de logo sans autorisation.</p>
            </Card>
            <Card padding="lg" className="space-y-2">
              <h3 className="font-semibold">Annuaire ({directory.length})</h3>
              <ul className="space-y-2 max-h-[70vh] overflow-y-auto text-sm">
                {directory.map((d) => (
                  <li key={d.id} className="rounded-xl border border-slate-100 p-3">
                    <p className="font-medium">{d.name}</p>
                    <p className="text-xs text-slate-500">{directoryTypeLabel(d.structure_type)} · {d.status} · {d.geo_zone || '—'}</p>
                    <p className="text-xs text-slate-600 mt-1">{[d.contact_phone, d.contact_email, d.website].filter(Boolean).join(' · ')}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}

        {tab === 'orientations' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <Card padding="lg" className="space-y-3">
              <h3 className="font-semibold">Proposer une orientation</h3>
              <Input label="Owner ID" value={orientForm.owner_id} onChange={(e) => setOrientForm((f) => ({ ...f, owner_id: e.target.value }))} />
              <Input label="Request ID (optionnel)" value={orientForm.request_id} onChange={(e) => setOrientForm((f) => ({ ...f, request_id: e.target.value }))} />
              <label className="block text-sm">
                Depuis l’annuaire
                <select
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  value={orientForm.directory_id}
                  onChange={(e) => fillOrientationFromDir(e.target.value)}
                >
                  <option value="">—</option>
                  {directory.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <Input label="Nom organisme" value={orientForm.org_name} onChange={(e) => setOrientForm((f) => ({ ...f, org_name: e.target.value }))} />
              <Textarea label="Présentation de la solution" rows={3} value={orientForm.solution_summary} onChange={(e) => setOrientForm((f) => ({ ...f, solution_summary: e.target.value }))} />
              <Textarea label="Coordonnées" rows={2} value={orientForm.contact_info} onChange={(e) => setOrientForm((f) => ({ ...f, contact_info: e.target.value }))} />
              <Textarea label="Conditions connues" rows={2} value={orientForm.known_conditions} onChange={(e) => setOrientForm((f) => ({ ...f, known_conditions: e.target.value }))} />
              <Textarea label="Démarches à effectuer" rows={2} value={orientForm.steps_to_take} onChange={(e) => setOrientForm((f) => ({ ...f, steps_to_take: e.target.value }))} />
              <Textarea label="Commentaire personnalisé SecurPats" rows={2} value={orientForm.admin_comment} onChange={(e) => setOrientForm((f) => ({ ...f, admin_comment: e.target.value }))} />
              <Button type="button" onClick={() => void proposeOrientation()}>Envoyer au propriétaire</Button>
            </Card>
            <Card padding="lg" className="space-y-2">
              <h3 className="font-semibold">Historique des orientations</h3>
              <ul className="space-y-2 max-h-[70vh] overflow-y-auto text-sm">
                {orientations.map((o) => (
                  <li key={o.id} className="rounded-xl border border-slate-100 p-3">
                    <p className="font-medium">{o.org_name}</p>
                    <p className="text-xs text-slate-500">{ownerLabel(o.owner_id)} · {o.status} · {new Date(o.created_at).toLocaleDateString('fr-FR')}</p>
                    <p className="mt-1 text-slate-700 whitespace-pre-wrap">{o.solution_summary}</p>
                  </li>
                ))}
              </ul>
              <div className="pt-3 border-t border-slate-100">
                <h4 className="font-medium mb-2">Plans récents</h4>
                <ul className="text-xs space-y-1">
                  {plans.slice(0, 20).map((p) => (
                    <li key={p.owner_id}>{ownerLabel(p.owner_id)} — {planStatusLabel(p.status)}</li>
                  ))}
                </ul>
              </div>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
