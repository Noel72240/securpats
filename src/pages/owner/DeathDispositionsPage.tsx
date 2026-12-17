import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { useApp, useOwnerPets } from '@/contexts/AppContext'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { fetchDeathDispositions, upsertDeathDisposition, type DeathDispositionRow } from '@/lib/protection/api'
import { DEATH_SOLUTIONS, LEGAL_DISCLAIMER } from '@/lib/protection/types'

type FormState = {
  solutions: string[]
  chosen_name: string
  chosen_contact: string
  care_agreement: DeathDispositionRow['care_agreement']
  has_testamentary_provisions: boolean
  notary_contact: string
  extra_info: string
  wants_securpats_support: boolean
}

const emptyForm = (): FormState => ({
  solutions: [],
  chosen_name: '',
  chosen_contact: '',
  care_agreement: 'unknown',
  has_testamentary_provisions: false,
  notary_contact: '',
  extra_info: '',
  wants_securpats_support: false,
})

export default function DeathDispositionsPage() {
  const { currentUser } = useApp()
  const pets = useOwnerPets()
  const [byPet, setByPet] = useState<Record<string, FormState>>({})
  const [busyPet, setBusyPet] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const load = useCallback(async () => {
    if (!currentUser || !isSupabaseConfigured()) return
    const { data, error } = await fetchDeathDispositions(currentUser.id)
    if (error && /pet_death_dispositions|does not exist|schema cache/i.test(error.message)) {
      setErr('Appliquez docs/A_APPLIQUER_SQL_058_owner_protection_plan.sql')
      return
    }
    if (error) {
      setErr(error.message)
      return
    }
    const map: Record<string, FormState> = {}
    for (const pet of pets) map[pet.id] = emptyForm()
    for (const row of (data || []) as unknown as DeathDispositionRow[]) {
      map[row.pet_id] = {
        solutions: row.solutions || [],
        chosen_name: row.chosen_name || '',
        chosen_contact: row.chosen_contact || '',
        care_agreement: row.care_agreement || 'unknown',
        has_testamentary_provisions: Boolean(row.has_testamentary_provisions),
        notary_contact: row.notary_contact || '',
        extra_info: row.extra_info || '',
        wants_securpats_support: Boolean(row.wants_securpats_support),
      }
    }
    setByPet(map)
  }, [currentUser?.id, pets])

  useEffect(() => {
    void load()
  }, [load])

  const patch = (petId: string, partial: Partial<FormState>) => {
    setByPet((prev) => ({ ...prev, [petId]: { ...(prev[petId] || emptyForm()), ...partial } }))
  }

  const toggleSol = (petId: string, id: string) => {
    const cur = byPet[petId] || emptyForm()
    const solutions = cur.solutions.includes(id)
      ? cur.solutions.filter((x) => x !== id)
      : [...cur.solutions, id]
    patch(petId, {
      solutions,
      wants_securpats_support: solutions.includes('securpats_support') || cur.wants_securpats_support,
    })
  }

  const save = async (petId: string) => {
    if (!currentUser) return
    const form = byPet[petId] || emptyForm()
    setBusyPet(petId)
    setErr('')
    setOk('')
    const { error } = await upsertDeathDisposition(currentUser.id, petId, {
      ...form,
      wants_securpats_support: form.wants_securpats_support || form.solutions.includes('securpats_support'),
    })
    setBusyPet(null)
    if (error) setErr(error.message)
    else setOk('Dispositions enregistrées.')
  }

  return (
    <DashboardLayout variant="owner" title="Mes dispositions en cas de décès">
      <div className="max-w-3xl space-y-4">
        <Card padding="lg" className="space-y-2 text-sm text-slate-700">
          <p>{LEGAL_DISCLAIMER}</p>
          <Link to="/app/anticiper" className="text-teal-800 underline font-medium">Retour au plan de protection</Link>
        </Card>
        {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
        {ok && <p className="text-sm text-emerald-700" role="status">{ok}</p>}

        {pets.length === 0 ? (
          <Card padding="lg"><p className="text-sm">Ajoutez d’abord un animal.</p></Card>
        ) : (
          pets.map((pet) => {
            const form = byPet[pet.id] || emptyForm()
            return (
              <Card key={pet.id} padding="lg" className="space-y-3">
                <h2 className="font-semibold text-slate-900">{pet.name} <span className="text-slate-500 font-normal">({pet.species})</span></h2>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Solutions envisagées</legend>
                  {DEATH_SOLUTIONS.map((s) => (
                    <label key={s.id} className="flex items-start gap-2 text-sm">
                      <input type="checkbox" checked={form.solutions.includes(s.id)} onChange={() => toggleSol(pet.id, s.id)} />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </fieldset>
                <Input label="Nom de la personne ou de l’organisme" value={form.chosen_name} onChange={(e) => patch(pet.id, { chosen_name: e.target.value })} />
                <Input label="Coordonnées" value={form.chosen_contact} onChange={(e) => patch(pet.id, { chosen_contact: e.target.value })} />
                <label className="block text-sm">
                  Accord de prise en charge obtenu
                  <select
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                    value={form.care_agreement}
                    onChange={(e) => patch(pet.id, { care_agreement: e.target.value as FormState['care_agreement'] })}
                  >
                    <option value="unknown">Je ne sais pas</option>
                    <option value="yes">Oui</option>
                    <option value="no">Non</option>
                    <option value="pending">En cours</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.has_testamentary_provisions}
                    onChange={(e) => patch(pet.id, { has_testamentary_provisions: e.target.checked })}
                  />
                  Existence de dispositions testamentaires
                </label>
                <Input
                  label="Coordonnées du notaire (facultatif)"
                  value={form.notary_contact}
                  onChange={(e) => patch(pet.id, { notary_contact: e.target.value })}
                />
                <Textarea
                  label="Informations complémentaires"
                  rows={3}
                  value={form.extra_info}
                  onChange={(e) => patch(pet.id, { extra_info: e.target.value })}
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.wants_securpats_support}
                    onChange={(e) => patch(pet.id, { wants_securpats_support: e.target.checked })}
                  />
                  Je souhaite être accompagné par SecurPats
                </label>
                <p className="text-xs text-slate-500">
                  Joindre une confirmation écrite : utilisez « Mes documents » pour déposer le fichier, puis précisez-le ici.
                </p>
                <Button type="button" disabled={busyPet === pet.id} onClick={() => void save(pet.id)}>
                  Enregistrer pour {pet.name}
                </Button>
              </Card>
            )
          })
        )}
      </div>
    </DashboardLayout>
  )
}
