'use client'

import type { ButtonHTMLAttributes } from 'react'
import { cn } from './cn'

type ButtonVariant = 'primary' | 'secondary' | 'ghost'

/** Die Primäraktion ist Tinte auf Papier, nicht Farbe. */
const variantStyles: Record<ButtonVariant, string> = {
  primary: 'border-ink bg-ink text-paper-raised hover:bg-black',
  secondary: 'border-rule-strong bg-paper-raised text-ink-soft hover:border-muted hover:text-ink',
  ghost: 'border-transparent bg-transparent text-muted hover:bg-ink/5 hover:text-ink-soft',
}

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  variant?: ButtonVariant
}

export function Button({ variant = 'secondary', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center gap-2 rounded-control border px-3.5 py-1.5 text-control font-semibold transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        'disabled:cursor-not-allowed disabled:opacity-35',
        variantStyles[variant],
      )}
      {...props}
    />
  )
}
