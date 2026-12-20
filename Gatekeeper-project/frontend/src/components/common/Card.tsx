import type { HTMLAttributes, ReactNode } from 'react'

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
  compact?: boolean
  flush?: boolean
}

export function Card({
  title,
  subtitle,
  actions,
  children,
  className,
  compact,
  flush,
  ...rest
}: CardProps) {
  const classes = [
    'card',
    compact ? 'card--compact' : '',
    flush ? 'card--flush' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section className={classes} {...rest}>
      {(title || subtitle || actions) && (
        <div className="card-header">
          <div className="card-header__text">
            {title && <h2 className="card-header__title">{title}</h2>}
            {subtitle && <p className="card-header__subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="card-header__actions">{actions}</div>}
        </div>
      )}
      <div className="card-body">{children}</div>
    </section>
  )
}
