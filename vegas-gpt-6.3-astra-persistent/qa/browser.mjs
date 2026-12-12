import { chromium, webkit } from 'playwright'
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname, basename } from 'node:path'

// Prefer the matching Playwright installation. Reuse a locally cached
// headless shell on an offline Mac if the preferred revision is absent.
function browserPath(useWebKit) {
  const override = useWebKit ? process.env.WEBKIT : process.env.CHROME
  if (override) return override
  if (useWebKit) {
    const revision = basename(dirname(webkit.executablePath()))
    const local = join('node_modules', '.qa-browsers', revision, 'pw_run.sh')
    if (!existsSync(webkit.executablePath()) && existsSync(local)) return join(process.cwd(), local)
    return
  }
  if (process.platform !== 'darwin') return
  if (existsSync(chromium.executablePath())) return
  const cache = join(homedir(), 'Library', 'Caches', 'ms-playwright')
  if (!existsSync(cache)) return
  const prefix = 'chromium_headless_shell-'
  const binary = 'chrome-headless-shell-mac-' + (process.arch === 'arm64' ? 'arm64' : 'x64') + '/chrome-headless-shell'
  return readdirSync(cache)
    .filter((name) => name.startsWith(prefix))
    .sort()
    .reverse()
    .map((name) => join(cache, name, binary))
    .find(existsSync)
}

export async function launch(useWebKit = false) {
  const executablePath = browserPath(useWebKit)
  if (useWebKit) return webkit.launch({ executablePath })
  return chromium.launch({
    executablePath,
    args: [
      '--enable-gpu',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding'
    ]
  })
}
