import { renderToString } from 'react-dom/server'
import { App } from './App.tsx'
import { pages, publishedSources } from './site.ts'
import type { SitePage } from './site.ts'

export { pages, publishedSources }

export function renderPage(page: SitePage) {
  return renderToString(<App page={page} />)
}
