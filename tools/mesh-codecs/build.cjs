const fs=require('fs'),path=require('path');
const out=path.resolve(__dirname,'../../editor/vendor');
const esbuild=require("esbuild");
// Reject oversized zstd windows before allocating the first history buffer.
const cap={name:'window-limit',setup(build){
 build.onLoad({filter:/fzstd[\\/]esm[\\/]index\.mjs$/},args=>{
  const source=fs.readFileSync(args.path,'utf8');
  if(!source.includes('if (ws > 2145386496)'))throw Error('Recheck fzstd bounds');
  return {contents:source.replace('if (ws > 2145386496)','if (ws < 0 || ws > 167772160 || fss > 167772160)').replace('window size too large (>2046MB)','window size too large (>160MB)')};
 });
}};
(async()=>{
const result=await esbuild.build({plugins:[cap],entryPoints:[__dirname+'/main.mjs'],nodePaths:process.env.NODE_PATH?[process.env.NODE_PATH]:[],bundle:true,minify:true,target:'es2020',format:'iife',globalName:'ATMesh',legalComments:'inline',write:false});
fs.writeFileSync(out+'/mesh-codecs.js',result.outputFiles[0].contents);
const license=(name)=>{
 let dir=path.dirname(require.resolve(name));
 while(!fs.existsSync(path.join(dir,'LICENSE'))&&path.dirname(dir)!==dir)dir=path.dirname(dir);
 return fs.readFileSync(path.join(dir,'LICENSE'),'utf8');
};
fs.writeFileSync(out+'/mesh-codecs-LICENSE.txt','three.js (including the addon loaders)\n'+license('three')+'\n\nfzstd\n'+license('fzstd')+'\n\nfflate\n'+fs.readFileSync(out+'/fflate-LICENSE.txt','utf8'));

})().catch(err=>{console.error(err);process.exitCode=1});
