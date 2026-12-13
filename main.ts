import {parseArgs} from 'node:util';
import {cpSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {buildDossier} from './vendor/makefun-board.ts';
import {evaluate} from './lib/value.ts';

const {values} = parseArgs({options:{input:{type:'string',default:'/input'},output:{type:'string'}}});
const input = statSync(values.input).isDirectory() ? resolve(values.input,'snapshot.json') : values.input;
const destination = resolve(values.output ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const data = evaluate(JSON.parse(readFileSync(input,'utf8')));
mkdirSync(destination,{recursive:true});
for (const folder of ['dashboard','screenshots']) {
  cpSync(resolve(import.meta.dirname,folder),resolve(destination,folder),{recursive:true});
}
writeFileSync(resolve(destination,'board.json'),JSON.stringify({rows:data.rows}));
writeFileSync(resolve(destination,'data.js'),`window.parallax = ${JSON.stringify(data).replaceAll('<','\\u003c')};\n`);
const bytes = buildDossier(destination,{
  dashboard:{max_files:400,max_bytes:4194304},screenshots:{max:4,max_bytes:524288},text_max_bytes:65536
});
writeFileSync(resolve(destination,'dossier.json'),bytes);
console.log(`${data.scanned} scanned · ${data.rows.length} ranked · ${data.peers.length} calibrators · dossier ${bytes.length} bytes`);
