import { useEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import { ToastProvider } from './components/Toast'
import { Button, Card } from './components/ui'
import { I18nProvider, useI18n } from './i18n'
import Guide from './pages/Guide'
import History from './pages/History'
import Home from './pages/Home'
import Result from './pages/Result'
import Setup from './pages/Setup'
import Take from './pages/Take'
import { ThemeProvider } from './theme/ThemeProvider'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function NotFound() {
  const { t } = useI18n()
  return (
    <Card className="mx-auto max-w-md p-8 text-center">
      <p className="text-muted">{t('common.notFound')}</p>
      <Button className="mt-4" onClick={() => (window.location.hash = '#/')}>
        {t('common.goHome')}
      </Button>
    </Card>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          {/* HashRouter: works on GitHub Pages without server-side rewrites */}
          <HashRouter>
            <ScrollToTop />
            <Routes>
              <Route path="/attempt/:attemptId" element={<Take />} />
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="/quiz/:quizId" element={<Setup />} />
                <Route path="/attempt/:attemptId/result" element={<Result />} />
                <Route path="/history" element={<History />} />
                <Route path="/guide" element={<Guide />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </HashRouter>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}
