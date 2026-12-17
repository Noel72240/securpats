import { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react'
import type {
  PartnerAvailabilityCalendar,
  PartnerCalendarDay,
  PartnerDayStatus,
} from '@/lib/partner/types'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const

const STATUS_META: Record<
  PartnerDayStatus,
  { label: string; cell: string; icon: typeof Check }
> = {
  available: {
    label: 'Disponible',
    cell: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Check,
  },
  partial: {
    label: 'À confirmer',
    cell: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: Clock3,
  },
  unavailable: {
    label: 'Indisponible',
    cell: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: X,
  },
}

function toKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

type Props = {
  value: PartnerAvailabilityCalendar
  onChange: (next: PartnerAvailabilityCalendar) => void
  disabled?: boolean
  compact?: boolean
}

export function PartnerAvailabilityCalendar({ value, onChange, disabled, compact }: Props) {
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState<string | null>(null)

  const cells = useMemo(() => {
    const first = startOfMonth(cursor)
    const startPad = (first.getDay() + 6) % 7
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()
    const list: Array<{ key: string; day: number; inMonth: boolean }> = []
    for (let i = 0; i < startPad; i++) list.push({ key: `pad-${i}`, day: 0, inMonth: false })
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(cursor.getFullYear(), cursor.getMonth(), day)
      list.push({ key: toKey(d), day, inMonth: true })
    }
    return list
  }, [cursor])

  const selectedDay: PartnerCalendarDay | null = selected
    ? value.days?.[selected] ?? { status: 'unavailable' }
    : null

  const setDayStatus = (status: PartnerDayStatus) => {
    if (!selected || disabled) return
    onChange({
      ...value,
      days: {
        ...(value.days ?? {}),
        [selected]: {
          ...(value.days?.[selected] ?? {}),
          status,
          slots:
            status === 'unavailable'
              ? undefined
              : value.days?.[selected]?.slots ?? [{ start: '08:00', end: '18:00' }],
        },
      },
    })
  }

  const setSlots = (start: string, end: string) => {
    if (!selected || disabled) return
    const prev = value.days?.[selected] ?? { status: 'available' as const }
    onChange({
      ...value,
      days: {
        ...(value.days ?? {}),
        [selected]: { ...prev, slots: [{ start, end }] },
      },
    })
  }

  const cycleStatus = (key: string) => {
    if (disabled) return
    const order: PartnerDayStatus[] = ['available', 'partial', 'unavailable']
    const current = value.days?.[key]?.status
    const next = order[(Math.max(0, order.indexOf(current as PartnerDayStatus)) + 1) % order.length]
    setSelected(key)
    onChange({
      ...value,
      days: {
        ...(value.days ?? {}),
        [key]: {
          ...(value.days?.[key] ?? {}),
          status: next,
          slots:
            next === 'unavailable'
              ? undefined
              : value.days?.[key]?.slots ?? [{ start: '08:00', end: '18:00' }],
        },
      },
    })
  }

  const monthLabel = cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="p-2 rounded-lg hover:bg-slate-100"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          aria-label="Mois précédent"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <p className="text-sm font-semibold text-slate-900 capitalize">{monthLabel}</p>
        <button
          type="button"
          className="p-2 rounded-lg hover:bg-slate-100"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          aria-label="Mois suivant"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell) => {
          if (!cell.inMonth) return <div key={cell.key} />
          const st = value.days?.[cell.key]?.status
          const meta = st ? STATUS_META[st] : null
          const Icon = meta?.icon
          return (
            <button
              key={cell.key}
              type="button"
              disabled={disabled}
              onClick={() => cycleStatus(cell.key)}
              className={cn(
                'min-h-[3.25rem] rounded-xl border text-sm font-semibold transition-colors flex flex-col items-center justify-center gap-0.5',
                selected === cell.key && 'ring-2 ring-teal-700 ring-offset-1',
                meta ? meta.cell : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
              )}
              title={meta?.label || 'Cliquer pour définir'}
            >
              <span className="leading-none">{cell.day}</span>
              {Icon && <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        {(Object.keys(STATUS_META) as PartnerDayStatus[]).map((key) => {
          const meta = STATUS_META[key]
          const Icon = meta.icon
          return (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className={cn('inline-flex items-center justify-center w-5 h-5 rounded-md border', meta.cell)}>
                <Icon className="w-3 h-3" />
              </span>
              {meta.label}
            </span>
          )
        })}
      </div>

      {!compact && selected && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            Créneaux du{' '}
            {new Date(selected + 'T12:00:00').toLocaleDateString('fr-FR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            {(['available', 'partial', 'unavailable'] as PartnerDayStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                disabled={disabled}
                onClick={() => setDayStatus(s)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold border',
                  selectedDay?.status === s
                    ? 'bg-teal-800 text-white border-teal-800'
                    : 'bg-white border-slate-200 text-slate-700',
                )}
              >
                {STATUS_META[s].label}
              </button>
            ))}
          </div>
          {selectedDay?.status !== 'unavailable' && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label className="text-slate-600">
                De{' '}
                <input
                  type="time"
                  disabled={disabled}
                  value={selectedDay?.slots?.[0]?.start ?? '08:00'}
                  onChange={(e) =>
                    setSlots(e.target.value, selectedDay?.slots?.[0]?.end ?? '18:00')
                  }
                  className="ml-1 rounded-lg border border-slate-200 px-2 py-1"
                />
              </label>
              <label className="text-slate-600">
                à{' '}
                <input
                  type="time"
                  disabled={disabled}
                  value={selectedDay?.slots?.[0]?.end ?? '18:00'}
                  onChange={(e) =>
                    setSlots(selectedDay?.slots?.[0]?.start ?? '08:00', e.target.value)
                  }
                  className="ml-1 rounded-lg border border-slate-200 px-2 py-1"
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
