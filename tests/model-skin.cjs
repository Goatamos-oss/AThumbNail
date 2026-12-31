'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const results=await p.evaluate(async()=>{
  const bytes=[],views=[],accessors=[];
  function accessor(list,t,type,options={}){
   const offset=bytes.length,typed=t===5126?new Float32Array(list):new Uint16Array(list);
   bytes.push(...new Uint8Array(typed.buffer));while(bytes.length%4)bytes.push(0);
   views.push({buffer:0,byteOffset:offset,byteLength:typed.byteLength});
   return accessors.push({bufferView:views.length-1,componentType:t,count:list.length/({VEC3:3,VEC4:4,MAT4:16})[type],type,...options})-1;
  }
  const attributes={
   POSITION:accessor([0,0,0, 1,0,0, 0,1,0, 0,1,0, 1,1,0, 1,2,0],5126,'VEC3',{min:[0,0,0],max:[1,2,0]}),
   JOINTS_0:accessor([0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 1,0,0,0, 0,1,0,0],5123,'VEC4'),
   WEIGHTS_0:accessor([1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, .5,.5,0,0],5126,'VEC4')
  };
  const inverseBindMatrices=accessor([0,-1].flatMap(y=>[1,0,0,0,0,1,0,0,0,0,1,0,0,y,0,1]),5126,'MAT4');
  const data={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,2]}],
   nodes:[{name:'Torso',children:[1]},{name:'Neck',translation:[0,1,0]},{name:'Test',mesh:0,skin:0}],
   skins:[{joints:[0,1],skeleton:0,inverseBindMatrices}],meshes:[{primitives:[{attributes}]}],
   buffers:[{byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+btoa(String.fromCharCode(...bytes))}],
   accessors,bufferViews:views};
  const parse=async file=>{
   const pack=await C.readMeshModel(file),asset=C.blockbenchAsset(pack),cuboids=asset.cuboids;
   const right=await C.registerImage(asset.image.toDataURL(),'item'),rig=cuboids.rig;
   const mesh=C.atlasModel(cuboids,right);
   const faces=()=>{
    const out=[];
    C.emitElementFaces(mesh,v=>v,null,(f,a,b,c)=>out.push([a,b,c].map(f)),{},rig);
    return out;
   };
   const before=faces();
   // On a skinned triangle the dominant bone changes across its surface.
   // Pick through a banked camera in a Java world with a nonzero origin.
   const actor=C.labelLayer('atlas-model',{file:right,cuboids,name:'Weighted'});
   const stand={at:[700,65,1200],height:3,raise:.25,heading:180,tilt:0};
   const origin=[700,64,1200],cam={pos:[0,2,-7],f:1200,yaw:0,pitch:0,bank:21,shift:[640,360],java:true};
   const sample=(u,v)=>{
    const [a,b,c]=before[1];
    const point=a.map((n,i)=>stand.at[i]-origin[i]+(i===1?stand.raise:0)+
     (n+(b[i]-n)*u+(c[i]-n)*v-8-(i===1?rig.base:0))*stand.height/32*(i===1?1:-1));
    const {x,y}=C.projectPoint(cam,point);
    return C.pickModelBone(actor,stand,cam,origin,[x,y]);
   };
   const weights=rig.weights[1];
   rig.weights[1]=[[1,1],[0,1],[0,.5,1,.5]];
   const picks=[sample(.05,.05),sample(.8,.08),sample(.85,.9)];
   rig.weights[1]=weights;
   rig.bones[1].angles[2]=90;
   const after=faces();
   const invalid=[];
   for(const bad of [c=>c.rig.bones[0].parent=0,c=>c.rig.tris[0]=2,c=>c.rig.weights[1][2][1]=3,c=>c.rig.weights[1][2][0]=-1]){
    const c=structuredClone(cuboids);bad(c);
    try{C.checkGeometry(c);invalid.push(false)}catch{invalid.push(true)}
   }
   return {before,after,names:rig.bones.map(x=>[x.name,x.parent]),picks,invalid};
  };
  const embedded=await parse(new File([JSON.stringify(data)],'weighted.gltf'));
  delete data.buffers[0].uri;
  let json=JSON.stringify(data);while(json.length%4)json+=' ';
  const header=new Uint32Array([0x46546c67,2,json.length+bytes.length+28,json.length,0x4e4f534a]);
  const binary=await parse(new File([header,json,new Uint32Array([bytes.length,0x004e4942]),new Uint8Array(bytes)],'weighted.glb'));
  return [embedded,binary];
 });
 const [gltf,glb]=results;assert.deepEqual(gltf,glb);
 const {before,after,names,invalid}=glb;
 assert.deepEqual(glb.picks,[1,0,-1]);
 assert.deepEqual(names,[['Torso',-1],['Neck',0]]);
 assert.deepEqual(before[0],after[0]);
 assert.deepEqual(before[1][0],after[1][0]);
 assert.deepEqual(after[1][1].map(Math.round),[4,0,8]);
 assert.deepEqual(after[1][2].map(Math.round),[12,8,8]);
 assert.ok(invalid.every(Boolean));
 console.log('PASS glTF + GLB skin weights, pivot, rigid triangles and validation');
});
