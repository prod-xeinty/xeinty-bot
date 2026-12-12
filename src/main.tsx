import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import './light-theme.css'
import './marketplace-theme.css'
import './discovery.css'
import { profileFromStart } from './profile-url'
import { SplashGate } from './SplashScreen'

class AppBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error: Error) { console.error('XEINTY failed to start:', error) }

  render() {
    if (this.state.failed) return <div className="startup-error"><strong>Не удалось открыть XEINTY</strong><p>Закрой приложение и открой его снова.</p><button onClick={() => { const url = new URL(window.location.href); url.searchParams.set('reload', String(Date.now())); window.location.assign(url.toString()) }}>Повторить</button></div>
    return this.props.children
  }
}

const start = new URLSearchParams(window.location.search).get('tgWebAppStartParam') ??
  new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppStartParam') ?? window.Telegram?.WebApp?.initDataUnsafe.start_param
const catalog = profileFromStart(start)
if (catalog || start === 'catalog') void import('./public-profile').then(({ mountCatalog }) => mountCatalog(catalog ?? ''))
else ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppBoundary>
      <SplashGate>
        {(ready) => <App onStartupReady={ready} />}
      </SplashGate>
    </AppBoundary>
  </React.StrictMode>,
)
