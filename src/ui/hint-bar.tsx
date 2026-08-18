import type { AriaRole, ReactNode } from 'react'

type HintBarProps = {
  children: ReactNode
  /** `status` sagt den Hinweis an. Wo viele Streifen zugleich stehen, ist das zu laut. */
  role?: AriaRole
}

/** Der gelbe Streifen der Korrekturfahne: erklärt eine Sperre oder warnt vor veraltetem Text. */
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
