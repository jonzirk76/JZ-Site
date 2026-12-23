import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { App } from './App.tsx'
import { pages } from './site.ts'
import type { SitePage } from './site.ts'
import './styles.css'

const filename = window.location.pathname.split('/').at(-1)
const page = (Object.keys(pages) as SitePage[]).find(key => pages[key].file === filename) ?? 'exhibits'
const root = document.getElementById('root')!
const app = <App page={page} />
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
