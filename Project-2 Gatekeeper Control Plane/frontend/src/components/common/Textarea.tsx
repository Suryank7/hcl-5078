import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  helper?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, helper, id, className, ...rest },
  ref,
) {
  const generatedId = useId()
  const textareaId = id ?? generatedId
  const errorId = `${textareaId}-error`
  const helperId = `${textareaId}-helper`
  const describedBy = [error ? errorId : null, helper ? helperId : null, rest['aria-describedby']]
    .filter(Boolean)
    .join(' ') || undefined

  return (
    <div className="form-field">
      <label className="form-field__label" htmlFor={textareaId}>
        {label}
      </label>
      <textarea
        {...rest}
        ref={ref}
        id={textareaId}
        className={`form-field__input ${className ?? ''}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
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
