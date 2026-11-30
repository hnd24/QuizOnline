import clsx from 'clsx'
import { X } from 'lucide-react'
import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import type { Difficulty } from '../types'
import { useI18n } from '../i18n'

/* ---------------- Button ---------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-primary-fg hover:bg-primary-hover shadow-sm',
  secondary: 'bg-surface text-fg border border-border-strong hover:bg-surface-2',
  ghost: 'text-muted hover:text-fg hover:bg-surface-2',
  danger: 'bg-danger-soft text-danger border border-danger-border hover:brightness-95 dark:hover:brightness-125',
  soft: 'bg-primary-soft text-primary-soft-fg hover:brightness-95 dark:hover:brightness-125',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-[0.95rem] gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-xl',
  icon: 'h-10 w-10 rounded-xl',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={clsx(
        'inline-flex shrink-0 select-none items-center justify-center font-medium transition-[background-color,color,filter,box-shadow] disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    />
  )
})

/* ---------------- Card ---------------- */

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx('rounded-2xl border border-border bg-surface shadow-card', className)} {...rest} />
}

/* ---------------- Badges ---------------- */

const diffStyles: Record<Difficulty, string> = {
  easy: 'bg-easy-soft text-easy',
  medium: 'bg-medium-soft text-medium',
  hard: 'bg-hard-soft text-hard',
}

export function DifficultyBadge({ level, count, className }: { level: Difficulty; count?: number; className?: string }) {
  const { t } = useI18n()
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        diffStyles[level],
        className,
      )}
    >
      <DifficultyDots level={level} />
      {t(`difficulty.${level}`)}
      {count !== undefined && <span className="opacity-80">· {count}</span>}
    </span>
  )
}

/** Shape cue in addition to color: 1/2/3 bars. */
function DifficultyDots({ level }: { level: Difficulty }) {
  const n = level === 'easy' ? 1 : level === 'medium' ? 2 : 3
  return (
    <span className="inline-flex items-end gap-[2px]" aria-hidden>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={clsx('w-[3px] rounded-sm bg-current', i > n && 'opacity-25')}
          style={{ height: 4 + i * 2 }}
        />
      ))}
    </span>
  )
}

export function Badge({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-muted whitespace-nowrap',
        className,
      )}
      {...rest}
    />
  )
}

/* ---------------- Switch ---------------- */

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
}) {
  const id = useId()
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 py-1">
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted">{description}</span>}
      </span>
      <button
        id={id}
        role="switch"
        type="button"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative h-8 w-[3.25rem] shrink-0 rounded-full border transition-colors',
          checked ? 'border-primary bg-primary' : 'border-border-strong bg-surface-3',
        )}
      >
        <span
          className={clsx(
            'absolute top-[3px] left-[3px] h-6 w-6 rounded-full shadow transition-transform',
            checked ? 'translate-x-5 bg-primary-fg' : 'bg-surface',
          )}
        />
      </button>
    </label>
  )
}

/* ---------------- Segmented control ---------------- */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
}) {
  return (
    <div role="radiogroup" className={clsx('flex rounded-xl bg-surface-2 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            value === o.value ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Number stepper ---------------- */

export function NumberField({
  value,
  onChange,
  min = 0,
  max,
  label,
  className,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  label: string
  className?: string
}) {
  const clamp = (n: number) => Math.max(min, max !== undefined ? Math.min(max, n) : n)
  return (
    <div className={clsx('inline-flex h-11 items-stretch overflow-hidden rounded-xl border border-border-strong bg-surface', className)}>
      <button
        type="button"
        aria-label="−"
        className="w-11 shrink-0 text-lg text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        className="w-14 min-w-0 border-x border-border bg-transparent text-center font-semibold tabular-nums outline-none focus:bg-surface-2"
        value={Number.isFinite(value) ? value : ''}
        min={min}
        max={max}
        onChange={(e) => {
          const n = parseInt(e.target.value, 10)
          onChange(Number.isNaN(n) ? min : clamp(n))
        }}
      />
      <button
        type="button"
        aria-label="+"
        className="w-11 shrink-0 text-lg text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"
        disabled={max !== undefined && value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        +
      </button>
    </div>
  )
}

/* ---------------- Modal / bottom sheet ---------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  sheet = false,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  footer?: ReactNode
  /** on small screens slide up from the bottom */
  sheet?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const { t } = useI18n()

  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    requestAnimationFrame(() => ref.current?.focus())
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className={clsx('fixed inset-0 z-50 flex justify-center bg-black/45 backdrop-blur-[2px]', sheet ? 'items-end sm:items-center' : 'items-center p-4')}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={clsx(
          'flex max-h-[88dvh] w-full flex-col bg-surface shadow-2xl outline-none',
          sheet
            ? 'animate-sheet-up rounded-t-3xl sm:max-w-lg sm:animate-fade-in sm:rounded-2xl'
            : 'animate-fade-in max-w-md rounded-2xl',
        )}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <h2 id={titleId} className="text-lg font-semibold">
              {title}
            </h2>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('common.close')} className="-mr-2">
              <X size={20} />
            </Button>
          </div>
        )}
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="pb-safe flex flex-wrap justify-end gap-2 border-t border-border px-5 pt-3 sm:pb-3">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: ReactNode
  message?: ReactNode
  confirmLabel?: ReactNode
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button onClick={onCancel}>{t('common.cancel')}</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel ?? t('common.confirm')}
          </Button>
        </>
      }
    >
      <div className="text-muted">{message}</div>
    </Modal>
  )
}

/* ---------------- Section title ---------------- */

export function SectionTitle({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-fg">
      {icon && <span className="text-primary">{icon}</span>}
      {children}
    </h2>
  )
}
