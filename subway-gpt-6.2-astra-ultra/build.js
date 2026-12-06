import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

const { outputFiles } = await build({
  entryPoints: ['main.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'iife',
  target: 'es2022'
})
const license = await readFile('node_modules/three/LICENSE', 'utf8')
const template = await readFile('page.html', 'utf8')
await writeFile(
  'index.html',
  template.replace(
    '<!-- bundle -->',
    () => '<!--\n' + license + '\n-->\n<script>' + outputFiles[0].text + '</script>'
  )
)
if (process.argv.includes('--open')) {
  if (process.platform === 'win32') execFileSync('cmd', ['/c', 'start', 'index.html'])
  else execFileSync(process.platform === 'darwin' ? 'open' : 'xdg-open', ['index.html'])
}
