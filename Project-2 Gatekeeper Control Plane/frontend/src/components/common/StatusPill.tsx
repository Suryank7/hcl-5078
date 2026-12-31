import type { ReactNode } from 'react'

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

interface StatusPillProps {
  tone?: Tone
  children: ReactNode
  className?: string
  caps?: boolean
  small?: boolean
}

const toneClass: Record<Tone, string> = {
  success: 'pill pill-success',
  warning: 'pill pill-warning',
  danger: 'pill pill-danger',
  info: 'pill pill-info',
  neutral: 'pill pill-neutral',
}

export function StatusPill({ tone = 'neutral', children, className, caps, small }: StatusPillProps) {
  const classes = [toneClass[tone], caps ? 'pill--caps' : '', small ? 'pill--sm' : '', className ?? '']
    .filter(Boolean)
    .join(' ')
  return <span className={classes}>{children}</span>
}
