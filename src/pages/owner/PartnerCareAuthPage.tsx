import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Handshake, Save, Shield } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { useApp, useOwnerPets } from '@/contexts/AppContext'
import {
  fetchActivePartnerCareAuths,
  fetchActivePartnerTariff,
  revokePartnerCareAuth,
  savePartnerCareAuth,
} from '@/lib/partner/api'
import {
  SPENDING_CAP_PRESETS,
  effectiveCapEuros,
  emptyPartnerCareAuth,
  type PartnerCareAuthorization,
  type PartnerTariffSchedule,
} from '@/lib/partner/types'
import { cn } from '@/lib/utils'

type FormState = Omit<PartnerCareAuthorization, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }

export default function PartnerCareAuthPage() {
  const { currentUser } = useApp()
  const pets = useOwnerPets()
  const [list, setList] = useState<PartnerCareAuthorization[]>([])
  const [tariff, setTariff] = useState<PartnerTariffSchedule | null>(null)
  const [scope, setScope] = useState<'foyer' | string>('foyer')
  const [form, setForm] = useState<FormState>(() => emptyPartnerCareAuth(currentUser?.id ?? ''))
  const [tariffAccepted, setTariffAccepted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const petId = scope === 'foyer' ? null : scope

  const load = async () => {
    if (!currentUser?.id) return
    setLoading(true)
    setError('')
    const [auths, tar] = await Promise.all([
      fetchActivePartnerCareAuths(currentUser.id),
      fetchActivePartnerTariff(),
    ])
    if (auths.error) setError(auths.error)
    setList(auths.list)
    setTariff(tar.tariff)
    setLoading(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id])

  useEffect(() => {
    if (!currentUser?.id) return
    const match = list.find(a => (petId == null ? a.petId == null : a.petId === petId))
    if (match) {
      setForm({
        id: match.id,
        ownerId: match.ownerId,
        petId: match.petId,
        allowPartner: match.allowPartner,
        allowSecurpatsSearch: match.allowSecurpatsSearch,
        allowRescueSolicit: match.allowRescueSolicit,
        allowReferentMandate: match.allowReferentMandate,
        spendingCapEuros: match.spendingCapEuros,
        customCapEuros: match.customCapEuros,
        payerName: match.payerName,
        payerPhone: match.payerPhone,
        payerEmail: match.payerEmail,
        payerRelation: match.payerRelation,
        tariffVersion: match.tariffVersion,
        tariffAcceptedAt: match.tariffAcceptedAt,
        revokedAt: null,
        notes: match.notes,
      })
      setTariffAccepted(Boolean(match.tariffAcceptedAt))
    } else {
      setForm(emptyPartnerCareAuth(currentUser.id, petId))
      setTariffAccepted(false)
    }
  }, [list, petId, currentUser?.id])

  const patch = (p: Partial<FormState>) => setForm(prev => ({ ...prev, ...p }))

  const scopeLabel = useMemo(() => {
    if (scope === 'foyer') return 'Tout le foyer'
    return pets.find(p => p.id === scope)?.name ?? 'Animal'
  }, [scope, pets])

  const handleSave = async () => {
    if (!currentUser?.id) return
    setSaving(true)
    setError('')
    setSuccess('')

    const anyAuth =
      form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate

    if (anyAuth) {
      if (!form.payerName.trim() || !form.payerPhone.trim()) {
        setError('Indiquez le payeur (nom + téléphone) : le partenaire facture cette personne, pas SécurPats.')
        setSaving(false)
        return
      }
      if (!tariffAccepted && tariff) {
        setError('Acceptez le barème d’intervention (indicatif) pour activer l’autorisation.')
        setSaving(false)
        return
      }
      const cap = effectiveCapEuros(form)
      if (cap == null || cap <= 0) {
        setError('Choisissez un plafond de dépenses supérieur à 0 €.')
        setSaving(false)
        return
      }
    }

    const payload: FormState = {
      ...form,
      ownerId: currentUser.id,
      petId,
      allowPartner: anyAuth,
      tariffVersion: tariff?.version ?? form.tariffVersion,
      tariffAcceptedAt:
        anyAuth && tariffAccepted
          ? form.tariffAcceptedAt || new Date().toISOString()
          : null,
    }

    const { error: saveErr } = await savePartnerCareAuth(payload)
    setSaving(false)
    if (saveErr) {
      setError(saveErr)
      return
    }
    setSuccess(`Autorisation enregistrée — ${scopeLabel}`)
    await load()
  }

  const handleRevoke = async () => {
    if (!form.id) return
    setSaving(true)
    const { error: revErr } = await revokePartnerCareAuth(form.id)
    setSaving(false)
    if (revErr) {
      setError(revErr)
      return
    }
    setSuccess('Autorisation révoquée')
    await load()
  }

  const usingCustom =
    form.customCapEuros != null &&
    form.customCapEuros > 0 &&
    !SPENDING_CAP_PRESETS.includes(form.customCapEuros as (typeof SPENDING_CAP_PRESETS)[number])

  return (
    <DashboardLayout variant="owner" title="Autorisations d’urgence">
      <div className="space-y-6 max-w-3xl">
        <Card padding="lg" className="space-y-3 border border-emerald-100 bg-emerald-50/40">
          <div className="flex items-start gap-3">
            <Handshake className="w-5 h-5 text-emerald-800 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold text-slate-900">Autorisation de prise en charge animalière</p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Si vos référents ne peuvent pas intervenir, un partenaire animalier (pension / transport /
                garde d’urgence) peut prendre le relais — uniquement si vous l’autorisez ici, avec un
                plafond et un payeur identifié. SécurPats n’avance pas les frais et ne garantit pas le règlement.
              </p>
              <p className="text-xs text-slate-500">
                Complète les directives anticipées (refuge / famille d’accueil).{' '}
                <Link to="/app/directives" className="text-brand-700 underline">
                  Ouvrir les directives
                </Link>
              </p>
            </div>
          </div>
        </Card>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
        )}
        {success && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {success}
          </div>
        )}

        <Card padding="lg" className="space-y-4">
          <h3 className="font-semibold text-slate-900">Périmètre</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setScope('foyer')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors',
                scope === 'foyer'
                  ? 'bg-emerald-900 text-white border-emerald-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300',
              )}
            >
              Tout le foyer
            </button>
            {pets.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setScope(p.id)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors',
                  scope === p.id
                    ? 'bg-emerald-900 text-white border-emerald-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300',
                )}
              >
                {p.name}
              </button>
            ))}
          </div>
          {pets.length === 0 && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Ajoutez au moins un animal pour une autorisation ciblée — le foyer reste possible.
            </p>
          )}
        </Card>

        {loading ? (
          <p className="text-sm text-slate-500">Chargement…</p>
        ) : (
          <>
            <Card padding="lg" className="space-y-4">
              <div>
                <h3 className="font-semibold text-slate-900">Mes autorisations d’urgence</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Autorisation de prise en charge animalière en cas d’urgence — configuration à faire
                  valider juridiquement. Périmètre : <strong>{scopeLabel}</strong>.
                </p>
              </div>

              {(
                [
                  {
                    key: 'allowSecurpatsSearch' as const,
                    label:
                      'J’autorise SecurPats à rechercher un professionnel animalier en cas d’urgence.',
                  },
                  {
                    key: 'allowRescueSolicit' as const,
                    label:
                      'J’autorise les services de secours habilités à solliciter un professionnel partenaire.',
                  },
                  {
                    key: 'allowReferentMandate' as const,
                    label:
                      'J’autorise mes référents expressément mandatés à commander une prestation en mon nom.',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-slate-100 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={form[item.key]}
                    onChange={(e) => patch({ [item.key]: e.target.checked })}
                    className="mt-0.5 w-5 h-5 rounded border-slate-300 text-brand-600"
                  />
                  <span className="text-sm text-slate-800">{item.label}</span>
                </label>
              ))}

              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Ni SecurPats ni les secours n’engagent financièrement le propriétaire sans ces
                autorisations, et ne garantissent pas le paiement du professionnel.
              </p>

              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700">Plafond de dépenses autorisé</p>
                <div className="flex flex-wrap gap-2">
                  {SPENDING_CAP_PRESETS.map(n => {
                    const selected =
                      form.customCapEuros == null && form.spendingCapEuros === n
                    const enabled =
                      form.allowSecurpatsSearch ||
                      form.allowRescueSolicit ||
                      form.allowReferentMandate
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={!enabled}
                        onClick={() => patch({ spendingCapEuros: n, customCapEuros: null })}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-sm font-semibold border',
                          selected
                            ? 'bg-brand-600 text-white border-brand-600'
                            : 'bg-white text-slate-700 border-slate-200',
                          !enabled && 'opacity-50 cursor-not-allowed',
                        )}
                      >
                        {n} €
                      </button>
                    )
                  })}
                </div>
                <Input
                  label="Autre montant (€)"
                  type="number"
                  min={1}
                  disabled={
                    !(
                      form.allowSecurpatsSearch ||
                      form.allowRescueSolicit ||
                      form.allowReferentMandate
                    )
                  }
                  value={usingCustom || form.customCapEuros ? String(form.customCapEuros ?? '') : ''}
                  onChange={e => {
                    const v = e.target.value === '' ? null : Number(e.target.value)
                    patch({
                      customCapEuros: v != null && !Number.isNaN(v) ? v : null,
                      spendingCapEuros: v != null && !Number.isNaN(v) ? v : form.spendingCapEuros,
                    })
                  }}
                  placeholder="Ex. 750"
                />
              </div>
            </Card>

            <Card padding="lg" className="space-y-4">
              <div className="flex items-start gap-2">
                <Shield className="w-4 h-4 text-slate-500 mt-1 shrink-0" />
                <div>
                  <h3 className="font-semibold text-slate-900">Payeur en cas d’intervention</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Personne qui règle le partenaire (souvent un proche en cas de décès / incapacité).
                    Facturation directe partenaire → payeur.
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Input
                  label="Nom et prénom"
                  disabled={!(form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate)}
                  value={form.payerName}
                  onChange={e => patch({ payerName: e.target.value })}
                />
                <Input
                  label="Téléphone"
                  disabled={!(form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate)}
                  value={form.payerPhone}
                  onChange={e => patch({ payerPhone: e.target.value })}
                />
                <Input
                  label="Email"
                  type="email"
                  disabled={!(form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate)}
                  value={form.payerEmail}
                  onChange={e => patch({ payerEmail: e.target.value })}
                />
                <Input
                  label="Lien / relation"
                  disabled={!(form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate)}
                  value={form.payerRelation}
                  onChange={e => patch({ payerRelation: e.target.value })}
                  placeholder="Ex. frère, notaire, ami…"
                />
              </div>
              <Textarea
                label="Notes (optionnel)"
                rows={2}
                disabled={!(form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate)}
                value={form.notes}
                onChange={e => patch({ notes: e.target.value })}
              />
            </Card>

            {tariff && (
              <Card padding="lg" className="space-y-3">
                <h3 className="font-semibold text-slate-900">{tariff.title}</h3>
                <p className="text-sm text-slate-600">{tariff.bodyMd}</p>
                <ul className="text-sm text-slate-700 space-y-1.5">
                  {tariff.items.map(item => (
                    <li key={item.code} className="flex justify-between gap-4 border-b border-slate-100 py-1.5">
                      <span>{item.label}</span>
                      <span className="font-medium tabular-nums text-slate-900">
                        {item.from_euros ?? '—'} – {item.to_euros ?? '—'} €
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-slate-500">Version {tariff.version}</p>
                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-slate-100">
                  <input
                    type="checkbox"
                    checked={tariffAccepted}
                    disabled={!(form.allowSecurpatsSearch || form.allowRescueSolicit || form.allowReferentMandate)}
                    onChange={e => setTariffAccepted(e.target.checked)}
                    className="mt-0.5 w-5 h-5 rounded border-slate-300 text-brand-600"
                  />
                  <span className="text-sm text-slate-800">
                    J’ai pris connaissance de ce barème indicatif et j’accepte que les prestations soient
                    facturées dans cette fourchette, dans la limite de mon plafond.
                  </span>
                </label>
              </Card>
            )}

            <div className="flex flex-wrap gap-3">
              <Button icon={Save} onClick={() => void handleSave()} disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              {form.id && (
                <Button variant="outline" onClick={() => void handleRevoke()} disabled={saving}>
                  Révoquer
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
