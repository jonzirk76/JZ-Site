import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vite'
import { pages, publishedSources } from './src/site.ts'

const pagePaths = new Set(Object.values(pages).map(page => `/${page.file}`))
const sourcePaths = new Map(publishedSources.map(filename => [`/source/${filename}.txt`, filename]))

export default defineConfig({
  plugins: [{
    name: 'portfolio-static-routes',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = request.url?.split('?')[0] ?? ''
        const source = sourcePaths.get(path)
        if (source) {
          try {
            const content = await readFile(new URL(`./src/engineering/${source}`, import.meta.url))
            response.setHeader('Content-Type', 'text/plain; charset=utf-8')
            response.end(content)
          } catch (error) {
            next(error)
          }
          return
        }
        if (pagePaths.has(path)) request.url = '/index.html'
        next()
      })
    },
  }],
})
