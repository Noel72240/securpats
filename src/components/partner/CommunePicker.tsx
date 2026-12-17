import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { communeKey, searchCommunes, type PartnerCommune } from '@/lib/partner/communes'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

type Props = {
  label: string
  value: PartnerCommune[]
  onChange: (next: PartnerCommune[]) => void
  single?: boolean
  placeholder?: string
}

export function CommunePicker({ label, value, onChange, single, placeholder }: Props) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<PartnerCommune[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    const t = window.setTimeout(() => {
      if (q.trim().length < 2) {
        setHits([])
        return
      }
      setBusy(true)
      void searchCommunes(q).then((list) => {
        if (!cancelled) {
          setHits(list)
          setBusy(false)
        }
      })
    }, 250)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [q])

  const add = (c: PartnerCommune) => {
    if (single) {
      onChange([c])
    } else if (!value.some((x) => communeKey(x) === communeKey(c))) {
      onChange([...value, c])
    }
    setQ('')
    setHits([])
  }

  const remove = (key: string) => {
    onChange(value.filter((x) => communeKey(x) !== key))
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-slate-700">{label}</p>
      <div className="relative">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder ?? 'Ville ou code postal'}
        />
        {(hits.length > 0 || busy) && (
          <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
            {busy && <p className="px-3 py-2 text-xs text-slate-500">Recherche…</p>}
            {hits.map((c) => (
              <button
                key={communeKey(c)}
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-emerald-50"
                onClick={() => add(c)}
              >
                <Plus className="w-3.5 h-3.5 text-emerald-700" />
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((c) => (
            <span
              key={communeKey(c)}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-900"
            >
              {c.label}
              <button type="button" onClick={() => remove(communeKey(c))} aria-label="Retirer">
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      {value.length > 0 && !single && (
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange([])}>
          Tout retirer
        </Button>
      )}
    </div>
  )
}
