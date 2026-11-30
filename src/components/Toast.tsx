import clsx from 'clsx'
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

type Kind = 'success' | 'info' | 'warning'
interface ToastItem {
  id: number
  kind: Kind
  message: ReactNode
}

const ToastContext = createContext<(message: ReactNode, kind?: Kind) => void>(() => {})

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const push = useCallback((message: ReactNode, kind: Kind = 'success') => {
    const id = nextId++
    setItems((s) => [...s, { id, kind, message }])
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), 4000)
  }, [])

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3 sm:top-auto sm:bottom-5"
      >
        {items.map((i) => (
          <div
            key={i.id}
            className={clsx(
              'animate-fade-in pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg',
              i.kind === 'success' && 'border-success-border bg-success-soft text-success',
              i.kind === 'info' && 'border-border bg-surface text-fg',
              i.kind === 'warning' && 'border-warning-border bg-warning-soft text-warning',
            )}
          >
            {i.kind === 'success' ? (
              <CheckCircle2 size={18} className="mt-px shrink-0" />
            ) : i.kind === 'warning' ? (
              <TriangleAlert size={18} className="mt-px shrink-0" />
            ) : (
              <Info size={18} className="mt-px shrink-0" />
            )}
            <span className="line-clamp-2">{i.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
