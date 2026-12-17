import { QRCodeSVG } from 'qrcode.react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useApp, useOwnerPets, useOwnerReferents } from '@/contexts/AppContext'
import { getOwnerRescueUrl } from '@/lib/utils'
import { SECURPATS_URGENCY_PHONE_DISPLAY } from '@/lib/brand/contact'
import type { Pet, Referent, User } from '@/types'

type CardDensity = 'comfortable' | 'normal' | 'compact'

type PetDetailLine = {
  key: string
  text: string
  variant?: 'alert'
}

const QR_SIZE: Record<CardDensity, number> = {
  comfortable: 50,
  normal: 46,
  compact: 40,
}

function getPetDetailLines(pet: Pet): PetDetailLine[] {
  const lines: PetDetailLine[] = []

  if (pet.allergies && pet.allergies !== 'Aucune connue') {
    lines.push({ key: 'allergies', text: `⚠ Allergies : ${pet.allergies}`, variant: 'alert' })
  }
  if (pet.treatments?.trim()) {
    lines.push({ key: 'treatments', text: `Traitement : ${pet.treatments.trim()}` })
  }
  if (pet.specialInstructions?.trim()) {
    lines.push({ key: 'instructions', text: `Consignes : ${pet.specialInstructions.trim()}` })
  }
  if (pet.diet?.trim()) {
    lines.push({ key: 'diet', text: `Alimentation : ${pet.diet.trim()}` })
  }

  const vetParts = [pet.vetName?.trim(), pet.vetPhone?.trim()].filter(Boolean)
  if (vetParts.length > 0) {
    lines.push({ key: 'vet', text: `Vét. : ${vetParts.join(' — ')}` })
  }

  return lines
}

function getCardDensity(
  pet: Pet | undefined,
  petLines: PetDetailLine[],
  referentCount: number,
): CardDensity {
  let score = referentCount + petLines.length
  if (pet?.identificationNumber) score += 0.5
  if (pet?.breed) score += 0.5

  if (score <= 4) return 'comfortable'
  if (score <= 7) return 'normal'
  return 'compact'
}

function PetPhoto({ pet, className }: { pet: Pet; className?: string }) {
  if (pet.photo) {
    return <img src={pet.photo} alt={pet.name} className={className} />
  }
  return (
    <div className={`owner-id-card__photo-fallback ${className ?? ''}`} aria-hidden>
      🐾
    </div>
  )
}

type EmergencyIdCardProps = {
  owner: User
  pet?: Pet
  referents: Referent[]
  ownerQrUrl: string
  cardIndex?: number
  cardTotal?: number
}

function EmergencyIdCard({
  owner,
  pet,
  referents,
  ownerQrUrl,
  cardIndex,
  cardTotal,
}: EmergencyIdCardProps) {
  const ownerName = `${owner.firstName} ${owner.lastName}`.trim()
  const petDetailLines = pet ? getPetDetailLines(pet) : []
  const density = getCardDensity(pet, petDetailLines, referents.length)
  const stackIdentity = petDetailLines.length >= 2 || density === 'compact'
  const showCardIndex = typeof cardIndex === 'number' && typeof cardTotal === 'number' && cardTotal > 1

  return (
    <article
      className={`owner-id-card owner-id-card--${density}`}
      aria-label={
        pet
          ? `Carte d'urgence SécurPats — ${pet.name}`
          : "Carte d'urgence SécurPats"
      }
    >
      <header className="owner-id-card__banner">
        <span>SÉCURPATS — URGENCE ANIMALE</span>
        {showCardIndex && (
          <span className="owner-id-card__banner-index">
            {cardIndex}/{cardTotal}
          </span>
        )}
      </header>

      <div className="owner-id-card__body">
        {pet && (
          <div className="owner-id-card__media">
            <PetPhoto pet={pet} className="owner-id-card__photo" />
          </div>
        )}

        <div className="owner-id-card__main">
          <div className="owner-id-card__head">
            <div
              className={`owner-id-card__identity${stackIdentity ? ' owner-id-card__identity--stacked' : ''}`}
            >
              <div className="owner-id-card__owner-block">
                <p className="owner-id-card__label">Propriétaire</p>
                <p className="owner-id-card__name">{ownerName || '—'}</p>
                {owner.phone && (
                  <p className="owner-id-card__phone">{owner.phone}</p>
                )}
              </div>

              {pet && (
                <div className="owner-id-card__pet-block">
                  <p className="owner-id-card__label">Animal</p>
                  <p className="owner-id-card__pet-title">{pet.name}</p>
                  <p className="owner-id-card__pet-sub">
                    {pet.species}
                    {pet.breed ? ` · ${pet.breed}` : ''}
                  </p>
                  {pet.identificationNumber && (
                    <p className="owner-id-card__pet-id">
                      N°&nbsp;{pet.identificationNumber}
                    </p>
                  )}
                  {petDetailLines.length > 0 && (
                    <ul className="owner-id-card__pet-details">
                      {petDetailLines.map(line => (
                        <li
                          key={line.key}
                          className={
                            line.variant === 'alert'
                              ? 'owner-id-card__alert'
                              : 'owner-id-card__pet-detail'
                          }
                        >
                          {line.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {ownerQrUrl && (
              <div className="owner-id-card__qr" aria-hidden>
                <div className="owner-id-card__qr-frame">
                  <QRCodeSVG
                    value={ownerQrUrl}
                    size={QR_SIZE[density]}
                    level="H"
                    includeMargin={false}
                  />
                </div>
                <span className="owner-id-card__qr-hint">Scanner</span>
              </div>
            )}
          </div>

          {referents.length > 0 && (
            <section className="owner-id-card__refs-box">
              <p className="owner-id-card__section-title">Référents</p>
              <ul className="owner-id-card__list">
                {referents.map(r => (
                  <li key={r.id}>
                    <span className="owner-id-card__ref-num">{r.priority}</span>
                    <span className="owner-id-card__ref-name">
                      {`${r.firstName} ${r.lastName}`.trim()}
                    </span>
                    <span className="owner-id-card__ref-phone">{r.phone}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <footer className="owner-id-card__footer">
        <span>securpats.fr · {SECURPATS_URGENCY_PHONE_DISPLAY}</span>
      </footer>
    </article>
  )
}

export function OwnerPrintableSheet({ showActions = true }: { showActions?: boolean }) {
  const { currentUser } = useApp()
  const pets = useOwnerPets()
  const referents = useOwnerReferents()

  if (!currentUser) return null

  const ownerQrUrl = currentUser.qrToken ? getOwnerRescueUrl(currentUser.qrToken) : ''
  const sortedReferents = [...referents].sort((a, b) => a.priority - b.priority)
  const cards = pets.length > 0 ? pets : [undefined]
  const cardTotal = pets.length

  return (
    <div className="owner-id-card-print-root">
      {showActions && (
        <div className="owner-id-card-actions no-print">
          <Button icon={Download} onClick={() => window.print()}>
            {cardTotal > 1 ? `Imprimer les ${cardTotal} cartes` : 'Imprimer la carte'}
          </Button>
          <p className="text-xs text-slate-500 text-center mt-3 max-w-md mx-auto">
            Format carte d&apos;identité ISO (85,6 × 54 mm).
            {cardTotal > 1
              ? ` Une carte par animal (${cardTotal}) — même QR foyer et référents.`
              : ' Le contenu s’adapte automatiquement selon vos animaux et référents.'}
            {' '}
            À l&apos;impression, choisissez «&nbsp;Taille réelle&nbsp;» et désactivez les marges.
          </p>
        </div>
      )}

      <div className="owner-id-card-stack">
        {cards.map((pet, index) => (
          <div
            key={pet?.id ?? 'owner-only'}
            className="owner-id-card-wrap"
          >
            <EmergencyIdCard
              owner={currentUser}
              pet={pet}
              referents={sortedReferents}
              ownerQrUrl={ownerQrUrl}
              cardIndex={pet ? index + 1 : undefined}
              cardTotal={pet ? cardTotal : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
