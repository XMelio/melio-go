
'use strict';
// Three.js is embedded above; all artwork is generated at boot.
Promise.resolve().then(boot).catch(error=>{
  console.error(error);document.getElementById('menutitle').textContent='3D INDISPONIBLE';
  document.getElementById('description').textContent='Le rendu 3D a échoué. Vérifie que WebGL et l’accélération graphique sont activés dans ton navigateur.';
  document.getElementById('playlabel').textContent='RÉESSAYER';const button=document.getElementById('play');button.disabled=false;button.onclick=()=>location.reload();
});

async function boot(){
  const T=window.THREE,$=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ui={overlay:$('overlay'),play:$('play'),label:$('playlabel'),title:$('menutitle'),desc:$('description'),eye:$('eyebrow'),tags:$('tags'),summary:$('summary'),hp:$('hp'),health:$('healthfill'),kills:$('kills'),timer:$('timer'),ammo:$('ammo'),status:$('weaponstatus'),reload:$('reloadfill'),hit:$('hitmarker'),confirm:$('killconfirm'),damage:$('damage'),cross:$('crosshair'),hostiles:$('hostiles'),feed:$('feed'),toast:$('toast'),fallback:$('fallback'),weapon:$('weaponname'),credits:$('credits'),shop:$('shop'),shopCredits:$('shopCredits'),shopMessage:$('shopMessage'),grid:$('weaponGrid'),scoreboard:$('scoreboard'),scoreRows:$('scoreRows'),scoreStats:$('scoreStats'),scope:$('scope')};
  Object.assign(ui,{shield:$('shield'),shieldfill:$('shieldfill'),potions:$('potions'),drink:$('drinkHUD'),drinkFill:$('drinkFill'),bluePercent:$('bluePercent'),redPercent:$('redPercent'),blueCapture:$('blueCapture'),redCapture:$('redCapture'),captureState:$('captureState'),death:$('deathNotice')});
  const STEP=1/60,RADIUS=.38,HEIGHT=1.75,EYE=1.62,START_CREDITS=3000,KILL_REWARD=300,POTION_PRICE=250,POTION_LIMIT=6;
  const teams={
  BLUE:{name:'BLEU',color:0x3FD1C7,css:'#3FD1C7'},
  RED:{name:'ROUGE',color:0xFF4655,css:'#FF4655'}
};
  const capture={BLUE:0,RED:0,blueCount:0,redCount:0,state:'EMPTY',winner:null,radius:4.6,rate:4};
  let botCount=7,potionCount=0,drinkTime=0,knifeTime=0,inspectionTime=0,playerRespawnAt=0;
  const INSPECT_DURATION=2.6,inspectionFrames=[
    [0,0,0,0,0,0,0,0],
    [.14,-.17,.12,0,.04,-.25,-.32,0],
    [.32,-.20,.20,0,-.18,.8,-.55,0],
    [.56,-.20,.22,.02,.1,-.12,-.48,Math.PI*2],
    [.74,-.17,.16,0,-.1,.65,.1,Math.PI*2],
    [.88,-.08,.06,0,.12,.15,-.13,Math.PI*2],
    [1,0,0,0,0,0,0,Math.PI*2]
  ];
  try{const saved=Number(localStorage.getItem('meliodas-bots'));if(Number.isInteger(saved)&&saved>=2&&saved<=16)botCount=saved;}catch(error){}
  const botDifficulties={
    EASY:{label:'FACILE',description:'Bots mobiles mais indulgents : réactions lentes, tirs dispersés et petites rafales.',speed:3.6,strafe:2.2,react:.85,sense:.32,range:21,turn:3.4,tracking:5,spread:.040,moveSpread:.023,shot:.42,burst:2,rest:1.05,head:.0,memory:.6,switchMin:1.4,switchMax:2.5,orbit:2.3,cover:false,reload:2.1},
    NORMAL:{label:'NORMAL',description:'Combats équilibrés : déplacements latéraux, rafales de trois tirs et défense mobile.',speed:4.5,strafe:3.3,react:.43,sense:.19,range:26,turn:5.3,tracking:9,spread:.019,moveSpread:.013,shot:.24,burst:3,rest:.75,head:.08,memory:1,switchMin:.9,switchMax:1.7,orbit:1.8,cover:false,reload:1.85},
    HARD:{label:'DIFFICILE',description:'Bots agressifs : esquives, tirs précis, recherche de couverture et reprises d’angle.',speed:5.4,strafe:4.5,react:.23,sense:.13,range:31,turn:7.5,tracking:15,spread:.009,moveSpread:.007,shot:.145,burst:4,rest:.40,head:.23,memory:1.6,switchMin:.55,switchMax:1.1,orbit:1.4,cover:true,reload:1.65},
    EXTREME:{label:'EXTRÊME',description:'Très exigeant : réactions fulgurantes, déplacements rapides et longues rafales très précises.',speed:6.2,strafe:5.4,react:.11,sense:.085,range:36,turn:10,tracking:23,spread:.0038,moveSpread:.003,shot:.105,burst:6,rest:.18,head:.38,memory:2.1,switchMin:.32,switchMax:.72,orbit:1.1,cover:true,reload:1.45}
  };
  let botDifficulty='NORMAL';
  try{const saved=localStorage.getItem('melio-go-bot-difficulty');if(Object.hasOwn(botDifficulties,saved))botDifficulty=saved;}catch(error){}
  const botConfig=()=>botDifficulties[botDifficulty];
  function updateDifficultyUI(){
    for(const id of Object.keys(botDifficulties)){const button=$('difficulty'+id),selected=id===botDifficulty;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));}
    $('difficultyDescription').textContent=botConfig().description;$('difficultyBadge').textContent='IA · '+botConfig().label;
  }
  function setBotDifficulty(id){
    if(!Object.hasOwn(botDifficulties,id))return false;botDifficulty=id;try{localStorage.setItem('melio-go-bot-difficulty',id);}catch(error){}
    for(const bot of bots){bot.sense=bot.index*.005;bot.target=null;bot.targetVisible=false;bot.seenAt=-100;bot.reactionUntil=elapsed+botConfig().react;bot.fire=botConfig().react;bot.burstLeft=0;bot.repath=0;bot.coverGoal=null;bot.coverUntil=0;bot.strafeTimer=0;}
    updateDifficultyUI();if(gameState!=='MENU')toast('Difficulté des bots : '+botConfig().label,2);return true;
  }

  const weapons=[
    {id:'assault',name:'AK-47',type:'FUSIL D’ASSAUT',mode:'AUTOMATIQUE',price:0,magazine:30,reload:1.45,interval:.105,damage:34,headDamage:68,pellets:1,spread:0,range:110,auto:true,kick:.055,recoil:.011,muzzle:-.925,description:'Rafales courtes et recul à maîtriser. Arme de départ.'},
    {id:'shotgun',name:'POMPE M8',type:'FUSIL À POMPE',mode:'À POMPE · 10 PLOMBS',price:1000,magazine:8,reload:2.25,interval:.82,damage:14,headDamage:21,pellets:10,spread:.058,range:40,auto:false,kick:.11,recoil:.032,muzzle:-.94,description:'Dix plombs par tir. Redoutable de près.'},
    {id:'sniper',name:'SNIPER S-50',type:'FUSIL DE PRÉCISION',mode:'VERROU · LUNETTE ×3',price:2200,magazine:5,reload:2.7,interval:1.15,damage:110,headDamage:200,pellets:1,spread:0,range:110,auto:false,kick:.095,recoil:.025,muzzle:-1.04,scope:true,description:'Un tir puissant. Clic droit pour la lunette.'},
    {id:'smg',name:'VECTOR V40',type:'MITRAILLETTE',mode:'AUTOMATIQUE',price:900,magazine:40,reload:1.7,interval:.075,damage:23,headDamage:46,pellets:1,spread:.007,range:85,auto:true,kick:.035,recoil:.008,muzzle:-.63,description:'Cadence élevée et chargeur de 40 balles.'},
    {id:'pistol',name:'PISTOLET H12',type:'PISTOLET LOURD',mode:'SEMI-AUTOMATIQUE',price:450,magazine:12,reload:1.1,interval:.27,damage:52,headDamage:104,pellets:1,spread:0,range:95,auto:false,kick:.08,recoil:.02,muzzle:-.35,description:'Compact, économique et puissant en tête.'},
    {id:'knife',name:'KARAMBIT',type:'COUTEAU COURBE',mode:'CORPS À CORPS · ONESHOT',price:0,magazine:0,reload:0,interval:.5,damage:200,headDamage:200,pellets:1,spread:0,range:2.45,auto:false,melee:true,kick:0,recoil:0,muzzle:-.3,description:'Inclus. Un coup élimine, même à 200 PV. T pour inspecter.'}
  ];
  const inventory=new Map(),weaponModels=[],shopCards=[],scoreCells=[];
  const currentWeapon=()=>weapons[equipped];
  let equipped=0,credits=START_CREDITS,deaths=0,scoped=false;
  let gameState='MENU',pendingLock=false,locked=false,fallback=false,firing=false,dragLook=false;
  let sensitivity=1,elapsed=0,kills=0,shots=0,hits=0,ammo=30,reloadTime=0,shootCooldown=0;
  let qualityMode='AUTO',pixelBudget=900000,qualityCooldown=1,fastTime=0,currentFps=60,renderRatio=1;
  const qualityModes=['AUTO','LÉGER','ÉLEVÉE','ULTRA'];
  try{const saved=localStorage.getItem('melio-go-quality-v2');if(qualityModes.includes(saved))qualityMode=saved;}catch(error){}
  let recoil=0,gunKick=0,bloom=0,hitTime=0,confirmTime=0,hurtFlash=0,toastTime=0,muzzleTime=0;
  let accumulator=0,lastTime=performance.now(),hudTime=0,fpsTime=0,fpsFrames=0,mouseX=0,mouseY=0;
  const keys=new Set(),player={x:0,z:24,y:0,vx:0,vz:0,vy:0,yaw:0,pitch:0,hp:100,shield:100,invulnerable:1.2,team:'BLUE',dead:false,grounded:true,coyote:.08,jumpBuffer:0,crouch:0};
  const matchActive=()=>gameState==='PLAYING'||gameState==='RESPAWNING';
  // Shared mode, agent and cosmetic data. No gameplay values are stored in skins.
  const modes={CAPTURE:{name:'CAPTURE DU DRAPEAU',map:'DUST SECTOR'},SPIKE:{name:'RECHERCHE & DESTRUCTION',map:'NEXUS'}};
  let gameMode='CAPTURE',selectedAgent='VEIL';
  const agentDB={
    VEIL:{name:'VEIL',role:'CONTRÔLEUR',color:'#99b9f4',glyph:'◉',description:'Coupe les lignes de vue et ouvre un passage.',abilities:['smoke']},
    RUSH:{name:'RUSH',role:'DUELLISTE',color:'#efbb86',glyph:'↯',description:'Prends l’initiative, esquive, puis récupère.',abilities:['dash','heal']},
    ECHO:{name:'ECHO',role:'INITIATEUR',color:'#86dec8',glyph:'⌁',description:'Repère les défenseurs avant de franchir l’angle.',abilities:['radar']}
  };
  const abilityDB={
    smoke:{name:'FUMIGÈNE',key:'V',code:'KeyV',price:200,max:2,duration:12,description:'Sphère opaque pendant 12 s. Bloque aussi la vision des bots.'},
    dash:{name:'IMPULSION',key:'V',code:'KeyV',price:200,max:2,duration:.18,description:'Dash de 5 m vers l’avant. Les murs arrêtent la course.'},
    heal:{name:'SECOND SOUFFLE',key:'X',code:'KeyX',price:250,max:1,duration:1,description:'Récupère 50 PV en 1 s. Ne restaure pas le bouclier.'},
    radar:{name:'SONDE RADAR',key:'V',code:'KeyV',price:300,max:2,duration:5,description:'Projectile révélant les ennemis à 22 m pendant 5 s, même derrière les murs.'}
  };
  const skinDB={CLASSIC:{name:'Classique',color:'#8a9696',metalness:.85,roughness:.38},GOLD:{name:'Or brossé',color:'#dbb868',metalness:.94,roughness:.26},CYBER:{name:'Cyberpunk',color:'#75e9dc',metalness:.7,roughness:.32}};
  const skinSelection={assault:'CLASSIC',sniper:'CLASSIC',knife:'CLASSIC'},abilityCharges={smoke:0,dash:0,heal:0,radar:0};
  try{const saved=JSON.parse(localStorage.getItem('melio-go-skins')||'{}');for(const id of Object.keys(skinSelection))if(Object.hasOwn(skinDB,saved[id]))skinSelection[id]=saved[id];const agent=localStorage.getItem('melio-go-agent');if(Object.hasOwn(agentDB,agent))selectedAgent=agent;}catch(error){}
  const sd={phase:'IDLE',round:1,BLUE:0,RED:0,targetScore:5,attackTeam:'BLUE',buyDuration:30,roundDuration:100,buyLeft:30,roundLeft:100,endLeft:0,winner:null,reason:'',targetSite:'A',interact:null,progress:0,dashLeft:0,dashX:0,dashZ:0,healLeft:0,smokes:[],projectiles:[],clock:0};
  const sites={A:{id:'A',x:-20,z:-12,radius:4.4,color:0xF2C14E},B:{id:'B',x:20,z:-12,radius:4.4,color:0xECE8E1}};
  const spike={state:'BASE',x:0,z:24,carrier:null,site:null,timer:45,plantDuration:4,defuseDuration:7,beep:0};
  const isSpike=()=>gameMode==='SPIKE';
  const sdCombat=()=>!isSpike()||sd.phase==='LIVE'||sd.phase==='PLANTED';
  const simulationActive=()=>matchActive()||(isSpike()&&gameState==='SHOP'&&sd.phase==='BUY');

  const colliders=[],worldTargets=[],bots=[],botBatches=[],traces=[],particles=[],feedItems=[];
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(75,innerWidth/innerHeight,.04,140);
  camera.rotation.order='YXZ';
  const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false,stencil:false});
  renderer.setPixelRatio(Math.min(1,Math.sqrt(pixelBudget/(innerWidth*innerHeight))));renderer.setSize(innerWidth,innerHeight);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.autoClear=false;
  renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','MELIO GO, jeu de tir 3D');$('viewport').appendChild(renderer.domElement);
  const viewScene=new T.Scene(),viewCamera=new T.PerspectiveCamera(75,camera.aspect,.015,8);
  const gun=new T.Group(),gunMuzzle=new T.Object3D();viewScene.add(gun);
  const ray=new T.Raycaster(),botRay=new T.Raycaster(),center=new T.Vector2(0,0);
  const shotDirection=new T.Vector3(),shotEnd=new T.Vector3(),shotMuzzle=new T.Vector3(),shotRight=new T.Vector3(),shotUp=new T.Vector3(),spreadDirection=new T.Vector3(),aimPoint=new T.Vector2();
  const botOrigin=new T.Vector3(),botAim=new T.Vector3(),botDirection=new T.Vector3(),botEnd=new T.Vector3(),bodyIntersection=new T.Vector3(),playerBox=new T.Box3();
  const radar=$('radar').getContext('2d'),audio={ctx:null,noise:null,muted:false};

  function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};}
  // Every albedo, normal, roughness and occlusion map is generated locally.
  const pbrTextures=[],textureCache=new Map(),surfaceCache=new Map();
  function periodicField(random){
    const grid=Float32Array.from({length:65536},random);
    function field(u,v,f=8,g=f){
      const x=u*f,y=v*g,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
      const l=ix&(f-1),r=(ix+1)&(f-1),t=(iy&(g-1))*256,bottom=((iy+1)&(g-1))*256;
      const a=grid[t+l],b=grid[t+r],c=grid[bottom+l],d=grid[bottom+r];
      return(a+(b-a)*sx)*(1-sy)+(c+(d-c)*sx)*sy;
    }
    return field;
  }
  function proceduralSurface(kind){
  if(surfaceCache.has(kind))return surfaceCache.get(kind);
  const masonry=kind==='sandstone'||kind==='plaster'||kind==='concrete';
  const size=masonry||kind==='wood'||kind==='oxide'?512:256;
  const random=seeded(7301+Array.from(kind).reduce((n,c)=>n+c.charCodeAt(0)*17,0));
  const palette={sand:[226,196,141],sandstone:[232,213,176],plaster:[232,213,176],wood:[138,90,52],gunwood:[138,90,52],steel:[205,211,213],cloth:[230,233,226]}[kind]||[232,213,176];
  const field=periodicField(random),heights=new Float32Array(size*size);
  const brickTone=Float32Array.from({length:72},random);
  const diff=document.createElement('canvas'),normal=document.createElement('canvas'),rough=document.createElement('canvas'),ao=document.createElement('canvas');
  for(const c of [diff,normal,rough,ao])c.width=c.height=size;
  const dc=diff.getContext('2d'),nc=normal.getContext('2d'),rc=rough.getContext('2d'),ac=ao.getContext('2d');
  const dp=dc.createImageData(size,size),np=nc.createImageData(size,size),rp=rc.createImageData(size,size),ap=ac.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,n=field(u,v),index=y*size+x,p=index*4;
    const coarse=field(u+.32,v,4),mid=field(u,v+.17,32),fine=field(u,v,128),grain=random()-.5;
    const mottled=.42*n+.30*mid+.18*fine+.10*(grain+.5);
    const runs=field(u+.008*mid,v,64,4),dirt=clamp((.55-.50*coarse-.32*mottled-.18*runs)*4,0,1);
    let shade=(n-.5)*13,height=.5+(n-.5)*.035,occlusion=1,roughness=.92,warm=0;
    if(kind==='sand'){
      const sweep=Math.sin(v*22+Math.sin(u*12)*1.2)*.5+.5;
      shade+=(sweep-.5)*4;height+=sweep*.016;
    }else if(kind==='sandstone'){
      const by=(v*12+12+(mid-.5)*.036)%12,row=Math.floor(by);
      const bx=(u*6+6+(row&1)*.5+(n-.5)*.04)%6;
      const id=row*6+Math.floor(bx),tone=brickTone[id]-.5;
      const edge=Math.min(Math.abs(bx-Math.round(bx))*2,Math.abs(by-Math.round(by)))-Math.max(0,.42-mottled)*.21;
      const joint=clamp((.04-edge)*38,0,1);
      warm=(brickTone[(id+13)%72]-.35)*28*(1-joint);
      shade+=tone*48*(1-joint)-joint*48+Math.max(0,1-Math.abs(edge-.06)/.023)*17;
      const bevel=clamp((edge-.012)/.085,0,1);
      height+=tone*.065-joint*.16-.28*(1-bevel*bevel*(3-2*bevel));
      occlusion=1-joint*.18;
    }else if(kind==='plaster'||kind==='concrete'){
      const erosion=mottled*.73+coarse*.18+runs*.09;
      const peel=clamp((.364-erosion)*75,0,1),lip=Math.max(0,1-Math.abs(erosion-.379)*61);
      const pore=clamp((.17-fine-grain*.12)*8,0,1);
      shade+=lip*24-peel*(54+grain*35)-pore*32-24*Math.max(0,.5-runs);
      warm=-peel*10;
      if(kind==='concrete'){shade-=21;warm-=9;}
      const grit=(fine-.5)*.11+(mid-.5)*.09;
      height+=lip*.075-peel*.24-pore*.17+grit*(kind==='concrete'?1.25:.65);
      occlusion-=peel*.14+pore*.17;
    }else if(kind==='oxide'){
      const oxidation=mottled*.62+coarse*.16+runs*.22;
      const rust=clamp((.392-oxidation)*42,0,1);
      shade=232-50*dirt+grain*21+(runs-.5)*24;
      height+=rust*(.16+grain*.16);roughness=.72+.27*rust;
      occlusion=rust;
    }else if(kind==='wood'||kind==='gunwood'){
      const plank=Math.floor(u*4),edge=u*4%1,wave=u*66+Math.sin(v*9+plank)*1.8;
      const vein=Math.sin(wave)*.6+Math.sin(wave*.47+v*5)*.4;
      const joint=kind==='wood'?1-clamp(Math.min(edge,1-edge)/.025,0,1):0;
      shade+=vein*8+Math.sin(plank*2.8)*5-joint*32;
      shade+=Math.max(0,1-Math.abs(edge-.045)/.018)*6;
      height+=vein*.025-joint*.12;occlusion=1-joint*.12;roughness=kind==='gunwood'?.82:.92;
    }else if(kind==='steel'){
      shade=(n-.5)*4+Math.sin(v*Math.PI*2)*3;roughness=.88;height=.5+(n-.5)*.008;
    }else if(kind==='cloth'){
      shade=(n-.5)*6+Math.sin(v*24+Math.sin(u*8))*.8;roughness=.95;height=.5+(n-.5)*.02;
    }
    const wear=masonry?1:kind==='wood'||kind==='sand'?.62:kind==='oxide'?0:.22;
    shade+=wear*((mid-.5)*24+(fine-.5)*26+grain*27-dirt*39);
    height+=wear*((fine-.5)*.085+grain*.058);
    roughness+=wear*(mid-.5)*.14;warm+=wear*dirt*5;
    if(kind==='concrete'||kind==='plaster'){
      roughness=(kind==='concrete'?.955:.926)+.044*(fine-.5)+.028*dirt;
    }
    heights[index]=height;
    for(let c=0;c<3;c++){
      dp.data[p+c]=kind==='oxide'?shade:clamp(palette[c]+shade+warm*(1-c),0,255);
      rp.data[p+c]=clamp((roughness+(n-.5)*.025)*255,0,255);
      ap.data[p+c]=occlusion*255;
    }
    dp.data[p+3]=rp.data[p+3]=ap.data[p+3]=255;
  }
  dc.putImageData(dp,0,0);rc.putImageData(rp,0,0);ac.putImageData(ap,0,0);
  dc.lineCap='round';
  for(let i=0;i<22;i++){
    const x=random()*size,y=random()*size;
    dc.strokeStyle=i%2?'rgba(255,245,219,.035)':'rgba(74,79,103,.025)';
    dc.lineWidth=8+random()*18;dc.beginPath();dc.moveTo(x,y);
    dc.quadraticCurveTo(x+size*.12,y-9,x+size*.3,y+7);dc.stroke();
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const p=(y*size+x)*4,dx=(heights[y*size+(x+1)%size]-heights[y*size+(x+size-1)%size])*1.6;
    const dy=(heights[((y+1)%size)*size+x]-heights[((y+size-1)%size)*size+x])*1.6,inv=1/Math.hypot(dx,dy,1);
    np.data[p]=(1-dx*inv)*127.5;np.data[p+1]=(1+dy*inv)*127.5;np.data[p+2]=(1+inv)*127.5;np.data[p+3]=255;
  }
  nc.putImageData(np,0,0);
  const maps={diff,nor:normal,rough,ao};surfaceCache.set(kind,maps);return maps;
}
  function surfaceMap(name,kind,repeat=1){
    const key=name+':'+kind+':'+repeat;if(textureCache.has(key))return textureCache.get(key);
    const map=new T.CanvasTexture(proceduralSurface(name)[kind]);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.setScalar(repeat);map.colorSpace=kind==='diff'?T.SRGBColorSpace:T.NoColorSpace;map.channel=0;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());pbrTextures.push(map);textureCache.set(key,map);return map;
  }
  function pbr(name,color=0xffffff,repeat=1){
  const relief=name==='sandstone'?1.12:name==='concrete'?.94:name==='plaster'?.72:.25;
  const material=new T.MeshStandardMaterial({
    map:surfaceMap(name,'diff',repeat),normalMap:surfaceMap(name,'nor',repeat),
    roughnessMap:surfaceMap(name,'rough',repeat),aoMap:surfaceMap(name,'ao',repeat),
    color,roughness:1,metalness:0,normalScale:new T.Vector2(relief,relief),aoMapIntensity:.35,envMapIntensity:.92
  });
  if(name==='plaster'||name==='concrete'||name==='sandstone'||name==='wood'){
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPaintWorld;varying vec3 vPaintNormal;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPaintWorld=(modelMatrix*vec4(position,1.0)).xyz;vPaintNormal=normalize(mat3(modelMatrix)*normal);');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPaintWorld;varying vec3 vPaintNormal;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 paintedNormal=abs(normalize(vPaintNormal));
        float edgePaint=smoothstep(.025,.18,1.0-max(max(paintedNormal.x,paintedNormal.y),paintedNormal.z));
        float footPaint=1.0-smoothstep(.08,1.8,vPaintWorld.y);
        vec2 faceUV=vec2(vPaintWorld.x+vPaintWorld.z,vPaintWorld.y);
        float stain=texture2D(map,faceUV*vec2(.073,.092)+.31).g;
        float damp=(1.-smoothstep(.10,.60,stain))*(.28+.32*footPaint);
        diffuseColor.rgb*=mix(vec3(1.0),vec3(.70,.73,.81),footPaint);
        diffuseColor.rgb*=1.-damp;
        float contactFoot=(1.-smoothstep(.0,.48,vPaintWorld.y))*(1.-paintedNormal.y);
        diffuseColor.rgb*=1.-vec3(.29,.26,.20)*contactFoot;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.18+vec3(.02,.018,.012),edgePaint*.65);
      `);
    };
    material.customProgramCacheKey=()=> 'melio-painted-v1';
  }
  return material;
}
  const stoneMat=pbr('plaster'),capMat=pbr('sandstone',0xD5BF99),brickMat=pbr('sandstone'),woodMat=pbr('wood'),woodBrace=pbr('wood',0xB7A18A);
  const clothDetail=surfaceMap('cloth','nor');
  function weatheredMetal(color,metalness){
    const maps=proceduralSurface('oxide'),s=maps.diff.width;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=s;
    const ctx=canvas.getContext('2d'),img=maps.diff.getContext('2d').getImageData(0,0,s,s);
    const mask=maps.ao.getContext('2d').getImageData(0,0,s,s).data;
    for(let i=0;i<img.data.length;i+=4){
      const rust=mask[i]/255,l=img.data[i]/224;
      img.data[i]=l*((color>>16)*(1-rust)+168*rust);
      img.data[i+1]=l*(((color>>8)&255)*(1-rust)+74*rust);
      img.data[i+2]=l*((color&255)*(1-rust)+32*rust);
    }
    ctx.putImageData(img,0,0);
    const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;pbrTextures.push(map);
    return new T.MeshStandardMaterial({map,metalness,roughness:.98,roughnessMap:surfaceMap('oxide','rough'),normalMap:surfaceMap('oxide','nor'),normalScale:new T.Vector2(.4,.4),envMapIntensity:.55});
  }
  const darkMat=weatheredMetal(0x273543,.4);
  const trimMat=pbr('sandstone',0xC9B28D),floorMaterial=pbr('sand',0xffffff,20);
  const containerBlue=weatheredMetal(0x2E8F8A,.18),containerRed=weatheredMetal(0xC9774F,.18);
  const stoneTex=stoneMat.map,floorTex=floorMaterial.map;
  const paintMat=new T.MeshBasicMaterial({color:0xF2C14E,transparent:true,opacity:.72,depthWrite:false});
  const solarElevation=18*Math.PI/180,solarAzimuth=-2.16;
  const sunDir=new T.Vector3(Math.cos(solarAzimuth)*Math.cos(solarElevation),Math.sin(solarElevation),Math.sin(solarAzimuth)*Math.cos(solarElevation));
  const sunTint=new T.Color(1,.565,.275);
  function eveningSky(){
    const w=1024,h=512,rgba=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat;
    const random=seeded(8245),grid=Float32Array.from({length:16384},random);
    function noise(x,y){
      const a=Math.floor(x),b=Math.floor(y),i=a&127,j=(a+1)&127,k=(b&127)*128,l=((b+1)&127)*128;
      let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
      return (grid[k+i]*(1-u)+grid[k+j]*u)*(1-v)+(grid[l+i]*(1-u)+grid[l+j]*u)*v;
    }
    for(let y=0;y<h;y++){
      const lat=Math.PI*((y+.5)/h-.5),up=Math.sin(lat),flat=Math.cos(lat);
      const haze=Math.exp(-Math.abs(up)*5.2),ground=clamp(-up*9,0,1);
      const cloudBand=clamp((up-.04)*6,0,1)*clamp((.88-up)*3,0,1);
      for(let x=0;x<w;x++){
        const lon=2*Math.PI*((x+.5)/w-.5),dx=flat*Math.cos(lon),dz=flat*Math.sin(lon);
        const d=Math.max(0,1-(dx*sunDir.x+up*sunDir.y+dz*sunDir.z));
        const disk=clamp((.00021-d)*10000,0,1);
        const glow=1.48*Math.exp(-d*6)+3.6*Math.exp(-d*110)+92*disk;
        let cloud=0;
        if(cloudBand>0){
          const a=dx*5+dz*2,b=up*16+dz*2;
          const n=.55*noise(a,b)+.27*noise(a*2,b*2)+.13*noise(a*5,b*5)+.05*noise(a*14,b*14);
          cloud=cloudBand*clamp((n-.51)*5,0,1)*(1-Math.exp(-d*45));
        }
        const i=(y*w+x)*4;
        rgba[i]=half((.12+.92*haze+cloud*.53+glow*sunTint.r)*(1-ground)+ground*.23);
        rgba[i+1]=half((.25+.34*haze+cloud*.27+glow*sunTint.g)*(1-ground)+ground*.157);
        rgba[i+2]=half((.61-.23*haze+cloud*.09+glow*sunTint.b)*(1-ground)+ground*.137);
        rgba[i+3]=half(1);
      }
    }
    const tex=new T.DataTexture(rgba,w,h,T.RGBAFormat,T.HalfFloatType);
    tex.colorSpace=T.LinearSRGBColorSpace;tex.mapping=T.EquirectangularReflectionMapping;
    tex.wrapS=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
    return tex;
  }
  const skyTex=eveningSky(),pmrem=new T.PMREMGenerator(renderer);
  const environment=pmrem.fromEquirectangular(skyTex).texture;
  pmrem.dispose();scene.environment=environment;viewScene.environment=environment;
  skyTex.mapping=T.UVMapping;
  const domeGeo=new T.SphereGeometry(110,64,32),skyUV=domeGeo.attributes.uv;
  for(let i=0;i<skyUV.count;i++)skyUV.setX(i,1-skyUV.getX(i));
  const skyDome=new T.Mesh(domeGeo,new T.MeshBasicMaterial({map:skyTex,side:T.BackSide,depthWrite:false,fog:false}));
  skyDome.name='MELIO_EVENING_HDR';skyDome.renderOrder=-10;skyDome.frustumCulled=false;scene.add(skyDome);
  // Shared by both maps. Keep the shadow direction aligned with the HDR sun.
  scene.background=new T.Color(0xffd0a4);
  scene.fog=new T.FogExp2();
  const skylight=new T.HemisphereLight(0xd6edff,0x7087c9,.68);
  const sun=new T.DirectionalLight(0xffcd98,3.35);
  sun.position.copy(sunDir).multiplyScalar(65);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-44,right:44,top:21,bottom:-17,near:1,far:120});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00012;sun.shadow.normalBias=.018;sun.shadow.autoUpdate=true;
  scene.add(sun,skylight);
  function setAtmosphere(mode){
    const nexus=mode==='SPIKE';
    scene.fog.color.setHex(nexus?0xbad2e6:0xf4cfaa);
    scene.fog.density=nexus ? .007 : .0085;
    skylight.groundColor.setHex(nexus?0x608ae0:0x7087c9);
  }
  setAtmosphere(gameMode);
  const floor=new T.Mesh(new T.PlaneGeometry(64,64),floorMaterial);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);worldTargets.push(floor);
  // Screen-space ambient occlusion runs before the first-person weapon pass.
  const postScene=new T.Scene(),postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const sceneTarget=new T.WebGLRenderTarget(1,1,{type:renderer.capabilities.isWebGL2?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true});sceneTarget.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const postVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const bloomTargetA=new T.WebGLRenderTarget(1,1,{type:renderer.capabilities.isWebGL2?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false});
const bloomTargetB=new T.WebGLRenderTarget(1,1,{type:renderer.capabilities.isWebGL2?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false});
const bloomScene=new T.Scene();
const bloomExtract=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{source:{value:sceneTarget.texture},texel:{value:new T.Vector2(1,1)}},vertexShader:postVertex,fragmentShader:`
  precision highp float;varying vec2 vUv;uniform sampler2D source;uniform vec2 texel;
  void main(){
    vec3 c=(texture2D(source,vUv+texel*vec2(-.5,-.5)).rgb+texture2D(source,vUv+texel*vec2(.5,-.5)).rgb+
            texture2D(source,vUv+texel*vec2(-.5,.5)).rgb+texture2D(source,vUv+texel*vec2(.5,.5)).rgb)*.25;
    float peak=max(max(c.r,c.g),c.b);
    float light=mix(dot(c,vec3(.2126,.7152,.0722)),peak,.25);
    gl_FragColor=vec4(c*smoothstep(.78,1.55,light)/(1.+.22*peak),1.);
  }`});
const bloomBlur=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{source:{value:bloomTargetA.texture},direction:{value:new T.Vector2(1,0)}},vertexShader:postVertex,fragmentShader:`
  precision highp float;varying vec2 vUv;uniform sampler2D source;uniform vec2 direction;
  void main(){
    vec3 c=texture2D(source,vUv).rgb*.227027;
    c+=(texture2D(source,vUv+direction*1.384615).rgb+texture2D(source,vUv-direction*1.384615).rgb)*.316216;
    c+=(texture2D(source,vUv+direction*3.230769).rgb+texture2D(source,vUv-direction*3.230769).rgb)*.070270;
    gl_FragColor=vec4(c,1.0);
  }`});
const bloomQuad=new T.Mesh(new T.PlaneGeometry(2,2),bloomExtract);bloomScene.add(bloomQuad);
const postMaterial=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:true,extensions:{derivatives:true},
  uniforms:{colorBuffer:{value:sceneTarget.texture},depthBuffer:{value:sceneTarget.depthTexture},bloomBuffer:{value:bloomTargetA.texture},bloomStrength:{value:0},inverseProjection:{value:camera.projectionMatrixInverse},resolution:{value:new T.Vector2(1,1)},aoStrength:{value:.6}},
  vertexShader:postVertex,fragmentShader:`
    precision highp float;varying vec2 vUv;
    uniform sampler2D colorBuffer,depthBuffer,bloomBuffer;uniform mat4 inverseProjection;
    uniform vec2 resolution;uniform float aoStrength,bloomStrength;
    uniform sampler2D volumeImage;uniform bool volumeOn;
    uniform mat3 shutterTurns[7];
    uniform int shutterCount;
    vec3 worldExposure(){
      vec3 sum=texture2D(colorBuffer,vUv).rgb;
      if(shutterCount==0)return sum;
      vec2 scale=vec2(inverseProjection[0][0],inverseProjection[1][1]);
      vec3 ray=vec3((vUv*2.-1.)*scale,-1.);
      float weight=1.;
      for(int i=0;i<7;i++){
        if(i>=shutterCount)break;
        vec3 r=shutterTurns[i]*ray;
        if(r.z>=-.001)continue;
        vec2 uv=.5-.5*r.xy/(r.z*scale);
        if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
        sum+=texture2D(colorBuffer,uv).rgb;
        weight+=1.;
      }
      return sum/weight;
    }
    vec3 viewPosition(vec2 uv){float z=texture2D(depthBuffer,clamp(uv,vec2(.001),vec2(.999))).x;vec4 p=inverseProjection*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
    void main(){
      vec3 rgb=worldExposure();float depth=texture2D(depthBuffer,vUv).r;
      if(depth<.9998&&aoStrength>.01){
        vec3 p=viewPosition(vUv),n=cross(dFdx(p),dFdy(p));n/=max(length(n),.00001);if(dot(n,-p)<0.)n=-n;
        float radius=clamp(.5/max(-p.z,.3),.002,.065),occlusion=0.;
        for(int i=0;i<8;i++){
          float f=float(i)+.5,a=f*2.399963+.25;
          vec2 offset=vec2(cos(a)*resolution.y/resolution.x,sin(a))*radius*(.12+.88*f/8.);
          vec3 delta=viewPosition(vUv+offset)-p;float distance=length(delta);
          occlusion+=max(0.,dot(n,delta/max(distance,.001))-.13)*(1.-smoothstep(.04,.9,distance));
        }
        float shade=clamp(occlusion*.27*aoStrength,0.,.32);
        rgb*=vec3(1.-shade,1.-shade*.92,1.-shade*.67);
      }
      if(bloomStrength>0.)rgb+=texture2D(bloomBuffer,vUv).rgb*vec3(1.,.94,.84)*bloomStrength;
      if(volumeOn){
        vec4 fogLight=texture2D(volumeImage,vUv);
        float linearD=min(length(viewPosition(vUv))/40.,1.);
        rgb+=fogLight.rgb*(1.-smoothstep(.012,.10,fogLight.a-linearD));
      }
      // Apply the renderer's ACES exposure once, after all linear HDR effects.
      gl_FragColor=vec4(rgb,1.);
      #include <tonemapping_fragment>
      rgb=gl_FragColor.rgb;
      float luminance=dot(rgb,vec3(.2126,.7152,.0722));
      rgb=mix(vec3(luminance),rgb,1.12);
      float shadows=1.-smoothstep(.04,.46,luminance);
      float lights=smoothstep(.48,.94,luminance);
      rgb+=.14*luminance*(1.-luminance)*(luminance-.45);
      rgb*=vec3(1.)+shadows*vec3(-.095,.012,.135)+lights*vec3(.06,.008,-.085);
      rgb+=shadows*vec3(.003,.008,.018);
      vec2 edge=2.*vUv-1.;
      rgb*=1.-.21*smoothstep(.14,1.92,dot(edge,edge));
      rgb=clamp(rgb,0.,1.);
      rgb=mix(rgb*12.92,1.055*pow(rgb,vec3(1./2.4))-.055,step(vec3(.0031308),rgb));
      gl_FragColor=vec4(rgb,1.);
    }`});
postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),postMaterial));let useAO=true;
const shutterTurns=Array.from({length:7},()=>new T.Matrix3());
const shutterPrev=new T.Quaternion(),shutterDelta=new T.Quaternion(),shutterStep=new T.Quaternion(),shutterMatrix=new T.Matrix4();
let shutterReady=false,shutterFov=0,shutterAspect=0;
postMaterial.uniforms.shutterTurns={value:shutterTurns};
postMaterial.uniforms.shutterCount={value:0};
function updateShutter(dt,postEnabled){
  const count=postMaterial.uniforms.shutterCount;
  count.value=0;
  if(!postEnabled||qualityMode==='LÉGER'||gameState!=='PLAYING'||player.dead){
    shutterReady=false;return;
  }
  const valid=shutterReady&&dt>0&&dt<.1&&camera.fov===shutterFov&&camera.aspect===shutterAspect;
  shutterDelta.copy(camera.quaternion).invert().multiply(shutterPrev);
  shutterPrev.copy(camera.quaternion);
  shutterReady=true;shutterFov=camera.fov;shutterAspect=camera.aspect;
  if(!valid)return;
  const angle=2*Math.acos(Math.min(1,Math.abs(shutterDelta.w)));
  const scale=camera.projectionMatrixInverse.elements[5];
  if(angle>.95||angle<.001*scale)return;
  // Integrate the last 9 ms of rotation, capped at 2% of screen height.
  const span=Math.min(.65,.009/dt,.04*scale/angle);
  const n=qualityMode==='ULTRA'?7:qualityMode==='ÉLEVÉE'?5:3;
  count.value=n;
  for(let i=0;i<n;i++){
    shutterStep.identity().slerp(shutterDelta,span*(i+1)/n);
    shutterTurns[i].setFromMatrix4(shutterMatrix.makeRotationFromQuaternion(shutterStep));
  }
}
  const torch=new T.SpotLight(0xffefd7,0,17,.213,.49,1.55);
  torch.shadow.mapSize.set(512,512);torch.shadow.camera.near=.08;
  torch.shadow.bias=-.00045;torch.shadow.normalBias=.012;
  torch.castShadow=true;torch.visible=false;scene.add(torch,torch.target);
  const fogPass=new T.Scene(),fogBuffer=new T.WebGLRenderTarget(1,1,{type:sceneTarget.texture.type,depthBuffer:false});
  const shafts={
    depthTex:{value:sceneTarget.depthTexture},invProj:{value:camera.projectionMatrixInverse},eyeWorld:{value:camera.matrixWorld},
    solarDepth:{value:null},solarVP:{value:sun.shadow.matrix},solarDir:{value:sunDir},
    lampDepth:{value:null},lampVP:{value:torch.shadow.matrix},lampPos:{value:torch.position},
    lampAxis:{value:new T.Vector3()},power:{value:0},steps:{value:24}
  };
  const shaftMat=new T.ShaderMaterial({uniforms:shafts,vertexShader:postVertex,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:`
    varying vec2 vUv;
    uniform sampler2D depthTex,solarDepth,lampDepth;
    uniform mat4 invProj,eyeWorld,solarVP,lampVP;
    uniform vec3 lampPos,lampAxis,solarDir;
    uniform float power;
    uniform int steps;
    #include <packing>
    float litAt(sampler2D tex,vec4 q,float bias){
      if(q.w<=0.)return 0.;
      vec3 s=q.xyz/q.w;
      if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 0.;
      return step(s.z-bias,unpackRGBAToDepth(texture2D(tex,s.xy)));
    }
    float windowMask(vec3 p){
      float travel=(-29.49-p.x)/solarDir.x;
      vec2 yz=p.yz+solarDir.yz*travel;
      yz.y-=14.*clamp(floor(yz.y/14.+.5),-1.,1.);
      float rim=min(min(yz.x-.60,4.76-yz.x),3.51-abs(yz.y));
      if(rim<=0.||travel<0.)return 0.;
      float pen=.02+.012*travel;
      float post=abs(yz.y-.72*clamp(floor(yz.y/.72+.5),-4.,4.));
      float rail=min(abs(yz.x-1.64),abs(yz.x-3.36));
      return smoothstep(0.,pen,rim)*smoothstep(.056-pen,.056+pen,min(post,rail));
    }
    void main(){
      float z=texture2D(depthTex,vUv).r;
      vec4 viewP=invProj*vec4(vUv*2.-1.,z*2.-1.,1.);
      vec3 eye=eyeWorld[3].xyz,delta=mat3(eyeWorld)*(viewP.xyz/viewP.w);
      float distanceToScene=length(delta);
      vec3 ray=delta/max(distanceToScene,.001);
      float endT=min(distanceToScene,40.);
      if(ray.y<-.001)endT=min(endT,max(0.,(eye.y-.145)/-ray.y));
      float startT=0.;
      if(power<=0.){
        if(eye.x>-21. && ray.x>=0.)endT=0.;
        if(ray.x<-.001)startT=max(0.,(-21.-eye.x)/ray.x);
        if(ray.x>.001)endT=min(endT,(-21.-eye.x)/ray.x);
      }else endT=min(endT,18.);
      vec2 sum=vec2(0.);
      if(endT>startT){
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        for(int i=0;i<40;i++){
          if(i>=steps)break;
          float u=(float(i)+jitter)/float(steps);
          float t=mix(startT,endT,u*u);
          float ds=2.*u*(endT-startT)/float(steps);
          vec3 p=eye+ray*t;
          if(p.x< -21. && p.x> -29.49 && p.y<4.8){
            float opening=windowMask(p);
            if(opening>0.)sum.x+=ds*opening*litAt(solarDepth,solarVP*vec4(p,1.),.00028);
          }
          if(power>0.){
            vec3 d=p-lampPos;
            float axial=dot(d,lampAxis);
            if(axial>.08 && axial<17.){
              float cone=1.-smoothstep(.105,.216,length(d-axial*lampAxis)/axial);
              if(cone>0.)sum.y+=ds*cone*litAt(lampDepth,lampVP*vec4(p,1.),.00008)/(1.+.21*axial*axial);
            }
          }
        }
      }
      float phase=.55+.65*pow(max(0.,dot(ray,solarDir)),4.);
      vec3 scatter=vec3(1.,.61,.26)*phase*.37*(1.-exp(-.235*sum.x))
          +vec3(1.,.91,.73)*power*.23*(1.-exp(-.85*sum.y));
      gl_FragColor=vec4(scatter,min(distanceToScene/40.,1.));
    }`});
  fogPass.add(new T.Mesh(new T.PlaneGeometry(2,2),shaftMat));
  postMaterial.uniforms.volumeImage={value:fogBuffer.texture};
  postMaterial.uniforms.volumeOn={value:false};
  function aimTorch(){
    const west=clamp((-camera.position.x-20)/4,0,1)*clamp((20-Math.abs(camera.position.z))/3,0,1);
    const active=west>0&&!player.dead&&equipped<4&&drinkTime<=0&&matchActive();
    lampMount.visible=active;
    torch.visible=active&&renderer.shadowMap.enabled;
    shafts.power.value=torch.visible?west:0;
    if(!torch.visible)return;
    torch.intensity=west*46;
    lampMount.updateWorldMatrix(true,false);
    torch.position.set(0,0,-.076).applyMatrix4(lampMount.matrixWorld).applyMatrix4(camera.matrixWorld);
    torch.target.position.set(0,0,-10).applyMatrix4(camera.matrixWorld);
    shafts.lampAxis.value.subVectors(torch.target.position,torch.position).normalize();
  }
  function scatterVolume(){
    const enabled=renderer.shadowMap.enabled&&sun.shadow.map&&camera.position.x<19;
    postMaterial.uniforms.volumeOn.value=!!enabled;
    if(!enabled)return;
    shafts.steps.value=qualityMode==='ULTRA'?40:qualityMode==='ÉLEVÉE'?30:18;
    shafts.solarDepth.value=sun.shadow.map.texture;
    shafts.lampDepth.value=torch.shadow.map?torch.shadow.map.texture:sun.shadow.map.texture;
    renderer.setRenderTarget(fogBuffer);renderer.clear();renderer.render(fogPass,postCamera);
  }
  const waterY=.145,mirrorCamera=new T.PerspectiveCamera();
  const mirrorTarget=new T.WebGLRenderTarget(1,1,{type:sceneTarget.texture.type,depthBuffer:true});
  const mirrorVP=new T.Matrix4(),waterClip=new T.Plane(),clip4=new T.Vector4(),farCorner=new T.Vector4();
  const waterUniforms={mirrorImage:{value:mirrorTarget.texture},skyImage:{value:skyTex},
    mirrorVP:{value:mirrorVP},clockSeconds:{value:0},liveMirror:{value:false}};
  const water=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:waterUniforms,
    vertexShader:`
      uniform mat4 mirrorVP;
      varying vec3 waterPoint;
      varying vec4 projected;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        waterPoint=world.xyz;projected=mirrorVP*world;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 waterPoint;
      varying vec4 projected;
      uniform sampler2D mirrorImage,skyImage;
      uniform float clockSeconds;
      uniform bool liveMirror;
      void main(){
        vec3 eye=normalize(cameraPosition-waterPoint);
        float t=clockSeconds;
        vec2 p=waterPoint.xz;
        float rangeFade=1.-smoothstep(5.,29.,length(cameraPosition-waterPoint));
        float a=sin(dot(p,vec2(4.1,7.3))+1.13*t+.65*sin(p.x*1.6-t*.6));
        float b=sin(dot(p,vec2(-9.4,3.8))-.88*t+.42*a);
        float c=sin(dot(p,vec2(13.6,18.3))+1.85*t+b)*rangeFade;
        vec2 slope=vec2(.52*a-.6*b+.28*c,.79*a+.38*b+.31*c);
        vec3 n=normalize(vec3(.045*slope.x,1.,.045*slope.y));
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        vec3 reflection;
        if(liveMirror){
          vec2 uv=projected.xy/max(projected.w,.001)*.5+.5;
          vec2 border=min(uv,1.-uv);
          float edge=smoothstep(.0,.035,min(border.x,border.y));
          uv+=slope*vec2(.004,.012)*edge*(.25+.75*rangeFade);
          reflection=texture2D(mirrorImage,clamp(uv,vec2(.001),vec2(.999))).rgb;
        }else{
          vec3 ray=reflect(-eye,n);
          reflection=texture2D(skyImage,vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5)).rgb;
        }
        vec3 tint=vec3(.024,.088,.103);
        gl_FragColor=vec4(mix(tint,min(reflection,vec3(6.)),.75+.23*fresnel),
          liveMirror?.52+.39*fresnel:.32+.29*fresnel);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  water.rotation.x=-Math.PI/2;water.position.y=waterY;water.name='MELIO_FLOOD';
  water.renderOrder=-2;scene.add(water);
  function alignMirror(){
    const m=mirrorCamera,q=camera.quaternion;
    m.position.copy(camera.position);m.position.y=2*waterY-camera.position.y;
    m.quaternion.set(-q.x,q.y,-q.z,q.w);m.updateMatrixWorld(true);
    m.near=camera.near;m.far=camera.far;
    m.projectionMatrix.copy(camera.projectionMatrix);
    mirrorVP.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);
    // Oblique near plane: reject geometry below the water, including the dry floor.
    waterClip.normal.set(0,1,0);waterClip.constant=-waterY;
    waterClip.applyMatrix4(m.matrixWorldInverse);
    clip4.set(waterClip.normal.x,waterClip.normal.y,waterClip.normal.z,waterClip.constant);
    farCorner.set(Math.sign(clip4.x),Math.sign(clip4.y),1,1).applyMatrix4(camera.projectionMatrixInverse);
    const span=clip4.dot(farCorner);
    if(span<.001)return false;
    clip4.multiplyScalar(2/span);
    const e=m.projectionMatrix.elements;
    e[2]=clip4.x;e[6]=clip4.y;e[10]=clip4.z+1;e[14]=clip4.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    return true;
  }
  function drawMirror(){
    waterUniforms.clockSeconds.value=elapsed;
    const active=qualityMode!=='LÉGER'&&(qualityMode!=='AUTO'||(useAO&&pixelBudget>=600000))
      &&camera.position.y>waterY+.01&&alignMirror();
    waterUniforms.liveMirror.value=active;
    if(!active)return;
    const target=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
    water.visible=false;skyDome.position.copy(mirrorCamera.position);
    if(sun.shadow.map)renderer.shadowMap.autoUpdate=false;
    try{
      renderer.setRenderTarget(mirrorTarget);renderer.clear();renderer.render(scene,mirrorCamera);
    }finally{
      renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=auto;
      skyDome.position.copy(camera.position);water.visible=true;
    }
  }
  function renderWorld(realDt){
  skyDome.position.copy(camera.position);
  aimTorch();
  drawMirror();
  const postEnabled=useAO&&renderer.capabilities.isWebGL2;
  updateShutter(realDt,postEnabled);
  const bloomEnabled=postEnabled&&(qualityMode==='ÉLEVÉE'||qualityMode==='ULTRA');
  postMaterial.uniforms.bloomStrength.value=bloomEnabled?.125:0;
  if(postEnabled){
    renderer.setRenderTarget(sceneTarget);renderer.clear();renderer.render(scene,camera);
    scatterVolume();
    if(bloomEnabled){
      bloomQuad.material=bloomExtract;
      renderer.setRenderTarget(bloomTargetA);renderer.clear();renderer.render(bloomScene,postCamera);
      bloomQuad.material=bloomBlur;bloomBlur.uniforms.source.value=bloomTargetA.texture;
      bloomBlur.uniforms.direction.value.set(1/bloomTargetA.width,0);
      renderer.setRenderTarget(bloomTargetB);renderer.clear();renderer.render(bloomScene,postCamera);
      bloomBlur.uniforms.source.value=bloomTargetB.texture;bloomBlur.uniforms.direction.value.set(0,1/bloomTargetB.height);
      renderer.setRenderTarget(bloomTargetA);renderer.clear();renderer.render(bloomScene,postCamera);
    }
    renderer.setRenderTarget(null);renderer.clear();renderer.render(postScene,postCamera);
  }else{renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,camera);}
  renderer.clearDepth();
  // Rotate camera and model together only while drawing, preserving local muzzle coordinates.
  viewScene.quaternion.copy(camera.quaternion);viewCamera.quaternion.copy(camera.quaternion);
  gunLight.position.copy(sunDir).applyQuaternion(skyInverse.copy(camera.quaternion).invert());
  try{renderer.render(viewScene,viewCamera);}
  finally{viewScene.quaternion.identity();viewCamera.quaternion.identity();viewScene.updateMatrixWorld(true);viewCamera.updateMatrixWorld();}
}

  function boxGeometry(w,h,d){
    const bevel=Math.min(.045,w*.12,h*.12,d*.12),shape=new T.Shape(),x=w/2-bevel,y=h/2-bevel;
    shape.moveTo(-x,-y);shape.lineTo(x,-y);shape.lineTo(x,y);shape.lineTo(-x,y);shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{depth:d-bevel*2,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,steps:1,curveSegments:1});geometry.translate(0,0,-d/2+bevel);
    const p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv;
    for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));uv.setXY(i,(ax>ay&&ax>az?p.getZ(i):p.getX(i))/3,(ay>ax&&ay>az?p.getZ(i):p.getY(i))/3);}return geometry;
  }
  function block(x,z,w,h,d,material=stoneMat,solid=true,y=0){
    const mesh=new T.Mesh(boxGeometry(w,h,d),material);mesh.position.set(x,y+h/2,z);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.worldBlock=true;scene.add(mesh);worldTargets.push(mesh);
    const uv=mesh.geometry.attributes.uv,offset=seeded(Math.round(x*19381+z*57371+h*821+y*97));
    const du=offset(),dv=offset(),scale=material===woodMat||material===woodBrace?1:.54;
    for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*scale+du,uv.getY(j)*scale+dv);
    if(solid)colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:y,maxY:y+h,material:material===woodMat?'wood':[darkMat,containerBlue,containerRed].includes(material)?'metal':'stone'});return mesh;
  }
  function batchMeshes(meshes,parent,keepTargets=false,indexed=false){
    const groups=new Map(),batches=[];
    for(const mesh of meshes){mesh.updateMatrix();const transformed=mesh.geometry.clone().applyMatrix4(mesh.matrix),geometry=!indexed&&transformed.index?transformed.toNonIndexed():transformed;if(geometry!==transformed)transformed.dispose();if(!groups.has(mesh.material))groups.set(mesh.material,[]);groups.get(mesh.material).push(geometry);if(keepTargets)mesh.visible=false;else{parent.remove(mesh);mesh.geometry.dispose();}}
    for(const [material,geometries] of groups){const length=geometries.reduce((sum,g)=>sum+g.attributes.position.count,0),geometry=new T.BufferGeometry();for(const name of ['position','normal','uv']){const size=name==='uv'?2:3,data=new Float32Array(length*size);let offset=0;for(const g of geometries){data.set(g.attributes[name].array,offset);offset+=g.attributes[name].array.length;}geometry.setAttribute(name,new T.BufferAttribute(data,size));}
      // Keep high-resolution anatomical surfaces indexed when batching. Plates
      // can be non-indexed, so assign their vertices sequential indices.
      if(indexed){
        const indices=[];
        let start=0;
        for(const g of geometries){
          const count=g.attributes.position.count;
          if(g.index){for(const i of g.index.array)indices.push(start+i);}
          else{for(let i=0;i<count;i++)indices.push(start+i);}
          start+=count;
        }
        geometry.setIndex(indices);
      }
      geometry.computeBoundingBox();geometry.computeBoundingSphere();geometries.forEach(g=>g.dispose());const batch=new T.Mesh(geometry,material);batch.castShadow=parent===scene;batch.receiveShadow=parent===scene;batch.matrixAutoUpdate=false;parent.add(batch);batches.push(batch);}return batches;
  }
  // Plane rotated -90° about X: texture row zero is the +Z side.
  function bakeGroundAO(material,volumes){
    const size=1024,step=64/size,mask=new Uint8Array(size*size).fill(255);
    for(const c of volumes){
      if(c.minY>.05)continue;
      const crate=c.material==='wood',radius=crate?.63:1.04;
      const left=Math.max(0,Math.floor((32+c.minX-radius)/step));
      const right=Math.min(size,Math.ceil((32+c.maxX+radius)/step));
      const top=Math.max(0,Math.floor((32-c.maxZ-radius)/step));
      const bottom=Math.min(size,Math.ceil((32-c.minZ+radius)/step));
      for(let j=top;j<bottom;j++){
        const z=32-(j+.5)*step,dz=Math.max(c.minZ-z,z-c.maxZ,0);
        for(let i=left;i<right;i++){
          const x=(i+.5)*step-32,dx=Math.max(c.minX-x,x-c.maxX,0);
          const d=Math.sqrt(dx*dx+dz*dz);
          if(d>=radius)continue;
          const fade=1-d/radius,tight=Math.max(0,1-d/.21);
          const amount=(crate?.56:.4)*fade*fade+.29*tight*tight;
          const k=j*size+i;
          mask[k]=Math.max(32,Math.round(mask[k]*(1-amount)));
        }
      }
    }
    const tex=new T.DataTexture(mask,size,size,renderer.capabilities.isWebGL2?T.RedFormat:T.LuminanceFormat);
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.channel=0;tex.needsUpdate=true;material.aoMap=tex;material.aoMapIntensity=.94;
    return material;
  }
  const westBays=[-14,0,14],grilleX=-29.49,barPitch=.72;
  function growIvy(){
    const rng=seeded(62381),positions=[],colors=[],indices=[];
    const outline=[[0,.24],[-.34,.04],[-.22,.33],[-.56,.42],[-.26,.59],[-.29,.79],[0,1.12],[.29,.79],[.26,.59],[.56,.42],[.22,.33],[.34,.04]];
    const stems=new T.Group();
    scene.add(stems);
    for(const bay of westBays){
      for(const lane of [-4,-3,-1,0,2,3,4]){
        let x=-29.24,y=4.88,z=bay+lane*barPitch;
        const count=8+Math.floor(rng()*9)+(Math.abs(lane)>=3?7:0);
        const phase=rng()*6.28;
        for(let j=0;j<count;j++){
          const xx=-29.21+.068*Math.sin(j*.72+phase);
          const yy=y-.105-rng()*.042,zz=bay+lane*barPitch+.14*Math.sin(j*.47+phase);
          const segment=new T.Mesh(new T.CylinderGeometry(.009,.007,1,5),woodBrace);
          segment.position.set((x+xx)/2,(y+yy)/2,(z+zz)/2);
          const axis=new T.Vector3(xx-x,yy-y,zz-z);
          segment.scale.y=axis.length();segment.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
          stems.add(segment);
          x=xx;y=yy;z=zz;
          const tilt=(j%2?1:-1)*(.35+rng()*.79),s=Math.sin(tilt),c=Math.cos(tilt);
          const length=(.19+rng()*.145)*(1-.32*j/count),twist=rng()*.72-.36;
          const hue=.68+.48*rng(),start=positions.length/3;
          function vertex(u,v,ridge){
            positions.push(x+length*(ridge+u*twist+.12*v),y+length*(u*s-v*c),z+length*(u*c+v*s));
            colors.push(.071*hue,.22*hue,.028*hue);
          }
          vertex(0,.48,.15);
          for(let k=0;k<outline.length;k++){
            const [u,v]=outline[k];vertex(u,v,0);
            indices.push(start,start+1+k,start+1+(k+1)%outline.length);
          }
          const petiole=positions.length/3;
          vertex(-.018,0,0);vertex(.018,0,0);vertex(0,.49,.155);
          indices.push(petiole,petiole+1,petiole+2);
        }
      }
    }
    batchMeshes(stems.children.slice(),stems);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const blades=geo.toNonIndexed();geo.dispose();
    const rib=new Float32Array(blades.attributes.position.count*2);
    for(let i=0;i<rib.length;i+=6){
      rib[i+2]=1;rib[i+5]=1;
      if((i/6)%13===12)rib[i]=rib[i+1]=.5;
    }
    blades.setAttribute('ribCoord',new T.BufferAttribute(rib,2));
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.84,metalness:0});
    mat.customProgramCacheKey=()=> 'melio-ivy-sun-v1';
    mat.onBeforeCompile=shader=>{
      // Use the shadowed directional radiance, not an emissive overlay.
      const chunk=T.ShaderChunk.lights_fragment_begin;
      shader.vertexShader='attribute vec2 ribCoord;varying vec2 vRib;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRib=ribCoord;');
      shader.fragmentShader='varying vec2 vRib;\n'+shader.fragmentShader;
      const insert=chunk.indexOf('RE_Direct(',chunk.indexOf('getDirectionalLightInfo('));
      const transmission=`
        {
          float rear=max(0.,-dot(geometryNormal,directLight.direction));
          float alignSun=max(0.,-dot(geometryViewDir,directLight.direction));
          float tissue=smoothstep(.002,.047,min(vRib.x,vRib.y));
          float glow=rear*(.18+1.32*pow(alignSun,4.))*mix(.36,1.,tissue);
          reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.95,1.32,.42)*glow;
        }
      `;
      if(insert>=0)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',chunk.slice(0,insert)+transmission+chunk.slice(insert));
    };
    const leaves=new T.Mesh(blades,mat);leaves.name='MELIO_IVY';
    leaves.receiveShadow=true;leaves.castShadow=false;scene.add(leaves);
  }
  growIvy();
  function westFacade(material){
    // Keep the original boundary for shots and pathfinding, outside the render batches.
    const boundary=block(-30,0,1.2,8,61,material);
    boundary.updateMatrixWorld(true);boundary.userData.worldBlock=false;scene.remove(boundary);
    const frame=new T.Group(),iron=new T.Group();scene.add(frame,iron);
    function piece(root,mat,x,y,z,w,h,d){
      const m=new T.Mesh(boxGeometry(w,h,d),mat);
      m.position.set(x,y,z);root.add(m);
    }
    let edge=-30.5;
    for(const z of westBays){
      const left=z-3.6;
      piece(frame,material,-30,4,(edge+left)/2,1.2,8,left-edge);
      piece(frame,material,-30,.26,z,1.2,.52,7.2);
      piece(frame,material,-30,6.42,z,1.2,3.16,7.2);
      for(const y of [.53,4.83])piece(frame,capMat,-29.95,y,z,1.32,.14,7.42);
      for(const side of [-1,1])piece(frame,capMat,-29.42,2.68,z+side*3.59,.18,4.24,.15);
      for(let j=-4;j<=4;j++)piece(iron,darkMat,grilleX,2.68,z+j*barPitch,.065,4.24,.098);
      for(const y of [1.64,3.36])piece(iron,darkMat,grilleX,y,z,.075,.09,7.12);
      edge=z+3.6;
    }
    piece(frame,material,-30,4,(edge+30.5)/2,1.2,8,30.5-edge);
    for(const mesh of batchMeshes(frame.children.slice(),frame))mesh.castShadow=mesh.receiveShadow=true;
    // The thin bars use an analytic area shadow so shadow-map resolution cannot alias them.
    for(const mesh of batchMeshes(iron.children.slice(),iron))mesh.receiveShadow=true;
  }
  function windowLight(mat){
    mat.customProgramCacheKey=()=> 'west-window-penumbra-v1';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.westSun={value:sunDir};
      shader.uniforms.westPane={value:new T.Vector3(grilleX,westBays[2],barPitch)};
      shader.vertexShader='varying vec3 vGroundPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvGroundPos=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 vGroundPos;uniform vec3 westSun,westPane;\n'+shader.fragmentShader
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
        float travel=(westPane.x-vGroundPos.x)/westSun.x;
        vec2 pane=vGroundPos.zy+westSun.zy*travel;
        float bay=clamp(floor(pane.x/westPane.y+.5),-1.,1.);
        float lateral=pane.x-bay*westPane.y;
        vec2 pixel=.5*fwidth(pane);
        if(travel>0. && abs(lateral)<3.6 && pane.y>.52 && pane.y<4.84){
          // Project the solar disc onto the oblique window plane.
          float radius=.012*travel;
          vec2 blur=max(pixel,vec2(.005)+radius*vec2(1.63,1.13));
          float post=abs(lateral-westPane.z*floor(lateral/westPane.z+.5));
          float rail=min(abs(pane.y-1.64),abs(pane.y-3.36));
          vec2 dist=vec2(post,rail),halfBar=vec2(.049,.045);
          vec2 coverage=smoothstep(-blur,blur,dist+halfBar)-smoothstep(-blur,blur,dist-halfBar);
          coverage.x*=1.-smoothstep(3.12,3.48,abs(lateral));
          float light=(1.-coverage.x)*(1.-coverage.y);
          reflectedLight.directDiffuse*=light;
          reflectedLight.directSpecular*=light;
        }`);
    };
    return mat;
  }
  function decorateMap(mode){
  const root=new T.Group();root.name='MELIO_DECOR_'+mode;scene.add(root);
  const fabric=pbr('cloth',0x2E8F8A),potMaterial=new T.MeshStandardMaterial({color:0xC9774F,roughness:.93});
  const lampMaterial=new T.MeshStandardMaterial({color:0xF2C14E,emissive:0xF2C14E,emissiveIntensity:.18,roughness:.8});
  function cube(x,y,z,w,h,d,material){const mesh=new T.Mesh(boxGeometry(w,h,d),material);mesh.position.set(x,y,z);root.add(mesh);return mesh;}
  // Covered west passage above the existing playable lane.
  cube(-26.65,5.04,0,5.65,.32,35.6,stoneMat);
  for(let bay=-16;bay<=16;bay+=4)cube(-26.65,4.78,bay,5.63,.24,.18,darkMat);
  cube(-23.91,4.62,0,.19,.56,35.6,darkMat);
  for(let i=0;i<colliders.length;i++){
    const c=colliders[i],w=c.maxX-c.minX,d=c.maxZ-c.minZ;
    if(c.material!=='stone'||c.maxY<3)continue;
    const x=(c.minX+c.maxX)*.5,z=(c.minZ+c.maxZ)*.5,y=c.minY+.22;
    if(w>d){cube(x,y,c.minZ-.012,w,.28,.018,containerBlue);cube(x,y,c.maxZ+.012,w,.28,.018,containerBlue);}
    else{cube(c.minX-.012,y,z,.018,.28,d,containerBlue);cube(c.maxX+.012,y,z,.018,.28,d,containerBlue);}
  }
  for(const side of [-1,1]){
    const x=side*26.4,z=mode==='CAPTURE'?-19:-10;
    const canopy=new T.Mesh(new T.PlaneGeometry(4.5,3.6,6,2),fabric),vertices=canopy.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)vertices.setZ(i,Math.sin(vertices.getX(i)*1.4)*.075);
    canopy.geometry.computeVertexNormals();canopy.rotation.x=-Math.PI/2;canopy.position.set(x,5.4,z);root.add(canopy);
    cube(x,5.47,z-1.8,4.7,.07,.07,darkMat);cube(x,5.47,z+1.8,4.7,.07,.07,darkMat);
    for(const end of [-1,1])cube(x+end*2.25,5.42,z,.065,.065,3.7,darkMat);
    for(const offset of [-4,4]){
      const points=[new T.Vector2(.20,0),new T.Vector2(.36,.16),new T.Vector2(.39,.48),new T.Vector2(.27,.70),new T.Vector2(.24,.77),new T.Vector2(.29,.80)];
      const pot=new T.Mesh(new T.LatheGeometry(points,12),potMaterial);pot.position.set(side*29.02,.05,z+offset);root.add(pot);
      cube(side*29.02,.86,z+offset,.45,.08,.45,woodBrace);
      const lanternX=side*28.88;
      cube(lanternX,3.6,z+offset,.07,.48,.07,darkMat);cube(lanternX,3.28,z+offset,.26,.30,.26,lampMaterial);
      cube(lanternX,3.45,z+offset,.34,.055,.34,darkMat);cube(lanternX,3.10,z+offset,.31,.055,.31,darkMat);
    }
    const banner=new T.Mesh(new T.PlaneGeometry(1.1,2.6),fabric);banner.position.set(side*29.31,5.1,3);banner.rotation.y=-side*Math.PI/2;root.add(banner);
    cube(side*29.2,6.45,3,.20,.06,1.35,darkMat);
    cube(side*24,8.55,-29.8,1.1,1.1,1.1,woodMat);
    cube(side*24,9.13,-29.8,1.17,.08,1.17,woodBrace);
  }
  fabric.side=T.DoubleSide;
  const batches=batchMeshes(root.children.slice(),root);
  for(const batch of batches){batch.castShadow=true;batch.receiveShadow=true;batch.userData.decoration=true;}
  if(mode==='CAPTURE'){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#F2C14E';ctx.font='900 190px Arial';ctx.textAlign='center';ctx.fillText('A',128,199);
    ctx.lineWidth=7;ctx.strokeStyle='#F2C14E';ctx.beginPath();ctx.moveTo(24,60);ctx.lineTo(24,24);ctx.lineTo(60,24);ctx.moveTo(196,232);ctx.lineTo(232,232);ctx.lineTo(232,196);ctx.stroke();
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
    const decal=new T.Mesh(new T.PlaneGeometry(3.2,3.2),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.88,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    decal.rotation.x=-Math.PI/2;decal.position.set(0,.032,0);root.add(decal);
  }
  return root;
}
const captureMapShared=new Set(scene.children);
  westFacade(brickMat);block(30,0,1.2,8,61,brickMat);block(0,-30,60,8,1.2,brickMat);block(0,30,60,8,1.2,brickMat);
  const covers=[];
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      covers.push([s*6.5,t*4.7,1,3.8,5.6],[s*4.7,t*6.5,5.6,3.8,1],[s*8.5,t*12.5,1.1,4.2,9],[s*16,t*8.5,14,4.2,1.1],[s*7,t*20,9,3.8,1.1],[s*22,t*16,1.1,4,8],[s*16,t*16,3.5,2.3,3.5],[s*3.8,t*16.5,2.6,1.2,2]);
    }
    covers.push([s*18,0,3.2,2.4,4.8],[s*25,0,1.1,3.8,10]);
  }
  covers.forEach(([x,z,w,h,d],i)=>{
    const crate=h<2.5,container=crate&&z===0,material=container?(x<0?containerBlue:containerRed):crate?woodMat:i%3===0?brickMat:stoneMat;
    block(x,z,w,h,d,material);block(x,z,w+.04,.08,d+.04,container?darkMat:crate?woodBrace:capMat,false,h);
    if(container){
      for(const side of [-1,1]){
        // Corrugated sides and corner posts are real relief, with the original footprint.
        for(let t=-d/2+.22;t<d/2-.15;t+=.28)block(x+side*(w/2+.017),z+t,.042,h-.16,.09,material,false,.08);
        for(const end of [-1,1]){block(x+side*(w/2-.05),z+end*(d/2+.018),.10,h,.08,darkMat,false);block(x+side*.045,z+end*(d/2+.036),.035,h-.25,.04,darkMat,false,.12);}
        block(x,z+side*(d/2+.023),w-.18,.065,.075,darkMat,false,.12);block(x,z+side*(d/2+.023),w-.18,.065,.075,darkMat,false,h-.18);
        for(const door of [-1,1]){block(x+door*w*.24,z+side*(d/2+.054),.035,h-.4,.035,darkMat,false,.2);block(x+door*w*.24+.07,z+side*(d/2+.075),.17,.038,.038,darkMat,false,h*.44);}
      }
    }else if(crate){
      for(const side of [-1,1]){
        for(const level of [.12,h-.19]){block(x,z+side*(d/2+.025),w,.15,.07,woodBrace,false,level);block(x+side*(w/2+.025),z,.07,.15,d,woodBrace,false,level);}
        for(const edge of [-1,1])block(x+edge*(w/2-.14),z+side*(d/2+.055),.13,h,.05,darkMat,false);
        const brace=block(x,z+side*(d/2+.073),Math.hypot(w-.30,h-.55),.14,.075,woodBrace,false,h/2-.07);brace.rotation.z=Math.atan2(h-.55,w-.3)*(side<0?-1:1);
      }
    }else{
      block(x,z,w+.04,.18,d+.04,trimMat,false,.035);
      // Worn plaster strips break the clean silhouette of the masonry.
      if(w>d&&w>6)for(const side of [-1,1])block(x+w*.23,z+side*(d/2+.012),1.6,.30,.025,brickMat,false,.30);
    }
  });
  for(let i=0;i<10;i++){const x=-27+i*6;block(x,-33,5.5,9+(i%3)*1.7,5,stoneMat,false);block(x,-30.43,3.9,.3,.23,capMat,false,7.8);for(let j=0;j<2;j++)block(x-1.3+j*2.6,-30.39,.64,1.05,.08,darkMat,false,8.35+(i%3)*1.7);}
  for(const x of [-29.28,29.28])for(const z of [-21,-7,7,21])block(x,z,.28,8.4,1.2,capMat,false);
  const staticBoxes=worldTargets.filter(mesh=>mesh.userData.worldBlock),staticSet=new Set(staticBoxes);
  for(let i=worldTargets.length-1;i>=0;i--)if(staticSet.has(worldTargets[i]))worldTargets.splice(i,1);
  worldTargets.push(...batchMeshes(staticBoxes,scene));
  for(const [x,z,w,d] of [[-20,-9,7,7],[20,19,6,6]]){for(const s of [-1,1]){const a=new T.Mesh(new T.PlaneGeometry(w,.12),paintMat);a.rotation.x=-Math.PI/2;a.position.set(x,.012,z+s*d/2);scene.add(a);const b=new T.Mesh(new T.PlaneGeometry(.12,d),paintMat);b.rotation.x=-Math.PI/2;b.position.set(x+s*w/2,.012,z);scene.add(b);}}
  function sign(text,sub,w,h,x,y,z,color='#F2C14E'){
    const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#0F1923';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#ECE8E1';ctx.lineWidth=7;ctx.strokeRect(12,12,488,232);ctx.fillStyle=color;ctx.font='bold 105px Arial';ctx.textAlign='center';ctx.fillText(text,256,143);ctx.font='24px monospace';ctx.fillStyle='#A6B3BF';ctx.fillText(sub,256,204);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.88}));mesh.position.set(x,y,z);scene.add(mesh);return mesh;
  }
  sign('A →','COUR CENTRALE',5,2.5,-18,4.8,-29.34);sign('MELIO GO','DUST SECTOR',6,3,12,4.8,-29.34);
  sign('BLEUS','BASE / ÉQUIPE BLEUE',5,2,-12,3,29.33,'#3FD1C7').rotation.y=Math.PI;sign('ROUGES','BASE / ÉQUIPE ROUGE',5,2,12,3,-29.33,'#FF4655');
  const pointMat=new T.MeshBasicMaterial({color:0xF2C14E,transparent:true,opacity:.7,depthWrite:false});
  const pointRing=new T.Mesh(new T.RingGeometry(capture.radius-.08,capture.radius,48),pointMat);pointRing.rotation.x=-Math.PI/2;pointRing.position.y=.025;scene.add(pointRing);
  const pole=new T.Mesh(new T.CylinderGeometry(.045,.065,3.7,8),darkMat);pole.position.set(0,1.85,0);scene.add(pole);
  const flagMat=new T.MeshStandardMaterial({color:0xF2C14E,side:T.DoubleSide,roughness:.9,bumpMap:clothDetail,bumpScale:.002});
  const flag=new T.Mesh(new T.PlaneGeometry(1.25,.72,5,1),flagMat);flag.position.set(.65,3.05,0);scene.add(flag);const flagBase=flag.geometry.attributes.position.array.slice();
  sign('A','DRAPEAU CENTRAL',1.7,.85,0,2.15,.08);

  decorateMap('CAPTURE');
  windowLight(bakeGroundAO(floorMaterial,colliders));
  const captureMap={objects:scene.children.filter(o=>!captureMapShared.has(o)),colliders:colliders.slice(),targets:worldTargets.slice()};

  // Arme dessinée dans une seconde scène : elle reste lisible au contact d’un mur.
  const gunLight=new T.DirectionalLight(sunTint,2.55),skyInverse=new T.Quaternion();
  const lampMount=new T.Group();lampMount.position.set(-.073,-.018,-.255);gun.add(lampMount);
  const barrelLamp=new T.Mesh(new T.CylinderGeometry(.026,.026,.153,12),darkMat);
  barrelLamp.rotation.x=Math.PI/2;lampMount.add(barrelLamp);
  const lensLamp=new T.Mesh(new T.CircleGeometry(.022,12),new T.MeshBasicMaterial({color:0xffeac4}));
  lensLamp.rotation.y=Math.PI;lensLamp.position.z=-.077;lampMount.add(lensLamp);
  gunLight.position.copy(sunDir);viewScene.add(gunLight);
  // Bake colour, relief and gloss from the same machining marks. A single set
  // per finish is shared by the armoury, first-person gun and bot instances.
  function weaponSurface(kind,seed){
    const size=512,random=seeded(seed),field=periodicField(random),tau=2*Math.PI;
    const heights=new Float32Array(size*size),diffuse=new ImageData(size,size),rough=new ImageData(size,size);
    const metal=kind==='steel'||kind==='alloy';
    for(let y=0;y<size;y++){
      const streak=random()-.5;
      for(let x=0;x<size;x++){
        const u=x/size,v=y/size,i=y*size+x,k=i*4;
        const noise=random()-.5,cloud=field(u,v,8)-.5,fine=field(u,v,128)-.5;
        let h,r,g,b,matte;
        if(metal){
          const brush=.55*streak+.45*(field(u,v,8,128)-.5);
          const shade=216+cloud*25+brush*41+noise*10;
          r=shade;g=shade+4;b=shade+8;
          h=brush*.32+noise*.09;matte=(kind==='steel'?104:133)+brush*49+fine*12;
        }else if(kind==='polymer'){
          const stipple=field(u,v,128)+noise*.32;
          r=g=b=208+cloud*24+stipple*34;
          h=.42*stipple+.1*noise;matte=202+noise*18-stipple*20;
        }else if(kind==='walnut'){
          const grain=v+.018*Math.sin(tau*u)+.05*cloud+.009*field(u,v,8,32);
          const band=Math.sin(tau*grain*17),vein=Math.pow(.5+.5*band,6);
          const pore=field(u,grain,8,128),tone=28*cloud-44*vein+34*pore+8*noise;
          r=147+tone;g=77+tone*.76;b=35+tone*.46;
          h=.13*pore-.085*vein+.03*noise;matte=99+vein*20+cloud*15;
        }else if(kind==='carbon'){
          const a=(x+y)/16,bias=(x-y)/16;
          const over=(Math.floor(a)-Math.floor(bias))&2;
          const tow=over?a:bias,arc=Math.sin(Math.PI*(tow-Math.floor(tow)));
          const strand=Math.cos(tau*tow*5);
          r=g=b=132+arc*59+(over?30:0)+strand*16+noise*10;
          h=.38*arc+.045*strand;matte=122-37*arc+(over?12:0);
        }else{
          // Anti-reflective coating on the two curved scope lenses.
          r=132+10*cloud;g=194+18*cloud;b=226-12*cloud;h=.004*fine;matte=26+6*cloud;
        }
        heights[i]=h;
        diffuse.data[k]=r;diffuse.data[k+1]=g;diffuse.data[k+2]=b;
        rough.data[k]=rough.data[k+1]=rough.data[k+2]=matte;
        diffuse.data[k+3]=rough.data[k+3]=255;
      }
    }
    if(metal){
      for(let n=0;n<380;n++){
        const x=random()*size,y=random()*size,slope=(random()-.5)*(n%5?.21:2);
        const length=4+random()**3*82;
        for(let j=0;j<length;j++){
          const i=((y+j*slope&511)*size+(x+j&511)),k=i*4;
          const pressure=Math.sin(Math.PI*j/length)*(.25+.75*random());
          heights[i]-=.23*pressure;
          for(let c=0;c<3;c++){diffuse.data[k+c]+=36*pressure;rough.data[k+c]-=53*pressure;}
        }
      }
    }
    return bakeSurfaceMaps(size,heights,diffuse,rough);
  }
  const gunSurfaces={
    steel:weaponSurface('steel',79),alloy:weaponSurface('alloy',37),
    polymer:weaponSurface('polymer',932),walnut:weaponSurface('walnut',664),
    carbon:weaponSurface('carbon',298),glass:weaponSurface('glass',87)
  };
  function weaponFinish(kind,color,metalness,relief,coat=0){
    const options={...gunSurfaces[kind],color,metalness,roughness:1,
      normalScale:new T.Vector2(relief,relief),envMapIntensity:1.04};
    const material=coat?new T.MeshPhysicalMaterial({...options,clearcoat:coat,clearcoatRoughness:.2})
      :new T.MeshStandardMaterial(options);
    material.userData.finish=kind;
    return material;
  }
  const gunMetal=weaponFinish('steel',0x465668,.91,.26);
  const gunGrip=weaponFinish('polymer',0x293037,.01,.58);
  const gunAccent=weaponFinish('alloy',0x929898,.83,.22);
  const gunWood=weaponFinish('walnut',0xffffff,0,.29,.58);
  const gunCarbon=weaponFinish('carbon',0x536069,.22,.46,.34);
  const scopeAlloy=weaponFinish('alloy',0x455158,.81,.21);
  const lensMat=weaponFinish('glass',0x25535a,.42,.02,1);
  lensMat.ior=1.53;lensMat.clearcoatRoughness=.055;lensMat.envMapIntensity=2; lensMat.userData.fixedFinish=true;
  const boreMat=weaponFinish('polymer',0x090c10,0,.1);boreMat.userData.fixedFinish=true;
  const gloveMat=new T.MeshStandardMaterial({color:0x363932,roughness:1,bumpMap:clothDetail,
    bumpScale:.004,envMapIntensity:.32,roughnessMap:surfaceMap('cloth','rough')});
  const displayAK=new T.Group();
  let buildingGun=displayAK;
  function gunBox(w,h,d,x,y,z,mat){const mesh=new T.Mesh(boxGeometry(w,h,d),mat);mesh.position.set(x,y,z);buildingGun.add(mesh);return mesh;}
  function gunCylinder(radius,length,x,y,z,material=gunMetal){const mesh=new T.Mesh(new T.CylinderGeometry(radius,radius,length,16,1),material);mesh.rotation.x=Math.PI/2;mesh.position.set(x,y,z);buildingGun.add(mesh);return mesh;}
  function gunOval(w,h,d,x,y,z,material){const mesh=new T.Mesh(new T.SphereGeometry(1,16,10),material);mesh.scale.set(w/2,h/2,d/2);mesh.position.set(x,y,z);buildingGun.add(mesh);return mesh;}
  // Build moving parts in weapon space, then batch each rigid assembly separately.
  function assembly(name,build){
    const parent=buildingGun,part=new T.Group();
    part.name=name;parent.add(part);buildingGun=part;
    build();
    batchMeshes(part.children.filter(mesh=>mesh.isMesh),part);
    buildingGun=parent;
    return part;
  }
  function gunMesh(geometry,material,x,y,z){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);buildingGun.add(mesh);return mesh;
  }
  function pin(x,y,z,r,mat=gunMetal){
    const side=gunCylinder(r,.005,x,y,z,mat);
    side.rotation.set(0,0,Math.PI/2);
  }
  function picatinnyRail(y,z,teeth){
    const pitch=.022;
    gunBox(.045,.012,pitch*teeth,0,y,z,gunMetal);
    for(let n=0;n<teeth;n++){
      const offset=(n-(teeth-1)/2)*pitch;
      gunBox(.061,.012,.013,0,y+.01,z+offset,gunMetal);
    }
  }
  function muzzle(y,z,r,length){
    // Revolve the crown and inner wall together, with a recessed dark bore.
    const profile=[[r,-length],[r,-.004],[r-.003,0],[r*.57,0],[r*.48,-.004],[r*.48,-length]];
    const crown=gunMesh(new T.LatheGeometry(profile.map(([x,h])=>new T.Vector2(x,h)),24),gunMetal,0,y,z);
    crown.rotation.x=-Math.PI/2;
    gunCylinder(r*.52,.002,0,y,z+length-.002,boreMat);
    gunCylinder(r+.002,.005,0,y,z+length-.006,gunMetal);
  }
  function rearSight(y,z){
    gunBox(.064,.01,.025,0,y,z,gunMetal);
    for(const side of [-1,1]){
      gunBox(.021,.017,.024,side*.021,y+.011,z,gunMetal);
      gunCylinder(.0035,.003,side*.019,y+.013,z+.013,gunAccent);
    }
  }
  function shapedStock(z0,z1,width,material){
    const contour=new T.Shape(),length=z1-z0;
    contour.moveTo(0,.026);contour.lineTo(-length*.47,.043);
    contour.lineTo(-length,.037);contour.lineTo(-length,-.097);
    contour.quadraticCurveTo(-length*.42,-.036,0,-.045);
    contour.closePath();
    const geo=new T.ExtrudeGeometry(contour,{depth:width,bevelSize:.009,bevelThickness:.009,bevelSegments:3,curveSegments:6});
    geo.translate(0,0,-width/2);geo.rotateY(Math.PI/2);
    gunMesh(geo,material,0,0,z0);
  }
  function pistolGrip(y,z,angle,length){
    // A flared heel, narrow neck and a scalloped front strap.
    const profile=new T.Shape();
    profile.moveTo(-.044,.5);
    profile.lineTo(.044,.5);
    for(let n=0;n<3;n++)profile.quadraticCurveTo(.024,.34-n*.30,.046,.2-n*.30);
    profile.lineTo(.05,-.5);profile.lineTo(-.05,-.5);
    profile.bezierCurveTo(-.057,-.22,-.031,.22,-.044,.5);
    const geo=new T.ExtrudeGeometry(profile,{depth:.059,bevelSize:.006,bevelThickness:.008,bevelSegments:2,curveSegments:5});
    geo.scale(1,length,1);geo.translate(0,0,-.0295);geo.rotateY(Math.PI/2);
    gunMesh(geo,gunGrip,0,y,z).rotation.x=angle;
    for(let n=0;n<8;n++){
      const h=length*(n-3.5)*.09;
      gunBox(.079,.005,.056,0,y+h*Math.cos(angle),z+h*Math.sin(angle),gunGrip).rotation.x=angle;
    }
    gunBox(.084,.014,.107,0,y-length*.5*Math.cos(angle),z-length*.5*Math.sin(angle),gunMetal).rotation.x=angle;
  }
  // Sweep a side profile along X, with a small rolled edge around each cheek.
  // Points are [z,y] in the same space as the hand anchors and moving parts.
  function gunProfile(points,width,material,bevel=.004){
    const outline=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)));
    outline.closePath();
    const geometry=new T.ExtrudeGeometry(outline,{depth:width-2*bevel,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:2,steps:1});
    geometry.translate(0,0,bevel-width/2);geometry.rotateY(Math.PI/2);
    return gunMesh(geometry,material,0,0,0);
  }
  function guardLoop(y,z){
    const guard=gunMesh(new T.TorusGeometry(.032,.005,7,24),gunMetal,0,y,z);
    guard.rotation.y=Math.PI/2;guard.scale.x=1.46;
    gunBox(.01,.034,.01,0,y+.004,z-.007,gunMetal).rotation.x=.26;
  }
  let sniperBolt,pistolSlide;
  // AK receiver, dust cover, curved magazine, gas tube, sights and wooden furniture.
  gunProfile([[.123,.064],[-.209,.064],[-.242,.042],[-.23,-.047],
    [-.18,-.07],[-.055,-.068],[-.026,-.09],[.038,-.086],[.125,-.04]],.105,gunMetal,.006);
  gunCylinder(.049,.385,0,.074,-.069,gunMetal);
  for(const s of [-1,1])gunBox(.011,.013,.302,s*.052,.053,-.057,gunMetal);
  gunCylinder(.021,.62,0,.029,-.56,gunMetal);gunCylinder(.018,.29,0,.081,-.4,gunMetal);
  const handguard=gunOval(.13,.13,.24,0,-.008,-.35,gunWood);gunOval(.092,.052,.22,0,.078,-.35,gunWood);
  for(let i=0;i<6;i++){gunBox(.012,.021,.02,-.068,.005,-.265-i*.029,gunGrip);gunBox(.012,.021,.02,.068,.005,-.265-i*.029,gunGrip);}
  shapedStock(.114,.396,.078,gunWood);gunBox(.105,.155,.022,0,-.027,.40,gunGrip);
  pistolGrip(-.144,.062,-.24,.175);
  const magShape=new T.Shape();magShape.moveTo(-.052,.005);magShape.lineTo(.047,.005);magShape.quadraticCurveTo(.052,-.18,.17,-.285);magShape.lineTo(.09,-.325);magShape.quadraticCurveTo(-.043,-.22,-.052,.005);
  const akMagazine=new T.Mesh(new T.ExtrudeGeometry(magShape,{depth:.072,bevelEnabled:true,bevelSize:.007,bevelThickness:.004,bevelSegments:2,steps:1,curveSegments:10}),gunMetal);akMagazine.rotation.y=Math.PI/2;akMagazine.position.set(-.036,-.066,-.12);buildingGun.add(akMagazine);
  gunBox(.082,.026,.07,0,.126,-.195,gunMetal);gunBox(.026,.076,.039,0,.065,-.79,gunMetal);const sight=new T.Mesh(new T.TorusGeometry(.026,.006,7,18),gunMetal);sight.position.set(0,.114,-.79);buildingGun.add(sight);
  const triggerGuard=new T.Mesh(new T.TorusGeometry(.037,.006,7,18),gunMetal);triggerGuard.rotation.y=Math.PI/2;triggerGuard.scale.x=1.35;triggerGuard.position.set(0,-.11,-.006);buildingGun.add(triggerGuard);
  muzzle(.029,-.925,.029,.056);
  batchMeshes(buildingGun.children.filter(mesh=>mesh.isMesh),buildingGun);
  assembly('AK furniture',()=>{
    picatinnyRail(.131,-.007,10);
    rearSight(.143,-.195);
    gunBox(.006,.026,.008,0,.101,-.79,gunMetal);
    gunCylinder(.003,.009,0,.114,-.79,gunAccent);
    gunBox(.038,.062,.025,0,.055,-.535,gunMetal).rotation.x=-.27;
    gunCylinder(.026,.034,0,.029,-.54);
    gunCylinder(.039,.012,0,.076,.125);
    gunBox(.024,.015,.022,0,.078,.134,gunGrip);
    gunBox(.011,.041,.013,0,-.103,-.012,gunMetal).rotation.x=.32;
    for(const side of [-1,1]){
      // Follow both quadratic edges of the magazine from the well to the heel.
      for(const t of [.18,.39,.60,.81]){
        const curve=new T.QuadraticBezierCurve3(
          new T.Vector3(side*.04,-.066,-.12-(-.052+.099*t)),
          new T.Vector3(side*.04,-.286+.04*t,-.12-(-.043+.095*t)),
          new T.Vector3(side*.04,-.391+.04*t,-.12-(.09+.08*t)));
        gunMesh(new T.TubeGeometry(curve,10,.0045,5,false),gunMetal,0,0,0);
      }
      gunBox(.003,.033,.165,side*.058,.033,-.061,gunGrip);
      for(const z of [-.19,.048,.095])pin(side*.059,-.012,z,.007);
      pin(side*.055,-.024,.29,.012,gunMetal);
    }
    gunBox(.087,.014,.107,0,-.372,-.25,gunGrip).rotation.x=.46;
    gunBox(.097,.024,.038,0,.043,.249,gunGrip);
    gunBox(.102,.079,.023,0,-.008,.141,gunMetal);
  });
  assembly('AK carrier',()=>{
    for(const side of [-1,1])gunBox(.007,.023,.087,side*.061,.034,-.094,gunMetal);
    gunBox(.048,.014,.021,.078,.033,-.068,gunMetal);
    gunBox(.01,.021,.027,.101,.033,-.068,gunAccent);
  });
  // The close-up has its own geometry. Keep the original in the collection and on bots.
  buildingGun=new T.Group();gun.add(buildingGun);weaponModels.push(buildingGun);
  function buildViewAK(){
    // The existing colour and gloss maps include the old base finish. Extract
    // neutral grain and small roughness variations for the darker PBR values.
    function modulation(source,offset){
      const canvas=document.createElement('canvas');
      canvas.width=source.image.width;canvas.height=source.image.height;
      const ctx=canvas.getContext('2d');ctx.drawImage(source.image,0,0);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
      for(let k=0;k<data.length;k+=4)data[k]=data[k+1]=data[k+2]=data[k]+offset;
      ctx.putImageData(pixels,0,0);
      const map=new T.CanvasTexture(canvas);map.colorSpace=source.colorSpace;
      map.wrapS=map.wrapT=T.RepeatWrapping;pbrTextures.push(map);
      return map;
    }
    const steel=weaponFinish('steel',0x1e2022,.88,.26);
    steel.roughness=.28;steel.roughnessMap=modulation(gunSurfaces.steel.roughnessMap,144);
    const walnut=weaponFinish('walnut',0x3b2314,0,.32);
    walnut.roughness=.72;walnut.roughnessMap=modulation(gunSurfaces.walnut.roughnessMap,148);
    walnut.map=modulation(gunSurfaces.walnut.map,86);
    const width=.105*.65,half=width/2;
    const receiver=gunProfile([[.122,.048],[-.211,.048],[-.24,.031],[-.237,-.036],
      [-.193,-.054],[-.061,-.054],[-.046,-.065],[.05,-.065],[.122,-.036]],width,steel,.0025);
    receiver.name='Stamped receiver';
    // A half-round pressed cover with three raised transverse stiffeners.
    function cover(radius,z,length){
      const section=new T.Shape();
      section.absarc(0,0,radius,0,Math.PI,false);section.closePath();
      const geo=new T.ExtrudeGeometry(section,{depth:length,curveSegments:24,
        bevelSize:.0008,bevelThickness:.001,bevelSegments:3});
      gunMesh(geo,steel,0,.049,z);
    }
    cover(half-.001,-.184,.303);
    for(const z of [-.137,-.047,.042])cover(half+.0006,z,.004);
    gunBox(.016,.01,.012,0,.061,.123,steel);
    for(const s of [-1,1]){
      gunBox(.003,.005,.299,s*half,.045,-.032,steel);
      gunBox(.001,.012,.09,s*half,.016,-.11,boreMat);
      for(const z of [-.208,-.178,-.036,.058,.094])pin(s*half,-.018,z,.004,steel);
      pin(s*half,.016,.076,.006,steel);
    }
    // Rounded, varying cross sections along the stock and the two handguards.
    // Each row is [z, centre height, half width, half height].
    function furniture(rows,mat){
      const geo=new T.PlaneGeometry(1,1,32,rows.length-1);
      const p=geo.attributes.position;
      const rounded=x=>Math.sign(x)*Math.pow(Math.abs(x),.72);
      rows.forEach(([z,y,w,h],i)=>{
        for(let j=0;j<=32;j++){
          const a=(j%32)*Math.PI/16;
          p.setXYZ(i*33+j,w*rounded(Math.cos(a)),y-h*rounded(Math.sin(a)),z);
        }
      });
      geo.computeVertexNormals();
      const n=geo.attributes.normal;
      for(let i=0;i<p.count;i+=33){
        const seam=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,i+32)).normalize();
        for(const k of [i,i+32])n.setXYZ(k,seam.x,seam.y,seam.z);
      }
      gunMesh(geo,mat,0,0,0);
    }
    furniture([[.11,.001,.027,.039],[.137,0,.028,.039],[.164,-.004,.025,.033],
      [.188,-.005,.023,.032],[.215,-.004,.024,.038],[.237,-.003,.026,.043],
      [.266,-.006,.028,.047],[.326,-.016,.03,.054],[.393,-.027,.031,.062]],walnut);
    furniture([[.122,.001,.031,.042],[.132,0,.03,.041],[.135,0,.028,.039]],steel);
    furniture([[.391,-.027,.031,.062],[.395,-.027,.032,.063],
      [.403,-.027,.031,.062],[.405,-.027,0,0]],steel);
    furniture([[-.476,-.005,.03,.031],[-.451,-.009,.035,.038],[-.399,-.012,.04,.043],
      [-.343,-.014,.042,.046],[-.29,-.012,.041,.045],[-.232,-.009,.035,.04]],walnut);
    furniture([[-.467,.062,.022,.015],[-.427,.064,.03,.02],
      [-.309,.064,.032,.021],[-.241,.062,.023,.016]],walnut);
    for(const z of [-.472,-.236]){
      gunProfile([[z-.005,.032],[z+.005,.032],[z+.005,-.044],[z-.005,-.044]],.071,steel,.001);
      gunCylinder(.026,.015,0,.061,z,steel);
    }
    // The gas tube bridges the exposed barrel to the sloping gas block.
    gunCylinder(.013,.666,0,.029,-.564,steel);
    gunCylinder(.011,.386,0,.062,-.403,steel);
    gunCylinder(.015,.059,0,.062,-.515,steel);
    gunProfile([[-.617,.033],[-.593,.071],[-.574,.071],[-.592,.029]],.025,steel,.002);
    gunCylinder(.017,.032,0,.029,-.605,steel);
    gunCylinder(.016,.038,0,.029,-.81,steel);
    gunProfile([[-.826,.034],[-.817,.085],[-.803,.085],[-.79,.034]],.016,steel,.001);
    gunBox(.034,.007,.018,0,.086,-.81,steel);
    gunBox(.003,.023,.004,0,.099,-.81,steel);
    for(const s of [-1,1]){
      gunBox(.004,.033,.014,s*.016,.102,-.81,steel).rotation.z=-s*.18;
      gunBox(.012,.009,.023,s*.011,.105,-.18,steel);
    }
    gunProfile([[-.237,.045],[-.228,.087],[-.179,.1],[-.164,.096],[-.164,.051]],.049,steel,.002);
    gunBox(.036,.005,.064,0,.1,-.2,steel);
    // Hollow brake with a slanted lip, terminating at the existing muzzle anchor.
    const brake=new T.LatheGeometry([[.013,0],[.016,.004],[.016,.028],[.015,.031],
      [.009,.031],[.008,.029],[.008,0]].map(([r,h])=>new T.Vector2(r,h)),40);
    const lip=brake.attributes.position;
    for(let i=0;i<lip.count;i++)if(lip.getY(i)>.02)lip.setY(i,lip.getY(i)-.49*lip.getZ(i));
    brake.computeVertexNormals();
    gunMesh(brake,steel,0,.029,-.886).rotation.x=-Math.PI/2;
    gunCylinder(.009,.001,0,.029,-.897,boreMat);

    const mag=new T.ExtrudeGeometry(magShape,{depth:.052,bevelSize:.003,bevelThickness:.002,bevelSegments:3,curveSegments:20});
    gunMesh(mag,steel,-.026,-.05,-.12).rotation.y=Math.PI/2;
    for(const s of [-1,1])for(const t of [.16,.38,.60,.82]){
      const rib=new T.QuadraticBezierCurve3(new T.Vector3(s*.028,-.05,-.068-.099*t),
        new T.Vector3(s*.028,-.27+.04*t,-.077-.095*t),new T.Vector3(s*.028,-.375+.04*t,-.21-.08*t));
      gunMesh(new T.TubeGeometry(rib,20,.0028,8),steel,0,0,0);
    }
    gunBox(.06,.009,.095,0,-.356,-.25,steel).rotation.x=.46;
    gunProfile([[.032,-.057],[.094,-.046],[.126,-.215],[.059,-.219]],.054,gunGrip,.005);
    const guard=gunMesh(new T.TorusGeometry(.032,.0035,10,40),steel,0,-.087,-.008);
    guard.rotation.y=Math.PI/2;guard.scale.x=1.42;
    gunBox(.007,.032,.009,0,-.081,-.006,steel).rotation.x=.32;
    batchMeshes(buildingGun.children.filter(m=>m!==receiver),buildingGun);
    // Keep a separate rigid carrier for the existing action animation.
    return assembly('AK carrier',()=>{
      for(const s of [-1,1])gunBox(.003,.014,.078,s*half,.031,-.094,steel);
      gunBox(.033,.009,.014,.048,.03,-.068,steel);
      gunBox(.008,.015,.021,.065,.03,-.068,steel);
    });
  }
  const akBolt=buildViewAK();
  for(let i=1;i<5;i++){
    buildingGun=new T.Group();buildingGun.visible=false;gun.add(buildingGun);weaponModels.push(buildingGun);
    if(i===1){
      // The M8 has a rounded spine, a scalloped loading gate and ribbed fore-end.
      gunProfile([[.138,.048],[.096,.072],[-.208,.072],[-.23,.045],[-.211,-.029],
        [-.07,-.044],[.089,-.039],[.136,-.014]],.089,gunMetal,.007);
      gunCylinder(.041,.35,0,.043,-.043);
      gunCylinder(.026,.69,0,.052,-.565);gunCylinder(.022,.59,0,-.013,-.51,gunMetal);
      muzzle(.052,-.94,.029,.045);
      gunCylinder(.029,.031,0,-.013,-.802);
      gunBox(.044,.045,.02,0,.019,-.79,gunMetal);
      gunCylinder(.051,.225,0,-.018,-.43,gunWood);
      for(let j=0;j<9;j++)gunCylinder(.053,.009,0,-.018,-.343-j*.022,gunGrip);
      gunProfile([[.092,.022],[.178,.016],[.238,.041],[.42,.041],[.42,-.092],
        [.264,-.06],[.173,-.045],[.129,-.056],[.097,-.038]],.084,gunWood,.008);
      gunBox(.103,.147,.024,0,-.026,.437,gunGrip);
      pistolGrip(-.122,.095,-.34,.173);guardLoop(-.073,-.015);
      gunBox(.012,.017,.024,0,.085,-.877,gunAccent);
      gunBox(.008,.034,.117,.045,.027,-.062,boreMat);
      gunBox(.009,.026,.097,.046,.026,-.058,gunAccent);
      for(const s of [-1,1]){
        for(const z of [.054,-.135])pin(s*.046,-.008,z,.006,gunAccent);
        gunBox(.006,.009,.18,s*.028,-.017,-.266,gunMetal);
      }
      rearSight(.087,.054);
    }else if(i===2){
      // Bolt-action receiver, fluted barrel and an actual cylindrical optic.
      gunProfile([[.184,.007],[.123,.035],[-.245,.029],[-.30,-.025],[-.19,-.072],
        [-.067,-.076],[.101,-.044],[.17,-.05]],.106,gunCarbon,.006);
      gunProfile([[.12,.068],[-.245,.068],[-.30,.04],[-.273,.004],[.116,.003]],.096,scopeAlloy);gunCylinder(.030,.31,0,.065,-.12);
      gunCylinder(.022,.71,0,.059,-.622);
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5;
        gunCylinder(.003,.50,.021*Math.cos(a),.059+.021*Math.sin(a),-.615);
      }
      gunCylinder(.035,.06,0,.059,-.292);
      shapedStock(.129,.492,.093,gunCarbon);gunBox(.126,.16,.025,0,-.032,.50,gunGrip);
      gunBox(.105,.037,.232,0,.059,.346,gunGrip);
      for(const z of [.252,.443])for(const side of [-1,1])pin(side*.056,.015,z,.009);
      pistolGrip(-.115,.10,-.25,.16);gunBox(.080,.12,.14,0,-.124,-.12,gunMetal);
      gunCylinder(.041,.37,0,.19,-.24,scopeAlloy);
      const bell=new T.LatheGeometry([[.041,0],[.041,.025],[.064,.086],[.067,.096],[.067,.145],[.059,.145],[.058,.136]].map(([r,h])=>new T.Vector2(r,h)),40);
      gunMesh(bell,scopeAlloy,0,.19,-.383).rotation.x=-Math.PI/2;
      gunCylinder(.049,.076,0,.19,-.023,gunGrip);
      for(const z of [-.40,-.055]){const ring=new T.Mesh(new T.TorusGeometry(.048,.008,8,24),gunAccent);ring.position.set(0,.19,z);buildingGun.add(ring);gunBox(.055,.054,.037,0,.11,z,gunMetal);}
      gunOval(.118,.118,.017,0,.19,-.519,lensMat);gunOval(.078,.078,.016,0,.19,.018,lensMat);
      const turret=gunCylinder(.026,.042,0,.244,-.23,gunGrip);turret.rotation.x=0;const sideTurret=gunCylinder(.023,.033,.057,.193,-.23,gunGrip);sideTurret.rotation.z=Math.PI/2;sideTurret.rotation.x=0;
      picatinnyRail(.096,-.169,16);
      muzzle(.059,-1.04,.036,.064);
      for(const z of [-.988,-1.005,-1.022])gunCylinder(.038,.006,0,.059,z,gunMetal);
      for(const z of [-.394,-.066]){
        gunBox(.063,.044,.035,0,.128,z,gunMetal);
        for(const side of [-1,1])pin(side*.032,.126,z,.008,gunAccent);
      }
      // Knurled ocular, lens bezel and turret index.
      gunCylinder(.052,.008,0,.19,.012,gunMetal);
      gunMesh(new T.TorusGeometry(.04,.003,6,32),gunMetal,0,.19,.019);
      for(let j=0;j<28;j++){
        const a=j*Math.PI/14;
        gunBox(.005,.004,.046,.049*Math.cos(a),.19+.049*Math.sin(a),-.021,gunGrip).rotation.z=a;
      }
      gunCylinder(.028,.006,0,.263,-.23,gunMetal).rotation.x=0;
      gunBox(.004,.016,.003,0,.254,-.204,gunAccent);
      gunBox(.10,.012,.153,0,-.184,-.12,gunGrip);
      for(const side of [-1,1])for(let n=0;n<4;n++)gunBox(.006,.08,.008,side*.041,-.131,-.074-n*.03,gunMetal);
      sniperBolt=assembly('S-50 bolt',()=>{
        gunCylinder(.023,.163,0,0,-.014,gunMetal);
        gunCylinder(.026,.011,0,0,.068,gunAccent);
        gunCylinder(.011,.101,.05,0,.037,gunMetal).rotation.set(0,0,Math.PI/2);
        gunCylinder(.01,.068,.122,-.023,.037,gunMetal).rotation.set(0,0,.82);
        gunOval(.046,.046,.046,.147,-.046,.037,gunGrip);
      });
      sniperBolt.position.y=.065;
      gunProfile([[-.249,.026],[-.472,.027],[-.455,-.019],[-.281,-.042]],.095,gunCarbon);
      for(const side of [-1,1])for(let j=0;j<6;j++)gunBox(.008,.02,.014,side*.048,.01,-.29-j*.03,gunGrip);
      const guard=gunMesh(new T.TorusGeometry(.031,.005,7,20),gunMetal,0,-.093,.006);
      guard.rotation.y=Math.PI/2;guard.scale.x=1.5;
      gunBox(.011,.04,.011,0,-.086,.008,gunMetal).rotation.x=.3;
    }else if(i===3){
      // Vector: offset lower housing and open, two-strut folding stock.
      gunProfile([[.133,.06],[-.291,.06],[-.329,.027],[-.311,-.024],[-.208,-.026],
        [-.183,-.052],[-.071,-.056],[-.043,-.03],[.108,-.038],[.132,-.016]],.091,gunGrip,.006);
      gunProfile([[-.063,-.017],[-.222,-.014],[-.215,-.112],[-.139,-.159],
        [-.082,-.136]],.085,gunGrip);
      gunProfile([[-.128,-.109],[-.207,-.102],[-.177,-.301],[-.108,-.293]],.059,gunMetal);
      gunBox(.074,.017,.089,0,-.299,-.143,gunGrip).rotation.x=.13;
      pistolGrip(-.123,.074,-.20,.17);guardLoop(-.071,-.018);
      gunCylinder(.02,.245,0,.026,-.471);muzzle(.026,-.63,.028,.05);
      gunCylinder(.041,.152,0,.014,-.356,gunGrip);
      for(let j=0;j<6;j++)gunCylinder(.043,.008,0,.014,-.305-j*.021,gunMetal);
      gunCylinder(.029,.04,0,.026,-.447,gunMetal);
      picatinnyRail(.071,-.134,21);
      rearSight(.094,.052);gunBox(.016,.039,.023,0,.105,-.351,gunMetal);
      gunCylinder(.029,.114,0,.004,.137,gunMetal).rotation.x=0;
      gunBox(.062,.04,.22,0,.032,.248,gunGrip);
      gunBox(.034,.025,.215,0,-.045,.251,gunMetal).rotation.x=.26;
      gunBox(.071,.17,.029,0,-.025,.356,gunGrip);
      for(const s of [-1,1]){
        gunBox(.006,.02,.128,s*.047,.019,-.109,gunMetal);
        for(const z of [.088,-.036,-.205])pin(s*.048,.011,z,.007,gunAccent);
        for(let j=0;j<4;j++)gunBox(.006,.045,.008,s*.043,-.078,-.122-j*.019,gunMetal).rotation.x=-.26;
      }
    }else{
      // The frame, barrel and guide rod stay put while the complete slide cycles.
      gunProfile([[.008,.003],[-.302,.002],[-.288,-.029],[-.123,-.034],
        [-.093,-.055],[-.024,-.056],[.014,-.027]],.074,gunGrip);
      gunCylinder(.019,.191,0,.027,-.222);
      gunCylinder(.011,.122,0,-.003,-.267,gunMetal);
      muzzle(.027,-.35,.021,.034);
      pistolGrip(-.118,-.008,-.28,.177);
      // Flush under-barrel light, tucked below the dust cover.
      gunCylinder(.023,.126,0,-.055,-.243,gunGrip);
      gunCylinder(.025,.027,0,-.055,-.298,gunMetal);
      gunCylinder(.019,.004,0,-.055,-.313,lensMat);
      gunBox(.012,.036,.012,0,-.056,-.073,gunMetal).rotation.x=.25;
      for(const side of [-1,1]){
        pin(side*.04,-.021,-.11,.008);
        gunBox(.008,.012,.056,side*.041,-.018,-.042,gunMetal);
      }
      pistolSlide=assembly('H12 slide',()=>{
        gunProfile([[.005,.007],[.005,.058],[-.011,.065],[-.164,.065],[-.164,.004]],.082,gunMetal,.003);
        gunProfile([[-.221,.004],[-.221,.065],[-.304,.065],[-.318,.05],[-.318,.006]],.082,gunMetal,.003);
        gunBox(.014,.064,.067,-.035,.034,-.194,gunMetal);
        gunBox(.08,.013,.067,0,.004,-.194,gunMetal);
        rearSight(.073,-.018);
        gunBox(.011,.022,.021,0,.078,-.296,gunMetal);
        gunCylinder(.0035,.008,0,.085,-.285,gunAccent);
        gunBox(.048,.043,.005,0,.032,.006,gunGrip);
        gunCylinder(.009,.006,0,.032,.01,gunMetal);
        for(const side of [-1,1])for(let j=0;j<8;j++){
          gunBox(.005,.049,.006,side*.042,.035,-.021-j*.011,gunGrip).rotation.x=.24;
        }
      });
      gunBox(.06,.046,.081,0,.035,-.185,gunMetal);
      const guard=new T.Mesh(new T.TorusGeometry(.03,.005,8,20),gunMetal);guard.rotation.y=Math.PI/2;guard.position.set(0,-.072,-.08);buildingGun.add(guard);
    }
    batchMeshes(buildingGun.children.filter(mesh=>mesh.isMesh),buildingGun);
  }
  buildingGun=new T.Group();buildingGun.visible=false;gun.add(buildingGun);weaponModels.push(buildingGun);
  // Swept tang connects the blade to the existing spin pivot.
  const tang=new T.Shape();
  tang.moveTo(-.023,-.026);
  tang.quadraticCurveTo(-.055,.065,-.015,.161);
  tang.lineTo(.039,.145);
  for(let n=0;n<4;n++)tang.quadraticCurveTo(.006,.126-n*.041,.031,.104-n*.041);
  tang.closePath();
  const scales=new T.ExtrudeGeometry(tang,{depth:.032,bevelSize:.005,bevelThickness:.004,bevelSegments:2,curveSegments:6});
  scales.translate(0,0,-.016);
  gunMesh(scales,gunGrip,0,0,-.156).rotation.x=-.41;
  gunBox(.09,.021,.051,.003,.134,-.215,gunMetal).rotation.z=-.22;
  for(const h of [.007,.098]){
    const z=-.156-h*Math.tan(.41);
    gunCylinder(.009,.051,-.009,h,z,gunMetal);
    gunCylinder(.004,.053,-.009,h,z,gunAccent);
  }
  for(let n=0;n<6;n++)gunBox(.047,.004,.046,-.009,.028+n*.011,-.169-n*.0048,gunGrip).rotation.set(-.41,0,-.31);
  const bladeShape=new T.Shape();bladeShape.moveTo(.01,.1);bladeShape.bezierCurveTo(.14,.13,.27,.04,.29,-.1);bladeShape.bezierCurveTo(.17,.005,.115,.014,.018,.035);bladeShape.lineTo(-.013,.072);bladeShape.closePath();
  const blade=new T.Mesh(new T.ExtrudeGeometry(bladeShape,{depth:.014,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:1,curveSegments:8}),weaponFinish('steel',0xc1d6dc,1,.18));blade.position.set(0,.09,-.23);blade.rotation.x=-.28;buildingGun.add(blade);
  // A separate satin grind follows the concave cutting edge on both faces.
  const bevel=new T.Shape();
  bevel.moveTo(.29,-.1);bevel.bezierCurveTo(.17,.005,.115,.014,.018,.035);
  bevel.lineTo(.038,.055);bevel.bezierCurveTo(.146,.034,.218,-.003,.29,-.1);
  const grind=new T.ExtrudeGeometry(bevel,{depth:.022,bevelEnabled:false,curveSegments:16});
  grind.translate(0,0,-.004);
  const edgeMat=weaponFinish('steel',0xe6edf2,.95,.1);
  edgeMat.roughness=.42;
  const edge=gunMesh(grind,edgeMat,0,.09,-.23);edge.rotation.copy(blade.rotation);
  for(let n=0;n<5;n++){
    const ramp=gunBox(.007,.009,.023,.04+n*.012,.192,-.251,gunGrip);
    ramp.rotation.set(-.28,0,-.3);
  }
  const knifeRing=new T.Mesh(new T.TorusGeometry(.043,.011,10,36),gunMetal);knifeRing.position.set(0,-.057,-.14);buildingGun.add(knifeRing);
  const knifePivot=new T.Group();knifePivot.position.copy(knifeRing.position);buildingGun.add(knifePivot);
  for(const mesh of buildingGun.children.filter(mesh=>mesh.isMesh&&mesh.material!==gloveMat)){buildingGun.remove(mesh);mesh.position.sub(knifePivot.position);knifePivot.add(mesh);}
  batchMeshes(knifePivot.children.filter(mesh=>mesh.isMesh),knifePivot);batchMeshes(buildingGun.children.filter(mesh=>mesh.isMesh),buildingGun);
  // Project consistently in weapon space after batching. On the flanks the
  // grain follows the barrel, including across adjacent bevels and panels.
  function projectWeaponUV(mesh){
    const {position:p,normal:n,uv}=mesh.geometry.attributes;
    const kind=mesh.material.userData.finish;
    const scale=kind==='walnut'?2.4:kind==='carbon'?6:4;
    for(let i=0;i<p.count;i+=3){
      const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));
      for(let j=i;j<i+3;j++){
        const u=z>Math.max(x,y)?p.getX(j):-p.getZ(j);
        const v=y>Math.max(x,z)?p.getX(j):p.getY(j);
        uv.setXY(j,u*scale,v*scale);
      }
    }
  }
  function polishSteel(mat){
    mat.userData.wornSteel=true;
    mat.customProgramCacheKey=()=> 'melio-steel-wear-2';
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vSteelPoint;varying float vSteelEdge;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vSteelPoint=position;
        vec3 an=abs(normal);
        vSteelEdge=smoothstep(.04,.31,an.z*(an.x+an.y));`);
      shader.fragmentShader='varying vec3 vSteelPoint;varying float vSteelEdge;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          float scuff=dot(vSteelPoint,vec3(127.,239.,163.));
          float steelWear=vSteelEdge*(.55+.28*sin(scuff)+.17*sin(3.7*scuff));
          roughnessFactor=mix(roughnessFactor,.18,steelWear);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.425,.45),steelWear*.56);`);
    };
  }
  polishSteel(gunMetal);
  for(const model of [displayAK,...weaponModels])model.traverse(mesh=>{if(mesh.isMesh)projectWeaponUV(mesh);});
  // Freeze the neutral assemblies before any player camo, slide or bolt motion.
  const carriedModels=weaponModels.map((model,index)=>{
    if(weapons[index].melee)return null;
    const rest=(index===0?displayAK:model).clone(true);rest.visible=true;return rest;
  });
const bottle=new T.Group();bottle.visible=false;viewScene.add(bottle);
const bottleMat=new T.MeshStandardMaterial({color:0x3FD1C7,metalness:.12,roughness:.28}),bottleCap=new T.MeshStandardMaterial({color:0xECE8E1,metalness:.45,roughness:.38});
  const bottleBody=new T.Mesh(new T.CylinderGeometry(.058,.056,.19,24),bottleMat);bottle.add(bottleBody);const bottleNeck=new T.Mesh(new T.CylinderGeometry(.026,.045,.06,24),bottleMat);bottleNeck.position.y=.122;bottle.add(bottleNeck);const cap=new T.Mesh(new T.CylinderGeometry(.03,.03,.028,24),bottleCap);cap.position.y=.164;bottle.add(cap);batchMeshes(bottle.children.filter(mesh=>mesh.isMesh),bottle);
  gun.position.set(.255,-.23,-.60);gun.rotation.y=-.015;gunMuzzle.position.set(0,.018,-.805);gun.add(gunMuzzle);
  // Reusable procedural flash/smoke sprites. No allocations or downloads per shot.
  function effectTexture(kind){
  const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
  if(kind==='flash'){
    const halo=ctx.createRadialGradient(64,64,5,64,64,58);
    halo.addColorStop(0,'rgba(255,242,184,.8)');halo.addColorStop(.4,'rgba(255,178,59,.18)');halo.addColorStop(1,'rgba(255,145,35,0)');
    ctx.fillStyle=halo;ctx.fillRect(0,0,128,128);
    const white=ctx.createRadialGradient(64,64,0,64,64,23);
    white.addColorStop(0,'#fff');white.addColorStop(.36,'#fff4d8');white.addColorStop(1,'rgba(255,180,69,0)');
    ctx.fillStyle=white;ctx.fillRect(0,0,128,128);
  }else{
    for(let i=0;i<5;i++){
      const x=42+i*9,y=58+Math.sin(i*2)*9,r=23+i*2;
      const g=ctx.createRadialGradient(x,y,2,x,y,r);g.addColorStop(0,'rgba(194,202,208,.23)');g.addColorStop(1,'rgba(194,202,208,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
}
  // Visual profiles only, in the same order as the five firearms.
  const muzzleProfiles=[
    {height:.029,length:.26,width:.119,halo:.21,tint:0xffae51,light:1.55,trace:.38},
    {height:.052,length:.33,width:.205,halo:.33,tint:0xff9036,light:2.25,trace:.125},
    {height:.059,length:.47,width:.145,halo:.32,tint:0xffcd86,light:2.65,trace:.5},
    {height:.026,length:.17,width:.085,halo:.15,tint:0xffa245,light:1.05,trace:.29},
    {height:.027,length:.135,width:.102,halo:.145,tint:0xffb762,light:.9,trace:.31}
  ];
  function flameTexture(){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
    const ctx=canvas.getContext('2d'),rng=seeded(916);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<34;i++){
      const reach=i===0?255:24+206*rng()**2;
      const tip=64+(rng()-.5)*(250-reach)*.54,w=5+rng()*28;
      const plume=ctx.createLinearGradient(0,0,reach,0);
      plume.addColorStop(0,'rgba(255,255,255,.35)');
      plume.addColorStop(.28,'rgba(255,236,163,.16)');
      plume.addColorStop(1,'rgba(255,99,15,0)');
      ctx.fillStyle=plume;ctx.beginPath();ctx.moveTo(0,60);
      ctx.quadraticCurveTo(reach*.38,tip-w,reach,tip);
      ctx.quadraticCurveTo(reach*.34,tip+w,0,68);ctx.fill();
    }
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;return texture;
  }
  const flashTexture=effectTexture('flash'),smokeTexture=effectTexture('smoke'),jetTexture=flameTexture();
  const flashPlane=new T.PlaneGeometry(1,1).translate(.5,0,0);
  const flashFinishes=muzzleProfiles.map(profile=>{
    const blend={transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false};
    return {
      halo:new T.SpriteMaterial({...blend,map:flashTexture,color:profile.tint,opacity:.66}),
      jet:new T.MeshBasicMaterial({...blend,map:jetTexture,color:profile.tint,side:T.DoubleSide})
    };
  });
  function makeMuzzleFlash(){
    const group=new T.Group();
    group.add(new T.Sprite(flashFinishes[0].halo));
    for(let i=0;i<2;i++){
      const jet=new T.Mesh(flashPlane,flashFinishes[0].jet);
      jet.rotation.set(0,Math.PI/2,i*Math.PI/2,'ZYX');group.add(jet);
    }
    group.visible=false;
    return group;
  }
  function fitFlash(group,index){
    const profile=muzzleProfiles[index];
    group.visible=false;
    if(!profile)return;
    const [halo,first,second]=group.children,finish=flashFinishes[index];
    halo.material=finish.halo;halo.scale.setScalar(profile.halo);halo.position.z=-.036;
    first.material=second.material=finish.jet;
    first.scale.set(profile.length,profile.width,1);
    second.scale.set(profile.length*.83,profile.width*.87,1);
  }
  function flare(group,remaining,angle){
    group.visible=remaining>0;
    if(!group.visible)return;
    const size=Math.sqrt(Math.min(1,remaining*1.35));
    group.scale.set(size,size,.22+.78*size);
    group.rotation.z=angle;
  }
  const muzzleFlash=makeMuzzleFlash();gunMuzzle.add(muzzleFlash);
  const muzzleLight=new T.PointLight(0xffb64b,0,2,2);gunMuzzle.add(muzzleLight);
  const smokePool=[];
  for(let i=0;i<32;i++){const view=i<10,sprite=new T.Sprite(new T.SpriteMaterial({map:smokeTexture,color:0x9c9c92,transparent:true,depthWrite:false,opacity:0}));sprite.visible=false;(view?viewScene:scene).add(sprite);smokePool.push({view,sprite,life:0,total:1,vx:0,vy:0,vz:0});}
  const smokeOrigin=new T.Vector3(),bloodOrigin=new T.Vector3();
  const fxRand=seeded(47192),fxPose=new T.Object3D(),fxColor=new T.Color(),fxPort=new T.Vector3();
  function fxBatch(geometry,material,capacity){
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,fxColor);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return {mesh,cursor:0,slots:Array.from({length:capacity},()=>({
      pos:new T.Vector3(),vel:new T.Vector3(),color:new T.Color(),life:0,total:1,spin:0,size:0
    }))};
  }
  const casings=fxBatch(new T.LatheGeometry([
    new T.Vector2(0,-.5),new T.Vector2(.19,-.5),new T.Vector2(.19,-.42),
    new T.Vector2(.155,-.4),new T.Vector2(.17,-.34),new T.Vector2(.16,.3),
    new T.Vector2(.125,.38),new T.Vector2(.125,.5),new T.Vector2(.099,.5),
    new T.Vector2(.099,.26),new T.Vector2(0,.26)
  ],9),new T.MeshStandardMaterial({metalness:.76,roughness:.27,envMapIntensity:1.55}),72);
  const chips=fxBatch(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.92}),144);
  const embers=fxBatch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}),112);
  const shotPools=[casings,chips,embers];
  function fxSpawn(pool,point,color,size,time){
    const p=pool.slots[pool.cursor];pool.cursor=(pool.cursor+1)%pool.slots.length;
    p.pos.copy(point);p.color.setHex(color);p.size=size;p.total=p.life=time;p.spin=fxRand()*6.28;
    return p;
  }
  function discharge(muzzle,dir,local){
    if(local)fxPort.set(.072,.048,-.075).applyMatrix4(gun.matrixWorld).applyMatrix4(camera.matrixWorld);
    else fxPort.copy(muzzle).addScaledVector(dir,-.59);
    const shell=fxSpawn(casings,fxPort,local&&equipped===1?0xdc643b:0xffc465,local&&equipped===1?.069:.052,.98);
    shell.vel.set(1.34+fxRand()*.65,1.52+fxRand()*.72,-.34-fxRand()*.52);
    if(local)shell.vel.applyQuaternion(camera.quaternion);
    else shell.vel.applyAxisAngle(fxUp,Math.atan2(-dir.x,-dir.z));
    const count=qualityMode==='LÉGER'?2:local?7:4;
    for(let i=0;i<count;i++){
      const e=fxSpawn(embers,muzzle,i%2?0xffa43e:0xffe6a1,.004+fxRand()*.005,.075+fxRand()*.105);
      e.vel.copy(dir).multiplyScalar(1+fxRand()*3);
      e.vel.x+=(fxRand()-.5)*3;e.vel.y+=(fxRand()-.37)*3;e.vel.z+=(fxRand()-.5)*3;
    }
  }
  const fxUp=new T.Vector3(0,1,0);
  function scatterChips(point,normal,material,count){
    if(point.y<waterY||material==='metal')return;
    const wood=material==='wood';
    for(let i=0;i<(qualityMode==='LÉGER'?1:count);i++){
      const p=fxSpawn(chips,point,wood?(i%2?0x98633b:0xe6ae6e):(i%2?0x978777:0xd9bf95),.016+fxRand()*.037,.34+fxRand()*.42);
      p.vel.set((fxRand()-.5)*3,.45+fxRand()*2,(fxRand()-.5)*3);
      if(normal)p.vel.addScaledVector(normal,1.6);
      if(wood)p.size*=1.24;
    }
  }
  function advanceFX(dt){
    for(let k=0;k<shotPools.length;k++){
      const slots=shotPools[k].slots;
      for(let j=0;j<slots.length;j++){
        const p=slots[j];if(p.life<=0)continue;
        p.life-=dt;p.vel.y-=dt*(k===2?4:9.81);p.pos.addScaledVector(p.vel,dt);
        if(p.pos.y<waterY)p.life=0;
      }
    }
  }
  function drawFX(){
    for(let k=0;k<shotPools.length;k++){
      const pool=shotPools[k],mesh=pool.mesh;let n=0;
      for(let i=0;i<pool.slots.length;i++){
        const p=pool.slots[i];if(p.life<=0)continue;
        const age=p.total-p.life,size=p.size*Math.min(1,p.life*10);
        fxPose.position.copy(p.pos);
        if(k===2){
          fxPose.quaternion.setFromUnitVectors(fxUp,sparkVelocity.copy(p.vel).normalize());
          fxPose.scale.set(size,size*5,size);
        }else{
          fxPose.rotation.set(p.spin+age*19,age*11,p.spin+age*8);
          if(k===0)fxPose.scale.setScalar(size);
          else fxPose.scale.set(size*.52,size,size*.31);
        }
        fxPose.updateMatrix();mesh.setMatrixAt(n,fxPose.matrix);
        mesh.setColorAt(n++,fxColor.copy(p.color).multiplyScalar(k===2?2.3*p.life/p.total:1));
      }
      mesh.count=n;mesh.visible=n>0;
      if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
    }
    dust.material.uniforms.t.value=elapsed;
    dust.geometry.setDrawRange(0,qualityMode==='LÉGER'?96:qualityMode==='AUTO'?270:520);
  }
  function resetFX(){
    for(const pool of shotPools){for(const p of pool.slots)p.life=0;pool.mesh.visible=false;pool.mesh.count=0;}
  }
  const dustGeo=new T.BufferGeometry(),dustSeeds=new Float32Array(520*3);
  for(let i=0;i<dustSeeds.length;i++)dustSeeds[i]=fxRand();
  dustGeo.setAttribute('position',new T.BufferAttribute(dustSeeds,3));
  const dust=new T.Points(dustGeo,new T.ShaderMaterial({
    uniforms:{t:{value:0},lightDir:{value:sunDir}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float t;uniform vec3 lightDir;varying float alphaDust;
      void main(){
        float phase=position.x*52.+position.y*97.;
        vec3 p=position*vec3(16.,4.7,16.)+vec3(.11*t+.21*sin(phase+t*.46),.32*sin(phase+t*.57),.085*t);
        p.xz=mod(p.xz-cameraPosition.xz+8.,16.)-8.+cameraPosition.xz;
        p.y+=.55;
        vec3 delta=p-cameraPosition;float d=length(delta);
        float sunward=max(0.,dot(delta/max(d,.01),lightDir));
        alphaDust=(.19+.57*pow(sunward,5.))*smoothstep(.38,1.4,d)*(1.-smoothstep(5.,8.,d));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp((5.+4.*position.y)/max(d,.1),1.4,6.);
      }`,
    fragmentShader:`
      varying float alphaDust;
      void main(){
        float falloff=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.79,.48,alphaDust*falloff);
        #include <colorspace_fragment>
      }`
  }));
  dust.frustumCulled=false;scene.add(dust);
  function emitSmoke(point,view=false){
  const amount=qualityMode==='LÉGER'?1:2;
  for(let n=0;n<amount;n++){
    let p=null;
    for(let i=0;i<smokePool.length;i++)if(smokePool[i].view===view&&smokePool[i].life<=0){p=smokePool[i];break;}
    if(!p){
      for(let i=0;i<smokePool.length;i++)if(smokePool[i].view===view&&(!p||smokePool[i].life<p.life))p=smokePool[i];
    }
    p.life=p.total=.35+fxRand()*.25;p.sprite.position.copy(point);
    p.vx=(fxRand()-.5)*.09;p.vy=.12+fxRand()*.1;p.vz=(fxRand()-.5)*.08;
    p.sprite.material.rotation=fxRand()*Math.PI*2;p.sprite.visible=true;p.sprite.material.opacity=.28;p.sprite.scale.setScalar(.07);
  }
}
  function updateSmoke(dt){for(const p of smokePool)if(p.life>0){p.life=Math.max(0,p.life-dt);p.sprite.visible=p.life>0;const progress=1-p.life/p.total;p.sprite.position.x+=p.vx*dt;p.sprite.position.y+=p.vy*dt;p.sprite.position.z+=p.vz*dt;p.sprite.scale.setScalar(.07+progress*.24);p.sprite.material.opacity=(1-progress)*.35;}}
  // Pools fixes : aucune création de géométrie pendant les tirs.
  for(const team of Object.values(teams))team.traceTint=new T.Color(team.color);
  for(let i=0;i<36;i++){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('color',new T.Float32BufferAttribute([0,0,0,.26,.26,.26,.69,.69,.69,1,1,1],3));
    const material=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const mesh=new T.Line(geometry,material);mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
    traces.push({mesh,life:0,total:1,origin:new T.Vector3(),delta:new T.Vector3()});
  }
  const sparkGeometry=new T.IcosahedronGeometry(1,0),sparkMaterial=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const sparkMesh=new T.InstancedMesh(sparkGeometry,sparkMaterial,100),sparkDummy=new T.Object3D(),sparkColor=new T.Color();let sparksDirty=true;
  const sparkVelocity=new T.Vector3(),sparkAxis=new T.Vector3(0,1,0),visualRandom=seeded(4891);
  sparkMesh.frustumCulled=false;sparkMesh.visible=false;sparkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(sparkMesh);
  sparkDummy.scale.setScalar(0);sparkDummy.updateMatrix();
  for(let i=0;i<100;i++){sparkMesh.setMatrixAt(i,sparkDummy.matrix);sparkMesh.setColorAt(i,sparkColor);particles.push({x:0,y:0,z:0,scale:0,kind:0,color:new T.Color(),life:0,total:1,vx:0,vy:0,vz:0});}
  sparkMesh.instanceColor.setUsage(T.DynamicDrawUsage);
  // A short, tapered wake travels along the already-resolved hit segment.
  function advanceTracer(t){
    const age=1-t.life/t.total,head=Math.min(1,.23+1.24*age),tail=Math.max(0,head-t.span*(1-age));
    const pos=t.mesh.geometry.attributes.position;
    for(let i=0;i<4;i++){
      const d=tail+(head-tail)*i/3;
      pos.setXYZ(i,t.origin.x+t.delta.x*d,t.origin.y+t.delta.y*d,t.origin.z+t.delta.z*d);
    }
    pos.needsUpdate=true;t.mesh.material.opacity=t.opacity*(1-age);
  }
  function tracer(a,b,index,team,life){
    let t=traces[0];
    for(const slot of traces)if(slot.life<=0){t=slot;break;}
    t.origin.copy(a);t.delta.subVectors(b,a);
    t.span=Math.min(.92,5/Math.max(.01,t.delta.length()));
    t.mesh.material.color.setHex(0xffdfad).lerp(teams[team].traceTint,.18);
    t.opacity=muzzleProfiles[index].trace;
    t.life=t.total=life;t.mesh.visible=true;advanceTracer(t);
  }
  function burst(point,color,count=6,normal=null){
  const hit=color===0xd92c27||color===0xcb2826||color===0xff373d||color===0xFF4655;
  const shield=color===0x70c9ff||color===0x72c5ff;
  const wall=color===0xffd451||color===0xffbf57||color===0xb59063||color===0xb4a18a;
  const random=color===0xFF4655?visualRandom:Math.random;
  let cursor=0;
  for(let i=0;i<count;i++){
    while(cursor<particles.length&&particles[cursor].life>0)cursor++;
    if(cursor>=particles.length)break;
    const p=particles[cursor++],dust=wall&&i%3===0;
    p.life=p.total=(dust?.25:.15)+random()*.22;
    p.x=point.x+(normal?normal.x*.025:0);p.y=point.y+(normal?normal.y*.025:0);p.z=point.z+(normal?normal.z*.025:0);
    p.scale=(dust?.045:.023)+random()*.035;p.kind=dust?1:hit||shield?2:0;
    p.color.setHex(hit?0xFF4655:shield?0x3FD1C7:dust?0xE2C48D:wall?0xFFE2B8:color);
    p.vx=(random()-.5)*3+(normal?normal.x*1.5:0);p.vy=random()*2+.3+(normal?normal.y:0);p.vz=(random()-.5)*3+(normal?normal.z*1.5:0);
  }
  sparksDirty=true;
}
  function updateEffects(dt){updateAbilities(dt);updateSmoke(dt);advanceFX(dt);for(const t of traces)if(t.life>0){t.life-=dt;t.mesh.visible=t.life>0;if(t.mesh.visible)advanceTracer(t);}for(const p of particles)if(p.life>0){p.life=Math.max(0,p.life-dt);p.vy-=5*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;sparksDirty=true;}}
  function syncSparks(){
  drawFX();
  if(!sparksDirty)return;
  let active=0;
  for(let i=0;i<particles.length;i++){
    const p=particles[i],fade=p.life/p.total,scale=p.life>0?p.scale*(.4+.6*fade):0;
    sparkDummy.position.set(p.x,p.y,p.z);
    if(p.kind===0){sparkDummy.scale.set(scale*.42,scale*2.2,scale*.42);sparkVelocity.set(p.vx,p.vy,p.vz);if(sparkVelocity.lengthSq()>.00001)sparkDummy.quaternion.setFromUnitVectors(sparkAxis,sparkVelocity.normalize());}
    else{sparkDummy.quaternion.identity();sparkDummy.scale.setScalar(scale*(p.kind===1?1.4:1));}
    sparkDummy.updateMatrix();sparkMesh.setMatrixAt(i,sparkDummy.matrix);
    sparkMesh.setColorAt(i,sparkColor.copy(p.color).multiplyScalar(Math.max(0,fade)));if(p.life>0)active++;
  }
  sparkMesh.instanceMatrix.needsUpdate=true;sparkMesh.instanceColor.needsUpdate=true;sparkMesh.visible=active>0;sparksDirty=false;
}

  function initAudio(){if(audio.ctx)return;try{audio.ctx=new(window.AudioContext||window.webkitAudioContext)();const n=audio.ctx.sampleRate*.16;audio.noise=audio.ctx.createBuffer(1,n,audio.ctx.sampleRate);const data=audio.noise.getChannelData(0);for(let i=0;i<n;i++)data[i]=Math.random()*2-1;}catch(error){audio.muted=true;}$('sound').textContent=audio.muted?'×':'♪';}
  function tone(freq,duration,volume=.07,type='sine',end=freq){if(!audio.ctx||audio.muted)return;const now=audio.ctx.currentTime,osc=audio.ctx.createOscillator(),gain=audio.ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),now+duration);gain.gain.setValueAtTime(volume,now);gain.gain.exponentialRampToValueAtTime(.001,now+duration);osc.connect(gain);gain.connect(audio.ctx.destination);osc.start(now);osc.stop(now+duration);}
  function shotSound(enemy=false){if(!audio.ctx||audio.muted)return;const now=audio.ctx.currentTime,source=audio.ctx.createBufferSource(),filter=audio.ctx.createBiquadFilter(),gain=audio.ctx.createGain();source.buffer=audio.noise;filter.type='lowpass';filter.frequency.value=enemy?1100:2300;gain.gain.setValueAtTime(enemy?.055:.13,now);gain.gain.exponentialRampToValueAtTime(.001,now+.12);source.connect(filter);filter.connect(gain);gain.connect(audio.ctx.destination);source.start(now);source.stop(now+.13);if(!enemy)tone(105,.09,.1,'triangle',38);}

  function circleOverlap(x,z,r,c){const dx=x-clamp(x,c.minX,c.maxX),dz=z-clamp(z,c.minZ,c.maxZ);return dx*dx+dz*dz<r*r;}
  function freePoint(x,z,r=.62){return !colliders.some(c=>circleOverlap(x,z,r,c));}
  function moveCircle(actor,dx,dz,r,height){
    actor.x+=dx;actor.z+=dz;let collided=false;
    for(let pass=0;pass<3;pass++){let found=false;for(const c of colliders){if(actor.y>=c.maxY-.002||actor.y+height<=c.minY+.002)continue;const nx=actor.x-clamp(actor.x,c.minX,c.maxX),nz=actor.z-clamp(actor.z,c.minZ,c.maxZ),distSq=nx*nx+nz*nz;if(distSq>=r*r)continue;
      let normalX,normalZ,push;
      if(distSq>.000001){const distance=Math.sqrt(distSq);normalX=nx/distance;normalZ=nz/distance;push=r-distance+.0001;}
      else{const distances=[actor.x-c.minX,c.maxX-actor.x,actor.z-c.minZ,c.maxZ-actor.z];let side=0;for(let i=1;i<4;i++)if(distances[i]<distances[side])side=i;normalX=side===0?-1:side===1?1:0;normalZ=side===2?-1:side===3?1:0;push=distances[side]+r+.0001;}
      actor.x+=normalX*push;actor.z+=normalZ*push;
      if(actor.vx!==undefined){const into=actor.vx*normalX+actor.vz*normalZ;if(into<0){actor.vx-=normalX*into;actor.vz-=normalZ*into;}}
      found=collided=true;
    }if(!found)break;}return collided;
  }
  function clearSegment(x1,z1,x2,z2,r=.62){
    const dx=x2-x1,dz=z2-z1;
    for(const c of colliders){let low=0,high=1;const axes=[[x1,dx,c.minX-r,c.maxX+r],[z1,dz,c.minZ-r,c.maxZ+r]];let intersects=true;
      for(const [origin,delta,min,max] of axes){if(Math.abs(delta)<1e-8){if(origin<min||origin>max){intersects=false;break;}}else{let a=(min-origin)/delta,b=(max-origin)/delta;if(a>b){const temp=a;a=b;b=temp;}low=Math.max(low,a);high=Math.min(high,b);if(low>high){intersects=false;break;}}}
      if(intersects)return false;
    }return true;
  }

  // Graphe de navigation partagé, BFS et raccourcis visibles entre les waypoints.
  const GRID=29,CELL=2,ORIGIN=-28,NODES=GRID*GRID,walkable=new Uint8Array(NODES),freeNodes=[],parents=new Int16Array(NODES),queue=new Int16Array(NODES);
  const nodePoint=i=>({x:ORIGIN+(i%GRID)*CELL,z:ORIGIN+Math.floor(i/GRID)*CELL});
  for(let i=0;i<NODES;i++){const p=nodePoint(i);if(freePoint(p.x,p.z,.65)){walkable[i]=1;freeNodes.push(i);}}
  // Static adjacency is computed once, so replanning does not repeat obstacle scans.
  const navLinks=Array.from({length:NODES},()=>[]);
  for(const i of freeNodes){const col=i%GRID,row=Math.floor(i/GRID),a=nodePoint(i);for(const n of [col>0?i-1:-1,col<GRID-1?i+1:-1,row>0?i-GRID:-1,row<GRID-1?i+GRID:-1]){if(n<0||!walkable[n])continue;const b=nodePoint(n);if(clearSegment(a.x,a.z,b.x,b.z,.59))navLinks[i].push(n);}}
  function nearestNode(x,z){const gx=clamp(Math.round((x-ORIGIN)/CELL),0,GRID-1),gz=clamp(Math.round((z-ORIGIN)/CELL),0,GRID-1),direct=gz*GRID+gx;if(walkable[direct])return direct;let best=freeNodes[0],distance=Infinity;for(const i of freeNodes){const p=nodePoint(i),d=(p.x-x)**2+(p.z-z)**2;if(d<distance){distance=d;best=i;}}return best;}
  function findPath(x,z,tx,tz){
    const start=nearestNode(x,z),goal=nearestNode(tx,tz);parents.fill(-2);parents[start]=-1;let head=0,tail=1;queue[0]=start;
    while(head<tail){const i=queue[head++];if(i===goal)break;for(const n of navLinks[i]){if(parents[n]!==-2)continue;parents[n]=i;queue[tail++]=n;}}
    if(parents[goal]===-2)return[];const path=[];for(let n=goal;n!==-1;n=parents[n])path.push(nodePoint(n));return path.reverse();
  }
  const bodyGeo=new T.BoxGeometry(.72,1.56,.43),headGeo=new T.SphereGeometry(.205,10,8),healthGeo=new T.PlaneGeometry(.88,.045);
  const teamSpawns={BLUE:freeNodes.filter(n=>nodePoint(n).z>=22),RED:freeNodes.filter(n=>nodePoint(n).z<=-22)};
  const sphereUnit=new T.SphereGeometry(1,14,10),cylinderUnit=new T.CylinderGeometry(1,1,1,12),operatorBatches=new Map();
  function oval(parent,material,x,y,z,w,h,d){const m=new T.Mesh(sphereUnit,material);m.position.set(x,y,z);m.scale.set(w/2,h/2,d/2);parent.add(m);return m;}
  function detailBox(parent,material,x,y,z,w,h,d){const m=new T.Mesh(boxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m;}
  function tube(parent,material,x,y,z,r,length){const m=new T.Mesh(cylinderUnit,material);m.position.set(x,y,z);m.scale.set(r,length,r);parent.add(m);return m;}
  function mergePart(part,indexed=false){
    const meshes=part.children.filter(m=>m.isMesh);
    if(meshes.length)batchMeshes(meshes,part,false,indexed);
  }
  // One shared body per team. Only the head and optics vary with the agent.
  const viewFabric=wovenSleeve();
  function fieldFabric(color){
    const material=pbr('cloth',color,2);
    material.normalMap=viewFabric.normalMap;material.normalScale.setScalar(.68);
    material.roughness=.94;
    return material;
  }
  function shellFinish(color,roughness,metalness){
    return new T.MeshStandardMaterial({color,roughness,metalness,normalMap:gunSurfaces.polymer.normalMap,
      normalScale:new T.Vector2(.16,.16),roughnessMap:surfaceMap('steel','rough',4)});
  }
  // Bake each seamless textile once. Albedo, roughness and height share the
  // same thread paths so highlights track the weave even in grazing light.
  function gearMaps(kind,seed){
    const size=1024,rng=seeded(seed),field=periodicField(rng);
    const heights=new Float32Array(size*size),ripstop=kind==='ripstop',leather=kind==='leather';
    const diffuse=new ImageData(size,size),rough=new ImageData(size,size);
    const tau=Math.PI*2;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size,i=y*size+x,k=i*4;
      const grain=rng()-.5,mottle=field(u,v,8)-.5,fibre=field(u,v,128)-.5;
      let h,tone,matte;
      if(leather){
        // Irregular pebbling and compressed creases in oiled boot leather.
        const cells=field(u+.006*fibre,v+.009*mottle,64);
        const ridge=Math.max(0,1-7*Math.abs(cells-.48));
        const crease=Math.max(0,1-14*Math.abs(field(u,v+.04*mottle,8,32)-.46));
        h=.27*fibre-.39*ridge-.38*crease+.1*grain;
        tone=212+24*mottle+12*fibre-19*ridge-32*crease;
        matte=222+12*ridge-15*cells+15*fibre;
      }else{
        const a=ripstop?x:x+y,b=ripstop?y:y-x;
        const period=ripstop?6.4:16;
        const warp=Math.cos(tau*a/period),weft=Math.cos(tau*b/period);
        const over=.5+.5*Math.cos(Math.PI*a/period)*Math.cos(Math.PI*b/period);
        const weave=warp*over+weft*(1-over);
        const bar=ripstop?Math.max(0,1-Math.min(Math.abs((x+32)%64-32),Math.abs((y+32)%64-32))/4):0;
        // Two parallel felled seams and short lockstitches along the sides.
        const dist=Math.abs(x%512-256);
        const seam=ripstop?Math.max(0,1-dist/12):0;
        const thread=ripstop&&Math.abs(dist-7)<2&&y%16<11?1:0;
        h=weave*(ripstop?.27:.49)+.44*bar-.84*seam+.72*thread+.11*grain+.13*fibre;
        tone=215+39*mottle+18*fibre+weave*(ripstop?18:32)-26*bar-82*seam+52*thread;
        matte=(ripstop?222:191)+18*mottle-14*weave-18*thread+13*bar;
      }
      heights[i]=h;
      diffuse.data[k]=diffuse.data[k+1]=diffuse.data[k+2]=tone+13*grain;
      rough.data[k]=rough.data[k+1]=rough.data[k+2]=matte+9*grain;
      rough.data[k+3]=diffuse.data[k+3]=255;
    }
    return bakeSurfaceMaps(size,heights,diffuse,rough);
  }
  function bakeSurfaceMaps(size,heights,diffuse,rough){
    const mask=size-1,normal=new ImageData(size,size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const k=(y*size+x)*4;
      const dx=heights[y*size+((x-1)&mask)]-heights[y*size+((x+1)&mask)];
      const dy=heights[((y+1)&mask)*size+x]-heights[((y-1)&mask)*size+x];
      const scale=127.5/Math.hypot(dx,dy,1);
      normal.data[k]=127.5+dx*scale;normal.data[k+1]=127.5+dy*scale;
      normal.data[k+2]=127.5+scale;normal.data[k+3]=255;
    }
    function texture(pixels,color=false){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      canvas.getContext('2d').putImageData(pixels,0,0);
      const map=new T.CanvasTexture(canvas);
      map.wrapS=map.wrapT=T.RepeatWrapping;
      if(color)map.colorSpace=T.SRGBColorSpace;
      pbrTextures.push(map);return map;
    }
    return {map:texture(diffuse,true),normalMap:texture(normal),roughnessMap:texture(rough)};
  }
  const ripstopMaps=gearMaps('ripstop',2731),kevlarMaps=gearMaps('kevlar',9182);
  const leatherMaps=gearMaps('leather',5401);
  function wovenFinish(maps,color,relief){
    return new T.MeshStandardMaterial({...maps,color,normalScale:new T.Vector2(relief,relief),roughness:1});
  }
  const webbing=wovenFinish(kevlarMaps,0x353c44,.61);
  const bootMat=wovenFinish(leatherMaps,0x393635,.48);
  const helmetTrim=shellFinish(0x202830,.58,.12);
  const kits={
    BLUE:{uniform:wovenFinish(ripstopMaps,0x508781,.72),armor:wovenFinish(kevlarMaps,0x425669,.52),
      glass:0x23485a,lights:{VEIL:0x60baff,RUSH:0x24f5ff,ECHO:0x48ffb6}},
    RED:{uniform:wovenFinish(ripstopMaps,0xa75551,.72),armor:wovenFinish(kevlarMaps,0x67494c,.52),
      glass:0x543332,lights:{VEIL:0xff427e,RUSH:0xff8829,ECHO:0xff3730}}
  };
  for(const team of Object.keys(kits)){
    const kit=kits[team],color=new T.Color(teams[team].color).lerp(new T.Color(0x777979),.32);
    kit.accent=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.07,roughness:.65});
    kit.lens=new T.MeshPhysicalMaterial({color:kit.glass,roughness:.105,metalness:.08,
      ior:1.52,clearcoat:1,clearcoatRoughness:.065,specularIntensity:1,envMapIntensity:1.45,
      transparent:true,opacity:.46,depthWrite:false});
  }
  // Clipped corners and a tapered lower edge give the ballistic plates a fitted profile.
  function armorPlate(parent,material,x,y,z,w,h,d,taper=.8){
    const shape=new T.Shape(),a=w/2,b=h/2,c=Math.min(a,b)*.32;
    shape.moveTo(-a+c,b);shape.lineTo(a-c,b);shape.lineTo(a,b-c);
    shape.lineTo(a*taper,-b+c);shape.lineTo(a*taper-c,-b);
    shape.lineTo(c-a*taper,-b);shape.lineTo(-a*taper,-b+c);shape.lineTo(-a,b-c);shape.closePath();
    const bevel=Math.min(.006,d*.2);
    const geo=new T.ExtrudeGeometry(shape,{depth:d-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    geo.translate(0,0,bevel-d/2);
    if(material.normalMap===kevlarMaps.normalMap){
      const {uv}=geo.attributes;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3,uv.getY(i)*3);
    }
    const mesh=new T.Mesh(geo,material);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  // Sections are [height, half width, half depth, forward offset] in metres.
  // Change the cross-section progressively, with the UV seam down the back.
  function bodySurface(parent,material,sections,segments=32,sculpt){
    const geometry=new T.LatheGeometry(sections.map(([y,r])=>new T.Vector2(r,y)),segments,-Math.PI);
    const {position,uv,normal}=geometry.attributes,rows=sections.length;
    for(let i=0;i<position.count;i++){
      const row=i%rows,[y,w,d,z=0]=sections[row];
      const angle=(Math.floor(i/rows)/segments*2-1)*Math.PI;
      const x=w*Math.sin(angle),front=Math.cos(angle);
      position.setXYZ(i,x,y,z+d*front);
      if(sculpt)sculpt(position,i,x,y,front,uv);
    }
    geometry.computeVertexNormals();
    const n=new T.Vector3(),other=new T.Vector3();
    for(let i=0;i<rows;i++){
      const end=i+segments*rows;
      n.fromBufferAttribute(normal,i).add(other.fromBufferAttribute(normal,end)).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);normal.setXYZ(end,n.x,n.y,n.z);
    }
    const mesh=new T.Mesh(geometry,material);parent.add(mesh);return mesh;
  }
  // Capsules overlap both sides of each pivot, including at maximum flexion.
  function muscle(parent,material,x,y,z,w,h,d){
    const radius=Math.min(w,h,d)/2;
    const small=Math.max(w,h,d)<.14;
    const geometry=new T.CapsuleGeometry(radius,h-2*radius,small?4:6,small?16:24);
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);mesh.scale.set(w/(2*radius),1,d/(2*radius));parent.add(mesh);
    return mesh;
  }
  const viewGlove=new T.MeshStandardMaterial({color:0x181818,roughness:.85,metalness:0,
    normalMap:leatherMaps.normalMap,normalScale:new T.Vector2(.29,.29)});
  function viewHand(side){
    const hand=new T.Group(),glove=new T.Group();
    viewArmsRoot.add(hand);hand.add(glove);
    // Model the grip in weapon space, preserving the existing wrist rotations.
    glove.rotation.z=side<0?.14:-.32;
    function finger(points,radius){
      const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
      const geo=new T.TubeGeometry(curve,28,radius,16,false);
      const p=geo.attributes.position,center=new T.Vector3(),v=new T.Vector3();
      for(let i=0;i<=28;i++){
        const t=i/28;
        curve.getPointAt(t,center);
        // Slight joint creases and rounded, closed fingertips.
        const cap=Math.min(1,Math.min(t,1-t)*8);
        const scale=Math.sqrt(cap*(2-cap))*(1-.15*t+.045*Math.cos(t*6*Math.PI));
        for(let j=0;j<=16;j++){
          const k=i*17+j;
          v.fromBufferAttribute(p,k).sub(center).multiplyScalar(scale).add(center);
          p.setXYZ(k,v.x,v.y,v.z);
        }
      }
      geo.computeVertexNormals();
      glove.add(new T.Mesh(geo,viewGlove));
    }
    if(side>0){
      // Left palm below the fore-end, thumb along the near cheek.
      bodySurface(glove,viewGlove,[[-.046,0,0],[-.04,.027,.039],[-.027,.049,.054],
        [-.009,.063,.057],[.008,.057,.055],[.021,.036,.047],[.025,0,0]]);
      finger([[-.019,-.017,.026],[-.035,.011,.032],[-.041,.046,.023],
        [-.034,.073,-.003],[-.029,.089,-.035]],.018);
      for(let i=0;i<4;i++){
        const z=(i-1.5)*.026,reach=[.086,.096,.088,.071][i];
        finger([[.017,-.016,z],[.052,-.001,z],[.071,.024,z],
          [.074,reach*.73,z-.004],[.065,reach,z-.009]],.0138-i*.00045);
      }
    }else{
      // Right palm behind the grip, with a higher, independently bent index.
      bodySurface(glove,viewGlove,[[-.059,0,0],[-.049,.029,.028,.012],
        [-.028,.042,.043,.018],[.006,.043,.046,.018],[.039,.038,.042,.012],[.057,0,0]]);
      finger([[.012,.011,.034],[-.018,.034,.045],[-.047,.042,.022],
        [-.053,.032,-.01],[-.046,.017,-.036]],.017);
      finger([[.017,.024,.004],[.03,.041,-.028],[.022,.052,-.064],
        [-.001,.053,-.088],[-.023,.046,-.093]],.012);
      for(let i=0;i<3;i++){
        const h=.009-i*.025,z=-.048+i*.007;
        finger([[.021,h,.016],[.029,h,.001],[.025,h,z+.014],
          [.001,h-.005,z],[-.034+i*.004,h-.009,z+.004]],.0136-i*.0006);
      }
    }
    mergePart(glove,true);
    return hand;
  }

  // Reuse a single tube per arm. The three main anchors are the existing
  // IK pivots, so every pose deforms the same vertices without rebuilding meshes.
  function viewArm(side){
    const upper=new T.Object3D(),lower=new T.Object3D(),hand=viewHand(side);
    const upperLength=.44,lowerLength=.42,rows=80,sides=32;
    lower.position.y=-upperLength;hand.position.y=-upperLength-lowerLength;
    const before=new T.Vector3(0,-upperLength*.65,0),after=new T.Vector3(0,-upperLength-lowerLength*.35,0);
    const curve=new T.CatmullRomCurve3([upper.position,before,lower.position,after,hand.position],false,'catmullrom',.57);
    const geometry=new T.TubeGeometry(curve,rows,1,sides,false);
    const sleeve=new T.Mesh(geometry,viewFabric);
    sleeve.frustumCulled=false;viewArmsRoot.add(sleeve);
    const {position,normal,uv}=geometry.attributes;
    position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
    const offsets=new Float32Array(position.count*2);
    const centers=Array.from({length:rows+1},()=>new T.Vector3());
    // Store taper and diagonal fold displacements in the cross section once.
    for(let i=0;i<=rows;i++){
      const t=i/rows,fore=T.MathUtils.smoothstep(t,.61,1);
      const radius=.076-.011*T.MathUtils.smoothstep(t,.12,.48)-.025*fore;
      const gather=.002+.005*Math.exp(-((t-.52)**2)/.012)+.0035*Math.exp(-((t-.86)**2)/.01);
      for(let j=0;j<=sides;j++){
        const k=i*(sides+1)+j,a=j*2*Math.PI/sides;
        const wave=74*t+2.6*Math.sin(a+side*7*t)+.8*Math.sin(3*a-9*t);
        const fold=gather*(.69*Math.sin(wave)+.31*Math.sin(1.7*wave+2*a));
        const r=radius+fold+.0017*Math.cos(a*5+12*t)-.018*T.MathUtils.smoothstep(t,.97,1);
        offsets[2*k]=-r*Math.cos(a);offsets[2*k+1]=.96*r*Math.sin(a);
        uv.setXY(k,j/sides,2*t);
      }
    }
    const axis=new T.Vector3(),tangent=new T.Vector3(),across=new T.Vector3(),v=new T.Vector3();
    function fitSleeve(){
      // Spread the adjacent sections on tight bends so the fabric cannot
      // fold through itself when the off hand rests close to the shoulder.
      v.subVectors(hand.position,upper.position);
      const spread=Math.max(0,.157-.175*v.length());
      v.normalize();
      before.lerpVectors(upper.position,lower.position,.65).addScaledVector(v,-spread);
      after.lerpVectors(hand.position,lower.position,.65).addScaledVector(v,spread);
      // The bend plane gives a stable frame through the elbow, even at inflections.
      axis.subVectors(lower.position,upper.position).cross(v.subVectors(hand.position,lower.position)).normalize();
      for(let i=0;i<=rows;i++)curve.getPoint(i/rows,centers[i]);
      for(let i=0;i<=rows;i++){
        tangent.subVectors(centers[Math.min(i+1,rows)],centers[Math.max(i-1,0)]).normalize();
        across.crossVectors(tangent,axis).normalize();
        for(let j=0;j<=sides;j++){
          const k=i*(sides+1)+j;
          v.copy(centers[i]).addScaledVector(axis,offsets[2*k]).addScaledVector(across,offsets[2*k+1]);
          position.setXYZ(k,v.x,v.y,v.z);
        }
      }
      position.needsUpdate=true;
      geometry.computeVertexNormals();
      // Share normals at the duplicated UV seam.
      for(let a=0;a<position.count;a+=sides+1){
        const b=a+sides;
        v.fromBufferAttribute(normal,a).add(across.fromBufferAttribute(normal,b)).normalize();
        normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z);
      }
    }
    return {upper,lower,hand,upperLength,lowerLength,side,fitSleeve};
  }
  // Gather cloth near the joint. Offset the creases around the limb so they
  // bunch on the flexor side and flatten out over the elbow or kneecap.
  function jointFabric(parent,uniform,sections,joint,inside){
    const rings=[];
    for(let j=1;j<sections.length;j++){
      const a=sections[j-1],b=sections[j];
      rings.push(a);
      if(Math.min(Math.abs(a[0]-joint),Math.abs(b[0]-joint))>.19)continue;
      const count=Math.ceil((b[0]-a[0])/.009);
      for(let i=1;i<count;i++){
        const t=i/count;
        rings.push([0,1,2,3].map(k=>(a[k]||0)*(1-t)+(b[k]||0)*t));
      }
    }
    rings.push(sections[sections.length-1]);
    bodySurface(parent,uniform,rings,32,(pos,i,x,y,front,uv)=>{
      const distance=Math.abs(y-joint),angle=uv.getX(i)*Math.PI*2;
      const band=Math.exp(-(((distance-.117)/.057)**2))*(.69+.31*inside*front);
      const phase=distance*124+2.6*Math.sin(angle+.4)+Math.sin(2*angle+distance*36);
      const fold=band*(.006*Math.sin(phase)+.002*Math.sin(phase*2+.7));
      pos.setX(i,x-fold*Math.sin(angle));pos.setZ(i,pos.getZ(i)+fold*front);
      uv.setY(i,(y-sections[0][0])*2.05);
    });
  }
  function operatorArm(model,side,{uniform,armor,accent}){
    const upper=new T.Group(),lower=new T.Group(),hand=new T.Group();
    const prefix=side<0?'right':'left';
    upper.name=prefix+'Upper';lower.name=prefix+'Lower';hand.name=prefix+'Hand';
    model.add(upper,lower,hand);
    // Deltoid, triceps and biceps blend into the elbow at y = -.39.
    jointFabric(upper,uniform,[[-.446,0,0],[-.43,.045,.045],[-.395,.064,.067],
      [-.36,.068,.07],[-.312,.067,.071],[-.247,.079,.086,.005],[-.19,.084,.093,.003],
      [-.133,.085,.092],[-.085,.096,.105],[-.028,.105,.112],[.019,.098,.103],
      [.058,.075,.079],[.079,.044,.052],[.086,0,0]],-.39,1);
    muscle(upper,armor,side*.014,-.015,0,.216,.224,.247);
    muscle(upper,accent,side*.116,-.037,0,.027,.077,.139);
    muscle(upper,accent,side*.03,-.034,.118,.098,.032,.02);
    mergePart(upper,true);
    jointFabric(lower,uniform,[[-.356,.046,.048],[-.302,.049,.05],[-.24,.054,.056],
      [-.175,.062,.068],[-.116,.073,.079,-.008],[-.076,.074,.08,-.009],
      [-.032,.067,.072,-.006],[.005,.064,.064],[.045,.046,.048],[.062,0,0]],0,1);
    muscle(lower,armor,0,-.02,-.054,.116,.127,.067);
    bodySurface(lower,gloveMat,[[-.408,0,0],[-.386,.044,.044],[-.34,.054,.054],
      [-.311,.06,.06],[-.284,.06,.06],[-.277,.051,.052]]);
    mergePart(lower,true);
    // Closed grip, with a separate thumb and four curled, overlapping digits.
    muscle(hand,gloveMat,0,0,0,.105,.126,.118);
    for(let i=0;i<4;i++){
      const y=.039-i*.026,z=.012-i*.004;
      const finger=muscle(hand,gloveMat,side*.041,y,z,.043,.082-i*.006,.029);
      finger.rotation.x=Math.PI/2;
    }
    const thumb=muscle(hand,gloveMat,-side*.043,.012,.017,.041,.093,.045);
    thumb.rotation.set(.63,0,side*.32);
    mergePart(hand,true);
  }
  // Millimetres in the facial plane, with the origin between the eyes.
  const gaussian=(x,y)=>Math.exp(-x*x-y*y);
  function faceRelief(x,y){
    const a=Math.abs(x);
    const orbit=-8*gaussian((a-36)/22,y/15)+6*gaussian((a-36)/30,(y-17)/10);
    const cheek=5*gaussian((a-47)/25,(y+23)/15);
    const bridge=16*gaussian(x/11,(y+15)/32);
    const nose=20*gaussian(x/13,(y+36)/11)+10*gaussian((a-13)/7,(y+39)/7);
    return (orbit+cheek+bridge+nose)*.001;
  }
  function faceMap(canvas,color=false){
    const map=new T.CanvasTexture(canvas);
    if(color)map.colorSpace=T.SRGBColorSpace;
    pbrTextures.push(map);return map;
  }
  function complexion(){
    const size=512,random=seeded(9017);
    const skin=document.createElement('canvas'),detail=document.createElement('canvas');
    skin.width=skin.height=detail.width=detail.height=size;
    const ctx=skin.getContext('2d'),dc=detail.getContext('2d');
    const base=ctx.createImageData(size,size),pores=dc.createImageData(size,size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=Math.abs((i/size-.5)*208),y=(.5-j/size)*208,k=(j*size+i)*4;
      const grain=random()-.5,oil=gaussian(x/21,(y+12)/45);
      const flush=gaussian((x-48)/25,(y+26)/16)+.6*gaussian(x/16,(y+37)/12);
      const socket=gaussian((x-36)/28,(y-4)/13);
      const lid=(x-36)/18,crease=gaussian(lid*.88,(y-10+5*lid*lid)/1.8);
      const nostril=gaussian((x-10)/4.3,(y+42-.18*(x-10))/2.1);
      const lash=gaussian(lid,(y-7.5+7*lid*lid-1.6*lid)/1.2);
      const shade=1-.28*socket-.21*crease-.84*nostril-.21*gaussian(x/19,(y+46)/5)-.36*lash;
      base.data[k]=(219+14*flush+16*grain)*shade;
      base.data[k+1]=(158-14*flush+12*grain)*shade;
      base.data[k+2]=(122-8*flush+9*grain)*shade;
      pores.data[k]=128+grain*85;pores.data[k+1]=172-57*oil+grain*24;
      base.data[k+3]=pores.data[k+3]=255;
    }
    ctx.putImageData(base,0,0);dc.putImageData(pores,0,0);
    ctx.translate(size/2,size/2);ctx.scale(size/208,-size/208);
    for(const s of [-1,1]){
      for(let i=0;i<430;i++){
        const t=random(),x=13+49*t,y=14+6*Math.sin(t*2.7)+random()*(7-5*t);
        ctx.beginPath();ctx.moveTo(s*x,y);
        ctx.quadraticCurveTo(s*(x+3),y+2,s*(x+4+random()*3),y+4-8*t);
        ctx.strokeStyle='rgba(42,25,20,.62)';ctx.lineWidth=.48+random()*.48;ctx.stroke();
      }
    }
    const detailMap=faceMap(detail);
    const material=new T.MeshStandardMaterial({map:faceMap(skin,true),roughness:.86,
      roughnessMap:detailMap,bumpMap:detailMap,bumpScale:.00012,metalness:0});
    // Approximate subsurface scattering by wrapping the shadowed sunlight
    // around the terminator, with a warmer falloff in the red channel.
    material.onBeforeCompile=shader=>{
      const lights=T.ShaderChunk.lights_fragment_begin;
      const directional=lights.indexOf('getDirectionalLightInfo(');
      if(directional<0)return;
      const at=lights.indexOf('RE_Direct(',directional);
      if(at<0)return;
      const wrap=`{
        float nl=dot(normal,directLight.direction);
        float scatter=max(0.,(nl+.42)/1.42)-max(0.,nl);
        reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*
          vec3(.24,.098,.055)*scatter;
      }\n`;
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights.slice(0,at)+wrap+lights.slice(at));
    };
    return material;
  }
  function cornea(){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
    const ctx=canvas.getContext('2d'),random=seeded(711);
    ctx.fillStyle='#ded1c1';ctx.fillRect(0,0,256,128);
    ctx.translate(128,64);
    ctx.fillStyle='#191913';ctx.beginPath();ctx.arc(0,0,47,0,Math.PI*2);ctx.fill();
    for(let i=0;i<420;i++){
      ctx.rotate(Math.PI*2/420);ctx.beginPath();ctx.moveTo(18+random()*5,0);ctx.lineTo(39+random()*5,0);
      ctx.strokeStyle=random()>.5?'#5e4930':'#937141';ctx.lineWidth=1.6;ctx.stroke();
    }
    ctx.fillStyle='#0c0b0c';ctx.beginPath();ctx.arc(0,0,22,0,Math.PI*2);ctx.fill();
    const shade=ctx.createLinearGradient(0,-38,0,38);
    shade.addColorStop(0,'rgba(40,18,14,.86)');shade.addColorStop(.68,'rgba(40,18,14,.05)');
    shade.addColorStop(1,'rgba(72,32,28,.32)');ctx.fillStyle=shade;ctx.fillRect(-128,-64,256,128);
    ctx.fillStyle='#fff9eb';ctx.beginPath();ctx.arc(-17,-14,6,0,Math.PI*2);ctx.fill();
    return new T.MeshStandardMaterial({map:faceMap(canvas,true),roughness:.22,envMapIntensity:.55});
  }
  const faceSkin=complexion(),eyeGlass=cornea();
  function sculptFace(){
    const face=new T.Group();
    const skull=[[-.135,0,0,.047],[-.13,.034,.039,.045],[-.115,.054,.064,.029],
      [-.095,.071,.085,.014],[-.078,.081,.099,.003]];
    for(let y=-64;y<=56;y+=4)skull.push([y*.001,.095,.113,-.006]);
    skull.push([.085,.087,.104,-.011],[.112,.065,.082,-.015],[.132,.033,.048,-.015],[.139,0,0,-.015]);
    bodySurface(face,faceSkin,skull,96,(p,i,x,y,front,uv)=>{
      if(front>0)p.setZ(i,p.getZ(i)+faceRelief(x*1000,y*1000));
      uv.setXY(i,.5+x/.208,.5+y/.208);
    });
    for(const side of [-1,1]){
      // Convex, almond-shaped corneal patch. The upper and lower margins follow
      // the socket and taper to the same point at each corner.
      const eye=new T.PlaneGeometry(1,1,24,10),{position:p,uv}=eye.attributes;
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i)*2-1,v=uv.getY(i),span=1-u*u;
        const x=side*36+u*17,y=side*u*1.6+span*(v*13-5.8);
        const z=.113*Math.sqrt(1-(x/95)**2)-.006+faceRelief(x,y);
        p.setXYZ(i,x*.001,y*.001,z+.0013+.005*span*Math.sin(v*Math.PI));
        uv.setXY(i,.5+.49*u,.5+y/18);
      }
      eye.computeVertexNormals();face.add(new T.Mesh(eye,eyeGlass));
    }
    mergePart(face,true);return face;
  }
  const faceTemplate=sculptFace(),balaclava=fieldFabric(0x202634);
  const skinTones={VEIL:0xfff1e8,RUSH:0xc2a68e,ECHO:0xf7dfc3};
  const faces={};
  for(const [agent,tint] of Object.entries(skinTones)){
    const face=faceTemplate.clone(true),skin=faceSkin.clone();
    skin.color.setHex(tint);skin.onBeforeCompile=faceSkin.onBeforeCompile;
    for(const mesh of face.children)if(mesh.material===faceSkin)mesh.material=skin;
    faces[agent]=face;
  }
  function tacticalVisor(head,team,agent){
    const kit=kits[team],color=kit.lights[agent];
    const marker=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.42,roughness:.36});
    // A single curved lens keeps the iris visible under the tinted coating.
    // The gasket uses the same edge samples, including the bridge of the nose.
    const columns=40,rows=8,glass=new T.PlaneGeometry(1,1,columns,rows);
    const {position,uv}=glass.attributes;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i)*2-1,v=uv.getY(i),a=Math.abs(u),corner=T.MathUtils.smoothstep(a,.8,1);
      const top=.041-.011*corner+(agent==='RUSH'?.012*a-.008:0);
      const lower=-.029+.023*Math.exp(-32*u*u)+.014*corner+(agent==='ECHO'?.005*Math.cos(u*6.28):0);
      const z=.143-.082*u*u+.005*Math.sin(Math.PI*v)-.006*v;
      position.setXYZ(i,.106*u,lower+(top-lower)*v,z);
    }
    glass.computeVertexNormals();
    head.add(new T.Mesh(glass,kit.lens));
    function rim(row,radius){
      const path=[];
      for(let x=0;x<=columns;x++)path.push(new T.Vector3().fromBufferAttribute(position,row*(columns+1)+x));
      head.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),columns,radius,8),helmetTrim));
    }
    rim(0,.0055);rim(rows,.0034);
    for(const s of [-1,1]){
      muscle(head,helmetTrim,s*.106,.009,.06,.022,.059,.025);
      detailBox(head,helmetTrim,s*.117,.018,.012,.017,.041,.093).rotation.x=.12;
      detailBox(head,marker,s*.126,.019,.019,.004,.012,.058);
      // Short bright tabs retain a class signature at the temples.
      const tab=detailBox(head,marker,s*.079,.039,.091,.032,.006,.007);
      tab.rotation.y=s*.86;
      if(agent==='RUSH')tab.rotation.z=s*.21;
      if(agent==='ECHO'){
        tube(head,helmetTrim,s*.037,.075,.132,.022,.026).rotation.x=Math.PI/2;
        tube(head,kit.lens,s*.037,.075,.147,.016,.006).rotation.x=Math.PI/2;
        const ring=new T.TorusGeometry(.016,.0024,6,24);
        const trim=new T.Mesh(ring,marker);trim.position.set(s*.037,.075,.15);head.add(trim);
      }
    }
  }
  function operatorHead(team,agent){
    const {uniform,armor,accent}=kits[team],head=new T.Group();
    head.name='head';head.position.set(0,.625,.019);
    head.add(faces[agent].clone(true));
    // The mask follows the jaw, then rises over the temples but leaves the
    // bridge, nose, cheeks and eyes open. Fold the upper edge back inwards.
    const wrap=agent==='VEIL'?uniform:balaclava;
    bodySurface(head,balaclava,[[-.162,.069,.08,-.013],[-.14,.068,.096,.006],[-.122,.076,.109,.008],
      [-.097,.088,.12,.006],[-.088,.09,.116,.005],[-.08,.093,.122,.005],[-.063,.099,.125,.003],
      [-.056,.101,.127,.002],[-.052,.101,.126,.002],[-.051,.095,.113,0]],48,(p,i,x,y,front)=>{
      const rise=T.MathUtils.smoothstep(y,-.115,-.05);
      p.setY(i,y+rise*(.035*(1-Math.max(0,front)**5)+.011*Math.max(0,-front)));
      p.setZ(i,p.getZ(i)-.012*rise*Math.max(0,front));
    });
    const shroud=new T.LatheGeometry([[-.107,.071],[-.081,.089],[-.059,.098],[-.03,.105],
      [.02,.112],[.075,.111],[.105,.09]].map(([y,r])=>new T.Vector2(r,y)),40,.91,2*Math.PI-1.82);
    const edge=shroud.attributes.position;
    for(let i=0;i<edge.count;i++){
      const y=edge.getY(i),f=1-T.MathUtils.smoothstep(Math.abs(y-.004),.008,.06);
      edge.setX(i,edge.getX(i)*(1-.065*f));
    }
    shroud.computeVertexNormals();
    const hood=new T.Mesh(shroud,wrap);hood.scale.z=1.25;hood.position.z=-.01;head.add(hood);
    const shell=agent==='VEIL'?uniform:armor;
    bodySurface(head,shell,[[.04,.113,.139,-.009],[.044,.125,.15,-.009],[.06,.126,.151,-.009],
      [.092,.118,.139,-.009],[.124,.097,.117,-.011],[.145,.066,.081,-.011],
      [.154,.035,.043,-.011],[.157,0,0,-.011]],48,(p,i,x,y,front)=>{
      p.setY(i,y-.079*T.MathUtils.smoothstep(1-front,.16,1.35)*(1-T.MathUtils.smoothstep(y,.04,.113)));
    });
    tacticalVisor(head,team,agent);
    for(const s of [-1,1]){
      if(agent!=='VEIL')muscle(head,armor,s*.11,-.004,-.02,.043,.125,.097);
      if(agent==='RUSH'){
        detailBox(head,accent,s*.039,.143,.029,.021,.015,.1).rotation.x=.23;
      }else if(agent==='ECHO'){
        tube(head,webbing,s*.127,-.017,-.022,.052,.04).rotation.z=Math.PI/2;
        tube(head,accent,s*.149,-.017,-.022,.033,.009).rotation.z=Math.PI/2;
      }else{
        muscle(head,uniform,s*.099,-.059,-.015,.052,.206,.149).rotation.z=-s*.12;
      }
      // Helmet rails and recessed fasteners.
      detailBox(head,helmetTrim,s*.119,.047,-.021,.02,.025,.113).rotation.x=.14;
      for(const z of [-.055,.009])tube(head,armor,s*.13,.047,z,.007,.006).rotation.z=Math.PI/2;
    }
    if(agent==='ECHO')detailBox(head,webbing,.126,.06,-.061,.012,.18,.012).rotation.x=-.24;
    armorPlate(head,accent,0,.046,-.158,.103,.015,.012);
    mergePart(head,true);return head;
  }
  const thighLength=.447,shinLength=.438;
  function buildOperatorTemplate(team){
    const model=new T.Group(),{uniform,armor,accent}=kits[team];
    const torso=new T.Group();torso.name='torso';torso.position.y=1.12;model.add(torso);
    const pelvis=new T.Group();pelvis.name='pelvis';pelvis.position.y=.94;model.add(pelvis);
    // Pelvis, iliac crest and lumbar region overlap the mobile rib cage.
    bodySurface(model,uniform,[[.824,0,0],[.835,.102,.074],[.861,.157,.109,-.011],
      [.901,.193,.135,-.015],[.952,.208,.148,-.014],[1.003,.202,.143,-.007],
      [1.046,.191,.132],[1.114,.176,.121],[1.184,.175,.115],[1.21,0,0]]);
    bodySurface(model,webbing,[[.998,.202,.151],[1.006,.212,.158],[1.067,.203,.151],[1.076,.186,.141]]);
    armorPlate(model,armor,0,1.036,.163,.084,.046,.019);
    for(const s of [-1,1]){
      armorPlate(model,webbing,s*.197,1.003,-.012,.135,.117,.059).rotation.y=s*1.52;
      detailBox(model,armor,s*.11,1.035,.13,.031,.077,.022).rotation.y=s*.42;
    }
    for(let i=0;i<2;i++)armorPlate(model,armor,0,1.107+i*.056,.12+i*.01,.281+i*.024,.056,.053,.94);
    mergePart(model,true);
    // Rebase the belt and pelvis on the hip line without moving the hit volumes.
    for(const mesh of model.children.filter(m=>m.isMesh)){
      mesh.geometry.translate(0,-pelvis.position.y,0);
      pelvis.add(mesh);
    }

    // V-shaped rib cage, paired pectorals, sloping trapezius and collarbones.
    bodySurface(torso,uniform,[[-.072,.174,.119],[-.009,.181,.126],[.052,.186,.13],
      [.113,.198,.136],[.178,.212,.147],[.23,.237,.152],[.27,.249,.152],
      [.316,.251,.139],[.351,.24,.122],[.378,.214,.105],[.403,.159,.094],
      [.435,.103,.08],[.46,.081,.071],[.477,0,0]],40);
    for(const s of [-1,1]){
      muscle(torso,uniform,s*.101,.262,.111,.21,.177,.104).rotation.z=s*.12;
      muscle(torso,uniform,s*.114,.352,.091,.055,.216,.063).rotation.z=-s*1.39;
    }
    bodySurface(torso,balaclava,[[.372,.125,.11],[.414,.102,.092],[.453,.084,.083],
      [.495,.079,.084,.003],[.541,.083,.086,.009],[.574,.081,.082,.014],[.593,0,0]]);
    bodySurface(torso,webbing,[[.379,.134,.122],[.402,.128,.116],[.418,.113,.103],[.42,.09,.082]]);
    // Fitted carrier with separate webbing, ballistic insert and magazine flaps.
    bodySurface(torso,webbing,[[.021,.18,.129],[.045,.201,.152],[.112,.215,.163],
      [.179,.229,.173],[.251,.225,.178],[.296,.205,.168],[.336,.168,.143],[.348,.141,.113]]);
    armorPlate(torso,armor,0,.237,.17,.312,.194,.044,.91).rotation.x=.095;
    armorPlate(torso,accent,0,.283,.198,.194,.026,.009);
    for(const s of [-1,1]){
      // A curved webbing loop connects the front plate to the top of the pack.
      const strap=bodySurface(torso,webbing,[[-.162,.029,.016,-.299],[-.143,.031,.018,-.368],
        [-.084,.032,.018,-.398],[.004,.032,.018,-.412],[.088,.032,.018,-.397],
        [.123,.032,.018,-.366],[.154,.032,.018,-.293],[.157,.032,.018,-.258]],20);
      strap.position.x=s*.147;strap.rotation.x=Math.PI/2;
      armorPlate(torso,accent,s*.147,.334,.159,.05,.034,.014).rotation.x=-.44;
      for(let j=0;j<2;j++){
        const x=s*(.041+j*.083),z=.167-j*.022;
        armorPlate(torso,webbing,x,.1,z,.071,.128,.064,.99).rotation.y=s*j*.28;
        armorPlate(torso,armor,x,.133,z+.034,.064,.046,.013).rotation.y=s*j*.28;
      }
    }
    armorPlate(torso,webbing,0,.184,-.183,.319,.401,.143);
    armorPlate(torso,armor,0,.19,-.25,.27,.325,.064);
    for(const s of [-1,1])detailBox(torso,webbing,s*.104,.187,-.278,.028,.34,.032);
    armorPlate(torso,accent,0,.268,-.288,.156,.054,.018);
    for(let i=0;i<3;i++)detailBox(torso,webbing,0,.102+i*.036,-.289,.142,.014,.018);
    mergePart(torso,true);

    for(const s of [-1,1]){
      const prefix=s<0?'right':'left',hip=new T.Group(),knee=new T.Group(),foot=new T.Group();
      hip.name=prefix+'Hip';knee.name=prefix+'Knee';foot.name=prefix+'Foot';
      hip.position.set(s*.101,.94,0);knee.position.y=-thighLength;foot.position.y=-shinLength;
      model.add(hip);hip.add(knee);knee.add(foot);
      jointFabric(hip,uniform,[[-.507,0,0],[-.488,.053,.059],[-.455,.073,.074],
        [-.413,.077,.081],[-.374,.079,.084],[-.317,.086,.098,.004],
        [-.239,.098,.115,.005],[-.173,.105,.124],[-.106,.108,.13,-.007],
        [-.046,.111,.131,-.011],[.015,.104,.123,-.008],[.057,.083,.094],[.09,0,0]],-thighLength,-1);
      armorPlate(hip,webbing,s*.101,-.203,.004,.137,.147,.05).rotation.y=s*1.48;
      armorPlate(hip,armor,s*.127,-.17,.007,.123,.052,.016).rotation.y=s*1.48;
      bodySurface(hip,webbing,[[-.377,.08,.087],[-.369,.084,.093],[-.342,.089,.098],[-.337,.084,.094]]);
      mergePart(hip,true);
      // Rounded patella and calf with its maximum girth behind the tibia.
      jointFabric(knee,uniform,[[-.428,.052,.054],[-.355,.053,.061],[-.288,.058,.068,-.006],
        [-.232,.069,.081,-.012],[-.175,.079,.092,-.018],[-.136,.081,.093,-.018],
        [-.092,.075,.086,-.009],[-.055,.072,.077],[-.012,.076,.08],
        [.018,.072,.075],[.052,.049,.055],[.073,0,0]],0,-1);
      muscle(knee,webbing,0,-.012,.043,.158,.183,.124);
      armorPlate(knee,armor,0,-.015,.097,.128,.138,.047,.73).rotation.x=-.14;
      armorPlate(knee,accent,0,.016,.123,.085,.015,.008);
      bodySurface(knee,bootMat,[[-.476,.052,.061],[-.422,.063,.071],[-.362,.067,.074],
        [-.324,.071,.081],[-.301,.075,.084],[-.292,.056,.066]]);
      mergePart(knee,true);
      muscle(foot,bootMat,0,-.007,.001,.137,.156,.155);
      muscle(foot,bootMat,0,-.036,.066,.148,.253,.099).rotation.x=Math.PI/2;
      detailBox(foot,bootMat,0,-.077,.059,.144,.036,.256);
      muscle(foot,bootMat,0,-.041,.149,.137,.084,.093);
      mergePart(foot,true);
      operatorArm(model,s,kits[team]);
    }
    return model;
  }
  const agentIds=Object.keys(agentDB),shadowMaterials=new Map();
  const operatorTemplates={BLUE:buildOperatorTemplate('BLUE'),RED:buildOperatorTemplate('RED')};
  const headTemplates=new Map();
  function makeOperator(team,agent,shadowOnly=false){
    const model=operatorTemplates[team].clone(true),torso=model.getObjectByName('torso');
    const key=team+agent;
    if(!headTemplates.has(key))headTemplates.set(key,operatorHead(team,agent));
    const head=headTemplates.get(key).clone(true);torso.add(head);
    const arms=['right','left'].map((prefix,i)=>({upper:model.getObjectByName(prefix+'Upper'),lower:model.getObjectByName(prefix+'Lower'),hand:model.getObjectByName(prefix+'Hand'),upperLength:.39,lowerLength:.38,side:i?1:-1}));
    const legs=['right','left'].map(prefix=>({hip:model.getObjectByName(prefix+'Hip'),knee:model.getObjectByName(prefix+'Knee'),foot:model.getObjectByName(prefix+'Foot')}));
    model.traverse(mesh=>{
      if(!mesh.isMesh)return;
      mesh.castShadow=!mesh.material.transparent;mesh.receiveShadow=true;
      // Preserve the silhouette without outlining each strap, lens and marking.
      mesh.userData.operatorSurface=mesh.material===kits[team].uniform||mesh.material===kits[team].armor||mesh.material===bootMat||mesh.material===webbing;
      if(shadowOnly){
        if(!shadowMaterials.has(mesh.material)){
          const mat=mesh.material.clone();mat.colorWrite=false;mat.depthWrite=false;shadowMaterials.set(mesh.material,mat);
        }
        mesh.material=shadowMaterials.get(mesh.material);
      }
    });
    const mount=new T.Group();model.add(mount);
    return {model,torso,pelvis:model.getObjectByName('pelvis'),head,arms,legs,mount,agent,pose:{phase:Math.random()*Math.PI*2}};
  }
  const enemyOutlineMaterial=new T.ShaderMaterial({
  side:T.BackSide,depthTest:true,depthWrite:false,
  uniforms:{outlineColor:{value:new T.Color(0xFF4655)},thickness:{value:.02}},
  vertexShader:`
    uniform float thickness;
    void main(){
      vec4 p=vec4(position,1.0);vec3 n=normal;
      #ifdef USE_INSTANCING
        mat3 basis=mat3(instanceMatrix);
        vec3 lengths=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
        if(max(max(lengths.x,lengths.y),lengths.z)<.000001){gl_Position=vec4(2.,2.,2.,1.);return;}
        p=instanceMatrix*p;n=basis*(n/max(lengths,vec3(.000001)));
      #endif
      // Taper the outline at close range so it stays clear of the visor.
      float depth=-(modelViewMatrix*p).z;
      n/=max(length(n),.000001);p.xyz+=n*min(thickness,max(.004,depth*.0028));
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
  fragmentShader:`
    uniform vec3 outlineColor;
    void main(){
      gl_FragColor=vec4(outlineColor,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
function instanceOperatorObject(object,actor){
  object.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const key=mesh.geometry.uuid+':'+mesh.material.uuid;
    let entry=operatorBatches.get(key);
    if(!entry){
      const instanced=new T.InstancedMesh(mesh.geometry,mesh.material,16);
      instanced.instanceMatrix.setUsage(T.DynamicDrawUsage);instanced.castShadow=!mesh.material.transparent;instanced.receiveShadow=true;
      instanced.frustumCulled=false;instanced.count=0;scene.add(instanced);
      entry={mesh:instanced,refs:[],outline:null};operatorBatches.set(key,entry);
      if(mesh.userData.operatorSurface&&actor.team!==player.team){
        const outline=new T.InstancedMesh(mesh.geometry,enemyOutlineMaterial,16);
        outline.instanceMatrix=instanced.instanceMatrix;outline.frustumCulled=false;
        outline.castShadow=outline.receiveShadow=false;outline.renderOrder=1;outline.count=0;
        outline.raycast=()=>{};outline.visible=false;instanced.add(outline);entry.outline=outline;
      }
    }
    entry.refs.push({node:mesh,actor});entry.mesh.count=entry.refs.length;mesh.visible=false;
  });
}
  // Bots previously had one universal rifle and no weapon inventory. The visual
  // slot is deliberately independent of AI ammo, damage, shot timing and aim.
  function syncBotWeapon(bot){
    const index=carriedModels[bot.equipped]?bot.equipped:0;
    if(bot.rifle?.userData.weaponIndex===index)return;
    if(bot.rifle){
      bot.rifle.remove(bot.flash);
      bot.rifle.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const batch=operatorBatches.get(mesh.geometry.uuid+':'+mesh.material.uuid);
        batch.refs=batch.refs.filter(ref=>ref.node!==mesh);
        batch.mesh.count=batch.refs.length;
      });
      bot.mount.remove(bot.rifle);
    }
    const rifle=carriedModels[index].clone(true),profile=muzzleProfiles[index];
    rifle.userData.weaponIndex=index;rifle.name=weapons[index].id;
    rifle.scale.setScalar([.78,.74,.72,.81,.94][index]);
    rifle.position.z=[.32,.34,.344,.33,.298][index];
    rifle.rotation.y=Math.PI;bot.mount.add(rifle);bot.rifle=rifle;
    instanceOperatorObject(rifle,bot);
    // Attach transient objects only after collecting the solid meshes.
    bot.flash.position.set(0,profile.height,weapons[index].muzzle);
    fitFlash(bot.flash,index);rifle.add(bot.flash);
  }
  function createBot(index,team,teamIndex){
    const group=new T.Group(),mat=new T.MeshStandardMaterial({color:teams[team].color,emissive:teams[team].color,emissiveIntensity:.04});
    const angle=index*2.399963,bot={index,team,group,mat,x:0,z:0,y:0,hp:100,shield:100,invulnerable:0,kills:0,deaths:0,state:'CAPTURE',target:null,sense:index*.035,path:[],repath:0,fire:0,stuck:0,hitFlash:0,respawnAt:0,flashTime:0,walkSpeed:0,captureGoal:{x:Math.cos(angle)*2.7,z:Math.sin(angle)*2.7}};
    // Cosmetic rotation within each squad, independent of AI state and loadout.
    const agent=agentIds[teamIndex%agentIds.length];
    Object.assign(bot,makeOperator(team,agent));group.add(bot.model);
    const body=new T.Mesh(bodyGeo,darkMat);body.position.y=.78;body.visible=false;body.userData.bot=bot;group.add(body);const head=new T.Mesh(headGeo,darkMat);head.position.y=1.77;head.visible=false;head.userData.bot=bot;head.userData.headshot=true;group.add(head);bot.targets=[body,head];
    instanceOperatorObject(bot.model,bot);
    bot.equipped=index%muzzleProfiles.length;
    bot.flash=makeMuzzleFlash();
    syncBotWeapon(bot);
    const health=new T.Group(),back=new T.Mesh(healthGeo,new T.MeshBasicMaterial({color:0x242721})),fill=new T.Mesh(healthGeo,new T.MeshBasicMaterial({color:teams[team].color}));fill.position.z=.004;health.add(back,fill);health.position.y=2.12;group.add(health);bot.health=health;bot.fill=fill;
    const label=document.createElement('canvas');label.width=256;label.height=48;const ctx=label.getContext('2d');ctx.font='bold 23px monospace';ctx.fillStyle=teams[team].css;ctx.textAlign='center';ctx.fillText(teams[team].name+' / '+String(index+1).padStart(2,'0'),128,31);const tex=new T.CanvasTexture(label);tex.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}));sprite.position.y=2.32;sprite.scale.set(1.4,.263,1);group.add(sprite);bot.label=sprite;
    scene.add(group);bots.push(bot);attachReveal(bot);resetOperatorPose(bot);return bot;
  }
  function disposeBot(bot){scene.remove(bot.group);if(bot.reveal)scene.remove(bot.reveal);bot.label.material.map.dispose();bot.label.material.dispose();for(const mesh of bot.health.children)mesh.material.dispose();bot.mat.dispose();}
  function rebuildBots(count){
    for(const entry of operatorBatches.values()){scene.remove(entry.mesh);entry.outline?.dispose();entry.mesh.dispose();}operatorBatches.clear();
    for(const bot of bots)disposeBot(bot);
    bots.length=0;
    const blueBots=Math.floor(count/2);
    for(let i=0;i<count;i++)createBot(i,i<blueBots?'BLUE':'RED',i<blueBots?i:i-blueBots);
    syncBotVisuals();
  }
  const playerShadow=new T.Group();
  let playerOperator=makeOperator('BLUE',selectedAgent,true);
  playerShadow.add(playerOperator.model);scene.add(playerShadow);
  const hiddenMatrix=new T.Matrix4().makeScale(0,0,0),instanceTint=new T.Color();
  function syncBotVisuals(){
  playerShadow.visible=!player.dead;playerShadow.position.set(player.x,player.y,player.z);
  playerShadow.rotation.y=player.yaw+Math.PI;playerShadow.scale.y=1-player.crouch*.28;
  for(const bot of bots){
    syncBotWeapon(bot);
    bot.group.updateMatrixWorld(true);
  }
  const outlineEnabled=qualityMode!=='LÉGER'&&useAO&&pixelBudget>=600000;
  for(const entry of operatorBatches.values()){
    for(let i=0;i<entry.refs.length;i++){
      const ref=entry.refs[i];entry.mesh.setMatrixAt(i,ref.actor.state==='DEAD'?hiddenMatrix:ref.node.matrixWorld);
      entry.mesh.setColorAt(i,ref.actor.hitFlash>0?instanceTint.setRGB(1.7,1.25,1.05):instanceTint.setRGB(1,1,1));
    }
    entry.mesh.instanceMatrix.needsUpdate=true;
    if(entry.mesh.instanceColor)entry.mesh.instanceColor.needsUpdate=true;
    if(entry.outline){entry.outline.count=entry.mesh.count;entry.outline.visible=outlineEnabled;}
  }
}
  const armDirection=new T.Vector3(),armBend=new T.Vector3(),armElbow=new T.Vector3(),armEnd=new T.Vector3(),downAxis=new T.Vector3(0,-1,0),armTemp=new T.Vector3();
  function solveRigidArm(arm,shoulder,target,pole){
    const a=arm.upperLength,b=arm.lowerLength;armDirection.subVectors(target,shoulder);const distance=clamp(armDirection.length(),Math.abs(a-b)+.001,a+b-.001);armDirection.normalize();armEnd.copy(shoulder).addScaledVector(armDirection,distance);
    armBend.subVectors(pole,shoulder);armBend.addScaledVector(armDirection,-armBend.dot(armDirection));if(armBend.lengthSq()<1e-8)armBend.set(0,-1,0);armBend.normalize();const along=(a*a-b*b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,a*a-along*along));
    armElbow.copy(shoulder).addScaledVector(armDirection,along).addScaledVector(armBend,height);
    arm.upper.position.copy(shoulder);arm.upper.quaternion.setFromUnitVectors(downAxis,armTemp.subVectors(armElbow,shoulder).normalize());
    arm.lower.position.copy(armElbow);arm.lower.quaternion.setFromUnitVectors(downAxis,armTemp.subVectors(armEnd,armElbow).normalize());arm.hand.position.copy(armEnd);
  }
  const shoulderVec=new T.Vector3(),wristVec=new T.Vector3(),poleVec=new T.Vector3();
  // Visual coordinates only. Nothing below moves the parent carrying the hit volumes.
  function poseArms(operator){
    const {torso,mount}=operator;
    torso.updateMatrix();mount.updateMatrix();
    for(const arm of operator.arms){
      const right=arm.side<0;
      shoulderVec.set(arm.side*.231,.343,0).applyMatrix4(torso.matrix);
      wristVec.set(right?-.009:.018,right?-.109:-.057,right?.271:.579).applyMatrix4(mount.matrix);
      poleVec.set(arm.side*(right?.49:.31),1.045,right?-.085:.26);
      solveRigidArm(arm,shoulderVec,wristVec,poleVec);
      arm.hand.quaternion.copy(mount.quaternion);arm.hand.rotateY(Math.PI);arm.hand.rotateZ(right?.12:-.45);
    }
  }
  function plantFoot(leg,x,y,z,toe){
    // Solve the thigh/shin triangle in the plane through the hip and ankle.
    const {hip,knee,foot}=leg,drop=hip.position.y-y,vertical=Math.hypot(x,drop);
    const reach=Math.min(thighLength+shinLength-.0001,Math.hypot(vertical,z));
    const bend=Math.acos(clamp((reach*reach-thighLength**2-shinLength**2)/(2*thighLength*shinLength),-1,1));
    const swing=Math.atan2(shinLength*Math.sin(bend),thighLength+shinLength*Math.cos(bend));
    hip.rotation.set(-Math.atan2(z,vertical)-swing,0,Math.atan2(x,drop),'ZXY');
    knee.rotation.x=bend;
    foot.quaternion.multiplyQuaternions(hip.quaternion,knee.quaternion).invert();
    foot.rotateX(toe);
  }
  function resetOperatorPose(operator){
    Object.assign(operator.pose,{run:0,forward:0,lateral:0,air:0,tuck:0,landing:0,aim:0,pitch:0,kick:0,
      breath:operator.pose.phase,turn:0,lastYaw:null,impactAge:1,impactSide:0,impactForward:0});
    animateOperator(operator,0,0);
  }
  function flinch(bot,attacker,damage,headshot){
    const p=bot.pose,yaw=bot.group.rotation.y;
    const dx=bot.x-(attacker?.x??bot.x),dz=bot.z-(attacker?.z??bot.z);
    const length=Math.hypot(dx,dz),strength=clamp(damage/36,.48,1)*(headshot?1.18:1);
    p.impactSide=length?strength*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/length:0;
    p.impactForward=length?strength*(dx*Math.sin(yaw)+dz*Math.cos(yaw))/length:-strength;
    p.impactAge=0;
  }
  function animateOperator(operator,speed,dt){
    const {model,pelvis,torso,head,mount,pose:p}=operator,local=operator===playerOperator;
    const actor=local?player:operator,yaw=local?player.yaw+Math.PI:actor.group.rotation.y;
    const blend=1-Math.exp(-14*dt),sin=Math.sin(yaw),cos=Math.cos(yaw);
    const moving=clamp(speed/4.5,0,1),inv=speed>.01?1/speed:0;
    p.run+=(moving-p.run)*blend;
    const delta=yaw-(p.lastYaw??yaw);
    const turnRate=dt>0?Math.atan2(Math.sin(delta),Math.cos(delta))/dt:0;
    p.lastYaw=yaw;
    p.turn+=(clamp(turnRate/5,-1,1)-p.turn)*(1-Math.exp(-9*dt));
    // Short damped response: peak near 50 ms, then settle with a small rebound.
    p.impactAge=Math.min(1,p.impactAge+dt);
    const pulse=1.94*Math.exp(-10*p.impactAge)*Math.sin(22*p.impactAge);
    const sideHit=pulse*p.impactSide,backHit=pulse*p.impactForward;
    p.forward+=(((actor.vx||0)*sin+(actor.vz||0)*cos)*inv-p.forward)*blend;
    p.lateral+=(((actor.vx||0)*cos-(actor.vz||0)*sin)*inv-p.lateral)*blend;
    const airborne=actor.grounded===false,vy=actor.vy||0;
    if(!airborne&&p.air>.5)p.landing=Math.max(p.landing,p.air);
    // Draw the knees up on ascent, then extend the legs before contact.
    p.tuck+=((airborne?T.MathUtils.smoothstep(vy,-7,2):0)-p.tuck)*blend;
    p.air+=(Number(airborne)-p.air)*(1-Math.exp(-16*dt));
    p.landing*=Math.exp(-12*dt);
    const aiming=local?scoped:!!(actor.targetVisible&&actor.hasAim&&!actor.reloadUntil);
    p.aim+=(Number(aiming)-p.aim)*(1-Math.exp(-12*dt));
    const point=actor.aimPoint;
    const pitch=local?-player.pitch:aiming?Math.atan2(actor.y+1.53-point.y,Math.hypot(point.x-actor.x,point.z-actor.z)):0;
    p.pitch+=(clamp(pitch,-.62,.55)-p.pitch)*blend;
    p.kick=Math.max(p.kick*Math.exp(-19*dt),local?clamp(recoil*16,0,1):actor.flashTime/.06);
    p.breath=(p.breath+dt*(1.59+.96*p.run))%(Math.PI*2);
    const cycleLength=1.36+1.23*p.run;
    p.phase=(p.phase+dt*Math.min(2.35,speed/cycleLength)*Math.PI*2*(1-p.air))%(Math.PI*2);
    const stride=p.run*(1-p.air),step=Math.sin(p.phase),weight=Math.cos(p.phase);
    const sway=.03*weight*stride,bob=(.044*step*step-.04)*stride;
    const bank=-.13*p.turn*stride;
    const hipTwist=-.11*step*stride*p.forward;
    pelvis.rotation.set(.025*stride,hipTwist,.048*stride*weight,'YXZ');
    // Cancel the legacy group bob on the skin only, keeping the planted sole level.
    const pelvisY=bob-.061*p.landing;
    model.position.set(sway,pelvisY-(local?0:actor.group.position.y-actor.y),0);
    for(let i=0;i<2;i++){
      const side=i?1:-1,travel=side*step*stride,lift=Math.max(0,.25+side*weight)/1.25;
      const recovery=lift*lift*stride,leading=side<0;
      // Keep a minimum stance width when strafing or changing direction.
      const x=side*Math.max(-.008,.049+side*p.lateral*travel*.16)-sway;
      const z=side*.077*(1-stride)+p.forward*travel*.329+p.tuck*(leading?.19:-.25);
      const toe=recovery*(.55-.38*travel)+p.tuck*(leading?.12:.73);
      const height=.095-pelvisY
        +recovery*(.216-.089*travel)+p.tuck*(leading?.265:.153)+.15*Math.sin(toe);
      const leg=operator.legs[i];
      // Counter the pelvis rotation in the ankle target to keep the stance foot planted.
      const hip=leg.hip.position.set(side*.101,0,0).applyQuaternion(pelvis.quaternion);
      hip.y+=pelvis.position.y;
      plantFoot(leg,x+side*.101-hip.x,height,z-hip.z,toe);
    }
    const inhale=(Math.sin(p.breath)+.14*Math.sin(2*p.breath))*(1-.66*stride)*(1-.45*p.aim);
    const breath=.005*inhale,twist=.117*step*stride*(1-.65*p.aim);
    torso.scale.set(1+.004*inhale,1,1+.012*inhale);
    torso.position.set(-.008*weight*stride,1.12+breath,.002*inhale);
    torso.rotation.set(.052+.108*stride*p.forward+.046*p.aim+.12*p.landing-.043*p.kick-.008*inhale+.12*backHit,
      -.13-.072*p.aim+twist-.063*sideHit,-.084*stride*p.lateral-.048*weight*stride+bank-.132*sideHit,'YXZ');
    head.position.x=-.048*p.aim;
    head.position.y=.63-.026*p.aim;
    head.rotation.set(p.pitch*.74-torso.rotation.x+.041*p.aim+.156*backHit,-torso.rotation.y*.87-.07*sideHit,
      .101*p.aim-torso.rotation.z*.67-.095*sideHit);
    const carry=1-p.aim;
    mount.position.set(-.138+.037*p.aim+.026*step*stride*carry-.24*bank+.035*sideHit,
      1.554-.181*carry+breath+.021*weight*stride*carry,.098+.028*stride-.039*p.kick+.03*backHit);
    mount.rotation.set(p.pitch+carry*(.225+.133*stride+.047*step*stride)+.12*p.air-.078*p.kick,
      carry*(.166-.081*weight*stride),-.153*carry+.041*step*stride+.4*bank-.087*sideHit,'YXZ');
    poseArms(operator);
  }
  function wovenSleeve(){
    // Periodic warp and weft, sampled once in tangent space. Keep the rifle stock separate.
    const size=256,canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size);
    const heights=new Float32Array(size*size),rng=seeded(6109);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x*Math.PI/4,v=y*Math.PI/4;
      const over=.5+.5*Math.cos(u*.5)*Math.cos(v*.5);
      heights[y*size+x]=.28*(over*Math.cos(u)+(1-over)*Math.cos(v))
        +.055*Math.cos((u-v)*.25)+.035*(rng()-.5);
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const k=(y*size+x)*4;
      const nx=heights[y*size+((x+255)&255)]-heights[y*size+((x+1)&255)];
      const ny=heights[((y+1)&255)*size+x]-heights[((y+255)&255)*size+x];
      const norm=127.5/Math.hypot(nx,ny,1);
      image.data[k]=127.5+nx*norm;image.data[k+1]=127.5+ny*norm;
      image.data[k+2]=127.5+norm;image.data[k+3]=255;
    }
    ctx.putImageData(image,0,0);
    const map=new T.CanvasTexture(canvas);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,2);
    map.colorSpace=T.NoColorSpace;pbrTextures.push(map);
    return new T.MeshStandardMaterial({color:0x2f3b36,roughness:.92,metalness:0,
      normalMap:map,normalScale:new T.Vector2(.44,.44)});
  }
  const viewArmsRoot=new T.Group();viewScene.add(viewArmsRoot);
  const viewArms={arms:[viewArm(-1),viewArm(1)],targets:[new T.Vector3(),new T.Vector3()]};
  function updateViewArms(){
    viewArmsRoot.visible=!scoped&&!player.dead;if(!viewArmsRoot.visible)return;gun.updateMatrixWorld(true);bottle.updateMatrixWorld(true);
    if(drinkTime>0){viewArms.targets[0].set(.036,-.04,.012).applyMatrix4(bottle.matrixWorld);viewArms.targets[1].set(-.30,-.60,-.32);}
    else{
      const gripTarget=viewArms.targets[0];
      if(currentWeapon().melee){
        // Slide the hand down to the ring during the inspection spin.
        const spin=T.MathUtils.smoothstep(Math.min(inspectionTime,INSPECT_DURATION-inspectionTime),0,.22);
        gripTarget.set(.012,.036-.093*spin,-.152+.036*spin);
      }else if(equipped===4)gripTarget.set(.016,-.112,.014);
      else gripTarget.set(.012,-.145,.082);
      gripTarget.applyMatrix4(gun.matrixWorld);
      if(currentWeapon().melee||equipped===4)viewArms.targets[1].set(-.30,-.63,-.32);else viewArms.targets[1].set(-.022,-.082,equipped===2?-.36:equipped===1?-.42:-.325).applyMatrix4(gun.matrixWorld);
    }
    for(let i=0;i<2;i++){
      const arm=viewArms.arms[i];shoulderVec.set(i===0?.55:-.31,-.59,i===0?-.035:-.23);poleVec.set(i===0?.60:-.43,-.72,-.24);
      // Pull the offscreen shoulder toward the grip only when reloading at an extreme angle.
      const reach=shoulderVec.distanceTo(viewArms.targets[i]),maxReach=arm.upperLength+arm.lowerLength-.015;if(reach>maxReach)shoulderVec.lerp(viewArms.targets[i],1-maxReach/reach);
      solveRigidArm(arm,shoulderVec,viewArms.targets[i],poleVec);arm.hand.quaternion.copy(drinkTime>0&&i===0?bottle.quaternion:gun.quaternion);arm.hand.rotateZ(i===0?-.14:.32);
      arm.fitSleeve();
    }
  }
  resetOperatorPose(playerOperator);
  function teamSpawn(team,actor){
    if(isSpike())return tacticalSpawn(team,actor);
    const options=teamSpawns[team];let point=nodePoint(options[0]);for(let i=0;i<60;i++){point=nodePoint(options[Math.floor(Math.random()*options.length)]);if(!player.dead&&actor!==player&&Math.hypot(point.x-player.x,point.z-player.z)<2)continue;if(bots.some(bot=>bot!==actor&&bot.state!=='DEAD'&&Math.hypot(point.x-bot.x,point.z-bot.z)<1.8))continue;break;}return point;
  }
  function spawnBot(bot){
    const point=teamSpawn(bot.team,bot);Object.assign(bot,{x:point.x,z:point.z,y:0,hp:100,shield:100,invulnerable:1.2,state:'CAPTURE',target:null,sense:.08+bot.index*.017,repath:0,stuck:0,hitFlash:0,flashTime:0});bot.path=[];resetBotBrain(bot);bot.fill.scale.x=1;bot.fill.position.x=0;bot.group.position.set(bot.x,0,bot.z);bot.walkSpeed=0;bot.group.rotation.y=bot.team==='BLUE'?Math.PI:0;bot.group.visible=true;bot.flash.visible=false;resetOperatorPose(bot);
  }
  function setBotCount(value){
    if(isSpike())return false;
    if(matchActive()||gameState==='SHOP')return false;const count=clamp(Math.round(Number(value)||7),2,16);botCount=count;$('botCount').value=count;try{localStorage.setItem('meliodas-bots',String(count));}catch(error){}rebuildBots(count);buildScoreboard();resetMatch();gameState='MENU';showMenu('MENU');updateBotSettings();return true;
  }
  function updateBotSettings(){const count=clamp(Math.round(Number($('botCount').value)||botCount),2,16);$('botCount').value=count;$('teamCounts').textContent=(Math.floor(count/2)+1)+' BLEUS (TOI INCLUS) · '+Math.ceil(count/2)+' ROUGES';}

  function updateCamera(){camera.position.set(player.x,player.y+EYE-player.crouch*.57,player.z);camera.rotation.set(clamp(player.pitch+viewPunchY+recoil,-1.52,1.52),player.yaw+viewPunchX,Math.sin(elapsed*52)*shotShake*.018,'YXZ');camera.updateMatrixWorld();}
  function updatePlayer(dt){
    if(isSpike()&&sd.phase==='ROUND_END'){player.vx=player.vz=0;return;}

    player.invulnerable=Math.max(0,player.invulnerable-dt);player.jumpBuffer=Math.max(0,player.jumpBuffer-dt);player.coyote=player.grounded?.08:Math.max(0,player.coyote-dt);knifeTime=Math.max(0,knifeTime-dt);inspectionTime=Math.max(0,inspectionTime-dt);if(inspectionTime<1e-7)inspectionTime=0;
    const crouching=keys.has('ControlLeft')||keys.has('ControlRight')||keys.has('KeyC');player.crouch+=(Number(crouching)-player.crouch)*(1-Math.exp(-14*dt));if(elapsed-lastShotAt>.22){aimPunchX*=Math.exp(-10*dt);aimPunchY*=Math.exp(-10*dt);}if(elapsed-lastShotAt>.45)sprayIndex=0;viewPunchX+=(aimPunchX-viewPunchX)*(1-Math.exp(-23*dt));viewPunchY+=(aimPunchY-viewPunchY)*(1-Math.exp(-23*dt));shotShake*=Math.exp(-20*dt);
    let forward=Number(keys.has('KeyW')||keys.has('KeyZ'))-Number(keys.has('KeyS')),right=Number(keys.has('KeyD'))-Number(keys.has('KeyA')||keys.has('KeyQ'));
    const interacting=isSpike()&&keys.has('KeyE')&&((spike.carrier===player&&siteAt(player))||(spike.state==='PLANTED'&&player.team!==sd.attackTeam&&Math.hypot(player.x-spike.x,player.z-spike.z)<1.6));
    if(interacting||sd.healLeft>0)forward=right=0;
    const length=Math.hypot(forward,right);if(length){forward/=length;right/=length;}
    const speed=player.crouch>.4?2.4:drinkTime>0?3.4:scoped?4.5:keys.has('ShiftLeft')||keys.has('ShiftRight')?9.2:7,sy=Math.sin(player.yaw),cy=Math.cos(player.yaw);
    const targetX=(-sy*forward+cy*right)*speed,targetZ=(-cy*forward-sy*right)*speed,rate=player.grounded?(length?(player.vx*targetX+player.vz*targetZ<0?42:23):14):(length?5:1.1),blend=1-Math.exp(-rate*dt);
    player.vx+=(targetX-player.vx)*blend;player.vz+=(targetZ-player.vz)*blend;
    if(!interacting&&sd.healLeft<=0&&player.jumpBuffer>0&&player.coyote>0){player.vy=8.6;player.grounded=false;player.coyote=0;player.jumpBuffer=0;tone(110,.08,.025,'triangle',60);}
    if(isSpike()&&sd.dashLeft>0){player.vx=sd.dashX;player.vz=sd.dashZ;sd.dashLeft=Math.max(0,sd.dashLeft-dt);}
    moveCircle(player,player.vx*dt,player.vz*dt,RADIUS,HEIGHT-player.crouch*.55);
    if(isSpike()&&sd.phase==='BUY'){if(player.team===sd.attackTeam)player.z=Math.max(21.2,player.z);else player.z=Math.min(-21.2,player.z);}
    const previousY=player.y;player.vy-=25*dt;let nextY=player.y+player.vy*dt;player.grounded=false;
    if(player.vy<=0){let surface=0;for(const c of colliders)if(previousY>=c.maxY-.005&&nextY<=c.maxY&&circleOverlap(player.x,player.z,RADIUS*.96,c))surface=Math.max(surface,c.maxY);if(nextY<=surface){nextY=surface;player.vy=0;player.grounded=true;}}
    else{for(const c of colliders)if(previousY+HEIGHT<=c.minY&&nextY+HEIGHT>=c.minY&&circleOverlap(player.x,player.z,RADIUS,c)){nextY=c.minY-HEIGHT;player.vy=0;}}
    player.y=nextY;recoil*=Math.exp(-9*dt);gunKick*=Math.exp(-17*dt);bloom*=Math.exp(-8*dt);shootCooldown=firing?shootCooldown-dt:Math.max(0,shootCooldown-dt);
    if(reloadTime>0){reloadTime=Math.max(0,reloadTime-dt);if(reloadTime===0){ammo=currentWeapon().magazine;inventory.get(currentWeapon().id).ammo=ammo;tone(450,.06,.035,'triangle',650);}}
    if(drinkTime>0){drinkTime=Math.max(0,drinkTime-dt);if(drinkTime<1e-7){drinkTime=0;potionCount--;player.shield=Math.min(100,player.shield+25);bottle.visible=false;gun.visible=true;ui.drink.hidden=true;toast('Bouclier +25',1.6);tone(620,.14,.045,'sine',1000);}}
    updateCamera();if(firing)shoot();
  }
  function beginReload(){if(gameState!=='PLAYING'||drinkTime>0||currentWeapon().melee||reloadTime>0||ammo===currentWeapon().magazine)return;setScoped(false);reloadTime=currentWeapon().reload;tone(300,.09,.035,'square',170);}
  // A repeatable AK-style rise and lateral sweep, expressed in degrees.
  const AK_SPRAY=[[0,0],[.08,.45],[-.12,1.1],[-.24,1.85],[.08,2.75],[.4,3.7],[.78,4.55],[.55,5.45],[.04,6.2],[-.64,6.7],[-1.44,7],[-2.3,7.2],[-3.1,7.4],[-3.55,7.65],[-3.1,7.85],[-2.3,8],[-1.35,8.1],[-.3,8.2],[.8,8.25],[1.8,8.4],[2.75,8.5],[3.3,8.65],[3.65,8.8],[3.2,8.95],[2.4,9],[1.45,9.2],[.4,9.25],[-.65,9.4],[-1.6,9.5],[-2.4,9.65]];
  let sprayIndex=0,lastShotAt=-100,aimPunchX=0,aimPunchY=0,viewPunchX=0,viewPunchY=0,viewSwayX=0,viewSwayY=0,shotShake=0;
  const bulletRotation=new T.Euler(0,0,0,'YXZ'),bulletQuaternion=new T.Quaternion();
  function resetSpray(){sprayIndex=0;lastShotAt=-100;aimPunchX=aimPunchY=viewPunchX=viewPunchY=shotShake=0;}
  function inaccuracy(weapon=currentWeapon()){
    if(weapon.melee)return 0;const speed=Math.hypot(player.vx,player.vz),moving=clamp((speed-.12)/6.88,0,1);
    const base=weapon.scope?(scoped?.0004:.012):weapon.id==='assault'?.0018:weapon.id==='pistol'?.0026:.0038;
    return base*(1-player.crouch*.48)+moving*moving*(weapon.scope?.07:.046)+(!player.grounded?.085:0)+Math.min(sprayIndex,12)*.00024;
  }
  function rayInterval(origin,direction,volume){
    let enter=0,exit=Infinity,axis=-1,sign=0;
    for(let i=0;i<3;i++){const key=i===0?'x':i===1?'y':'z',cap=key.toUpperCase(),o=origin[key],d=direction[key],min=volume['min'+cap],max=volume['max'+cap];
      if(Math.abs(d)<1e-9){if(o<min||o>max)return null;continue;}let near=(min-o)/d,far=(max-o)/d,face=-1;if(near>far){[near,far]=[far,near];face=1;}if(near>enter){enter=near;axis=i;sign=face;}exit=Math.min(exit,far);if(enter>exit||exit<0)return null;
    }return{enter,exit,axis,sign,volume};
  }
  const impactMesh=new T.InstancedMesh(new T.CircleGeometry(.035,9),new T.MeshBasicMaterial({color:0x29231e,transparent:true,opacity:.78,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}),96),impactDummy=new T.Object3D(),impactAxis=new T.Vector3(0,0,1);let impactIndex=0;
  impactMesh.frustumCulled=false;impactMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(impactMesh);impactDummy.scale.setScalar(0);impactDummy.updateMatrix();for(let i=0;i<96;i++)impactMesh.setMatrixAt(i,impactDummy.matrix);
  function impactMark(point,normal){if(!normal)return;impactDummy.position.copy(point).addScaledVector(normal,.009);impactDummy.quaternion.setFromUnitVectors(impactAxis,normal);impactDummy.rotateZ(Math.random()*6.283);impactDummy.scale.setScalar(.7+Math.random()*.55);impactDummy.updateMatrix();impactMesh.setMatrixAt(impactIndex++%96,impactDummy.matrix);impactMesh.instanceMatrix.needsUpdate=true;}
  function traceBullet(origin,direction,weapon,showEffects=true){
    ray.set(origin,direction);ray.far=weapon.range;
    const targets=[];for(const bot of bots)if(bot.state!=='DEAD')targets.push(...bot.targets);
    const body=ray.intersectObjects(targets,false)[0];let maxDistance=body?body.distance:weapon.range,finalHit=body||null;
    // The floor and facade decorations remain opaque. Solid covers use their physical volume below.
    const surface=ray.intersectObjects(worldTargets,false).find(hit=>!colliders.some(c=>hit.point.x>=c.minX-.09&&hit.point.x<=c.maxX+.09&&hit.point.y>=c.minY-.14&&hit.point.y<=c.maxY+.2&&hit.point.z>=c.minZ-.09&&hit.point.z<=c.maxZ+.09));
    if(surface&&surface.distance<maxDistance){maxDistance=surface.distance;finalHit=surface;}
    const crossings=[];for(const volume of colliders){const intersection=rayInterval(origin,direction,volume);if(intersection&&intersection.enter<maxDistance&&intersection.exit>.001)crossings.push(intersection);}crossings.sort((a,b)=>a.enter-b.enter);
    let ratio=1,passes=0,lastExit=-1;
    for(const crossing of crossings){if(crossing.enter<lastExit-.01)continue;const thickness=Math.min(crossing.exit,maxDistance)-crossing.enter,material=crossing.volume.material||'stone',point=origin.clone().addScaledVector(direction,crossing.enter),normal=new T.Vector3();if(crossing.axis>=0)normal.setComponent(crossing.axis,crossing.sign);
      const power=weapon.id==='sniper'?1.65:weapon.id==='assault'?1:weapon.id==='pistol'?.8:weapon.id==='smg'?.6:.45;
      const allowed=material==='wood'?thickness<4.8*power:material==='stone'?thickness<.42*power:false;
      if(showEffects){scatterChips(point,normal,material,weapon.pellets>1?2:6);burst(point,material==='wood'?0xb59063:0xffd451,weapon.pellets>1?2:5,normal);impactMark(point,normal);}
      if(!allowed||passes>=3)return{point,hit:null,ratio:0,passes,material};
      ratio*=material==='wood'?.72*Math.exp(-thickness*.15/power):.57*Math.exp(-thickness*2.8/power);passes++;lastExit=crossing.exit;
      if(ratio<.08)return{point,hit:null,ratio:0,passes,material};
      if(showEffects){const exitPoint=origin.clone().addScaledVector(direction,crossing.exit+.015);burst(exitPoint,material==='wood'?0xb59063:0xb4a18a,3);impactMark(exitPoint,normal.negate());}
    }
    const point=origin.clone().addScaledVector(direction,maxDistance);if(showEffects&&finalHit&&!finalHit.object.userData.bot){const normal=finalHit.face?finalHit.face.normal.clone().transformDirection(finalHit.object.matrixWorld):null;scatterChips(point,normal,"stone",3);burst(point,0xffd451,3,normal);impactMark(point,normal);}
    return{point,hit:finalHit,ratio,passes,material:null};
  }
  function shoot(){
    if(!sdCombat()||sd.healLeft>0||sd.dashLeft>0||isSpike()&&requestedInteraction(player))return;
    if(gameState!=='PLAYING'||player.dead||drinkTime>0)return;cancelKnifeInspect();if(shootCooldown>0||reloadTime>0)return;if(currentWeapon().melee){knifeStrike();return;}if(ammo<=0){beginReload();return;}
    const weapon=currentWeapon();if(elapsed-lastShotAt>.32){sprayIndex=0;aimPunchX=aimPunchY=0;}updateCamera();scene.updateMatrixWorld(true);viewScene.updateMatrixWorld(true);
    bulletRotation.set(clamp(player.pitch+aimPunchY,-1.52,1.52),player.yaw+aimPunchX,0,'YXZ');bulletQuaternion.setFromEuler(bulletRotation);shotDirection.set(0,0,-1).applyQuaternion(bulletQuaternion);shotRight.set(1,0,0).applyQuaternion(bulletQuaternion);shotUp.set(0,1,0).applyQuaternion(bulletQuaternion);
    gunMuzzle.getWorldPosition(shotMuzzle);shotMuzzle.applyMatrix4(camera.matrixWorld);const spread=inaccuracy(weapon);
    ammo--;inventory.get(weapon.id).ammo=ammo;shots++;lastShotAt=elapsed;shootCooldown=Math.max(-STEP,shootCooldown)+weapon.interval;gunKick=weapon.kick;recoil=weapon.recoil;shotShake=.12;bloom=Math.min(10,bloom+(weapon.pellets>1?7:3));muzzleTime=.045;gunMuzzle.getWorldPosition(smokeOrigin);emitSmoke(smokeOrigin,true);emitSmoke(shotMuzzle);shotSound();if(!weapon.auto)firing=false;
    discharge(shotMuzzle,shotDirection,true);
    let connected=false;const rotation=Math.random()*Math.PI*2;
    for(let i=0;i<weapon.pellets;i++){
      const radius=Math.sqrt(Math.random())*spread,angle=Math.random()*Math.PI*2;let sx=Math.cos(angle)*radius,sy=Math.sin(angle)*radius;
      if(weapon.pellets>1){const r=weapon.spread*Math.sqrt(i/(weapon.pellets-1)),a=rotation+i*2.399963;sx+=Math.cos(a)*r;sy+=Math.sin(a)*r;}
      spreadDirection.copy(shotDirection).addScaledVector(shotRight,sx).addScaledVector(shotUp,sy).normalize();const result=traceBullet(camera.position,spreadDirection,weapon);shotEnd.copy(result.point);tracer(shotMuzzle,shotEnd,equipped,player.team,.065);
      const intersection=result.hit,bot=intersection?.object.userData.bot;if(!bot||bot.team===player.team||result.ratio<=0)continue;
      const headshot=!!intersection.object.userData.headshot,falloff=weapon.pellets>1?clamp(1-(intersection.distance-6)/36,.45,1):Math.pow(.985,Math.max(0,intersection.distance-15)/15),hadShield=bot.shield>0;
      burst(shotEnd,0xd92c27,weapon.pellets>1?3:6);if(hadShield)burst(shotEnd,0x70c9ff,2);if(applyDamage(bot,Math.max(1,Math.round((headshot?weapon.headDamage:weapon.damage)*falloff*result.ratio)),player,false,headshot)){if(!connected&&bot.state!=='DEAD'){hitTime=.13;ui.hit.classList.remove('kill');tone(headshot?1450:970,.045,.05,'sine',670);}if(result.passes)toast('PÉNÉTRATION · '+Math.round(result.ratio*100)+' % DES DÉGÂTS',1.25);connected=true;}
    }
    sprayIndex=Math.min(29,sprayIndex+1);const pattern=AK_SPRAY[sprayIndex],scale=weapon.id==='assault'?1:weapon.id==='smg'?.52:weapon.id==='pistol'?.4:.7;aimPunchX=pattern[0]*Math.PI/180*scale;aimPunchY=pattern[1]*Math.PI/180*scale;if(connected)hits++;
  }
  function actorName(actor){return actor===player?'VOUS':actor?teams[actor.team].name+' '+String(actor.index+1).padStart(2,'0'):'ARÈNE';}
  function addFeed(attacker,victim,headshot=false,melee=false){
  const row=document.createElement('div');
  row.className='feedrow';
  row.style.borderRightColor=attacker?teams[attacker.team].css:'#F2C14E';
  const own=document.createElement('b');
  own.textContent=actorName(attacker);
  own.style.color=attacker?teams[attacker.team].css:'#F2C14E';
  const icon=document.createElement('em');
  icon.textContent=melee?'KARAMBIT':headshot?'HEADSHOT':'→';
  icon.classList.toggle('headshot',headshot&&!melee);
  row.append(own,icon,document.createTextNode(actorName(victim)));
  ui.feed.appendChild(row);feedItems.push({row,life:4});
  if(feedItems.length>5)feedItems.shift().row.remove();
  if(attacker===player)ui.confirm.classList.toggle('headshot',headshot&&!melee);

  if(victim&&victim!==player&&victim.state==='DEAD'){
    bloodOrigin.set(victim.x,victim.y+1.1,victim.z);burst(bloodOrigin,0xFF4655,12);
  }
}
  function killBot(bot,headshot=false,attacker=player,melee=false){
    if(bot.state==='DEAD'||attacker?.team===bot.team)return;bot.hp=bot.shield=0;bot.state='DEAD';bot.target=null;bot.group.visible=false;bot.respawnAt=isSpike()?Infinity:elapsed+2;bot.deaths++;if(isSpike())dropSpike(bot);
    if(attacker===player){kills++;credits+=KILL_REWARD;hitTime=.2;confirmTime=1;ui.hit.classList.add('kill');ui.confirm.textContent=(melee?'KARAMBIT +1':headshot?'HEADSHOT +1':'ÉLIMINATION +1')+' · +300 CR';tone(660,.11,.05,'triangle',990);}else if(attacker)attacker.kills++;addFeed(attacker,bot,headshot,melee);
  }
  function applyDamage(victim,damage,attacker=null,melee=false,headshot=false){
    if(!sdCombat()||!matchActive()||!Number.isFinite(damage)||damage<=0||victim.hp<=0||victim.dead||victim.state==='DEAD'||attacker?.team===victim.team||victim.invulnerable>0)return false;
    if(melee){victim.shield=0;victim.hp=0;}else{const absorbed=Math.min(victim.shield,damage);victim.shield-=absorbed;victim.hp=Math.max(0,victim.hp-(damage-absorbed));}
    if(victim===player){bloodOrigin.set(0,-.12,-.65).applyMatrix4(camera.matrixWorld);burst(bloodOrigin,0xcb2826,7);hurtFlash=Math.min(1,hurtFlash+.45);tone(90,.14,.055,'sine',30);if(victim.hp===0){deaths++;if(attacker&&attacker!==player)attacker.kills++;addFeed(attacker,player,headshot,melee);gameOver();}}
    else{victim.hitFlash=.12;flinch(victim,attacker,damage,headshot);const fraction=(victim.hp+victim.shield)/200;victim.fill.scale.x=fraction;victim.fill.position.x=-.44*(1-fraction);if(victim.hp===0)killBot(victim,headshot,attacker,melee);}
    return true;
  }
  function hurt(damage,attacker=null,melee=false){return applyDamage(player,damage,attacker,melee);}
  function knifeStrike(){
    if(!sdCombat())return;
    updateCamera();scene.updateMatrixWorld(true);ray.setFromCamera(center,camera);ray.far=currentWeapon().range;const targets=worldTargets.slice();for(const bot of bots)if(bot.state!=='DEAD')targets.push(...bot.targets);const hit=ray.intersectObjects(targets,false)[0];shootCooldown=.5;knifeTime=.32;firing=false;shots++;tone(260,.12,.06,'triangle',80);
    if(hit){const bot=hit.object.userData.bot;if(bot&&bot.team!==player.team&&applyDamage(bot,200,player,true,!!hit.object.userData.headshot)){hits++;burst(hit.point,0xff373d,10);}else if(!bot)burst(hit.point,0xffd451,4);}
  }
  function beginKnifeInspect(){if(gameState!=='PLAYING'||player.dead||drinkTime>0||knifeTime>0||inspectionTime>0)return false;if(!currentWeapon().melee){toast('Équipe le karambit avec 6, puis appuie sur T.',2);return false;}firing=false;inspectionTime=INSPECT_DURATION;return true;}
  function cancelKnifeInspect(){inspectionTime=0;knifePivot.rotation.set(0,0,0);}
  function applyInspectionPose(){
    if(inspectionTime<=0){knifePivot.rotation.set(0,0,0);return;}
    const progress=clamp(1-inspectionTime/INSPECT_DURATION,0,1);let index=0;while(index<inspectionFrames.length-2&&progress>inspectionFrames[index+1][0])index++;
    const a=inspectionFrames[index],b=inspectionFrames[index+1],phase=clamp((progress-a[0])/(b[0]-a[0]),0,1),blend=phase*phase*(3-2*phase);
    gun.position.x+=a[1]+(b[1]-a[1])*blend;gun.position.y+=a[2]+(b[2]-a[2])*blend;gun.position.z+=a[3]+(b[3]-a[3])*blend;
    gun.rotation.x+=a[4]+(b[4]-a[4])*blend;gun.rotation.y+=a[5]+(b[5]-a[5])*blend;gun.rotation.z+=a[6]+(b[6]-a[6])*blend;knifePivot.rotation.z=a[7]+(b[7]-a[7])*blend;
  }
  function beginDrink(){if(gameState!=='PLAYING'||player.dead||drinkTime>0)return false;if(potionCount<=0){toast('Achète une potion dans la boutique · B',2);return false;}if(player.shield>=100){toast('Bouclier déjà au maximum : 100',2);return false;}cancelKnifeInspect();setScoped(false);reloadTime=0;firing=false;drinkTime=1;gun.visible=false;bottle.visible=true;ui.drink.hidden=false;tone(360,.08,.03,'sine',520);return true;}
  function cancelDrink(){drinkTime=0;bottle.visible=false;gun.visible=!scoped&&!player.dead;ui.drink.hidden=true;}
  function purchasePotion(){if(gameState!=='SHOP'||isSpike()&&sd.phase!=='BUY')return false;if(credits<POTION_PRICE||potionCount>=POTION_LIMIT){ui.shopMessage.textContent=potionCount>=POTION_LIMIT?'Stock maximal : 6 potions.':'Crédits insuffisants pour une potion.';return false;}credits-=POTION_PRICE;potionCount++;ui.shopMessage.textContent='Potion achetée · F pour boire en 1 s et gagner 25 de bouclier.';renderShop();updateHUD();tone(520,.08,.035,'sine',780);return true;}
  function updateCapture(dt){
    if(isSpike()){updateSpike(dt);return;}
    if(!matchActive()||capture.winner)return;let blue=0,red=0;const inside=actor=>actor.hp>0&&!actor.dead&&actor.state!=='DEAD'&&actor.y<2.4&&actor.x*actor.x+actor.z*actor.z<=capture.radius*capture.radius;
    if(inside(player))blue++;for(const bot of bots)if(inside(bot)){if(bot.team==='BLUE')blue++;else red++;}capture.blueCount=blue;capture.redCount=red;capture.state=blue&&red?'CONTESTED':blue?'BLUE':red?'RED':'EMPTY';
    if(capture.state==='BLUE'||capture.state==='RED'){const team=capture.state;capture[team]=Math.min(100,capture[team]+capture.rate*dt);if(capture[team]>=100-1e-7){capture[team]=100;finishMatch(team);}}
  }
  function finishMatch(team){capture.winner=team;gameState='VICTORY';pendingLock=false;clearInput();cancelDrink();ui.death.hidden=true;showMenu('VICTORY');if(document.pointerLockElement)document.exitPointerLock();updateHUD();tone(team==='BLUE'?640:180,.25,.06,'triangle',team==='BLUE'?1100:90);}

  // Perception, tactical decisions and navigation are staggered across bots.
  const coverAnchors=[];
  for(const volume of colliders){
    if(volume.maxX-volume.minX>25||volume.maxZ-volume.minZ>25)continue;
    for(const x of [volume.minX-.88,volume.maxX+.88])for(const z of [volume.minZ-.88,volume.maxZ+.88])if(freePoint(x,z,.63))coverAnchors.push({x,z});
  }
  const actorAlive=actor=>actor&&actor.hp>0&&!actor.dead&&actor.state!=='DEAD';
  const actorHeight=actor=>actor===player?HEIGHT-player.crouch*.55:1.98;
  function resetBotBrain(bot){
    bot.lastSeen??=new T.Vector3();bot.seenVelocity??=new T.Vector3();bot.aimPoint??=new T.Vector3();
    Object.assign(bot,{vx:0,vz:0,target:null,targetVisible:false,seenAt:-100,reactionUntil:elapsed+botConfig().react,burstLeft:0,rounds:30,reloadUntil:0,headAim:false,hasAim:false,strafeDir:bot.index%2?1:-1,strafeTimer:0,patrolAngle:bot.index*2.399963,patrolAt:0,coverGoal:null,coverUntil:0,coverArrived:false,coverCooldown:1+bot.index*.2,evadeCooldown:0,dodgeUntil:0,navGoalX:Infinity,navGoalZ:Infinity,shotsFired:0,hitCount:0,fire:botConfig().react+Math.random()*.25});
  }
  function chooseTarget(bot){
    const max=botConfig().range**2;let target=null,best=max;
    function consider(actor){if(!actorAlive(actor)||actor===bot||actor.team===bot.team)return;const distance=(actor.x-bot.x)**2+(actor.z-bot.z)**2,score=distance*(actor===bot.target?.78:1);if(distance<max&&score<best&&canSeeActor(bot,actor)){target=actor;best=score;}}
    consider(player);for(const actor of bots)consider(actor);return target;
  }
  function perceiveBot(bot,cfg){
    const target=chooseTarget(bot),changed=target!==bot.target;
    bot.targetVisible=!!target;
    if(target){
      if(changed){bot.reactionUntil=elapsed+cfg.react*(.9+Math.random()*.2);bot.burstLeft=0;bot.headAim=false;bot.fire=Math.max(bot.fire,cfg.react);bot.hasAim=false;}
      bot.target=target;bot.lastSeen.set(target.x,target.y,target.z);bot.seenVelocity.set(target.vx||0,target.vy||0,target.vz||0);bot.seenAt=elapsed;
      const head=actorHeight(target)-.20,body=actorHeight(target)*.60;bot.seenBody=body;bot.seenHead=head;
      if(!bot.hasAim){bot.aimPoint.set(target.x,target.y+body,target.z);bot.hasAim=true;}
    }else{
      if(bot.target&&!actorAlive(bot.target)){bot.seenAt=-100;bot.hasAim=false;}
      bot.target=null;bot.burstLeft=0;
    }
    bot.sense=cfg.sense*(.88+(bot.index%5)*.045);
  }
  function nextPatrolPoint(bot,cfg){
    bot.patrolAngle+=bot.strafeDir*(.8+Math.random()*.9);const radius=1.9+Math.random()*1.6;
    bot.captureGoal.x=Math.cos(bot.patrolAngle)*radius;bot.captureGoal.z=Math.sin(bot.patrolAngle)*radius;bot.patrolAt=elapsed+cfg.orbit*(.8+Math.random()*.6);bot.repath=0;
  }
  function findBotCover(bot){
    let best=null,score=Infinity;
    for(const point of coverAnchors){const distance=Math.hypot(point.x-bot.x,point.z-bot.z);if(distance<.65||distance>6.5||clearSegment(point.x,point.z,bot.lastSeen.x,bot.lastSeen.z,.03))continue;
      const value=distance+Math.hypot(point.x,point.z)*.16+(clearSegment(bot.x,bot.z,point.x,point.z,.54)?0:3);
      if(value<score){score=value;best=point;}
    }return best;
  }
  function botWaypoint(bot,goal){
    if(clearSegment(bot.x,bot.z,goal.x,goal.z,.56)){bot.path.length=0;return goal;}
    if(bot.repath<=0||Math.hypot(goal.x-bot.navGoalX,goal.z-bot.navGoalZ)>1.5){bot.path=findPath(bot.x,bot.z,goal.x,goal.z);bot.navGoalX=goal.x;bot.navGoalZ=goal.z;bot.repath=.65+(bot.index%5)*.08;}
    while(bot.path.length>1&&Math.hypot(bot.path[0].x-bot.x,bot.path[0].z-bot.z)<.48)bot.path.shift();
    for(let i=bot.path.length-1;i>0;i--)if(clearSegment(bot.x,bot.z,bot.path[i].x,bot.path[i].z,.55)){bot.path.splice(0,i);break;}
    return bot.path[0]||goal;
  }
  // Bot fire tests solid volumes directly instead of re-raycasting every rendered triangle.
  function botWallDistance(origin,direction,maximum=60){
    let distance=maximum;for(const volume of colliders){const cross=rayInterval(origin,direction,volume);if(cross&&cross.exit>0&&cross.enter<distance)distance=cross.enter;}
    if(direction.y<-.0001){const floorDistance=-origin.y/direction.y;if(floorDistance>=0&&floorDistance<distance)distance=floorDistance;}return distance;
  }
  const visualMuzzle=new T.Vector3();
  function enemyShot(bot,target=bot.target){
    if(!sdCombat()||!matchActive()||!actorAlive(bot)||!actorAlive(target)||target.team===bot.team||bot.rounds<=0||!canSeeActor(bot,target))return false;
    const cfg=botConfig(),yaw=bot.group.rotation.y,sin=Math.sin(yaw),cos=Math.cos(yaw);botOrigin.set(bot.x+sin*.98-cos*.18,1.18,bot.z+cos*.98+sin*.18);
    if(bot.target===target&&bot.hasAim)botAim.copy(bot.aimPoint);else botAim.set(target.x,target.y+actorHeight(target)*(Math.random()<cfg.head?.89:.60),target.z);
    const distance=botOrigin.distanceTo(botAim);botDirection.subVectors(botAim,botOrigin).normalize();
    if(botWallDistance(botOrigin,botDirection,distance)<distance-.35)return false;
    const error=cfg.spread*(1+distance/90)+cfg.moveSpread*clamp(bot.walkSpeed/cfg.speed,0,1),radius=Math.sqrt(Math.random())*error,angle=Math.random()*Math.PI*2;
    shotRight.set(botDirection.z,0,-botDirection.x).normalize();shotUp.crossVectors(shotRight,botDirection).normalize();botDirection.addScaledVector(shotRight,Math.cos(angle)*radius).addScaledVector(shotUp,Math.sin(angle)*radius).normalize();
    botRay.set(botOrigin,botDirection);botRay.far=60;let nearest=botWallDistance(botOrigin,botDirection),victim=null;const wall=nearest<60;botEnd.copy(botOrigin).addScaledVector(botDirection,nearest);
    function intersectActor(actor){if(actor===bot||!actorAlive(actor))return;const radius=actor===player?RADIUS:.39;playerBox.min.set(actor.x-radius,actor.y,actor.z-radius);playerBox.max.set(actor.x+radius,actor.y+actorHeight(actor),actor.z+radius);
      if(botRay.ray.intersectBox(playerBox,bodyIntersection)){const length=botOrigin.distanceTo(bodyIntersection);if(length<nearest){nearest=length;victim=actor;botEnd.copy(bodyIntersection);}}
    }intersectActor(player);for(const actor of bots)intersectActor(actor);
    if(victim){const shielded=victim.shield>0,headshot=botEnd.y-victim.y>actorHeight(victim)-.33;
      if(applyDamage(victim,headshot?32:16,bot,false,headshot)){bot.hitCount++;burst(botEnd,0xd92c27,4);if(shielded)burst(botEnd,0x72c5ff,2);}
    }else if(wall){
      let surface='stone';
      for(let j=0;j<colliders.length;j++){
        const c=colliders[j];
        if(botEnd.x>=c.minX-.01&&botEnd.x<=c.maxX+.01&&botEnd.z>=c.minZ-.01&&botEnd.z<=c.maxZ+.01&&botEnd.y<=c.maxY+.01){surface=c.material;break;}
      }
      burst(botEnd,0xffbf57,2);scatterChips(botEnd,null,surface,3);
    }
    // The effect follows the animated barrel. The ray and damage above use botOrigin.
    syncBotWeapon(bot);bot.flash.getWorldPosition(visualMuzzle);
    discharge(visualMuzzle,botDirection,false);
    bot.rounds--;bot.shotsFired++;tracer(visualMuzzle,botEnd,bot.rifle.userData.weaponIndex,bot.team,.085);bot.flashTime=.06;emitSmoke(visualMuzzle);shotSound(true);return true;
  }
  function updateBots(dt){
    if(isSpike()){updateSpikeBots(dt);return;}
    const cfg=botConfig();
    for(const bot of bots){
      if(!matchActive())break;if(bot.state==='DEAD'){if(elapsed>=bot.respawnAt)spawnBot(bot);continue;}
      bot.invulnerable=Math.max(0,bot.invulnerable-dt);bot.sense-=dt;bot.repath-=dt;bot.fire-=dt;bot.strafeTimer-=dt;bot.coverCooldown-=dt;bot.evadeCooldown-=dt;
      bot.hitFlash=Math.max(0,bot.hitFlash-dt);bot.flashTime=Math.max(0,bot.flashTime-dt);flare(bot.flash,bot.flashTime/.06,bot.shotsFired*2.4);bot.mat.emissiveIntensity=bot.hitFlash>0?.75:.08;
      if(bot.reloadUntil>0&&elapsed>=bot.reloadUntil){bot.rounds=30;bot.reloadUntil=0;bot.fire=Math.max(.12,bot.fire);}
      if(bot.rounds<=0&&bot.reloadUntil===0){bot.reloadUntil=elapsed+cfg.reload;bot.burstLeft=0;}
      if(bot.sense<=0||bot.target&&!actorAlive(bot.target))perceiveBot(bot,cfg);
      if(bot.strafeTimer<=0){bot.strafeDir*=-1;bot.strafeTimer=cfg.switchMin+Math.random()*(cfg.switchMax-cfg.switchMin);}
      if(bot.hitFlash>0&&bot.evadeCooldown<=0){bot.strafeDir*=-1;bot.strafeTimer=cfg.switchMin;bot.dodgeUntil=elapsed+.40;bot.evadeCooldown=.8+Math.random()*.6;}
      const onPoint=Math.hypot(bot.x,bot.z)<capture.radius-.35,remember=elapsed-bot.seenAt<cfg.memory,visible=bot.targetVisible&&actorAlive(bot.target);
      if(visible&&cfg.cover&&bot.coverCooldown<=0&&(bot.hp+bot.shield<85||bot.hitFlash>0||bot.reloadUntil>0)){
        const cover=findBotCover(bot);bot.coverCooldown=3.5+Math.random()*2;if(cover){bot.coverGoal=cover;bot.coverUntil=elapsed+2;bot.coverArrived=false;bot.repath=0;}
      }
      if(bot.coverGoal&&(elapsed>=bot.coverUntil||!remember)){bot.coverGoal=null;bot.repath=0;}
      const next=bot.coverGoal?'COVER':visible?'ATTACK':remember&&!onPoint?'SEARCH':onPoint?'DEFEND':'CAPTURE';
      if(next!==bot.state){bot.state=next;bot.repath=0;}
      if(onPoint&&(elapsed>=bot.patrolAt||Math.hypot(bot.x-bot.captureGoal.x,bot.z-bot.captureGoal.z)<.5))nextPatrolPoint(bot,cfg);
      let mx=0,mz=0,goal=bot.coverGoal||((bot.state==='SEARCH')?{x:bot.lastSeen.x,z:bot.lastSeen.z}:bot.captureGoal);
      if(bot.coverGoal&&Math.hypot(bot.x-goal.x,bot.z-goal.z)<.55){
        if(!bot.coverArrived){bot.coverArrived=true;bot.coverUntil=elapsed+.22+Math.random()*.24;}
      }else if(visible&&!bot.coverGoal){
        const dx=bot.lastSeen.x-bot.x,dz=bot.lastSeen.z-bot.z,distance=Math.max(.01,Math.hypot(dx,dz)),nx=dx/distance,nz=dz/distance;
        const advance=onPoint?0:clamp((distance-8)/7,-.7,.75),side=cfg.strafe*(elapsed<bot.dodgeUntil?1.18:1);
        mx=nx*cfg.speed*advance-nz*side*bot.strafeDir;mz=nz*cfg.speed*advance+nx*side*bot.strafeDir;
        if(distance<3){mx-=nx*cfg.speed*.8;mz-=nz*cfg.speed*.8;}
        if(onPoint){const radius=Math.hypot(bot.x,bot.z);if(radius>3.25){mx-=bot.x/radius*cfg.speed*.9;mz-=bot.z/radius*cfg.speed*.9;}}
        else{const route=botWaypoint(bot,bot.captureGoal),rx=route.x-bot.x,rz=route.z-bot.z,rl=Math.hypot(rx,rz);if(rl>.4){mx+=rx/rl*cfg.speed*.38;mz+=rz/rl*cfg.speed*.38;}}
        const magnitude=Math.hypot(mx,mz),probe=.65/Math.max(.01,magnitude);
        if(!freePoint(bot.x+mx*probe,bot.z+mz*probe,.47)){
          bot.strafeDir*=-1;bot.strafeTimer=cfg.switchMin;const waypoint=botWaypoint(bot,goal),wx=waypoint.x-bot.x,wz=waypoint.z-bot.z,wl=Math.hypot(wx,wz);mx=wl>.15?wx/wl*cfg.speed:0;mz=wl>.15?wz/wl*cfg.speed:0;
        }
      }else{
        const waypoint=botWaypoint(bot,goal),dx=waypoint.x-bot.x,dz=waypoint.z-bot.z,length=Math.hypot(dx,dz);if(length>.22){mx=dx/length*cfg.speed;mz=dz/length*cfg.speed;}
      }
      function separate(actor){if(actor===bot||!actorAlive(actor))return;const dx=bot.x-actor.x,dz=bot.z-actor.z,distance=Math.hypot(dx,dz);if(distance<1.1&&distance>.001){const force=(1.1-distance)*4.8;mx+=dx/distance*force;mz+=dz/distance*force;}}
      separate(player);for(const other of bots)separate(other);
      const speed=Math.hypot(mx,mz);if(speed>cfg.speed){mx*=cfg.speed/speed;mz*=cfg.speed/speed;}
      const blend=1-Math.exp(-13*dt);bot.vx+=(mx-bot.vx)*blend;bot.vz+=(mz-bot.vz)*blend;
      const oldX=bot.x,oldZ=bot.z;moveCircle(bot,bot.vx*dt,bot.vz*dt,.43,1.98);bot.vx=(bot.x-oldX)/dt;bot.vz=(bot.z-oldZ)/dt;bot.walkSpeed=Math.hypot(bot.vx,bot.vz);
      if(bot.walkSpeed<.18&&speed>1)bot.stuck+=dt;else bot.stuck=Math.max(0,bot.stuck-dt*2);
      if(bot.stuck>.4){bot.repath=0;bot.path.length=0;bot.strafeDir*=-1;bot.coverGoal=null;nextPatrolPoint(bot,cfg);bot.stuck=0;}
      if(visible){
        const age=Math.min(.14,elapsed-bot.seenAt),tracking=1-Math.exp(-cfg.tracking*dt);botAim.copy(bot.lastSeen).addScaledVector(bot.seenVelocity,age);botAim.y=bot.lastSeen.y+(bot.headAim?bot.seenHead:bot.seenBody);bot.aimPoint.lerp(botAim,tracking);
      }
      const faceX=visible?bot.aimPoint.x-bot.x:remember?bot.lastSeen.x-bot.x:bot.vx,faceZ=visible?bot.aimPoint.z-bot.z:remember?bot.lastSeen.z-bot.z:bot.vz;
      let delta=0;if(Math.hypot(faceX,faceZ)>.01){const yaw=Math.atan2(faceX,faceZ);delta=Math.atan2(Math.sin(yaw-bot.group.rotation.y),Math.cos(yaw-bot.group.rotation.y));bot.group.rotation.y+=clamp(delta,-cfg.turn*dt,cfg.turn*dt);}
      const cameraDistance=Math.hypot(player.x-bot.x,player.z-bot.z);bot.group.position.set(bot.x,bot.walkSpeed>1?Math.sin(elapsed*10+bot.index)*.014:0,bot.z);bot.label.visible=cameraDistance<13;bot.health.visible=cameraDistance<15;if(bot.health.visible)bot.health.lookAt(camera.position);
      if(visible&&elapsed>=bot.reactionUntil&&bot.fire<=0&&bot.reloadUntil===0&&Math.abs(delta)<.17){
        if(bot.burstLeft<=0){bot.burstLeft=cfg.burst;bot.headAim=Math.random()<cfg.head;}
        if(enemyShot(bot,bot.target)){bot.burstLeft--;bot.fire=bot.burstLeft>0?cfg.shot:cfg.rest*(.9+Math.random()*.2);}
        else{bot.fire=.13;bot.strafeTimer=Math.min(bot.strafeTimer,.12);}
      }
    }
  }

  function formatTime(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');}
  function formatCredits(value){return value.toLocaleString('fr-FR');}
  function setScoped(value){
    value=!!value&&gameState==='PLAYING'&&!!currentWeapon().scope&&reloadTime===0&&drinkTime===0;
    if(scoped===value)return;scoped=value;camera.fov=scoped?27:75;camera.updateProjectionMatrix();ui.scope.hidden=!scoped;gun.visible=!scoped;ui.cross.hidden=scoped||gameState!=='PLAYING';
  }
  function setWeaponModel(){
    animateAction(Infinity);
    stride=walkWeight=turnX=turnY=viewSwayX=viewSwayY=0;
    applyWeaponSkin(equipped);for(let i=0;i<weaponModels.length;i++)weaponModels[i].visible=i===equipped;fitFlash(muzzleFlash,equipped);
    gunMuzzle.position.set(0,muzzleProfiles[equipped]?.height??0,currentWeapon().muzzle);ui.weapon.textContent=(equipped+1)+' · '+currentWeapon().name+' / '+currentWeapon().type;}
  function equipWeapon(index,notify=true){
    if(drinkTime>0||!Number.isInteger(index)||!weapons[index]||!inventory.has(weapons[index].id))return false;
    if(equipped===index)return true;
    cancelKnifeInspect();resetSpray();inventory.get(currentWeapon().id).ammo=ammo;setScoped(false);equipped=index;ammo=inventory.get(currentWeapon().id).ammo;reloadTime=0;firing=false;shootCooldown=Math.max(.22,shootCooldown);recoil=gunKick=bloom=muzzleTime=0;setWeaponModel();updateHUD();if(notify&&gameState==='PLAYING')toast(currentWeapon().name+' équipée · touche '+(index+1),1.8);return true;
  }
  function purchaseWeapon(index){
    if(gameState!=='SHOP'||isSpike()&&sd.phase!=='BUY'||!Number.isInteger(index)||!weapons[index])return false;
    const weapon=weapons[index],owned=inventory.has(weapon.id);
    if(!owned&&credits<weapon.price){ui.shopMessage.textContent='Il te manque '+formatCredits(weapon.price-credits)+' CR. Chaque kill rapporte 300 CR.';return false;}
    if(!owned){credits-=weapon.price;inventory.set(weapon.id,{ammo:weapon.magazine});tone(580,.1,.05,'triangle',900);}
    equipWeapon(index,false);ui.shopMessage.textContent=weapon.name+' équipée'+(owned?' sans nouvel achat.':' · −'+formatCredits(weapon.price)+' CR.');renderShop();updateHUD();return true;
  }
  function buildShop(){
    const silhouettes=[
      'M8 29h21v-9h71v-5h11v5h34v5h43v8h-64v8h-12l6 22h-17l-5-22H70l-8 19H49l4-22H27v8H8z',
      'M7 30h25v-9h100v4h62v7h-65v6H90l-4 14H68l4-14H48l-8 18H26l6-19H7z M80 33h44v7H80z',
      'M5 30h32v-9h87v5h72v6h-73v7H99v16H83V39H58l-8 18H34l4-19H5z M70 12h48v8H70z M77 20h7v5h-7z M108 20h7v5h-7z',
      'M12 25h30v-6h81v8h62v8h-73v8H96v21H81V43H64l-7 18H42l6-19H12z M92 13h13v7H92z',
      'M43 18h109v16H98l-8 27H68l7-27H43z M107 34h9v13H93v-6h17v-7z'
    ];
    for(let index=0;index<weapons.length;index++){
      const weapon=weapons[index],card=document.createElement('article');card.className='weapon-card';
      const icon=document.createElement('div');icon.className='weapon-icon';if(weapon.melee){icon.textContent='KARAMBIT';icon.style.font='bold 20px monospace';}else icon.innerHTML='<svg viewBox="0 0 200 75" aria-hidden="true"><path fill="currentColor" d="'+silhouettes[index]+'"/></svg>';
      const type=document.createElement('div');type.className='weapon-type';type.textContent=(index+1)+' / '+weapon.type;
      const name=document.createElement('h3');name.textContent=weapon.name;const description=document.createElement('p');description.className='weapon-description';description.textContent=weapon.description;
      const stats=document.createElement('div');stats.className='weapon-stats';stats.innerHTML=weapon.melee?'<span>DÉGÂTS<b>ONESHOT</b></span><span>PORTÉE<b>2.45 m</b></span>':'<span>DÉGÂTS<b>'+weapon.damage+(weapon.pellets>1?' ×'+weapon.pellets:'')+'</b></span><span>CHARGEUR<b>'+weapon.magazine+'</b></span><span>TIRS / S<b>'+(1/weapon.interval).toFixed(1)+'</b></span>';
      const button=document.createElement('button');button.className='weapon-buy';button.addEventListener('click',()=>purchaseWeapon(index));card.append(icon,type,name,description,stats,button);ui.grid.appendChild(card);shopCards.push({card,button});
    }
    const card=document.createElement('article');card.className='weapon-card potion-card';const icon=document.createElement('div');icon.className='weapon-icon';icon.textContent='+25 BOUCLIER';const type=document.createElement('div');type.className='weapon-type';type.textContent='CONSOMMABLE / F';const name=document.createElement('h3');name.textContent='POTION BLEUE';const description=document.createElement('p');description.className='weapon-description';description.textContent='Bois en 1 seconde. +25 de bouclier, maximum 100. Stock maximal : 6.';const button=document.createElement('button');button.id='buyPotion';button.className='weapon-buy';button.addEventListener('click',purchasePotion);card.append(icon,type,name,description,button);ui.grid.appendChild(card);ui.potionBuy=button;
  }
  function renderShop(){
    renderAbilityShop();
    ui.shopCredits.textContent=formatCredits(credits);
    for(let index=0;index<weapons.length;index++){
      const weapon=weapons[index],owned=inventory.has(weapon.id),selected=index===equipped,{card,button}=shopCards[index];card.classList.toggle('equipped',selected);button.classList.toggle('owned',owned);button.disabled=selected||(!owned&&credits<weapon.price);
      button.textContent=selected?'ÉQUIPÉE':owned?'ÉQUIPER':'ACHETER · '+formatCredits(weapon.price)+' CR';button.setAttribute('aria-label',selected?weapon.name+' équipée':owned?'Équiper '+weapon.name:'Acheter '+weapon.name+' pour '+weapon.price+' crédits');
    }
    ui.potionBuy.disabled=credits<POTION_PRICE||potionCount>=POTION_LIMIT;ui.potionBuy.textContent=potionCount>=POTION_LIMIT?'STOCK PLEIN · 6': 'ACHETER · '+POTION_PRICE+' CR ('+potionCount+'/6)';
  }
  function openShop(){
    if(isSpike()&&sd.phase!=='BUY'){toast('La boutique ouvre pendant les 30 s d’achat de chaque manche.',2);return;}
    if(player.dead||gameState!=='PLAYING'&&gameState!=='PAUSED')return;gameState='SHOP';pendingLock=false;accumulator=0;clearInput();cancelDrink();ui.overlay.hidden=true;ui.cross.hidden=true;ui.fallback.hidden=true;ui.shop.hidden=false;renderer.domElement.style.cursor='default';ui.shopMessage.textContent='Équipe une arme ou achète des potions pour renforcer ton bouclier.';renderShop();if(document.pointerLockElement)document.exitPointerLock();$('closeShop').focus();
  }
  function closeShop(){if(gameState==='SHOP')requestPlay();}
  function buildScoreboard(){
    ui.scoreRows.replaceChildren();scoreCells.length=0;
    for(let index=0;index<=bots.length;index++){
      const actor=index?bots[index-1]:player,row=document.createElement('tr');row.className=(index===0?'own ':'')+(actor.team==='BLUE'?'score-blue':'score-red');const cells=[];for(let i=0;i<5;i++){const cell=document.createElement('td');cells.push(cell);row.appendChild(cell);}cells[0].textContent=actorName(actor)+' / '+teams[actor.team].name;ui.scoreRows.appendChild(row);scoreCells.push(cells);
    }
  }
  function updateScoreboard(){
    for(let index=0;index<scoreCells.length;index++){const bot=index?bots[index-1]:null,cells=scoreCells[index];cells[1].textContent=bot?bot.kills:kills;cells[2].textContent=bot?bot.deaths:deaths;cells[3].textContent=bot?Math.max(0,bot.hp):player.hp;cells[4].textContent=bot?bot.shield:player.shield;}
    ui.scoreStats.textContent=formatTime(elapsed)+' · Précision '+(shots?Math.round(hits/shots*100):0)+'% · '+formatCredits(credits)+' CR';
  }
  function toast(message,time=3){ui.toast.textContent=message;toastTime=time;ui.toast.style.opacity=1;}
  function clearInput(){keys.clear();firing=dragLook=false;player.jumpBuffer=0;ui.scoreboard.hidden=true;setScoped(false);cancelKnifeInspect();}
  function resetMatch(){
    resetFX();
    resetSpray();
    Object.assign(player,{x:0,z:24,y:0,vx:0,vz:0,vy:0,yaw:0,pitch:0,hp:100,shield:100,invulnerable:1.2,team:'BLUE',dead:false,grounded:true,coyote:.08,jumpBuffer:0,crouch:0});
    Object.assign(capture,{BLUE:0,RED:0,blueCount:0,redCount:0,state:'EMPTY',winner:null});elapsed=kills=deaths=shots=hits=reloadTime=shootCooldown=recoil=gunKick=bloom=hitTime=confirmTime=hurtFlash=muzzleTime=knifeTime=0;credits=START_CREDITS;potionCount=0;inventory.clear();inventory.set(weapons[0].id,{ammo:weapons[0].magazine});inventory.set('knife',{ammo:0});equipped=0;ammo=weapons[0].magazine;accumulator=0;playerRespawnAt=0;clearInput();cancelDrink();gun.visible=true;setWeaponModel();ui.shop.hidden=true;ui.death.hidden=true;
    for(const p of smokePool){p.life=0;p.sprite.visible=false;}for(const p of particles)p.life=0;sparkMesh.visible=false;sparksDirty=true;for(const t of traces){t.life=0;t.mesh.visible=false;}for(const item of feedItems)item.row.remove();feedItems.length=0;
    bots.forEach(bot=>{bot.kills=bot.deaths=0;spawnBot(bot,true);});clearAbilities();if(isSpike())beginSpikeMatch();else{sd.phase='IDLE';spikeMesh.visible=false;for(const barrier of spawnBarriers)barrier.visible=false;$('roundBanner').hidden=true;}updateCamera();updateHUD();
  }
  function baseShowMenu(kind){
    ui.overlay.hidden=false;ui.tags.hidden=kind!=='MENU';ui.summary.hidden=kind!=='VICTORY';ui.cross.hidden=true;ui.fallback.hidden=true;
    if(kind==='VICTORY'){const won=capture.winner==='BLUE';ui.eye.textContent='DRAPEAU CAPTURÉ / 100 %';ui.title.innerHTML=won?'VICTOIRE<span>BLEUE.</span>':'VICTOIRE<span>ROUGE.</span>';ui.title.style.color=won?teams.BLUE.css:teams.RED.css;ui.desc.textContent=won?'Ton équipe a capturé le drapeau. Relance une manche pour défendre à nouveau le site A.':'Les rouges ont capturé le drapeau. Regroupe ton équipe et reprends le site A à la prochaine manche.';ui.label.textContent='REJOUER LA MANCHE';$('finalkills').textContent=kills;$('finaltime').textContent=formatTime(elapsed);$('accuracy').textContent=(shots?Math.round(hits/shots*100):0)+'%';}
    else if(kind==='PAUSED'){ui.eye.textContent='SESSION EN PAUSE';ui.title.innerHTML='REPRENDS<span>L’ANGLE.</span>';ui.desc.textContent='L’arène t’attend. Ta partie reprendra exactement là où tu l’as laissée.';ui.label.textContent='REPRENDRE';}
    else{ui.eye.textContent='CAPTURE DU DRAPEAU / ÉQUIPE BLEUE';ui.title.innerHTML='MELIO<span>GO.</span>';ui.title.style.color='';ui.desc.textContent='Occupe le site A au centre jusqu’à 100 %. La capture s’arrête dès qu’un adversaire entre dans la zone. Défends tes coéquipiers et reprends le point.';ui.label.textContent='ENTRER DANS L’ARÈNE';}
  }
  function gameOver(){if(isSpike()){dropSpike(player);sd.interact=null;sd.progress=0;sd.dashLeft=sd.healLeft=0;}player.dead=true;player.vx=player.vz=0;gameState='RESPAWNING';playerRespawnAt=isSpike()?Infinity:elapsed+2;clearInput();cancelDrink();ui.cross.hidden=true;ui.death.hidden=false;updateHUD();}
  function respawnPlayer(){
    if(isSpike())return;
    resetSpray();
    const point=teamSpawn(player.team,player);Object.assign(player,{x:point.x,z:point.z,y:0,vx:0,vz:0,vy:0,yaw:0,pitch:0,hp:100,shield:100,invulnerable:1.2,dead:false,grounded:true,coyote:.08,jumpBuffer:0,crouch:0});for(const weapon of weapons)if(inventory.has(weapon.id))inventory.get(weapon.id).ammo=weapon.magazine;ammo=inventory.get(currentWeapon().id).ammo;reloadTime=shootCooldown=recoil=gunKick=knifeTime=0;gameState='PLAYING';clearInput();cancelDrink();gun.visible=true;ui.death.hidden=true;ui.cross.hidden=false;updateCamera();updateHUD();
  }
  function pauseGame(){if(!matchActive())return;gameState='PAUSED';pendingLock=false;accumulator=0;clearInput();showMenu('PAUSED');ui.death.hidden=true;if(document.pointerLockElement)document.exitPointerLock();}
  function activate(useFallback){
    if(gameState==='VICTORY'&&!pendingLock)return;pendingLock=false;fallback=useFallback;gameState=player.dead?'RESPAWNING':'PLAYING';accumulator=0;lastTime=performance.now();fpsTime=0;fpsFrames=0;qualityCooldown=1;clearInput();ui.overlay.hidden=true;ui.shop.hidden=true;ui.cross.hidden=player.dead;ui.death.hidden=!player.dead;ui.fallback.hidden=!fallback;renderer.domElement.style.cursor=fallback?'crosshair':'none';renderer.domElement.focus();
  }
  function lockFailed(){if(!pendingLock)return;activate(true);toast('La prévisualisation bloque la capture : maintiens clic droit pour viser, clic gauche pour tirer.',6);}
  function requestPlay(){
    if(pendingLock)return;if(gameState==='MENU'||gameState==='VICTORY'){const requested=clamp(Math.round(Number($('botCount').value)||botCount),2,16);if(!isSpike()&&requested!==botCount)setBotCount(requested);resetMatch();}pendingLock=true;initAudio();if(audio.ctx)audio.ctx.resume().catch(()=>{});
    renderer.domElement.focus();try{if(!renderer.domElement.requestPointerLock){lockFailed();return;}const promise=renderer.domElement.requestPointerLock();if(promise&&promise.catch)promise.catch(lockFailed);}catch(error){lockFailed();}
  }
  document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===renderer.domElement;if(locked){if(pendingLock||matchActive())activate(false);else document.exitPointerLock();}else if(matchActive()&&!fallback)pauseGame();});
  document.addEventListener('pointerlockerror',lockFailed);
  ui.play.addEventListener('click',requestPlay);ui.overlay.addEventListener('click',e=>{if(e.target===ui.overlay)requestPlay();});
  renderer.domElement.addEventListener('mousedown',e=>{
    if(gameState!=='PLAYING'){if(gameState==='PAUSED')requestPlay();return;}e.preventDefault();if(e.button===0){firing=true;shoot();}if(e.button===2){setScoped(true);if(fallback){dragLook=true;mouseX=e.clientX;mouseY=e.clientY;}}
  });
  document.addEventListener('mouseup',e=>{if(e.button===0)firing=false;if(e.button===2){dragLook=false;setScoped(false);}});
  renderer.domElement.addEventListener('mouseleave',()=>{if(fallback){firing=false;dragLook=false;setScoped(false);}});
  renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('mousemove',e=>{if(gameState!=='PLAYING')return;let dx=0,dy=0;if(locked){dx=e.movementX;dy=e.movementY;}else if(fallback&&dragLook){dx=e.clientX-mouseX;dy=e.clientY-mouseY;mouseX=e.clientX;mouseY=e.clientY;}else return;const scale=.0022*sensitivity*(scoped?.38:1);viewSwayX=clamp(viewSwayX-dx*.00005,-.018,.018);viewSwayY=clamp(viewSwayY+dy*.00004,-.015,.015);player.yaw-=dx*scale;player.yaw=Math.atan2(Math.sin(player.yaw),Math.cos(player.yaw));player.pitch=clamp(player.pitch-dy*scale,-1.48,1.48);});
  function toggleSound(){initAudio();audio.muted=!audio.muted;$('sound').textContent=audio.muted?'×':'♪';$('sound').setAttribute('aria-label',audio.muted?'Activer le son':'Couper le son');}
  const gameKeys=new Set(['KeyW','KeyA','KeyZ','KeyQ','KeyS','KeyD','Space','ShiftLeft','ShiftRight','KeyR','Escape','KeyM','KeyG','KeyB','KeyF','KeyT','KeyE','KeyV','KeyX','KeyH','ControlLeft','ControlRight','KeyC','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Numpad1','Numpad2','Numpad3','Numpad4','Numpad5','Numpad6']);
  document.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement)return;
    if(gameState==='COLLECTION'){if(e.code==='Escape'){e.preventDefault();closeCollection();}return;}
    if(e.code==='KeyM'&&!e.repeat){toggleSound();return;}if(e.code==='KeyG'&&!e.repeat){e.preventDefault();cycleQuality();return;}
    if(e.code==='KeyB'){e.preventDefault();if(!e.repeat){if(gameState==='SHOP')closeShop();else openShop();}return;}
    if(gameState==='SHOP'){
      if(e.code==='Escape'){e.preventDefault();if(!e.repeat)closeShop();}
      if(e.code==='Tab'){e.preventDefault();const buttons=[$('closeShop'),...shopCards.map(card=>card.button),ui.potionBuy,...[...abilityShopCards.values()].filter(row=>!row.card.hidden).map(row=>row.button),$('resumeShop')].filter(button=>!button.disabled),index=buttons.indexOf(document.activeElement);buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}
      return;
    }
    if(!matchActive())return;if(gameKeys.has(e.code))e.preventDefault();if(e.code==='Escape'){pauseGame();return;}
    keys.add(e.code);if(e.code==='ShiftLeft'||e.code==='ShiftRight'){ui.scoreboard.hidden=false;updateScoreboard();}
    if(player.dead)return;
    if(isSpike()&&!e.repeat){if(e.code==='KeyH')dropSpike();for(const id of agentDB[selectedAgent].abilities)if(e.code===abilityDB[id].code)useAbility(id);}
    if(e.code==='Space'&&!e.repeat)player.jumpBuffer=.15;if(e.code==='KeyR'&&!e.repeat)beginReload();
    if(e.code==='KeyF'&&!e.repeat)beginDrink();if(e.code==='KeyT'&&!e.repeat)beginKnifeInspect();const slot=e.code.match(/^(?:Digit|Numpad)([1-6])$/);if(slot&&!e.repeat){const index=Number(slot[1])-1;if(drinkTime<=0&&!equipWeapon(index))toast('Achète '+weapons[index].name+' dans la boutique · B',2);}
  });
  document.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='ShiftLeft'||e.code==='ShiftRight')ui.scoreboard.hidden=!(keys.has('ShiftLeft')||keys.has('ShiftRight'));});
  renderer.domElement.addEventListener('wheel',e=>{if(gameState!=='PLAYING'||e.deltaY===0)return;e.preventDefault();const owned=weapons.map((weapon,index)=>inventory.has(weapon.id)?index:-1).filter(index=>index>=0),index=owned.indexOf(equipped);equipWeapon(owned[(index+(e.deltaY>0?1:-1)+owned.length)%owned.length]);},{passive:false});
  window.addEventListener('blur',()=>{clearInput();pauseGame();});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();pauseGame();}});
  $('openShop').addEventListener('click',openShop);$('closeShop').addEventListener('click',closeShop);$('resumeShop').addEventListener('click',closeShop);$('drinkPotion').addEventListener('click',beginDrink);
  for(const id of Object.keys(botDifficulties))$('difficulty'+id).addEventListener('click',()=>setBotDifficulty(id));
  $('fewerBots').addEventListener('click',()=>{$('botCount').value=Number($('botCount').value)-1;updateBotSettings();});$('moreBots').addEventListener('click',()=>{$('botCount').value=Number($('botCount').value)+1;updateBotSettings();});$('botCount').addEventListener('change',updateBotSettings);$('applyBots').addEventListener('click',()=>setBotCount($('botCount').value));
  $('pause').addEventListener('click',pauseGame);$('sound').addEventListener('click',toggleSound);
  $('sensitivity').addEventListener('input',e=>sensitivity=Number(e.target.value));
  function updateShadowQuality(size){if(sun.shadow.mapSize.x!==size){sun.shadow.mapSize.set(size,size);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}sun.shadow.needsUpdate=true;}
  function applyQuality(){
    pixelBudget=qualityMode==='LÉGER'?360000:qualityMode==='ULTRA'?3686400:qualityMode==='ÉLEVÉE'?2073600:1000000;renderer.shadowMap.enabled=true;updateShadowQuality(qualityMode==='ULTRA'?4096:qualityMode==='LÉGER'?512:2048);useAO=qualityMode!=='LÉGER';
    const anisotropy=qualityMode==='ULTRA'?Math.min(8,renderer.capabilities.getMaxAnisotropy()):qualityMode==='LÉGER'?1:Math.min(4,renderer.capabilities.getMaxAnisotropy());for(const tex of pbrTextures){tex.anisotropy=anisotropy;tex.needsUpdate=true;}
    qualityCooldown=1;fastTime=0;$('quality').textContent='QUALITÉ : '+qualityMode;$('qualityQuick').textContent=qualityMode;resize();
  }
  function cycleQuality(){qualityMode=qualityModes[(qualityModes.indexOf(qualityMode)+1)%qualityModes.length];try{localStorage.setItem('melio-go-quality-v2',qualityMode);}catch(error){}applyQuality();toast('Qualité : '+qualityMode+' · G pour changer',2);}
  function adaptQuality(fps,seconds){if(qualityMode!=='AUTO'||gameState!=='PLAYING')return;qualityCooldown=Math.max(0,qualityCooldown-seconds);if(qualityCooldown>0)return;if(fps<45){if(fps<30){useAO=false;updateShadowQuality(1024);}if(fps<19)renderer.shadowMap.enabled=false;pixelBudget=Math.max(180000,pixelBudget*(fps<25?.55:.83));qualityCooldown=1.5;fastTime=0;resize();}else if(fps>68){fastTime+=seconds;if(fastTime>8){pixelBudget=Math.min(1400000,pixelBudget*1.12);if(pixelBudget>800000){renderer.shadowMap.enabled=true;updateShadowQuality(2048);useAO=true;}fastTime=0;qualityCooldown=1.5;resize();}}else fastTime=0;}
  $('quality').addEventListener('click',cycleQuality);$('qualityQuick').addEventListener('click',cycleQuality);
  $('fullscreen').addEventListener('click',()=>{const promise=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();if(promise&&promise.catch)promise.catch(()=>toast('Le plein écran n’est pas disponible dans cette prévisualisation.'));});
  function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();viewCamera.aspect=camera.aspect;viewCamera.updateProjectionMatrix();const maxRatio=qualityMode==='ULTRA'?Math.min(devicePixelRatio,1.5):qualityMode==='ÉLEVÉE'?Math.min(devicePixelRatio,1.25):1;renderRatio=Math.min(maxRatio,Math.sqrt(pixelBudget/(innerWidth*innerHeight)));renderer.setPixelRatio(renderRatio);renderer.setSize(innerWidth,innerHeight);const width=Math.max(1,Math.floor(innerWidth*renderRatio)),height=Math.max(1,Math.floor(innerHeight*renderRatio));
    // Three.js keeps the framebuffer when setSize receives unchanged dimensions.
    const samples=qualityMode==='ULTRA'&&renderer.capabilities.isWebGL2?4:0;
    if(sceneTarget.samples!==samples){
      sceneTarget.dispose();
      sceneTarget.samples=samples;
    }
    sceneTarget.setSize(width,height);postMaterial.uniforms.resolution.value.set(width,height);
    const bloomEnabled=renderer.capabilities.isWebGL2&&(qualityMode==='ÉLEVÉE'||qualityMode==='ULTRA');
    const bw=bloomEnabled?Math.max(1,Math.ceil(width/2)):1,bh=bloomEnabled?Math.max(1,Math.ceil(height/2)):1;
    bloomTargetA.setSize(bw,bh);bloomTargetB.setSize(bw,bh);bloomExtract.uniforms.texel.value.set(1/width,1/height);
    const ratio=qualityMode==='ULTRA'?.67:qualityMode==='ÉLEVÉE'?.5:qualityMode==='AUTO'&&useAO&&pixelBudget>=600000?.38:0;
    mirrorTarget.setSize(Math.max(1,Math.ceil(width*ratio)),Math.max(1,Math.ceil(height*ratio)));
    const fogScale=qualityMode==='ULTRA'?.5:qualityMode==='ÉLEVÉE'?.4:.32;
    fogBuffer.setSize(useAO?Math.ceil(width*fogScale):1,useAO?Math.ceil(height*fogScale):1);
  }
  window.addEventListener('resize',resize);renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();pauseGame();toast('Rendu 3D interrompu. La partie est en pause.',5);});renderer.domElement.addEventListener('webglcontextrestored',()=>{resize();toast('Rendu rétabli. Tu peux reprendre.');});

  function drawRadar(){
  if(isSpike()){drawSpikeRadar();return;}
  const ctx=radar,s=260/64;
  ctx.clearRect(0,0,260,260);
  ctx.fillStyle='#0F1923';ctx.fillRect(0,0,260,260);
  ctx.strokeStyle='#1A2733';ctx.lineWidth=1;
  ctx.beginPath();
  for(let i=0;i<260;i+=32){
    ctx.moveTo(i,0);ctx.lineTo(i,260);
    ctx.moveTo(0,i);ctx.lineTo(260,i);
  }
  ctx.stroke();ctx.fillStyle='#53616A';
  for(let i=0;i<colliders.length;i++){
    const c=colliders[i];
    ctx.fillRect(130+c.minX*s,130+c.minZ*s,(c.maxX-c.minX)*s,(c.maxZ-c.minZ)*s);
  }
  ctx.strokeStyle=capture.state==='CONTESTED'?'#FF4655':'#F2C14E';
  ctx.fillStyle='#F2C14E18';ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(130,130,capture.radius*s,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.font='bold 15px monospace';ctx.textAlign='center';ctx.fillStyle='#F2C14E';ctx.fillText('A',130,135);
  for(let i=0;i<bots.length;i++){
    const bot=bots[i];if(bot.state==='DEAD')continue;
    ctx.fillStyle=teams[bot.team].css;
    ctx.beginPath();ctx.arc(130+bot.x*s,130+bot.z*s,3.6,0,Math.PI*2);ctx.fill();
  }
  if(!player.dead){
    ctx.save();ctx.translate(130+player.x*s,130+player.z*s);ctx.rotate(-player.yaw);
    ctx.fillStyle='#FFFFFF';ctx.strokeStyle='#0F1923';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,7);ctx.lineTo(0,4);ctx.lineTo(-6,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  ctx.lineWidth=1;
}
  function baseUpdateHUD(){
    ui.hp.textContent=player.hp;ui.health.style.width=player.hp+'%';ui.health.style.background=player.hp<=30?'var(--enemy)':'var(--white)';ui.shield.textContent=player.shield;ui.shieldfill.style.width=player.shield+'%';ui.potions.textContent=potionCount;ui.kills.textContent=String(kills).padStart(2,'0');ui.timer.textContent=formatTime(elapsed);ui.ammo.textContent=currentWeapon().melee?'∞':String(ammo).padStart(2,'0');$('ammoReserve').hidden=!!currentWeapon().melee;
    ui.credits.textContent=formatCredits(credits);ui.status.textContent=drinkTime>0?'BOIRE UNE POTION…':inspectionTime>0?'INSPECTION DU KARAMBIT · T':reloadTime>0?'RECHARGEMENT…':currentWeapon().melee?currentWeapon().mode:!player.grounded?'EN L’AIR · DISPERSION FORTE':Math.hypot(player.vx,player.vz)>1.2?'EN MOUVEMENT · DISPERSION':player.crouch>.7?'ACCROUPI · PRÉCISION MAX.':currentWeapon().mode;ui.reload.style.width=reloadTime>0?(1-reloadTime/currentWeapon().reload)*100+'%':'0%';if(!ui.scoreboard.hidden)updateScoreboard();
    ui.bluePercent.textContent=Math.floor(capture.BLUE+1e-7)+' %';ui.redPercent.textContent=Math.floor(capture.RED+1e-7)+' %';ui.blueCapture.style.width=capture.BLUE+'%';ui.redCapture.style.width=capture.RED+'%';ui.captureState.textContent=capture.winner?'DRAPEAU CAPTURÉ · '+teams[capture.winner].name:capture.state==='CONTESTED'?'CONTESTÉ · CAPTURE BLOQUÉE':capture.state==='EMPTY'?'POINT VIDE · PROGRESSION EN PAUSE':teams[capture.state].name+'S · CAPTURE EN COURS';ui.captureState.classList.toggle('contested',capture.state==='CONTESTED');
    const pointColor=capture.state==='CONTESTED'?0xF2C14E:teams[capture.winner||capture.state]?.color||0xF2C14E;pointMat.color.setHex(pointColor);flagMat.color.setHex(pointColor);
    const blue=bots.filter(bot=>bot.team==='BLUE'&&bot.state!=='DEAD').length+(player.dead?0:1),red=bots.filter(bot=>bot.team==='RED'&&bot.state!=='DEAD').length;ui.hostiles.textContent=player.invulnerable>0&&!player.dead?'PROTECTION '+player.invulnerable.toFixed(1)+' s':blue+' BLEUS · '+red+' ROUGES';if(player.dead)$('respawnCountdown').textContent=Math.max(0,playerRespawnAt-elapsed).toFixed(1);drawRadar();
  }
  // Visual only: use shot time, never the aim quaternion or the spread pattern.
  let stride=0,walkWeight=0,turnX=0,turnY=0;
  function cyclePart(t,open,peak,hold,closed){
    return T.MathUtils.smoothstep(t,open,peak)-T.MathUtils.smoothstep(t,hold,closed);
  }
  function animateAction(age){
    akBolt.position.z=equipped===0 ? .071*cyclePart(age,0,.022,.03,.095) : 0;
    pistolSlide.position.z=equipped===4 ? .059*cyclePart(age,0,.025,.048,.134) : 0;
    // Lift the handle, draw the bolt back, push forward and lock.
    sniperBolt.rotation.z=equipped===2 ? .82*cyclePart(age,.095,.23,.64,.79) : 0;
    sniperBolt.position.z=equipped===2 ? .106*cyclePart(age,.20,.38,.48,.68) : 0;
  }
  function poseWeapon(dt){
    const weapon=currentWeapon(),age=elapsed-lastShotAt;
    const reloadPhase=reloadTime>0 ? Math.sin((1-reloadTime/weapon.reload)*Math.PI) : 0;
    // Retain the original M8 and Vector poses and recoil.
    if(weapon.id==='shotgun'||weapon.id==='smg'){
      const bob=gameState==='PLAYING'&&player.grounded ? Math.min(1,Math.hypot(player.vx,player.vz)/7) : 0;
      viewSwayX*=Math.exp(-12*dt);viewSwayY*=Math.exp(-12*dt);
      gun.position.set(.255+Math.sin(elapsed*10)*bob*.008+viewSwayX,
        -.23+Math.cos(elapsed*20)*bob*.006-reloadPhase*.19+viewSwayY,-.60+gunKick);
      gun.rotation.set(-reloadPhase*.48+gunKick*.3,-.015+viewSwayX*.4,
        Math.sin(elapsed*10)*bob*.014-reloadPhase*.32+gunKick*.15);
      return;
    }
    const walking=gameState==='PLAYING'&&player.grounded&&!player.dead;
    const pace=walking ? Math.min(1,Math.hypot(player.vx,player.vz)/7) : 0;
    walkWeight+=(pace-walkWeight)*(1-Math.exp(-11*dt));
    stride=(stride+dt*(4+6*pace)*Math.min(1,pace*5))%(2*Math.PI);
    const follow=1-Math.exp(-21*dt),decay=Math.exp(-11*dt);
    turnX+=(viewSwayX-turnX)*follow;turnY+=(viewSwayY-turnY)*follow;
    viewSwayX*=decay;viewSwayY*=decay;
    const weight=(inspectionTime>0||scoped ? 0 : 1-reloadPhase*.85);
    const sway=turnX*weight,lift=turnY*weight;
    const stepX=Math.sin(stride)*walkWeight*weight,stepY=Math.cos(2*stride)*walkWeight*weight;
    // Immediate impulse, with a longer settling tail on the heavy bolt-action.
    const kick=gunKick*(1+Math.min(age,.35)*(weapon.scope?12:7));
    const pistol=weapon.id==='pistol';
    const rise=kick*(pistol ? 1.24 : weapon.scope ? .64 : .79);
    gun.position.set((weapon.melee ? .30 : pistol ? .21 : .255)+stepX*.009+sway,
      (weapon.melee ? -.245 : pistol ? -.19 : -.23)+stepY*.006+lift-reloadPhase*.19+kick*.1,
      (weapon.melee ? -.50 : pistol ? -.455 : -.60)+kick-stepY*.003);
    gun.rotation.set(-reloadPhase*.48+rise+lift*.62-stepY*.006,
      -.015-sway*.66-stepX*.008,stepX*.019+sway*1.1-reloadPhase*.32+kick*.17);
    animateAction(age);
  }
  function updateVisuals(dt){
    if(matchActive()){for(const bot of bots)if(bot.state!=='DEAD')animateOperator(bot,bot.walkSpeed,dt);animateOperator(playerOperator,Math.hypot(player.vx,player.vz),dt);}
    hitTime=Math.max(0,hitTime-dt);confirmTime=Math.max(0,confirmTime-dt);hurtFlash=Math.max(0,hurtFlash-dt*1.8);toastTime=Math.max(0,toastTime-dt);muzzleTime=Math.max(0,muzzleTime-dt);
    ui.hit.style.opacity=hitTime>0?1:0;ui.confirm.style.opacity=Math.min(1,confirmTime*3);ui.damage.style.opacity=hurtFlash;ui.toast.style.opacity=toastTime>0?1:0;
    ui.cross.style.setProperty('--gap',(5+bloom+inaccuracy()*140)+'px');const flashRatio=muzzleTime/.045;
    flare(muzzleFlash,flashRatio,muzzleTime>0?Math.random()*6:0);
    muzzleLight.intensity=(muzzleProfiles[equipped]?.light??0)*flashRatio;
    for(let i=feedItems.length-1;i>=0;i--){feedItems[i].life-=dt;if(feedItems[i].life<=0){feedItems[i].row.remove();feedItems.splice(i,1);}}
    poseWeapon(dt);
    if(knifeTime>0){const swing=Math.sin((1-knifeTime/.32)*Math.PI);gun.position.x-=swing*.3;gun.position.y+=swing*.12;gun.rotation.z-=swing*1.15;gun.rotation.y+=swing*.3;}
    applyInspectionPose();
    gun.visible=!scoped&&drinkTime<=0&&!player.dead;bottle.visible=drinkTime>0;ui.drink.hidden=drinkTime<=0||gameState!=='PLAYING';
    if(drinkTime>0){const progress=1-drinkTime,raise=Math.min(1,progress/.2)*Math.min(1,drinkTime/.12);bottle.position.set(.24*(1-raise),-.48+.29*raise,-.46+.18*raise);bottle.rotation.set(raise*Math.min(1,progress/.38)*1.13,0,-.18*raise);ui.drinkFill.style.width=progress*100+'%';}
    updateViewArms(dt);
    const positions=flag.geometry.attributes.position.array;for(let i=0;i<positions.length;i+=3)positions[i+2]=flagBase[i+2]+Math.sin(elapsed*3.5+flagBase[i]*4)*.075*(flagBase[i]+.625);flag.geometry.attributes.position.needsUpdate=true;
  }
  function frame(now){
    requestAnimationFrame(frame);const realDt=Math.max(0,(now-lastTime)/1000);lastTime=now;const dt=Math.min(realDt,.1);
    if(gameState==='COLLECTION'){shutterReady=false;renderCollection(dt);return;}
    if(simulationActive()){accumulator+=dt;while(accumulator>=STEP&&simulationActive()){elapsed+=STEP;if(!player.dead&&gameState==='PLAYING')updatePlayer(STEP);else if(player.dead&&!isSpike()&&elapsed>=playerRespawnAt)respawnPlayer();updateBots(STEP);updateCapture(STEP);updateEffects(STEP);accumulator-=STEP;}if(!simulationActive())accumulator=0;}
    else accumulator=0;
    updateCamera();updateVisuals(dt);syncSparks();syncBotVisuals();hudTime+=dt;fpsTime+=realDt;fpsFrames++;if(hudTime>=.1){updateHUD();hudTime=0;}if(fpsTime>=.5){currentFps=Math.round(fpsFrames/fpsTime);$('fps').textContent=currentFps;adaptQuality(currentFps,fpsTime);fpsTime=0;fpsFrames=0;}
    updateSpikeVisuals();renderWorld(realDt);
  }
  let spikeMap=null;
  function rebuildNavigation(){
    walkable.fill(0);freeNodes.length=0;for(const links of navLinks)links.length=0;
    for(let i=0;i<NODES;i++){const p=nodePoint(i);if(freePoint(p.x,p.z,.65)){walkable[i]=1;freeNodes.push(i);}}
    for(const i of freeNodes){const col=i%GRID,row=Math.floor(i/GRID),a=nodePoint(i);for(const n of [col>0?i-1:-1,col<GRID-1?i+1:-1,row>0?i-GRID:-1,row<GRID-1?i+GRID:-1]){if(n<0||!walkable[n])continue;const b=nodePoint(n);if(clearSegment(a.x,a.z,b.x,b.z,.59))navLinks[i].push(n);}}
    teamSpawns.BLUE=freeNodes.filter(n=>nodePoint(n).z>=22);teamSpawns.RED=freeNodes.filter(n=>nodePoint(n).z<=-22);
    coverAnchors.length=0;for(const volume of colliders){if(volume.maxX-volume.minX>25||volume.maxZ-volume.minZ>25)continue;for(const x of [volume.minX-.88,volume.maxX+.88])for(const z of [volume.minZ-.88,volume.maxZ+.88])if(freePoint(x,z,.63))coverAnchors.push({x,z});}
  }
  function makeSiteMarker(site){
    const mat=new T.MeshBasicMaterial({color:site.color,transparent:true,opacity:.8,depthWrite:false}),ring=new T.Mesh(new T.RingGeometry(site.radius-.09,site.radius,64),mat);ring.rotation.x=-Math.PI/2;ring.position.set(site.x,.028,site.z);scene.add(ring);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');ctx.strokeStyle=ctx.fillStyle='#'+site.color.toString(16);ctx.lineWidth=6;ctx.strokeRect(10,10,236,236);ctx.font='bold 170px Arial';ctx.textAlign='center';ctx.fillText(site.id,128,192);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const decal=new T.Mesh(new T.PlaneGeometry(2.3,2.3),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));decal.rotation.x=-Math.PI/2;decal.position.set(site.x,.035,site.z);scene.add(decal);
  }
  function buildSpikeMap(){
    const before=new Set(scene.children);colliders.length=0;worldTargets.length=0;worldTargets.push(floor);
    const concrete=pbr('concrete'),foundation=pbr('sandstone',0xD5BF99),teal=containerBlue.clone(),coral=containerRed.clone();
    westFacade(concrete);block(30,0,1.2,8,61,concrete);block(0,-30,60,8,1.2,foundation);block(0,30,60,8,1.2,foundation);
    const layout=[];
    for(const s of [-1,1])layout.push([s*9,12,1.4,4.9,16],[s*9,-11,1.4,4.9,12],[s*22,-3,9,4.3,1.4],[s*25,10,3,2.1,3],[s*22,3,3,1.35,2.6],[s*24,-13,2.6,2.4,4.2],[s*16,-16,3,1.5,2.8],[s*25,-23,3.5,3.1,2.5]);
    layout.push([0,1,3.3,2.7,4],[0,-12,4,3.7,4],[0,13,2.6,1.2,2.4]);
    for(let i=0;i<layout.length;i++){
      const [x,z,w,h,d]=layout[i],crate=h<2.5,container=h===3.1,mat=crate?woodMat:container?(x<0?teal:coral):concrete;
      const mesh=block(x,z,w,h,d,mat);if(container)colliders[colliders.length-1].material='metal';
      block(x,z,w+.04,.12,d+.04,crate?woodBrace:foundation,false,h);
      if(crate){for(const side of [-1,1]){for(const level of [.12,h-.22])block(x,z+side*(d/2+.025),w,.13,.055,woodBrace,false,level);for(const end of [-1,1])block(x+end*(w/2-.13),z+side*(d/2+.04),.10,h,.05,darkMat,false);}}
      else if(container){for(const side of [-1,1])for(let a=-w/2+.15;a<w/2;a+=.26)block(x+a,z+side*(d/2+.02),.06,h-.15,.05,mat,false,.06);}
      else{block(x,z,w+.05,.25,d+.05,foundation,false,.02);if(d>w)for(const side of [-1,1])block(x+side*(w/2+.02),z,.035,.14,d-.3,x<0?teal:coral,false,3.5);}
    }
    for(const x of [-20,0,20]){block(x,29.27,5,.22,.28,teal,false,4);block(x,-29.27,5,.22,.28,coral,false,4);}
    const boxes=worldTargets.filter(m=>m.userData.worldBlock);worldTargets.splice(2);worldTargets.push(...batchMeshes(boxes,scene));
    for(const site of Object.values(sites)){makeSiteMarker(site);sign(site.id,'SITE / NEXUS',3.3,1.8,site.x,3,-29.32,site.id==='A'?'#F2C14E':'#ECE8E1');}
    sign('NEXUS','ATTAQUANTS / A ←    → B',6,2,0,3,29.32,'#93dacd').rotation.y=Math.PI;sign('DÉFENSE','A ←    MID    → B',6,2,0,3,-29.32,'#e7aa8b');
    for(const site of Object.values(sites)){const label=sign(site.id+' →','PASSAGE LATÉRAL',2.7,1.3,site.x,2.8,19);label.rotation.y=Math.PI;}
    decorateMap('SPIKE');
    return{objects:scene.children.filter(o=>!before.has(o)),colliders:colliders.slice(),targets:worldTargets.slice(),floor:windowLight(bakeGroundAO(pbr('sand',0xffffff,20),colliders))};
  }
  function loadMap(mode){
    for(const o of captureMap.objects)o.visible=mode==='CAPTURE';
    if(mode==='SPIKE'&&!spikeMap)spikeMap=buildSpikeMap();
    if(spikeMap)for(const o of spikeMap.objects)o.visible=mode==='SPIKE';
    const data=mode==='SPIKE'?spikeMap:captureMap;colliders.splice(0,colliders.length,...data.colliders);worldTargets.splice(0,worldTargets.length,...data.targets);floor.material=mode==='SPIKE'?spikeMap.floor:floorMaterial;
    setAtmosphere(mode);rebuildNavigation();
    for(let i=0;i<96;i++)impactMesh.setMatrixAt(i,hiddenMatrix);impactMesh.instanceMatrix.needsUpdate=true;impactIndex=0;
    $('mapLabel').textContent=modes[mode].map+' / '+(mode==='SPIKE'?'SPIKE 5V5':'CAPTURE');$('captureTitle').textContent=mode==='SPIKE'?'NEXUS · SITES A & B':'⚑ DRAPEAU CENTRAL · SITE A';$('scoreMode').textContent=mode==='SPIKE'?'RECHERCHE & DESTRUCTION · 5V5':'BLEU CONTRE ROUGE · CAPTURE DU DRAPEAU';
  }
  function tacticalSpawn(team,actor){
    const attack=team===sd.attackTeam,index=actor===player?0:bots.filter(b=>b.team===team).indexOf(actor)+(team===player.team?1:0),x=[0,-4,4,-8,8][Math.max(0,index)%5];return{x,z:attack?26:-26};
  }

  const spikeMesh=new T.Group();scene.add(spikeMesh);spikeMesh.visible=false;
  const spikeMetal=new T.MeshStandardMaterial({color:0x25393e,metalness:.83,roughness:.28}),spikeGlow=new T.MeshBasicMaterial({color:0x83f5d9,toneMapped:false});
  detailBox(spikeMesh,spikeMetal,0,.20,0,.43,.35,.43);for(const side of [-1,1]){detailBox(spikeMesh,spikeGlow,side*.17,.24,.226,.048,.20,.015);detailBox(spikeMesh,spikeMetal,side*.25,.08,0,.16,.10,.60);}const spikeCore=tube(spikeMesh,spikeGlow,0,.47,0,.068,.22);mergePart(spikeMesh);
  const spawnBarriers=[];
  for(const z of [-20.5,20.5]){const material=new T.MeshBasicMaterial({color:z>0?0x85e3d0:0xf1b493,transparent:true,opacity:.15,side:T.DoubleSide,depthWrite:false});const barrier=new T.Mesh(new T.PlaneGeometry(58,3.6),material);barrier.position.set(0,1.8,z);barrier.visible=false;scene.add(barrier);spawnBarriers.push(barrier);}
  function livingTeam(team){return bots.filter(b=>b.team===team&&actorAlive(b)).concat(player.team===team&&actorAlive(player)?[player]:[]);}
  function siteAt(actor){return Object.values(sites).find(site=>Math.hypot(actor.x-site.x,actor.z-site.z)<site.radius&&actor.y<.15)||null;}
  function resetSpike(){Object.assign(spike,{state:'BASE',x:0,z:24,carrier:null,site:null,timer:45,beep:0});spike.pickupBlockedActor=null;spike.pickupBlockedUntil=0;sd.interact=null;sd.progress=0;sd.defuser=null;spikeMesh.visible=isSpike();}
  function clearAbilities(){
    for(const smoke of sd.smokes){scene.remove(smoke.mesh);smoke.mesh.geometry.dispose();smoke.mesh.material.dispose();}sd.smokes.length=0;
    for(const projectile of sd.projectiles){scene.remove(projectile.mesh);projectile.mesh.geometry.dispose();projectile.mesh.material.dispose();}sd.projectiles.length=0;
    sd.dashLeft=sd.healLeft=0;for(const bot of bots){bot.revealUntil=0;if(bot.reveal)bot.reveal.visible=false;}
  }
  function beginSpikeMatch(){
    Object.assign(sd,{round:1,BLUE:0,RED:0,winner:null,reason:'',clock:0});for(const id of Object.keys(abilityCharges))abilityCharges[id]=0;beginSpikeRound(true);
  }
  function beginSpikeRound(first=false){
    resetFX();
    clearAbilities();sd.attackTeam=sd.round%2?'BLUE':'RED';sd.targetSite=sd.round%2?'A':'B';sd.phase='BUY';sd.buyLeft=sd.buyDuration;sd.roundLeft=sd.roundDuration;sd.endLeft=0;sd.reason='';sd.defuser=null;resetSpike();
    const point=tacticalSpawn(player.team,player),died=player.dead;
    if(!first&&died){inventory.clear();inventory.set('assault',{ammo:30});inventory.set('knife',{ammo:0});equipped=0;}
    for(const weapon of weapons)if(inventory.has(weapon.id))inventory.get(weapon.id).ammo=weapon.magazine;
    Object.assign(player,{x:point.x,z:point.z,y:0,vx:0,vz:0,vy:0,yaw:sd.attackTeam===player.team?0:Math.PI,pitch:0,hp:100,shield:100,dead:false,grounded:true,crouch:0,invulnerable:0});
    ammo=inventory.get(currentWeapon().id).ammo;reloadTime=shootCooldown=knifeTime=recoil=gunKick=0;resetSpray();clearInput();cancelDrink();setWeaponModel();
    bots.forEach((bot,i)=>{spawnBot(bot);bot.invulnerable=0;bot.sdSite=i%2?'B':'A';bot.sdPatrol=0;bot.sdGoal=null;bot.sdChannel=null;bot.respawnAt=Infinity;});
    ui.death.hidden=true;ui.cross.hidden=false;ui.shop.hidden=true;$('roundBanner').hidden=true;
    if(gameState==='RESPAWNING')gameState='PLAYING';for(const barrier of spawnBarriers)barrier.visible=true;updateCamera();updateHUD();
    if(!first)toast('MANCHE '+sd.round+' · '+(sd.attackTeam===player.team?'ATTAQUE':'DÉFENSE')+' · 30 s pour acheter',3);
  }
  function endSpikeRound(team,reason){
    if(!isSpike()||!['LIVE','PLANTED'].includes(sd.phase))return false;
    sd.phase='ROUND_END';sd[team]++;sd.reason=reason;sd.endLeft=5;sd.interact=null;sd.progress=0;sd.dashLeft=sd.healLeft=0;firing=false;cancelDrink();clearInput();credits=Math.min(9000,credits+(team===player.team?2800:1900));
    ui.death.hidden=true;$('roundBanner').hidden=false;$('roundResult').textContent=team===player.team?'MANCHE GAGNÉE':'MANCHE PERDUE';$('roundReason').textContent=reason+' · '+sd.BLUE+' — '+sd.RED;$('roundNext').textContent='Prochaine manche dans 5 s';tone(team===player.team?660:170,.3,.06,'triangle',team===player.team?980:95);updateHUD();return true;
  }
  function pickupSpike(actor){
    if(!isSpike()||!['BUY','LIVE'].includes(sd.phase)||!['BASE','DROPPED'].includes(spike.state)||!actorAlive(actor)||actor.team!==sd.attackTeam||actor.y>.6||Math.hypot(actor.x-spike.x,actor.z-spike.z)>1.4)return false;
    if(spike.pickupBlockedActor===actor&&sd.clock<spike.pickupBlockedUntil)return false;spike.state='CARRIED';spike.carrier=actor;if(actor===player)toast('SPIKE RÉCUPÉRÉE · E sur A ou B pour poser · H pour lâcher',3);return true;
  }
  function dropSpike(actor=player){
    if(!isSpike()||spike.state!=='CARRIED'||spike.carrier!==actor)return false;
    spike.pickupBlockedActor=actor;spike.pickupBlockedUntil=sd.clock+1;spike.state='DROPPED';spike.x=actor.x;spike.z=actor.z;spike.carrier=null;sd.interact=null;sd.progress=0;return true;
  }
  function requestedInteraction(actor){
    if(!actorAlive(actor)||actor.y>.15)return null;
    if(actor===player&&(gameState!=='PLAYING'||!keys.has('KeyE')||drinkTime>0||reloadTime>0||sd.healLeft>0||sd.dashLeft>0))return null;
    if(actor!==player&&!actor.sdChannel)return null;
    if(spike.state==='CARRIED'&&spike.carrier===actor&&actor.team===sd.attackTeam){const site=siteAt(actor);if(site)return{actor,kind:'PLANT',site:site.id,duration:spike.plantDuration};}
    if(spike.state==='PLANTED'&&actor.team!==sd.attackTeam&&Math.hypot(actor.x-spike.x,actor.z-spike.z)<1.6)return{actor,kind:'DEFUSE',site:spike.site,duration:spike.defuseDuration};return null;
  }
  function updateSpikeInteraction(dt){
    let action=requestedInteraction(player);if(!action)for(const bot of bots){action=requestedInteraction(bot);if(action)break;}
    if(!action){sd.interact=null;sd.progress=0;return;}
    const actor=action.actor;
    if(actor===player&&(Math.hypot(player.vx,player.vz)>.5||!player.grounded)){sd.interact=null;sd.progress=0;return;}
    if(sd.interact?.actor!==actor||sd.interact?.kind!==action.kind||sd.interact?.site!==action.site)sd.progress=0;
    sd.interact=action;sd.progress+=dt;actor.vx=actor.vz=0;if(actor===player){firing=false;cancelKnifeInspect();setScoped(false);}
    if(sd.progress+1e-7<action.duration)return;
    if(action.kind==='PLANT'){
      spike.state='PLANTED';spike.carrier=null;spike.x=actor.x;spike.z=actor.z;spike.site=action.site;spike.timer=45;spike.beep=0;sd.phase='PLANTED';sd.defuser=null;if(actor===player)credits=Math.min(9000,credits+300);toast('SPIKE POSÉE SUR '+spike.site+' · 45 SECONDES',3);tone(720,.18,.08,'sine',1050);
    }else{spike.state='DEFUSED';endSpikeRound(actor.team,'Spike désamorcée sur '+spike.site);}
    sd.interact=null;sd.progress=0;
  }
  function updateSpike(dt){
    if(!isSpike()||!simulationActive())return;sd.clock+=dt;
    if(sd.phase==='ROUND_END'){
      sd.endLeft=Math.max(0,sd.endLeft-dt);$('roundNext').textContent='Prochaine manche dans '+Math.ceil(sd.endLeft)+' s';
      if(sd.endLeft<=1e-7){if(sd.BLUE>=sd.targetScore||sd.RED>=sd.targetScore){sd.winner=sd.BLUE>sd.RED?'BLUE':'RED';sd.phase='MATCH_END';gameState='VICTORY';clearInput();showMenu('VICTORY');if(document.pointerLockElement)document.exitPointerLock();}else{sd.round++;beginSpikeRound();}}return;
    }
    if(sd.phase==='BUY'){
      if(spike.state==='BASE'||spike.state==='DROPPED')pickupSpike(player);
      sd.buyLeft=Math.max(0,sd.buyLeft-dt);
      if(sd.buyLeft<=1e-7){sd.phase='LIVE';sd.liveAt=sd.clock;for(const barrier of spawnBarriers)barrier.visible=false;for(const bot of bots)bot.sense=0;toast('MANCHE '+sd.round+' · '+(sd.attackTeam===player.team?'ATTAQUE LES SITES':'DÉFENDS A ET B'),3);
        if(gameState==='SHOP'){gameState='PAUSED';ui.shop.hidden=true;showMenu('PAUSED');ui.desc.textContent='La phase d’achat est terminée. Clique sur Reprendre pour entrer dans la manche.';}}
      return;
    }
    if(!['LIVE','PLANTED'].includes(sd.phase))return;
    if(spike.state==='CARRIED'){
      if(!actorAlive(spike.carrier))dropSpike(spike.carrier);else{spike.x=spike.carrier.x;spike.z=spike.carrier.z;}
    }
    if(['BASE','DROPPED'].includes(spike.state)){
      if(!pickupSpike(player)&&(spike.state==='DROPPED'||sd.attackTeam!==player.team||sd.clock-sd.liveAt>4))for(const bot of bots)if(pickupSpike(bot))break;
    }
    // Explosion is authoritative: a defuse finishing after the deadline cannot win.
    if(sd.phase==='PLANTED'){
      spike.timer=Math.max(0,spike.timer-dt);spike.beep-=dt;
      if(spike.beep<=0){tone(740,.045,.03,'sine',880);spike.beep=Math.max(.14,spike.timer/45*.9);}
      if(spike.timer<=1e-7){spike.state='EXPLODED';burst(new T.Vector3(spike.x,1,spike.z),0x8ef8df,90);hurtFlash=.8;tone(55,.5,.13,'sawtooth',20);endSpikeRound(sd.attackTeam,'Explosion de la Spike sur '+spike.site);return;}
    }else sd.roundLeft=Math.max(0,sd.roundLeft-dt);
    updateSpikeInteraction(dt);if(sd.phase==='ROUND_END')return;
    const defenders=sd.attackTeam==='BLUE'?'RED':'BLUE',attackAlive=livingTeam(sd.attackTeam).length,defendAlive=livingTeam(defenders).length;
    if(!defendAlive){endSpikeRound(sd.attackTeam,'Défenseurs éliminés');return;}
    if(!attackAlive&&spike.state!=='PLANTED'){endSpikeRound(defenders,'Attaquants éliminés');return;}
    if(sd.phase==='LIVE'&&sd.roundLeft<=1e-7)endSpikeRound(defenders,'Temps écoulé · aucun site armé');
  }
  function spikePrompt(){
    if(player.dead)return 'SPECTATEUR · aucun respawn avant la prochaine manche';
    if(sd.phase==='BUY')return 'B · acheter des armes et pouvoirs — '+Math.ceil(sd.buyLeft)+' s';
    if(sd.phase==='ROUND_END')return sd.reason;
    if(spike.state==='CARRIED'&&spike.carrier===player)return siteAt(player)?'MAINTIENS E · POSER LA SPIKE (4 s)':'PORTEUR DE LA SPIKE · rejoins le site A ou B';
    if(spike.state==='PLANTED')return player.team!==sd.attackTeam?(Math.hypot(player.x-spike.x,player.z-spike.z)<1.6?'MAINTIENS E · DÉSAMORCER (7 s)':'REJOINS '+spike.site+' · DÉSAMORCE LA SPIKE'):'DÉFENDS LA SPIKE SUR '+spike.site;
    return player.team===sd.attackTeam?(spike.state==='CARRIED'?'ESCORTE LE PORTEUR · SITE '+sd.targetSite:'RÉCUPÈRE LA SPIKE · repère ◇ sur la carte'):'PROTÈGE LES SITES A ET B';
  }
  function updateSpikeHUD(){
    $('spikeHUD').hidden=!isSpike();$('abilityHUD').hidden=!isSpike();$('spikeInteract').hidden=!isSpike()||!sd.interact;
    if(!isSpike())return;ui.bluePercent.textContent=sd.BLUE;ui.redPercent.textContent=sd.RED;ui.timer.textContent=formatTime(Math.ceil(sd.phase==='BUY'?sd.buyLeft:sd.phase==='PLANTED'?spike.timer:sd.phase==='ROUND_END'?sd.endLeft:sd.roundLeft));
    const phase=sd.phase==='BUY'?'ACHATS':sd.phase==='PLANTED'?'SPIKE POSÉE':sd.phase==='ROUND_END'?'FIN DE MANCHE':'COMBAT';
    $('spikePhase').textContent='MANCHE '+sd.round+' · '+phase;$('spikeSide').textContent=(sd.attackTeam===player.team?'ATTAQUE':'DÉFENSE')+' · PREMIER À '+sd.targetScore;
    $('spikePrompt').textContent=spikePrompt();ui.captureState.textContent=spike.state==='PLANTED'?'SITE '+spike.site+' · '+Math.ceil(spike.timer)+' s avant explosion':sd.attackTeam===player.team?'ATTAQUANTS · POSE SUR A OU B':'DÉFENSEURS · PROTÈGE A ET B';
    ui.blueCapture.style.width=sd.BLUE/sd.targetScore*100+'%';ui.redCapture.style.width=sd.RED/sd.targetScore*100+'%';ui.captureState.classList.toggle('contested',sd.phase==='PLANTED');
    if(sd.interact){$('spikeAction').textContent=(sd.interact.actor===player?'':actorName(sd.interact.actor)+' · ')+(sd.interact.kind==='PLANT'?'POSE EN COURS':'DÉSAMORÇAGE')+' · '+Math.max(0,sd.interact.duration-sd.progress).toFixed(1)+' s';$('spikeProgress').style.width=Math.min(100,sd.progress/sd.interact.duration*100)+'%';}
    $('abilityHUD').textContent=agentDB[selectedAgent].name+'  |  '+agentDB[selectedAgent].abilities.map(id=>abilityDB[id].key+' · '+abilityDB[id].name+' ×'+abilityCharges[id]).join('   /   ')+(sd.healLeft>0?' · SOIN…':'');
    $('shopNote').textContent='Phase d’achat · '+Math.ceil(sd.buyLeft)+' s restantes · Le décompte continue';
    if(player.dead){$('deathText').textContent='Spectateur · '+(sd.phase==='ROUND_END'?'Prochaine manche dans '+Math.ceil(sd.endLeft)+' s':'Tes coéquipiers continuent la manche.');}
  }
  function updateSpikeVisuals(){
    spikeMesh.visible=isSpike()&&['BASE','DROPPED','PLANTED'].includes(spike.state);if(spikeMesh.visible){spikeMesh.position.set(spike.x,.04,spike.z);spikeGlow.color.setHex(spike.state==='PLANTED'?(Math.sin(sd.clock*(spike.timer<10?18:7))>0?0xff8867:0x86f9d5):0x86f9d5);}
    if(isSpike()&&player.dead){const ally=bots.find(b=>b.team===player.team&&actorAlive(b));if(ally){camera.position.set(ally.x,1.78,ally.z);camera.rotation.set(0,ally.group.rotation.y+Math.PI,0,'YXZ');}else{camera.position.set(spike.x+6,10,spike.z+7);camera.lookAt(spike.x,0,spike.z);}camera.updateMatrixWorld();}
  }

  function canSeeActor(observer,target){
    if(!clearSegment(observer.x,observer.z,target.x,target.z,.035))return false;
    const ax=observer.x,az=observer.z,bx=target.x,bz=target.z,dx=bx-ax,dz=bz-az,den=dx*dx+dz*dz;
    for(const cloud of sd.smokes){const t=den>1e-7?clamp(((cloud.x-ax)*dx+(cloud.z-az)*dz)/den,0,1):0,ox=ax+dx*t-cloud.x,oz=az+dz*t-cloud.z;if(ox*ox+oz*oz<cloud.radius*cloud.radius)return false;}return true;
  }
  function tacticalGoal(bot){
    const attacker=bot.team===sd.attackTeam;bot.sdChannel=null;
    if(spike.state==='PLANTED'){
      if(!attacker){
        if(!actorAlive(sd.defuser))sd.defuser=bots.filter(b=>b.team!==sd.attackTeam&&actorAlive(b)).sort((a,b)=>Math.hypot(a.x-spike.x,a.z-spike.z)-Math.hypot(b.x-spike.x,b.z-spike.z))[0]||null;
        if(bot===sd.defuser){if(Math.hypot(bot.x-spike.x,bot.z-spike.z)<1.4)bot.sdChannel='DEFUSE';return{x:spike.x,z:spike.z};}
      }
      const angle=bot.index*2.4+Math.floor(sd.clock/3)*.7,radius=attacker?3.2:3.8;const goal={x:spike.x+Math.cos(angle)*radius,z:spike.z+Math.sin(angle)*radius};return freePoint(goal.x,goal.z,.6)?goal:{x:spike.x,z:spike.z};
    }
    if(attacker){
      if(spike.state==='BASE'||spike.state==='DROPPED'){
        const recover=bots.filter(b=>b.team===sd.attackTeam&&actorAlive(b)).sort((a,b)=>Math.hypot(a.x-spike.x,a.z-spike.z)-Math.hypot(b.x-spike.x,b.z-spike.z))[0];
        if(bot===recover)return{x:spike.x,z:spike.z};
      }
      const carrier=spike.carrier,site=carrier===player?(siteAt(player)||Object.values(sites).reduce((a,b)=>Math.hypot(player.x-a.x,player.z-a.z)<Math.hypot(player.x-b.x,player.z-b.z)?a:b)):sites[sd.targetSite];
      if(carrier===bot){if(siteAt(bot))bot.sdChannel='PLANT';return{x:site.x,z:site.z};}
      const offset=(bot.index%3-1)*1.7,goal={x:site.x+offset,z:site.z+(bot.index%2?2:-2)};return freePoint(goal.x,goal.z,.6)?goal:{x:site.x,z:site.z};
    }
    const site=sites[bot.sdSite||'A'];
    if(!bot.sdGoal||sd.clock>=bot.sdPatrol||Math.hypot(bot.x-bot.sdGoal.x,bot.z-bot.sdGoal.z)<.6){
      const angle=bot.index*2.4+sd.clock*.5,radius=2.2;bot.sdGoal={x:site.x+Math.cos(angle)*radius,z:site.z+Math.sin(angle)*radius};bot.sdPatrol=sd.clock+2.2;if(!freePoint(bot.sdGoal.x,bot.sdGoal.z,.6))bot.sdGoal={x:site.x,z:site.z};
    }return bot.sdGoal;
  }
  function updateSpikeBots(dt){
    if(!['LIVE','PLANTED'].includes(sd.phase)){for(const bot of bots){bot.walkSpeed=0;bot.flash.visible=false;}return;}
    const cfg=botConfig();
    for(const bot of bots){
      if(!actorAlive(bot))continue;bot.invulnerable=0;bot.sense-=dt;bot.repath-=dt;bot.fire-=dt;bot.strafeTimer-=dt;bot.coverCooldown-=dt;
      bot.hitFlash=Math.max(0,bot.hitFlash-dt);bot.flashTime=Math.max(0,bot.flashTime-dt);flare(bot.flash,bot.flashTime/.06,bot.shotsFired*2.4);
      if(bot.reloadUntil>0&&elapsed>=bot.reloadUntil){bot.rounds=30;bot.reloadUntil=0;bot.fire=.12;}
      if(bot.rounds<=0&&bot.reloadUntil===0){bot.reloadUntil=elapsed+cfg.reload;bot.burstLeft=0;}
      if(bot.sense<=0||bot.target&&!actorAlive(bot.target))perceiveBot(bot,cfg);
      let goal=tacticalGoal(bot),visible=bot.targetVisible&&actorAlive(bot.target)&&canSeeActor(bot,bot.target);
      if(bot.strafeTimer<=0){bot.strafeDir*=-1;bot.strafeTimer=cfg.switchMin+Math.random()*(cfg.switchMax-cfg.switchMin);}
      if(bot.sdChannel){bot.vx=bot.vz=bot.walkSpeed=0;bot.state=bot.sdChannel;bot.targetVisible=false;bot.flash.visible=false;bot.group.position.set(bot.x,0,bot.z);continue;}
      if(visible&&cfg.cover&&spike.carrier!==bot&&sd.defuser!==bot&&bot.coverCooldown<=0&&(bot.hitFlash>0||bot.reloadUntil>0)){
        bot.coverGoal=findBotCover(bot);bot.coverUntil=elapsed+1.3;bot.coverCooldown=3+Math.random()*2;
      }
      if(bot.coverGoal&&elapsed<bot.coverUntil)goal=bot.coverGoal;else bot.coverGoal=null;
      bot.state=bot.coverGoal?'COVER':visible?'ATTACK':spike.state==='PLANTED'?'ROTATE':bot.team===sd.attackTeam?'ADVANCE':'PATROL';
      const waypoint=botWaypoint(bot,goal),dx=waypoint.x-bot.x,dz=waypoint.z-bot.z,distance=Math.hypot(dx,dz),goalDistance=Math.hypot(goal.x-bot.x,goal.z-bot.z);let mx=distance>.24?dx/distance*cfg.speed:0,mz=distance>.24?dz/distance*cfg.speed:0;
      if(visible&&!bot.coverGoal){
        const tx=bot.lastSeen.x-bot.x,tz=bot.lastSeen.z-bot.z,len=Math.max(.1,Math.hypot(tx,tz)),carrier=spike.carrier===bot||sd.defuser===bot,strength=carrier?.10:goalDistance>4?.35:1;
        mx-=tz/len*cfg.strafe*bot.strafeDir*strength;mz+=tx/len*cfg.strafe*bot.strafeDir*strength;
        if(goalDistance<3&&!carrier){mx*=.75;mz*=.75;}
      }
      const intended=Math.hypot(mx,mz);if(intended>cfg.speed){mx*=cfg.speed/intended;mz*=cfg.speed/intended;}
      for(const other of [player,...bots]){if(other===bot||!actorAlive(other))continue;const x=bot.x-other.x,z=bot.z-other.z,len=Math.hypot(x,z);if(len>.001&&len<.95){mx+=x/len*(.95-len)*3;mz+=z/len*(.95-len)*3;}}
      const oldX=bot.x,oldZ=bot.z,blend=1-Math.exp(-13*dt);bot.vx+=(mx-bot.vx)*blend;bot.vz+=(mz-bot.vz)*blend;moveCircle(bot,bot.vx*dt,bot.vz*dt,.43,1.98);bot.vx=(bot.x-oldX)/dt;bot.vz=(bot.z-oldZ)/dt;bot.walkSpeed=Math.hypot(bot.vx,bot.vz);
      bot.stuck=bot.walkSpeed<.15&&intended>1?bot.stuck+dt:0;if(bot.stuck>.4){bot.repath=0;bot.path.length=0;bot.strafeDir*=-1;bot.coverGoal=null;bot.stuck=0;}
      if(visible){const age=Math.min(.14,elapsed-bot.seenAt);botAim.copy(bot.lastSeen).addScaledVector(bot.seenVelocity,age);botAim.y=bot.lastSeen.y+(bot.headAim?bot.seenHead:bot.seenBody);bot.aimPoint.lerp(botAim,1-Math.exp(-cfg.tracking*dt));}
      const faceX=visible?bot.aimPoint.x-bot.x:bot.vx,faceZ=visible?bot.aimPoint.z-bot.z:bot.vz;let delta=0;
      if(Math.hypot(faceX,faceZ)>.01){delta=Math.atan2(Math.sin(Math.atan2(faceX,faceZ)-bot.group.rotation.y),Math.cos(Math.atan2(faceX,faceZ)-bot.group.rotation.y));bot.group.rotation.y+=clamp(delta,-cfg.turn*dt,cfg.turn*dt);}
      bot.group.position.set(bot.x,0,bot.z);bot.label.visible=bot.team===player.team&&Math.hypot(player.x-bot.x,player.z-bot.z)<14;bot.health.visible=bot.label.visible;if(bot.health.visible)bot.health.lookAt(camera.position);
      if(visible&&elapsed>=bot.reactionUntil&&bot.fire<=0&&bot.reloadUntil===0&&Math.abs(delta)<.17){
        if(bot.burstLeft<=0){bot.burstLeft=cfg.burst;bot.headAim=Math.random()<cfg.head;}
        if(enemyShot(bot,bot.target)){bot.burstLeft--;bot.fire=bot.burstLeft>0?cfg.shot:cfg.rest*(.9+Math.random()*.2);}else bot.fire=.13;
      }
    }
  }

  function buyAbility(id){
    const ability=abilityDB[id];if(!isSpike()||gameState!=='SHOP'||sd.phase!=='BUY'||!ability||!agentDB[selectedAgent].abilities.includes(id))return false;
    if(abilityCharges[id]>=ability.max||credits<ability.price){ui.shopMessage.textContent=abilityCharges[id]>=ability.max?'Charges déjà au maximum.':'Crédits insuffisants.';return false;}
    credits-=ability.price;abilityCharges[id]++;ui.shopMessage.textContent=ability.name+' achetée · '+ability.key+' pendant la manche.';renderShop();updateHUD();return true;
  }
  function launchAbilityProjectile(kind){
    const direction=new T.Vector3();updateCamera();camera.getWorldDirection(direction);
    const mesh=new T.Mesh(new T.SphereGeometry(.11,10,8),new T.MeshBasicMaterial({color:kind==='smoke'?0xabc8ff:0x91f8d6,toneMapped:false}));mesh.position.set(player.x,player.y+1.45,player.z);scene.add(mesh);
    sd.projectiles.push({kind,mesh,velocity:direction.multiplyScalar(16).add(new T.Vector3(0,4.5,0)),life:1.3});
  }
  function deployAbility(kind,point){
    if(kind==='smoke'){
      const radius=3.4,mesh=new T.Mesh(new T.SphereGeometry(radius,24,16),new T.MeshStandardMaterial({color:0x8792a5,roughness:1,metalness:0,side:T.DoubleSide,transparent:false}));mesh.position.set(point.x,1.25,point.z);scene.add(mesh);sd.smokes.push({mesh,x:point.x,z:point.z,radius,life:12});toast('FUMIGÈNE ACTIVE · 12 s',1.5);
      // Clear any previously seen target immediately; memories keep only the last known position.
      for(const bot of bots)bot.sense=0;
    }else{
      let revealed=0;for(const bot of bots)if(bot.team!==player.team&&actorAlive(bot)&&Math.hypot(bot.x-point.x,bot.z-point.z)<=22){bot.revealUntil=sd.clock+5;revealed++;}
      burst(new T.Vector3(point.x,.8,point.z),0x83ffdb,30);toast('SONDE · '+revealed+' ENNEMI'+(revealed>1?'S':'')+' RÉVÉLÉ'+(revealed>1?'S':'')+' / 5 s',2);tone(1100,.22,.055,'sine',420);
    }
  }
  function useAbility(id){
    if(!isSpike()||!sdCombat()||gameState!=='PLAYING'||player.dead||sd.interact?.actor===player||drinkTime>0||sd.healLeft>0||sd.dashLeft>0||!agentDB[selectedAgent].abilities.includes(id))return false;
    if(abilityCharges[id]<=0){toast('Achète '+abilityDB[id].name+' avec B pendant la phase d’achat.',2);return false;}
    if(id==='heal'&&player.hp>=100){toast('Tes PV sont déjà au maximum.',1.6);return false;}
    abilityCharges[id]--;cancelKnifeInspect();
    if(id==='smoke'||id==='radar')launchAbilityProjectile(id);
    else if(id==='dash'){sd.dashLeft=.18;sd.dashX=-Math.sin(player.yaw)*28;sd.dashZ=-Math.cos(player.yaw)*28;tone(200,.15,.045,'triangle',60);}
    else{sd.healLeft=1;firing=false;setScoped(false);tone(400,.15,.045,'sine',800);}
    updateHUD();return true;
  }
  function updateAbilities(dt){
    if(!isSpike())return;
    if(sd.healLeft>0){sd.healLeft=Math.max(0,sd.healLeft-dt);if(sd.healLeft<1e-7){sd.healLeft=0;if(!player.dead){player.hp=Math.min(100,player.hp+50);toast('SECOND SOUFFLE · +50 PV',1.5);}}}
    for(let i=sd.smokes.length-1;i>=0;i--){const cloud=sd.smokes[i];cloud.life-=dt;cloud.mesh.rotation.y+=dt*.045;if(cloud.life<=0){scene.remove(cloud.mesh);cloud.mesh.geometry.dispose();cloud.mesh.material.dispose();sd.smokes.splice(i,1);for(const bot of bots)bot.sense=0;}}
    for(let i=sd.projectiles.length-1;i>=0;i--){
      const p=sd.projectiles[i],origin=p.mesh.position,step=p.velocity.clone().multiplyScalar(dt),length=step.length(),direction=step.clone().normalize();let hit=null;
      for(const wall of colliders){const cross=rayInterval(origin,direction,wall);if(cross&&cross.enter<=length&&cross.exit>0&&(!hit||cross.enter<hit.enter))hit=cross;}
      if(hit)origin.addScaledVector(direction,Math.max(0,hit.enter-.12));else origin.add(step);p.velocity.y-=12*dt;p.life-=dt;
      if(hit||origin.y<=.12||p.life<=0){origin.y=Math.max(.12,origin.y);deployAbility(p.kind,origin);scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();sd.projectiles.splice(i,1);}
    }
    for(const bot of bots)if(bot.reveal){bot.reveal.visible=actorAlive(bot)&&bot.team!==player.team&&bot.revealUntil>sd.clock;bot.reveal.position.set(bot.x,0,bot.z);bot.reveal.rotation.y=bot.group.rotation.y;}
  }
  const revealMaterial=new T.MeshBasicMaterial({color:0x82ffe1,wireframe:true,depthTest:false,depthWrite:false,transparent:true,opacity:.72,toneMapped:false});
  const revealGeometry=new T.CapsuleGeometry(.28,.62,3,8),revealHead=new T.SphereGeometry(.19,8,6);
  function attachReveal(bot){
    const root=new T.Group(),body=new T.Mesh(revealGeometry,revealMaterial),head=new T.Mesh(revealHead,revealMaterial);body.position.y=1.15;head.position.y=1.76;root.add(body,head);
    for(const side of [-1,1]){const leg=new T.Mesh(revealGeometry,revealMaterial);leg.scale.set(.55,.75,.55);leg.position.set(side*.13,.40,0);root.add(leg);const arm=new T.Mesh(revealGeometry,revealMaterial);arm.scale.set(.4,.55,.4);arm.rotation.x=-.85;arm.position.set(side*.29,1.24,.16);root.add(arm);}
    root.traverse(o=>o.renderOrder=90);root.visible=false;scene.add(root);bot.reveal=root;bot.revealUntil=0;
  }

  const baseWeaponMaterials=new Map(),skinMaterials=new Map(),skinTextures=new Map();
  for(const model of [displayAK,...weaponModels])model.traverse(mesh=>{if(mesh.isMesh)baseWeaponMaterials.set(mesh,mesh.material);});
  function skinTexture(id){
  if(skinTextures.has(id))return skinTextures.get(id);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');
  ctx.fillStyle=id==='GOLD'?'#CDA85E':'#1A2733';ctx.fillRect(0,0,256,256);
  if(id==='GOLD'){
    const gradient=ctx.createLinearGradient(0,0,256,256);gradient.addColorStop(0,'#ECD294');gradient.addColorStop(.45,'#CDA85E');gradient.addColorStop(1,'#A67E43');ctx.fillStyle=gradient;ctx.fillRect(0,0,256,256);
    ctx.strokeStyle='#F1DCAC';ctx.lineWidth=3;ctx.strokeRect(12,12,232,232);
    ctx.fillStyle='rgba(255,244,211,.09)';for(let i=0;i<7;i++)ctx.fillRect(0,20+i*34,256,5);
  }else{
    ctx.fillStyle='#2E8F8A';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(154,0);ctx.lineTo(83,256);ctx.lineTo(0,256);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#3FD1C7';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(178,0);ctx.lineTo(107,256);ctx.stroke();
    ctx.fillStyle='#FF4655';ctx.fillRect(181,44,48,7);ctx.fillStyle='#ECE8E1';ctx.fillRect(190,67,23,3);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,2);skinTextures.set(id,map);return map;
}
  function applyWeaponSkin(index){
    const weapon=weapons[index],id=skinSelection[weapon.id]||'CLASSIC';
    const apply=mesh=>{
      if(!mesh.isMesh)return;const base=baseWeaponMaterials.get(mesh);if(!base)return;
      if(id==='CLASSIC'||base.roughness<.1||base.userData.fixedFinish){mesh.material=base;return;}
      const key=weapon.id+':'+id+':'+base.uuid;
      if(!skinMaterials.has(key)){const mat=base.clone(),style=skinDB[id];mat.color.setHex(0xffffff);mat.map=skinTexture(id);mat.metalness=style.metalness;mat.roughness=style.roughness;mat.normalScale.set(.15,.15);mat.bumpScale=.001;mat.envMapIntensity=.85;if(id==='CYBER'){mat.emissive.setHex(0x3FD1C7);mat.emissiveIntensity=.09;}
        if(base.userData.wornSteel){mat.roughness=id==='GOLD'?.48:.6;polishSteel(mat);}
        mat.needsUpdate=true;skinMaterials.set(key,mat);}
      mesh.material=skinMaterials.get(key);
    };
    weaponModels[index].traverse(apply);
    if(index===0)displayAK.traverse(apply);
  }
  function chooseSkin(weaponId,id){
    if(!Object.hasOwn(skinSelection,weaponId)||!Object.hasOwn(skinDB,id))return false;skinSelection[weaponId]=id;try{localStorage.setItem('melio-go-skins',JSON.stringify(skinSelection));}catch(error){}
    applyWeaponSkin(weapons.findIndex(w=>w.id===weaponId));if(gameState==='COLLECTION')refreshCollection();return true;
  }
  const collectionScene=new T.Scene(),collectionCamera=new T.PerspectiveCamera(37,1,.01,20);collectionScene.background=new T.Color(0x172426);collectionScene.environment=environment;
  const collectionLight=new T.DirectionalLight(sunTint,2.55);collectionLight.position.copy(sunDir);collectionScene.add(collectionLight);
  let collectionWeapon='assault',collectionModel=null,collectionReturn='MENU',collectionAngle=-.75,collectionDrag=false,collectionPointer=0;
  function refreshCollection(){
    if(collectionModel)collectionScene.remove(collectionModel);const index=weapons.findIndex(w=>w.id===collectionWeapon);applyWeaponSkin(index);collectionModel=(index===0?displayAK:weaponModels[index]).clone(true);collectionModel.visible=true;collectionModel.position.set(0,0,0);collectionModel.rotation.set(0,0,0);collectionModel.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(collectionModel),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),scale=1.3/Math.max(size.x,size.y,size.z);const pivot=new T.Group();collectionModel.position.sub(center);pivot.add(collectionModel);pivot.scale.setScalar(scale);collectionModel=pivot;collectionScene.add(collectionModel);collectionCamera.position.set(0,.15,2.2);collectionCamera.lookAt(0,0,0);
    $('collectionName').textContent=weapons[index].name;$('collectionSkin').textContent=skinDB[skinSelection[collectionWeapon]].name;
    for(const id of Object.keys(skinSelection)){const b=$('collection-'+id);b.classList.toggle('selected',id===collectionWeapon);b.setAttribute('aria-pressed',String(id===collectionWeapon));}
    for(const id of Object.keys(skinDB)){const b=$('skin-'+id);b.classList.toggle('selected',id===skinSelection[collectionWeapon]);b.setAttribute('aria-pressed',String(id===skinSelection[collectionWeapon]));}
  }
  function openCollection(){if(!['MENU','PAUSED','VICTORY'].includes(gameState))return;collectionReturn=gameState;gameState='COLLECTION';$('hud').hidden=true;ui.overlay.hidden=true;$('collection').hidden=false;refreshCollection();$('closeCollection').focus();}
  function closeCollection(){if(gameState!=='COLLECTION')return;$('collection').hidden=true;$('hud').hidden=false;gameState=collectionReturn;showMenu(gameState);$('openCollection').focus();}
  function renderCollection(dt){
    const rect=$('collectionStage').getBoundingClientRect();renderer.setRenderTarget(null);renderer.clear();if(!collectionDrag)collectionAngle+=dt*.13;collectionModel.rotation.set(.12,collectionAngle,-.15);collectionCamera.aspect=Math.max(.1,rect.width/rect.height);collectionCamera.updateProjectionMatrix();renderer.setViewport(rect.left,innerHeight-rect.bottom,rect.width,rect.height);renderer.setScissor(rect.left,innerHeight-rect.bottom,rect.width,rect.height);renderer.setScissorTest(true);renderer.render(collectionScene,collectionCamera);renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);
  }

  function selectMode(mode){
    if(!Object.hasOwn(modes,mode)||!['MENU','VICTORY'].includes(gameState))return false;
    clearAbilities();gameMode=mode;loadMap(mode);rebuildBots(isSpike()?9:botCount);buildScoreboard();resetMatch();gameState='MENU';showMenu('MENU');try{localStorage.setItem('melio-go-mode',mode);}catch(error){}return true;
  }
  function selectAgent(id){
    if(!Object.hasOwn(agentDB,id)||!['MENU','VICTORY'].includes(gameState))return false;selectedAgent=id;
    playerShadow.remove(playerOperator.model);
    playerOperator=makeOperator('BLUE',selectedAgent,true);playerShadow.add(playerOperator.model);
    resetOperatorPose(playerOperator);
    for(const key of Object.keys(abilityCharges))abilityCharges[key]=0;try{localStorage.setItem('melio-go-agent',id);}catch(error){}updateLobby('MENU');return true;
  }
  function returnHome(){
    gameState='MENU';pendingLock=false;clearInput();cancelDrink();clearAbilities();ui.shop.hidden=true;ui.death.hidden=true;$('roundBanner').hidden=true;if(document.pointerLockElement)document.exitPointerLock();resetMatch();showMenu('MENU');
  }
  function updateLobby(kind){
    $('lobbyConfig').hidden=kind==='PAUSED';$('agentSelect').hidden=!isSpike()||kind==='PAUSED';$('botSettings').hidden=isSpike();$('backHome').hidden=kind==='MENU';$('menuFootnote').textContent=isSpike()?'NEXUS / RECHERCHE & DESTRUCTION · 5V5':'DUST SECTOR / CAPTURE · PREMIER À 100 %';
    for(const id of Object.keys(modes)){const button=$('mode'+id);button.classList.toggle('selected',gameMode===id);button.setAttribute('aria-pressed',String(gameMode===id));}
    for(const id of Object.keys(agentDB)){const button=$('agent'+id);button.classList.toggle('selected',selectedAgent===id);button.setAttribute('aria-pressed',String(selectedAgent===id));}
    $('agentDetails').textContent=agentDB[selectedAgent].abilities.map(id=>abilityDB[id].key+' · '+abilityDB[id].name+' — '+abilityDB[id].description).join('  /  ');
    $('sdControls').hidden=!isSpike();
    if(isSpike()){
      if(kind==='MENU'){ui.eye.textContent='NEXUS / RECHERCHE & DESTRUCTION';ui.desc.textContent='5 contre 5. Pose la Spike sur A ou B, ou empêche son explosion. Une vie par manche, 30 s pour acheter. Les camps alternent à chaque manche ; première équipe à 5 victoires.';ui.label.textContent='JOUER · '+agentDB[selectedAgent].name;ui.tags.hidden=true;}
      if(kind==='VICTORY'){const won=sd.winner===player.team;ui.eye.textContent='MATCH TERMINÉ · '+sd.BLUE+' — '+sd.RED;ui.title.innerHTML=won?'VICTOIRE<span>BLEUE.</span>':'VICTOIRE<span>ROUGE.</span>';ui.title.style.color=won?teams.BLUE.css:teams.RED.css;ui.desc.textContent='Match terminé. '+sd.round+' manches disputées sur Nexus. Choisis un agent ou change de mode pour ta prochaine partie.';ui.label.textContent='NOUVEAU MATCH';$('roundBanner').hidden=true;}
    }
    $('shopNote').textContent=isSpike()?'Achats pendant les 30 premières secondes de chaque manche.':'Crédits de jeu · +300 par kill · Partie en pause';
    $('shopRules').textContent=isSpike()?'Armes conservées si tu survis. +2 800 CR / victoire, +1 900 CR / défaite. Pouvoirs non utilisés conservés.':'Achats conservés après une mort, réinitialisés à la nouvelle manche.';
  }
  function showMenu(kind){baseShowMenu(kind);updateLobby(kind);}
  function updateHUD(){baseUpdateHUD();updateSpikeHUD();$('deathCaptureText').hidden=isSpike();$('deathText').hidden=!isSpike();}
  const abilityShopCards=new Map();
  function buildAbilityShop(){
    for(const [id,ability] of Object.entries(abilityDB)){
      const card=document.createElement('article');card.className='ability-card';const title=document.createElement('strong');title.textContent=ability.key+' · '+ability.name;const description=document.createElement('p');description.textContent=ability.description;const button=document.createElement('button');button.id='buyAbility-'+id;button.className='weapon-buy';button.addEventListener('click',()=>buyAbility(id));card.append(title,description,button);$('abilityGrid').appendChild(card);abilityShopCards.set(id,{card,button});
    }
  }
  function renderAbilityShop(){
    $('abilityShop').hidden=!isSpike();if(!isSpike())return;
    for(const [id,{card,button}] of abilityShopCards){const a=abilityDB[id];card.hidden=!agentDB[selectedAgent].abilities.includes(id);button.disabled=sd.phase!=='BUY'||abilityCharges[id]>=a.max||credits<a.price;button.textContent=abilityCharges[id]>=a.max?'CHARGES PLEINES · '+abilityCharges[id]+'/'+a.max:'ACHETER · '+a.price+' CR ('+abilityCharges[id]+'/'+a.max+')';}
  }
  function drawSpikeRadar(){
  const ctx=radar,s=260/64;
  ctx.clearRect(0,0,260,260);
  ctx.fillStyle='#0F1923';ctx.fillRect(0,0,260,260);
  ctx.fillStyle='#53616A';ctx.lineWidth=1;
  for(let i=0;i<colliders.length;i++){
    const c=colliders[i];
    ctx.fillRect(130+c.minX*s,130+c.minZ*s,(c.maxX-c.minX)*s,(c.maxZ-c.minZ)*s);
  }
  ctx.font='bold 15px monospace';ctx.textAlign='center';
  for(let i=0;i<2;i++){
    const site=i===0?sites.A:sites.B;
    ctx.strokeStyle=site.id==='A'?'#F2C14E':'#ECE8E1';
    ctx.beginPath();ctx.arc(130+site.x*s,130+site.z*s,site.radius*s,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=ctx.strokeStyle;ctx.fillText(site.id,130+site.x*s,135+site.z*s);
  }
  for(let i=0;i<bots.length;i++){
    const bot=bots[i];
    if(!actorAlive(bot)||!(bot.team===player.team||bot.revealUntil>sd.clock||!player.dead&&canSeeActor(player,bot)))continue;
    ctx.fillStyle=teams[bot.team].css;
    ctx.beginPath();ctx.arc(130+bot.x*s,130+bot.z*s,3.5,0,Math.PI*2);ctx.fill();
    if(bot.revealUntil>sd.clock){ctx.strokeStyle='#ECE8E1';ctx.stroke();}
  }
  if((spike.state==='BASE'||spike.state==='CARRIED'||spike.state==='DROPPED'||spike.state==='PLANTED')&&(player.team===sd.attackTeam||spike.state==='PLANTED')){
    ctx.strokeStyle='#F2C14E';ctx.lineWidth=2;
    ctx.strokeRect(126+spike.x*s,126+spike.z*s,8,8);ctx.lineWidth=1;
  }
  if(!player.dead){
    ctx.save();ctx.translate(130+player.x*s,130+player.z*s);ctx.rotate(-player.yaw);
    ctx.fillStyle='#FFFFFF';ctx.strokeStyle='#0F1923';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
}
  function initModeInterface(){
    for(const id of Object.keys(modes))$('mode'+id).addEventListener('click',()=>selectMode(id));for(const id of Object.keys(agentDB))$('agent'+id).addEventListener('click',()=>selectAgent(id));$('backHome').addEventListener('click',returnHome);$('openCollection').addEventListener('click',openCollection);$('closeCollection').addEventListener('click',closeCollection);
    for(const id of Object.keys(skinSelection))$('collection-'+id).addEventListener('click',()=>{collectionWeapon=id;refreshCollection();});for(const id of Object.keys(skinDB))$('skin-'+id).addEventListener('click',()=>chooseSkin(collectionWeapon,id));
    $('collectionStage').addEventListener('pointerdown',e=>{collectionDrag=true;collectionPointer=e.clientX;$('collectionStage').setPointerCapture?.(e.pointerId);});$('collectionStage').addEventListener('pointermove',e=>{if(collectionDrag){collectionAngle+=(e.clientX-collectionPointer)*.012;collectionPointer=e.clientX;}});for(const type of ['pointerup','pointercancel','lostpointercapture'])$('collectionStage').addEventListener(type,()=>collectionDrag=false);
    buildAbilityShop();for(let i=0;i<weapons.length;i++)applyWeaponSkin(i);updateLobby('MENU');
  }

  const modelContext=document.modelContext;
  if(modelContext?.registerTool){
    const lifecycle=new AbortController();
    const emptySchema={type:'object',properties:{},additionalProperties:false};
    const validate=input=>{if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length)throw new TypeError('Cette action attend un objet vide.');};
    const matchStatus=()=>({state:gameState,team:player.team,hp:player.hp,shield:player.shield,potions:potionCount,kills,ammo,weapon:currentWeapon().name,credits,capture:{blue:capture.BLUE,red:capture.RED,state:capture.state,winner:capture.winner},inventory:weapons.filter(weapon=>inventory.has(weapon.id)).map(weapon=>weapon.name),time:formatTime(elapsed),mode:gameMode,agent:selectedAgent,round:sd.round,roundPhase:sd.phase,spikeState:spike.state,score:{blue:sd.BLUE,red:sd.RED},aliveBots:bots.filter(b=>b.state!=='DEAD').length,botDifficulty,fps:currentFps,quality:qualityMode,renderWidth:renderer.domElement.width,renderHeight:renderer.domElement.height});
    const register=tool=>{try{Promise.resolve(modelContext.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch(error){}};
    register({name:'get_match_status',title:'Lire la partie',description:'Lire les points de vie, les kills, les munitions, la durée et le nombre de bots actifs sans modifier la partie.',inputSchema:emptySchema,annotations:{readOnlyHint:true,untrustedContentHint:false},execute(input){validate(input);return matchStatus();}});
    register({name:'pause_match',title:'Mettre en pause',description:'Mettre la partie en pause et libérer la souris. La reprise nécessite un clic du joueur sur Reprendre.',inputSchema:emptySchema,annotations:{readOnlyHint:false,untrustedContentHint:false},execute(input){validate(input);pauseGame();updateHUD();return matchStatus();}});
    window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
  }
  rebuildBots(botCount);buildShop();buildScoreboard();initModeInterface();$('botCount').value=botCount;updateBotSettings();updateDifficultyUI();applyQuality();resetMatch();ui.play.disabled=false;showMenu('MENU');try{if(localStorage.getItem('melio-go-mode')==='SPIKE')selectMode('SPIKE');}catch(error){}requestAnimationFrame(frame);
}
