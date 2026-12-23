import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite'

const output = 'dist'
const serverOutput = await mkdtemp(join(import.meta.dirname, '.prerender-'))

try {
  await build({ base: './', build: { outDir: output } })
  await build({
    configFile: false,
    build: { ssr: 'src/prerender.tsx', outDir: serverOutput, copyPublicDir: false },
  })
  const { pages, publishedSources, renderPage } = await import(pathToFileURL(join(serverOutput, 'prerender.js')).href)
  const template = await readFile(join(output, 'index.html'), 'utf8')
  for (const [id, page] of Object.entries(pages)) {
    const html = template
      .replace(/<title>.*?<\/title>/, () => `<title>${page.title.replaceAll('&', '&amp;')}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${page.description.replaceAll('"', '&quot;')}">`)
      .replace('<!--app-->', () => renderPage(id))
    await writeFile(join(output, page.file), html)
  }

  const resume = 'Jonathan_Zirkle_AI_Infrastructure.pdf'
  await copyFile(resume, join(output, resume))
  await mkdir(join(output, 'source'), { recursive: true })
  for (const filename of publishedSources) {
    await copyFile(join('src', 'engineering', filename), join(output, 'source', `${filename}.txt`))
  }
} finally {
  await rm(serverOutput, { recursive: true, force: true })
}
