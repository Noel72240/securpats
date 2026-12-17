import { useState } from 'react'
import { Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useApp } from '@/contexts/AppContext'
import { changeOwnPassword } from '@/lib/auth/password-reset'
import { cn } from '@/lib/utils'

/** Bloque l’app tant que l’utilisateur connecté avec un MDP provisoire n’a pas changé son mot de passe. */
export function MustChangePasswordGate({ children }: { children: React.ReactNode }) {
  const { currentUser, clearMustChangePassword } = useApp()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (!currentUser?.mustChangePassword) {
    return <>{children}</>
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    setLoading(true)
    setError('')
    const err = await changeOwnPassword(password)
    setLoading(false)
    if (err) {
      setError(err)
      return
    }
    clearMustChangePassword()
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="relative z-[110] w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 sm:p-8 overflow-visible isolate">
        <div className="flex items-start gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Changement de mot de passe obligatoire</h2>
            <p className="text-sm text-slate-500 mt-1">
              Vous êtes connecté avec un mot de passe provisoire. Choisissez un nouveau mot de passe
              pour continuer.
            </p>
          </div>
        </div>

        <form
          onSubmit={e => void handleSubmit(e)}
          className="space-y-5 relative z-[120]"
          autoComplete="off"
          data-lpignore="true"
          data-1p-ignore="true"
          data-bwignore="true"
          data-form-type="other"
        >
          <PasswordField
            id="must-change-new-password"
            label="Nouveau mot de passe"
            value={password}
            onChange={setPassword}
            show={showPassword}
            onToggleShow={() => setShowPassword(v => !v)}
            autoFocus
          />
          <PasswordField
            id="must-change-confirm-password"
            label="Confirmer le mot de passe"
            value={confirm}
            onChange={setConfirm}
            show={showConfirm}
            onToggleShow={() => setShowConfirm(v => !v)}
          />
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">
              {error}
            </div>
          )}
          <Button type="submit" icon={loading ? Loader2 : KeyRound} className="w-full relative z-[130]" disabled={loading}>
            {loading ? 'Enregistrement…' : 'Enregistrer et continuer'}
          </Button>
        </form>
      </div>
    </div>
  )
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  show,
  onToggleShow,
  autoFocus,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  onToggleShow: () => void
  autoFocus?: boolean
}) {
  return (
    <div className="relative z-[120] space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          minLength={8}
          value={value}
          onChange={e => onChange(e.target.value)}
          autoFocus={autoFocus}
          autoComplete="new-password"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          data-bwignore="true"
          data-form-type="other"
          className={cn(
            'w-full px-4 py-2.5 pr-12 rounded-xl border border-slate-200 bg-white',
            'text-slate-900 placeholder:text-slate-400',
            'focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500',
            'transition-all duration-200 relative z-[1]',
          )}
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 z-[2] p-1 text-slate-400 hover:text-slate-700"
          aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          tabIndex={-1}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  )
}
