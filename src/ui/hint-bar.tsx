import type { ReactNode } from 'react'

type HintBarProps = {
  children: ReactNode
  /**
   * `status` sagt den Hinweis beiläufig an und ist der Regelfall — auch dort, wo viele
   * Streifen zugleich stehen. `alert` unterbricht: das ist einer Antwort auf eine gerade
   * getätigte Eingabe vorbehalten, wo der Redakteur auf die Meldung wartet.
   */
  role?: 'status' | 'alert'
}

/**
 * Der gelbe Streifen der Korrekturfahne: erklärt eine Sperre, warnt vor veraltetem Text oder
 * berichtet, was mit einer Eingabe geschehen ist.
 */
export function HintBar({ children, role = 'status' }: HintBarProps) {
  return (
    <div
      role={role}
      className="border-stale-rule bg-stale-tint text-stale rounded-control text-label flex items-start gap-2 border px-2.5 py-1.5"
    >
      {children}
    </div>
  )
}
