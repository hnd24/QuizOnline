import clsx from 'clsx'
import { Check, CheckCircle2, Flag, Lightbulb, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import type { Question } from '../types'
import { Markdown } from './Markdown'
import { DifficultyBadge } from './ui'

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Display labels for the correct answers, based on on-screen order. */
export function useAnswerLabel() {
  const { t } = useI18n()
  return (q: Question, ids: string[] | undefined) => {
    if (!ids || ids.length === 0) return t('result.none')
    if (q.type === 'true_false') return ids.map((id) => t(id === 'true' ? 'tf.true' : 'tf.false')).join(', ')
    return q.options
      .map((o, i) => (ids.includes(o.id) ? LETTERS[i] : null))
      .filter(Boolean)
      .join(', ')
  }
}

export function QuestionCard({
  question: q,
  number,
  selected,
  onSelect,
  revealed,
  flagged,
  onToggleFlag,
  footer,
  compact,
}: {
  question: Question
  number: number
  selected: string[] | undefined
  onSelect?: (optionId: string) => void
  /** show correct / wrong marks */
  revealed: boolean
  flagged?: boolean
  onToggleFlag?: () => void
  footer?: ReactNode
  compact?: boolean
}) {
  const { t } = useI18n()
  const isMulti = q.type === 'multiple'
  const disabled = !onSelect || revealed

  return (
    <article className={clsx('rounded-2xl border border-border bg-surface shadow-card', compact ? 'p-4 sm:p-5' : 'p-4 sm:p-6')}>
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-primary">{t('take.question', { n: number })}</span>
        <DifficultyBadge level={q.difficulty} />
        <span className="text-xs font-medium text-subtle">{t(`qtype.${q.type}`)}</span>
        {onToggleFlag ? (
          <button
            type="button"
            onClick={onToggleFlag}
            aria-pressed={!!flagged}
            className={clsx(
              'ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors',
              flagged ? 'bg-warning-soft text-warning' : 'text-muted hover:bg-surface-2 hover:text-fg',
            )}
          >
            <Flag size={16} fill={flagged ? 'currentColor' : 'none'} />
            <span className="hidden sm:inline">{flagged ? t('take.unflag') : t('take.flag')}</span>
          </button>
        ) : (
          flagged && (
            <span className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-warning">
              <Flag size={14} fill="currentColor" /> {t('take.legendFlagged')}
            </span>
          )
        )}
      </header>

      <Markdown className={clsx('text-fg', compact ? 'text-base' : 'text-[1.05rem] sm:text-lg')}>{q.question}</Markdown>
      {q.image && (
        <img
          src={q.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="mt-3 max-h-80 max-w-full rounded-xl border border-border bg-white object-contain"
        />
      )}

      <div
        role={isMulti ? 'group' : 'radiogroup'}
        aria-label={t(`qtype.${q.type}`)}
        className={clsx('mt-4 grid gap-2.5', q.type === 'true_false' && 'sm:grid-cols-2')}
      >
        {q.options.map((o, i) => {
          const isSel = !!selected?.includes(o.id)
          const isAns = q.answer.includes(o.id)
          const state = revealed ? (isAns ? 'correct' : isSel ? 'wrong' : 'dim') : isSel ? 'selected' : 'idle'
          const label = q.type === 'true_false' ? t(o.id === 'true' ? 'tf.true' : 'tf.false') : null
          return (
            <button
              key={o.id}
              type="button"
              role={isMulti ? 'checkbox' : 'radio'}
              aria-checked={isSel}
              disabled={disabled}
              onClick={() => onSelect?.(o.id)}
              className={clsx(
                'group flex w-full items-start gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition-[border-color,background-color] disabled:cursor-default',
                state === 'idle' && 'border-border bg-surface enabled:hover:border-border-strong enabled:hover:bg-surface-2',
                state === 'selected' && 'border-primary bg-primary-soft',
                state === 'correct' && 'border-success-border bg-success-soft',
                state === 'wrong' && 'border-danger-border bg-danger-soft',
                state === 'dim' && 'border-border bg-surface opacity-75',
              )}
            >
              <Indicator multi={isMulti} letter={label ? null : LETTERS[i]} state={state} isSel={isSel} />
              <span className="min-w-0 flex-1 pt-[3px]">
                {label ? <span className="font-medium">{label}</span> : <Markdown inline>{o.text}</Markdown>}
              </span>
              {revealed && isAns && <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-success" aria-label={t('take.legendCorrect')} />}
              {revealed && isSel && !isAns && <XCircle size={22} className="mt-0.5 shrink-0 text-danger" aria-label={t('take.legendWrong')} />}
            </button>
          )
        })}
      </div>

      {footer}
    </article>
  )
}

function Indicator({
  multi,
  letter,
  state,
  isSel,
}: {
  multi: boolean
  letter: string | null
  state: 'idle' | 'selected' | 'correct' | 'wrong' | 'dim'
  isSel: boolean
}) {
  const filled = state === 'selected' || (isSel && (state === 'correct' || state === 'wrong'))
  return (
    <span
      aria-hidden
      className={clsx(
        'flex h-7 w-7 shrink-0 items-center justify-center border-2 text-sm font-bold transition-colors',
        multi ? 'rounded-lg' : 'rounded-full',
        !filled && 'border-border-strong text-muted',
        filled && state === 'selected' && 'border-primary bg-primary text-primary-fg',
        filled && state === 'correct' && 'border-success bg-success text-surface',
        filled && state === 'wrong' && 'border-danger bg-danger text-surface',
        !filled && state === 'correct' && 'border-success text-success',
      )}
    >
      {letter ?? (filled ? <Check size={14} strokeWidth={3.5} /> : null)}
    </span>
  )
}

export function Explanation({ q, correct, showVerdict = true }: { q: Question; correct?: boolean; showVerdict?: boolean }) {
  const { t } = useI18n()
  const label = useAnswerLabel()
  return (
    <div className="animate-fade-in mt-4 space-y-3">
      {showVerdict && correct !== undefined && (
        <div
          role="status"
          className={clsx(
            'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-3 font-semibold',
            correct ? 'border-success-border bg-success-soft text-success' : 'border-danger-border bg-danger-soft text-danger',
          )}
        >
          <span className="inline-flex items-center gap-2">
            {correct ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
            {correct ? t('take.correct') : t('take.wrong')}
          </span>
          {!correct && <span className="font-medium text-fg">{t('take.correctAnswerIs', { a: label(q, q.answer) })}</span>}
        </div>
      )}
      <div className="rounded-xl border border-border bg-surface-2 px-4 py-3">
        <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-primary">
          <Lightbulb size={16} />
          {t('take.explanation')}
        </p>
        {q.explanation ? (
          <Markdown className="text-[0.95rem] text-fg">{q.explanation}</Markdown>
        ) : (
          <p className="text-sm text-muted italic">{t('take.noExplanation')}</p>
        )}
      </div>
    </div>
  )
}
