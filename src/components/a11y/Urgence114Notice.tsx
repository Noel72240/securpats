/** Information 114 — urgences accessibles (sourds, malentendants, sourdaveugles, aphasiques). */
export function Urgence114Notice({ className = '' }: { className?: string }) {
  return (
    <aside
      className={`rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 ${className}`}
      role="note"
      aria-label="Information urgence 114"
    >
      <p className="font-semibold">Urgences accessibles — 114</p>
      <p className="mt-1 leading-relaxed">
        Vous êtes sourd, malentendant, sourdaveugle ou aphasique et vous avez besoin de contacter les
        services d&apos;urgence ? Le 114 est accessible gratuitement, 24 h/24 et 7 j/7, notamment par
        SMS, application ou Internet.{' '}
        <a
          href="https://www.urgence114.fr/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-medium text-sky-900"
        >
          www.urgence114.fr
        </a>
      </p>
      <p className="mt-2 text-xs text-sky-800">
        SécurPats ne remplace pas les services d&apos;urgence. En cas de danger immédiat pour une
        personne, contactez le 15, le 18, le 112 ou le 114.
      </p>
    </aside>
  )
}
