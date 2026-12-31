import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

export interface TimeRangeOption {
  value: string
  label: string
}

interface TimeRangeMenuProps {
  label: string
  value: string
  options: TimeRangeOption[]
  onChange: (value: string) => void
  className?: string
}

export function TimeRangeMenu({
  label,
  value,
  options,
  onChange,
  className,
}: TimeRangeMenuProps) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const selected = options.find((o) => o.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className={`form-field time-range-menu ${className ?? ''}`.trim()} ref={rootRef}>
      <label className="form-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="time-range-menu__control">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className="form-field__input time-range-menu__trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setOpen(true)
            }
          }}
        >
          <span>{selected?.label}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>
        {open && (
          <ul className="time-range-menu__list" role="listbox" aria-label={label}>
            {options.map((option) => (
              <li key={option.value} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={`time-range-menu__option ${
                    option.value === value ? 'is-selected' : ''
                  }`}
                  onClick={() => {
                    onChange(option.value)
                    setOpen(false)
                    triggerRef.current?.focus()
                  }}
                >
                  <span>{option.label}</span>
                  {option.value === value && <Check size={14} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
