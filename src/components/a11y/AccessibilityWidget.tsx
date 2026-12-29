import { useEffect, useId, useState } from 'react'
import { Accessibility, Pause, Play, Square, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Prefs = {
  textScale: number
  highContrast: boolean
  darkMode: boolean
  spacing: boolean
  underlineLinks: boolean
  readableFont: boolean
  bigCursor: boolean
  reduceMotion: boolean
  hideDecor: boolean
}

const STORAGE_KEY = 'securpats-a11y-prefs'
const DEFAULTS: Prefs = {
  textScale: 100,
  highContrast: false,
  darkMode: false,
  spacing: false,
  underlineLinks: false,
  readableFont: false,
  bigCursor: false,
  reduceMotion: false,
  hideDecor: false,
}

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULTS }
  }
}

function applyPrefs(prefs: Prefs) {
  const root = document.documentElement
  root.style.setProperty('--a11y-text-scale', `${prefs.textScale / 100}`)
  root.classList.toggle('a11y-high-contrast', prefs.highContrast)
  root.classList.toggle('a11y-dark', prefs.darkMode)
  root.classList.toggle('a11y-spacing', prefs.spacing)
  root.classList.toggle('a11y-underline-links', prefs.underlineLinks)
  root.classList.toggle('a11y-readable-font', prefs.readableFont)
  root.classList.toggle('a11y-big-cursor', prefs.bigCursor)
  root.classList.toggle('a11y-reduce-motion', prefs.reduceMotion)
  root.classList.toggle('a11y-hide-decor', prefs.hideDecor || prefs.reduceMotion)
}

export function AccessibilityWidget() {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs())
  const [speechRate, setSpeechRate] = useState(1)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    applyPrefs(prefs)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    } catch {
      /* ignore */
    }
  }, [prefs])

  useEffect(() => () => {
    window.speechSynthesis?.cancel()
  }, [])

  const patch = (partial: Partial<Prefs>) => setPrefs((prev) => ({ ...prev, ...partial }))

  const speakSelection = () => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const text =
      window.getSelection()?.toString().trim()
      || document.querySelector('main')?.textContent?.trim().slice(0, 4000)
      || ''
    if (!text) return
    // Ne lit jamais automatiquement des données personnelles ciblées : uniquement sélection / contenu visible générique
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'fr-FR'
    u.rate = speechRate
    u.onend = () => setSpeaking(false)
    setSpeaking(true)
    window.speechSynthesis.speak(u)
  }

  const pauseSpeech = () => {
    window.speechSynthesis?.pause()
    setSpeaking(false)
  }
  const resumeSpeech = () => {
    window.speechSynthesis?.resume()
    setSpeaking(true)
  }
  const stopSpeech = () => {
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }

  return (
    <div className="fixed bottom-20 right-3 z-[70] sm:bottom-6 sm:right-4 flex flex-col items-end gap-2">
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Options d’accessibilité"
          className="w-[min(100vw-1.5rem,22rem)] rounded-2xl border border-slate-200 bg-white shadow-xl p-4 space-y-3 text-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-sm">Accessibilité</p>
            <button
              type="button"
              className="p-1.5 rounded-lg hover:bg-slate-100"
              aria-label="Fermer le panneau d’accessibilité"
              onClick={() => setOpen(false)}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <label className="block text-sm">
            Taille du texte ({prefs.textScale} %)
            <input
              type="range"
              min={100}
              max={200}
              step={10}
              value={prefs.textScale}
              onChange={(e) => patch({ textScale: Number(e.target.value) })}
              className="w-full mt-1"
            />
          </label>

          {(
            [
              ['highContrast', 'Contraste élevé'],
              ['darkMode', 'Mode sombre'],
              ['spacing', 'Espacement des textes'],
              ['underlineLinks', 'Souligner les liens'],
              ['readableFont', 'Police plus lisible'],
              ['bigCursor', 'Agrandir le curseur'],
              ['reduceMotion', 'Désactiver les animations'],
              ['hideDecor', 'Masquer les éléments décoratifs animés'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(prefs[key])}
                onChange={(e) => patch({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}

          <div className="border-t border-slate-100 pt-3 space-y-2">
            <p className="text-xs font-semibold text-slate-600">Lecture vocale (contenu sélectionné ou page)</p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="px-2 py-1 rounded-lg bg-brand-600 text-white text-xs inline-flex items-center gap-1" onClick={speakSelection}>
                <Play className="w-3 h-3" /> Écouter
              </button>
              <button type="button" className="px-2 py-1 rounded-lg border text-xs inline-flex items-center gap-1" onClick={pauseSpeech} disabled={!speaking}>
                <Pause className="w-3 h-3" /> Pause
              </button>
              <button type="button" className="px-2 py-1 rounded-lg border text-xs" onClick={resumeSpeech}>Reprendre</button>
              <button type="button" className="px-2 py-1 rounded-lg border text-xs inline-flex items-center gap-1" onClick={stopSpeech}>
                <Square className="w-3 h-3" /> Arrêter
              </button>
            </div>
            <label className="block text-xs text-slate-600">
              Vitesse ({speechRate.toFixed(1)})
              <input
                type="range"
                min={0.7}
                max={1.6}
                step={0.1}
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="w-full mt-1"
              />
            </label>
          </div>

          <button
            type="button"
            className="w-full text-sm rounded-xl border border-slate-200 py-2 hover:bg-slate-50"
            onClick={() => setPrefs({ ...DEFAULTS })}
          >
            Réinitialiser
          </button>
        </div>
      )}

      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Ouvrir les options d’accessibilité"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'w-12 h-12 rounded-full shadow-lg border-2 border-white',
          'bg-brand-700 text-white flex items-center justify-center',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500',
        )}
      >
        <Accessibility className="w-6 h-6" aria-hidden />
      </button>
    </div>
  )
}
