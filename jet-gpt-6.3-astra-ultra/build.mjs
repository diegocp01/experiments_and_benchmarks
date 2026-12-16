import { build } from 'esbuild';
import {readFileSync as read, writeFileSync as write} from 'node:fs';
import {soundBeds} from './src/mixer.js';
const sound={name:'bake-sound',setup(context){
 context.onResolve({filter:/^baked-audio$/},()=>({path:'sound',namespace:'music'}));
 context.onLoad({filter:/.*/,namespace:'music'},()=>({contents:soundBeds(),loader:'binary'}));
}};
const compiled=await build({entryPoints:['src/main.js'],write:false,format:'iife',bundle:true,minify:true,plugins:[sound],target:'es2021',loader:{'.bin':'binary','.jpg':'dataurl','.wav':'dataurl'},legalComments:'inline'});
const script=compiled.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const notice='<!--\n'+read('THREE-LICENSE.txt','utf8')+'\nSky and surface maps from Poly Haven. Terrain adapted from USDA NAIP and USGS 3DEP, The National Map. Sound design includes modified CC0 recordings by xyzr_kx (Freesound 40625), Sandermotions (276290) and qubodup (205581).\n-->';
write('Afterburn.html', read('src/view.html','utf8').replace('/*STYLE*/',()=>read('src/style.css','utf8')).replace('/*BUNDLE*/',()=>script).replace('</head>',()=>notice+'\n</head>'));
