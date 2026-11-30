import clsx from 'clsx'
import { Check, Copy, Download, FileJson, Info, Library, Sparkles, Upload } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Markdown } from '../components/Markdown'
import { QuestionCard } from '../components/QuestionCard'
import { useToast } from '../components/Toast'
import { Button, Card, DifficultyBadge, NumberField, Segmented } from '../components/ui'
import { useI18n, type Lang } from '../i18n'
import { parseQuiz } from '../lib/parseQuiz'
import { copyText, downloadText, TEMPLATE_JSON } from '../lib/quizzes'
import { DIFFICULTIES, type Difficulty, type QuestionType } from '../types'

const TYPES: QuestionType[] = ['single', 'multiple', 'true_false']

interface PromptInput {
  topic: string
  perLevel: Record<Difficulty, number>
  types: QuestionType[]
  contentLang: Lang
  time: number
  extra: string
}

function buildPrompt(lang: Lang, p: PromptInput): string {
  const n = p.perLevel.easy + p.perLevel.medium + p.perLevel.hard
  const topic = p.topic.trim() || (lang === 'vi' ? '[ĐIỀN CHỦ ĐỀ]' : '[YOUR TOPIC]')
  const types = p.types.map((x) => `"${x}"`).join(', ')
  const extra = p.extra.trim()
  if (lang === 'vi') {
    const cl = p.contentLang === 'vi' ? 'Tiếng Việt ("language": "vi")' : 'Tiếng Anh ("language": "en")'
    return `Bạn là chuyên gia ra đề thi trắc nghiệm. Hãy tạo một đề thi về chủ đề: "${topic}".

YÊU CẦU NỘI DUNG
- Tổng cộng ${n} câu hỏi: ${p.perLevel.easy} câu "easy" (cơ bản), ${p.perLevel.medium} câu "medium" (trung bình), ${p.perLevel.hard} câu "hard" (khó).
- Chỉ dùng các loại câu hỏi: ${types}.
- Ngôn ngữ của đề: ${cl}.
- "timeLimitMinutes": ${p.time}.
- Câu "single" và "multiple" có 4 lựa chọn, id là "A", "B", "C", "D". Đáp án đúng phân bố ngẫu nhiên, không theo quy luật.
- Mỗi câu đều có "explanation" giải thích ngắn gọn vì sao đáp án đúng (và vì sao các lựa chọn khác sai nếu cần).
- Nội dung chính xác, rõ ràng, không mơ hồ, không trùng lặp; câu khó cần tư duy/vận dụng chứ không chỉ học thuộc.${extra ? `\n- ${extra}` : ''}

ĐỊNH DẠNG ĐẦU RA (BẮT BUỘC)
- Chỉ trả về DUY NHẤT một khối JSON hợp lệ, không thêm lời dẫn hay giải thích bên ngoài JSON.
- Tuân thủ đúng cấu trúc của file mẫu bên dưới (cũng là file quiz-template.json nếu được đính kèm).
- "type": "single" | "multiple" | "true_false"; "difficulty": "easy" | "medium" | "hard".
- single: "answer": "B" · multiple: "answer": ["A", "C"] · true_false: "answer": true hoặc false và KHÔNG có "options".
- Được dùng Markdown, khối code \`\`\`ngôn-ngữ, công thức LaTeX ($...$ hoặc $$...$$) và trường "image" (URL ảnh, tùy chọn).
- Trong chuỗi JSON, dấu \\ phải viết thành \\\\ (ví dụ "$\\\\frac{1}{2}$") và xuống dòng viết là \\n.
- "id" của câu hỏi là duy nhất: "q1", "q2", …

FILE MẪU
\`\`\`json
${TEMPLATE_JSON}
\`\`\``
  }
  const cl = p.contentLang === 'vi' ? 'Vietnamese ("language": "vi")' : 'English ("language": "en")'
  return `You are an expert exam writer. Create a multiple-choice quiz about: "${topic}".

CONTENT REQUIREMENTS
- ${n} questions in total: ${p.perLevel.easy} "easy", ${p.perLevel.medium} "medium" and ${p.perLevel.hard} "hard".
- Only use these question types: ${types}.
- Quiz language: ${cl}.
- "timeLimitMinutes": ${p.time}.
- "single" and "multiple" questions have 4 options with ids "A", "B", "C", "D". Distribute correct answers randomly.
- Every question has an "explanation" that briefly explains why the answer is correct (and why the others are wrong when useful).
- Content must be accurate, unambiguous and non-repetitive; hard questions should require reasoning, not just recall.${extra ? `\n- ${extra}` : ''}

OUTPUT FORMAT (MANDATORY)
- Return ONLY one valid JSON block, with no text before or after it.
- Follow exactly the structure of the template below (also attached as quiz-template.json if provided).
- "type": "single" | "multiple" | "true_false"; "difficulty": "easy" | "medium" | "hard".
- single: "answer": "B" · multiple: "answer": ["A", "C"] · true_false: "answer": true or false, with NO "options".
- You may use Markdown, \`\`\`language code blocks, LaTeX math ($...$ or $$...$$) and an optional "image" field (URL).
- Inside JSON strings a backslash must be escaped as \\\\ (e.g. "$\\\\frac{1}{2}$") and line breaks written as \\n.
- Question "id"s are unique: "q1", "q2", …

TEMPLATE
\`\`\`json
${TEMPLATE_JSON}
\`\`\``
}

const FIELDS: { name: string; required: boolean; key: string; indent?: boolean }[] = [
  { name: 'title', required: true, key: 'title' },
  { name: 'description', required: false, key: 'description' },
  { name: 'subject', required: false, key: 'subject' },
  { name: 'language', required: false, key: 'language' },
  { name: 'timeLimitMinutes', required: false, key: 'timeLimitMinutes' },
  { name: 'questions', required: true, key: 'questions' },
  { name: 'id', required: true, key: 'id', indent: true },
  { name: 'type', required: true, key: 'type', indent: true },
  { name: 'difficulty', required: true, key: 'difficulty', indent: true },
  { name: 'question', required: true, key: 'question', indent: true },
  { name: 'options', required: true, key: 'options', indent: true },
  { name: 'answer', required: true, key: 'answer', indent: true },
  { name: 'explanation', required: false, key: 'explanation', indent: true },
  { name: 'image', required: false, key: 'image', indent: true },
  { name: 'tags', required: false, key: 'tags', indent: true },
]

export default function Guide() {
  const { t, tx, lang } = useI18n()
  const toast = useToast()
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const [input, setInput] = useState<PromptInput>({
    topic: '',
    perLevel: { easy: 6, medium: 10, hard: 4 },
    types: [...TYPES],
    contentLang: lang,
    time: 30,
    extra: '',
  })
  const prompt = useMemo(() => buildPrompt(lang, input), [lang, input])
  const total = input.perLevel.easy + input.perLevel.medium + input.perLevel.hard
  const preview = useMemo(() => parseQuiz(JSON.parse(TEMPLATE_JSON)).quiz?.questions[1], [])

  const set = (patch: Partial<PromptInput>) => setInput((s) => ({ ...s, ...patch }))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
          <Sparkles className="text-primary" />
          {t('guide.title')}
        </h1>
        <p className="mt-2 text-muted">{t('guide.intro')}</p>
      </header>

      {/* Step 1 */}
      <Step title={t('guide.s1')} icon={<FileJson size={20} />}>
        <p className="text-muted">{t('guide.s1Desc')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => downloadText('quiz-template.json', TEMPLATE_JSON)}>
            <Download size={18} />
            {t('guide.downloadTemplate')}
          </Button>
        </div>
        <details className="mt-3 rounded-xl border border-border">
          <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium text-muted hover:text-fg">quiz-template.json</summary>
          <Markdown className="border-t border-border p-2 text-sm">{'```json\n' + TEMPLATE_JSON + '\n```'}</Markdown>
        </details>
      </Step>

      {/* Step 2 */}
      <Step title={t('guide.s2')} icon={<Sparkles size={20} />}>
        <p className="text-muted">{t('guide.s2Desc')}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={t('guide.topic')} className="sm:col-span-2">
            <input
              value={input.topic}
              onChange={(e) => set({ topic: e.target.value })}
              placeholder={t('guide.topicPlaceholder')}
              className="h-11 w-full rounded-xl border border-border-strong bg-surface px-3 outline-none focus:border-primary"
            />
          </Field>
          <Field label={`${t('guide.count')}: ${total}`} className="sm:col-span-2">
            <div className="flex flex-wrap gap-3">
              {DIFFICULTIES.map((d) => (
                <div key={d} className="flex items-center gap-2">
                  <DifficultyBadge level={d} />
                  <NumberField
                    label={t(`difficulty.${d}`)}
                    value={input.perLevel[d]}
                    min={0}
                    max={200}
                    onChange={(v) => set({ perLevel: { ...input.perLevel, [d]: v } })}
                  />
                </div>
              ))}
            </div>
          </Field>
          <Field label={t('guide.types')} className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {TYPES.map((ty) => {
                const on = input.types.includes(ty)
                return (
                  <button
                    key={ty}
                    role="checkbox"
                    aria-checked={on}
                    onClick={() =>
                      set({ types: on ? (input.types.length > 1 ? input.types.filter((x) => x !== ty) : input.types) : [...input.types, ty] })
                    }
                    className={clsx(
                      'inline-flex h-10 items-center gap-2 rounded-xl border-2 px-3 text-sm font-medium',
                      on ? 'border-primary bg-primary-soft text-primary-soft-fg' : 'border-border text-muted',
                    )}
                  >
                    {on && <Check size={14} strokeWidth={3} />}
                    {t(`qtype.${ty}`)}
                  </button>
                )
              })}
            </div>
          </Field>
          <Field label={t('guide.contentLang')}>
            <Segmented
              value={input.contentLang}
              onChange={(v) => set({ contentLang: v })}
              options={[
                { value: 'vi', label: t('guide.langVi') },
                { value: 'en', label: t('guide.langEn') },
              ]}
            />
          </Field>
          <Field label={t('guide.time')}>
            <NumberField label={t('guide.time')} value={input.time} min={1} max={600} onChange={(v) => set({ time: v })} />
          </Field>
          <Field label={t('guide.extra')} className="sm:col-span-2">
            <textarea
              value={input.extra}
              onChange={(e) => set({ extra: e.target.value })}
              placeholder={t('guide.extraPlaceholder')}
              rows={2}
              className="w-full resize-y rounded-xl border border-border-strong bg-surface p-3 outline-none focus:border-primary"
            />
          </Field>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-semibold">{t('guide.prompt')}</span>
            <Button
              variant="primary"
              size="sm"
              onClick={async () => {
                await copyText(prompt)
                setCopied(true)
                toast(t('common.copied'))
                setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? t('common.copied') : t('guide.copyPrompt')}
            </Button>
          </div>
          <pre className="max-h-80 overflow-auto rounded-xl border border-border bg-surface-2 p-4 font-mono text-[0.8rem] leading-relaxed whitespace-pre-wrap text-fg">
            {prompt}
          </pre>
        </div>
      </Step>

      {/* Step 3 */}
      <Step title={t('guide.s3')} icon={<Upload size={20} />}>
        <p className="text-muted">{t('guide.s3Desc')}</p>
        <Button className="mt-3" variant="soft" onClick={() => navigate('/')}>
          <Library size={18} />
          {t('guide.goImport')}
        </Button>
      </Step>

      {/* Field reference */}
      <Card className="p-4 sm:p-5">
        <h2 className="mb-3 font-semibold">{t('guide.fieldsTitle')}</h2>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th className="py-2 pr-3 font-medium">{t('guide.field')}</th>
                <th className="py-2 pr-3 font-medium">{t('guide.required')}</th>
                <th className="py-2 font-medium">{t('guide.desc')}</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map((f) => (
                <tr key={f.name} className="border-b border-border last:border-0">
                  <td className={clsx('py-2 pr-3 align-top font-mono text-[0.8rem] whitespace-nowrap', f.indent && 'pl-4')}>
                    {f.indent && <span className="text-subtle">questions[].</span>}
                    <span className="font-semibold text-primary">{f.name}</span>
                  </td>
                  <td className="py-2 pr-3 align-top">
                    {f.required ? (
                      <span className="font-medium text-success">{t('guide.yes')}</span>
                    ) : (
                      <span className="text-subtle">{t('guide.no')}</span>
                    )}
                  </td>
                  <td className="py-2 align-top text-muted">{tx(`guide.f.${f.key}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Formatting */}
      <Card className="p-4 sm:p-5">
        <h2 className="mb-2 font-semibold">{t('guide.formatTitle')}</h2>
        <p className="text-muted">{t('guide.formatDesc')}</p>
        <p className="mt-3 flex gap-2 rounded-xl border border-warning-border bg-warning-soft px-3 py-2.5 text-sm text-fg">
          <Info size={18} className="mt-0.5 shrink-0 text-warning" />
          {t('guide.jsonEscape')}
        </p>
        {preview && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-medium text-muted">{t('guide.preview')}</p>
            <QuestionCard question={preview} number={2} selected={['A', 'B']} revealed compact />
          </div>
        )}
      </Card>
    </div>
  )
}

function Step({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">{icon}</span>
        {title}
      </h2>
      {children}
    </Card>
  )
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      {children}
    </div>
  )
}
