import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Save, RotateCcw, Mail, Phone, MapPin, Image, Home, MessageSquare,
  Plus, Trash2, Edit, CheckCircle, Building2, Wrench, UserRound,
} from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, Modal } from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'
import { useApp } from '@/contexts/AppContext'
import { defaultSiteSettings } from '@/lib/mock/data'
import { cn } from '@/lib/utils'
import { AdminMaintenanceControl } from '@/components/admin/AdminMaintenanceControl'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { uploadSiteAssetFile } from '@/lib/supabase/uploads'
import type { SiteSettings, SiteTestimonial } from '@/types'
import { SOCIAL_NETWORKS } from '@/lib/site/social'

type Tab = 'contact' | 'home' | 'founder' | 'testimonials' | 'legal' | 'maintenance'

const tabs: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'contact', label: 'Contact & Adresse', icon: MapPin },
  { id: 'home', label: 'Accueil & Images', icon: Home },
  { id: 'founder', label: 'Histoire fondatrice', icon: UserRound },
  { id: 'testimonials', label: 'Témoignages', icon: MessageSquare },
  { id: 'legal', label: 'Légal & Footer', icon: Building2 },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench },
]

function ImagePreview({ url, alt, className }: { url: string; alt: string; className?: string }) {
  if (!url) {
    return (
      <div className={cn('bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 flex-shrink-0', className)}>
        <Image className="w-8 h-8" />
      </div>
    )
  }
  return <img src={url} alt={alt} className={cn('rounded-xl object-cover flex-shrink-0', className)} />
}

function ImageField({ label, value, onChange, previewClass, folder = 'images' }: {
  label: string; value: string; onChange: (v: string) => void; previewClass?: string; folder?: string
}) {
  const [uploading, setUploading] = useState(false)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (isSupabaseConfigured()) {
      setUploading(true)
      const { publicUrl, error } = await uploadSiteAssetFile(folder, file)
      setUploading(false)
      if (publicUrl) onChange(publicUrl)
      else if (error) alert(`Upload échoué : ${error}`)
    } else {
      onChange(URL.createObjectURL(file))
    }
    e.target.value = ''
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">{label}</label>
      <div className="flex flex-col sm:flex-row gap-4">
        <ImagePreview url={value} alt={label} className={previewClass || 'w-full sm:w-40 h-28'} />
        <div className="flex-1 space-y-2">
          <Input label="URL de l'image" value={value} onChange={e => onChange(e.target.value)} placeholder="https://..." />
          <label className="inline-flex cursor-pointer">
            <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={uploading} />
            <span className="text-sm text-brand-600 hover:text-brand-700 font-medium">
              {uploading ? 'Upload en cours...' : 'Uploader une image (Supabase Storage)'}
            </span>
          </label>
        </div>
      </div>
    </div>
  )
}

const emptyTestimonial: Omit<SiteTestimonial, 'id'> = {
  name: '', role: '', text: '', avatar: '',
}

export default function AdminSiteContentPage() {
  const { siteSettings, updateSiteSettings, resetSiteSettings, addTestimonial, updateTestimonial, deleteTestimonial } = useApp()
  const [searchParams] = useSearchParams()
  const tabFromUrl = searchParams.get('tab')
  const initialTab: Tab = tabFromUrl === 'maintenance' ? 'maintenance' : 'contact'
  const [tab, setTab] = useState<Tab>(initialTab)
  const [draft, setDraft] = useState<SiteSettings>(siteSettings)
  const [saved, setSaved] = useState(false)
  const [testimonialModal, setTestimonialModal] = useState<{ open: boolean; editing: SiteTestimonial | null; form: Omit<SiteTestimonial, 'id'> }>({
    open: false, editing: null, form: emptyTestimonial,
  })

  useEffect(() => {
    setDraft(siteSettings)
  }, [siteSettings])

  useEffect(() => {
    if (tabFromUrl === 'maintenance') setTab('maintenance')
  }, [tabFromUrl])

  const handleSave = () => {
    updateSiteSettings(draft)
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  const handleReset = () => {
    if (confirm('Réinitialiser tout le contenu du site aux valeurs par défaut ?')) {
      resetSiteSettings()
      setDraft(defaultSiteSettings)
    }
  }

  const openAddTestimonial = () => setTestimonialModal({ open: true, editing: null, form: emptyTestimonial })
  const openEditTestimonial = (t: SiteTestimonial) => setTestimonialModal({ open: true, editing: t, form: { name: t.name, role: t.role, text: t.text, avatar: t.avatar } })

  const saveTestimonial = () => {
    if (testimonialModal.editing) {
      updateTestimonial(testimonialModal.editing.id, testimonialModal.form)
    } else {
      addTestimonial(testimonialModal.form)
    }
    setTestimonialModal({ open: false, editing: null, form: emptyTestimonial })
  }

  const removeTestimonial = (id: string) => {
    if (confirm('Supprimer ce témoignage ?')) {
      deleteTestimonial(id)
      setDraft(prev => ({ ...prev, testimonials: prev.testimonials.filter(x => x.id !== id) }))
    }
  }

  return (
    <DashboardLayout variant="admin" title="Contenu du site">
      <div className="space-y-6 max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-slate-600 text-sm">
            Gérez les coordonnées, images et textes affichés sur le site public.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" icon={RotateCcw} onClick={handleReset}>Réinitialiser</Button>
            <Button size="sm" icon={saved ? CheckCircle : Save} onClick={handleSave}>
              {saved ? 'Enregistré !' : 'Enregistrer'}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
                tab === t.id ? 'bg-purple-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              )}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'contact' && (
          <Card padding="lg">
            <CardHeader title="Coordonnées" subtitle="Affichées sur la page Contact et le footer" />
            <div className="space-y-4">
              <Input label="Nom du site" value={draft.siteName} onChange={e => setDraft({ ...draft, siteName: e.target.value })} />
              <div className="grid sm:grid-cols-2 gap-4">
                <Input label="Email" type="email" value={draft.contact.email} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, email: e.target.value } })} />
                <Input label="Téléphone" value={draft.contact.phone} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, phone: e.target.value } })} />
              </div>
              <Input label="Adresse (ligne 1)" value={draft.contact.addressLine1} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, addressLine1: e.target.value } })} />
              <Input label="Adresse (ligne 2)" value={draft.contact.addressLine2} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, addressLine2: e.target.value } })} placeholder="Complément d'adresse (optionnel)" />
              <div className="grid sm:grid-cols-3 gap-4">
                <Input label="Code postal" value={draft.contact.postalCode} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, postalCode: e.target.value } })} />
                <Input label="Ville" value={draft.contact.city} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, city: e.target.value } })} />
                <Input label="Pays" value={draft.contact.country} onChange={e => setDraft({ ...draft, contact: { ...draft.contact, country: e.target.value } })} />
              </div>
              <ImageField label="Logo du site (optionnel)" value={draft.logoUrl} onChange={v => setDraft({ ...draft, logoUrl: v })} previewClass="w-20 h-20" />
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-sm font-semibold text-slate-800">Réseaux sociaux</p>
                <p className="text-xs text-slate-500">
                  Collez l’URL officielle de chaque compte. Un champ vide n’affiche pas le réseau sur le site.
                </p>
                {SOCIAL_NETWORKS.map((network) => (
                  <Input
                    key={network.id}
                    label={network.label}
                    value={draft.social?.[network.id] || ''}
                    onChange={e => setDraft({
                      ...draft,
                      social: { ...draft.social, [network.id]: e.target.value },
                    })}
                    placeholder={`https://...`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-8 p-4 bg-slate-50 rounded-xl">
              <p className="text-xs font-semibold text-slate-500 uppercase mb-3">Aperçu contact</p>
              <div className="grid sm:grid-cols-3 gap-4 text-sm">
                <div className="flex items-start gap-2"><Mail className="w-4 h-4 text-brand-600 mt-0.5 flex-shrink-0" /><span>{draft.contact.email}</span></div>
                <div className="flex items-start gap-2"><Phone className="w-4 h-4 text-brand-600 mt-0.5 flex-shrink-0" /><span>{draft.contact.phone}</span></div>
                <div className="flex items-start gap-2"><MapPin className="w-4 h-4 text-brand-600 mt-0.5 flex-shrink-0" /><span>{draft.contact.addressLine1}{draft.contact.addressLine2 && `, ${draft.contact.addressLine2}`}<br />{draft.contact.postalCode} {draft.contact.city}, {draft.contact.country}</span></div>
              </div>
            </div>
          </Card>
        )}

        {tab === 'home' && (
          <Card padding="lg">
            <CardHeader title="Page d'accueil" subtitle="Textes et visuels du hero et du bandeau CTA" />
            <div className="space-y-4">
              <Input label="Badge" value={draft.home.badge} onChange={e => setDraft({ ...draft, home: { ...draft.home, badge: e.target.value } })} />
              <div className="grid sm:grid-cols-2 gap-4">
                <Input label="Titre (partie 1)" value={draft.home.title} onChange={e => setDraft({ ...draft, home: { ...draft.home, title: e.target.value } })} />
                <Input label="Titre (partie mise en avant)" value={draft.home.titleHighlight} onChange={e => setDraft({ ...draft, home: { ...draft.home, titleHighlight: e.target.value } })} />
              </div>
              <Textarea label="Sous-titre" rows={3} value={draft.home.subtitle} onChange={e => setDraft({ ...draft, home: { ...draft.home, subtitle: e.target.value } })} />
              <ImageField label="Image hero (grande photo d'accueil)" value={draft.home.heroImage} onChange={v => setDraft({ ...draft, home: { ...draft.home, heroImage: v } })} previewClass="w-full h-48" />
              <Input label="Texte alternatif image" value={draft.home.heroImageAlt} onChange={e => setDraft({ ...draft, home: { ...draft.home, heroImageAlt: e.target.value } })} />

              <hr className="border-slate-100 my-6" />
              <h3 className="text-sm font-semibold text-slate-900">Vidéo d’accueil</h3>
              <p className="text-xs text-slate-500 -mt-2">
                Emplacement prévu sur la page d’accueil. Collez une URL YouTube, Vimeo ou un lien .mp4 quand la vidéo est prête.
              </p>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.home.videoEnabled !== false}
                  onChange={e => setDraft({ ...draft, home: { ...draft.home, videoEnabled: e.target.checked } })}
                  className="w-5 h-5 rounded border-slate-300 text-brand-600"
                />
                <span className="text-sm text-slate-800">Afficher la section vidéo</span>
              </label>
              <Input
                label="Titre de la section"
                value={draft.home.videoTitle ?? ''}
                onChange={e => setDraft({ ...draft, home: { ...draft.home, videoTitle: e.target.value } })}
                placeholder="Découvrez SécurPats en vidéo"
              />
              <Input
                label="URL de la vidéo"
                value={draft.home.videoUrl ?? ''}
                onChange={e => setDraft({ ...draft, home: { ...draft.home, videoUrl: e.target.value } })}
                placeholder="https://www.youtube.com/watch?v=… ou https://…/video.mp4"
              />

              <hr className="border-slate-100 my-6" />
              <Input label="Titre bandeau CTA" value={draft.home.ctaTitle} onChange={e => setDraft({ ...draft, home: { ...draft.home, ctaTitle: e.target.value } })} />
              <Textarea label="Sous-titre bandeau CTA" rows={2} value={draft.home.ctaSubtitle} onChange={e => setDraft({ ...draft, home: { ...draft.home, ctaSubtitle: e.target.value } })} />
            </div>
          </Card>
        )}

        {tab === 'founder' && (
          <Card padding="lg">
            <CardHeader
              title="Histoire de la fondatrice"
              subtitle="Section « L'histoire de SécurPats » sur la page d'accueil (version française)"
            />
            <div className="space-y-4">
              <Input
                label="Sur-titre"
                value={draft.founder.eyebrow}
                onChange={e => setDraft({ ...draft, founder: { ...draft.founder, eyebrow: e.target.value } })}
              />
              <Input
                label="Titre de la section"
                value={draft.founder.title}
                onChange={e => setDraft({ ...draft, founder: { ...draft.founder, title: e.target.value } })}
              />
              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label="Nom"
                  value={draft.founder.name}
                  onChange={e => setDraft({ ...draft, founder: { ...draft.founder, name: e.target.value } })}
                />
                <Input
                  label="Fonction / rôle"
                  value={draft.founder.role}
                  onChange={e => setDraft({ ...draft, founder: { ...draft.founder, role: e.target.value } })}
                />
              </div>
              <ImageField
                label="Photo"
                value={draft.founder.photoUrl}
                onChange={v => setDraft({ ...draft, founder: { ...draft.founder, photoUrl: v } })}
                previewClass="w-36 h-48"
              />
              <Input
                label="Texte alternatif de la photo"
                value={draft.founder.photoAlt}
                onChange={e => setDraft({ ...draft, founder: { ...draft.founder, photoAlt: e.target.value } })}
              />

              <hr className="border-slate-100 my-2" />
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900">Paragraphes du récit</h3>
                <Button
                  size="sm"
                  variant="outline"
                  icon={Plus}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      founder: { ...draft.founder, paragraphs: [...draft.founder.paragraphs, ''] },
                    })
                  }
                >
                  Ajouter un paragraphe
                </Button>
              </div>
              <div className="space-y-4">
                {draft.founder.paragraphs.map((paragraph, index) => (
                  <div key={index} className="relative">
                    <Textarea
                      label={`Paragraphe ${index + 1}`}
                      rows={4}
                      value={paragraph}
                      onChange={e => {
                        const paragraphs = [...draft.founder.paragraphs]
                        paragraphs[index] = e.target.value
                        setDraft({ ...draft, founder: { ...draft.founder, paragraphs } })
                      }}
                    />
                    {draft.founder.paragraphs.length > 1 && (
                      <button
                        type="button"
                        className="absolute top-0 right-0 text-xs text-red-500 hover:text-red-600 font-medium"
                        onClick={() => {
                          const paragraphs = draft.founder.paragraphs.filter((_, i) => i !== index)
                          setDraft({ ...draft, founder: { ...draft.founder, paragraphs } })
                        }}
                      >
                        Supprimer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {tab === 'testimonials' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-sm text-slate-600">{draft.testimonials.length} témoignage(s) — pensez à enregistrer après modification</p>
              <Button size="sm" icon={Plus} onClick={openAddTestimonial}>Ajouter</Button>
            </div>
            {draft.testimonials.length === 0 ? (
              <Card className="text-center py-8 text-slate-500 text-sm">Aucun témoignage. Ajoutez-en un pour la page d'accueil.</Card>
            ) : (
              draft.testimonials.map(t => (
                <Card key={t.id} className="!p-4">
                  <div className="flex items-start gap-4">
                    {t.avatar ? (
                      <img src={t.avatar} alt="" className="w-12 h-12 rounded-full object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center"><Image className="w-5 h-5 text-slate-400" /></div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">{t.role}</p>
                      <p className="text-sm text-slate-600 mt-1 line-clamp-2 italic">"{t.text}"</p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" icon={Edit} onClick={() => openEditTestimonial(t)} />
                      <Button variant="ghost" size="sm" icon={Trash2} className="text-red-500" onClick={() => removeTestimonial(t.id)} />
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {tab === 'legal' && (
          <Card padding="lg">
            <CardHeader title="Informations légales & Footer" />
            <div className="space-y-4">
              <Textarea label="Description footer" rows={3} value={draft.footer.description} onChange={e => setDraft({ ...draft, footer: { ...draft.footer, description: e.target.value } })} />
              <div className="grid sm:grid-cols-2 gap-4">
                <Input label="Raison sociale" value={draft.legal.companyName} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, companyName: e.target.value } })} />
                <Input label="Forme juridique" placeholder="SAS, SARL, EI..." value={draft.legal.legalForm} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, legalForm: e.target.value } })} />
                <Input label="SIRET" value={draft.legal.siret} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, siret: e.target.value } })} />
                <Input label="RCS" value={draft.legal.rcs} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, rcs: e.target.value } })} />
                <Input label="N° TVA" value={draft.legal.vatNumber} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, vatNumber: e.target.value } })} />
                <Input label="Capital social" value={draft.legal.capital} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, capital: e.target.value } })} />
                <Input label="Directeur de publication" value={draft.legal.directorName} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, directorName: e.target.value } })} />
                <Input label="Email DPO (RGPD)" type="email" value={draft.legal.dpoEmail} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, dpoEmail: e.target.value } })} />
                <Input label="Hébergeur site" value={draft.legal.hostName} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, hostName: e.target.value } })} />
                <Input label="Hébergement données" value={draft.legal.dataHostName} onChange={e => setDraft({ ...draft, legal: { ...draft.legal, dataHostName: e.target.value } })} />
              </div>
              <p className="text-xs text-slate-500">Ces informations alimentent les mentions légales, CGU et politique de confidentialité.</p>
            </div>
          </Card>
        )}

        {tab === 'maintenance' && (
          <Card padding="lg">
            <CardHeader
              title="Bannière maintenance / développement"
              subtitle="Les changements sont enregistrés automatiquement"
            />
            <AdminMaintenanceControl variant="full" />
          </Card>
        )}
      </div>

      <Modal open={testimonialModal.open} onClose={() => setTestimonialModal({ open: false, editing: null, form: emptyTestimonial })} title={testimonialModal.editing ? 'Modifier le témoignage' : 'Nouveau témoignage'}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nom" value={testimonialModal.form.name} onChange={e => setTestimonialModal(m => ({ ...m, form: { ...m.form, name: e.target.value } }))} />
            <Input label="Rôle" value={testimonialModal.form.role} onChange={e => setTestimonialModal(m => ({ ...m, form: { ...m.form, role: e.target.value } }))} />
          </div>
          <Textarea label="Témoignage" rows={4} value={testimonialModal.form.text} onChange={e => setTestimonialModal(m => ({ ...m, form: { ...m.form, text: e.target.value } }))} />
          <ImageField label="Photo" value={testimonialModal.form.avatar} onChange={v => setTestimonialModal(m => ({ ...m, form: { ...m.form, avatar: v } }))} previewClass="w-16 h-16 rounded-full" />
          <Button className="w-full" onClick={saveTestimonial}>Enregistrer le témoignage</Button>
        </div>
      </Modal>
    </DashboardLayout>
  )
}
