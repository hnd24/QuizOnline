import clsx from 'clsx'
import { ArrowLeft, Check, Clock, GraduationCap, ListChecks, Play, Settings2, Timer } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Card, DifficultyBadge, NumberField, Segmented, Switch } from '../components/ui'
import { PageLoader } from '../components/Loader'
import { useI18n } from '../i18n'
import { countByDifficulty, createAttempt, defaultConfig, formatDuration, plannedCount } from '../lib/session'
import { getQuiz, prefs, saveAttempt } from '../lib/storage'
import { DIFFICULTIES, type Difficulty, type Mode, type SessionConfig, type StoredQuiz } from '../types'

function loadSavedConfig(s: StoredQuiz): SessionConfig {
  const base = defaultConfig(s.quiz)
  try {
    const raw = prefs.get(`cfg.${s.id}`)
    if (raw) return { ...base, ...JSON.parse(raw), perLevel: { ...base.perLevel, ...JSON.parse(raw).perLevel } }
  } catch {
    /* ignore */
  }
  return base
}

export default function Setup() {
  const { quizId = '' } = useParams()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [stored, setStored] = useState<StoredQuiz | null | undefined>(undefined)
  const [cfg, setCfg] = useState<SessionConfig | null>(null)
  const [examMinutes, setExamMinutes] = useState(30)
  const [practiceMinutes, setPracticeMinutes] = useState(30)
  const [practiceTimed, setPracticeTimed] = useState(false)

  useEffect(() => {
    getQuiz(quizId).then((s) => {
      setStored(s ?? null)
      if (!s) return
      const c = loadSavedConfig(s)
      setCfg(c)
      const def = s.quiz.timeLimitMinutes ?? 30
      const savedMin = c.timeLimitSec ? Math.round(c.timeLimitSec / 60) : def
      setExamMinutes(c.mode === 'exam' ? savedMin : def)
      setPracticeMinutes(c.mode === 'practice' && c.timeLimitSec ? savedMin : def)
      setPracticeTimed(c.mode === 'practice' && !!c.timeLimitSec)
    })
  }, [quizId])

  const counts = useMemo(() => (stored ? countByDifficulty(stored.quiz.questions) : null), [stored])

  if (stored === undefined) return <PageLoader label={t('common.loading')} />
  if (stored === null || !cfg || !counts)
    return (
      <Card className="p-8 text-center">
        <p className="text-muted">{t('common.notFound')}</p>
        <Button className="mt-4" onClick={() => navigate('/')}>
          {t('common.goHome')}
        </Button>
      </Card>
    )

  const quiz = stored.quiz
  const update = (patch: Partial<SessionConfig>) => setCfg((c) => (c ? { ...c, ...patch } : c))
  const poolSize = cfg.difficulties.reduce((s, d) => s + counts[d], 0)
  const finalCfg: SessionConfig = {
    ...cfg,
    count: Math.min(cfg.count, poolSize),
    timeLimitSec: cfg.mode === 'exam' ? examMinutes * 60 : practiceTimed ? practiceMinutes * 60 : null,
    instantFeedback: cfg.mode === 'practice' && cfg.instantFeedback,
  }
  const n = plannedCount(quiz, finalCfg)

  const toggleLevel = (d: Difficulty) => {
    const has = cfg.difficulties.includes(d)
    const next = has ? cfg.difficulties.filter((x) => x !== d) : [...cfg.difficulties, d]
    const newPool = next.reduce((s, x) => s + counts[x], 0)
    // if the count was "all" for the previous pool, keep it "all" for the new pool
    const wasAll = cfg.count >= poolSize
    update({ difficulties: next, count: wasAll ? newPool : Math.min(cfg.count, newPool) })
  }

  const start = async () => {
    prefs.set(`cfg.${stored.id}`, JSON.stringify(finalCfg))
    const attempt = createAttempt(stored.id, quiz, finalCfg)
    await saveAttempt(attempt)
    navigate(`/attempt/${attempt.id}`, { replace: false })
  }

  const timeLabel = finalCfg.timeLimitSec ? t('common.minutes', { n: finalCfg.timeLimitSec / 60 }) : t('common.untimed')

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 md:pb-0">
      <div>
        <button
          onClick={() => navigate('/')}
          className="-ml-2 mb-2 inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg"
        >
          <ArrowLeft size={16} /> {t('common.back')}
        </button>
        <p className="text-sm font-semibold tracking-wide text-primary uppercase">{t('setup.title')}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-balance">{quiz.title}</h1>
        {quiz.description && <p className="mt-1 text-muted">{quiz.description}</p>}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {DIFFICULTIES.filter((d) => counts[d] > 0).map((d) => (
            <DifficultyBadge key={d} level={d} count={counts[d]} />
          ))}
        </div>
      </div>

      {/* Mode */}
      <Section icon={<GraduationCap size={20} />} title={t('setup.modeTitle')}>
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
          {(['exam', 'practice'] as Mode[]).map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={cfg.mode === m}
              onClick={() => update({ mode: m })}
              className={clsx(
                'relative rounded-2xl border-2 p-4 text-left transition-colors',
                cfg.mode === m ? 'border-primary bg-primary-soft' : 'border-border hover:border-border-strong',
              )}
            >
              <span className="flex items-center gap-2 font-semibold">
                {m === 'exam' ? <Timer size={20} /> : <ListChecks size={20} />}
                {t(`mode.${m}`)}
              </span>
              <span className="mt-1 block text-sm text-muted">{t(m === 'exam' ? 'setup.examDesc' : 'setup.practiceDesc')}</span>
              {cfg.mode === m && (
                <span className="absolute top-3 right-3 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-fg">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>
      </Section>

      {/* Time & feedback */}
      <Section icon={<Clock size={20} />} title={t('setup.timeTitle')}>
        {cfg.mode === 'exam' ? (
          <TimeRow minutes={examMinutes} setMinutes={setExamMinutes} defaultMinutes={quiz.timeLimitMinutes} />
        ) : (
          <div className="space-y-3">
            <Switch checked={practiceTimed} onChange={setPracticeTimed} label={t('setup.timeLimit')} />
            {practiceTimed && (
              <TimeRow minutes={practiceMinutes} setMinutes={setPracticeMinutes} defaultMinutes={quiz.timeLimitMinutes} />
            )}
            <div className="border-t border-border pt-3">
              <Switch
                checked={cfg.instantFeedback}
                onChange={(v) => update({ instantFeedback: v })}
                label={t('setup.instantFeedback')}
                description={t('setup.instantFeedbackDesc')}
              />
            </div>
          </div>
        )}
      </Section>

      {/* Selection */}
      <Section icon={<ListChecks size={20} />} title={t('setup.selectTitle')}>
        <Segmented
          value={cfg.selectionMode}
          onChange={(v) => update({ selectionMode: v })}
          options={[
            { value: 'random', label: t('setup.selRandom') },
            { value: 'perLevel', label: t('setup.selPerLevel') },
          ]}
        />

        {cfg.selectionMode === 'random' ? (
          <div className="mt-4 space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium text-muted">{t('setup.levelsInPool')}</p>
              <div className="flex flex-wrap gap-2">
                {DIFFICULTIES.map((d) => {
                  const on = cfg.difficulties.includes(d)
                  return (
                    <button
                      key={d}
                      role="checkbox"
                      aria-checked={on}
                      disabled={counts[d] === 0}
                      onClick={() => toggleLevel(d)}
                      className={clsx(
                        'inline-flex h-11 items-center gap-2 rounded-xl border-2 px-3.5 text-sm font-medium transition-colors disabled:opacity-40',
                        on ? 'border-primary bg-primary-soft text-primary-soft-fg' : 'border-border text-muted hover:border-border-strong',
                      )}
                    >
                      <span
                        className={clsx(
                          'flex h-5 w-5 items-center justify-center rounded-md border-2',
                          on ? 'border-primary bg-primary text-primary-fg' : 'border-border-strong',
                        )}
                      >
                        {on && <Check size={12} strokeWidth={3.5} />}
                      </span>
                      {t(`difficulty.${d}`)}
                      <span className="text-subtle">({counts[d]})</span>
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-muted">
                {t('setup.countLabel')} <span className="text-subtle">· {t('setup.available', { n: poolSize })}</span>
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <NumberField
                  label={t('setup.countLabel')}
                  value={Math.min(cfg.count, poolSize)}
                  min={poolSize ? 1 : 0}
                  max={poolSize}
                  onChange={(v) => update({ count: v })}
                />
                <div className="flex flex-wrap gap-1.5">
                  {[10, 20, 30, 50].filter((x) => x < poolSize).map((x) => (
                    <Button key={x} size="sm" variant={cfg.count === x ? 'soft' : 'ghost'} onClick={() => update({ count: x })}>
                      {x}
                    </Button>
                  ))}
                  <Button size="sm" variant={cfg.count >= poolSize ? 'soft' : 'ghost'} onClick={() => update({ count: poolSize })}>
                    {t('setup.all')} ({poolSize})
                  </Button>
                </div>
              </div>
              {poolSize > 1 && (
                <input
                  type="range"
                  min={1}
                  max={poolSize}
                  value={Math.min(cfg.count, poolSize)}
                  onChange={(e) => update({ count: Number(e.target.value) })}
                  aria-label={t('setup.countLabel')}
                  className="mt-4 w-full accent-[var(--primary)]"
                />
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted">{t('setup.perLevelHint')}</p>
            {DIFFICULTIES.map((d) => (
              <div key={d} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl bg-surface-2 px-3 py-2">
                <span className="flex items-center gap-2">
                  <DifficultyBadge level={d} />
                  <span className="text-sm text-subtle">{t('setup.available', { n: counts[d] })}</span>
                </span>
                <NumberField
                  label={t(`difficulty.${d}`)}
                  value={Math.min(cfg.perLevel[d], counts[d])}
                  min={0}
                  max={counts[d]}
                  onChange={(v) => update({ perLevel: { ...cfg.perLevel, [d]: v } })}
                />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Options */}
      <Section icon={<Settings2 size={20} />} title={t('setup.optionsTitle')}>
        <div className="space-y-2">
          <Switch checked={cfg.shuffleQuestions} onChange={(v) => update({ shuffleQuestions: v })} label={t('setup.shuffleQuestions')} />
          <Switch checked={cfg.shuffleOptions} onChange={(v) => update({ shuffleOptions: v })} label={t('setup.shuffleOptions')} />
        </div>
      </Section>

      {/* Start bar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-3 backdrop-blur-md md:static md:rounded-2xl md:border md:p-4 md:pb-4">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{t('setup.summary', { n, time: timeLabel })}</p>
            <p className="truncate text-muted">
              {t(`mode.${cfg.mode}`)}
              {finalCfg.timeLimitSec ? ` · ${formatDuration(finalCfg.timeLimitSec)}` : ''}
              {n === 0 && <span className="text-danger"> · {t('setup.noneSelected')}</span>}
            </p>
          </div>
          <Button variant="primary" size="lg" disabled={n === 0} onClick={start}>
            <Play size={18} />
            <span className="hidden sm:inline">{t('setup.start')}</span>
            <span className="sm:hidden">{t('home.start')}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <span className="text-primary">{icon}</span>
        {title}
      </h2>
      {children}
    </Card>
  )
}

function TimeRow({
  minutes,
  setMinutes,
  defaultMinutes,
}: {
  minutes: number
  setMinutes: (n: number) => void
  defaultMinutes?: number
}) {
  const { t } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-3">
      <NumberField label={t('setup.minutesLabel')} value={minutes} min={1} max={600} onChange={setMinutes} />
      <span className="text-sm text-muted">{t('setup.minutesLabel')}</span>
      <div className="flex flex-wrap gap-1.5">
        {[15, 30, 45, 60, 90].map((m) => (
          <Button key={m} size="sm" variant={minutes === m ? 'soft' : 'ghost'} onClick={() => setMinutes(m)}>
            {m}′
          </Button>
        ))}
      </div>
      {defaultMinutes && <p className="w-full text-sm text-subtle">{t('setup.defaultTime', { n: defaultMinutes })}</p>}
    </div>
  )
}
