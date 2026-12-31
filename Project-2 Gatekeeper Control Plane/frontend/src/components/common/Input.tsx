import { forwardRef, useId, type InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  helper?: string
  showLabel?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, helper, showLabel = true, id, className, ...rest },
  ref,
) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const helperId = `${inputId}-helper`
  const describedBy = [error ? errorId : null, helper ? helperId : null, rest['aria-describedby']]
    .filter(Boolean)
    .join(' ') || undefined

  return (
    <div className="form-field">
      {showLabel && (
        <label className="form-field__label" htmlFor={inputId}>
          {label}
        </label>
      )}
      <div className="form-field__input-wrapper">
        <input
          {...rest}
          ref={ref}
          id={inputId}
          className={`form-field__input ${className ?? ''}`.trim()}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
      </div>
      {helper && (
        <p className="form-field__helper" id={helperId}>
          {helper}
        </p>
      )}
      {error && (
        <p className="form-field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
})
