import type { ReactNode } from 'react'

export interface MetricCardProps {
  label: string
  value: string | number
  icon?: ReactNode
  iconTone?: 'purple' | 'blue' | 'blueDanger' | 'teal' | 'amber' | 'red'
  helper?: string
  change?: string
  positive?: boolean
  className?: string
}

export function MetricCard({
  label,
  value,
  icon,
  iconTone = 'purple',
  helper,
  change,
  positive = true,
  className,
}: MetricCardProps) {
  return (
    <div className={`metric-card ${className ?? ''}`.trim()}>
      {icon && (
        <span className={`metric-card__icon metric-card__icon--${iconTone}`} aria-hidden="true">
          {icon}
        </span>
      )}
      <div className="metric-card__label">{label}</div>
      <div className="metric-card__value">{value}</div>
      {helper && <div className="metric-card__helper">{helper}</div>}
      {change && (
        <div className={`metric-card__change ${positive ? 'positive' : 'negative'}`}>
          {change}
        </div>
      )}
    </div>
  )
}
