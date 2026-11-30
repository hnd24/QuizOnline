import clsx from 'clsx'
import { History, Monitor, Moon, Sun } from 'lucide-react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { useI18n } from '../i18n'
import { useTheme, type ThemePref } from '../theme/ThemeProvider'

const THEME_ORDER: ThemePref[] = ['light', 'dark', 'system']

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="var(--primary)" />
      <path
        d="M19 33.5l8.5 8.5L45 23.5"
        fill="none"
        stroke="var(--primary-fg)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function HeaderControls() {
  const { t, lang, setLang } = useI18n()
  const { theme, setTheme } = useTheme()
  const nextTheme = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]
  const themeLabel = t(theme === 'light' ? 'nav.themeLight' : theme === 'dark' ? 'nav.themeDark' : 'nav.themeSystem')
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
        className="flex h-10 items-center gap-1 rounded-xl px-2.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-fg"
        aria-label={`${t('nav.language')}: ${lang === 'vi' ? 'Tiếng Việt' : 'English'}`}
        title={t('nav.language')}
      >
        <span className={clsx(lang === 'vi' ? 'text-primary' : 'opacity-60')}>VI</span>
        <span className="opacity-40">/</span>
        <span className={clsx(lang === 'en' ? 'text-primary' : 'opacity-60')}>EN</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme(nextTheme)}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg"
        aria-label={`${t('nav.theme')}: ${themeLabel}`}
        title={`${t('nav.theme')}: ${themeLabel}`}
      >
        <ThemeIcon size={20} />
      </button>
    </div>
  )
}

export default function Layout() {
  const { t } = useI18n()

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('nav.skip')}
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-3 sm:h-16 sm:px-6">
          <Link to="/" className="mr-auto flex min-w-0 items-center gap-2.5 rounded-lg font-bold tracking-tight" aria-label={t('app.name')}>
            <Logo className="h-8 w-8 shrink-0" />
            <span className="hidden truncate text-lg min-[360px]:inline">{t('app.name')}</span>
          </Link>
          <NavLink
            to="/history"
            className={({ isActive }) =>
              clsx(
                'flex h-10 items-center gap-2 rounded-xl px-2.5 text-sm font-medium transition-colors sm:px-3',
                isActive ? 'bg-primary-soft text-primary-soft-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
              )
            }
            aria-label={t('nav.history')}
            title={t('nav.history')}
          >
            <History size={19} />
            <span className="hidden sm:inline">{t('nav.history')}</span>
          </NavLink>
          <div className="mx-0.5 h-6 w-px bg-border sm:mx-1" />
          <HeaderControls />
        </div>
      </header>

      <main id="main" className="pb-safe mx-auto w-full max-w-5xl flex-1 px-4 pt-6 sm:px-6 sm:pb-12">
        <Outlet />
      </main>
    </div>
  )
}
