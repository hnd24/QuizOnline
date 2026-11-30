import clsx from 'clsx'

const BUBBLES = [
  { l: 'A', c: 'bg-primary text-primary-fg' },
  { l: 'B', c: 'bg-easy text-surface' },
  { l: 'C', c: 'bg-medium text-surface' },
  { l: 'D', c: 'bg-hard text-surface' },
]

/** Playful loader: four answer bubbles hopping in turn (1.2 s cycle). */
export function Loader({ label, className, size = 'md' }: { label?: string; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div role="status" aria-live="polite" className={clsx('flex flex-col items-center gap-4', className)}>
      <div className={clsx('flex items-end', size === 'sm' ? 'h-10 gap-1.5' : 'h-12 gap-2.5')} aria-hidden>
        {BUBBLES.map((b, i) => (
          <span
            key={b.l}
            className={clsx(
              'animate-bubble flex items-center justify-center rounded-xl font-bold shadow-sm',
              size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm',
              b.c,
            )}
            style={{ animationDelay: `${i * 0.12}s` }}
          >
            {b.l}
          </span>
        ))}
      </div>
      {label && <p className="text-sm text-muted">{label}</p>}
    </div>
  )
}

export function PageLoader({ label }: { label?: string }) {
  return <Loader label={label} className="py-24" />
}
