import clsx from 'clsx'
import { ClipboardPaste, FileUp, TriangleAlert, Upload, XCircle } from 'lucide-react'
import { useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { parseQuizText, type ParseIssue } from '../lib/parseQuiz'
import { addQuiz, copyText } from '../lib/quizzes'
import { Button, Card } from './ui'
import { useToast } from './Toast'

interface Report {
  source: string
  errors: ParseIssue[]
  warnings: ParseIssue[]
}

export default function ImportPanel({ onImported }: { onImported: () => void }) {
  const { t, tx } = useI18n()
  const toast = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [showPaste, setShowPaste] = useState(false)
  const [pasted, setPasted] = useState('')
  const [reports, setReports] = useState<Report[]>([])

  const issueText = (i: ParseIssue) => tx(`parse.${i.code}`, { ...i.params, q: i.q ?? '' })

  async function importText(text: string, source: string): Promise<boolean> {
    const r = parseQuizText(text)
    if (r.quiz) {
      await addQuiz(r.quiz)
      toast(t('import.success', { title: r.quiz.title, n: r.quiz.questions.length }))
      if (r.warnings.length) setReports((s) => [...s, { source, errors: [], warnings: r.warnings }])
      return true
    }
    setReports((s) => [...s, { source, errors: r.errors, warnings: r.warnings }])
    return false
  }

  async function handleFiles(files: FileList | File[]) {
    setReports([])
    let any = false
    for (const f of Array.from(files)) {
      const text = await f.text()
      if (await importText(text, f.name)) any = true
    }
    if (any) onImported()
  }

  async function handlePaste() {
    setReports([])
    if (await importText(pasted, t('import.paste'))) {
      setPasted('')
      setShowPaste(false)
      onImported()
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files)
        }}
        className={clsx(
          'flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors sm:py-8',
          dragging ? 'border-primary bg-primary-soft' : 'border-border-strong',
        )}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Upload size={24} />
        </span>
        <p className="hidden font-medium sm:block">{t('import.drop')}</p>
        <p className="hidden text-sm text-subtle sm:block">{t('import.or')}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={() => inputRef.current?.click()}>
            <FileUp size={18} />
            {t('import.choose')}
          </Button>
          <Button onClick={() => setShowPaste((v) => !v)} aria-expanded={showPaste}>
            <ClipboardPaste size={18} />
            {t('import.paste')}
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json,text/plain"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {showPaste && (
        <div className="animate-fade-in mt-4 space-y-3">
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={t('import.pastePlaceholder')}
            rows={8}
            spellCheck={false}
            className="w-full resize-y rounded-xl border border-border-strong bg-surface-2 p-3 font-mono text-sm outline-none focus:border-primary"
          />
          <div className="flex justify-end">
            <Button variant="primary" disabled={!pasted.trim()} onClick={handlePaste}>
              {t('import.importBtn')}
            </Button>
          </div>
        </div>
      )}

      {reports.map((r, idx) => (
        <div
          key={idx}
          className={clsx(
            'animate-fade-in mt-4 rounded-xl border p-4 text-sm',
            r.errors.length ? 'border-danger-border bg-danger-soft' : 'border-warning-border bg-warning-soft',
          )}
        >
          {r.errors.length > 0 ? (
            <>
              <p className="flex items-center gap-2 font-semibold text-danger">
                <XCircle size={18} />
                {t('import.failed', { file: r.source })}
              </p>
              <p className="mt-1 text-fg">{t('import.errorsTitle')}</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-fg">
                {r.errors.map((e, i) => (
                  <li key={i}>{issueText(e)}</li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-muted">{t('import.tip')}</p>
                <Button
                  size="sm"
                  onClick={async () => {
                    await copyText(r.errors.map(issueText).join('\n'))
                    toast(t('common.copied'), 'info')
                  }}
                >
                  {t('import.copyErrors')}
                </Button>
              </div>
            </>
          ) : (
            <details>
              <summary className="flex cursor-pointer items-center gap-2 font-semibold text-warning">
                <TriangleAlert size={18} />
                {r.source}: {t('import.warnings', { n: r.warnings.length })}
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-fg">
                {r.warnings.map((w, i) => (
                  <li key={i}>{issueText(w)}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </Card>
  )
}
