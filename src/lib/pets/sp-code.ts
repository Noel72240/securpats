/** Génère un code SP-XX local (mode démo). En prod, le trigger SQL assigne le code. */
export function nextLocalSpCode(existing: Array<{ spCode?: string | null }>): string {
  let max = 0
  for (const p of existing) {
    const m = String(p.spCode || '').match(/^SP-(\d+)$/i)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `SP-${String(max + 1).padStart(2, '0')}`
}
