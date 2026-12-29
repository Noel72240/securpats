import {
  TRANSPORT_ANSWERS,
  transportDetailsRequired,
  type TransportAnswer,
  type TransportDocKey,
  type TransportQuestionnaire,
} from '@/lib/pro/transport-questionnaire'

const DETAIL_QUESTIONS: Array<{
  key: keyof Pick<
    TransportQuestionnaire,
    'hasTav' | 'hasLightGoodsCapacity' | 'hasDrealLicense' | 'hasDdppAuth' | 'insuranceCoversTransport'
  >
  label: string
  doc?: TransportDocKey
}> = [
  { key: 'hasTav', label: 'Disposez-vous de la formation TAV (Transport d’Animaux Vivants) ?', doc: 'tav' },
  {
    key: 'hasLightGoodsCapacity',
    label: 'Disposez-vous d’une attestation de capacité professionnelle en transport léger de marchandises ?',
    doc: 'lightGoods',
  },
  { key: 'hasDrealLicense', label: 'Disposez-vous d’une licence de transport délivrée par la DREAL ?', doc: 'dreal' },
  {
    key: 'hasDdppAuth',
    label: 'Disposez-vous d’une autorisation de transport d’animaux vivants délivrée par la DDPP (type 1 ou type 2) ?',
    doc: 'ddpp',
  },
  {
    key: 'insuranceCoversTransport',
    label: 'Votre assurance professionnelle couvre-t-elle le transport animalier ?',
    doc: 'insuranceTransport',
  },
]

export function TransportQuestionnaireFields({
  value,
  onChange,
  offersTransportService = false,
  onUpload,
  uploading,
}: {
  value: TransportQuestionnaire
  onChange: (next: TransportQuestionnaire) => void
  offersTransportService?: boolean
  onUpload?: (key: TransportDocKey, file: File) => void
  uploading?: string | null
}) {
  const showDetails = transportDetailsRequired(value, offersTransportService)

  const setAnswer = (key: keyof TransportQuestionnaire, answer: TransportAnswer) => {
    onChange({ ...value, [key]: answer })
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-slate-800">Proposez-vous du transport animalier ?</p>
        <p className="text-xs text-slate-500 mt-1">
          Les autorisations ne sont pas toutes obligatoires. Les questions suivantes s’affichent seulement si le transport est proposé.
        </p>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {TRANSPORT_ANSWERS.map((item) => (
            <label key={item.id} className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                checked={value.offersTransport === item.id}
                onChange={() => setAnswer('offersTransport', item.id)}
              />
              {item.label}
            </label>
          ))}
        </div>
      </div>

      {showDetails && (
        <>
          {DETAIL_QUESTIONS.map((question) => (
            <div key={question.key} className="space-y-2">
              <p className="text-sm font-medium text-slate-800">{question.label}</p>
              <div className="flex flex-wrap gap-3 text-sm">
                {TRANSPORT_ANSWERS.map((item) => (
                  <label key={item.id} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={value[question.key] === item.id}
                      onChange={() => setAnswer(question.key, item.id)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
              {onUpload && question.doc && (value[question.key] === 'yes' || value[question.key] === 'pending') && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">
                  {uploading === question.doc ? 'Envoi…' : value.docs[question.doc] ? 'Remplacer le justificatif' : 'Joindre le justificatif'}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) onUpload(question.doc!, file)
                    }}
                  />
                </label>
              )}
            </div>
          ))}

          <div>
            <p className="text-sm font-medium text-slate-800">Le transport est-il proposé seul ou en complément d’une prestation de garde ?</p>
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={value.transportMode === 'solo'}
                  onChange={() => onChange({ ...value, transportMode: 'solo' })}
                />
                Seul
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  checked={value.transportMode === 'with_care'}
                  onChange={() => onChange({ ...value, transportMode: 'with_care' })}
                />
                En complément d’une garde
              </label>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
