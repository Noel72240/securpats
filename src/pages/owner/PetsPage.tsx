import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Dog, Edit, Trash2, Search, ImagePlus } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card, EmptyState, Modal } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { useOwnerPets, useApp } from '@/contexts/AppContext'
import { calculateAge } from '@/lib/utils'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { uploadPetPhotoFile } from '@/lib/supabase/uploads'
import { useI18n } from '@/i18n/LanguageContext'
import type { Pet } from '@/types'
import {
  PET_SPECIES_OPTIONS,
  requiresSpeciesDetail,
  resolveSpeciesForSave,
  splitStoredSpecies,
} from '@/lib/pets/species'

type PetForm = Omit<Pet, 'id' | 'ownerId' | 'qrToken' | 'createdAt'>

const emptyPet: PetForm = {
  name: '', species: 'Chien', breed: '', sex: 'Mâle', birthDate: '',
  weight: 0, color: '', identificationNumber: '', distinctiveMarks: '',
  treatments: '', allergies: '',
  diet: '', specialInstructions: '', vetName: '', vetPhone: '', vetAddress: '',
  photo: '', photoProfile: '', spCode: '',
}

export default function PetsPage() {
  const { t } = useI18n()
  const pets = useOwnerPets()
  const { currentUser, addPet, updatePet, deletePet } = useApp()
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Pet | null>(null)
  const [form, setForm] = useState<PetForm>(emptyPet)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null)
  const [pendingPhotoProfile, setPendingPhotoProfile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoProfilePreview, setPhotoProfilePreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [speciesDetail, setSpeciesDetail] = useState('')

  const filtered = pets.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.species.toLowerCase().includes(search.toLowerCase())
  )

  const resetPhotoState = () => {
    if (photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview)
    if (photoProfilePreview.startsWith('blob:')) URL.revokeObjectURL(photoProfilePreview)
    setPendingPhoto(null)
    setPendingPhotoProfile(null)
    setPhotoPreview('')
    setPhotoProfilePreview('')
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyPet)
    setSpeciesDetail('')
    resetPhotoState()
    setModalOpen(true)
  }

  const openEdit = (pet: Pet) => {
    const { id: _id, ownerId: _oid, qrToken: _qt, createdAt: _ca, ...rest } = pet
    const split = splitStoredSpecies(pet.species)
    setEditing(pet)
    setForm({ ...rest, species: split.species })
    setSpeciesDetail(split.detail)
    resetPhotoState()
    setPhotoPreview(pet.photo || '')
    setPhotoProfilePreview(pet.photoProfile || '')
    setModalOpen(true)
  }

  const handlePhotoSelect = (kind: 'front' | 'profile') => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (kind === 'front') {
      if (photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview)
      setPendingPhoto(file)
      setPhotoPreview(URL.createObjectURL(file))
    } else {
      if (photoProfilePreview.startsWith('blob:')) URL.revokeObjectURL(photoProfilePreview)
      setPendingPhotoProfile(file)
      setPhotoProfilePreview(URL.createObjectURL(file))
    }
    e.target.value = ''
  }

  const uploadPhotoForPet = async (petId: string, file: File) => {
    if (!currentUser || !isSupabaseConfigured()) return null
    setPhotoUploading(true)
    const { publicUrl, error } = await uploadPetPhotoFile(currentUser.id, petId, file)
    setPhotoUploading(false)
    if (error) {
      alert(`Upload photo échoué : ${error}`)
      return null
    }
    return publicUrl
  }

  const handleSave = async () => {
    if (!form.name.trim()) return
    if (requiresSpeciesDetail(form.species) && !speciesDetail.trim()) {
      alert('Précisez l’espèce dans le champ libre.')
      return
    }
    setSaving(true)
    const payload = {
      ...form,
      species: resolveSpeciesForSave(form.species, speciesDetail),
    }

    if (editing) {
      let photoUrl = form.photo
      let photoProfileUrl = form.photoProfile
      if (pendingPhoto) {
        const uploaded = await uploadPhotoForPet(editing.id, pendingPhoto)
        if (uploaded) photoUrl = uploaded
      }
      if (pendingPhotoProfile) {
        const uploaded = await uploadPhotoForPet(editing.id, pendingPhotoProfile)
        if (uploaded) photoProfileUrl = uploaded
      }
      updatePet(editing.id, { ...payload, photo: photoUrl, photoProfile: photoProfileUrl })
      setModalOpen(false)
      resetPhotoState()
      setSaving(false)
      return
    }

    const created = await addPet(payload)
    if (created) {
      const patch: Partial<Pet> = {}
      if (pendingPhoto) {
        const uploaded = await uploadPhotoForPet(created.id, pendingPhoto)
        if (uploaded) patch.photo = uploaded
      }
      if (pendingPhotoProfile) {
        const uploaded = await uploadPhotoForPet(created.id, pendingPhotoProfile)
        if (uploaded) patch.photoProfile = uploaded
      }
      if (Object.keys(patch).length) updatePet(created.id, patch)
    }

    setModalOpen(false)
    resetPhotoState()
    setSaving(false)
  }

  const handleDelete = (id: string) => {
    if (confirm(t('ownerPets.confirmDelete'))) deletePet(id)
  }

  return (
    <DashboardLayout variant="owner" title={t('ownerPets.title')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              placeholder={t('ownerPets.search')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <Button icon={Plus} onClick={openCreate}>{t('ownerPets.add')}</Button>
        </div>

        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={Dog}
              title={t('ownerPets.emptyTitle')}
              description={t('ownerPets.emptyDesc')}
              action={<Button icon={Plus} onClick={openCreate}>{t('ownerPets.add')}</Button>}
            />
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(pet => (
              <Card key={pet.id} hover>
                <div className="flex items-start gap-4">
                  {pet.photo ? (
                    <img src={pet.photo} alt={pet.name} className="w-16 h-16 rounded-2xl object-cover" />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-brand-50 flex items-center justify-center">
                      <Dog className="w-8 h-8 text-brand-500" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-slate-900">
                      {pet.name}
                      {pet.spCode ? <span className="ml-2 text-xs font-semibold text-brand-700">{pet.spCode}</span> : null}
                    </h3>
                    <p className="text-sm text-slate-500">{pet.species} — {pet.breed}</p>
                    <p className="text-xs text-slate-400 mt-1">{calculateAge(pet.birthDate)} — {pet.weight} kg</p>
                  </div>
                </div>
                <div className="flex gap-2 mt-4 pt-4 border-t border-slate-100">
                  <Link to={`/app/animaux/${pet.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full" icon={Edit}>Fiche</Button>
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(pet)} icon={Edit} />
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(pet.id)} icon={Trash2} className="text-red-500 hover:bg-red-50" />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); resetPhotoState() }} title={editing ? t('ownerPets.editTitle') : t('ownerPets.newTitle')}>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          <Input label="Nom" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Espèce"
              value={form.species}
              onChange={e => {
                const next = e.target.value
                setForm({ ...form, species: next })
                if (!requiresSpeciesDetail(next)) setSpeciesDetail('')
              }}
              options={[...PET_SPECIES_OPTIONS]}
            />
            <Input label="Race / variété" value={form.breed} onChange={e => setForm({ ...form, breed: e.target.value })} />
          </div>
          {requiresSpeciesDetail(form.species) && (
            <Input
              label="Précisez l’espèce"
              required
              value={speciesDetail}
              onChange={e => setSpeciesDetail(e.target.value)}
              placeholder="Ex. perroquet, tortue, chèvre…"
            />
          )}
          <div className="grid grid-cols-2 gap-4">
            <Select label="Sexe" value={form.sex} onChange={e => setForm({ ...form, sex: e.target.value as 'Mâle' | 'Femelle' })}
              options={[{ value: 'Mâle', label: 'Mâle' }, { value: 'Femelle', label: 'Femelle' }]} />
            <Input label="Date de naissance" type="date" value={form.birthDate} onChange={e => setForm({ ...form, birthDate: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Poids (kg)" type="number" value={form.weight || ''} onChange={e => setForm({ ...form, weight: Number(e.target.value) })} />
            <Input label="Couleur" value={form.color} onChange={e => setForm({ ...form, color: e.target.value })} />
          </div>
          <Input
            label="N° puce électronique"
            value={form.identificationNumber}
            onChange={e => setForm({ ...form, identificationNumber: e.target.value })}
            placeholder="Ex. 250268501234567"
          />
          <Textarea
            label="Signes distinctifs"
            value={form.distinctiveMarks || ''}
            onChange={e => setForm({ ...form, distinctiveMarks: e.target.value })}
            placeholder="Tache blanche, oreille noire, cicatrice…"
            rows={2}
          />
          {editing?.spCode && (
            <p className="text-sm text-slate-600">
              Identifiant SécurPats : <strong className="text-brand-700">{editing.spCode}</strong> (généré automatiquement)
            </p>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Photo de face</span>
              <div className="flex items-center gap-3">
                {photoPreview ? (
                  <img src={photoPreview} alt="Face" className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center">
                    <ImagePlus className="w-6 h-6 text-slate-400" />
                  </div>
                )}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" onChange={handlePhotoSelect('front')} className="hidden" disabled={photoUploading} />
                  <span className="inline-flex px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    {photoUploading ? 'Upload…' : 'Choisir'}
                  </span>
                </label>
              </div>
            </div>
            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Photo profil / corps entier</span>
              <div className="flex items-center gap-3">
                {photoProfilePreview ? (
                  <img src={photoProfilePreview} alt="Profil" className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center">
                    <ImagePlus className="w-6 h-6 text-slate-400" />
                  </div>
                )}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" onChange={handlePhotoSelect('profile')} className="hidden" disabled={photoUploading} />
                  <span className="inline-flex px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    {photoUploading ? 'Upload…' : 'Choisir'}
                  </span>
                </label>
              </div>
            </div>
          </div>
          {!isSupabaseConfigured() && (
            <p className="text-xs text-slate-500">Mode démo : les photos restent locales uniquement.</p>
          )}

          <Textarea label="Traitements" value={form.treatments} onChange={e => setForm({ ...form, treatments: e.target.value })} />
          <Textarea label="Allergies" value={form.allergies} onChange={e => setForm({ ...form, allergies: e.target.value })} />
          <Textarea label="Alimentation" value={form.diet} onChange={e => setForm({ ...form, diet: e.target.value })} />
          <Textarea label="Consignes particulières" value={form.specialInstructions} onChange={e => setForm({ ...form, specialInstructions: e.target.value })} />
          <Input label="Vétérinaire" value={form.vetName} onChange={e => setForm({ ...form, vetName: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Tél. vétérinaire" value={form.vetPhone} onChange={e => setForm({ ...form, vetPhone: e.target.value })} />
            <Input label="Adresse vétérinaire" value={form.vetAddress} onChange={e => setForm({ ...form, vetAddress: e.target.value })} />
          </div>
          <Button onClick={handleSave} className="w-full" loading={saving || photoUploading}>
            {editing ? t('commonApp.save') : t('commonApp.add')}
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  )
}
