import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <h2 className="font-serif text-lg font-semibold tracking-tight">{title}</h2>
      <p className="text-muted max-w-[42ch] text-note">{description}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}
