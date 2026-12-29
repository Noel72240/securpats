import { useCallback, useEffect, useRef, useState } from 'react'
import { Copy, ExternalLink, FileCheck2, Handshake, RefreshCw, Save } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client'
import { getPetsitterDocSignedUrl } from '@/lib/supabase/uploads'
import { apiUrl } from '@/lib/platform'
import { partnerDocsStatus } from '@/lib/partner/doc-checklist'
import type { PartnerAvailability } from '@/lib/partner/types'
import { cn } from '@/lib/utils'

type Row = {
  id: string
  user_id: string | null
  company_name: string
  siret: string | null
  contact_email: string | null
  contact_phone: string | null
  city: string | null
  radius_km: number | null
  species_handled: string[] | null
  services: string[] | null
  availability_status: PartnerAvailability
  validated_at: string | null
  suspended_at: string | null
  pilot_partner: boolean
  notes: string
  insurance_doc_path: string | null
  acaced_doc_path: string | null
  docs_verified_at: string | null
}

const emptyForm = {
  company_name: '',
  siret: '',
  contact_email: '',
  contact_phone: '',
  city: '',
  password: '',
  notes: '',
  pilot_partner: true,
}

export default function AdminAnimalPartnersPage() {
  const [list, setList] = useState<Row[]>([])
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [createdCreds, setCreatedCreds] = useState<{ email: string; password: string } | null>(null)
  const [editing, setEditing] = useState<Row | null>(null)
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    company_name: '',
    siret: '',
    contact_email: '',
    contact_phone: '',
    address: '',
    city: '',
    department: '',
    activity: '',
    notes: '',
    radius_km: '',
  })
  const feedbackRef = useRef<HTMLDivElement>(null)

  const logAdminAction = async (action: string, targetId: string, meta: Record<string, string | number | boolean | null> = {}) => {
    try {
      const { data: session } = await getSupabase().auth.getSession()
      const adminId = session.session?.user?.id
      if (!adminId) return
      await getSupabase().from('admin_audit_logs').insert({
        admin_id: adminId,
        action,
        target_type: 'animal_partner',
        target_id: targetId,
        meta,
      })
    } catch {
      /* journal optionnel si migration absente */
    }
  }

  const openEdit = async (row: Row) => {
    setEditing(row)
    let firstName = ''
    let lastName = ''
    let address = ''
    if (row.user_id) {
      const { data: profile } = await getSupabase()
        .from('profiles')
        .select('first_name, last_name, address')
        .eq('id', row.user_id)
        .maybeSingle()
      firstName = profile?.first_name || ''
      lastName = profile?.last_name || ''
      address = profile?.address || ''
    }
    const deptMatch = (row.notes || '').match(/\[Département:\s*([^\]]+)\]/i)
    const activity = (row.services || []).join(', ')
    setEditForm({
      first_name: firstName,
      last_name: lastName,
      company_name: row.company_name || '',
      siret: row.siret || '',
      contact_email: row.contact_email || '',
      contact_phone: row.contact_phone || '',
      address,
      city: row.city || '',
      department: deptMatch?.[1]?.trim() || '',
      activity,
      notes: (row.notes || '').replace(/\[Département:\s*[^\]]+\]\s*/gi, '').trim(),
      radius_km: row.radius_km != null ? String(row.radius_km) : '',
    })
  }

  const saveEdit = async () => {
    if (!editing) return
    const services = editForm.activity
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean)
    const notesParts = [editForm.notes.trim()]
    if (editForm.department.trim()) notesParts.unshift(`[Département: ${editForm.department.trim()}]`)
    const { error: uErr } = await getSupabase()
      .from('animal_partners')
      .update({
        company_name: editForm.company_name.trim(),
        siret: editForm.siret.replace(/\s+/g, '') || null,
        contact_email: editForm.contact_email.trim().toLowerCase() || null,
        contact_phone: editForm.contact_phone.trim() || null,
        city: editForm.city.trim() || null,
        services,
        notes: notesParts.filter(Boolean).join('\n'),
        radius_km: editForm.radius_km ? Number(editForm.radius_km) : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', editing.id)
    if (uErr) {
      showError(uErr.message)
      return
    }
    if (editing.user_id) {
      const email = editForm.contact_email.trim().toLowerCase()
      await getSupabase()
        .from('profiles')
        .update({
          ...(email ? { email } : {}),
          phone: editForm.contact_phone.trim(),
          first_name: editForm.first_name.trim() || 'Partenaire',
          last_name: editForm.last_name.trim() || 'Animalier',
          address: editForm.address.trim(),
          role: 'partner',
        })
        .eq('id', editing.user_id)
    }
    await logAdminAction('partner_update', editing.id, { company: editForm.company_name })
    setOk('Fiche partenaire mise à jour.')
    setEditing(null)
    await load()
  }

  const sendPartnerResetEmail = async (row: Row) => {
    if (!row.user_id) {
      showError('Aucun compte lié — créez d’abord le compte.')
      return
    }
    const session = await getSupabase().auth.getSession()
    const token = session.data.session?.access_token
    if (!token) {
      showError('Session admin expirée')
      return
    }
    const res = await fetch(apiUrl('/api/admin/reset-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'send-reset-email', targetUserId: row.user_id }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      showError(data.error || 'Envoi du lien impossible')
      return
    }
    setOk(`Lien de réinitialisation envoyé à ${data.email || row.contact_email}. Aucun mot de passe n’a été affiché.`)
  }

  const resetPartnerPassword = async (row: Row) => {
    if (!row.user_id) {
      showError('Aucun compte lié — créez d’abord le compte.')
      return
    }
    if (!window.confirm(`Générer un mot de passe temporaire pour ${row.company_name} ?`)) return
    const session = await getSupabase().auth.getSession()
    const token = session.data.session?.access_token
    if (!token) {
      showError('Session admin expirée')
      return
    }
    const res = await fetch(apiUrl('/api/admin/reset-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetUserId: row.user_id }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      showError(data.error || 'Réinitialisation impossible')
      return
    }
    setCreatedCreds({ email: data.email || row.contact_email || '', password: data.temporaryPassword || data.tempPassword || '' })
    setOk(`Nouveau mot de passe temporaire généré pour ${row.company_name}.`)
    await logAdminAction('partner_password_reset', row.id)
  }

  const softDeletePartner = async (row: Row) => {
    const okConfirm = window.confirm(
      `Suppression logique de « ${row.company_name} » ?\n\nLe compte sera suspendu et les accès révoqués. Les données liées (missions, documents) sont conservées pour obligations légales / RGPD. Confirmation requise.`,
    )
    if (!okConfirm) return
    const { error: uErr } = await getSupabase()
      .from('animal_partners')
      .update({
        suspended_at: new Date().toISOString(),
        validated_at: null,
        notes: `${row.notes || ''}\n[Suppression logique admin ${new Date().toISOString()}]`.trim(),
      })
      .eq('id', row.id)
    if (uErr) {
      showError(uErr.message)
      return
    }
    if (row.user_id) {
      // Révocation soft : forcer changement MDP + ne pas supprimer Auth (conservation)
      await getSupabase().from('profiles').update({ must_change_password: true }).eq('id', row.user_id)
    }
    await logAdminAction('partner_soft_delete', row.id)
    setOk('Partenaire suspendu (suppression logique). Accès révoqués ; données conservées.')
    await load()
  }

  const showError = (msg: string) => {
    setOk('')
    setError(msg)
    requestAnimationFrame(() => {
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  const load = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      showError('Supabase non configuré')
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error: qErr } = await getSupabase()
      .from('animal_partners')
      .select('*')
      .order('created_at', { ascending: false })
    setLoading(false)
    if (qErr) {
      showError(qErr.message)
      return
    }
    setList((data || []) as Row[])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const create = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!form.company_name.trim()) {
      showError('Nom d’entreprise obligatoire (champ en haut du formulaire).')
      return
    }
    if (!form.contact_email.trim() || !form.contact_email.includes('@')) {
      showError('Email de connexion obligatoire (champ en haut du formulaire).')
      return
    }
    setSaving(true)
    setError('')
    setOk('')
    setCreatedCreds(null)
    try {
      const session = await getSupabase().auth.getSession()
      const token = session.data.session?.access_token
      if (!token) {
        showError('Session admin expirée — reconnectez-vous')
        setSaving(false)
        return
      }
      const res = await fetch(apiUrl('/api/admin/reset-password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'create-partner',
          companyName: form.company_name.trim(),
          email: form.contact_email.trim().toLowerCase(),
          phone: form.contact_phone.trim(),
          siret: form.siret.replace(/\s+/g, ''),
          city: form.city.trim(),
          notes: form.notes.trim(),
          pilotPartner: form.pilot_partner,
          password: form.password.trim() || undefined,
        }),
      })
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string
        tempPassword?: string
        email?: string
        linkedExisting?: boolean
      }
      if (!res.ok) {
        showError(payload.error || `Création impossible (HTTP ${res.status})`)
        setSaving(false)
        return
      }
      const email = payload.email || form.contact_email.trim()
      if (payload.linkedExisting) {
        setCreatedCreds(null)
        setOk(`Compte existant relié à l’espace partenaire.\nEmail : ${email}\nLes identifiants habituels sont conservés. Aucun second compte n’a été créé.`)
      } else {
        const password = payload.tempPassword || form.password.trim()
        setCreatedCreds({ email, password })
        setOk(
          `Compte partenaire créé.\nEmail : ${email}\nMot de passe : ${password}\nConnexion : https://www.securpats.fr/partenaire/connexion`,
        )
      }
      await logAdminAction('partner_create', email, { company: form.company_name.trim() })
      setForm(emptyForm)
      requestAnimationFrame(() => {
        feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      })
      await load()
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Erreur réseau')
    }
    setSaving(false)
  }

  const createAccountForRow = async (row: Row) => {
    if (!row.contact_email) {
      showError('Cette fiche n’a pas d’email — ajoutez un email avant de créer le compte.')
      return
    }
    setForm({
      company_name: row.company_name || '',
      siret: row.siret || '',
      contact_email: row.contact_email,
      contact_phone: row.contact_phone || '',
      city: row.city || '',
      password: '',
      notes: row.notes || '',
      pilot_partner: row.pilot_partner,
    })
    showError('')
    setOk('Formulaire prérempli avec cette fiche. Vérifiez / saisissez un mot de passe puis cliquez « Créer le compte + fiche ».')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openDoc = async (path: string | null | undefined) => {
    if (!path) {
      showError('Aucun fichier déposé pour ce justificatif.')
      return
    }
    const { url, error: uErr } = await getPetsitterDocSignedUrl(path)
    if (uErr || !url) {
      showError(uErr || 'Impossible d’ouvrir le document')
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const toggleDocsVerified = async (row: Row) => {
    const docs = partnerDocsStatus(row)
    if (!row.docs_verified_at && !docs.allOk) {
      showError(
        'Justificatifs incomplets : SIRET + RC pro + ACACED doivent être renseignés avant de marquer « vérifiés ».',
      )
      return
    }
    const { error: uErr } = await getSupabase()
      .from('animal_partners')
      .update({
        docs_verified_at: row.docs_verified_at ? null : new Date().toISOString(),
      })
      .eq('id', row.id)
    if (uErr) showError(uErr.message)
    else {
      setOk(row.docs_verified_at ? 'Vérification justificatifs retirée.' : 'Justificatifs marqués comme vérifiés.')
      await load()
    }
  }

  const toggleValidate = async (row: Row) => {
    const docs = partnerDocsStatus(row)
    if (!row.validated_at && !docs.verifiedAt && !docs.allOk) {
      const go = window.confirm(
        'Attention : SIRET / RC pro / ACACED incomplets ou non vérifiés.\nValider quand même le partenaire ?',
      )
      if (!go) return
    }
    const { error: uErr } = await getSupabase()
      .from('animal_partners')
      .update({
        validated_at: row.validated_at ? null : new Date().toISOString(),
      })
      .eq('id', row.id)
    if (uErr) showError(uErr.message)
    else await load()
  }

  const toggleSuspend = async (row: Row) => {
    const next = row.suspended_at ? null : new Date().toISOString()
    const { error: uErr } = await getSupabase()
      .from('animal_partners')
      .update({
        suspended_at: next,
      })
      .eq('id', row.id)
    if (uErr) showError(uErr.message)
    else {
      await logAdminAction(next ? 'partner_suspend' : 'partner_reactivate', row.id)
      await load()
    }
  }

  const copyCreds = async () => {
    if (!createdCreds) return
    const text = `Connexion partenaire SécurPats\nURL : https://www.securpats.fr/partenaire/connexion\nEmail : ${createdCreds.email}\nMot de passe : ${createdCreds.password}`
    try {
      await navigator.clipboard.writeText(text)
      setOk('Identifiants copiés dans le presse-papiers.')
    } catch {
      showError('Copie impossible')
    }
  }

  return (
    <DashboardLayout variant="admin" title="Partenaires animaliers">
      <div className="space-y-6 max-w-4xl">
        <Card padding="lg" className="space-y-3">
          <div className="flex items-center gap-2">
            <Handshake className="w-5 h-5 text-emerald-800" />
            <h2 className="font-semibold text-slate-900">Comptes partenaires animaliers</h2>
          </div>
          <p className="text-sm text-slate-600">
            L’admin crée le compte (email + mot de passe). Le partenaire se connecte sur{' '}
            <code className="text-xs bg-slate-100 px-1 rounded">/partenaire/connexion</code>.
          </p>
        </Card>

        <div ref={feedbackRef}>
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 whitespace-pre-wrap">
              {error}
            </div>
          )}
          {ok && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 whitespace-pre-wrap space-y-2 mt-3">
              <p>{ok}</p>
              {createdCreds && (
                <Button size="sm" variant="outline" icon={Copy} type="button" onClick={() => void copyCreds()}>
                  Copier les identifiants
                </Button>
              )}
            </div>
          )}
        </div>

        <Card padding="lg">
          <form className="space-y-3" onSubmit={e => void create(e)}>
            <h3 className="font-semibold text-slate-900">Créer un compte partenaire</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                label="Entreprise *"
                required
                value={form.company_name}
                onChange={e => setForm(f => ({ ...f, company_name: e.target.value }))}
              />
              <Input
                label="Email de connexion *"
                type="email"
                required
                value={form.contact_email}
                onChange={e => setForm(f => ({ ...f, contact_email: e.target.value }))}
                placeholder="contact@entreprise.fr"
              />
              <Input
                label="Mot de passe (optionnel)"
                type="text"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                placeholder="Laissé vide = généré automatiquement"
              />
              <Input
                label="Téléphone"
                value={form.contact_phone}
                onChange={e => setForm(f => ({ ...f, contact_phone: e.target.value }))}
              />
              <Input
                label="SIRET"
                value={form.siret}
                onChange={e => setForm(f => ({ ...f, siret: e.target.value }))}
              />
              <Input
                label="Ville"
                value={form.city}
                onChange={e => setForm(f => ({ ...f, city: e.target.value }))}
              />
            </div>
            <Textarea
              label="Notes internes"
              rows={2}
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.pilot_partner}
                onChange={e => setForm(f => ({ ...f, pilot_partner: e.target.checked }))}
              />
              Partenaire pilote
            </label>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 whitespace-pre-wrap">
                {error}
              </div>
            )}

            <Button type="submit" icon={Save} disabled={saving} loading={saving}>
              {saving ? 'Création…' : 'Créer le compte + fiche'}
            </Button>
          </form>
        </Card>

        <div className="flex justify-between items-center">
          <h3 className="font-semibold text-slate-900">Liste ({list.length})</h3>
          <Button variant="outline" icon={RefreshCw} type="button" onClick={() => void load()} disabled={loading}>
            Actualiser
          </Button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Chargement…</p>
        ) : list.length === 0 ? (
          <Card padding="lg">
            <p className="text-sm text-slate-500">Aucun partenaire animalier.</p>
          </Card>
        ) : (
          <ul className="space-y-3">
            {list.map(row => {
              const docs = partnerDocsStatus(row)
              return (
              <li key={row.id}>
                <Card padding="lg" className="space-y-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{row.company_name}</p>
                      <p className="text-xs text-slate-500">
                        {[row.city, row.contact_email, row.contact_phone, row.availability_status]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        compte : {row.user_id ? 'lié' : 'sans compte'} ·{' '}
                        <span className={cn(row.validated_at ? 'text-emerald-700' : 'text-amber-700')}>
                          {row.validated_at ? 'validé' : 'non validé'}
                        </span>
                        {row.suspended_at ? ' · suspendu' : ''}
                        {row.pilot_partner ? ' · pilote' : ''}
                      </p>
                      {row.notes && (
                        <p className="text-xs text-slate-600 mt-2 whitespace-pre-wrap bg-slate-50 border border-slate-100 rounded-lg p-2">
                          {row.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" type="button" onClick={() => void openEdit(row)}>
                        Consulter / modifier
                      </Button>
                      {!row.user_id && (
                        <Button size="sm" onClick={() => void createAccountForRow(row)}>
                          Créer le compte
                        </Button>
                      )}
                      {row.user_id && (
                        <>
                          <Button size="sm" variant="outline" type="button" onClick={() => void resetPartnerPassword(row)}>
                            Mot de passe temporaire
                          </Button>
                          <Button size="sm" variant="outline" type="button" onClick={() => void sendPartnerResetEmail(row)}>
                            Envoyer un lien de réinitialisation
                          </Button>
                        </>
                      )}
                      <Button size="sm" variant="outline" type="button" onClick={() => void toggleValidate(row)}>
                        {row.validated_at ? 'Retirer validation' : 'Activer / valider'}
                      </Button>
                      <Button size="sm" variant="outline" type="button" onClick={() => void toggleSuspend(row)}>
                        {row.suspended_at ? 'Réactiver' : 'Suspendre'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        type="button"
                        className="!text-red-700 !border-red-200"
                        onClick={() => void softDeletePartner(row)}
                      >
                        Suppression logique
                      </Button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <FileCheck2 className="w-4 h-4 text-teal-700" />
                      Justificatifs professionnels
                      {docs.verifiedAt ? (
                        <span className="text-xs font-medium text-emerald-700">
                          · vérifiés le {new Date(docs.verifiedAt).toLocaleDateString('fr-FR')}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">· à vérifier</span>
                      )}
                    </div>
                    <ul className="text-sm space-y-1.5">
                      <li className="flex flex-wrap items-center justify-between gap-2">
                        <span className={docs.siretOk ? 'text-emerald-800' : 'text-amber-800'}>
                          {docs.siretOk ? '✓' : '○'} SIRET {row.siret || '(manquant)'}
                        </span>
                      </li>
                      <li className="flex flex-wrap items-center justify-between gap-2">
                        <span className={docs.insuranceOk ? 'text-emerald-800' : 'text-amber-800'}>
                          {docs.insuranceOk ? '✓' : '○'} Assurance RC professionnelle
                        </span>
                        {docs.insuranceOk && (
                          <Button
                            size="sm"
                            variant="outline"
                            type="button"
                            icon={ExternalLink}
                            onClick={() => void openDoc(row.insurance_doc_path)}
                          >
                            Voir
                          </Button>
                        )}
                      </li>
                      <li className="flex flex-wrap items-center justify-between gap-2">
                        <span className={docs.acacedOk ? 'text-emerald-800' : 'text-amber-800'}>
                          {docs.acacedOk ? '✓' : '○'} ACACED
                        </span>
                        {docs.acacedOk && (
                          <Button
                            size="sm"
                            variant="outline"
                            type="button"
                            icon={ExternalLink}
                            onClick={() => void openDoc(row.acaced_doc_path)}
                          >
                            Voir
                          </Button>
                        )}
                      </li>
                    </ul>
                    <Button
                      size="sm"
                      type="button"
                      variant={docs.verifiedAt ? 'outline' : 'primary'}
                      onClick={() => void toggleDocsVerified(row)}
                    >
                      {docs.verifiedAt ? 'Retirer vérif. justificatifs' : 'Marquer justificatifs vérifiés'}
                    </Button>
                  </div>
                </Card>
              </li>
              )
            })}
          </ul>
        )}

        {editing && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-4">
            <Card padding="lg" className="w-full max-w-lg space-y-3 max-h-[90vh] overflow-y-auto">
              <h3 className="font-semibold text-slate-900">Modifier — {editing.company_name}</h3>
              <p className="text-xs text-slate-500">
                Statut : {editing.suspended_at ? 'suspendu' : editing.validated_at ? 'actif / validé' : 'en attente'} ·
                compte {editing.user_id ? 'lié' : 'sans compte'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="Prénom" value={editForm.first_name} onChange={(e) => setEditForm((f) => ({ ...f, first_name: e.target.value }))} />
                <Input label="Nom" value={editForm.last_name} onChange={(e) => setEditForm((f) => ({ ...f, last_name: e.target.value }))} />
              </div>
              <Input label="Entreprise" value={editForm.company_name} onChange={(e) => setEditForm((f) => ({ ...f, company_name: e.target.value }))} />
              <Input label="SIRET" value={editForm.siret} onChange={(e) => setEditForm((f) => ({ ...f, siret: e.target.value }))} />
              <Input label="Email" value={editForm.contact_email} onChange={(e) => setEditForm((f) => ({ ...f, contact_email: e.target.value }))} />
              <Input label="Téléphone" value={editForm.contact_phone} onChange={(e) => setEditForm((f) => ({ ...f, contact_phone: e.target.value }))} />
              <Input label="Adresse professionnelle" value={editForm.address} onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="Ville / secteur géographique" value={editForm.city} onChange={(e) => setEditForm((f) => ({ ...f, city: e.target.value }))} />
                <Input label="Département" value={editForm.department} onChange={(e) => setEditForm((f) => ({ ...f, department: e.target.value }))} />
              </div>
              <Input label="Type d’activité (services, séparés par virgule)" value={editForm.activity} onChange={(e) => setEditForm((f) => ({ ...f, activity: e.target.value }))} />
              <Input label="Rayon d’intervention (km)" value={editForm.radius_km} onChange={(e) => setEditForm((f) => ({ ...f, radius_km: e.target.value }))} />
              <Textarea label="Notes / autorisations" value={editForm.notes} onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} rows={3} />
              <p className="text-xs text-slate-500">Les mots de passe ne sont jamais affichés. Utilisez « Mot de passe temporaire » pour en générer un nouveau.</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="button" onClick={() => void saveEdit()}>Enregistrer</Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Fermer</Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
