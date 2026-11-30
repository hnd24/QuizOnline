import clsx from 'clsx'
import { BookOpenText, History, Library, Monitor, Moon, Sun } from 'lucide-react'
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'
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
  // the quiz setup page has its own sticky action bar on phones
  const hideTabBar = useLocation().pathname.startsWith('/quiz/')
  const links = [
    { to: '/', label: t('nav.library'), icon: Library, end: true },
    { to: '/history', label: t('nav.history'), icon: History },
    { to: '/guide', label: t('nav.guide'), icon: BookOpenText },
  ]

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('nav.skip')}
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
          <Link to="/" className="mr-auto flex items-center gap-2.5 rounded-lg font-bold tracking-tight">
            <Logo className="h-8 w-8" />
            <span className="hidden text-lg min-[400px]:inline">{t('app.name')}</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  clsx(
                    'flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-medium transition-colors',
                    isActive ? 'bg-primary-soft text-primary-soft-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
                  )
                }
              >
                <l.icon size={18} />
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="mx-1 hidden h-6 w-px bg-border md:block" />
          <HeaderControls />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 md:pb-12">
        <Outlet />
      </main>

      {/* Bottom tab bar on phones & small tablets */}
      <nav
        aria-label="Main"
        hidden={hideTabBar}
        className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-surface/95 pt-1.5 backdrop-blur-md md:hidden"
      >
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) =>
              clsx(
                'mx-2 flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-xs font-medium',
                isActive ? 'text-primary' : 'text-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className={clsx('rounded-full px-4 py-1 transition-colors', isActive && 'bg-primary-soft')}>
                  <l.icon size={20} />
                </span>
                {l.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
