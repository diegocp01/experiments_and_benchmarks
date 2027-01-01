import { build } from 'esbuild';
import fs from 'node:fs';
import { resolve } from 'node:path';
export async function bundle() {
  const cues = {};
  for (const id of 'spin fire ready away approach down trapped bolter trip hold stable flag'.split(' ')) {
    for (const ext of ['wav', 'mp3']) {
      const file = 'assets/crew/' + id + '.' + ext;
      if (fs.existsSync(file)) {
        cues[id] = fs.readFileSync(file).toString('base64');
        break;
      }
    }
  }
  const result = await build({
    define: { __CREW__: JSON.stringify(cues) },
    entryPoints: ['src/main.js'],
    bundle: true,
    loader: { '.bin': 'binary', '.mp3': 'binary', '.jpg': 'dataurl', '.woff2': 'dataurl' },
    write: false,
    outdir: 'dist',
    minify: true,
    format: 'iife',
    target: 'es2022',
  });
  const str = (suffix) => result.outputFiles.find((x) => x.path.endsWith(suffix))?.text || '';
  const credits = ['THREE-LICENSE.txt', 'FONT-LICENSE.txt']
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n')
    .replaceAll('--', '—');
  const html = fs
    .readFileSync('index.html', 'utf8')
    .replace('</head>', () => '<!--\n' + credits + '\n-->\n</head>')
    .replace('<!--STYLE-->', () => '<style>' + str('.css') + '</style>')
    .replace('<!--APP-->', () => '<script>' + str('.js').replaceAll('</script', '<\\/script') + '</script>');
  fs.writeFileSync('Enterprise.html', html);
  return html;
}
if (process.argv[1] === resolve('build.mjs')) await bundle();
