import ReactDOM from 'react-dom/client'
import HarmonyApp from './harmony/HarmonyApp.jsx'
import './songbook/registerSw.js'

async function start() {
  // Development only. With the dev server the app talks to a pretend sign in
  // service that lives in this browser tab, so nothing here can reach the real
  // one (no text message can be sent while reviewing). The whole branch, and
  // the file it loads, is left out of the production build.
  if (import.meta.env.DEV) {
    const { installDevStub } = await import('./dev/stubApi.js')
    installDevStub()
  }
  ReactDOM.createRoot(document.getElementById('root')).render(<HarmonyApp />)
}
start()
