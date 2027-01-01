// A single stdio executable, bundled with the licenses of runtime dependencies.
import {build} from 'esbuild';
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import manifest from './package.json' with {type:'json'};
const root=dirname(fileURLToPath(import.meta.url));
const output=resolve(root,'dist'),file='AThumbNail-'+manifest.version+'-mcp.cjs';
const result=await build({absWorkingDir:root,entryPoints:['server.mjs'],platform:'node',
 target:'node22',format:'cjs',bundle:true,minify:true,write:false,metafile:true,
 define:{'process.env.WS_NO_BUFFER_UTIL':'"1"','process.env.WS_NO_UTF_8_VALIDATE':'"1"'},
 legalComments:'eof',logLevel:'warning'});
const notice=[],seen=new Set();
for(const dep of Object.keys(result.metafile.inputs).sort()){
 const folder=dep.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/)?.[1];
 if(!folder||seen.has(folder))continue;
 seen.add(folder);
 const dir=resolve(root,folder);
 const pkg=JSON.parse(await readFile(resolve(dir,'package.json'),'utf8'));
 const license=(await readdir(dir)).find(n=>/^licen[sc]e(\.(txt|md))?$/i.test(n));
 if(!license)throw new Error('Check license for '+pkg.name);
 const content=await readFile(resolve(dir,license),'utf8');
 notice.push(pkg.name+' '+pkg.version+'\n'+content.replaceAll('*/','* /'));
}
const body=result.outputFiles[0].text+'\n/* Third-party notices\n'+notice.join('\n\n')+'\n*/\n';
await mkdir(output,{recursive:true});
await writeFile(resolve(output,file),body);
await writeFile(resolve(output,file+'.sha256'),createHash('sha256').update(body).digest('hex')+'  '+file+'\n');
console.log(file,Buffer.byteLength(body),'bytes,',notice.length,'notices');
