import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

interface ToastItem {
  id: number
  message: string
  type: 'info' | 'success' | 'error'
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastItem['type']) => void
}

const noop = () => {}

const ToastContext = createContext<ToastContextValue>({ showToast: noop })

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = nextId.current++
    setToasts((prev) => [...prev, { id, message, type }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4500)
  }, [])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-container" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.type}`}
            role={t.type === 'error' ? 'alert' : 'status'}
          >
            {t.type === 'success' && <CheckCircle2 aria-hidden="true" />}
            {t.type === 'error' && <AlertCircle aria-hidden="true" />}
            {t.type === 'info' && <Info aria-hidden="true" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
