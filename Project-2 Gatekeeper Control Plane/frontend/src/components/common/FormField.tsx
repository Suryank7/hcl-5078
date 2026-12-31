import type { ReactNode } from 'react'

interface FormFieldProps {
  children: ReactNode
  className?: string
}

export function FormField({ children, className }: FormFieldProps) {
  return <div className={`form-field-group ${className ?? ''}`.trim()}>{children}</div>
}
