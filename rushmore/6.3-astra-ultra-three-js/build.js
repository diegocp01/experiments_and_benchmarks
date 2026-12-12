import {build} from 'esbuild';
import {writeFile, readFile} from 'node:fs/promises';

const result = await build({
  entryPoints: ['src/main.js'], bundle:true, write:false, minify:true,
  target:['chrome116','safari17'], legalComments:'inline'
});
const app = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const template = await readFile('src/page.html', 'utf8');
const license = await readFile('THREE-LICENSE.txt','utf8');
await writeFile('index.html',template.replace('/* application */', () => '/*! '+license+' */\n'+app));
