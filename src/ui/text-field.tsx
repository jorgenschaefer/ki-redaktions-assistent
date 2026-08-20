'use client'

import type { InputHTMLAttributes } from 'react'
import { useId } from 'react'
import { cn } from './cn'

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'id'> & {
  label: string
  error?: string
}

/** Beschriftung, Feld und Meldung hängen über eine Kennung zusammen, die hier entsteht. */
export function TextField({ label, error, ...props }: TextFieldProps) {
  const fieldId = useId()
  const errorId = `${fieldId}-error`

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={fieldId}
        className="text-muted text-label font-semibold tracking-wider uppercase"
      >
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'border-rule bg-paper text-ink rounded-control border px-2.5 py-1.5 text-note',
          'placeholder:text-muted focus:border-rule-strong focus:bg-paper-raised focus:outline-none',
          error && 'border-deletion',
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-deletion text-label">
          {error}
        </p>
      ) : null}
    </div>
  )
}
