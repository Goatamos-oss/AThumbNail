'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 const counts=await p.evaluate(async()=>{
  const S=C.blockStates,F=C.buildField,R=C.redstone,B=C.buildBrush;
  const eq=(a,b,label)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label+' '+JSON.stringify([a,b]))};
  const grid=new Map(),key=F.key;
  const field={within:([x,y,z])=>x>=-40&&x<=40&&y>=0&&y<=4&&z>=-40&&z<=40,lookup:p=>grid.get(key(p))||'air'};
  const at=(x,z=0,y=1)=>[x,y,z];
  const write=(pos,value,blocked)=>{
   for(const row of R.resolve(field,[{at:pos,value}],blocked))grid.set(key(row.at),row.value);
  };
  const row=(...a)=>S.parse(field.lookup(at(...a))),props=(...a)=>row(...a).props;
  const reset=()=>grid.clear();
  const put=(x,z,value,y=1)=>grid.set(key(at(x,z,y)),value);
  const signal=(...a)=>Number(props(...a).power);
  const route=(x,z,y=1)=>{
   const pos=at(x,z,y),r=S.parse(field.lookup(pos)),state=S.connect(r,pos,field.lookup);
   return S.horizontal.map(k=>({none:'-',side:'=',up:'^'}[state[k]])).join('');
  };
  const dust='redstone_wire',lever='lever[powered=true]',lamp='redstone_lamp',piston='sticky_piston[facing=east]';
  const flip=(on,blocked)=>write(at(0),on?lever:'lever',blocked);
  // Same L as in the reference. The second elbow terminates in a piston.
  for(const [x,z] of [[1,0],[2,0],[3,0],[3,1],[3,2]])put(x,z,dust);
  put(4,2,piston);flip(true);
  eq(route(3,0),'--==','first corner');eq(route(3,2),'==--','turn into piston');
  eq(signal(3,2),11,'attenuation');
  eq(row(5,2).name,'piston_head','cap');eq(props(5,2).type,'sticky','type');
  flip(false);eq(row(5,2).name,'air','retract');eq(signal(3,2),0,'unpowered');
  flip(true,()=>true);eq(row(5,2).name,'air','occupied scene prop');
  flip(false);put(5,2,'glass');flip(true);eq(row(5,2).name,'glass','occupied block');
  // A severed line must update both halves, including a second source.
  reset();for(let x=1;x<6;x++)put(x,0,dust);put(6,0,lamp);put(3,1,lamp);flip(true);
  eq(props(3,1).lit,'false','parallel leak');eq(props(6).lit,'true','inline lamp');
  write(at(3),'air');eq(signal(4),0,'cut distal');eq(signal(2),14,'cut proximal');eq(props(6).lit,'false','cut output');
  write(at(7),'redstone_block');eq(props(6).lit,'true','second direct source');write(at(7),'air');eq(props(6).lit,'false','second direct source out');
  write(at(3),dust);eq(props(6).lit,'true','reconnected');
  write(at(3),S.encode(dust,{...S.standard(dust),north:'side',south:'side'},true));
  eq(route(3,0),'=-=-','manual');eq(signal(4),0,'manual break');eq(props(6).lit,'false','manual output');
  write(at(3),dust);eq(props(6).lit,'true','return to auto');
  // A lamp at the side of a straight run stays off. It only responds to
  // an explicit branch, not to any adjacent dust with non-zero power.
  const tap=S.encode(dust,{...S.standard(dust),east:'side',south:'side',west:'side'},true);
  write(at(3),tap);eq(props(3,1).lit,'true','manual tee');
  reset();put(1,0,dust);put(2,0,'stone');put(2,0,dust,2);put(3,0,dust);put(4,0,lamp);flip(true);
  eq([route(1,0),route(2,0,2),route(3,0)],['-^-=','-=-=','-=-^'],'ramp');
  eq([signal(1),signal(2,0,2),signal(3),props(4).lit],[15,14,13,'true'],'step up and down');
  write(at(2,0,2),'air');eq(signal(3),0,'lost ramp');eq(props(4).lit,'false','cut slope');
  write(at(2,0,2),dust);eq(props(4).lit,'true','rebuilt slope');
  write(at(1,0,2),'stone');eq(props(4).lit,'false','low ceiling');
  write(at(1,0,2),'air');eq(props(4).lit,'true','uncovered slope');
  reset();for(let x=1;x<=16;x++)put(x,0,dust);
  flip(true);eq([signal(15),signal(16)],[1,0],'power falloff');
  for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++){
   const a=[0,1,0],b=[x,1,z],make=(from,to,block)=>{
    const stroke=B.gesture({axis:1,at:from,sign:1},{action:'add',shape:'line',block,thickness:1});
    stroke.extend(to);return stroke.points();
   };
   const line=make(a,b,dust);
   eq(line.length,Math.abs(x)+Math.abs(z)+1,'face-connected line count');
   eq(line,make(b,a,dust).reverse(),'reversible line');
   for(let i=1;i<line.length;i++){
    const prev=line[i-1],n=line[i];eq(Math.abs(prev[0]-n[0])+Math.abs(prev[2]-n[2]),1,'face-adjacent');
   }
   eq(make(a,b,'stone').length,1+Math.max(Math.abs(x),Math.abs(z)),'unmodified solid brush');
  }
  for(const bad of ['stone[extension=1]','piston[extension=1]','piston[extended=true,extension=0]',
   'piston[extended=true,extension=01]','piston[extended=true,extension=-9]','piston[extended=true,extension=100]',
   'piston_head[short=true,extension=25]','sticky_piston[extended=true,extension=3,extension=9]'])eq(F.goodMaterial(bad),false,'strict '+bad);
  let count=0;
  for(const version of ['1.21.11','26.2','26.3']){
   await C.vanilla.prepareModels(version);const rules=C.vanilla.models(version);
   for(const kind of ['piston','sticky_piston'])for(const [facing,offset] of Object.entries(S.directions)){
    const axis=offset.findIndex(Boolean),sign=offset[axis];
    for(const n of [0,1,7,16,24,25,26,37,50,65,75,94,99,100]){
     const v=S.setTravel(S.parse(S.encode(kind,{facing})),n),r=S.parse(v);
     eq(S.travel(r),n,'piston travel');eq(S.fromPalette(S.material(r.name,r.props)),v,'state palette');
     const mate=S.mate(r);eq(!!mate,n!==0,'two cells');
     if(mate){
      eq(S.mate(S.parse(mate.value)).value,v,'paired');
      eq(S.paired(S.parse(mate.value),mate),true,'mate equality');
      const other=S.mate(S.parse(S.setTravel(r,n===100?99:100)));
      eq(S.paired(S.parse(other.value),mate),false,'unrelated travel');
     }
     const parts=[r,...(mate?[S.parse(mate.value)]:[])],spans=[];
     for(const [cell,part] of parts.entries()){
      for(const {box} of C.compileBlock(rules,S.descriptor(part.name,part.props))){
       if(box.some((x,i)=>x<0||x>1||i<3&&box[i+3]<=x))throw Error('Bad bounds '+v);
       spans.push([box[axis]+cell*sign,box[axis+3]+cell*sign]);
      }
     }
     spans.sort((a,b)=>a[0]-b[0]);
     const start=sign>0?0:-n/100,end=sign>0?1+n/100:1;
     if(Math.abs(spans[0][0]-start)>1e-6||Math.abs(spans.at(-1)[1]-end)>1e-6||
      spans.some(([a,b],i)=>i&&Math.abs(a-spans[i-1][1])>1e-6))throw Error('Seam or overlap '+v+' '+JSON.stringify(spans));
     count++;
    }
   }
  }
  const report={count};
  for(const version of ['1.21.11','26.2','26.3']){
   const ids=S.ids(version),states=ids.filter(n=>Object.keys(S.fields(n)).length);
   report[version]=[ids.length,states.length];
   for(const n of states){
    const html=C.buildStatePanel.render(n);
    for(const k of Object.keys(S.fields(n)))if(!S.connectors(n)?.includes(k)&&!html.includes('data-state="'+k+'"'))throw Error('Missing control '+n+'/'+k);
   }
  }
  return report;
 });
 assert.equal(counts.count,504);
 console.log('PASS circuit topology, 169 reversible dust strokes, terminal sides, stairs, cuts, interlocks, piston geometry and controls',counts);
});
