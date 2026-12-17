import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const get=id=>document.getElementById(id),canvas=get('item'),embed=(self!==top&&!get("row"))||location.hash==='#embed'||new URLSearchParams(location.search).has('embed');
if(embed)document.documentElement.classList.add('embed');
if(embed)canvas.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey&&document.activeElement!==canvas)e.stopImmediatePropagation()},{capture:true,passive:true});

let cfg=JSON.parse(get('config').textContent),dataList=JSON.parse(get('binary').textContent),ids=Object.keys(dataList);
let base=.8,azimuth,polar,settings,selected;
const testing=new URLSearchParams(location.search);
let revision=0;

// Local file previews use static images. The interactive version needs HTTP(S).
let staticMode=false;
function posters(){
 if(staticMode)return;
 staticMode=true;
 const img=new Image();img.id="poster";
 canvas.replaceWith(img);
 document.querySelector("nav").hidden=true;
 function showPoster(){
  const requested=location.hash.slice(1);
  const id=ids.includes(requested)?requested:ids[0], i=ids.indexOf(id);
  const [title,detail]=cfg[id];
  document.title=title+" · Things";
  get("name").textContent=title;
  get("info").textContent=detail;
  get("count").textContent=String(i+1).padStart(2,"0")+" / "+ids.length;
  img.alt=title+" · "+detail;
  img.src="./posters/"+id+".webp";
  img.onload=()=>{document.body.dataset.poster=id};
  get("prev").onclick=()=>location.hash=ids[(i+ids.length-1)%ids.length];
  get("next").onclick=()=>location.hash=ids[(i+1)%ids.length];
  document.querySelectorAll("[data-id]").forEach(a=>a.setAttribute("aria-current",a.dataset.id===id?"true":"false"));
 }
 window.addEventListener("hashchange",showPoster);
 showPoster();
}
if(location.protocol==="file:"||testing.has("static")){
 posters();
}else{
 try{startViewer()}catch(e){console.warn("Using stills",e);posters()}
}
function startViewer(){
const scene=new T.Scene(),camera=new T.PerspectiveCamera(20,1,.012,3);
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
renderer.setClearColor(0,0);
renderer.toneMapping=T.NeutralToneMapping;
renderer.toneMappingExposure=.9;
const controls=new OrbitControls(camera,canvas);
Object.assign(controls,{minDistance:.218,maxDistance:1.26,enableDamping:true,dampingFactor:.13,rotateSpeed:.76,zoomSpeed:.94,autoRotateSpeed:.85,minPolarAngle:.002,maxPolarAngle:Math.PI-.002,maxTargetRadius:.16});
const studio=new T.Group();scene.add(studio);
function lamp(c,p,x,y,z){
 const l=new T.DirectionalLight(c,p); l.position.set(x,y,z);studio.add(l);return l
}
const key=lamp(0xfff8ef,1.87,-.83,1.38,1.22);
lamp(0xe4edff,.5,-.62,-.92,-.75);
lamp(0xecf4ff,.48,1,-.15,.5);
lamp(0xfff7ed,1.45,.55,.7,-1.25);
const ambient=new T.HemisphereLight(0xfffdf9,0xe5e3e0,.72);scene.add(ambient);
function rig(id){
 const xm=id==='xm6';
 const lights=xm?[[2.14,-.87,1.38,1.1],[1.15,-.62,-.92,-.75],[1.14,1,-.15,.59],[1.45,.55,.7,-1.25]]:[[1.87,-.83,1.38,1.22],[.5,-.62,-.92,-.75],[.48,1,-.15,.5],[1.45,.55,.7,-1.25]];
 studio.children.forEach((l,i)=>{const [power,...pos]=lights[i];l.intensity=power;l.position.set(...pos)});
 ambient.intensity=xm?.93:.72;scene.environmentIntensity=xm?.71:.49;
}
let model,frame=0,then=0,visible=true;
const light={value:new T.Vector3()};
function draw(t){
 frame=0;if(!visible||!model)return;
 let dt=Math.min(.05,(t-then)/1000);then=t;
 let moving=controls.update(dt);
 studio.rotation.order='YXZ';studio.rotation.y=controls.getAzimuthalAngle();studio.rotation.x=.66*(controls.getPolarAngle()-Math.PI/2);
 key.getWorldPosition(light.value).normalize();
 renderer.render(scene,camera);
 if(moving||controls.autoRotate)invalidate()
}
function invalidate(){if(!frame&&visible)frame=requestAnimationFrame(draw)}
controls.addEventListener('change',invalidate);
function spin(on){controls.autoRotate=on;get('spin').setAttribute('aria-pressed',on);get('spin').title=on?'Pause rotation':'Auto-rotate';get('spin').setAttribute('aria-label',get('spin').title);invalidate()}
controls.addEventListener('start',()=>spin(false));
function reset(){if(!settings)return;
 spin(false);controls.enableDamping=false;controls.update();controls.target.set(0,settings[3],0);camera.position.setFromSphericalCoords(base,polar,azimuth).add(controls.target);controls.update();controls.enableDamping=true;invalidate()
}
function resize(){if(!settings)return;
 const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
 renderer.setPixelRatio(Math.min(devicePixelRatio,2.5,2400/Math.max(w,h)));renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.fov=2*Math.atan(Math.max(settings[4],settings[5]/camera.aspect)/(2*base))*180/Math.PI;
 camera.updateProjectionMatrix();invalidate()
}
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([e])=>{visible=e.isIntersecting;invalidate()}).observe(canvas);

function zoom(i){spin(false); i>0?controls.dollyIn(.79):controls.dollyOut(.79);invalidate()}
get('plus').onclick=()=>zoom(1);get('minus').onclick=()=>zoom(-1);
get('home').onclick=reset;get('spin').onclick=()=>spin(!controls.autoRotate);
canvas.ondblclick=reset;
canvas.onkeydown=e=>{
 let a=Math.PI/10;
 const f={'ArrowLeft':()=>controls.rotateLeft(a),'ArrowRight':()=>controls.rotateLeft(-a),'ArrowUp':()=>controls.rotateUp(a),'ArrowDown':()=>controls.rotateUp(-a),'+':()=>zoom(1),'=':()=>zoom(1),'-':()=>zoom(-1),Home:reset,'0':reset,' ':()=>spin(!controls.autoRotate)}[e.key];
 if(!f)return;e.preventDefault();if(e.key!==' ')spin(false);f();invalidate()
};

let pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
scene.environment=pm.fromScene(room,.055).texture;scene.environmentIntensity=.49;room.dispose();pm.dispose();
let cache={};
const hosted=ids.every(id=>dataList[id]===null);
canvas.addEventListener('webglcontextlost',posters);
function step(d){let id=ids[(ids.indexOf(selected)+ids.length+d)%ids.length];location.hash=id}
function choose(){
 if(staticMode)return;
 let id=location.hash.slice(1);if(!ids.includes(id))id=ids[0];show(id).catch(e=>{delete cache[id];if(selected===id){posters()}console.error(e)})
}
async function show(id){
 const token=++revision;
 document.body.removeAttribute('data-ready');
 selected=id;
 get('error').hidden=true;
 canvas.setAttribute('aria-busy','true');
 if(hosted)document.querySelectorAll('[data-id]').forEach(a=>a.setAttribute('aria-current',a.dataset.id===id?'true':'false'));
 if(!cache[id]){
  const loader=new GLTFLoader();
  const load=hosted?loader.loadAsync('./'+id+'.glb'):loader.parseAsync(Uint8Array.from(atob(dataList[id]),x=>x.charCodeAt(0)).buffer,'');
  cache[id]=load.then(file=>{
   file.scene.traverse(m=>{
   if(!m.isMesh)return;
   let mat=m.material;
   if(mat.normalMap)mat.normalMap.anisotropy=4;
   if(id==='po33'&&mat.name.includes('foil'))addCollarOcclusion(mat);
   if(id==='v60')finishV60(mat);
   if(mat.map)mat.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
   if(mat.name.startsWith('Display')){mat.emissiveMap=mat.map;mat.emissive.setScalar(.37);mat.color.setScalar(.6)}
   });
   return file.scene
  })
 }
 let obj=await cache[id];
 if(staticMode||revision!==token)return;
 const f=cfg[id];settings=f;
 base=f[4]*3.14;camera.near=.088*base;camera.far=base*2.7;
 azimuth=Number(testing.get('a')??f[6])*Math.PI/180;
 polar=(90-Number(testing.get('e')??f[7]))*Math.PI/180;
 Object.assign(controls,{minDistance:base*.31,maxDistance:base*1.65,maxTargetRadius:f[4]*.42});
 canvas.removeAttribute('aria-busy');
 if(model)scene.remove(model);
 model=obj;scene.add(model);rig(id);
 renderer.toneMappingExposure={midori:.82,anbernic:.819,ipod:.92,ipad:1.06,snes:.842,nes:.795,xm6:1.04,po33:1.01,milky:.817,iamthat:.91,creative:.868,owala:1,k3:.95,element:.88,timeless:.803,beastie:.905,v60:1,tolkien:.92}[id];
 if(get('name')){get('name').textContent=f[0];get('info').textContent=f[1];get('count').textContent=String(ids.indexOf(id)+1).padStart(2,'0')+' / '+String(ids.length).padStart(2,'0');
 document.querySelectorAll('[data-id]').forEach(a=>a.setAttribute('aria-current',a.dataset.id===id?'true':'false'))}
 
 document.title=f[0]+' · Things';
 canvas.setAttribute('aria-label',f[0]+'. Drag to turn, pinch or scroll to zoom. Double click to reset.');
 resize();reset();invalidate();requestAnimationFrame(()=>requestAnimationFrame(()=>{if(revision===token)document.body.dataset.ready=id}));
}
if(get('prev')){get('prev').onclick=()=>step(-1);get('next').onclick=()=>step(1)}
if(get('row'))window.addEventListener('keydown',e=>{
 if(staticMode||embed||!['ArrowRight','ArrowLeft'].includes(e.key)||e.target===canvas||e.metaKey||e.ctrlKey||e.altKey)return;
 e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
});
window.addEventListener('hashchange',choose);
choose();

function addCollarOcclusion(material){
 // Contact at the two encoder holes. Keep the surrounding board and background clear.
 material.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 board;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n board=position*1000.;');
 shader.fragmentShader='varying vec3 board;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(board.z>9.5){
 float edge=min(length(board.xy-vec2(19.15,12.9)),length(board.xy-vec2(38.55,12.9)));
 outgoingLight*=1.-.61*(1.-smoothstep(4.1,9.8,edge));
 }
 #include <opaque_fragment>`);
 };
}

}

function finishV60(mat){
 if(!mat.name.startsWith('V60'))return;
 mat.transparent=true;
 mat.depthWrite=false;
 const strength=mat.opacity;
 if(mat.name.includes('spiral') || mat.name.includes('relief')){
   mat.side=2;
   mat.forceSinglePass=true;
 }
 mat.customProgramCacheKey=()=> 'v60-as-1';
 mat.onBeforeCompile=shader=>{
   shader.uniforms.density={value:strength};
   shader.fragmentShader='uniform float density;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 V=normalize(vViewPosition);
     vec3 R=reflect(-V,normal);
     float nv=abs(dot(normal,V));
     float fresnel=pow(1.0-nv,3.1);
     float soft=0.34+0.72*pow(max(0.,dot(R,normalize(vec3(-.5,.7,.3)))),6.);
     float a=1.-smoothstep(.015,.10,abs(R.x+.63*R.z+.12*R.y));
     float b=1.-smoothstep(.015,.045,abs(R.x-.36*R.z+.31*R.y));
     float c=1.-smoothstep(.022,.084,abs(R.y-.28*R.z));
     float box=clamp(.94*a+.73*b+.72*c,0.,1.);
     float bright=smoothstep(.07,.58,max(outgoingLight.r-.28,0.));
     vec3 shadow=vec3(.016,.020,.031);
     vec3 shine=vec3(1.3,1.4,1.5);
     float band=clamp(box*.79+bright*.52,0.,1.);
     float thicker=smoothstep(.33,.40,density);
     float faceEdge=1.-smoothstep(.01,.38,nv);
     float bevel=pow(abs(R.y),17.0);
     float scatter=smoothstep(.76,1.0,box);
     band=clamp(band+thicker*(.12+.15*bevel),0.,1.);
     float rim=step(.48,density);
     float strip=1.-smoothstep(.025,.19,abs(R.y+.54*R.x-.24*R.z));
     float inner=1.-smoothstep(.01,.19,abs(R.x-.84*R.y+.18*R.z));
     band=clamp(band+(strip*.72+inner*.41+.08)*(.34+.66*thicker),0.,1.);
     float sideGlint=pow(1.-abs(nv-.32),10.);
     band=clamp(band+sideGlint*(.67*thicker+.18),0.,1.);
     vec3 tint=mix(vec3(.22,.26,.3)*soft,shadow,smoothstep(.04,.38,fresnel)+0.0);
     tint=mix(tint,shadow,(.84*rim+.28*thicker)*(1.-band));
     outgoingLight=mix(tint,shine,band*band*.86);
     float base=.024+density*.175+fresnel*.365+faceEdge*.141;
     float clarity=thicker*(.15+.25*faceEdge)+.16*rim;
     diffuseColor.a=clamp(base+clarity+band*(.14+thicker*.27)+.052*scatter,.036,.91);
     #include <opaque_fragment>
   `);
 };
}
