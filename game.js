import * as THREE from 'three';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const state = {
  started:false, hp:100, maxHp:100, gold:120, weaponLevel:0, weaponName:'초보자의 검',
  kills:0, bossKills:0, gathers:0, damage:0, playSeconds:0, merchantIn:90,
  inventory:{'철광석':0,'마력 결정':0,'몬스터의 정수':0,'마법 가루':0,'나무':0,'약초':0,'하락 방지권':0,'가죽':0,'빛나는 파편':0,'구리 광석':0,'은 광석':0,'심층 수정':0,'고대의 뿌리':0,'뼈 조각':0,'정예 몬스터 핵':0,'돌파의 인장':0,'서리 결정':0,'화산석':0,'수정 파편':0,'고대 유물 조각':0,'고대 수호핵':0,'빙결 핵':0,'화염 핵':0,'공허 파편':0,'고대 수액':0,'심연 수정핵':0},
  codex:{monsters:[],weapons:['초보자의 검'],materials:[]}, enchant:'없음',
  cooldown:{q:0,e:0,r:0}, protection:false, bossSpawned:false, bossHp:450, bossMaxHp:450,
  merchantStock:[], selectedWeapon:0
};
const saveKey='weapon-evolution-rpg-save-v1';
try { const saved=JSON.parse(localStorage.getItem(saveKey)||'null'); if(saved) Object.assign(state,saved); } catch {}
const skillNames=['바람 가르기','잔상 베기','전진 찌르기','회전 참격','충격파','불꽃 검기','서리 파동','번개 낙하','독안개','흡혈 일격','달빛 베기','폭풍 돌진','대지 균열','마력 탄환','화염 고리','빙결 창','천둥 사슬','그림자 이동','수호의 장막','분쇄 강타','연속 발도','회오리','용의 숨결','별빛 낙하','암흑 파동','정화의 빛','유성우','시간 왜곡','마검 폭주','차원 절단'];
const skillList=Array.from({length:100},(_,i)=>({id:i+1,name:skillNames[i]||`진화 스킬 ${String(i+1).padStart(2,'0')}`,type:['공격','이동','방어','속성','광역','특수'][i%6],desc:`무기 강화 +${i+1}에서 해금되는 고유 전투 기술입니다.`}));
const swordPrefixes=['초심자의','숲의','바람의','화염의','서리의','번개의','대지의','그림자의','광휘의','심연의'];
const swordCores=['철','강철','은빛','월광','태양','용린','수정','성운','고대','천공'];
const swordTraits=[
  ['균형','공격력과 공격 속도가 고르게 증가'],['맹공','기본 공격 피해 증가'],['정밀','치명타 확률 증가'],['수확','몬스터 재료 획득량 증가'],['수호','받는 피해 소폭 감소'],
  ['마력','스킬 피해 증가'],['흡수','적중 시 체력 회복 확률'],['파쇄','보스에게 추가 피해'],['질풍','공격 사거리 소폭 증가'],['행운','희귀 재료 획득 확률 증가']
];
const weaponTypes=Array.from({length:100},(_,i)=>{
  const tier=Math.floor(i/10), trait=swordTraits[i%10], hue=(i*0.61803398875)%1;
  return {id:i,image:`./images/swords/sword_${String(i+1).padStart(3,'0')}.png`,name:`${swordPrefixes[tier]} ${swordCores[i%10]}검`,base:12+tier*2+(i%10)*.65,color:new THREE.Color().setHSL(hue,.58,.62).getHex(),rarity:['일반','고급','희귀','영웅','전설','신화','고대','초월','성역','절대'][tier],trait:trait[0],traitText:trait[1],multiplier:1+(i%10)*.012,reach:2.9+(i%5)*.16,bladeStyle:i%5,bladeWidth:.11+(i%4)*.025,bladeLength:1.15+(i%6)*.07};
});
let currentWeapon=weaponTypes[0];
state.weaponIndex ??= 0; state.ownedWeapons ??= [weaponTypes[0].name]; state.equippedSkills ??= {q:1,e:2,r:3}; state.armor ??= {}; state.armorCrafted ??= []; state.bestEnhancement ??= state.weaponLevel;
currentWeapon=weaponTypes[state.weaponIndex]||weaponTypes[0]; state.weaponName=currentWeapon.name;

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x91aeb8); scene.fog=new THREE.Fog(0x91aeb8,28,85);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,150); camera.position.set(0,8,12);
const isTouchDevice=('ontouchstart' in window)||navigator.maxTouchPoints>0;
const renderer=new THREE.WebGLRenderer({antialias:!isTouchDevice, powerPreference:'high-performance'}); renderer.setPixelRatio(Math.min(devicePixelRatio,isTouchDevice?1.5:2)); renderer.shadowMap.enabled=!isTouchDevice; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12; const gameRoot=$('game-root'); renderer.domElement.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none;'; gameRoot.prepend(renderer.domElement);
// Keep the WebGL drawing buffer aligned with the actual game viewport.
let lastRenderWidth=0,lastRenderHeight=0,lastRenderPixelRatio=0;
function resizeGameRenderer(){const rect=gameRoot.getBoundingClientRect();const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));const pr=Math.min(window.devicePixelRatio||1,isTouchDevice?1.5:2);if(w===lastRenderWidth&&h===lastRenderHeight&&pr===lastRenderPixelRatio)return;lastRenderWidth=w;lastRenderHeight=h;lastRenderPixelRatio=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
resizeGameRenderer();
if(typeof ResizeObserver!=='undefined'){const gameResizeObserver=new ResizeObserver(resizeGameRenderer);gameResizeObserver.observe(gameRoot);}
window.addEventListener('resize',resizeGameRenderer,{passive:true});window.addEventListener('orientationchange',()=>requestAnimationFrame(resizeGameRenderer),{passive:true});if(window.visualViewport)window.visualViewport.addEventListener('resize',resizeGameRenderer,{passive:true});
scene.add(new THREE.HemisphereLight(0xe6f4ff,0x4a5144,2.15)); const fillLight=new THREE.DirectionalLight(0x9bc8ff,.72);fillLight.position.set(12,9,-14);scene.add(fillLight); const sun=new THREE.DirectionalLight(0xffe6bd,2.65); sun.position.set(-10,24,8); sun.castShadow=true; sun.shadow.mapSize.set(isTouchDevice?1024:2048,isTouchDevice?1024:2048);sun.shadow.camera.left=-42;sun.shadow.camera.right=42;sun.shadow.camera.top=42;sun.shadow.camera.bottom=-42;sun.shadow.bias=-.00025;sun.shadow.normalBias=.025; scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshStandardMaterial({color:0x496b4e,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const grid=new THREE.GridHelper(150,75,0x597a5b,0x597a5b);grid.position.y=.012;grid.material.opacity=.17;grid.material.transparent=true;scene.add(grid);
// scattered rocks, trees and glowing crystals
for(let i=0;i<85;i++){const x=(Math.random()-.5)*90,z=(Math.random()-.5)*90;if(Math.hypot(x,z)<8)continue;const tree=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.22,1.5,7),new THREE.MeshStandardMaterial({color:0x59422e}));trunk.position.y=.75;tree.add(trunk);const leafMat=new THREE.MeshStandardMaterial({color:[0x2d6546,0x397b50,0x4a8757][i%3],roughness:.88,flatShading:true});const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.92,1),leafMat);crown.position.y=2.05;tree.add(crown);const crownTop=new THREE.Mesh(new THREE.ConeGeometry(.66,1.55,7),leafMat);crownTop.position.y=2.8;tree.add(crownTop);tree.position.set(x,0,z);tree.scale.setScalar(.7+Math.random()*.7);scene.add(tree);}
const player=new THREE.Group();scene.add(player);
// Stylized 3D adventurer: layered armor, readable silhouette and hand-built details.
const armorMat=new THREE.MeshPhysicalMaterial({color:0x263d59,roughness:.48,metalness:.28,clearcoat:.38,clearcoatRoughness:.35});
const trimMat=new THREE.MeshStandardMaterial({color:0xd6ad62,metalness:.72,roughness:.28});
const leatherMat=new THREE.MeshStandardMaterial({color:0x493126,roughness:.82});
const skinMat=new THREE.MeshStandardMaterial({color:0xe5b992,roughness:.78});
const body=new THREE.Mesh(new THREE.CapsuleGeometry(.36,.58,6,10),armorMat);body.position.y=.92;body.castShadow=true;player.add(body);
const chestPlate=new THREE.Mesh(new THREE.SphereGeometry(.39,16,12),new THREE.MeshPhysicalMaterial({color:0x54718d,metalness:.58,roughness:.3,clearcoat:.5}));chestPlate.scale.set(1,.92,.56);chestPlate.position.set(0,1.02,.19);chestPlate.castShadow=true;player.add(chestPlate);
const chestEmblem=new THREE.Mesh(new THREE.OctahedronGeometry(.105),new THREE.MeshStandardMaterial({color:0x79e6e8,emissive:0x2d9ca9,emissiveIntensity:.75,metalness:.35}));chestEmblem.position.set(0,1.12,.405);player.add(chestEmblem);
const belt=new THREE.Mesh(new THREE.TorusGeometry(.31,.065,7,18),leatherMat);belt.position.y=.65;belt.rotation.x=Math.PI/2;player.add(belt);
for(const side of [-1,1]){
 const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.25,12,10),trimMat);shoulder.scale.set(1,.72,1);shoulder.position.set(side*.39,1.35,0);shoulder.castShadow=true;player.add(shoulder);
 const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.43,4,7),armorMat);arm.position.set(side*.43,.99,.02);arm.rotation.z=side*-.12;arm.castShadow=true;player.add(arm);
 const glove=new THREE.Mesh(new THREE.SphereGeometry(.13,10,8),leatherMat);glove.position.set(side*.46,.69,.08);player.add(glove);
 const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.14,.42,4,7),armorMat);leg.position.set(side*.17,.34,0);leg.castShadow=true;player.add(leg);
 const boot=new THREE.Mesh(new THREE.BoxGeometry(.28,.18,.4),leatherMat);boot.position.set(side*.17,.11,.08);player.add(boot);
}
const head=new THREE.Mesh(new THREE.SphereGeometry(.255,16,12),skinMat);head.position.y=1.66;head.castShadow=true;player.add(head);
const helm=new THREE.Mesh(new THREE.SphereGeometry(.29,16,10,0,Math.PI*2,0,Math.PI*.62),new THREE.MeshStandardMaterial({color:0x344c68,metalness:.72,roughness:.26}));helm.position.y=1.76;helm.castShadow=true;player.add(helm);
const visor=new THREE.Mesh(new THREE.BoxGeometry(.32,.055,.045),new THREE.MeshBasicMaterial({color:0x8ceaff}));visor.position.set(0,1.68,.245);player.add(visor);
const crest=new THREE.Mesh(new THREE.ConeGeometry(.09,.34,5),trimMat);crest.position.set(0,2.03,-.02);player.add(crest);
const cape=new THREE.Mesh(new THREE.ConeGeometry(.42,.95,5,1,true),new THREE.MeshStandardMaterial({color:0x8b3447,roughness:.8,side:THREE.DoubleSide}));cape.position.set(0,.95,-.32);cape.rotation.x=-.18;cape.scale.set(1,.9,.35);player.add(cape);
const weaponGroup=new THREE.Group();weaponGroup.position.set(.48,1.05,-.1);player.add(weaponGroup);
function buildWeapon__superseded1(){weaponGroup.clear();const mat=new THREE.MeshStandardMaterial({color:currentWeapon.color,metalness:.75,roughness:.25,emissive:currentWeapon.color,emissiveIntensity:Math.min(.15+state.weaponLevel*.012,1.2)});const handle=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,.65,8),new THREE.MeshStandardMaterial({color:0x4c3020}));handle.position.y=-.2;weaponGroup.add(handle);const blade=new THREE.Mesh(new THREE.BoxGeometry(.16,1.25,.09),mat);blade.position.y=.65;blade.castShadow=true;weaponGroup.add(blade);const guard=new THREE.Mesh(new THREE.BoxGeometry(.55,.09,.15),new THREE.MeshStandardMaterial({color:0xc99d50,metalness:.8}));guard.position.y=.08;weaponGroup.add(guard);const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.13+state.weaponLevel*.0015),new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL((state.weaponLevel*.037)%1,.85,.58),emissive:new THREE.Color().setHSL((state.weaponLevel*.037)%1,.85,.4),emissiveIntensity:1.3}));gem.position.y=1.25;weaponGroup.add(gem);weaponGroup.rotation.z=-.2;weaponGroup.scale.set(1+state.weaponLevel*.004,1+state.weaponLevel*.003,1+state.weaponLevel*.002);}
buildWeapon();
const enemies=[],nodes=[],effects=[];let boss=null;const enemyGeo=new THREE.SphereGeometry(.55,14,12);const enemyMat=new THREE.MeshStandardMaterial({color:0x9b594b,roughness:.8});
function addEnemy(x,z,bossFlag=false){const g=new THREE.Group();const m=new THREE.Mesh(bossFlag?new THREE.DodecahedronGeometry(1.45,1):enemyGeo,bossFlag?new THREE.MeshStandardMaterial({color:0x542c43,roughness:.65}):enemyMat.clone());m.position.y=bossFlag?1.55:.65;m.castShadow=true;g.add(m);const eyeMat=new THREE.MeshBasicMaterial({color:0xff5d52});for(const s of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(bossFlag?.09:.055,8,8),eyeMat);eye.position.set(s*(bossFlag?.35:.16),bossFlag?1.8:.78,.48);g.add(eye);}g.position.set(x,0,z);scene.add(g);const e={group:g,mesh:m,hp:bossFlag?state.bossMaxHp:45,maxHp:bossFlag?state.bossMaxHp:45,boss:bossFlag,attack:0,dead:false};enemies.push(e);if(bossFlag){boss=e;$('boss-bar-wrap').classList.remove('hidden');}return e;}
function addNode(x,z,type){const color=type.includes('화산')?0xff7138:type.includes('서리')?0x9deeff:type.includes('광맥')?0xd5a66b:type==='광석'?0x67d5e8:type.includes('수정')?0xb68cff:type==='약초'?0x75c86e:type==='고목'?0x9b7045:0xb98251;const mesh=new THREE.Mesh(type==='나무'||type==='고목'?new THREE.CylinderGeometry(.22,.28,1.2,7):new THREE.OctahedronGeometry(type.includes('화산')||type.includes('서리')?.58:.48),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.18}));mesh.position.set(x,(type==='나무'||type==='고목')?.6:.45,z);mesh.castShadow=true;scene.add(mesh);nodes.push({mesh,type,available:true});}
for(let i=0;i<12;i++){let a=Math.random()*Math.PI*2,r=9+Math.random()*25;addEnemy(Math.cos(a)*r,Math.sin(a)*r);}
for(let i=0;i<36;i++){let a=Math.random()*Math.PI*2,r=20+Math.random()*18;const types=['광석','구리 광맥','약초','나무','광석','구리 광맥','약초','고목'];addNode(Math.cos(a)*r,Math.sin(a)*r,types[i%types.length]);}
// simple merchant stall
const merchant=new THREE.Group();merchant.position.set(5,0,-5);scene.add(merchant);const cart=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.1,1.1),new THREE.MeshStandardMaterial({color:0x765032}));cart.position.y=.8;merchant.add(cart);const canopy=new THREE.Mesh(new THREE.ConeGeometry(1.6,.8,4),new THREE.MeshStandardMaterial({color:0x8c3445}));canopy.position.y=1.8;canopy.rotation.y=Math.PI/4;merchant.add(canopy);merchant.visible=false;
const walkBounds={x0:-148,x1:148,z0:-148,z1:148}; // v0.9.1: widened/narrowed when the player is inside a room
let merchantActive=false;let last=performance.now(),toastTimer=0;const keys={};let mouseAttack=false;const touchMove={x:0,z:0};
let lastPointerType='mouse';window.addEventListener('pointerdown',e=>{lastPointerType=e.pointerType||'mouse';},true);
let camYaw=0,camSpin=0; // v2.1 camera rotation: yaw around the player, camSpin = -1/0/1 while a rotate button/key is held
function camRelative(mx,mz){const c=Math.cos(camYaw),sn=Math.sin(camYaw);return new THREE.Vector3(mx*c+mz*sn,0,-mx*sn+mz*c);}
function camTarget(){return new THREE.Vector3(player.position.x+Math.sin(camYaw)*11,8,player.position.z+Math.cos(camYaw)*11);}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');toastTimer=2.5;}
function save(){const data={...state,cooldown:{q:0,e:0,r:0}};localStorage.setItem(saveKey,JSON.stringify(data));}
function addItem(name,n=1){state.inventory[name]=(state.inventory[name]||0)+n;if(!state.codex.materials.includes(name))state.codex.materials.push(name);}
function spend(name,n){if((state.inventory[name]||0)<n)return false;state.inventory[name]-=n;return true;}
const lootRarity={common:'일반',uncommon:'고급',rare:'희귀',epic:'영웅',legendary:'전설'};
const materialGroups={
 '광물':new Set(['철광석','구리 광석','은 광석','마력 결정','심층 수정','수정 파편','서리 결정','화산석']),
 '채집물':new Set(['약초','나무','고대의 뿌리']),
 '몬스터 전리품':new Set(['몬스터의 정수','마법 가루','가죽','뼈 조각','정예 몬스터 핵']),
 '지역 희귀품':new Set(['빛나는 파편','고대 유물 조각','고대 수호핵','빙결 핵','화염 핵','공허 파편','고대 수액','심연 수정핵']),
 '보스 전리품':new Set(['돌파의 인장']),
 '제작품·소모품':new Set(['하락 방지권'])
};
function materialGroup(name){for(const [group,names] of Object.entries(materialGroups))if(names.has(name))return group;return '제작품·소모품';}
function rollLoot(table){const found=[];for(const [name,chance,min=1,max=1] of table){if(Math.random()<chance){const n=min+Math.floor(Math.random()*(max-min+1));addItem(name,n);found.push(`${name} ×${n}`);}}return found;}
function regionalMonsterLoot(zoneKey,isDungeon=false){
 const tables={
  forest:[['몬스터의 정수',.32,1,1],['가죽',.10,1,1],['뼈 조각',.055,1,1],['마법 가루',.045,1,1],['고대 수액',.008,1,1],['정예 몬스터 핵',0.03,1,1]],
  crystal:[['마력 결정',.24,1,1],['심층 수정',.055,1,1],['수정 파편',.035,1,1],['마법 가루',.07,1,1],['빛나는 파편',.009,1,1],['심연 수정핵',.006,1,1],['정예 몬스터 핵',0.04,1,1]],
  ruins:[['뼈 조각',.12,1,2],['가죽',.055,1,1],['고대 유물 조각',.025,1,1],['몬스터의 정수',.13,1,1],['고대 수호핵',.007,1,1],['정예 몬스터 핵',0.045,1,1]],
  snow:[['가죽',.13,1,1],['뼈 조각',.07,1,1],['서리 결정',.11,1,1],['마법 가루',.035,1,1],['빙결 핵',.009,1,1],['빛나는 파편',.004,1,1],['정예 몬스터 핵',0.05,1,1]],
  volcano:[['화산석',.13,1,1],['몬스터의 정수',.12,1,1],['마법 가루',.055,1,1],['화염 핵',.009,1,1],['빛나는 파편',.004,1,1],['정예 몬스터 핵',0.05,1,1]]
 };
 const table=tables[zoneKey]||tables.forest;
 const found=rollLoot(table);
 if(isDungeon&&Math.random()<.09){addItem('정예 몬스터 핵',1);found.push('정예 몬스터 핵 ×1');}
 return found;
}
function nearTarget(){let best=null,d=3;for(const n of nodes){if(!n.available)continue;const v=n.mesh.position.distanceTo(player.position);if(v<d){d=v;best={type:'node',obj:n};}}if(merchantActive&&merchant.position.distanceTo(player.position)<4)return{type:'merchant'};if(boss&&boss.group.position.distanceTo(player.position)<4)return{type:'boss'};return best;}
function interact(){const t=nearTarget();if(!t){toast('주변에 상호작용할 대상이 없습니다.');return;}if(t.type==='node'){const n=t.obj,zone=zoneAt(n.mesh.position.x,n.mesh.position.z);n.available=false;n.mesh.visible=false;
 const resourceMap={'사암 광맥':'은 광석','황금 광맥':'심층 수정','천공 수정':'마력 결정','심연 결정':'심층 수정','독초':'약초','선인장':'약초','독버섯':'몬스터의 정수','광석':'철광석','구리 광맥':'구리 광석','은 광맥':'은 광석','수정':'마력 결정','심층 수정맥':'심층 수정','약초':'약초','고목':'고대의 뿌리','나무':'나무','서리 광맥':'서리 결정','화산 광맥':'화산석'};
 const item=resourceMap[n.type]||'철광석';const amount=(['수정','심층 수정맥','은 광맥','서리 광맥','화산 광맥','사암 광맥','황금 광맥','천공 수정','심연 결정'].includes(n.type)?1:2)+armorBonuses().gather+((zone.tier||0)>=6?1:0);addItem(item,amount);
 let bonus=[];if(zone.key==='forest'&&Math.random()<.025){addItem('가죽',1);bonus.push('가죽 ×1');}
 if(zone.key==='crystal'){bonus=bonus.concat(rollLoot([['수정 파편',.035,1,1],['빛나는 파편',.006,1,1]]));}
 if(zone.key==='ruins'){bonus=bonus.concat(rollLoot([['고대 유물 조각',.025,1,1],['고대 수호핵',.004,1,1]]));}
 if(zone.key==='snow'){bonus=bonus.concat(rollLoot([['빙결 핵',.006,1,1]]));}
 if(zone.key==='volcano'){bonus=bonus.concat(rollLoot([['화염 핵',.006,1,1]]));}
 if((zone.tier||0)>=6){bonus=bonus.concat(rollLoot([['빛나는 파편',.012,1,1],['몬스터의 정수',.05,1,1]]));}
 state.gathers++;toast(`${zone.name}: ${item} ×${amount}${bonus.length?' · 희귀 채집 '+bonus.join(', '):''}`);setTimeout(()=>{n.available=true;n.mesh.visible=true;},22000);
 }else if(t.type==='merchant')openMerchant();else if(t.type==='boss')toast('보스가 근처에 있습니다. 마우스로 공격하세요!');updateHud();save();}
function damageEnemy(e,amount){if(e.dead)return;e.hp-=amount;state.damage+=amount;if(e.boss){state.bossHp=Math.max(0,e.hp);$('boss-bar').style.width=(e.hp/e.maxHp*100)+'%';}if(e.hp<=0){e.dead=true;scene.remove(e.group);if(e.boss){state.bossKills++;state.gold+=250;const bossName=e.bossType||'지역 보스';let bossDrop=[];if(bossName.includes('수목'))bossDrop=rollLoot([['고대 수액',.22,1,2],['고대 수호핵',.035,1,1]]);else if(bossName.includes('수정'))bossDrop=rollLoot([['심연 수정핵',.08,1,1],['수정 파편',.3,1,3]]);else bossDrop=rollLoot([['공허 파편',.045,1,1],['빛나는 파편',.12,1,2]]);if(Math.random()<.04){addItem('돌파의 인장',1);bossDrop.push('돌파의 인장 ×1');}toast(`${bossName} 처치 · 250G${bossDrop.length?' · 획득: '+bossDrop.join(', '):' · 희귀 전리품 없음'}`);unlockRandomSword();$('boss-bar-wrap').classList.add('hidden');boss=null;state.bossSpawned=false;}else{state.kills++;const goldReward=12+Math.floor(Math.random()*9);state.gold+=goldReward;const zone=zoneAt(e.group.position.x,e.group.position.z);const drops=regionalMonsterLoot(zone.key,!!e.isDungeon);toast(`${zone.name} 몬스터 처치 · ${goldReward}G${drops.length?' · '+drops.join(', '):' · 재료 없음'}`);if(enemies.filter(x=>!x.dead&&!x.boss).length<7){const a=Math.random()*6.28;addEnemy(player.position.x+Math.cos(a)*12,player.position.z+Math.sin(a)*12);}}updateHud();save();}}
function hitNearby(range,damage){let hit=false;for(const e of enemies){if(e.dead)continue;const d=e.group.position.distanceTo(player.position);if(d<range){damageEnemy(e,damage);hit=true;}}return hit;}
function effect__superseded1(position,color,scale=1){const m=new THREE.Mesh(new THREE.RingGeometry(.5,1,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.copy(position);m.position.y=.12;m.scale.setScalar(.2);scene.add(m);effects.push({mesh:m,age:0,scale});}
function attack__superseded1(){if(!state.started)return;weaponGroup.rotation.x=-.8;setTimeout(()=>weaponGroup.rotation.x=0,130);const ab=armorBonuses();const dmg=Math.round((currentWeapon.base+state.weaponLevel*2.4)*ab.atk*(state.enchant==='파괴'?1.15:1)*(state.enchant==='치명'&&Math.random()<.25?2:1));const hit=hitNearby(3.1,dmg);effect(player.position.clone(),0xe9d18c,1.8);if(!hit)toast('공격이 빗나갔습니다.');}
function useSkill__superseded1(key){if(!state.started)return;const cd=state.cooldown[key];if(cd>0){toast(`${key.toUpperCase()} 스킬 재사용 대기 ${cd.toFixed(1)}초`);return;}const unlocked=Math.max(0,state.weaponLevel);if(unlocked===0){toast('스킬은 무기 강화 +1부터 해금됩니다.');return;}const skill=skillList[Math.min(unlocked-1,99)];const base=currentWeapon.base+state.weaponLevel*3;let range=key==='q'?7:key==='e'?4.5:5.5;let multiplier=key==='q'?2.2:key==='e'?1.7:3.6;if(key==='e'){player.rotation.y+=Math.PI*2;}if(key==='r'){effect(player.position.clone(),0xff9a47,4.5);}else effect(player.position.clone(),key==='q'?0x6edaff:0xc49bff,range);const count=enemies.filter(e=>!e.dead&&e.group.position.distanceTo(player.position)<range).length;hitNearby(range,Math.round(base*multiplier));state.cooldown[key]=key==='q'?5:key==='e'?8:14;toast(`${skill.name} 발동! ${count}개 대상 범위`);}
function dodge__superseded1(){const dir=new THREE.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));player.position.add(dir.multiplyScalar(-3));player.position.y=0;}
function openPanel__superseded1(name){$('panel-backdrop').classList.remove('hidden');const c=$('panel-content');if(name==='stats'){c.innerHTML=`<h2>캐릭터 상태</h2><p class="sub">전투 능력치와 모험 기록</p><div class="panel-grid"><div class="item-card"><h3>전투 능력치</h3><div class="rowline"><span>공격력</span><b>${Math.round(currentWeapon.base+state.weaponLevel*2.4)}</b></div><div class="rowline"><span>방어력</span><b>5</b></div><div class="rowline"><span>최대 체력</span><b>${state.maxHp}</b></div><div class="rowline"><span>치명타 확률</span><b>5%</b></div><div class="rowline"><span>인챈트</span><b>${state.enchant}</b></div></div><div class="item-card"><h3>플레이 통계</h3><div class="rowline"><span>몬스터 처치</span><b>${state.kills}</b></div><div class="rowline"><span>보스 처치</span><b>${state.bossKills}</b></div><div class="rowline"><span>누적 피해량</span><b>${Math.floor(state.damage)}</b></div><div class="rowline"><span>채집 횟수</span><b>${state.gathers}</b></div><div class="rowline"><span>최고 강화</span><b>+${state.weaponLevel}</b></div></div></div>`;}
else if(name==='inventory'){const groups=Object.keys(materialGroups);const sections=groups.map(group=>{const entries=Object.entries(state.inventory).filter(([k,v])=>v>0&&materialGroup(k)===group);return entries.length?`<div class="item-card"><h3>${group}</h3><div class="resource-list">${entries.map(([k,v])=>`<span class="chip">${k} × ${v}</span>`).join('')}</div></div>`:'';}).join('');c.innerHTML=`<h2>가방 · 재료 분류</h2><p class="sub">아이템은 바닥에 흩어지지 않고 획득 즉시 가방에 보관됩니다. 지역과 몬스터 종류에 따라 전리품이 달라집니다.</p>${sections||'<p>아직 획득한 재료가 없습니다.</p>'}<div class="item-card"><h3>지역별 획득처 도감</h3><p>속삭이는 숲: 철광석·구리 광석·약초·나무 / 몬스터의 정수 32%, 고대 수액 0.8%</p><p>수정 동굴 지대: 마력 결정·심층 수정 / 수정 파편 3.5%, 심연 수정핵 0.6%</p><p>잊힌 폐허: 고대의 뿌리·은 광석 / 고대 유물 조각 2.5%, 고대 수호핵 0.7%</p><p>서리 설원: 서리 결정·은 광석 / 빙결 핵 0.9%</p><p>불의 화산: 화산석·구리 광석 / 화염 핵 0.9%</p><p>지역 보스: 고유 전리품 / 돌파의 인장 4%</p><p class="sub">확률은 몬스터 1회 처치 또는 해당 채집 상호작용 1회 기준입니다.</p></div><div class="item-card"><h3>하락 방지권 제작</h3><p>마력 결정 5 · 철광석 8 · 정예 몬스터 핵 1</p><button id="craft-protect">하락 방지권 제작</button> <b>보유: ${state.inventory['하락 방지권']||0}개</b></div>`;setTimeout(()=>{const b=$('craft-protect');if(b)b.onclick=craftProtection;},0);}
else if(name==='codex'){const mons=state.kills>0?'숲의 슬라임 · 발견 및 처치 기록':'아직 발견한 몬스터가 없습니다.';const weaps=state.codex.weapons.map(w=>`<span class="chip">${w}</span>`).join('');c.innerHTML=`<h2>모험 도감</h2><p class="sub">발견한 생물과 장비, 재료 기록</p><div class="panel-grid"><div class="item-card"><h3>몬스터 도감</h3><p>${mons}</p><p>보스: ${state.bossKills>0?'숲의 수호자':'미발견'}</p></div><div class="item-card"><h3>무기 도감</h3><div class="resource-list">${weaps||'기록 없음'}</div><p>현재 강화 +${state.weaponLevel}</p></div><div class="item-card"><h3>재료 도감</h3><p>${state.codex.materials.join(' · ')||'아직 발견한 재료가 없습니다.'}</p></div><div class="item-card"><h3>스킬 도감</h3><p>해금 ${state.bestEnhancement||0}/100</p><p>${skillList.slice(0,state.bestEnhancement||0).map(s=>s.name).join(' · ')||'무기를 +1 이상 강화하세요.'}</p></div></div>`;}}
function craftProtection__superseded1(){if(spend('마력 결정',10)&&spend('철광석',15)&&spend('몬스터의 정수',5)&&spend('마법 가루',20)){addItem('하락 방지권',1);toast('하락 방지권 제작 완료!');save();openPanel('inventory');}else{toast('제작 재료가 부족합니다.');}}
function enhance__superseded1(){const lv=state.weaponLevel;if(lv>=100){toast('이미 최대 강화 +100입니다!');return;}const cost=25+lv*18;const ore=2+Math.floor(lv/5);if(state.gold<cost||state.inventory['철광석']<ore){toast(`재료 부족: ${cost}G와 철광석 ${ore}개 필요`);return;}state.gold-=cost;spend('철광석',ore);const chance=Math.max(.18,.92-lv*.007);const success=Math.random()<chance;if(success){state.weaponLevel++;if(!state.codex.weapons.includes(`${state.weaponName} +${state.weaponLevel}`))state.codex.weapons.push(`${state.weaponName} +${state.weaponLevel}`);toast(`강화 성공! 무기 +${state.weaponLevel} · 스킬 ${state.weaponLevel} 해금`);}else if(state.inventory['하락 방지권']>0&&state.protection){spend('하락 방지권',1);toast('강화 실패! 하락 방지권이 발동해 단계가 유지됩니다.');}else{state.weaponLevel=Math.max(0,state.weaponLevel-1);toast(`강화 실패! 무기가 +${state.weaponLevel}로 하락했습니다.`);}buildWeapon();updateHud();save();openForge();}
function openForge__superseded1(){ $('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>대장간 · 무기 강화</h2><p class="sub">강화할수록 외형이 진화하고 새로운 스킬이 해금됩니다.</p><div class="panel-grid"><div class="item-card"><h3>${state.weaponName} +${state.weaponLevel}</h3><p>공격력 ${Math.round(currentWeapon.base+state.weaponLevel*2.4)} · 해금 스킬 ${state.weaponLevel}/100</p><p>다음 강화 성공 확률: ${Math.round(Math.max(.18,.92-state.weaponLevel*.007)*100)}%</p><div class="rowline"><span>필요 골드</span><b>${25+state.weaponLevel*18} G</b></div><div class="rowline"><span>필요 철광석</span><b>${2+Math.floor(state.weaponLevel/5)}개</b></div><button id="enhance-btn" class="primary">강화 시도</button></div><div class="item-card"><h3>하락 방지권</h3><p>실패 시 강화 단계 하락을 1회 방지합니다.</p><p>보유 수량: ${state.inventory['하락 방지권']||0}</p><label class="toggle"><input type="checkbox" id="protect-toggle" ${state.protection?'checked':''}> 이번 강화에 사용</label><p>제작 난이도: 중간</p><button id="forge-craft">하락 방지권 제작</button></div></div><div class="item-card" style="margin-top:12px"><h3>인챈트</h3><p>현재: ${state.enchant}</p><button id="ench-fire">화염 인챈트 · 마력 결정 3</button> <button id="ench-ice">빙결 인챈트 · 마력 결정 3</button> <button id="ench-none">해제</button></div>`; $('enhance-btn').onclick=enhance;$('protect-toggle').onchange=e=>state.protection=e.target.checked;$('forge-craft').onclick=craftProtection;$('ench-fire').onclick=()=>setEnchant('화염');$('ench-ice').onclick=()=>setEnchant('빙결');$('ench-none').onclick=()=>setEnchant('없음');}
function setEnchant__superseded1(type){if(type==='없음'){state.enchant=type;}else if(spend('마력 결정',3)){state.enchant=type;toast(`${type} 인챈트 적용!`);}else{toast('마력 결정이 부족합니다.');}save();openForge();}
function openMerchant__superseded1(){if(!merchantActive){toast('상인이 아직 도착하지 않았습니다.');return;}const products=state.merchantStock.map((p,i)=>`<div class="item-card"><h3>${p.name}</h3><p>${p.desc}</p><b>${p.price} G</b><br><button data-buy="${i}">구매</button></div>`).join('');$('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>떠돌이 상인</h2><p class="sub">이번 방문 판매 상품 · 최대 3개</p><div class="panel-grid">${products}</div>`;document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buyMerchant(+b.dataset.buy));}
function buyMerchant__superseded1(i){const p=state.merchantStock[i];if(!p)return;if(state.gold<p.price){toast('골드가 부족합니다.');return;}state.gold-=p.price;if(p.item==='하락 방지권')addItem(p.item,1);else if(p.item==='화염 인챈트')state.enchant='화염';else addItem(p.item,p.amount||1);state.merchantStock.splice(i,1);toast(`${p.name} 구매 완료`);updateHud();save();openMerchant();}
function spawnMerchant__superseded1(){merchantActive=true;merchant.visible=true;state.merchantStock=[];const pool=[{name:'하락 방지권',item:'하락 방지권',desc:'강화 실패 시 단계 하락 1회 방지',price:180},{name:'마력 결정 묶음',item:'마력 결정',amount:4,desc:'마력 결정 4개',price:110},{name:'몬스터 정수 묶음',item:'몬스터의 정수',amount:5,desc:'몬스터의 정수 5개',price:95},{name:'화염 인챈트',item:'화염 인챈트',desc:'화염 인챈트 적용권',price:220},{name:'마법 가루',item:'마법 가루',amount:12,desc:'마법 가루 12개',price:85},{name:'빛나는 파편',item:'빛나는 파편',amount:2,desc:'희귀 인챈트 재료',price:160},...weaponTypes.filter(w=>!state.ownedWeapons.includes(w.name)).map(w=>({name:`검 설계도: ${w.name}`,weapon:w.name,desc:`${w.rarity} 등급 · ${w.traitText}`,price:180+w.id*9}))];const n=2+Math.floor(Math.random()*2);while(state.merchantStock.length<n){const p=pool[Math.floor(Math.random()*pool.length)];if(!state.merchantStock.some(x=>x.name===p.name))state.merchantStock.push(p);}toast('떠돌이 상인이 도착했습니다!');}
function updateHud__superseded1(){ $('hp-bar').style.width=(state.hp/state.maxHp*100)+'%';$('hp-text').textContent=`${Math.ceil(state.hp)} / ${state.maxHp}`;$('gold-text').textContent=state.gold+' G';$('weapon-text').textContent=`${state.weaponName} +${state.weaponLevel}`;$('kill-count').textContent=state.kills;$('gather-count').textContent=state.gathers;$('merchant-timer').textContent=merchantActive?'도착!':Math.ceil(state.merchantIn)+'초';}
function updateInteract(){const t=nearTarget();$('interact-hint').classList.toggle('hidden',!t);if(t)$('interact-hint').textContent=t.type==='node'?`F · ${t.obj.type} 채집`:t.type==='merchant'?'F · 떠돌이 상인': '보스와 전투 중';}
window.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyF')interact();if(e.code==='KeyQ')useSkill('q');if(e.code==='KeyE')useSkill('e');if(e.code==='KeyR')useSkill('r');if(e.code==='Space'){e.preventDefault();dodge();}});window.addEventListener('keyup',e=>keys[e.code]=false);renderer.domElement.addEventListener('click',()=>{if(lastPointerType==='touch')return;if(state.started&&$('panel-backdrop').classList.contains('hidden'))attack();});document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>openPanel(b.dataset.panel));$('close-panel').onclick=()=>$('panel-backdrop').classList.add('hidden');$('panel-backdrop').addEventListener('click',e=>{if(e.target===$('panel-backdrop'))$('panel-backdrop').classList.add('hidden');});$('start-btn').onclick=()=>{state.started=true;$('start-screen').classList.add('intro-exit');setTimeout(()=>$('start-screen').classList.add('hidden'),850);toast('모험을 시작합니다. 몬스터를 처치해 보세요!');};
let introCameraClock=0;
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;if(state.started){state.playSeconds+=dt;for(const k of ['q','e','r']){state.cooldown[k]=Math.max(0,state.cooldown[k]-dt);const el=$(`${k}-cd`);el.textContent=state.cooldown[k]>0?state.cooldown[k].toFixed(1)+'초':'준비';}camYaw+=camSpin*dt*2.2;const move=camRelative((keys.KeyD?1:0)-(keys.KeyA?1:0)+touchMove.x,(keys.KeyS?1:0)-(keys.KeyW?1:0)+touchMove.z);if(move.lengthSq()>0){move.normalize();player.position.addScaledVector(move,dt*7*armorBonuses().speed);player.rotation.y=Math.atan2(move.x,move.z);weaponGroup.rotation.z=-.2;}player.position.x=THREE.MathUtils.clamp(player.position.x,walkBounds.x0,walkBounds.x1);player.position.z=THREE.MathUtils.clamp(player.position.z,walkBounds.z0,walkBounds.z1);
tickEnemiesV2(dt);
if(!merchantActive){state.merchantIn-=dt;if(state.merchantIn<=0)spawnMerchant();}else{state.merchantIn-=dt;if(state.merchantIn<=-35){merchantActive=false;merchant.visible=false;state.merchantIn=90;toast('떠돌이 상인이 떠났습니다.');}}
for(let i=effects.length-1;i>=0;i--){const ef=effects[i];ef.age+=dt;ef.mesh.scale.setScalar(.2+ef.age*ef.scale*2);if(ef.material)ef.material.opacity=Math.max(0,.9-ef.age);else if(ef.mesh.material)ef.mesh.material.opacity=Math.max(0,.8-ef.age);if(ef.age>.5){scene.remove(ef.mesh);effects.splice(i,1);}}if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show');}updateInteract();updateHud();if(Math.floor(state.playSeconds)%10===0&&Math.floor(state.playSeconds)!==Math.floor(state.playSeconds-dt))save();}
if(state.started){tickExpandedWorld(dt);camera.position.lerp(camTarget(),.12);camera.lookAt(player.position.x,0.8,player.position.z);}else{introCameraClock+=dt;const t=Math.min(introCameraClock/5.2,1),e=t*t*(3-2*t);camera.position.set(7.5*(1-e),5.2+2.8*e,8.5+3.5*e);camera.lookAt(0,1.05,0);}renderer.render(scene,camera);}
// ===== v0.3 combat polish: weapon-specific motion, 3D skill VFX, boss roster =====
state.bossKills ??= 0;
state.bossCycle ??= state.bossKills;
state.skillCasts ??= 0;
state.bestEnhancement ??= state.weaponLevel;

// Replace the simple weapon with a more recognizable model for each weapon family.
function buildWeapon__superseded2(){
  weaponGroup.clear();
  const lv=state.weaponLevel, idx=state.weaponIndex||0;
  const hue=(lv*.031+idx*.137)%1, glow=new THREE.Color().setHSL(hue,.82,.58);
  const metal=new THREE.MeshStandardMaterial({color:glow,metalness:.88,roughness:.2,emissive:glow,emissiveIntensity:.12+Math.min(lv*.012,1.05)});
  const gold=new THREE.MeshStandardMaterial({color:0xe4bd72,metalness:.9,roughness:.22,emissive:0x5b3510,emissiveIntensity:.12});
  const grip=new THREE.MeshStandardMaterial({color:0x3b2925,roughness:.8});
  const add=(geo,mat,pos,rot)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(rot)m.rotation.set(...rot);m.castShadow=true;weaponGroup.add(m);return m;};
  add(new THREE.CylinderGeometry(.055,.075,.72,9),grip,[0,-.22,0]);
  if(idx===0){ // longsword
    add(new THREE.BoxGeometry(.17,1.42,.09),metal,[0,.63,0]);
    add(new THREE.ConeGeometry(.12,.34,4),metal,[0,1.5,0]);
    add(new THREE.BoxGeometry(.58,.09,.14),gold,[0,.06,0]);
  } else if(idx===1){ // greatsword
    add(new THREE.BoxGeometry(.34,1.75,.15),metal,[0,.76,0]);
    add(new THREE.ConeGeometry(.2,.4,4),metal,[0,1.82,0]);
    add(new THREE.BoxGeometry(.76,.13,.18),gold,[0,.05,0]);
    add(new THREE.TorusGeometry(.2,.045,8,16),gold,[0,-.34,0],[Math.PI/2,0,0]);
  } else if(idx===2){ // dual blades
    for(const x of [-.2,.2]){add(new THREE.CylinderGeometry(.035,.045,.48,8),grip,[x,-.2,0]);add(new THREE.BoxGeometry(.105,1.12,.07),metal,[x,.62,0],[0,0,x<0?-.08:.08]);add(new THREE.ConeGeometry(.09,.22,4),metal,[x,1.29,0]);}
  } else if(idx===3){ // spear
    add(new THREE.CylinderGeometry(.035,.055,1.9,8),grip,[0,.35,0]);
    add(new THREE.ConeGeometry(.2,.72,6),metal,[0,1.62,0]);
    add(new THREE.ConeGeometry(.13,.35,6),metal,[0,-.68,0],[Math.PI,0,0]);
    add(new THREE.TorusGeometry(.17,.035,7,16),gold,[0,1.22,0],[Math.PI/2,0,0]);
  } else if(idx===4){ // arcane staff
    add(new THREE.CylinderGeometry(.055,.075,1.85,8),grip,[0,.32,0]);
    add(new THREE.TorusGeometry(.28,.055,8,20),gold,[0,1.34,0],[Math.PI/2,0,0]);
    add(new THREE.OctahedronGeometry(.28+lv*.001),metal,[0,1.34,0]);
    for(let j=0;j<3;j++)add(new THREE.OctahedronGeometry(.075),gold,[Math.cos(j*2.1)*.37,1.34+Math.sin(j*2.1)*.37,0]);
  } else { // bow
    add(new THREE.TorusGeometry(.62,.055,8,24,Math.PI*1.15),metal,[0,.65,0],[0,0,Math.PI*.42]);
    add(new THREE.CylinderGeometry(.018,.018,1.35,5),gold,[0,.65,.02]);
    add(new THREE.CylinderGeometry(.035,.035,.48,7),grip,[0,.2,0]);
  }
  // Every enhancement level gets a deterministic silhouette ornament and orbiting crest.
  const crestCount=1+(lv%5);
  for(let i=0;i<crestCount;i++){
    const a=(i/crestCount)*Math.PI*2;
    add(new THREE.OctahedronGeometry(.045+(lv%4)*.012),gold,[Math.cos(a)*(.2+(lv%3)*.025),.42+i*.13,Math.sin(a)*.1]);
  }
  if(lv>=10){const aura=new THREE.Mesh(new THREE.TorusGeometry(.34+(lv%8)*.018,.018,6,24),new THREE.MeshBasicMaterial({color:glow,transparent:true,opacity:.8}));aura.position.y=.78;aura.rotation.x=Math.PI/2;weaponGroup.add(aura);}
  if(lv>=50){const crown=add(new THREE.IcosahedronGeometry(.13+(lv%10)*.01),metal,[0,1.95,0]);crown.rotation.y=lv*.1;}
  if(lv>=90){for(let i=0;i<4;i++)add(new THREE.TetrahedronGeometry(.12),gold,[Math.cos(i*Math.PI/2)*.28,1.05,Math.sin(i*Math.PI/2)*.18]);}
  weaponGroup.scale.setScalar(1+lv*.0025);
}

// Layered 3D impact rings and shards replace the flat single-ring effect.
function effect(position,color,scale=1){
  const group=new THREE.Group(); group.position.copy(position); group.position.y=.12;
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(.72,1,48),mat);ring.rotation.x=-Math.PI/2;group.add(ring);
  const inner=new THREE.Mesh(new THREE.RingGeometry(.25,.34,32),mat);inner.rotation.x=-Math.PI/2;inner.position.y=.025;group.add(inner);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const shard=new THREE.Mesh(new THREE.ConeGeometry(.09,.42,5),mat);shard.position.set(Math.cos(a)*.65,.22,Math.sin(a)*.65);shard.rotation.z=-Math.PI/2;shard.rotation.y=-a;group.add(shard);}
  group.material=mat;group.scale.setScalar(.2);scene.add(group);effects.push({mesh:group,material:mat,age:0,scale});
}

// Three distinct boss silhouettes: ancient treant, crystal golem, and void wraith.
const originalAddEnemy=addEnemy;
function addEnemyV3(x,z,bossFlag=false){
  if(!bossFlag)return originalAddEnemy(x,z,false);
  const types=[
    {name:'고대 수목의 군주',hp:650,color:0x54783b},
    {name:'심연 수정 골렘',hp:900,color:0x4c8ca8},
    {name:'공허의 망령왕',hp:1200,color:0x684b91}
  ];
  const type=types[(state.bossCycle||0)%types.length];
  const g=new THREE.Group();
  const coreMat=new THREE.MeshStandardMaterial({color:type.color,roughness:.48,metalness:.25,emissive:type.color,emissiveIntensity:.22});
  const dark=new THREE.MeshStandardMaterial({color:0x292d35,roughness:.85});
  if((state.bossCycle||0)%3===0){
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.62,.9,2.6,7),dark);trunk.position.y=1.35;g.add(trunk);
    const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25,1),coreMat);crown.position.y=2.75;g.add(crown);
    for(let i=0;i<4;i++){const branch=new THREE.Mesh(new THREE.CylinderGeometry(.12,.22,1.6,6),dark);branch.position.set(Math.cos(i*Math.PI/2)*.95,1.8,Math.sin(i*Math.PI/2)*.95);branch.rotation.z=(i%2?-.65:.65);g.add(branch);}
  } else if((state.bossCycle||0)%3===1){
    const torso=new THREE.Mesh(new THREE.DodecahedronGeometry(1.55,1),coreMat);torso.position.y=1.65;g.add(torso);
    for(let i=0;i<6;i++){const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(.48,0),dark);const a=i*Math.PI/3;rock.position.set(Math.cos(a)*1.25,1.2+(i%2)*.7,Math.sin(a)*.8);g.add(rock);}
    const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.65),new THREE.MeshStandardMaterial({color:0x9df3ff,emissive:0x42dfff,emissiveIntensity:1.4}));crystal.position.y=2.1;g.add(crystal);
  } else {
    const robe=new THREE.Mesh(new THREE.ConeGeometry(1.35,3.2,8),coreMat);robe.position.y=1.55;g.add(robe);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.58,12,10),dark);head.position.y=3.05;g.add(head);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(1.05,.09,8,32),new THREE.MeshBasicMaterial({color:0xb99aff}));halo.position.y=3.35;halo.rotation.x=.35;g.add(halo);
    for(let i=0;i<3;i++){const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.22),coreMat);const a=i*2.1;orb.position.set(Math.cos(a)*1.35,1.6+Math.sin(a)*.5,Math.sin(a)*1.1);g.add(orb);}
  }
  // eyes / weak point
  const eyeMat=new THREE.MeshBasicMaterial({color:0xffdf83});
  for(const s of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),eyeMat);eye.position.set(s*.34,2.15,.85);g.add(eye);}
  g.position.set(x,0,z);scene.add(g);
  const e={group:g,mesh:g.children[0],hp:type.hp,maxHp:type.hp,boss:true,bossType:type.name,attack:2.2,dead:false,special:5.5,phase:1};
  enemies.push(e);boss=e;state.bossMaxHp=type.hp;state.bossHp=type.hp;
  $('boss-bar-wrap').classList.remove('hidden');const label=document.querySelector('.boss-title');if(label)label.textContent=`${type.name} · 보스`;
  $('boss-bar').style.width='100%';return e;
}
addEnemy=addEnemyV3;

// Weapon swing animation is driven by the render loop, not a one-frame snap.
let swingClock=0, swingWeapon=0, lastSwingAt=0;
const originalAttack=attack;
function attackV3(){if(!state.started||performance.now()-lastSwingAt<swingCd())return;lastSwingAt=performance.now();originalAttack();swingClock=.28;swingWeapon=0;}
attack=attackV3;
function tickCombatVisuals(dt){
  if(swingClock>0){swingClock=Math.max(0,swingClock-dt);const t=1-swingClock/.28;const wave=Math.sin(t*Math.PI);weaponGroup.rotation.x=-wave*1.05;weaponGroup.rotation.z=-.2+wave*.32;}
  else {weaponGroup.rotation.x=THREE.MathUtils.lerp(weaponGroup.rotation.x,0,.25);weaponGroup.rotation.z=THREE.MathUtils.lerp(weaponGroup.rotation.z,-.2,.18);}
  const body=player.children[0];if(body)body.position.y=.9+Math.sin(state.playSeconds*7)*.025;
}

// Skill casting now adds a distinct visual signature for each of the 100 skill IDs.
const originalUseSkill=useSkill;
function useSkillV3(key){
  const id=state.equippedSkills?.[key]||0;
  originalUseSkill(key);
  if(!id||id>(state.bestEnhancement||0))return;
  const kind=(id-1)%10, hue=(id*.071)%1, color=new THREE.Color().setHSL(hue,.9,.62);
  const p=player.position.clone();
  if(kind===0||kind===7){const slash=new THREE.Mesh(new THREE.TorusGeometry(2.1,.09,8,48,Math.PI*1.35),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));slash.position.copy(p);slash.position.y=1.15;slash.rotation.set(Math.PI/2,0,player.rotation.y-.7);scene.add(slash);effects.push({mesh:slash,material:slash.material,age:0,scale:2.4});}
  else if(kind===2){effect(p,0x8df5ff,2.8);}
  else if(kind===3||kind===4){const shield=new THREE.Mesh(new THREE.SphereGeometry(1.55,18,12),new THREE.MeshBasicMaterial({color,wireframe:true,transparent:true,opacity:.55}));shield.position.set(p.x,1,p.z);scene.add(shield);effects.push({mesh:shield,material:shield.material,age:0,scale:1.4});}
  else {effect(p,color,kind===9?7:4.5);}
  state.skillCasts=(state.skillCasts||0)+1;
}
useSkill=useSkillV3;

// Add a special attack to each boss archetype while retaining its normal pursuit AI.
function tickBossAbilities(dt){
  for(const e of enemies){if(!e.boss||e.dead)continue;e.special=(e.special??5)-dt;if(e.special>0)continue;
    const d=e.group.position.distanceTo(player.position);if(d<15){
      const tint=e.bossType.includes('수목')?0x85c65c:e.bossType.includes('수정')?0x6feaff:0xb48aff;
      effect(player.position.clone(),tint,5.2);
      const raw=e.bossType.includes('수목')?13:e.bossType.includes('수정')?18:22;
      state.hp=Math.max(0,state.hp-raw/(1+armorBonuses().def*.12));
      toast(`${e.bossType}의 특수 공격!`);
      if(state.hp<=0){state.hp=state.maxHp;player.position.set(0,0,0);state.gold=Math.max(0,state.gold-30);toast('보스에게 쓰러졌습니다. 시작 지점에서 부활합니다. 골드 30G 손실');}
    }
    e.special=e.bossType.includes('수목')?7:e.bossType.includes('수정')?5.5:4.2;
  }
}

// Add three-stage boss progression: each victory unlocks the next guardian after more hunts.
function checkBossProgress(){
  const needed=8+(state.bossKills||0)*6;
  if(!boss&&!state.bossSpawned&&state.kills>=needed&&!state.dungeonActive&&!currentRoom&&(currentZone.key==='forest'||currentZone.key==='town')){state.bossSpawned=true;state.bossCycle=state.bossKills||0;addEnemy(-18, -18, true);toast('새로운 지역 보스가 나타났습니다!');}
}

// Update the effect cleanup to support groups with a shared material.
const oldAnimate=animate;
// The main loop calls this hook through a small injected line below.
function tickExpandedWorld(dt){tickCombatVisuals(dt);tickBossAbilities(dt);checkBossProgress();}


requestAnimationFrame(animate);updateHud();


// ===== Expanded systems: weapon collection, 100 distinct skills, armor, enchants =====
state.weaponIndex ??= 0;
state.ownedWeapons ??= [weaponTypes[0].name];
state.equippedSkills ??= {q:1,e:2,r:3};
state.armor ??= {};
state.armorCrafted ??= [];
state.bestEnhancement ??= state.weaponLevel;
state.enchant ??= '없음';
state.inventory ??= {};
for (const [k,v] of Object.entries({'철광석':0,'마력 결정':0,'몬스터의 정수':0,'마법 가루':0,'나무':0,'약초':0,'하락 방지권':0,'가죽':0,'빛나는 파편':0})) state.inventory[k] ??= v; for (const [k,v] of Object.entries({'구리 광석':0,'은 광석':0,'심층 수정':0,'고대의 뿌리':0,'뼈 조각':0,'정예 몬스터 핵':0,'돌파의 인장':0,'서리 결정':0,'화산석':0,'수정 파편':0,'고대 유물 조각':0,'고대 수호핵':0,'빙결 핵':0,'화염 핵':0,'공허 파편':0,'고대 수액':0,'심연 수정핵':0})) state.inventory[k] ??= v; state.weaponCaps ??= {};
// Save migration: previous prototype weapon classes are converted to the matching starter sword collection.
const legacyWeaponMap={'장검':weaponTypes[0].name,'대검':weaponTypes[11].name,'쌍검':weaponTypes[22].name,'창':weaponTypes[33].name,'마도 지팡이':weaponTypes[44].name,'활':weaponTypes[55].name,'초보자의 검':weaponTypes[0].name};
state.ownedWeapons=(state.ownedWeapons||[]).map(n=>legacyWeaponMap[n]||n).filter(n=>weaponTypes.some(w=>w.name===n));
if(!state.ownedWeapons.length)state.ownedWeapons=[weaponTypes[0].name];
state.weaponIndex=Math.max(0,Math.min(99,Number(state.weaponIndex)||0));
if(!state.ownedWeapons.includes(weaponTypes[state.weaponIndex].name)){state.weaponIndex=weaponTypes.findIndex(w=>w.name===state.ownedWeapons[0]);}
currentWeapon=weaponTypes[state.weaponIndex]||weaponTypes[0];
state.weaponName=currentWeapon.name;
state.weaponLevels ??= {};
for(const name of state.ownedWeapons) state.weaponLevels[name] ??= 0;
state.weaponLevels[state.weaponName]=Math.max(state.weaponLevels[state.weaponName]||0,state.weaponLevel||0);
state.weaponLevel=state.weaponLevels[state.weaponName]||0;
state.bestEnhancement=Math.max(state.bestEnhancement||0,state.weaponLevel);

const skillNameParts = [
 ['바람','불꽃','서리','번개','대지','그림자','광휘','독','혈월','성운'],
 ['가르기','폭풍','낙하','연격','쇄도','파동','장막','분쇄','섬광','심판']
];
const skillDescriptions = [
 '전방의 적에게 강력한 일격을 가합니다.','주변 적에게 범위 피해를 줍니다.','짧은 거리를 빠르게 이동하며 공격합니다.','일정 시간 받는 피해를 줄입니다.','체력을 회복하고 주변 적을 밀쳐냅니다.',
 '속성 폭발을 일으켜 추가 피해를 줍니다.','적을 느리게 하고 지속 피해를 줍니다.','적을 관통하는 투사체를 발사합니다.','공격력을 일시적으로 높입니다.','넓은 범위에 강력한 마무리 공격을 합니다.'
];
const fullSkillNames = Array.from({length:100},(_,i)=>`${skillNameParts[0][Math.floor(i/10)]} ${skillNameParts[1][i%10]}`);
for(let i=0;i<100;i++) skillList[i]={id:i+1,name:fullSkillNames[i],type:['공격','광역','이동','방어','회복','속성','약화','관통','강화','궁극'][i%10],desc:skillDescriptions[i%10]};

function buildWeapon(){
  weaponGroup.clear();
  const sword=weaponTypes[state.weaponIndex]||weaponTypes[0];
  const lv=state.weaponLevel, hue=((state.weaponIndex*.61803398875)+(lv*.037))%1;
  const color=new THREE.Color().setHSL(hue,.72,Math.min(.72,.48+lv*.002));
  const bladeMat=new THREE.MeshStandardMaterial({color:sword.color,metalness:.88,roughness:.19,emissive:color,emissiveIntensity:.12+lv*.009});
  const gold=new THREE.MeshStandardMaterial({color:0xcaa85e,metalness:.9,roughness:.22});
  const grip=new THREE.MeshStandardMaterial({color:0x493020,roughness:.82});
  const add=(geo,mat,pos,rot)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(rot)m.rotation.set(...rot);m.castShadow=true;weaponGroup.add(m);return m;};
  // Every collection entry is a sword. Each has its own blade silhouette, guard, pommel and palette.
  add(new THREE.CylinderGeometry(.055,.07,.72,8),grip,[0,-.22,0]);
  const L=sword.bladeLength+Math.min(lv*.002, .22), W=sword.bladeWidth;
  if(sword.bladeStyle===0) add(new THREE.BoxGeometry(W,L,.075),bladeMat,[0,.62,0]);
  else if(sword.bladeStyle===1) add(new THREE.CylinderGeometry(W*.55,W,L,6),bladeMat,[0,.62,0]);
  else if(sword.bladeStyle===2) add(new THREE.ConeGeometry(W*1.25,L,4),bladeMat,[0,.62,0],[0,0,Math.PI]);
  else if(sword.bladeStyle===3){add(new THREE.BoxGeometry(W,L,.07),bladeMat,[0,.62,0]);add(new THREE.BoxGeometry(W*.55,L*.55,.085),gold,[0,.68,.045]);}
  else {add(new THREE.CapsuleGeometry(W*.48,L*.43,4,7),bladeMat,[0,.62,0]);}
  const guardStyle=state.weaponIndex%4;
  if(guardStyle===0)add(new THREE.BoxGeometry(.52,.075,.14),gold,[0,.08,0]);
  else if(guardStyle===1)add(new THREE.TorusGeometry(.24,.035,7,20),gold,[0,.08,0],[Math.PI/2,0,0]);
  else if(guardStyle===2){add(new THREE.ConeGeometry(.14,.48,5),gold,[-.2,.08,0],[0,0,Math.PI/2]);add(new THREE.ConeGeometry(.14,.48,5),gold,[.2,.08,0],[0,0,-Math.PI/2]);}
  else add(new THREE.OctahedronGeometry(.2),gold,[0,.08,0]);
  add(new THREE.OctahedronGeometry(.12+(lv%7)*.012),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.5}),[0,1.28,0]);
  // Enhancement level changes the ornament layout and aura; the sword identity remains recognizable.
  const ornamentCount=1+(lv%7);
  for(let i=0;i<ornamentCount;i++){const a=(i/ornamentCount)*Math.PI*2;add(new THREE.OctahedronGeometry(.045+(lv%4)*.009),gold,[Math.cos(a)*(.16+(lv%3)*.035),.3+i*.13,Math.sin(a)*.09]);}
  if(lv>=10){const aura=add(new THREE.TorusGeometry(.3+(lv%8)*.02,.018,6,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.82}),[0,.72,0],[Math.PI/2,0,0]);}
  if(lv>=50)add(new THREE.IcosahedronGeometry(.15+(lv%10)*.01),bladeMat,[0,1.75,0]);
  if(lv>=90)for(let i=0;i<4;i++)add(new THREE.TetrahedronGeometry(.12),gold,[Math.cos(i*Math.PI/2)*.28,1.02,Math.sin(i*Math.PI/2)*.18]);
  weaponGroup.rotation.z=-.2;weaponGroup.scale.set(1+lv*.003,1+lv*.003,1+lv*.002);
}


function unlockRandomSword(){
  const locked=weaponTypes.filter(w=>!state.ownedWeapons.includes(w.name));
  if(!locked.length){toast('검 100종을 모두 수집했습니다!');return null;}
  const found=locked[Math.floor(Math.random()*locked.length)];state.ownedWeapons.push(found.name);state.weaponLevels??={};state.weaponLevels[found.name]=0;state.codex.weapons??=[];state.codex.weapons.push(found.name);toast(`보스 보상: ${found.name} 설계도 획득!`);return found;
}
function weaponPanel(){
  const c=$('panel-content');
  const cards=weaponTypes.map((w,i)=>{const lv=state.weaponLevels?.[w.name]||0;return `<div class="item-card sword-card ${state.ownedWeapons.includes(w.name)?'':'locked'} ${state.weaponIndex===i?'equipped':''}" data-sword-card="${i}" style="--evo:${Math.min(1,lv/150)}"><div class="sw-ico ${state.ownedWeapons.includes(w.name)?'':'dim'}"><img class="sw-img" src="${w.image}" alt="${w.name}" loading="lazy"></div><h3>${String(i+1).padStart(3,'0')}. ${w.name}</h3><p>${w.rarity} · 기본 공격력 ${Math.round(w.base)} · ${w.trait}</p><p>${w.traitText}</p><p>${state.ownedWeapons.includes(w.name)?`보유 중 · +${lv}강`:'미발견 · 상인 또는 보스 보상으로 획득'}</p><button data-weapon="${i}" ${!state.ownedWeapons.includes(w.name)?'disabled':''}>${state.weaponIndex===i?'장착 중':'장착'}</button></div>`;}).join('');
  c.innerHTML=`<h2>검 도감 · ${state.ownedWeapons.filter(n=>weaponTypes.some(w=>w.name===n)).length}/100</h2><p class="sub">이 게임의 무기는 전부 검입니다. 100종의 검은 각각 공격력, 외형, 고유 특성을 가집니다. 각 검은 별도의 +0~+150 강화 기록을 가집니다.</p><input id="sword-search" class="search-input" placeholder="검 이름, 등급, 특성 검색"><div class="panel-grid" id="sword-grid">${cards}</div>`;
  $('sword-search').oninput=e=>{const q=e.target.value.trim().toLowerCase();c.querySelectorAll('[data-sword-card]').forEach(card=>{const w=weaponTypes[+card.dataset.swordCard];card.style.display=[w.name,w.rarity,w.trait,w.traitText].join(' ').toLowerCase().includes(q)?'':'none';});};
  c.querySelectorAll('[data-weapon]').forEach(b=>b.onclick=()=>{state.weaponLevels??={};state.weaponLevels[state.weaponName]=state.weaponLevel;state.weaponIndex=+b.dataset.weapon;currentWeapon=weaponTypes[state.weaponIndex];state.weaponName=currentWeapon.name;state.weaponLevel=state.weaponLevels[state.weaponName]||0;buildWeapon();save();weaponPanel();updateHud();toast(`${currentWeapon.name} +${state.weaponLevel} 장착!`);});
}
function skillPanel(){
 const c=$('panel-content');const unlocked=skillList.slice(0,state.bestEnhancement);
 c.innerHTML=`<h2>스킬 도감 · ${unlocked.length}/100</h2><p class="sub">전체 무기 공통 스킬 100개. 강화 단계에 따라 하나씩 해금됩니다. Q/E/R 슬롯에 장착하세요.</p><div class="item-card"><h3>현재 장착</h3><div class="rowline"><span>Q</span><b>${skillList[state.equippedSkills.q-1]?.name||'미장착'}</b></div><div class="rowline"><span>E</span><b>${skillList[state.equippedSkills.e-1]?.name||'미장착'}</b></div><div class="rowline"><span>R</span><b>${skillList[state.equippedSkills.r-1]?.name||'미장착'}</b></div></div><div class="panel-grid">${skillList.map(sk=>`<div class="item-card ${sk.id>state.bestEnhancement?'locked':''}"><h3>${String(sk.id).padStart(2,'0')}. ${sk.name}</h3><p>${sk.type} · ${sk.desc}</p>${sk.id<=state.bestEnhancement?`<div class="skill-equip"><button data-equip="q" data-skill="${sk.id}">Q 장착</button><button data-equip="e" data-skill="${sk.id}">E 장착</button><button data-equip="r" data-skill="${sk.id}">R 장착</button></div>`:'<small>무기 강화 +'+sk.id+'에서 해금</small>'}</div>`).join('')}</div>`;
 c.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{state.equippedSkills[b.dataset.equip]=+b.dataset.skill;save();skillPanel();toast(`${b.dataset.equip.toUpperCase()} 슬롯에 ${skillList[+b.dataset.skill-1].name} 장착`);});
}
function useSkill(key){
 if(!state.started)return;const cd=state.cooldown[key];if(cd>0){toast(`재사용 대기 ${cd.toFixed(1)}초`);return;}
 const id=state.equippedSkills[key]||0;if(!id||id>(state.bestEnhancement||0)){toast('해금된 스킬을 먼저 장착하세요.');return;}
 const sk=skillList[id-1], base=(currentWeapon.base+state.weaponLevel*3)*armorBonuses().skill, kind=(id-1)%10;
 let range=kind===1||kind===9?8:kind===2?5:kind===7?10:5.5, mult=1.8+(kind*.22);
 if(kind===2){player.position.x+=Math.sin(player.rotation.y)*2.5;player.position.z+=Math.cos(player.rotation.y)*2.5;}
 if(kind===3){state.hp=Math.min(state.maxHp,state.hp+12);}
 if(kind===4){state.hp=Math.min(state.maxHp,state.hp+Math.round(state.maxHp*.12));}
 if(kind===8){mult*=1.8;}
 const tint=[0x9ddcff,0xff8b48,0x8ce8f4,0x8acbff,0x8effb0,0xb18cff,0x9bda70,0xf2df9b,0xffd16b,0xff6d9a][kind];
 effect(player.position.clone(),tint,range);let hits=0;
 for(const e of enemies){if(e.dead)continue;const d=e.group.position.distanceTo(player.position);if(d<range){damageEnemy(e,Math.round(base*mult));hits++;if(kind===6)e.attack+=1.2;}}
 state.cooldown[key]=kind===9?22:kind===8?16:kind===3||kind===4?12:6+kind*.6;
 toast(`${sk.name} 발동! ${hits}개 대상 적중`);updateHud();save();
}

const armorRecipes=[
 {name:'수호자의 투구',slot:'머리',effect:'최대 체력 +20',hp:20,def:1,req:{'철광석':8,'가죽':3}},
 {name:'광전사의 갑옷',slot:'상의',effect:'공격력 +1%',atk:1.01,def:2,req:{'철광석':14,'몬스터의 정수':4}},
 {name:'그림자 하의',slot:'하의',effect:'이동 속도 +10%',speed:1.1,req:{'가죽':8,'약초':4}},
 {name:'마력 장갑',slot:'장갑',effect:'스킬 피해 +15%',skill:1.15,req:{'마력 결정':5,'마법 가루':8}},
 {name:'탐험가의 신발',slot:'신발',effect:'채집 보상 +1 확률',gather:1,req:{'가죽':5,'나무':8,'약초':3}}
];
function armorPanel(){const c=$('panel-content');c.innerHTML=`<h2>방어구 제작소</h2><p class="sub">재료를 모아 다섯 부위의 고유 방어구를 제작하고 장착하세요.</p><div class="panel-grid">${armorRecipes.map((a,i)=>`<div class="item-card"><h3>${a.name}</h3><p>${a.slot} · ${a.effect}</p><p>필요 재료: ${Object.entries(a.req).map(([k,v])=>`${k} ${v}`).join(' · ')}</p><p>${state.armorCrafted.includes(a.name)?'제작 완료':'미제작'}</p><button data-armor="${i}">${state.armorCrafted.includes(a.name)?(state.armor[a.slot]===a.name?'장착 중':'장착'):'제작'}</button></div>`).join('')}</div>`;
 c.querySelectorAll('[data-armor]').forEach(b=>b.onclick=()=>{const a=armorRecipes[+b.dataset.armor];if(!state.armorCrafted.includes(a.name)){for(const [k,v] of Object.entries(a.req)){if((state.inventory[k]||0)<v){toast(`${k} 부족`);return;}}for(const [k,v] of Object.entries(a.req))spend(k,v);state.armorCrafted.push(a.name);toast(`${a.name} 제작 완료!`);}state.armor[a.slot]=a.name;save();armorPanel();updateHud();});}
function armorBonuses(){let b={hp:0,def:0,atk:1,skill:1,speed:1,gather:0};for(const a of armorRecipes)if(state.armor[a.slot]===a.name){const t=armorStatsOf(a);b.hp+=t.hp;b.def+=t.def;b.atk*=t.atk;b.skill*=t.skill;b.speed*=t.speed;b.gather+=t.gather;}applySetBonus(b);return b;}
function enchantPanel(){const c=$('panel-content');const enchants=[['화염','화상 피해','마력 결정',3],['빙결','둔화 효과','마력 결정',3],['번개','연쇄 피해','빛나는 파편',3],['독','지속 피해','약초',8],['흡혈','적중 시 체력 회복','몬스터의 정수',5],['치명','치명타 확률 증가','마법 가루',10],['파괴','방어력 일부 무시','철광석',15],['행운','재료 획득 확률 증가','빛나는 파편',2]];c.innerHTML=`<h2>무기 인챈트</h2><p class="sub">인챈트는 무기 강화와 별도로 속성과 특수 효과를 부여합니다.</p><div class="panel-grid">${enchants.map(a=>`<div class="item-card"><h3>${a[0]}</h3><p>${a[1]}</p><p>${a[2]} ${a[3]}개</p><button data-enchant="${a[0]}">적용</button></div>`).join('')}</div><div class="item-card"><b>현재 인챈트: ${state.enchant}</b> <button id="clear-enchant">해제</button></div>`;c.querySelectorAll('[data-enchant]').forEach(b=>b.onclick=()=>setEnchant(b.dataset.enchant));$('clear-enchant').onclick=()=>{state.enchant='없음';save();enchantPanel();};}
function setEnchant(type){const recipes={'화염':['마력 결정',3],'빙결':['마력 결정',3],'번개':['빛나는 파편',3],'독':['약초',8],'흡혈':['몬스터의 정수',5],'치명':['마법 가루',10],'파괴':['철광석',15],'행운':['빛나는 파편',2]};const r=recipes[type];if(!r){state.enchant='없음';}else if(spend(r[0],r[1])){state.enchant=type;toast(`${type} 인챈트 적용!`);}else{toast(`${r[0]} ${r[1]}개가 필요합니다.`);}save();enchantPanel();}
function openPanel(name){$('panel-backdrop').classList.remove('hidden');const c=$('panel-content');
 if(name==='crafting'){craftingPanel();return;}if(name==='weapons'){weaponPanel();return;}if(name==='skills'){skillPanel();return;}if(name==='armor'){armorPanel();return;}if(name==='forge'){openForge();return;}if(name==='enchant'){enchantPanel();return;}
 if(name==='stats'){const b=armorBonuses();c.innerHTML=`<h2>캐릭터 상태 및 통계</h2><div class="panel-grid"><div class="item-card"><h3>전투 능력치</h3><div class="rowline"><span>공격력</span><b>${Math.round((currentWeapon.base+state.weaponLevel*2.4)*b.atk*(state.enchant==='파괴'?1.15:1))}</b></div><div class="rowline"><span>방어력</span><b>${5+b.def}</b></div><div class="rowline"><span>최대 체력</span><b>${state.maxHp}</b></div><div class="rowline"><span>스킬 피해 보정</span><b>${Math.round((b.skill-1)*100)}%</b></div><div class="rowline"><span>이동 속도 보정</span><b>${Math.round((b.speed-1)*100)}%</b></div><div class="rowline"><span>인챈트</span><b>${state.enchant}</b></div></div><div class="item-card"><h3>모험 통계</h3>${[['몬스터 처치',state.kills],['보스 처치',state.bossKills],['누적 피해량',Math.floor(state.damage)],['채집 횟수',state.gathers],['최고 강화',`+${Math.max(state.bestEnhancement||0,state.weaponLevel)}`],['플레이 시간',`${Math.floor(state.playSeconds/60)}분`],['보유 골드',state.gold+' G']].map(x=>`<div class="rowline"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div></div>`;return;}
 if(name==='inventory'){const items=Object.entries(state.inventory).map(([k,v])=>`<span class="chip">${k} × ${v}</span>`).join('');c.innerHTML=`<h2>가방</h2><p class="sub">재료와 소모품</p><div class="resource-list">${items}</div><div class="item-card"><h3>하락 방지권 제작</h3><p>마력 결정 10 · 철광석 15 · 몬스터의 정수 5 · 마법 가루 20</p><button id="craft-protect">하락 방지권 제작</button><b>보유: ${state.inventory['하락 방지권']||0}개</b></div>`;$('craft-protect').onclick=craftProtection;return;}
 if(name==='codex'){c.innerHTML=`<h2>모험 도감</h2><div class="panel-grid"><div class="item-card"><h3>몬스터 도감</h3><p>숲의 몬스터: ${state.kills>0?'발견':'미발견'} · 처치 ${state.kills}회</p><p>숲의 수호자: ${state.bossKills>0?'발견':'미발견'} · 처치 ${state.bossKills}회</p></div><div class="item-card"><h3>검 도감</h3><p>수집한 검: ${state.ownedWeapons.filter(n=>weaponTypes.some(w=>w.name===n)).length}/100</p><p>${state.ownedWeapons.join(' · ')}</p><p>현재 검 강화: +${state.weaponLevel}</p></div><div class="item-card"><h3>방어구 도감</h3><p>${state.armorCrafted.join(' · ')||'아직 제작한 방어구가 없습니다.'}</p></div><div class="item-card"><h3>재료 도감</h3><p>${state.codex.materials.join(' · ')||'미발견'}</p></div><div class="item-card"><h3>스킬 도감</h3><p>해금 ${state.bestEnhancement||0}/100</p><p>${skillList.slice(0,state.bestEnhancement||0).map(x=>x.name).join(' · ')||'강화 +1부터 해금'}</p></div></div>`;return;}
}
const WEAPON_BREAKPOINTS=[25,50,75,100,150];
function weaponCap(name=state.weaponName,level=state.weaponLevel){state.weaponCaps??={};if(!state.weaponCaps[name])state.weaponCaps[name]=WEAPON_BREAKPOINTS.find(x=>level<=x)||150;return state.weaponCaps[name];}
function nextWeaponCap(){const cap=weaponCap();return WEAPON_BREAKPOINTS.find(x=>x>cap)||150;}
function breakthroughRequirement(){const cap=weaponCap();const idx=WEAPON_BREAKPOINTS.indexOf(cap);return {cap,next:nextWeaponCap(),seals:Math.max(1,idx+1),gold:cap*900};}
function breakthroughWeapon(){const r=breakthroughRequirement();if(r.cap>=150){toast('이 무기는 최대 돌파 단계입니다.');return;}if(state.weaponLevel<r.cap){toast(`현재 무기를 +${r.cap}까지 강화해야 합니다.`);return;}if(state.gold<r.gold||(state.inventory['돌파의 인장']||0)<r.seals){toast(`돌파에는 ${r.gold.toLocaleString()}G와 돌파의 인장 ${r.seals}개가 필요합니다.`);return;}state.gold-=r.gold;spend('돌파의 인장',r.seals);state.weaponCaps[state.weaponName]=r.next;toast(`${state.weaponName} 돌파 성공! 최대 강화 +${r.next}`);save();openForge();updateHud();}
function openForge(){const cap=weaponCap();const req=breakthroughRequirement();const atCap=state.weaponLevel>=cap;const cost=100+state.weaponLevel*85;const chance=Math.max(.22,.94-state.weaponLevel*.0035);$('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>대장간 · 무기 강화</h2><p class="sub">강화 재료는 골드만 사용합니다. 무기별 최대 강화 제한은 25 → 50 → 75 → 100 → 150입니다.</p><div class="panel-grid"><div class="item-card forge-weapon-card" style="--evo:${Math.min(1,state.weaponLevel/150)}"><img class="forge-sword-img" src="${currentWeapon.image}" alt="${currentWeapon.name}"><h3>${currentWeapon.name} +${state.weaponLevel}</h3><p>공격력 ${Math.round(currentWeapon.base+state.weaponLevel*2.4)} · 현재 한계 +${cap}</p><p>다음 강화 성공 확률 ${Math.round(chance*100)}%</p><div class="rowline"><span>강화 비용</span><b>${cost.toLocaleString()} G</b></div><button id="enhance-btn" class="primary" ${atCap?'disabled':''}>${atCap?'돌파 필요':'골드로 강화'}</button></div><div class="item-card"><h3>무기 한계 돌파</h3><p>현재 한계 +${cap} → 다음 한계 +${req.next}</p><p>보스 희귀 드롭: 돌파의 인장 ${state.inventory['돌파의 인장']||0}/${req.seals}개</p><p>필요 골드: ${req.gold.toLocaleString()}G</p><p class="sub">보스 처치 시 낮은 확률로 돌파의 인장을 획득합니다.</p><button id="breakthrough-btn" ${!atCap||cap>=150?'disabled':''}>한계 돌파</button></div></div><div class="item-card"><h3>제작소</h3><p>광산·몬스터·보스에게서 재료를 모아 장비와 소모품을 제작하세요.</p><button id="open-crafting">제작소 열기</button></div><div class="item-card"><h3>인챈트 관리</h3><p>현재: ${state.enchant}</p><button id="open-enchants">인챈트 목록 보기</button></div>`;$('enhance-btn').onclick=enhance;$('breakthrough-btn').onclick=breakthroughWeapon;$('open-crafting').onclick=craftingPanel;$('open-enchants').onclick=()=>openPanel('enchant');}
function enhance(){const lv=state.weaponLevel,cap=weaponCap();if(lv>=cap){toast(`현재 최대 강화 +${cap}입니다. 먼저 한계 돌파를 진행하세요.`);return;}const cost=100+lv*85;if(state.gold<cost){toast(`골드가 부족합니다. ${cost.toLocaleString()}G 필요`);return;}state.gold-=cost;const chance=Math.max(.22,.94-lv*.0035);if(Math.random()<chance){state.weaponLevel++;state.bestEnhancement=Math.max(state.bestEnhancement||0,state.weaponLevel);toast(`강화 성공! +${state.weaponLevel}`);}else if(state.protection&&(state.inventory['하락 방지권']||0)>0){spend('하락 방지권',1);toast('강화 실패! 하락 방지권으로 단계 하락 방지');}else{state.weaponLevel=Math.max(0,state.weaponLevel-1);toast(`강화 실패! +${state.weaponLevel}로 하락`);}state.weaponLevels??={};state.weaponLevels[state.weaponName]=state.weaponLevel;buildWeapon();updateHud();save();openForge();}
const craftRecipes=[
{name:'하급 회복 물약',desc:'즉시 체력 35 회복',req:{'약초':3,'몬스터의 정수':1}},
{name:'중급 회복 물약',desc:'즉시 체력 75 회복',req:{'약초':6,'마력 결정':2}},
{name:'상급 회복 물약',desc:'즉시 체력 130 회복',req:{'약초':10,'심층 수정':2}},
{name:'강철 숫돌',desc:'다음 전투 공격력 강화용 소모품',req:{'철광석':5,'구리 광석':3}},
{name:'마력 촉매',desc:'인챈트 재료',req:{'마력 결정':4,'마법 가루':5}},
{name:'화염 폭탄',desc:'주변 적에게 화염 피해',req:{'마법 가루':4,'구리 광석':3}},
{name:'빙결 폭탄',desc:'주변 적을 둔화시키는 폭탄',req:{'마력 결정':3,'심층 수정':1}},
{name:'독 연막탄',desc:'독 속성 전투 도구',req:{'약초':5,'몬스터의 정수':2}},
{name:'수호 부적',desc:'방어용 제작 부적',req:{'고대의 뿌리':2,'마력 결정':2}},
{name:'채집 장갑',desc:'채집 보조 장비',req:{'가죽':4,'나무':5,'구리 광석':2}},
{name:'광부의 곡괭이',desc:'광산 채집 도구',req:{'철광석':8,'나무':4}},
{name:'정찰자의 망토',desc:'탐험용 장비',req:{'가죽':6,'고대의 뿌리':2}},
{name:'정예 사냥꾼 표식',desc:'정예 몬스터 전리품으로 만든 표식',req:{'정예 몬스터 핵':1,'뼈 조각':4}},
{name:'마력 저장석',desc:'마법 제작 재료',req:{'심층 수정':3,'마력 결정':4,'수정 파편':1}},
{name:'빛나는 연마제',desc:'무기 외형 관리용 희귀 재료',req:{'빛나는 파편':2,'은 광석':4}},
{name:'고대 섬유',desc:'고급 장비 제작 재료',req:{'고대의 뿌리':4,'가죽':3,'고대 유물 조각':1}},
{name:'강화 보호 부적',desc:'강화 하락 방지권 제작 재료',req:{'정예 몬스터 핵':2,'마력 결정':5}},
{name:'흡혈의 약제',desc:'흡혈 인챈트 재료',req:{'몬스터의 정수':5,'약초':5}},
{name:'번개 축전석',desc:'번개 인챈트 재료',req:{'심층 수정':2,'빛나는 파편':1,'빙결 핵':1}},
{name:'돌파 인장 조각',desc:'돌파 인장 제작용 보조 재료',req:{'정예 몬스터 핵':3,'은 광석':5,'심층 수정':2}}
];
function craftingPanel(){const c=$('panel-content');c.innerHTML=`<h2>제작소 · 제작 목록</h2><p class="sub">지역별 광물과 채집물, 몬스터 전리품, 희귀 재료를 조합해 20종의 물품을 제작합니다. 돌파의 인장은 보스에게서만 낮은 확률로 획득할 수 있습니다.</p><div class="panel-grid">${craftRecipes.map((r,i)=>`<div class="item-card"><h3>${r.name}</h3><p>${r.desc}</p><p>재료: ${Object.entries(r.req).map(([k,v])=>`${k} × ${v}`).join(' · ')}</p><p>보유: ${state.inventory[r.name]||0}</p><button data-craft-item="${i}">제작</button></div>`).join('')}</div>`;c.querySelectorAll('[data-craft-item]').forEach(b=>b.onclick=()=>craftItem(+b.dataset.craftItem));}
function craftItem(i){const r=craftRecipes[i];if(!r)return;for(const [k,v] of Object.entries(r.req)){if((state.inventory[k]||0)<v){toast(`${k} ${v}개가 필요합니다.`);return;}}for(const [k,v] of Object.entries(r.req))spend(k,v);addItem(r.name,1);toast(`${r.name} 제작 완료!`);save();craftingPanel();}

function craftProtection(){const req={'마력 결정':5,'철광석':8,'정예 몬스터 핵':1};for(const [k,v] of Object.entries(req))if((state.inventory[k]||0)<v){toast(`${k} ${v}개가 필요합니다.`);return;}for(const [k,v] of Object.entries(req))spend(k,v);addItem('하락 방지권',1);toast('하락 방지권 제작 완료!');save();openForge();}
function openMerchant(){if(!merchantActive){toast('상인이 아직 도착하지 않았습니다.');return;}const products=state.merchantStock.map((p,i)=>`<div class="item-card"><h3>${p.name}</h3><p>${p.desc}</p><b>${p.price} G</b><br><button data-buy="${i}">구매</button></div>`).join('');$('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>떠돌이 상인</h2><p class="sub">이번 방문 상품 ${state.merchantStock.length}개 · 최대 3개</p><div class="panel-grid">${products}</div>`;document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buyMerchant(+b.dataset.buy));}
function buyMerchant(i){const p=state.merchantStock[i];if(!p)return;if(state.gold<p.price){toast('골드가 부족합니다.');return;}state.gold-=p.price;if(p.item==='하락 방지권')addItem(p.item,1);else if(p.item==='화염 인챈트')state.enchant='화염';else if(p.weapon){if(!state.ownedWeapons.includes(p.weapon)){state.ownedWeapons.push(p.weapon);state.weaponLevels??={};state.weaponLevels[p.weapon]=0;state.codex.weapons??=[];state.codex.weapons.push(p.weapon);toast(`${p.weapon}을(를) 무기 도감에 추가했습니다.`);}}else addItem(p.item,p.amount||1);state.merchantStock.splice(i,1);updateHud();save();openMerchant();}
function spawnMerchant(){
 merchantActive=true;merchant.visible=true;state.merchantStock=[];
 const supplies=[
  {name:'하락 방지권',item:'하락 방지권',desc:'강화 실패 시 단계 하락 1회 방지',price:180},
  {name:'마력 결정 묶음',item:'마력 결정',amount:4,desc:'마력 결정 4개',price:110},
  {name:'몬스터 정수 묶음',item:'몬스터의 정수',amount:5,desc:'몬스터의 정수 5개',price:95},
  {name:'화염 인챈트',item:'화염 인챈트',desc:'화염 인챈트 적용권',price:220},
  {name:'마법 가루',item:'마법 가루',amount:12,desc:'마법 가루 12개',price:85},
  {name:'빛나는 파편',item:'빛나는 파편',amount:2,desc:'희귀 인챈트 재료',price:160}
 ];
 const blueprints=weaponTypes.filter(w=>!state.ownedWeapons.includes(w.name)).map(w=>({name:`검 설계도: ${w.name}`,weapon:w.name,desc:`${w.rarity} 등급 · ${w.trait} 특성 · ${w.traitText}`,price:180+w.id*9}));
 const pool=[...supplies,...blueprints];
 const count=2+Math.floor(Math.random()*2);
 while(state.merchantStock.length<count&&pool.length){const index=Math.floor(Math.random()*pool.length);const product=pool.splice(index,1)[0];state.merchantStock.push(product);}
 toast(`떠돌이 상인이 도착했습니다! 상품 ${state.merchantStock.length}개`);
}

// Weapon-specific basic attacks and elemental enchantment effects.
function attack(){
 if(!state.started||!$('panel-backdrop').classList.contains('hidden'))return;
 weaponGroup.rotation.x=-.95;setTimeout(()=>weaponGroup.rotation.x=0,150);
 const ab=armorBonuses();
 const reach=currentWeapon.reach||3.1;
 let dmg=(currentWeapon.base+state.weaponLevel*2.4)*ab.atk*(currentWeapon.multiplier||1);
 if(state.enchant==='파괴')dmg*=1.18;
 if(state.enchant==='치명'&&Math.random()<.25)dmg*=2;
 if(state.enchant==='화염')dmg*=1.2;
 if(state.enchant==='독')dmg*=1.12;
 let hit=false;
 for(const e of enemies){if(e.dead)continue;const d=e.group.position.distanceTo(player.position);if(d<reach){damageEnemy(e,Math.round(dmg));hit=true;if(state.enchant==='빙결')e.attack+=.7;if(state.enchant==='독')e.attack+=.3;if(state.enchant==='흡혈')state.hp=Math.min(state.maxHp+ab.hp,state.hp+2);}}
 if(state.enchant==='번개'&&hit){effect(player.position.clone(),0x8ddcff,reach+1);}
 if(state.enchant==='행운'&&hit&&Math.random()<.12)addItem('빛나는 파편',1);
 effect(player.position.clone(),state.enchant==='화염'?0xff783d:state.enchant==='빙결'?0x75dfff:0xe9d18c,1.5);
 if(!hit)toast('공격이 빗나갔습니다.');updateHud();
}

let dodgeReadyAt=0;
function dodge(){if(!state.started)return;const now=performance.now();if(now<dodgeReadyAt){toast('회피 재사용 대기 중');return;}dodgeReadyAt=now+dodgeCd();const dir=new THREE.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));player.position.add(dir.multiplyScalar(-4));player.position.y=0;toast('회피!');}
function updateHud(){
 const maxHp=state.maxHp;
 $('hp-bar').style.width=(state.hp/maxHp*100)+'%';$('hp-text').textContent=`${Math.ceil(state.hp)} / ${maxHp}`;
 $('gold-text').textContent=state.gold+' G';$('weapon-text').textContent=`${state.weaponName} +${state.weaponLevel}`;
 $('kill-count').textContent=state.kills;$('gather-count').textContent=state.gathers;$('merchant-timer').textContent=merchantActive?'도착!':Math.ceil(state.merchantIn)+'초';
 const slots=document.querySelectorAll('.skill-slot:not(.dodge) b');['q','e','r'].forEach((k,i)=>{if(slots[i])slots[i].textContent=skillList[(state.equippedSkills?.[k]||1)-1]?.name||'미장착';});
}


// ===== v0.5 COMPLETE EXPANSION: dungeons, treasure, dismantling, reroll, evolution =====
state.dungeonRuns ??= 0;
state.dungeonClears ??= 0;
state.chestsOpened ??= 0;
state.dismantledSwords ??= 0;
state.enchantGrade ??= '일반';
state.evolutionTitle ??= '';
state.comboCount ??= 0;
state.lastComboAt ??= 0;

// A visible portal and treasure chests make exploration useful beyond combat.
const dungeonPortal = new THREE.Group();
dungeonPortal.position.set(-6,0,-7);
const portalFrame = new THREE.Mesh(new THREE.TorusGeometry(1.45,.16,10,32),new THREE.MeshStandardMaterial({color:0x9d78ff,metalness:.6,roughness:.2,emissive:0x6035c7,emissiveIntensity:1.1}));
portalFrame.position.y=1.65; portalFrame.scale.set(1,1.35,1); dungeonPortal.add(portalFrame);
const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.25,32),new THREE.MeshBasicMaterial({color:0x39206e,transparent:true,opacity:.62,side:THREE.DoubleSide}));
portalCore.position.set(0,1.65,0); dungeonPortal.add(portalCore);
const portalBase = new THREE.Mesh(new THREE.CylinderGeometry(.9,1.1,.22,8),new THREE.MeshStandardMaterial({color:0x55466e,metalness:.5}));portalBase.position.y=.11;dungeonPortal.add(portalBase);scene.add(dungeonPortal);
const treasureChests=[];
function makeChest(x,z,rare=false){const g=new THREE.Group();const wood=new THREE.MeshStandardMaterial({color:rare?0x493b6d:0x704521,metalness:.25,roughness:.6});const gold=new THREE.MeshStandardMaterial({color:rare?0xbca5ff:0xd7a94d,metalness:.85,roughness:.25,emissive:rare?0x5c39a3:0x50330b,emissiveIntensity:.35});const base=new THREE.Mesh(new THREE.BoxGeometry(.9,.55,.62),wood);base.position.y=.35;g.add(base);const lid=new THREE.Mesh(new THREE.BoxGeometry(.94,.2,.66),gold);lid.position.y=.72;g.add(lid);const lock=new THREE.Mesh(new THREE.BoxGeometry(.13,.2,.07),gold);lock.position.set(0,.52,.35);g.add(lock);g.position.set(x,0,z);g.userData.rare=rare;scene.add(g);treasureChests.push({group:g,rare,available:true});}
for(let i=0;i<5;i++){const a=i*1.256;makeChest(Math.cos(a)*16,Math.sin(a)*16,i===4);}

const baseNearTarget=nearTarget;
nearTarget=function(){
  const dPortal=dungeonPortal.position.distanceTo(player.position);
  if(dPortal<3.8)return {type:'dungeonPortal'};
  let chestBest=null,chestDist=2.8;
  for(const chest of treasureChests){if(!chest.available)continue;const d=chest.group.position.distanceTo(player.position);if(d<chestDist){chestBest=chest;chestDist=d;}}
  if(chestBest)return {type:'chest',obj:chestBest};
  return baseNearTarget();
};

function chestReward(chest){
  chest.available=false;chest.group.visible=false;state.chestsOpened++;
  const gold=chest.rare?220+Math.floor(Math.random()*160):55+Math.floor(Math.random()*75);state.gold+=gold;
  const loot=chest.rare?['빛나는 파편','마력 결정','몬스터의 정수']:['철광석','약초','나무','마법 가루'];
  const item=loot[Math.floor(Math.random()*loot.length)];const amount=chest.rare?2+Math.floor(Math.random()*3):2+Math.floor(Math.random()*4);addItem(item,amount);
  if(chest.rare&&Math.random()<.28)unlockRandomSword();
  toast(`보물 상자 개봉! ${gold}G · ${item} ${amount}개 획득`);updateHud();save();
  setTimeout(()=>{chest.available=true;chest.group.visible=true;},chest.rare?600000:300000);
}

const baseInteract=interact;
interact=function(){const t=nearTarget();if(t?.type==='dungeonPortal'){openPanel('dungeon');return;}if(t?.type==='chest'){chestReward(t.obj);return;}baseInteract();};

function spawnDungeonWave(wave){
  state.dungeonWave=wave;
  if(wave<=3){const count=2+wave;for(let i=0;i<count;i++){const a=(i/count)*Math.PI*2;const e=addEnemy(35+Math.cos(a)*(4+Math.random()*2),35+Math.sin(a)*(4+Math.random()*2),false);e.isDungeon=true;e.hp=e.maxHp=55+wave*28;e.mesh.material.color.setHex([0x71618f,0x477d87,0x8b5b75][wave-1]);}}
  else {const e=addEnemy(41,35,true);e.isDungeon=true;toast('던전 수문장이 나타났습니다!');}
}
function enterDungeon(){if(state.dungeonActive){toast('이미 던전에 입장해 있습니다.');return;}if(state.gold<50){toast('던전 입장에는 50G가 필요합니다.');return;}state.gold-=50;state.dungeonActive=true;state.dungeonWave=1;state.dungeonRuns++;player.position.set(35,0,29);spawnDungeonWave(1);toast('고대 유적 던전 입장! 3개 전투 구역과 수문장을 돌파하세요.');updateHud();save();openPanel('dungeon');}
function finishDungeon(){state.dungeonActive=false;state.dungeonClears++;const gold=350+state.dungeonWave*35;state.gold+=gold;addItem('빛나는 파편',5);addItem('마력 결정',4);addItem('몬스터의 정수',6);if(Math.random()<.5)unlockRandomSword();player.position.set(0,0,0);toast(`던전 공략 성공! ${gold}G와 희귀 재료를 획득했습니다.`);updateHud();save();}
function tickDungeon(){if(!state.dungeonActive)return;const remaining=enemies.filter(e=>e.isDungeon&&!e.dead);if(remaining.length)return;if(state.dungeonWave<4){spawnDungeonWave(state.dungeonWave+1);toast(`던전 ${state.dungeonWave}구역 완료! 다음 구역으로 이동합니다.`);}else finishDungeon();}

function dungeonPanel(){const active=!!state.dungeonActive;$('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>고대 유적 던전</h2><p class="sub">전투 구역 3개와 최종 수문장으로 구성된 도전 콘텐츠입니다.</p><div class="item-card"><span class="dungeon-badge">${active?'공략 진행 중':'입장 가능'}</span><h3>${active?`진행 구역 ${state.dungeonWave}/4`:'던전 입구'}</h3><p>입장료 50G · 일반 몬스터 웨이브 3회 · 최종 보스 1회</p><p>보상: 골드, 빛나는 파편, 마력 결정, 몬스터의 정수, 검 설계도 확률 보상</p><div class="rowline"><span>누적 공략</span><b>${state.dungeonClears}회</b></div><div class="rowline"><span>도전 횟수</span><b>${state.dungeonRuns}회</b></div><button id="dungeon-enter" class="primary" ${active?'disabled':''}>${active?'던전 진행 중':'던전 입장 (50G)'}</button></div>`;const btn=$('dungeon-enter');if(btn)btn.onclick=enterDungeon;}

function workshopPanel(){const candidates=state.ownedWeapons.filter(n=>n!==state.weaponName&&n!==weaponTypes[0].name);const options=candidates.map(n=>{const w=weaponTypes.find(x=>x.name===n);return `<div class="item-card"><h3>${n}</h3><p>${w?.rarity||'검'} · 보유 강화 +${state.weaponLevels?.[n]||0}</p><p>분해 보상: 철광석 ${3+(w?.id||0)%5}개 · 빛나는 파편 ${(w?.id||0)%3+1}개</p><button data-dismantle="${w?.id}">검 분해</button></div>`;}).join('');
 $('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>검 관리 작업대</h2><p class="sub">장착 중인 검과 첫 번째 검은 분해할 수 없습니다. 분해한 검은 도감 보유 목록에서 사라집니다.</p><div class="item-card"><h3>인챈트 재설정</h3><p>현재 인챈트: ${state.enchant||'없음'} · 등급: ${state.enchantGrade||'일반'}</p><p>비용: 빛나는 파편 2개 + 마법 가루 5개</p><button id="enchant-reroll">인챈트 무작위 재설정</button></div><h3 style="margin-top:18px">검 분해</h3><div class="panel-grid">${options||'<div class="item-card"><p>분해할 수 있는 미장착 검이 없습니다. 다른 검을 수집해 보세요.</p></div>'}</div>`;
 $('enchant-reroll').onclick=rerollEnchant;$('panel-content').querySelectorAll('[data-dismantle]').forEach(b=>b.onclick=()=>dismantleSword(+b.dataset.dismantle));}
function dismantleSword(id){const w=weaponTypes[id];if(!w||w.name===state.weaponName||id===0||!state.ownedWeapons.includes(w.name)){toast('이 검은 분해할 수 없습니다.');return;}state.ownedWeapons=state.ownedWeapons.filter(n=>n!==w.name);delete state.weaponLevels[w.name];state.dismantledSwords++;addItem('철광석',3+id%5);addItem('빛나는 파편',id%3+1);state.codex.weapons=(state.codex.weapons||[]).filter(n=>n!==w.name);toast(`${w.name} 분해 완료! 재료를 회수했습니다.`);save();workshopPanel();}
function rerollEnchant(){if(!state.enchant||state.enchant==='없음'){toast('먼저 인챈트를 적용하세요.');return;}if((state.inventory['빛나는 파편']||0)<2||(state.inventory['마법 가루']||0)<5){toast('빛나는 파편 2개와 마법 가루 5개가 필요합니다.');return;}spend('빛나는 파편',2);spend('마법 가루',5);
 const list=['화염','빙결','번개','독','흡혈','치명','파괴','행운'];const old=state.enchant;let next=list[Math.floor(Math.random()*list.length)];if(list.length>1&&next===old)next=list[(list.indexOf(next)+1+Math.floor(Math.random()*(list.length-1)))%list.length];state.enchant=next;state.enchantGrade=['희귀','영웅','전설'][Math.floor(Math.random()*3)];toast(`인챈트 재설정! ${old} → ${next} (${state.enchantGrade})`);save();workshopPanel();}

function playEvolutionSound(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C();const now=ctx.currentTime;[392,523,659,784].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;o.connect(g);g.connect(ctx.destination);g.gain.setValueAtTime(.0001,now+i*.11);g.gain.exponentialRampToValueAtTime(.12,now+i*.11+.04);g.gain.exponentialRampToValueAtTime(.0001,now+i*.11+.42);o.start(now+i*.11);o.stop(now+i*.11+.45);});setTimeout(()=>ctx.close(),1300);}catch{}}
function showEvolution(level){const overlay=$('evolution-screen');if(!overlay)return;const title=level===100?'초월 진화 완료!':`${state.weaponName} 각성!`;const desc=level===100?'전설의 검이 최종 형태에 도달했습니다. 특별 칭호를 획득했습니다.':`강화 +${level} 돌파! 검신과 장식, 오라가 새로운 단계로 진화했습니다.`;$('evolution-title').textContent=title;$('evolution-desc').textContent=desc;$('evolution-level').textContent=`+${level} AWAKENING`;overlay.classList.remove('hidden');playEvolutionSound();const color=new THREE.Color().setHSL((state.weaponIndex*.137+level*.031)%1,.85,.62);effect(player.position.clone(),color,level===100?12:6);if(level===100){state.evolutionTitle='초월의 검술사';state.gold+=1000;addItem('빛나는 파편',20);toast('최종 진화 보상: 초월의 검술사 칭호 · 1,000G · 빛나는 파편 20개');}save();}
$('evolution-close').onclick=()=> $('evolution-screen').classList.add('hidden');
const baseEnhanceWithEvolution=enhance;
enhance=function(){const before=state.weaponLevel;baseEnhanceWithEvolution();if(state.weaponLevel>before&&state.weaponLevel%10===0)showEvolution(state.weaponLevel);};

// A small combo counter rewards deliberate timing without changing the core damage rules.
const baseAttackWithCombo=attack;
attack=function(){const now=performance.now();const swingBefore=lastSwingAt,pc=state.comboCount||0,pl=state.lastComboAt||0;if(now-pl<1150)state.comboCount=pc+1;else state.comboCount=1;state.lastComboAt=now;baseAttackWithCombo();if(lastSwingAt===swingBefore){state.comboCount=pc;state.lastComboAt=pl;return;}if(state.comboCount>=5&&state.comboCount%5===0)toast(`${state.comboCount}연속 공격!`);};

// Keep the original world updates and append dungeon progression.
const previousExpandedTick=tickExpandedWorld;
tickExpandedWorld=function(dt){previousExpandedTick(dt);tickDungeon();};
const previousBossProgress=checkBossProgress;
checkBossProgress=function(){if(state.dungeonActive)return;previousBossProgress();};

// Add navigation entries and route new panels through the existing panel system.
const previousOpenPanel=openPanel;
openPanel=function(name){if(name==='dungeon'){dungeonPanel();return;}if(name==='workshop'){workshopPanel();return;}previousOpenPanel(name);};
function addNavButton(label,panel){if(document.querySelector(`[data-panel="${panel}"]`))return;const b=document.createElement('button');b.dataset.panel=panel;b.textContent=label;b.onclick=()=>openPanel(panel);document.querySelector('.top-actions').appendChild(b);}
addNavButton('던전','dungeon');addNavButton('분해·재설정','workshop');

// Improve interaction hint labels for newly added world objects.
const previousUpdateInteract=updateInteract;
updateInteract=function(){const t=nearTarget();if(t?.type==='dungeonPortal'){$('interact-hint').classList.remove('hidden');$('interact-hint').textContent='F · 고대 유적 던전';return;}if(t?.type==='chest'){$('interact-hint').classList.remove('hidden');$('interact-hint').textContent='F · 보물 상자 열기';return;}previousUpdateInteract();};

// Expose new progress in the statistics and codex panels.
const previousOpenPanelStats=openPanel;
openPanel=function(name){if(name==='stats'||name==='codex'){previousOpenPanelStats(name);const c=$('panel-content');if(name==='stats'){c.insertAdjacentHTML('beforeend',`<div class="item-card" style="margin-top:12px"><h3>추가 모험 기록</h3><div class="rowline"><span>던전 공략</span><b>${state.dungeonClears}회 / ${state.dungeonRuns}회</b></div><div class="rowline"><span>보물 상자 개봉</span><b>${state.chestsOpened}개</b></div><div class="rowline"><span>검 분해</span><b>${state.dismantledSwords}개</b></div><div class="rowline"><span>연속 공격 최고 기록</span><b>${state.bestCombo||0}회</b></div><div class="rowline"><span>칭호</span><b>${state.evolutionTitle||'없음'}</b></div></div>`);}else{c.insertAdjacentHTML('beforeend',`<div class="item-card" style="margin-top:12px"><h3>탐험 콘텐츠 도감</h3><p>던전 공략 ${state.dungeonClears}회 · 보물 상자 ${state.chestsOpened}개 · 검 분해 ${state.dismantledSwords}회</p><p>무기 진화 최고 단계 +${state.bestEnhancement||0} · 칭호 ${state.evolutionTitle||'미획득'}</p></div>`);}return;}if(name==='dungeon'){dungeonPanel();return;}if(name==='workshop'){workshopPanel();return;}previousOpenPanel(name);};

// Track the best combo value and refresh the HUD after new actions.
const previousSave=save;
save=function(){state.bestCombo=Math.max(state.bestCombo||0,state.comboCount||0);previousSave();};
updateHud();


// ===== Cross-device controls and performance tuning (v0.6) =====
// Virtual joystick and large touch actions make the same game playable on phones and tablets.
const touchUI=document.createElement('div');
touchUI.id='touch-controls';
touchUI.innerHTML=`
  <div id="touch-left">
    <div id="move-stick" aria-label="이동 조이스틱"><div id="stick-knob"></div></div>
    <small>이동</small>
  </div>
  <div id="touch-right">
    <button id="touch-interact" class="touch-action touch-small">F<br><span>상호작용</span></button>
    <button id="touch-q" class="touch-action touch-small">Q<br><span>스킬</span></button>
    <button id="touch-e" class="touch-action touch-small">E<br><span>스킬</span></button>
    <button id="touch-r" class="touch-action touch-small">R<br><span>궁극기</span></button>
    <button id="touch-dodge" class="touch-action touch-dodge">회피</button>
    <button id="touch-attack" class="touch-action touch-attack">공격</button>
  </div>`;
$('game-root').appendChild(touchUI);
const stick=$('move-stick'),knob=$('stick-knob');let stickPointer=null;const stickRadius=48;
function resetStick(){touchMove.x=0;touchMove.z=0;knob.style.transform='translate(-50%,-50%)';stickPointer=null;}
stick.addEventListener('pointerdown',e=>{e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e);});
stick.addEventListener('pointermove',e=>{if(stickPointer===e.pointerId){e.preventDefault();moveStick(e);}});
stick.addEventListener('pointerup',e=>{if(stickPointer===e.pointerId)resetStick();});
stick.addEventListener('pointercancel',resetStick);
function moveStick(e){const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const len=Math.hypot(dx,dy),scale=len>stickRadius?stickRadius/len:1;dx*=scale;dy*=scale;touchMove.x=dx/stickRadius;touchMove.z=dy/stickRadius;knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;}
function bindTouchAction(id,fn){const el=$(id);if(!el)return;el.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(state.started&&!$('panel-backdrop').classList.contains('hidden'))return;fn();});}
// Arrow wrappers look the function up at call time, so later hooks (v0.9 audio) also apply to touch buttons.
bindTouchAction('touch-attack',()=>attack());bindTouchAction('touch-q',()=>useSkill('q'));bindTouchAction('touch-e',()=>useSkill('e'));bindTouchAction('touch-r',()=>useSkill('r'));bindTouchAction('touch-dodge',()=>dodge());bindTouchAction('touch-interact',()=>interact());
// Keep the page from scrolling/zooming while the player is using game controls.
document.addEventListener('touchmove',e=>{if(e.target.closest('#touch-controls')||e.target===renderer.domElement)e.preventDefault();},{passive:false});
renderer.domElement.style.touchAction='none';
// Renderer sizing is centralized in resizeGameRenderer above.
// Mobile/tablet hint and layout mode.
if(isTouchDevice){const note=document.querySelector('.start-card small');if(note)note.textContent='터치 조이스틱으로 이동 · 공격/스킬 버튼으로 전투 · 가로 화면 권장';}


// ===== v0.7 cinematic intro controller =====
const introRoot=$('start-screen');
const introSkip=$('skip-intro');
const introSoundButton=$('intro-sound');
let introSoundOn=false, introAudio=null, introFinished=false;
function finishIntro(){if(introFinished)return;introFinished=true;introRoot.classList.add('intro-done');introSkip?.classList.add('hidden');}
const introRevealTimer=setTimeout(finishIntro,5600);
introSkip?.addEventListener('click',()=>{clearTimeout(introRevealTimer);finishIntro();});
function playIntroTone(){
  // v0.9: the one-shot synth fanfare was replaced by the title BGM loop (audio/bgm/title.mp3).
  audio.playBgm('title',{fade:1.2});
}
introSoundButton?.addEventListener('click',()=>{introSoundOn=!introSoundOn;introSoundButton.setAttribute('aria-pressed',String(introSoundOn));introSoundButton.textContent=introSoundOn?'♫ 사운드 켜짐':'♫ 사운드 켜기';if(introSoundOn){audio.setMuted(false);audio.unlock();playIntroTone();}else audio.stopBgm(.6);});
const originalStartButtonHandler=$('start-btn').onclick;
let swordTransferStarted=false;
function transferIntroSwordToPlayer(){
  if(swordTransferStarted)return;
  swordTransferStarted=true;
  const wrap=document.querySelector('.intro-sword-wrap');
  const content=document.querySelector('.intro-content');
  const rune=document.querySelector('.intro-rune');
  const orbitA=document.querySelector('.orbit-a');
  const orbitB=document.querySelector('.orbit-b');
  const slash=document.querySelector('.intro-slash');
  // Freeze the decorative float so the hand-off begins from the sword's exact visible position.
  wrap?.getAnimations().forEach(a=>a.cancel());
  if(wrap){
    wrap.style.animation='none';
    wrap.style.transform='translate(-50%,-50%) rotate(32deg) scale(1)';
  }
  [content,rune,orbitA,orbitB,slash].forEach(el=>{if(el){el.style.transition='opacity .35s ease';el.style.opacity='0';}});
  const target=new THREE.Vector3();
  weaponGroup.getWorldPosition(target);
  target.y+=.62;
  target.project(camera);
  const targetX=(target.x*.5+.5)*innerWidth;
  const targetY=(-target.y*.5+.5)*innerHeight;
  const dx=targetX-innerWidth/2;
  const dy=targetY-innerHeight*.46;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let finished=false;
  const finish=()=>{
    if(finished)return;finished=true;
    introRoot.classList.add('intro-exit');
    try{originalStartButtonHandler?.();}catch(err){window.__reportError?.(err);}
    state.started=true;                                   // never leave the player stuck behind the intro
    setTimeout(()=>{introRoot.classList.add('hidden');},900);
  };
  setTimeout(finish,1600);                                // failsafe: the fly-in animation may never fire onfinish
  if(!wrap||reduced){finish();return;}
  const flight=wrap.animate([
    {transform:'translate(-50%,-50%) rotate(32deg) scale(1)',opacity:1,filter:'drop-shadow(0 0 22px rgba(119,222,255,.55))'},
    {transform:`translate(calc(-50% + ${dx*.72}px),calc(-50% + ${dy*.72}px)) rotate(8deg) scale(.24)`,opacity:1,filter:'drop-shadow(0 0 34px rgba(190,245,255,.95))',offset:.78},
    {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotate(0deg) scale(.075)`,opacity:0,filter:'drop-shadow(0 0 5px rgba(190,245,255,0))'}
  ],{duration:1050,easing:'cubic-bezier(.18,.72,.22,1)',fill:'forwards'});
  flight.onfinish=finish;
}
$('start-btn').onclick=()=>{
  if(introSoundOn)playIntroTone();
  if(!introFinished)finishIntro();
  // Let the SVG sword fly into the already-rendered 3D weapon, then reveal the world.
  // If anything in the fancy hand-off throws, start the game anyway instead of leaving a dark screen.
  try{transferIntroSwordToPlayer();}
  catch(err){
    window.__reportError?.(err);
    introRoot.classList.add('intro-exit');
    try{originalStartButtonHandler?.();}catch(e2){window.__reportError?.(e2);}
    state.started=true;
    setTimeout(()=>introRoot.classList.add('hidden'),900);
  }
};


// ===== v0.9 sound: BGM director + sound effects =====
// Everything below only *observes* game state and calls audio.*; combat, forge, save and
// content logic are untouched. Wrappers follow the same patch pattern as the sections above.
const panelOpen=()=>!$('panel-backdrop').classList.contains('hidden');
const invTotal=()=>Object.values(state.inventory).reduce((a,b)=>a+(+b||0),0);
const hit={hits:0,kills:0,boss:false};            // collected per player action, played once afterwards
let hitCollecting=false;

// -- damage / kill observation (the same function is used by basic attacks and skills)
const audioPrevDamageEnemy=damageEnemy;
damageEnemy=function(e,amount){
  const wasDead=e.dead;
  audioPrevDamageEnemy(e,amount);
  if(wasDead)return;
  if(hitCollecting){hit.hits++;if(e.boss)hit.boss=true;if(e.dead)hit.kills++;}
  else{audio.sfx(e.dead?'enemy_die':'hit',{vary:.12});}
  if(e.dead&&e.boss){
    // Dungeon guardians are covered by the dungeon-clear jingle instead.
    if(!e.isDungeon)audio.sfx('victory');
    audio.sfx('boss_slam',{vol:.8});
  }
};
function flushHitSounds(heavy){
  if(hit.hits>0){audio.sfx(hit.boss||heavy?'hit_heavy':'hit',{vary:.1});if(hit.kills===0&&!heavy)audio.sfx('slash_hit',{vol:.5,delay:.02});}
  if(hit.kills>0)audio.sfx('enemy_die',{vary:.1,delay:.05});
  hit.hits=0;hit.kills=0;hit.boss=false;
}

// -- basic attack (swing sound only when the swing really happened: lastSwingAt changes)
const audioPrevAttack=attack;
attack=function(){
  const swingBefore=lastSwingAt,comboBefore=state.comboCount||0;
  hitCollecting=true;
  try{audioPrevAttack();}finally{hitCollecting=false;}
  if(lastSwingAt!==swingBefore){
    audio.sfx('swing'+(1+Math.floor(Math.random()*3)),{vary:.08});
    flushHitSounds(false);
    if((state.comboCount||0)>=5&&state.comboCount%5===0)audio.sfx('combo',{delay:.05});
  }else{hit.hits=hit.kills=0;hit.boss=false;}
};

// -- skills (one sound per skill family: kind = (id-1)%10)
const audioPrevUseSkill=useSkill;
useSkill=function(key){
  const cdBefore=state.cooldown[key]||0,hpBefore=state.hp;
  hitCollecting=true;
  try{audioPrevUseSkill(key);}finally{hitCollecting=false;}
  const cast=cdBefore<=0&&(state.cooldown[key]||0)>0;
  if(cast){
    const id=state.equippedSkills?.[key]||1,kind=(id-1)%10;
    audio.sfx('skill'+kind,{vary:.04});
    if(hit.hits>0){audio.sfx('hit_heavy',{vol:.8,delay:.08});}
    if(hit.kills>0)audio.sfx('enemy_die',{delay:.14});
  }else if(cdBefore>0||!state.started){audio.sfx('error');}
  else{audio.sfx('error');}
  hit.hits=hit.kills=0;hit.boss=false;
};

// -- dodge
const audioPrevDodge=dodge;
dodge=function(){const t=dodgeReadyAt;audioPrevDodge();if(dodgeReadyAt!==t)audio.sfx('dodge',{vary:.08});else if(state.started)audio.sfx('error',{vol:.6});};

// -- interact: gather / merchant / portal / chest / nothing
const audioPrevInteract=interact;
interact=function(){
  const t=nearTarget(),gathers=state.gathers;
  audioPrevInteract();
  if(!t){audio.sfx('error',{vol:.6});return;}
  if(t.type==='node'&&state.gathers>gathers)audio.sfx('gather',{vary:.1});
  else if(t.type==='merchant'&&merchantActive)audio.sfx('panel_open');
  else if(t.type==='dungeonPortal')audio.sfx('portal');
};
const audioPrevChestReward=chestReward;
chestReward=function(c){audioPrevChestReward(c);audio.sfx('chest');};
const audioPrevUnlockSword=unlockRandomSword;
unlockRandomSword=function(){const r=audioPrevUnlockSword();if(r)audio.sfx('sword_get',{delay:1.1});return r;};

// -- forge: anvil strike, then the result lands a beat later
const audioPrevEnhance=enhance;
enhance=function(){
  const gold=state.gold,lv=state.weaponLevel,prot=state.inventory['하락 방지권']||0;
  audioPrevEnhance();
  if(state.gold===gold){audio.sfx('error');return;}
  audio.sfx('enhance_start');
  if(state.weaponLevel>lv){if(state.weaponLevel%10!==0)audio.sfx('enhance_success',{delay:.32});}
  else if((state.inventory['하락 방지권']||0)<prot)audio.sfx('protect',{delay:.32});
  else audio.sfx('enhance_fail',{delay:.32});
};
playEvolutionSound=function(){audio.sfx(state.weaponLevel>=100?'evolution_final':'evolution',{delay:.3});};

// -- crafting / enchants / market / workshop
const audioPrevCraft=craftProtection;
craftProtection=function(){const n=state.inventory['하락 방지권']||0;audioPrevCraft();audio.sfx((state.inventory['하락 방지권']||0)>n?'craft':'error');};
const audioPrevSetEnchant=setEnchant;
setEnchant=function(type){const inv=invTotal(),en=state.enchant;audioPrevSetEnchant(type);audio.sfx(type==='없음'?'ui_click':(invTotal()<inv||state.enchant!==en)?'enchant':'error');};
const audioPrevReroll=rerollEnchant;
rerollEnchant=function(){const inv=invTotal();audioPrevReroll();audio.sfx(invTotal()<inv?'enchant':'error');};
const audioPrevBuy=buyMerchant;
buyMerchant=function(i){const g=state.gold;audioPrevBuy(i);audio.sfx(state.gold<g?'buy':'error');};
const audioPrevDismantle=dismantleSword;
dismantleSword=function(id){const n=state.dismantledSwords||0;audioPrevDismantle(id);audio.sfx((state.dismantledSwords||0)>n?'dismantle':'error');};
const audioPrevSpawnMerchant=spawnMerchant;
spawnMerchant=function(){audioPrevSpawnMerchant();audio.sfx('merchant');};

// -- dungeon
const audioPrevEnterDungeon=enterDungeon;
enterDungeon=function(){const was=!!state.dungeonActive;audioPrevEnterDungeon();if(state.dungeonActive&&!was)audio.sfx('portal');else audio.sfx('error');};
const audioPrevFinishDungeon=finishDungeon;
finishDungeon=function(){audioPrevFinishDungeon();audio.sfx('dungeon_clear');};
const audioPrevTickDungeon=tickDungeon;
tickDungeon=function(){const w=state.dungeonWave,a=state.dungeonActive;audioPrevTickDungeon();if(a&&state.dungeonActive&&state.dungeonWave>w)audio.sfx('wave_clear');};

// -- panels / buttons (delegated, capture phase so we can read state before the button's own handler)
const QUIET_BUTTONS='[data-buy],[data-dismantle],[data-enchant],[data-armor],[data-weapon],[data-equip],#enhance-btn,#forge-craft,#craft-protect,#dungeon-enter,#enchant-reroll,#ench-fire,#ench-ice,#start-btn,#skip-intro';
document.addEventListener('click',e=>{
  const btn=e.target.closest?.('button');if(!btn||btn.closest('#touch-controls'))return;
  if(btn.dataset.panel){audio.sfx('panel_open');return;}
  if(btn.id==='close-panel'||btn.id==='evolution-close'){audio.sfx('panel_close');return;}
  if(btn.dataset.weapon||btn.dataset.equip){audio.sfx('equip');return;}
  if(btn.dataset.armor!==undefined){
    const crafted=state.armorCrafted.length,slotBefore=JSON.stringify(state.armor);
    setTimeout(()=>{audio.sfx(state.armorCrafted.length>crafted?'craft':JSON.stringify(state.armor)!==slotBefore?'equip':'error');},0);
    return;
  }
  if(btn.matches(QUIET_BUTTONS))return;
  audio.sfx('ui_click');
},true);
$('panel-backdrop').addEventListener('click',e=>{if(e.target===$('panel-backdrop'))audio.sfx('panel_close');});

// -- sound panel + nav button + M key
function soundPanel(){
  $('panel-backdrop').classList.remove('hidden');
  const p=audio.prefs,pct=v=>Math.round(v*100);
  $('panel-content').innerHTML=`<h2>사운드 설정</h2><p class="sub">배경음악과 효과음을 따로 조절할 수 있습니다. 설정은 이 브라우저에 저장됩니다. (M 키: 음소거)</p>
  <div class="item-card"><label class="toggle"><input type="checkbox" id="snd-mute" ${p.muted?'checked':''}> 전체 음소거</label>
  <div class="rowline"><span>배경음악</span><b id="snd-bgm-val">${pct(p.bgm)}%</b></div><input type="range" id="snd-bgm" min="0" max="100" value="${pct(p.bgm)}" style="width:100%">
  <div class="rowline"><span>효과음</span><b id="snd-sfx-val">${pct(p.sfx)}%</b></div><input type="range" id="snd-sfx" min="0" max="100" value="${pct(p.sfx)}" style="width:100%">
  <p><button id="snd-test">효과음 들어보기</button></p></div>`;
  $('snd-mute').onchange=e=>audio.setMuted(e.target.checked);
  $('snd-bgm').oninput=e=>{audio.setVolume('bgm',e.target.value/100);$('snd-bgm-val').textContent=e.target.value+'%';};
  $('snd-sfx').oninput=e=>{audio.setVolume('sfx',e.target.value/100);$('snd-sfx-val').textContent=e.target.value+'%';};
  $('snd-sfx').onchange=()=>audio.sfx('enhance_success');
  $('snd-test').onclick=()=>{audio.sfx('swing1');audio.sfx('hit',{delay:.14});audio.sfx('enemy_die',{delay:.3});};
}
const audioPrevOpenPanel=openPanel;
openPanel=function(name){if(name==='sound'){soundPanel();return;}audioPrevOpenPanel(name);};
addNavButton('사운드','sound');
window.addEventListener('keydown',e=>{
  if(e.code==='KeyM'&&!e.repeat&&!e.target.matches?.('input[type=text],input:not([type]),textarea')){audio.setMuted(!audio.muted);toast(audio.muted?'사운드 꺼짐 (M)':'사운드 켜짐 (M)');}
});
if(audio.muted){introSoundButton?.setAttribute('aria-pressed','false');}

// -- per-frame: BGM director, footsteps, hurt / respawn sounds, menu ducking
let audioPrevHp=state.hp,audioStepClock=0,audioPrevBoss=null,audioPrevDuck=false;
function desiredTrack(){
  if(!state.started)return 'title';
  if(boss&&!boss.dead&&boss.group.position.distanceTo(player.position)<48)return 'boss';
  if(state.dungeonActive)return 'dungeon';
  if(currentRoom)return 'town';
  return currentZone.track;
}
const audioPrevTick=tickExpandedWorld;
tickExpandedWorld=function(dt){
  audioPrevTick(dt);
  // music follows the situation (town/field -> boss fight -> dungeon)
  const track=desiredTrack();
  if(audio.bgmWant!==track)audio.playBgm(track,{fade:track==='boss'?.6:1.4});
  if(boss&&boss!==audioPrevBoss&&!boss.dead)audio.sfx('boss_appear');
  audioPrevBoss=boss;
  // taking damage / being knocked out (hp refills to max on respawn)
  const hp=state.hp;
  if(hp<audioPrevHp-.01){audio.sfx(audioPrevHp-hp>=12?'boss_slam':'player_hurt',{vary:.08});}
  else if(hp-audioPrevHp>40){audio.sfx('player_down');}
  else if(hp-audioPrevHp>=8){audio.sfx('heal',{vol:.7});}
  audioPrevHp=hp;
  // footsteps while moving
  const open=panelOpen();
  const moving=!open&&(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||Math.abs(touchMove.x)>.2||Math.abs(touchMove.z)>.2);
  audioStepClock-=dt;
  if(moving&&audioStepClock<=0){audio.sfx('step',{vary:.25});audioStepClock=.31;}
  // quieter music behind menus and the evolution card
  const duck=open||!$('evolution-screen').classList.contains('hidden');
  if(duck!==audioPrevDuck){audio.duck(duck);audioPrevDuck=duck;}
};


// ===== v0.9.1: pause while a window is open · rooms · enhance-streak reward =====
// 1) Pause: while any top-menu window (or the evolution card) is open, the whole world
//    freezes (enemies, boss, timers, cooldowns), so nothing can hurt the player in a menu.
const isPaused=()=>!!state.started&&(panelOpen()||!$('evolution-screen').classList.contains('hidden'));
const pauseGameAnimate=animate;
animate=function(now){
  if(isPaused()){
    requestAnimationFrame(animate);
    last=now;                                  // no time jump when the window closes
    audioPrevDuck=true;audio.duck(true);
    renderer.render(scene,camera);
    return;
  }
  pauseGameAnimate(now);
};
// actions that could otherwise still fire from the keyboard while a window is open
const pausePrevAttack=attack;attack=function(...a){if(isPaused())return;return pausePrevAttack.apply(this,a);};
const pausePrevUseSkill=useSkill;useSkill=function(...a){if(isPaused())return;return pausePrevUseSkill.apply(this,a);};
const pausePrevDodge=dodge;dodge=function(...a){if(isPaused())return;return pausePrevDodge.apply(this,a);};
const pausePrevInteract=interact;interact=function(...a){if(isPaused())return;return pausePrevInteract.apply(this,a);};

// 2) Rooms: 무기 / 방어구 / 강화 buttons take the player to a safe room (far outside the field,
//    so no monster can reach it). Close the window and walk to the glowing door, press F to leave.
const ROOMS={
  weapons:{label:'무기의 방',x:400,z:-50,floor:0x28324a,wall:0x1d2638,accent:0x6aa6ff,bg:0x0f1523},
  armor:{label:'방어구의 방',x:400,z:0,floor:0x28423a,wall:0x1b2e28,accent:0x7be0b0,bg:0x0e1c17},
  forge:{label:'대장간',x:400,z:50,floor:0x45302a,wall:0x2e1d18,accent:0xff9a3c,bg:0x1f120c}
};
const ROOM_HALF=8,roomSpin=[];
let currentRoom=null,roomBack=null;
const roomFieldColors={bg:scene.background.getHex?.()??0x91aeb8,fog:scene.fog?.color?.getHex?.()??0x91aeb8};
function rbox(parent,w,h,d,color,x,y,z,extra={}){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.8,...extra}));
  m.position.set(x,y,z);parent.add(m);return m;
}
function rglow(parent,geo,color,x,y,z,spin){
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.4,roughness:.3}));
  m.position.set(x,y,z);parent.add(m);if(spin)roomSpin.push({mesh:m,baseY:y,speed:spin});return m;
}
function buildRoom(key){
  const R=ROOMS[key],g=new THREE.Group();g.position.set(R.x,0,R.z);scene.add(g);
  const H=ROOM_HALF;
  rbox(g,H*2+1,.3,H*2+1,R.floor,0,-.15,0);                       // floor
  rbox(g,H*2+1,3.2,.5,R.wall,0,1.6,-H-.25);                       // north wall
  rbox(g,.5,3.2,H*2+1,R.wall,-H-.25,1.6,0);                       // west wall
  rbox(g,.5,3.2,H*2+1,R.wall,H+.25,1.6,0);                        // east wall
  rbox(g,H*2+1,.5,.4,R.wall,0,.25,H+.2);                          // low south rail (keeps the camera view open)
  for(const [px,pz] of [[-H+.6,-H+.6],[H-.6,-H+.6],[-H+.6,H-.6],[H-.6,H-.6]]){
    rbox(g,.9,3.6,.9,R.wall,px,1.8,pz);rglow(g,new THREE.OctahedronGeometry(.28),R.accent,px,3.9,pz,1.2);
  }
  rbox(g,5,.05,5,R.accent,0,.02,0,{transparent:true,opacity:.25});   // glowing rug
  if(key==='weapons'){
    for(let i=0;i<5;i++){const x=-6+i*3;rbox(g,.7,.15,.5,0x5a4a38,x,1.0,-H+.4);
      rbox(g,.14,2,.06,[0xcfd8e6,0x8fd0ff,0xffd37a,0xc58bff,0x9fffd0][i],x,2.1,-H+.4,{metalness:.8,roughness:.25});rbox(g,.5,.1,.1,0x8a6a3a,x,1.2,-H+.4);}
    const ped=new THREE.Mesh(new THREE.CylinderGeometry(1,1.2,.9,12),new THREE.MeshStandardMaterial({color:0x3a4663,roughness:.6}));ped.position.set(0,.45,-1.5);g.add(ped);
    rglow(g,new THREE.OctahedronGeometry(.55),R.accent,0,1.9,-1.5,1.6);
  }else if(key==='armor'){
    for(let i=0;i<3;i++){const x=-4.5+i*4.5,st=new THREE.Group();st.position.set(x,0,-H+1.5);g.add(st);
      rbox(st,.2,1.2,.2,0x5a4a38,0,.6,0);rbox(st,1.0,1.1,.5,[0x7a8aa0,0x9a7a4a,0x5f8f7a][i],0,1.7,0,{metalness:.6,roughness:.4});
      const head=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),new THREE.MeshStandardMaterial({color:0xb7c3d4,metalness:.6,roughness:.4}));head.position.set(0,2.55,0);st.add(head);
      rbox(st,.7,.9,.1,R.accent,.9,1.6,.2,{emissive:R.accent,emissiveIntensity:.35});}
    rglow(g,new THREE.IcosahedronGeometry(.5),R.accent,0,1.8,-1.5,1.2);
  }else{
    rbox(g,1.6,.9,1,0x3a3a42,0,.45,-1.5,{metalness:.7,roughness:.45});rbox(g,2.2,.35,1.2,0x55555f,0,1.05,-1.5,{metalness:.8,roughness:.35});
    const horn=new THREE.Mesh(new THREE.ConeGeometry(.35,.9,8),new THREE.MeshStandardMaterial({color:0x55555f,metalness:.8,roughness:.35}));horn.rotation.z=-Math.PI/2;horn.position.set(1.7,1.05,-1.5);g.add(horn);
    rbox(g,4,2.6,1.4,0x2a2220,0,1.3,-H+.9);rbox(g,2.4,1.2,.2,0xff7a1c,0,1.2,-H+1.65,{emissive:0xff7a1c,emissiveIntensity:1.6});
    for(let i=0;i<6;i++)rglow(g,new THREE.OctahedronGeometry(.08),0xffc36a,-1.5+i*.6,1.6+(i%3)*.5,-H+2.4,2+i*.3);
  }
  // exit door: glowing ring at the south edge
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.1,.13,8,24),new THREE.MeshStandardMaterial({color:0xfff2b0,emissive:0xfff2b0,emissiveIntensity:1.6}));
  ring.position.set(0,1.4,H-.6);g.add(ring);roomSpin.push({mesh:ring,baseY:1.4,speed:0,ring:true});
  R.exit=new THREE.Vector3(R.x,0,R.z+H-1.2);
}
Object.keys(ROOMS).forEach(buildRoom);

function applyRoomLook(R){
  if(scene.background?.setHex)scene.background.setHex(R?R.bg:roomFieldColors.bg);
  if(scene.fog?.color?.setHex)scene.fog.color.setHex(R?R.bg:roomFieldColors.fog);
}
function snapCamera(){camera.position.copy(camTarget());camera.lookAt(player.position.x,.8,player.position.z);}
function enterRoom(key){
  if(state.dungeonActive||!ROOMS[key])return;                        // dungeon runs stay in the dungeon
  const R=ROOMS[key];
  if(!currentRoom)roomBack=player.position.clone();
  currentRoom=key;
  player.position.set(R.x,0,R.z+2.5);
  Object.assign(walkBounds,{x0:R.x-ROOM_HALF+.8,x1:R.x+ROOM_HALF-.8,z0:R.z-ROOM_HALF+.8,z1:R.z+ROOM_HALF-.8});
  applyRoomLook(R);snapCamera();audio.sfx('portal',{vol:.7});
}
function leaveRoom(){
  if(!currentRoom)return;
  currentRoom=null;
  Object.assign(walkBounds,FIELD_BOUNDS);
  player.position.copy(roomBack||new THREE.Vector3(0,0,0));
  applyRoomLook(null);snapCamera();audio.sfx('portal',{vol:.7});toast('필드로 돌아왔습니다.');
}
const nearRoomExit=()=>currentRoom&&ROOMS[currentRoom].exit.distanceTo(player.position)<3.6;

const roomPrevOpenPanel=openPanel;
openPanel=function(name){if(state.started&&ROOMS[name])enterRoom(name);if(name==='forge')startForgeVisit();roomPrevOpenPanel(name);addRoomLeaveButton();};
function addRoomLeaveButton(){
  if(!currentRoom||$('room-leave')||$('panel-content').querySelector('#room-leave'))return;
  const b=document.createElement('button');b.id='room-leave';b.textContent='필드로 돌아가기';b.style.marginTop='14px';
  b.onclick=()=>{$('panel-backdrop').classList.add('hidden');leaveRoom();};
  $('panel-content').appendChild(b);
}
// the panels re-render themselves after each action, so keep the leave button on every re-render
const roomPrevWeaponPanel=weaponPanel;weaponPanel=function(...a){const r=roomPrevWeaponPanel.apply(this,a);addRoomLeaveButton();return r;};
const roomPrevArmorPanel=armorPanel;armorPanel=function(...a){const r=roomPrevArmorPanel.apply(this,a);addRoomLeaveButton();return r;};
const roomPrevOpenForge=openForge;openForge=function(...a){const r=roomPrevOpenForge.apply(this,a);addRoomLeaveButton();return r;};

const roomPrevNearTarget=nearTarget;
nearTarget=function(){if(currentRoom)return nearRoomExit()?{type:'roomExit'}:null;return roomPrevNearTarget();};
const roomPrevInteract=interact;
interact=function(){
  if(isPaused())return;
  if(currentRoom){if(nearRoomExit())leaveRoom();else toast('빛나는 문 가까이 가서 F(상호작용)를 누르면 필드로 돌아갑니다.');return;}
  roomPrevInteract();
};
const roomPrevUpdateInteract=updateInteract;
updateInteract=function(){
  if(currentRoom){const h=$('interact-hint'),near=nearRoomExit();h.classList.toggle('hidden',!near);if(near)h.textContent='F · 필드로 돌아가기';return;}
  roomPrevUpdateInteract();
};
const roomPrevTick=tickExpandedWorld;
tickExpandedWorld=function(dt){
  roomPrevTick(dt);
  if(currentRoom){const t=performance.now()/1000;for(const s of roomSpin){if(s.ring)s.mesh.rotation.y=t*.8;else{s.mesh.rotation.y=t*s.speed;s.mesh.position.y=s.baseY+Math.sin(t*s.speed*1.5)*.12;}}}
};

// 3) Enhance-streak ticket challenge:
//    - every time the forge window is opened (button), the streak starts at 0
//    - 10 consecutive successes inside that one visit pay out exactly ONE 하락 방지권
//    - after a payout there is a 10-minute wait (real time, saved); only a visit that STARTS after
//      the wait is over can earn the next ticket
const STREAK_NEED=10,STREAK_COOLDOWN_MS=10*60*1000;
let forgeStreak=0,forgeEligible=true,forgeRewarded=false;
function streakCooldownLeft(){return Math.max(0,(state.streakRewardAt||0)+STREAK_COOLDOWN_MS-Date.now());}
function startForgeVisit(){forgeStreak=0;forgeRewarded=false;forgeEligible=streakCooldownLeft()<=0;}
const fmtMmSs=ms=>{const t=Math.ceil(ms/1000);return `${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;};
const streakPrevEnhance=enhance;
enhance=function(){
  const gold=state.gold,lv=state.weaponLevel;
  streakPrevEnhance();
  if(state.gold===gold)return;                                 // no attempt was made (missing materials / max level)
  if(state.weaponLevel>lv){
    if(forgeEligible&&!forgeRewarded){
      forgeStreak++;
      if(forgeStreak>=STREAK_NEED){
        forgeRewarded=true;state.streakRewardAt=Date.now();
        addItem('하락 방지권',1);
        toast(`${STREAK_NEED}연속 강화 성공! 하락 방지권 +1 획득 (다음 도전은 10분 후)`);
        audio.sfx('protect',{delay:.5});
      }
    }
  }else forgeStreak=0;
  save();openForge();                                            // re-render so the ticket count / streak are current
};
const streakPrevOpenForge=openForge;
openForge=function(){
  streakPrevOpenForge();
  const grid=$('panel-content').querySelector('.panel-grid');if(!grid)return;
  const left=streakCooldownLeft();let body;
  if(forgeRewarded)body=`<b>이번 도전 보상을 받았습니다!</b><br>다음 도전까지 <b id="streak-cd">${fmtMmSs(left)}</b> · 대기 후 강화 창에 다시 들어와 ${STREAK_NEED}연속 성공하세요.`;
  else if(!forgeEligible)body=`보상 대기 중 · <b id="streak-cd">${fmtMmSs(left)}</b> 후에 강화 창에 <b>다시 들어오면</b> 도전할 수 있습니다.`;
  else body=`이번 방문 연속 성공 <b>${forgeStreak}/${STREAK_NEED}</b> · ${STREAK_NEED}연속 성공하면 하락 방지권 1개 (창을 닫거나 실패하면 초기화)`;
  grid.insertAdjacentHTML('beforeend',`<div class="item-card"><h3>연속 강화 도전</h3><p>${body}</p></div>`);
};
setInterval(()=>{const el=document.getElementById('streak-cd');if(el)el.textContent=fmtMmSs(streakCooldownLeft());},1000);


// =====================================================================================
// v1.0 — WORLD: 300x300 map, five zones + town, landmarks, atmosphere
// =====================================================================================
state.level??=1;state.xp??=0;state.zonesVisited??=['town'];state.zoneKills??={};state.monsterKills??={};
state.enhanceWins??=0;state.streakTickets??=0;state.goldEarned??=0;

const WORLD_HALF=148,TOWN_R=16;
const FIELD_BOUNDS={x0:-WORLD_HALF,x1:WORLD_HALF,z0:-WORLD_HALF,z1:WORLD_HALF};
const ZONES={
  town:   {key:'town',   name:'새벽 마을',      lv:1,  tier:0, bg:0xa9c7cc, ground:0x6f9a63, amb:{color:0xfff2b0,vy:-.35,sway:1.0,size:.16}, track:'town',    safe:true},
  forest: {key:'forest', name:'속삭이는 숲',    lv:1,  tier:1, bg:0x91aeb8, ground:0x496b4e, amb:{color:0xd6ff9a,vy:.05,sway:1.4,size:.2},   track:'field'},
  crystal:{key:'crystal',name:'수정 동굴 지대', lv:6,  tier:2, bg:0x59639a, ground:0x3b4472, amb:{color:0x9df3ff,vy:.35,sway:.6,size:.2},    track:'crystal', center:[0,-105],  accent:0x7fe8ff},
  ruins:  {key:'ruins',  name:'잊힌 폐허',      lv:12, tier:3, bg:0x77717f, ground:0x5b5862, amb:{color:0xd8d0e0,vy:.08,sway:.8,size:.16},   track:'ruins',   center:[-105,0],  accent:0xc9b6ff},
  snow:   {key:'snow',   name:'서리 설원',      lv:18, tier:4, bg:0xcfe3ee, ground:0xdbe8f0, amb:{color:0xffffff,vy:-1.1,sway:1.2,size:.2},  track:'snow',    center:[0,105],   accent:0xbfefff},
  volcano:{key:'volcano',name:'불의 화산',      lv:25, tier:5, bg:0x6b3a30, ground:0x372320, amb:{color:0xff9a3c,vy:1.4,sway:.8,size:.17},   track:'volcano', center:[105,0],   accent:0xff7a2a}
};
function zoneAt(x,z){
  if(Math.hypot(x,z)<TOWN_R)return ZONES.town;
  if(Math.abs(x)>60)return x<0?ZONES.ruins:ZONES.volcano;
  if(Math.abs(z)>60)return z<0?ZONES.crystal:ZONES.snow;
  return ZONES.forest;
}
const inTown=(x,z)=>Math.hypot(x,z)<TOWN_R+1.5;

// seeded random so the world looks the same on every launch
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const wrand=mulberry32(20261202);
const wr=(a,b)=>a+(b-a)*wrand();

// ground: bigger plane + one tinted slab per outer zone
ground.scale.set(2.15,2.15,1);grid.scale.set(2.15,1,2.15);grid.position.y=.04;
function zoneSlab(cx,cz,w,d,color){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({color,roughness:1}));m.rotation.x=-Math.PI/2;m.position.set(cx,.02,cz);m.receiveShadow=true;scene.add(m);return m;}
zoneSlab(-105,0,90,300,ZONES.ruins.ground);zoneSlab(105,0,90,300,ZONES.volcano.ground);
zoneSlab(0,-105,120,90,ZONES.crystal.ground);zoneSlab(0,105,120,90,ZONES.snow.ground);
// the town plaza
{const plaza=new THREE.Mesh(new THREE.CircleGeometry(TOWN_R-.4,48),new THREE.MeshStandardMaterial({color:0x8d9080,roughness:.95}));plaza.rotation.x=-Math.PI/2;plaza.position.y=.03;scene.add(plaza);
 const ring=new THREE.Mesh(new THREE.RingGeometry(TOWN_R-.9,TOWN_R-.4,64),new THREE.MeshStandardMaterial({color:0xe8bd68,emissive:0xe8bd68,emissiveIntensity:.5}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;scene.add(ring);}

// clear the legacy trees that were scattered inside the town area
for(const o of [...scene.children]){if(o!==merchant&&o!==player&&o!==dungeonPortal&&o.children&&o.children.length===2&&o.children[0].geometry instanceof THREE.CylinderGeometry&&o.children[1].geometry instanceof THREE.ConeGeometry&&Math.hypot(o.position.x,o.position.z)<TOWN_R+2)scene.remove(o);}

// ---- shared geometry / materials for decor (cheap: no per-prop allocation)
const G={
  cone:new THREE.ConeGeometry(.9,2.4,7),trunk:new THREE.CylinderGeometry(.13,.22,1.5,7),oct:new THREE.OctahedronGeometry(.6),
  rock:new THREE.DodecahedronGeometry(.8,0),pillar:new THREE.CylinderGeometry(.45,.55,3.2,8),box:new THREE.BoxGeometry(1,1,1),
  disc:new THREE.CircleGeometry(1,16),sphere:new THREE.SphereGeometry(.2,8,6),icosa:new THREE.IcosahedronGeometry(.7,0)
};
const M=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85});
const E=(c,i=1.2)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.3});
function prop(geo,mat,x,y,z,sx=1,sy=1,sz=1,ry=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=ry;scene.add(m);return m;}
function inRect(x0,x1,z0,z1,margin=0){return [wr(x0+margin,x1-margin),wr(z0+margin,z1-margin)];}

// forest fill-in (the original scatter only reached +/-45)
{const leaf=[M(0x244c38),M(0x315d40),M(0x3d6747)],bark=M(0x59422e);
 for(let i=0;i<70;i++){const [x,z]=inRect(-58,58,-58,58);if(Math.hypot(x,z)<TOWN_R+3||(Math.abs(x)<45&&Math.abs(z)<45))continue;const s=.7+wrand()*.8;
   prop(G.trunk,bark,x,.75*s,z,s,s,s);prop(G.cone,leaf[i%3],x,2.1*s,z,s,s,s);}}
// crystal fields (north)
{const c=[E(0x7fe8ff,1.1),E(0xb68cff,1.1),E(0x6fb6ff,1.0)],stone=M(0x2d3358);
 for(let i=0;i<46;i++){const [x,z]=inRect(-58,58,-148,-62);const s=.7+wrand()*1.6;prop(G.oct,c[i%3],x,.6*s*2,z,s*.7,s*2.4,s*.7,wrand()*6);}
 for(let i=0;i<22;i++){const [x,z]=inRect(-58,58,-148,-62);const s=.8+wrand()*1.2;prop(G.rock,stone,x,.5*s,z,s,s*.8,s,wrand()*6);}}
// ruins (west): broken pillars, arches, mossy blocks
{const stone=M(0x7b7884),moss=M(0x4f6b52);
 for(let i=0;i<30;i++){const [x,z]=inRect(-148,-62,-148,148);const h=.4+wrand()*.9;const p=prop(G.pillar,stone,x,1.6*h,z,1,h,1);if(wrand()<.35)p.rotation.z=.25+wrand()*.5;}
 for(let i=0;i<9;i++){const [x,z]=inRect(-140,-70,-140,140);const r=wrand()*6;prop(G.pillar,stone,x-2,1.6,z,1,1,1);prop(G.pillar,stone,x+2,1.6,z,1,1,1);prop(G.box,stone,x,3.35,z,5.6,.7,1.2,r*0);}
 for(let i=0;i<28;i++){const [x,z]=inRect(-148,-62,-148,148);const s=.7+wrand()*1.1;prop(G.box,i%3?stone:moss,x,.35*s,z,s*1.4,s*.7,s*1.1,wrand()*3);}}
// snowfield (south): snowy pines, ice spikes, mounds
{const snow=M(0xf2f8fb),bark=M(0x5c4a3b),ice=new THREE.MeshStandardMaterial({color:0xaee8ff,emissive:0x5fb9e8,emissiveIntensity:.35,transparent:true,opacity:.82,roughness:.15});
 for(let i=0;i<54;i++){const [x,z]=inRect(-58,58,62,148);const s=.8+wrand()*.9;prop(G.trunk,bark,x,.75*s,z,s,s,s);prop(G.cone,snow,x,2.2*s,z,s*1.05,s*1.1,s*1.05);}
 for(let i=0;i<26;i++){const [x,z]=inRect(-58,58,62,148);const s=.6+wrand()*1.4;prop(G.cone,ice,x,s*1.1,z,s*.6,s*1.8,s*.6);}
 for(let i=0;i<22;i++){const [x,z]=inRect(-58,58,62,148);const s=1+wrand()*2;prop(G.rock,snow,x,.2*s,z,s,s*.45,s);}}
// volcano (east): black rocks, lava pools, glowing vents
{const basalt=M(0x2b2523),lava=E(0xff6a1f,1.5),glow=E(0xffa33c,1.8);
 for(let i=0;i<46;i++){const [x,z]=inRect(62,148,-148,148);const s=.8+wrand()*2;prop(G.rock,basalt,x,.5*s,z,s,s*(.7+wrand()*.9),s,wrand()*6);}
 for(let i=0;i<14;i++){const [x,z]=inRect(66,144,-144,144);const s=2+wrand()*4;const d=prop(G.disc,lava,x,.045,z,s,s,s);d.rotation.x=-Math.PI/2;}
 for(let i=0;i<16;i++){const [x,z]=inRect(66,144,-144,144);prop(G.cone,basalt,x,1.2,z,.8,1,.8);prop(G.sphere,glow,x,2.5,z,1.2,1.2,1.2);}}
// town: houses, fountain, lanterns
{const walls=[0xd9c7a0,0xc7b08c,0xe2d3b4,0xb9a07c],roofs=[0x9b4b3a,0x3f6c8c,0x6a8a4a,0x8a5a8c];
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2+.3,x=Math.cos(a)*12.5,z=Math.sin(a)*12.5;
   if(Math.hypot(x-5,z+5)<5||Math.hypot(x+6,z+7)<5)continue;
   prop(G.box,M(walls[i%4]),x,1.2,z,3.2,2.4,3.2,-a);prop(G.cone,M(roofs[i%4]),x,3.1,z,2.6,1.2,2.6,-a+Math.PI/4);
   prop(G.box,E(0xffe39a,.9),x-Math.cos(a)*1.62,1.4,z-Math.sin(a)*1.62,.5,.8,.5,-a);}
 prop(G.pillar,M(0x9aa0a8),-1,.4,8,1.6,.25,1.6);prop(G.oct,E(0x7fd8ff,1.0),-1,1.6,8,.6,1.1,.6);
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2,x=Math.cos(a)*14.4,z=Math.sin(a)*14.4;prop(G.trunk,M(0x3b2f26),x,.8,z,.5,1.1,.5);prop(G.sphere,E(0xffd27a,1.6),x,1.75,z,1.1,1.1,1.1);}}
// zone gates (glowing arches at the borders) — landmarks you can see from afar
function zoneGate(x,z,alongX,color){const st=M(0x4a4f59);
  const dx=alongX?5:0,dz=alongX?0:5;
  prop(G.pillar,st,x-dx,1.6,z-dz,1.2,1.15,1.2);prop(G.pillar,st,x+dx,1.6,z+dz,1.2,1.15,1.2);
  prop(G.box,st,x,3.6,z,alongX?11.5:1.4,.8,alongX?1.4:11.5);prop(G.oct,E(color,1.6),x,4.6,z,.9,1.4,.9);}
zoneGate(0,-60,true,ZONES.crystal.accent);zoneGate(0,60,true,ZONES.snow.accent);zoneGate(-60,0,false,ZONES.ruins.accent);zoneGate(60,0,false,ZONES.volcano.accent);

// resources + chests for the new zones
for(const [zk,types,n] of [['crystal',['수정','심층 수정맥','은 광맥','수정'],12],['ruins',['고목','은 광맥','나무','약초'],12],['snow',['서리 광맥','은 광맥','약초','심층 수정맥'],12],['volcano',['화산 광맥','구리 광맥','화산 광맥','광석'],14]]){
  for(let i=0;i<n;i++){const z=ZONES[zk];let x,y;
    if(zk==='crystal'||zk==='snow'){[x,y]=inRect(-56,56,zk==='crystal'?-146:64,zk==='crystal'?-64:146);}
    else{[x,y]=inRect(zk==='ruins'?-146:64,zk==='ruins'?-64:146,-146,146);}
    addNode(x,y,types[i%types.length]);}
}
for(const [x,z,rare] of [[-20,-95,false],[25,-125,true],[-30,-135,false],[-95,-40,false],[-125,45,true],[-90,100,false],[-30,90,false],[35,125,true],[20,110,false],[95,-60,false],[130,30,true],[100,100,true],[85,-110,false]])makeChest(x,z,rare);

// ---- atmosphere: zone tint, slow day/night, ambient particles that follow the player
const AMB_N=150,ambPos=new Float32Array(AMB_N*3),ambPhase=new Float32Array(AMB_N);
for(let i=0;i<AMB_N;i++){ambPos[i*3]=(wrand()-.5)*50;ambPos[i*3+1]=wrand()*9;ambPos[i*3+2]=(wrand()-.5)*50;ambPhase[i]=wrand()*6.28;}
const ambGeo=new THREE.BufferGeometry();ambGeo.setAttribute('position',new THREE.BufferAttribute(ambPos,3));
const ambMat=new THREE.PointsMaterial({color:0xd6ff9a,size:.2,transparent:true,opacity:.85,depthWrite:false});
const ambient=new THREE.Points(ambGeo,ambMat);ambient.frustumCulled=false;scene.add(ambient);
const mixHex=(a,b,t)=>{const ar=a>>16&255,ag=a>>8&255,ab=a&255,br=b>>16&255,bg=b>>8&255,bb=b&255;return(Math.round(ar+(br-ar)*t)<<16)|(Math.round(ag+(bg-ag)*t)<<8)|Math.round(ab+(bb-ab)*t);};
let currentZone=ZONES.town,skyHex=ZONES.town.bg,ambHex=0xfff2b0,dayClock=60,ambVy=-.35,ambSway=1,ambSize=.16;
const NIGHT_HEX=0x0c1424;
function onZoneEnter(z){
  currentZone=z;
  if(!state.zonesVisited.includes(z.key)){state.zonesVisited.push(z.key);}
  const b=$('zone-banner');
  if(b){const warn=!z.safe&&state.level<z.lv-3;b.innerHTML=`<b>${z.name}</b><small>${z.safe?'안전 지대':`권장 Lv.${z.lv}`}${warn?' · <i>위험!</i>':''}</small>`;b.classList.remove('show');void b.offsetWidth;b.classList.add('show');b.classList.toggle('danger',warn);}
  audio.sfx('zone',{vol:.7});
}
function tickWorld(dt){
  if(currentRoom)return;
  const z=zoneAt(player.position.x,player.position.z);
  if(z!==currentZone)onZoneEnter(z);
  // sky/fog follow the zone, dimmed by a slow day/night cycle (10 min loop, never too dark to play)
  dayClock+=dt;const day=.5+.5*Math.cos(dayClock/600*Math.PI*2);const night=(1-day)*.5;
  skyHex=mixHex(skyHex,mixHex(z.bg,NIGHT_HEX,night),Math.min(1,dt*1.6));
  scene.background.setHex(skyHex);if(scene.fog?.color?.setHex)scene.fog.color.setHex(skyHex);
  sun.intensity=2.2*(1-night*.8);
  // ambient particles
  ambHex=mixHex(ambHex,z.amb.color,Math.min(1,dt*2));ambMat.color.setHex(ambHex);ambVy+= (z.amb.vy-ambVy)*Math.min(1,dt*2);ambSway=z.amb.sway;ambMat.size=z.amb.size;
  const px=player.position.x,pz=player.position.z,t=dayClock;
  for(let i=0;i<AMB_N;i++){const k=i*3;
    ambPos[k+1]+=ambVy*dt;ambPos[k]+=Math.sin(t*.7+ambPhase[i])*ambSway*dt*.6;ambPos[k+2]+=Math.cos(t*.6+ambPhase[i])*ambSway*dt*.6;
    if(ambPos[k+1]>10)ambPos[k+1]=0;else if(ambPos[k+1]<0)ambPos[k+1]=10;
    if(ambPos[k]-px>26)ambPos[k]-=52;else if(ambPos[k]-px<-26)ambPos[k]+=52;
    if(ambPos[k+2]-pz>26)ambPos[k+2]-=52;else if(ambPos[k+2]-pz<-26)ambPos[k+2]+=52;}
  ambGeo.attributes.position.needsUpdate=true;
}
const worldPrevTick=tickExpandedWorld;
tickExpandedWorld=function(dt){worldPrevTick(dt);tickWorld(dt);};


// =====================================================================================
// v1.0 — MONSTERS (15 types, 5 zones), combat feel, level / XP
// =====================================================================================
const MONSTER_DEFS=[
  // forest
  {id:'slime',name:'숲 슬라임',zone:'forest',shape:'blob',color:0x63a65a,size:1,hp:45,dmg:5,spd:2.0,aggro:15,rng:1.5,cd:1.5,xp:12,gold:[0,4],w:5},
  {id:'thornwolf',name:'가시 늑대',zone:'forest',shape:'beast',color:0x8a6a48,size:1,hp:60,dmg:7,spd:3.5,aggro:15,rng:1.6,cd:1.3,xp:16,gold:[2,8],w:3},
  {id:'mossgolem',name:'이끼 골렘',zone:'forest',shape:'golem',color:0x6f8f5f,size:1.05,hp:150,dmg:11,spd:1.3,aggro:11,rng:2.1,cd:2.2,xp:30,gold:[8,18],w:2},
  // crystal cave
  {id:'crystalbat',name:'수정 박쥐',zone:'crystal',shape:'bat',color:0x7fa8ff,size:1,hp:100,dmg:12,spd:3.9,aggro:16,rng:1.6,cd:1.2,xp:55,gold:[25,45],w:4},
  {id:'crystalgolem',name:'결정 골렘',zone:'crystal',shape:'golem',color:0x5ad0e0,size:1.25,hp:320,dmg:19,spd:1.2,aggro:11,rng:2.3,cd:2.3,xp:95,gold:[50,90],w:2},
  {id:'manaspirit',name:'마력 정령',zone:'crystal',shape:'wisp',color:0xb68cff,size:1,hp:120,dmg:15,spd:1.9,aggro:15,rng:9,cd:2.0,xp:75,gold:[35,65],ranged:true,w:3},
  // ruins
  {id:'skeleton',name:'폐허 해골병',zone:'ruins',shape:'humanoid',color:0xe6e0cf,size:1.05,hp:280,dmg:23,spd:2.5,aggro:15,rng:1.7,cd:1.5,xp:130,gold:[70,120],w:4},
  {id:'wraith',name:'떠도는 망령',zone:'ruins',shape:'wisp',color:0x8ff0d0,size:1.15,hp:240,dmg:27,spd:2.0,aggro:16,rng:10,cd:2.1,xp:165,gold:[90,150],ranged:true,w:3},
  {id:'statue',name:'수호 석상',zone:'ruins',shape:'golem',color:0x8d8a96,size:1.4,hp:700,dmg:36,spd:1.1,aggro:11,rng:2.5,cd:2.4,xp:270,gold:[160,260],w:2},
  // snowfield
  {id:'snowwolf',name:'설원 늑대',zone:'snow',shape:'beast',color:0xe3eef5,size:1.15,hp:500,dmg:36,spd:3.9,aggro:16,rng:1.8,cd:1.2,xp:300,gold:[160,240],w:4},
  {id:'icegolem',name:'얼음 골렘',zone:'snow',shape:'golem',color:0x9fd8f0,size:1.5,hp:1100,dmg:50,spd:1.2,aggro:11,rng:2.7,cd:2.4,xp:520,gold:[280,420],w:2},
  {id:'frostwitch',name:'서리 마녀',zone:'snow',shape:'humanoid',color:0x9ab8ff,size:1.1,hp:460,dmg:44,spd:2.0,aggro:16,rng:10,cd:2.0,xp:430,gold:[220,340],ranged:true,w:3},
  // volcano
  {id:'lavaslime',name:'용암 슬라임',zone:'volcano',shape:'blob',color:0xff6a2a,size:1.35,hp:950,dmg:58,spd:2.3,aggro:15,rng:1.9,cd:1.5,xp:650,gold:[380,560],w:4},
  {id:'firelizard',name:'화염 도마뱀',zone:'volcano',shape:'beast',color:0xd8441e,size:1.3,hp:860,dmg:66,spd:3.8,aggro:16,rng:2.0,cd:1.3,xp:780,gold:[460,680],w:3},
  {id:'flamemage',name:'화염 술사',zone:'volcano',shape:'humanoid',color:0xff9a3c,size:1.15,hp:800,dmg:72,spd:2.1,aggro:17,rng:11,cd:2.0,xp:900,gold:[520,780],ranged:true,w:3}
];
const DEF_BY_ID=Object.fromEntries(MONSTER_DEFS.map(d=>[d.id,d]));
const DEFS_BY_ZONE={};for(const d of MONSTER_DEFS)(DEFS_BY_ZONE[d.zone]??=[]).push(d);
const MONSTER_CAP=34;

// ---- monster models (shared geometry, per-monster material so hit flashes don't leak)
const MG={
  sphere:new THREE.SphereGeometry(.55,14,12),sph:new THREE.SphereGeometry(.12,8,8),box:new THREE.BoxGeometry(1,1,1),
  cone:new THREE.ConeGeometry(.16,.4,5),caps:new THREE.CapsuleGeometry(.3,.6,4,8),oct:new THREE.OctahedronGeometry(.5),
  torus:new THREE.TorusGeometry(.62,.05,6,20),cyl:new THREE.CylinderGeometry(.06,.06,1.6,6)
};
const eyeRed=new THREE.MeshBasicMaterial({color:0xff5d52}),eyeCyan=new THREE.MeshBasicMaterial({color:0x9ff4ff}),eyeGold=new THREE.MeshBasicMaterial({color:0xffdf83});
function mb(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
function buildMonster(def){
  const g=new THREE.Group(),sz=def.size||1;
  const body=new THREE.MeshPhysicalMaterial({color:def.color,roughness:.56,metalness:.08,clearcoat:.28,clearcoatRoughness:.42,flatShading:true});
  const dark=new THREE.MeshStandardMaterial({color:mixHex(def.color,0x101418,.55),roughness:.82,flatShading:true});
  const glow=new THREE.MeshStandardMaterial({color:def.color,emissive:def.color,emissiveIntensity:1.35,roughness:.28,metalness:.12});
  let main,anim=null;
  switch(def.shape){
    case 'blob':{main=mb(g,MG.sphere,body,0,.55,0,1.15,.85,1.15);mb(g,MG.sph,eyeRed,-.2,.7,.5);mb(g,MG.sph,eyeRed,.2,.7,.5);mb(g,MG.sph,glow,0,.2,0,2.4,.5,2.4);break;}
    case 'beast':{main=mb(g,MG.caps,body,0,.62,0,1,1,1);main.rotation.x=Math.PI/2;mb(g,MG.sphere,body,0,.78,.78,.62,.58,.62);
      mb(g,MG.cone,dark,-.15,1.15,.72);mb(g,MG.cone,dark,.15,1.15,.72);const tail=mb(g,MG.cone,dark,0,.8,-.82,1.2,2,1.2);tail.rotation.x=-1.2;
      mb(g,MG.sph,eyeRed,-.14,.86,1.1,.8,.8,.8);mb(g,MG.sph,eyeRed,.14,.86,1.1,.8,.8,.8);
      for(const [lx,lz] of [[-.2,.4],[.2,.4],[-.2,-.4],[.2,-.4]])mb(g,MG.box,dark,lx,.18,lz,.14,.36,.14);break;}
    case 'golem':{main=mb(g,MG.box,body,0,1.0,0,1.15,1.25,.85);mb(g,MG.box,dark,0,1.85,.05,.58,.5,.58);mb(g,MG.sph,glow,0,1.0,.46,1.6,1.6,.6);
      mb(g,MG.box,dark,-.78,1.0,0,.38,1.15,.38);mb(g,MG.box,dark,.78,1.0,0,.38,1.15,.38);mb(g,MG.box,dark,-.3,.25,0,.4,.5,.4);mb(g,MG.box,dark,.3,.25,0,.4,.5,.4);
      mb(g,MG.sph,eyeGold,-.14,1.9,.34,.9,.9,.9);mb(g,MG.sph,eyeGold,.14,1.9,.34,.9,.9,.9);break;}
    case 'bat':{main=mb(g,MG.sphere,body,0,1.5,0,.6,.55,.6);const wl=mb(g,MG.box,dark,-.55,1.55,0,1,.05,.5),wr_=mb(g,MG.box,dark,.55,1.55,0,1,.05,.5);
      mb(g,MG.sph,eyeRed,-.1,1.55,.3,.8,.8,.8);mb(g,MG.sph,eyeRed,.1,1.55,.3,.8,.8,.8);mb(g,MG.cone,dark,-.12,1.88,.05,.7,.8,.7);mb(g,MG.cone,dark,.12,1.88,.05,.7,.8,.7);anim={wl,wr:wr_,base:1.5};break;}
    case 'wisp':{main=mb(g,MG.oct,glow,0,1.35,0,.9,1.25,.9);const ring=mb(g,MG.torus,glow,0,1.35,0,1,1,1);ring.rotation.x=1.2;
      mb(g,MG.sph,eyeCyan,-.14,1.4,.32,.9,.9,.9);mb(g,MG.sph,eyeCyan,.14,1.4,.32,.9,.9,.9);anim={ring,base:1.35};break;}
    default:{ // humanoid
      main=mb(g,MG.caps,body,0,.95,0,1.05,1.05,.9);mb(g,MG.sphere,def.ranged?dark:body,0,1.78,0,.52,.52,.52);
      mb(g,MG.box,dark,-.42,1.0,0,.18,.75,.18);mb(g,MG.box,dark,.42,1.0,0,.18,.75,.18);
      mb(g,MG.sph,def.ranged?eyeCyan:eyeRed,-.1,1.82,.26,.8,.8,.8);mb(g,MG.sph,def.ranged?eyeCyan:eyeRed,.1,1.82,.26,.8,.8,.8);
      if(def.ranged){mb(g,MG.cyl,dark,.62,1.0,.1);mb(g,MG.sph,glow,.62,1.85,.1,1.6,1.6,1.6);mb(g,MG.cone,dark,0,2.25,0,1.6,1.3,1.6);}
      else{mb(g,MG.box,dark,.62,1.0,.25,.1,.1,.9);}}
  }
  // Extra silhouette language: layered crest plates, cheek guards and colored core.
  if(def.shape!=='blob'&&def.shape!=='wisp'){
    const accent=new THREE.MeshStandardMaterial({color:mixHex(def.color,0xffffff,.32),emissive:def.color,emissiveIntensity:.28,roughness:.38,metalness:.22});
    for(let i=0;i<3;i++){const plate=mb(g,MG.cone,accent,0,1.18+i*.22,-.34-i*.12,1.15,1.2,1.15);plate.rotation.x=-Math.PI/2.7;}
    for(const side of [-1,1]){const horn=mb(g,MG.cone,dark,side*.28,1.92,.02,.9,1.55,.9);horn.rotation.z=side*.42;}
    const core=mb(g,MG.oct,glow,0,1.18,.46,.32,.42,.25);core.rotation.z=Math.PI/4;
  }
  g.scale.setScalar(sz);
  return {g,main,anim,mat:body};
}
function monsterStats(def){
  const t=state.dungeonActive?DUNGEON_TIERS[state.dungeonTier||0]:null;
  const hm=t?t.hp:1,dm=t?t.dmg:1;
  return {hp:Math.round(def.hp*hm),dmg:def.dmg*dm};
}
let dummyId=0;
function spawnMonsterAt(x,z,forcedId=null){
  const dungeon=!!state.dungeonActive;
  if(!dungeon&&enemies.reduce((n,e)=>n+(!e.dead&&!e.boss?1:0),0)>=MONSTER_CAP)return {dead:true,group:new THREE.Group(),mesh:{material:{color:{setHex(){}}}},dummy:true,attack:0};
  [x,z]=clampWorldXZ(x,z,0);
  if(!dungeon&&inTown(x,z)){const a=Math.atan2(z,x)||wrand()*6.28;x=Math.cos(a)*(TOWN_R+5);z=Math.sin(a)*(TOWN_R+5);}
  let zoneKey=dungeon?(DUNGEON_THEMES[state.dungeonTheme||0].zone):zoneAt(x,z).key;if(zoneKey==='town')zoneKey='forest';
  const list=DEFS_BY_ZONE[zoneKey]||DEFS_BY_ZONE.forest;let def=forcedId?DEF_BY_ID[forcedId]:null;
  if(!def){let tot=list.reduce((a,d)=>a+d.w,0),r=Math.random()*tot;def=list[0];for(const d of list){r-=d.w;if(r<=0){def=d;break;}}}
  const m=buildMonster(def),st=monsterStats(def);
  m.g.position.set(x,0,z);m.g.rotation.y=Math.random()*6.28;scene.add(m.g);
  const e={group:m.g,mesh:m.main,hp:st.hp,maxHp:st.hp,boss:false,attack:Math.random()*def.cd*.6,dead:false,
    id:def.id,name:def.name,zone:def.zone,dmg:st.dmg,spd:def.spd,aggro:def.aggro,rng:def.rng,cd:def.cd,ranged:!!def.ranged,xp:def.xp,goldR:def.gold,
    anim:m.anim,baseMat:m.mat,home:[x,z],wt:Math.random()*2,wdx:0,wdz:0,kx:0,kz:0,flash:0,bob:Math.random()*6};
  enemies.push(e);return e;
}
// the old spawner API now makes zone monsters; bosses still go through the roster builder
const v1BossBuilder=addEnemy;
addEnemy=function(x,z,bossFlag=false){return bossFlag?v1BossBuilder(x,z,true):spawnMonsterAt(x,z);};
// replace the 12 plain blobs the original code scattered at start
for(const e of enemies){scene.remove(e.group);}enemies.length=0;

// ---- player damage / death
let invulnUntil=0;
function hurtPlayer(raw,fromLabel){
  if(performance.now()<invulnUntil||!state.started)return false;
  const dmg=Math.max(1,Math.round(raw/(1+armorBonuses().def*.12)));
  state.hp=Math.max(0,state.hp-dmg);
  popDamage(player.position,dmg,'hurt');shake(.12+Math.min(.25,dmg/state.maxHp),.18);
  const hf=$('hurt-flash');if(hf){hf.classList.remove('on');void hf.offsetWidth;hf.classList.add('on');}
  if(state.hp<=0)playerDied(fromLabel);
  return true;
}
function playerDied(label){
  state.hp=state.maxHp;
  const lost=Math.min(state.gold,Math.max(20,Math.min(500+state.level*100,Math.round(state.gold*.05))));state.gold-=lost;
  if(state.dungeonActive){state.dungeonActive=false;for(const e of enemies)if(e.isDungeon&&!e.dead){e.dead=true;scene.remove(e.group);}
    if(boss&&boss.isDungeon){boss=null;state.bossSpawned=false;$('boss-bar-wrap').classList.add('hidden');}}
  projectiles.splice(0).forEach(p=>scene.remove(p.mesh));telegraphs.splice(0).forEach(t=>scene.remove(t.mesh));
  player.position.set(0,0,4);snapCamera();recallT=0;
  toast(`${label?label+'에게 ':''}쓰러져 마을에서 부활했습니다. 골드 ${lost}G 손실`);audio.sfx('player_down');
}

// ---- projectiles + telegraphed ground attacks (used by ranged monsters and bosses)
const projectiles=[],telegraphs=[];
const projGeo=new THREE.SphereGeometry(.24,8,8);
function fireProjectile(from,dmg,color,speed=11,angOff=0){
  const ang=Math.atan2(player.position.z-from.z,player.position.x-from.x)+angOff,dx=Math.cos(ang),dz=Math.sin(ang),l=1;
  const mesh=new THREE.Mesh(projGeo,new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.6}));
  mesh.position.set(from.x,1.2,from.z);scene.add(mesh);
  projectiles.push({mesh,vx:dx/l*speed,vz:dz/l*speed,life:2.2,dmg});audio.sfx('shoot',{vary:.1,vol:.7});
}
function addTelegraph(x,z,r,fuse,dmg,color=0xff5a3c,label=''){
  const grp=new THREE.Group();grp.position.set(x,.07,z);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}));disc.rotation.x=-Math.PI/2;grp.add(disc);
  const rim=new THREE.Mesh(new THREE.RingGeometry(r-.18,r,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));rim.rotation.x=-Math.PI/2;grp.add(rim);
  const fill=new THREE.Mesh(new THREE.CircleGeometry(r,40),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}));fill.rotation.x=-Math.PI/2;fill.position.y=.01;fill.scale.setScalar(.02);grp.add(fill);
  scene.add(grp);telegraphs.push({mesh:grp,fill,t:0,fuse,x,z,r,dmg,color,label});audio.sfx('warn',{vol:.6});
}
function tickProjectiles(dt){
  for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i];p.life-=dt;p.mesh.position.x+=p.vx*dt;p.mesh.position.z+=p.vz*dt;
    const d=Math.hypot(p.mesh.position.x-player.position.x,p.mesh.position.z-player.position.z);
    if(d<.95){hurtPlayer(p.dmg);scene.remove(p.mesh);projectiles.splice(i,1);continue;}
    if(p.life<=0){scene.remove(p.mesh);projectiles.splice(i,1);}}
  for(let i=telegraphs.length-1;i>=0;i--){const t=telegraphs[i];t.t+=dt;const k=Math.min(1,t.t/t.fuse);t.fill.scale.setScalar(Math.max(.02,k));
    if(t.t>=t.fuse){
      if(Math.hypot(player.position.x-t.x,player.position.z-t.z)<t.r)hurtPlayer(t.dmg,t.label);
      effect(new THREE.Vector3(t.x,0,t.z),t.color,t.r);audio.sfx('boss_slam',{vol:.7});shake(.2,.2);
      scene.remove(t.mesh);telegraphs.splice(i,1);}}
}

// ---- monster AI (replaces the old inline loop in animate())
function pushOutOfTown(e){const x=e.group.position.x,z=e.group.position.z,d=Math.hypot(x,z);if(d<TOWN_R+1.5){const a=Math.atan2(z,x);e.group.position.x=Math.cos(a)*(TOWN_R+1.5);e.group.position.z=Math.sin(a)*(TOWN_R+1.5);}}
function tickMonster(e,dt,px,pz,safe){
  const gp=e.group.position,dx=px-gp.x,dz=pz-gp.z,d=Math.hypot(dx,dz);
  e.bob+=dt*(e.shapeBob||6);
  // knockback decays quickly
  if(e.kx||e.kz){gp.x+=e.kx*dt;gp.z+=e.kz*dt;const f=Math.exp(-dt*9);e.kx*=f;e.kz*=f;if(Math.abs(e.kx)+Math.abs(e.kz)<.05)e.kx=e.kz=0;}
  if(e.flash>0){e.flash-=dt;const em=e.baseMat.emissive;if(em&&em.setHex)em.setHex(e.flash>0?0xffffff:0x000000);}
  let moving=false;
  if(!safe&&d<e.aggro){
    const face=Math.atan2(dx,dz);e.group.rotation.y=face;
    if(e.ranged){
      if(d>e.rng*.85){gp.x+=dx/d*e.spd*dt;gp.z+=dz/d*e.spd*dt;moving=true;}
      else if(d<e.rng*.4){gp.x-=dx/d*e.spd*.8*dt;gp.z-=dz/d*e.spd*.8*dt;moving=true;}
      if(d<=e.rng+1){e.attack-=dt;if(e.attack<=0){fireProjectile(gp,e.dmg,e.anim?.ring?0xb68cff:DEF_BY_ID[e.id].color);e.attack=e.cd;}}
    }else{
      if(!(e.wind>0)&&d>e.rng*.8){gp.x+=dx/d*e.spd*dt;gp.z+=dz/d*e.spd*dt;moving=true;}
      // v2.7: shorter reach + a 0.42s wind-up (white flash). Step out of range before it lands and the swing whiffs.
      if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.wind=0;e.attack=e.cd;
        if(d<e.rng+.3){hurtPlayer(e.dmg,e.name);effect(player.position.clone(),0xd64b70,1.2);gp.x+=dx/Math.max(d,.5)*.35;gp.z+=dz/Math.max(d,.5)*.35;audio.sfx('player_hurt',{vol:.5});}}}
      else if(d<e.rng*.9+.1){e.attack-=dt;if(e.attack<=0){e.wind=.42;e.flash=.2;}}
    }
  }else{
    e.wt-=dt;if(e.wt<=0){e.wt=2+Math.random()*3;if(Math.random()<.55){const a=Math.random()*6.28;e.wdx=Math.cos(a);e.wdz=Math.sin(a);}else e.wdx=e.wdz=0;}
    const hx=e.home[0]-gp.x,hz=e.home[1]-gp.z;if(hx*hx+hz*hz>144){e.wdx=hx/Math.hypot(hx,hz);e.wdz=hz/Math.hypot(hx,hz);}
    if(e.wdx||e.wdz){gp.x+=e.wdx*e.spd*.4*dt;gp.z+=e.wdz*e.spd*.4*dt;e.group.rotation.y=Math.atan2(e.wdx,e.wdz);moving=true;}
  }
  if(!e.isDungeon)pushOutOfTown(e);
  {const c=clampWorldXZ(gp.x,gp.z,1);gp.x=c[0];gp.z=c[1];}
  // procedural animation
  const a=e.anim;
  if(a){if(a.wl){const f=Math.sin(e.bob*2.2)*.7;a.wl.rotation.z=f;a.wr.rotation.z=-f;e.mesh.position.y=a.base+Math.sin(e.bob)*.18;}
        if(a.ring){a.ring.rotation.z+=dt*2;e.mesh.position.y=a.base+Math.sin(e.bob*.7)*.15;a.ring.position.y=e.mesh.position.y;}}
  else if(moving){e.mesh.position.y+=(Math.abs(Math.sin(e.bob))*.08-(e.mesh.position.y-(e.baseY??(e.baseY=e.mesh.position.y))))*.5;}
}
function tickEnemiesV2(dt){
  const px=player.position.x,pz=player.position.z,safe=inTown(px,pz)||!!currentRoom;
  for(const e of enemies){
    if(e.dead)continue;
    if(e.boss)tickBossBody(e,dt,px,pz,safe);else tickMonster(e,dt,px,pz,safe);
  }
  tickProjectiles(dt);
}
// wild population: keep a fixed number of monsters around the player, drop the ones left far behind
let spawnClock=0,compactClock=0;
function tickSpawns(dt){
  if(state.dungeonActive||currentRoom)return;
  spawnClock-=dt;compactClock+=dt;
  const px=player.position.x,pz=player.position.z;
  if(compactClock>5){compactClock=0;for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];if(e.dead&&!e.isDungeon)enemies.splice(i,1);}}
  if(spawnClock>0)return;spawnClock=.7;
  let near=0;
  for(const e of enemies){if(e.dead||e.boss)continue;const d=Math.hypot(e.group.position.x-px,e.group.position.z-pz);
    if(d>95&&!e.isDungeon){e.dead=true;scene.remove(e.group);}else if(d<60)near++;}
  if(inTown(px,pz)&&Math.hypot(px,pz)<TOWN_R-3)return;
  const target=currentZone.key==='forest'?11:12;
  if(near<target){const a=Math.random()*6.28,r=24+Math.random()*18;spawnMonsterAt(px+Math.cos(a)*r,pz+Math.sin(a)*r);}
}

// ---- hit feel: floating numbers, crits, knockback, screen shake, auto-aim, hold-to-attack
let shakeT=0,shakeAmp=0;
function shake(amp=.1,t=.15){if(amp>=shakeAmp||shakeT<=0){shakeAmp=amp;shakeT=t;}}
{const rr=renderer.render.bind(renderer);
 let lastShakeFrame=performance.now();
 renderer.render=function(sc,cam){
   const now=performance.now(),shakeDt=Math.min(.05,Math.max(0,(now-lastShakeFrame)/1000));
   lastShakeFrame=now;
   if(shakeT>0){const k=shakeAmp*Math.min(1,shakeT/.1),ox=(Math.random()-.5)*2*k,oy=(Math.random()-.5)*2*k;cam.position.x+=ox;cam.position.y+=oy;rr(sc,cam);cam.position.x-=ox;cam.position.y-=oy;shakeT=Math.max(0,shakeT-shakeDt);if(shakeT===0)shakeAmp=0;}
   else rr(sc,cam);};}
const _v=new THREE.Vector3();
function popDamage(pos,val,kind='normal'){
  const layer=$('fx-layer');if(!layer||state.started===false)return;
  if(layer.childElementCount>26)layer.firstChild.remove();
  _v.set(pos.x,(pos.y||0)+1.9,pos.z).project(camera);if(_v.z>1)return;
  const sp=document.createElement('span');sp.className='dmg '+kind;sp.textContent=kind==='hurt'?`-${val}`:kind==='text'?val:String(val);
  sp.style.left=((_v.x*.5+.5)*innerWidth+(Math.random()-.5)*26)+'px';sp.style.top=((-_v.y*.5+.5)*innerHeight)+'px';
  layer.appendChild(sp);setTimeout(()=>sp.remove(),900);
}
const critChance=()=>Math.min(.5,.1+state.level*.002+(state.enchant==='치명'?.1:0));
const v1PrevDamage=damageEnemy;
damageEnemy=function(e,amount){
  if(e.dead)return;
  let crit=false;if(Math.random()<critChance()){amount=Math.round(amount*1.8);crit=true;}
  const before=e.hp;
  v1PrevDamage(e,amount);
  popDamage(e.group.position,Math.round(Math.min(amount,before)),crit?'crit':'normal');
  if(crit)audio.sfx('crit',{vol:.6});
  if(!e.dead){
    e.flash=.1;const dx=e.group.position.x-player.position.x,dz=e.group.position.z-player.position.z,l=Math.hypot(dx,dz)||1,k=e.boss?0:(e.id==='mossgolem'||e.id==='crystalgolem'||e.id==='statue'||e.id==='icegolem')?3:7;
    e.kx+=dx/l*k;e.kz+=dz/l*k;shake(e.boss?.1:.06,.1);
  }else{shake(e.boss?.35:.12,e.boss?.4:.15);onEnemyKilled(e);}
};
// facing: swing toward the nearest monster so it always looks like the hit connects
function nearestEnemy(maxD){let best=null,bd=maxD;for(const e of enemies){if(e.dead)continue;const d=e.group.position.distanceTo(player.position);if(d<bd){bd=d;best=e;}}return best;}
const v1PrevAttack=attack;
attack=function(){const t=nearestEnemy(8);if(t)player.rotation.y=Math.atan2(t.group.position.x-player.position.x,t.group.position.z-player.position.z);v1PrevAttack();};
// dodge: short invulnerability, and roll in the direction you are moving (backwards if standing still)
const v1PrevDodge=dodge;
dodge=function(){
  const rv=camRelative((keys.KeyD?1:0)-(keys.KeyA?1:0)+touchMove.x,(keys.KeyS?1:0)-(keys.KeyW?1:0)+touchMove.z),mx=rv.x,mz=rv.z,moving=Math.hypot(mx,mz)>.2;
  const t=dodgeReadyAt;
  if(moving)player.rotation.y=Math.atan2(-mx,-mz);
  v1PrevDodge();
  if(moving)player.rotation.y=Math.atan2(mx,mz);
  if(dodgeReadyAt!==t)invulnUntil=performance.now()+420;
};
// hold the attack button / mouse to keep attacking
let attackHeld=false;
{const down=()=>{attackHeld=true;},up=()=>{attackHeld=false;};
 const tb=$('touch-attack');if(tb){tb.addEventListener('pointerdown',down,true);}
 renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0)attackHeld=true;}); // 터치: 화면 탭은 공격하지 않음 (공격 버튼 / 스와이프=카메라)
 window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);window.addEventListener('blur',up);}
function tickInput(dt){if(attackHeld&&!currentRoom)attack();}

// ---- level / XP
const MAX_LEVEL=50;
const xpNeed=l=>Math.round(40+l*l*9+l*20);
function recalcMaxHp(){state.maxHp=100+10*(state.level-1);}
recalcMaxHp();state.hp=Math.min(state.hp,state.maxHp);
const v1PrevArmor=armorBonuses;
armorBonuses=function(){const b=v1PrevArmor(),L=state.level-1;b.atk*=1+.025*L;b.def+=L*.5;return b;};
function addXp(n){
  if(state.level>=MAX_LEVEL||n<=0)return;
  state.xp+=n;let ups=0;
  while(state.level<MAX_LEVEL&&state.xp>=xpNeed(state.level)){state.xp-=xpNeed(state.level);state.level++;ups++;}
  if(state.level>=MAX_LEVEL)state.xp=0;
  if(ups){recalcMaxHp();state.hp=state.maxHp;effect(player.position.clone(),0xffe39a,6);audio.sfx('levelup');
    toast(`레벨 업! Lv.${state.level} · 최대 체력 ${state.maxHp} · 공격력 +${(2.5*(state.level-1)).toFixed(1)}%`);
    const b=$('zone-banner');if(b){b.innerHTML=`<b>LEVEL UP!</b><small>Lv.${state.level}</small>`;b.classList.remove('show','danger');void b.offsetWidth;b.classList.add('show');}}
}
const v1PrevHud=updateHud;
updateHud=function(){
  v1PrevHud();
  const lv=$('lv-text'),xb=$('xp-bar');
  if(lv)lv.textContent=state.level>=MAX_LEVEL?`Lv.${MAX_LEVEL} MAX`:`Lv.${state.level}`;
  if(xb)xb.style.width=(state.level>=MAX_LEVEL?100:state.xp/xpNeed(state.level)*100)+'%';
};

// ---- kill rewards (zone gold/xp/drops) — boss kills are handled in the boss section
function onEnemyKilled(e){
  if(e.boss){onBossKilled(e);return;}
  const tier=ZONES[e.zone]?.tier||1,g=Math.round(e.goldR[0]+Math.random()*(e.goldR[1]-e.goldR[0]));
  let xp=e.xp;const bonus=dailyTargetId===e.id?2:1;xp*=bonus;
  state.gold+=g*bonus;state.goldEarned+=g*bonus;
  state.zoneKills[e.zone]=(state.zoneKills[e.zone]||0)+1;state.monsterKills[e.id]=(state.monsterKills[e.id]||0)+1;
  if(tier>=2){if(Math.random()<.16*tier)addItem('마력 결정',1);if(Math.random()<.2*tier)addItem('철광석',1+tier);if(Math.random()<.2)addItem('몬스터의 정수',tier-1);}
  if(tier>=3&&Math.random()<.18)addItem('마법 가루',tier-1);
  if(Math.random()<.004*tier)unlockRandomSword();
  addXp(xp);
  popDamage(e.group.position,`+${xp} XP`,'text');
  toast(`${e.name} 처치 · +${xp} XP · +${g*bonus}G${bonus>1?' (오늘의 사냥감 ×2)':''}`);
  updateHud();
}


// =====================================================================================
// v1.0 — BOSSES (phases, telegraphed attacks, adds, zone bosses) + DUNGEON themes/tiers
// =====================================================================================
state.zoneBossAt??={};state.zoneBossKills??={};state.dungeonTheme??=0;state.dungeonTier??=0;state.dungeonDailyKey??='';
const ZONE_BOSSES={
  crystal:{id:'zb_crystal',name:'결정 군주 크리스탈리스',zone:'crystal',shape:'golem',  color:0x58d8ff,size:2.3,hp:2600, melee:26,xp:1400, gold:[900,1400],arena:[0,-105],spd:1.5},
  ruins:  {id:'zb_ruins',  name:'폐허의 기사왕 말라크',  zone:'ruins',  shape:'humanoid',color:0xb69cff,size:2.5,hp:6200, melee:42,xp:3800, gold:[2200,3200],arena:[-105,0],spd:1.9},
  snow:   {id:'zb_snow',   name:'서리 여왕 이슬린',      zone:'snow',   shape:'wisp',   color:0x9ad8ff,size:2.7,hp:13000,melee:62,xp:8800, gold:[4500,6500],arena:[0,105],spd:1.7},
  volcano:{id:'zb_volcano',name:'화염 군주 이그니스',    zone:'volcano',shape:'beast',  color:0xff5a1f,size:2.9,hp:26000,melee:88,xp:18000,gold:[9000,13000],arena:[105,0],spd:2.1}
};
const BOSS_COOLDOWN_MS=10*60*1000;
function setBossBar(name,ratio=1){const t=document.querySelector('.boss-title');if(t)t.textContent=name;$('boss-bar').style.width=(ratio*100)+'%';$('boss-bar-wrap').classList.remove('hidden');}
function spawnZoneBoss(zk){
  if(boss||state.dungeonActive)return;
  const def=ZONE_BOSSES[zk],m=buildMonster({...def,ranged:false});
  const glow=new THREE.MeshStandardMaterial({color:def.color,emissive:def.color,emissiveIntensity:1.6,roughness:.3});
  const halo=mb(m.g,MG.torus,glow,0,3.0,0,1.4,1.4,1.4);halo.rotation.x=Math.PI/2.4;
  const orbs=[];for(let i=0;i<4;i++)orbs.push(mb(m.g,MG.oct,glow,0,1.6,0,.5,.5,.5));
  m.g.position.set(def.arena[0],0,def.arena[1]);scene.add(m.g);
  const e={group:m.g,mesh:m.main,hp:def.hp,maxHp:def.hp,boss:true,bossType:def.name,zoneBoss:true,zone:def.zone,id:def.id,name:def.name,
    attack:2,dead:false,special:4,phase:1,melee:def.melee,spd:def.spd,aggro:34,xp:def.xp,goldR:def.gold,baseMat:m.mat,halo,orbs,orbT:0,kx:0,kz:0,flash:0,bob:0,minions:[]};
  enemies.push(e);boss=e;state.bossMaxHp=def.hp;state.bossHp=def.hp;setBossBar(`${def.name} · 지역 보스`);
  toast(`${def.name}이(가) 나타났습니다!`);
}
function despawnBoss(e){e.dead=true;scene.remove(e.group);for(const m of e.minions||[]){m.dead=true;scene.remove(m.group);}
  if(boss===e){boss=null;state.bossSpawned=false;$('boss-bar-wrap').classList.add('hidden');}}
function summonAdds(e,n){
  const zk=e.zone&&DEFS_BY_ZONE[e.zone]?e.zone:'forest',list=DEFS_BY_ZONE[zk];
  for(let i=0;i<n;i++){const a=Math.random()*6.28,def=list[Math.floor(Math.random()*list.length)];
    const m=spawnMonsterAt(e.group.position.x+Math.cos(a)*5,e.group.position.z+Math.sin(a)*5,def.id);
    if(m.dummy)continue;m.minion=true;m.isDungeon=e.isDungeon||undefined;if(e.isDungeon)m.isDungeon=false;m.aggro=40;m.xp=Math.round(m.xp*.3);m.goldR=[0,0];(e.minions??=[]).push(m);}
  audio.sfx('summon');effect(e.group.position.clone(),0xb18cff,5);
}
function onBossPhase(e){
  if(e.phase<=1)return;
  toast(`${e.bossType}이(가) 분노했습니다! (${e.phase}/3 페이즈)`);audio.sfx('phase');shake(.3,.35);effect(e.group.position.clone(),0xff5a3c,7);
  if(e.halo)e.halo.scale.setScalar(1.4+.25*e.phase);
  summonAdds(e,e.phase===2?3:2);
  const t=document.querySelector('.boss-title');if(t&&!t.textContent.includes('분노'))t.textContent=t.textContent.replace(/ · 분노.*/,'')+` · 분노 ${e.phase-1}단계`;
}
function bossPattern(e,ph,d){
  const px=player.position.x,pz=player.position.z,m=e.melee||16,gx=e.group.position.x,gz=e.group.position.z;
  const pool=ph===1?['slam','nova']:ph===2?['slam','nova','barrage']:['slam','nova','barrage','volley','barrage'];
  const kind=pool[Math.floor(Math.random()*pool.length)];
  if(kind==='slam')addTelegraph(px,pz,4.2,1.3,m*1.4,0xff5a3c,e.bossType);
  else if(kind==='nova')addTelegraph(gx,gz,8.5,1.6,m*1.2,0xffa03c,e.bossType);
  else if(kind==='barrage'){for(let i=0;i<3+(ph>2?2:0);i++){const a=Math.random()*6.28,r=Math.random()*5;addTelegraph(px+Math.cos(a)*r,pz+Math.sin(a)*r,3,.9+i*.35,m,0xff4a6a,e.bossType);}}
  else{for(const off of [-.5,-.25,0,.25,.5])fireProjectile(e.group.position,m*.8,e.zone&&ZONES[e.zone]?.accent||0xff5a3c,13,off);}
}
function tickBossBody(e,dt,px,pz,safe){
  const gp=e.group.position,dx=px-gp.x,dz=pz-gp.z,d=Math.hypot(dx,dz);
  const ratio=e.hp/e.maxHp,ph=ratio>.66?1:ratio>.33?2:3;
  if(ph!==e.phase){e.phase=ph;onBossPhase(e);}
  e.melee??=Math.round(16*(1+.5*(state.bossCycle||0)));
  e.bob=(e.bob||0)+dt;e.kx=e.ky=0;if(e.orbs){e.orbT+=dt*(1+ph*.5);e.orbs.forEach((o,i)=>{const a=e.orbT+i*Math.PI/2;o.position.set(Math.cos(a)*1.9,1.8+Math.sin(a*1.3)*.4,Math.sin(a)*1.9);o.rotation.y=a;});if(e.halo)e.halo.rotation.z+=dt;}
  if(e.flash>0){e.flash-=dt;const em=e.baseMat?.emissive;if(em&&em.setHex)em.setHex(e.flash>0?0xffffff:0x000000);}
  if(!safe&&d<(e.aggro||26)){
    e.group.rotation.y=Math.atan2(dx,dz);
    const spd=(e.spd||1.7)*(ph===3?1.35:1);
    if(d>3.4&&!(e.wind>0)){gp.x+=dx/d*spd*dt;gp.z+=dz/d*spd*dt;}
    if(e.wind>0){e.wind-=dt;if(e.wind<=0){e.wind=0;e.attack=ph===3?1.5:2.2;if(d<4.3){hurtPlayer(e.melee,e.bossType);effect(player.position.clone(),0xd64b70,3.4);audio.sfx('boss_slam',{vol:.8});}}}
    else if(d<3.8){e.attack-=dt;if(e.attack<=0){e.wind=.5;e.flash=.25;}}
    e.special-=dt;if(e.special<=0){bossPattern(e,ph,d);e.special=(ph===1?5.5:ph===2?4.4:3.4)+Math.random()*1.2;}
  }
  {const c=clampWorldXZ(gp.x,gp.z,1);gp.x=c[0];gp.z=c[1];}
  if(!e.isDungeon&&d>100){e.far=(e.far||0)+dt;if(e.far>8)despawnBoss(e);}else e.far=0;
}
// the old instant-damage boss specials are replaced by the telegraphed patterns above
tickBossAbilities=function(){};
function onBossKilled(e){
  for(const m of e.minions||[]){if(!m.dead){m.dead=true;scene.remove(m.group);}}
  telegraphs.splice(0).forEach(t=>scene.remove(t.mesh));projectiles.splice(0).forEach(p=>scene.remove(p.mesh));
  let xp,gold;
  if(e.zoneBoss){
    xp=e.xp;gold=Math.round(e.goldR[0]+Math.random()*(e.goldR[1]-e.goldR[0]));
    state.zoneBossAt[e.zone]=Date.now()+BOSS_COOLDOWN_MS;state.zoneBossKills[e.zone]=(state.zoneBossKills[e.zone]||0)+1;
    addItem('빛나는 파편',3+ZONES[e.zone].tier);addItem('마력 결정',4+ZONES[e.zone].tier*2);addItem('몬스터의 정수',4+ZONES[e.zone].tier);
    // 지역 보스 전용 희귀 재료: 일반 몬스터/채집에서는 획득할 수 없음.
    const bossMaterial={
      forest:['고대 수액',.22], crystal:['심연 수정핵',.08],
      ruins:['고대 수호핵',.07], snow:['빙결 핵',.09], volcano:['화염 핵',.09]
    }[e.zone];
    if(bossMaterial&&Math.random()<bossMaterial[1]){addItem(bossMaterial[0],1);toast(`지역 보스 희귀 전리품 획득: ${bossMaterial[0]} ×1`);}
    if(Math.random()<.6)unlockRandomSword();
  }else if(e.isDungeon){xp=0;gold=0;}                     // finishDungeon pays the dungeon rewards
  else{const c=state.bossCycle||0;xp=300+c*180;gold=0;}
  state.gold+=gold;state.goldEarned+=gold;
  if(xp)addXp(xp);
  if(gold||xp)toast(`${e.bossType} 처치! +${xp} XP${gold?` · +${gold}G`:''}`);
  updateHud();
}

// ---- zone bosses appear when you walk up to their arena (10 min cooldown after a kill, saved)
let bossCheckClock=0;
function tickZoneBosses(dt){
  bossCheckClock-=dt;if(bossCheckClock>0)return;bossCheckClock=1;
  if(boss&&!boss.zoneBoss&&!boss.isDungeon&&!state.dungeonActive&&boss.group.position.distanceTo(player.position)>55)despawnBoss(boss);
  if(boss||state.dungeonActive||currentRoom)return;
  for(const [zk,def] of Object.entries(ZONE_BOSSES)){
    if(Date.now()<(state.zoneBossAt[zk]||0))continue;
    if(Math.hypot(player.position.x-def.arena[0],player.position.z-def.arena[1])<42){spawnZoneBoss(zk);return;}
  }
}

// ---- dungeons: 5 themes x 3 difficulty tiers, daily first-clear bonus, give-up button
const DUNGEON_THEMES=[
  {name:'이끼 낀 지하묘지',zone:'forest', lv:1, desc:'숲 몬스터가 사는 입문용 던전'},
  {name:'수정 광산',      zone:'crystal',lv:6, desc:'수정 박쥐와 결정 골렘이 지키는 광산'},
  {name:'망각의 신전',    zone:'ruins',  lv:12,desc:'해골병, 망령, 수호 석상의 신전'},
  {name:'얼음 궁전',      zone:'snow',   lv:18,desc:'설원 늑대와 서리 마녀의 궁전'},
  {name:'용암 심연',      zone:'volcano',lv:25,desc:'화염의 몬스터가 들끓는 최심부'}
];
const DUNGEON_TIERS=[
  {name:'보통',  hp:1,  dmg:1,  reward:1},
  {name:'어려움',hp:1.8,dmg:1.4,reward:1.8},
  {name:'악몽',  hp:3,  dmg:2,  reward:3}
];
const dungeonCost=(th,ti)=>50*(th+1)*(ti+1);
const todayKey=()=>{const d=new Date();return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;};
const v1PrevSpawnWave=spawnDungeonWave;
spawnDungeonWave=function(wave){
  const before=new Set(enemies);
  v1PrevSpawnWave(wave);
  const th=DUNGEON_THEMES[state.dungeonTheme||0],ti=DUNGEON_TIERS[state.dungeonTier||0];
  for(const e of enemies){
    if(before.has(e)||e.dead)continue;
    if(e.boss){const hp=Math.round((e.maxHp||650)*(1+(state.dungeonTheme||0)*.9)*ti.hp);e.hp=e.maxHp=hp;e.melee=Math.round((16+(state.dungeonTheme||0)*12)*ti.dmg);state.bossMaxHp=hp;state.bossHp=hp;e.zone=th.zone;setBossBar(`던전 수문장 · ${th.name}`);}
    else{const def=DEF_BY_ID[e.id];if(!def)continue;const w=.85+.15*wave;e.hp=e.maxHp=Math.round(def.hp*ti.hp*w);e.dmg=def.dmg*ti.dmg;e.aggro=34;e.baseMat.color.setHex(def.color);}
  }
};
const v1PrevEnterDungeon=enterDungeon;
enterDungeon=function(){
  if(state.dungeonActive){toast('이미 던전에 입장해 있습니다.');return;}
  const cost=dungeonCost(state.dungeonTheme||0,state.dungeonTier||0);
  if(state.gold<cost){toast(`던전 입장에는 ${cost}G가 필요합니다.`);return;}
  state.gold-=cost-50;                                    // the original function charges the base 50G itself
  v1PrevEnterDungeon();
  if(state.dungeonActive){for(const e of enemies){if(!e.dead&&!e.boss&&!e.isDungeon&&Math.hypot(e.group.position.x-35,e.group.position.z-35)<48){e.dead=true;scene.remove(e.group);}}
    const th=DUNGEON_THEMES[state.dungeonTheme||0];toast(`${th.name} · ${DUNGEON_TIERS[state.dungeonTier||0].name} 입장! 3개 구역과 수문장을 돌파하세요.`);}
  else state.gold+=cost-50;
};
const v1PrevFinishDungeon=finishDungeon;
finishDungeon=function(){
  const th=state.dungeonTheme||0,ti=state.dungeonTier||0,T=DUNGEON_TIERS[ti],Z=ZONES[DUNGEON_THEMES[th].zone];
  v1PrevFinishDungeon();
  const first=state.dungeonDailyKey!==todayKey(),mult=(first?2:1)*T.reward;
  const gold=Math.round(250*Z.tier*mult),xp=Math.round(350*Z.tier*Z.tier*mult*.6);
  state.gold+=gold;state.goldEarned+=gold;addItem('마력 결정',Math.round(2*mult));addItem('철광석',Math.round(4*mult));if(ti>=1)addItem('빛나는 파편',ti*2);
  if(Math.random()<.15*(ti+1))unlockRandomSword();
  addXp(xp);if(first)state.dungeonDailyKey=todayKey();
  state.dungeonBest=Math.max(state.dungeonBest||0,th*10+ti);
  toast(`던전 클리어! +${gold}G · +${xp} XP${first?' (오늘의 첫 클리어 ×2)':''}`);audio.sfx('dungeon_clear');updateHud();save();
};
function abortDungeon(){
  if(!state.dungeonActive)return;
  state.dungeonActive=false;for(const e of enemies)if(e.isDungeon&&!e.dead){e.dead=true;scene.remove(e.group);}
  for(const e of enemies)if(e.minion&&!e.dead){e.dead=true;scene.remove(e.group);}
  if(boss&&boss.isDungeon){boss=null;state.bossSpawned=false;$('boss-bar-wrap').classList.add('hidden');}
  player.position.set(0,0,4);snapCamera();toast('던전을 포기하고 마을로 돌아왔습니다.');save();
}
dungeonPanel=function(){
  $('panel-backdrop').classList.remove('hidden');
  const act=!!state.dungeonActive,th=state.dungeonTheme||0,ti=state.dungeonTier||0,first=state.dungeonDailyKey!==todayKey();
  const themes=DUNGEON_THEMES.map((t,i)=>`<button data-dgtheme="${i}" class="${i===th?'primary':''}" ${act?'disabled':''}>${t.name}<br><small>권장 Lv.${t.lv}</small></button>`).join('');
  const tiers=DUNGEON_TIERS.map((t,i)=>`<button data-dgtier="${i}" class="${i===ti?'primary':''}" ${act?'disabled':''}>${t.name}<br><small>보상 ×${t.reward}</small></button>`).join('');
  $('panel-content').innerHTML=`<h2>던전</h2><p class="sub">구역 3개 + 수문장. 테마마다 나오는 몬스터와 보상이 다릅니다. 오늘의 첫 클리어는 보상 2배!</p>
   <div class="item-card"><h3>${DUNGEON_THEMES[th].name}</h3><p>${DUNGEON_THEMES[th].desc}</p>
   <p><b>테마</b></p><div class="btn-row">${themes}</div><p><b>난이도</b></p><div class="btn-row">${tiers}</div>
   <p>입장료 <b>${dungeonCost(th,ti)}G</b> · 오늘 첫 클리어 보너스: <b>${first?'가능':'사용함'}</b> · 던전에서 쓰러지면 던전이 종료됩니다.</p>
   ${act?`<p>진행 중: ${state.dungeonWave}/4 구역</p><button id="dg-abort">던전 포기하고 마을로</button>`:'<button id="dg-enter" class="primary">입장하기</button>'}</div>`;
  document.querySelectorAll('[data-dgtheme]').forEach(b=>b.onclick=()=>{state.dungeonTheme=+b.dataset.dgtheme;dungeonPanel();});
  document.querySelectorAll('[data-dgtier]').forEach(b=>b.onclick=()=>{state.dungeonTier=+b.dataset.dgtier;dungeonPanel();});
  const en=$('dg-enter');if(en)en.onclick=()=>{enterDungeon();if(state.dungeonActive)$('panel-backdrop').classList.add('hidden');};
  const ab=$('dg-abort');if(ab)ab.onclick=()=>{abortDungeon();$('panel-backdrop').classList.add('hidden');};
};

// ---- recall to town + per-frame wiring for everything in this section
let recallT=0,recallHp=0,recallPos=null;
function startRecall(){
  if(!state.started)return;if(state.dungeonActive){toast('던전 안에서는 귀환할 수 없습니다. 던전 창에서 포기하세요.');return;}
  if(currentRoom){leaveRoom();return;}if(inTown(player.position.x,player.position.z)){toast('이미 마을입니다.');return;}
  recallT=3;recallHp=state.hp;recallPos=player.position.clone();toast('귀환 중... 3초간 움직이거나 피격당하면 취소됩니다.');
}
function tickRecall(dt){
  if(recallT<=0)return;recallT-=dt;
  if(state.hp<recallHp-.01||player.position.distanceTo(recallPos)>.6){recallT=0;toast('귀환이 취소되었습니다.');return;}
  recallHp=state.hp;
  if(recallT<=0){player.position.set(0,0,4);snapCamera();audio.sfx('portal');toast('마을로 귀환했습니다.');}
}
const v1PrevTick=tickExpandedWorld;
tickExpandedWorld=function(dt){
  v1PrevTick(dt);
  tickInput(dt);tickSpawns(dt);tickZoneBosses(dt);tickRecall(dt);
};


// =====================================================================================
// v1.0 — QUESTS, ACHIEVEMENTS, DAILY TARGET, WORLD MAP, MINIMAP, HUD tracker
// =====================================================================================
state.qs??={boss:0,dungeon:0,wins:0};state.qClaimed??={};state.achDone??={};state.daily??={key:'',list:[]};
const hashStr=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const seeded=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};};
// "today's prey": a fixed monster per calendar day pays double gold and XP
let dailyTargetId=(()=>{const r=seeded(hashStr('prey'+todayKey()));const pool=MONSTER_DEFS.filter(d=>d.zone!=='forest'||d.id!=='slime');return pool[Math.floor(r()*pool.length)].id;})();
const dailyTargetDef=()=>DEF_BY_ID[dailyTargetId];

const STAT={
  kills:()=>state.kills||0, gathers:()=>state.gathers||0, level:()=>state.level, weapon:()=>state.weaponLevel,
  boss:()=>state.qs.boss, dungeon:()=>state.qs.dungeon, wins:()=>state.qs.wins, gold:()=>state.goldEarned||0,
  zones:()=>state.zonesVisited.length,
  zk:z=>()=>state.zoneKills[z]||0, zb:z=>()=>state.zoneBossKills[z]||0, visit:z=>()=>state.zonesVisited.includes(z)?1:0,
  swords:()=>(state.codex?.swords?.length)||(state.ownedSwords?.length)||0,
  endless:()=>state.endless?.best||0, acc:()=>(state.accessoryBag?.length)||0, codexMon:()=>Object.keys(state.monsterBook||{}).length
};
const R=(gold,xp,items)=>({gold,xp,items});
const STORY=[
  {id:'s1', name:'첫 사냥',        desc:'몬스터 10마리를 처치하세요.',       get:STAT.kills,goal:10, rw:R(80,40)},
  {id:'s2', name:'숲의 채집가',    desc:'재료를 5번 채집하세요.',             get:STAT.gathers,goal:5,rw:R(100,40,{'철광석':3})},
  {id:'s3', name:'대장간 첫걸음',  desc:'무기를 +5까지 강화하세요.',          get:STAT.weapon,goal:5,rw:R(150,60,{'하락 방지권':1})},
  {id:'s4', name:'성장',           desc:'레벨 5에 도달하세요.',              get:STAT.level,goal:5,rw:R(200,0,{'마력 결정':2})},
  {id:'s5', name:'수정 골짜기로',  desc:'북쪽 수정 골짜기에 도착하세요.',     get:STAT.visit('crystal'),goal:1,rw:R(250,120)},
  {id:'s6', name:'수정 사냥꾼',    desc:'수정 골짜기에서 몬스터 25마리 처치.', get:STAT.zk('crystal'),goal:25,rw:R(400,250,{'마력 결정':4})},
  {id:'s7', name:'결정 군주',      desc:'결정 군주 크리스탈리스를 쓰러뜨리세요.',get:STAT.zb('crystal'),goal:1,rw:R(800,500,{'빛나는 파편':3})},
  {id:'s8', name:'던전 도전',      desc:'던전을 1번 클리어하세요.',           get:STAT.dungeon,goal:1,rw:R(500,300,{'마력 결정':3})},
  {id:'s9', name:'무기 +20',       desc:'무기를 +20까지 강화하세요.',         get:STAT.weapon,goal:20,rw:R(900,400,{'하락 방지권':2})},
  {id:'s10',name:'폐허 탐사',      desc:'서쪽 폐허에서 몬스터 40마리 처치.',   get:STAT.zk('ruins'),goal:40,rw:R(1500,900,{'몬스터의 정수':4})},
  {id:'s11',name:'기사왕의 최후',  desc:'폐허의 기사왕 말라크를 쓰러뜨리세요.',get:STAT.zb('ruins'),goal:1,rw:R(3000,2000,{'빛나는 파편':5})},
  {id:'s12',name:'설원의 모험가',  desc:'설원에서 몬스터 50마리 처치.',       get:STAT.zk('snow'),goal:50,rw:R(4000,3000,{'마법 가루':4})},
  {id:'s13',name:'서리 여왕',      desc:'서리 여왕 이슬린을 쓰러뜨리세요.',   get:STAT.zb('snow'),goal:1,rw:R(7000,6000,{'빛나는 파편':6})},
  {id:'s14',name:'불의 심장부',    desc:'화염 군주 이그니스를 쓰러뜨리세요.', get:STAT.zb('volcano'),goal:1,rw:R(15000,15000,{'빛나는 파편':10})},
  {id:'s15',name:'전설의 시작',    desc:'무기를 +50까지 강화하세요.',         get:STAT.weapon,goal:50,rw:R(20000,12000,{'하락 방지권':5})}
];
const DAILY_POOL=[
  {id:'d_kill',  name:n=>`몬스터 ${n}마리 처치`,get:STAT.kills,  goals:[25,40,60],rw:g=>R(100*g,30*g)},
  {id:'d_gather',name:n=>`재료 ${n}번 채집`,   get:STAT.gathers,goals:[6,10,15],  rw:g=>R(60*g,15*g,{'철광석':g})},
  {id:'d_wins',  name:n=>`강화 ${n}회 성공`,   get:STAT.wins,   goals:[3,5,8],    rw:g=>R(80*g,20*g)},
  {id:'d_dg',    name:n=>`던전 ${n}회 클리어`, get:STAT.dungeon,goals:[1,1,2],    rw:g=>R(400*g,150*g,{'마력 결정':2})},
  {id:'d_gold',  name:n=>`골드 ${n}G 획득`,    get:STAT.gold,   goals:[500,1500,4000],rw:g=>R(0,100,{'마력 결정':1})},
  {id:'d_prey',  name:n=>`오늘의 사냥감 ${n}마리`,get:()=>state.qs.prey||0,goals:[5,8,12],rw:g=>R(150*g,80*g,{'몬스터의 정수':2})},
  {id:'d_boss',  name:n=>`보스 ${n}회 처치`,   get:STAT.boss,   goals:[1,1,2],    rw:g=>R(300*g,400*g)}
];
function ensureDaily(){
  const k=todayKey();if(state.daily.key===k&&state.daily.list.length)return;
  const r=seeded(hashStr('daily'+k)),pool=[...DAILY_POOL],list=[];
  for(let i=0;i<3;i++){const p=pool.splice(Math.floor(r()*pool.length),1)[0],gi=Math.floor(r()*3);list.push({id:p.id,gi,base:p.get(),claimed:false});}
  state.daily={key:k,list};save();
}
const dailyInfo=q=>{const p=DAILY_POOL.find(x=>x.id===q.id),g=p.goals[q.gi];return{name:p.name(g),goal:g,cur:Math.max(0,p.get()-q.base),rw:p.rw(q.gi+1)};};
function giveReward(rw){
  if(rw.gold){state.gold+=rw.gold;state.goldEarned+=rw.gold;}
  if(rw.xp)addXp(rw.xp);
  for(const [k,v] of Object.entries(rw.items||{}))addItem(k,v);
  updateHud();save();
}
const rwText=rw=>[rw.gold?`${rw.gold}G`:'',rw.xp?`${rw.xp}XP`:'',...Object.entries(rw.items||{}).map(([k,v])=>`${k} ×${v}`)].filter(Boolean).join(' · ');
const storyIndex=()=>STORY.findIndex(q=>!state.qClaimed[q.id]);

const ACH=[
  ['처치 100','몬스터 100마리 처치',STAT.kills,100,300],['처치 1000','몬스터 1000마리 처치',STAT.kills,1000,3000],['처치 5000','몬스터 5000마리 처치',STAT.kills,5000,15000],
  ['채집 50','재료 50번 채집',STAT.gathers,50,300],['채집 300','재료 300번 채집',STAT.gathers,300,2000],
  ['Lv.10','레벨 10 달성',STAT.level,10,500],['Lv.25','레벨 25 달성',STAT.level,25,3000],['Lv.50','최대 레벨 달성',STAT.level,50,20000],
  ['+10 무기','무기 +10 달성',STAT.weapon,10,500],['+30 무기','무기 +30 달성',STAT.weapon,30,2500],['+60 무기','무기 +60 달성',STAT.weapon,60,10000],['+100 무기','무기 +100 달성',STAT.weapon,100,50000],
  ['강화 50회','강화 50번 성공',STAT.wins,50,800],['강화 300회','강화 300번 성공',STAT.wins,300,6000],
  ['던전 5회','던전 5번 클리어',STAT.dungeon,5,1000],['던전 30회','던전 30번 클리어',STAT.dungeon,30,8000],
  ['보스 사냥꾼','보스 10회 처치',STAT.boss,10,3000],['보스 학살자','보스 50회 처치',STAT.boss,50,15000],
  ['탐험가','5개 지역 모두 방문',STAT.zones,6,2000],['수정의 정복자','결정 군주 처치',STAT.zb('crystal'),1,1000],['기사왕 사냥','말라크 처치',STAT.zb('ruins'),1,2500],
  ['서리를 녹이다','이슬린 처치',STAT.zb('snow'),1,6000],['용암의 지배자','이그니스 처치',STAT.zb('volcano'),1,15000],['부자','누적 골드 100,000G',STAT.gold,100000,5000],
  ['첫 사냥꾼','몬스터 1마리 처치',STAT.kills,1,100],['숙련된 사냥꾼','몬스터 50마리 처치',STAT.kills,50,500],
  ['채집가 입문','재료 30번 채집',STAT.gathers,30,350],['한계를 넘어','무기 +25 달성',STAT.weapon,25,500],
  ['심연 도전자','무한 던전 10층 도달',STAT.endless,10,1500],['심연의 지배자','무한 던전 25층 도달',STAT.endless,25,6000],['무한의 끝','무한 던전 50층 도달',STAT.endless,50,20000],
  ['장신구 수집가','장신구 5종 획득',STAT.acc,5,1500],['도감 탐험가','몬스터 15종 도감 등록',STAT.codexMon,15,2000]
].map((a,i)=>({id:'a'+i,name:a[0],desc:a[1],get:a[2],goal:a[3],gold:a[4]}));
// v1.9 의 예전 업적(ACHIEVEMENTS)은 이 목록으로 통합됨. 이미 보상 받은 항목은 중복 지급 없이 달성 처리.
const LEGACY_ACH={first_kill:'첫 사냥꾼',slayer_50:'숙련된 사냥꾼',boss_5:'보스 사냥꾼',gather_30:'채집가 입문',enhance_25:'한계를 넘어',enhance_100:'+100 무기',dungeon_5:'던전 5회',endless_10:'심연 도전자'};
function migrateLegacyAch(){const f=state.achievementFlags||{};for(const k in LEGACY_ACH){if(f[k]){const a=ACH.find(x=>x.name===LEGACY_ACH[k]);if(a)state.achDone[a.id]=true;}}}
let achClock=0;
function checkQuestAchievements(dt){
  achClock-=dt;if(achClock>0)return;achClock=1.2;ensureDaily();migrateLegacyAch();
  for(const a of ACH){if(state.achDone[a.id])continue;if(a.get()>=a.goal){state.achDone[a.id]=true;state.gold+=a.gold;state.goldEarned+=a.gold;
    toast(`🏆 업적 달성: ${a.name} (+${a.gold}G)`);audio.sfx('achieve');save();}}
  const si=storyIndex();if(si>=0&&!state._qToast&&STORY[si].get()>=STORY[si].goal){state._qToast=STORY[si].id;toast(`퀘스트 완료: ${STORY[si].name} — 퀘스트 창에서 보상을 받으세요.`);audio.sfx('quest');}
  if(si>=0&&state._qToast&&state._qToast!==STORY[si].id)state._qToast=null;
}
// counters fed by existing events
const v1PrevOnKilled=onEnemyKilled;
onEnemyKilled=function(e){v1PrevOnKilled(e);if(!e.boss&&e.id===dailyTargetId)state.qs.prey=(state.qs.prey||0)+1;};
const v1PrevBossKilled=onBossKilled;
onBossKilled=function(e){v1PrevBossKilled(e);state.qs.boss++;};
const v1PrevFinish2=finishDungeon;
finishDungeon=function(){v1PrevFinish2();state.qs.dungeon++;};
const v1PrevEnhance=enhance;
enhance=function(){const b=state.weaponLevel;v1PrevEnhance();if(state.weaponLevel>b)state.qs.wins++;};

// ---- panels
function bar(c,g){return `<div class="bar" style="width:100%;margin:6px 0"><i style="width:${Math.min(100,c/g*100)}%"></i></div>`;}
function questPanel(){
  ensureDaily();$('panel-backdrop').classList.remove('hidden');
  const si=storyIndex(),pd=dailyTargetDef();
  let h=`<h2>퀘스트 · 업적</h2><p class="sub">스토리 퀘스트는 순서대로 진행됩니다. 일일 퀘스트는 매일 새로 바뀝니다.</p>`;
  h+=`<div class="item-card"><h3>오늘의 사냥감</h3><p><b>${pd.name}</b> (${ZONES[pd.zone].name}) — 처치 시 골드·경험치 ×2 · 오늘 ${state.qs.prey||0}마리</p></div>`;
  if(si>=0){const q=STORY[si],c=Math.min(q.get(),q.goal),done=c>=q.goal;
    h+=`<div class="item-card"><h3>스토리 ${si+1}/${STORY.length} · ${q.name}</h3><p>${q.desc}</p>${bar(c,q.goal)}<p>${c} / ${q.goal} · 보상: ${rwText(q.rw)}</p><button id="q-claim-story" class="primary" ${done?'':'disabled'}>${done?'보상 받기':'진행 중'}</button></div>`;}
  else h+=`<div class="item-card"><h3>스토리 완료</h3><p>모든 스토리 퀘스트를 완료했습니다!</p></div>`;
  h+=`<h3>일일 퀘스트</h3>`;
  state.daily.list.forEach((q,i)=>{const d=dailyInfo(q),done=d.cur>=d.goal;
    h+=`<div class="item-card"><h3>${d.name}</h3>${bar(Math.min(d.cur,d.goal),d.goal)}<p>${Math.min(d.cur,d.goal)} / ${d.goal} · 보상: ${rwText(d.rw)}</p><button data-dclaim="${i}" ${done&&!q.claimed?'class="primary"':'disabled'}>${q.claimed?'수령 완료':done?'보상 받기':'진행 중'}</button></div>`;});
  const nd=ACH.filter(a=>state.achDone[a.id]).length;
  h+=`<h3>업적 ${nd}/${ACH.length}</h3><div class="panel-grid">`+ACH.map(a=>{const ok=state.achDone[a.id];return `<div class="item-card" style="opacity:${ok?1:.65}"><b>${ok?'🏆 ':''}${a.name}</b><p>${a.desc}</p><small>${ok?'달성':`${Math.min(a.get(),a.goal).toLocaleString()} / ${a.goal.toLocaleString()}`} · +${a.gold}G</small></div>`;}).join('')+`</div>`;
  $('panel-content').innerHTML=h;
  const cs=$('q-claim-story');if(cs)cs.onclick=()=>{const q=STORY[storyIndex()];if(!q||q.get()<q.goal)return;state.qClaimed[q.id]=true;giveReward(q.rw);audio.sfx('quest');toast(`퀘스트 보상: ${rwText(q.rw)}`);questPanel();};
  document.querySelectorAll('[data-dclaim]').forEach(b=>b.onclick=()=>{const q=state.daily.list[+b.dataset.dclaim],d=dailyInfo(q);if(q.claimed||d.cur<d.goal)return;q.claimed=true;giveReward(d.rw);audio.sfx('quest');toast(`일일 퀘스트 보상: ${rwText(d.rw)}`);questPanel();});
}
const TRAVEL={town:[0,4],forest:[0,-40],crystal:[0,-68],ruins:[-68,0],snow:[0,68],volcano:[68,0]};
function travelTo(zk){
  if(state.dungeonActive){toast('던전 안에서는 이동할 수 없습니다.');return;}
  if(currentRoom)leaveRoom();
  const [x,z]=TRAVEL[zk];player.position.set(x,0,z);snapCamera();audio.sfx('portal');effect(player.position.clone(),0x9ad8ff,5);
  $('panel-backdrop').classList.add('hidden');
}
function mapPanel(){
  $('panel-backdrop').classList.remove('hidden');
  const rows=Object.entries(ZONES).map(([k,z])=>{const seen=state.zonesVisited.includes(k),bk=ZONE_BOSSES[k],cd=bk?Math.max(0,Math.ceil(((state.zoneBossAt[k]||0)-Date.now())/60000)):0;
    return `<div class="item-card"><h3>${seen?z.name:'???'} ${z.safe?'':`<small>권장 Lv.${z.lv}</small>`}</h3>
     <p>${seen?(z.safe?'안전 지대: 상점·대장간·던전 포털이 있습니다.':(bk?`지역 보스: ${bk.name}${cd?` · 재출현까지 약 ${cd}분`:''}`:'초입 사냥터'))+` · 처치 ${state.zoneKills[k]||0}`:'아직 가보지 않은 곳입니다.'}</p>
     <button data-travel="${k}" ${seen?'':'disabled'}>${seen?'여기로 이동':'미방문'}</button></div>`;}).join('');
  $('panel-content').innerHTML=`<h2>세계 지도</h2><p class="sub">가본 지역으로 즉시 이동합니다. 필드에서는 <b>귀환</b> 버튼(또는 B키)으로 3초 후 마을로 돌아갑니다.</p><div class="panel-grid">${rows}</div><button id="map-recall" class="primary">마을 귀환 (3초)</button>`;
  document.querySelectorAll('[data-travel]').forEach(b=>b.onclick=()=>travelTo(b.dataset.travel));
  $('map-recall').onclick=()=>{$('panel-backdrop').classList.add('hidden');startRecall();};
}
const v1PrevOpenPanel=openPanel;
openPanel=function(name){if(name==='quests'){questPanel();return;}if(name==='map'){mapPanel();return;}v1PrevOpenPanel(name);};
addNavButton('퀘스트','quests');addNavButton('지도','map');
window.addEventListener('keydown',e=>{if(e.code==='KeyB'&&state.started&&!e.repeat&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''))startRecall();});

// ---- HUD: quest tracker + minimap
{const root=$('game-root');
 if(!$('quest-track')){const t=document.createElement('div');t.id='quest-track';t.className='glass';root.appendChild(t);}
 if(!$('minimap')){const m=document.createElement('div');m.id='minimap';m.innerHTML='<canvas id="mm-cv" width="132" height="132"></canvas><span id="mm-label"></span>';root.appendChild(m);}
 if(!$('recall-btn')){const b=document.createElement('button');b.id='recall-btn';b.textContent='귀환';b.onclick=()=>startRecall();root.appendChild(b);}}
const mmCv=$('mm-cv'),mmCtx=mmCv.getContext?.('2d');
let hudClock=0,mmClock=0;
const hex=n=>'#'+(n>>>0).toString(16).padStart(6,'0');
function drawMinimap(){
  if(!mmCtx)return;const S=132,R=58,sc=S/2/R,px=player.position.x,pz=player.position.z;
  if(currentRoom){mmCtx.fillStyle='#10161f';mmCtx.fillRect(0,0,S,S);$('mm-label').textContent='안전한 방';return;}
  for(let gx=0;gx<S;gx+=6)for(let gy=0;gy<S;gy+=6){const wx=px+(gx+3-S/2)/sc,wz=pz+(gy+3-S/2)/sc;
    const out=!inPlayableWorld(wx,wz);mmCtx.fillStyle=out?'#05080c':hex(mixHex(zoneAt(wx,wz).bg,0x000000,.35));mmCtx.fillRect(gx,gy,6,6);}
  const dot=(wx,wz,c,r)=>{const x=S/2+(wx-px)*sc,y=S/2+(wz-pz)*sc;if(x<2||y<2||x>S-2||y>S-2)return;mmCtx.fillStyle=c;mmCtx.beginPath();mmCtx.arc(x,y,r,0,6.283);mmCtx.fill();};
  dot(0,0,'#ffe39a',4);dot(5,-5,'#6ee7e0',3);dot(-6,-7,'#b68cff',3);
  for(const e of enemies){if(e.dead)continue;dot(e.group.position.x,e.group.position.z,e.boss?'#ffb02e':'#ff5a5a',e.boss?4:2);}
  mmCtx.strokeStyle='#fff';mmCtx.lineWidth=2;mmCtx.beginPath();mmCtx.arc(S/2,S/2,3.2,0,6.283);mmCtx.stroke();
  $('mm-label').textContent=currentZone.name;
}
function updateTracker(){
  const t=$('quest-track');if(!t)return;ensureDaily();const si=storyIndex(),pd=dailyTargetDef();let h='';
  if(si>=0){const q=STORY[si],c=Math.min(q.get(),q.goal);h+=`<b>${q.name}</b><span>${c>=q.goal?'✔ 완료 — 보상 받기':`${c}/${q.goal}`}</span>`;}
  h+=`<small>🎯 ${pd.name} ×2</small>`;t.innerHTML=h;
}
const v1PrevTick2=tickExpandedWorld;
tickExpandedWorld=function(dt){
  v1PrevTick2(dt);
  checkQuestAchievements(dt);
  hudClock-=dt;if(hudClock<=0){hudClock=.5;updateTracker();}
  mmClock-=dt;if(mmClock<=0){mmClock=.12;drawMinimap();}
};
ensureDaily();updateHud();

// ---- debug hook for testing (?debug)
if(/[?&]debug\b/.test(location.search))window.__dbg={state,player,enemies,get boss(){return boss;},addXp,spawnZoneBoss,spawnMonsterAt,summonAdds,ZONES,ZONE_BOSSES,STORY,ACH,DAILY_POOL,
  tp:(x,z)=>{player.position.set(x,0,z);},damageEnemy,hurtPlayer,startRecall,get dailyTargetId(){return dailyTargetId;},dungeonPanel,enterDungeon,abortDungeon,finishDungeon,onEnemyKilled,questPanel,mapPanel,telegraphs,projectiles,get currentZone(){return currentZone;},get recallT(){return recallT;}};


// =====================================================================================
// v1.1 — FORGE ROOM (anvil interaction), new enhance window, +150 max, 150 generated sword
//        images, five-outcome odds, relic / consumable merchant
// =====================================================================================
const MAX_ENH=150;
state.relics??=[];state.inventory['강화 부적']??=0;
const TIER_NAMES=['녹슨','무딘','강철','청동','은빛','푸른','비취','자수정','진홍','황금','백금','심연','폭풍','천상','신화','초월'];
const TIER_HUE=[28,24,212,28,200,216,152,272,350,45,188,256,192,52,322,0];
const TIER_SAT=[22,8,14,48,10,62,55,52,72,82,34,62,72,86,82,0];
const hsl=(h,s,l)=>`hsl(${Math.round(h)%360},${s}%,${l}%)`;
// One image per enhancement level (+0 … +150), built from code: tier = level/10 (palette, blade silhouette, size),
// step = level%10 (adds one new ornament each time), so no two levels look the same.
const _swordCache={};
function swordMarkup(L){
  if(_swordCache[L])return _swordCache[L];
  L=Math.max(0,Math.min(MAX_ENH,L|0));
  const t=Math.min(15,Math.floor(L/10)),s=L%10,rnd=seeded(L*7919+13),id='sw'+L,cx=100;
  const H=TIER_HUE[t],S=TIER_SAT[t],rainbow=t===15;
  const bl=hsl(H,S,80),bm=hsl(H,S,58),bd=hsl(H,S,30);
  const acH=t<2?30:(H+20)%360,ac=hsl(acH,95,62),gem=hsl((H+s*36+180)%360,90,60);
  const goldA=t%2?'#e9d9a0':'#f0c75e',goldB=t%2?'#8d8466':'#8b5a24';
  const style=t%5,w=11+t*.9,len=178+t*5,tipY=300-len;
  let blade;
  if(style===0)blade=`M${cx-w},300 L${cx-w},${tipY+34} L${cx},${tipY} L${cx+w},${tipY+34} L${cx+w},300Z`;
  else if(style===1)blade=`M${cx-w},300 C${cx-w*2.2},${300-len*.35} ${cx-w*1.3},${tipY+44} ${cx},${tipY} C${cx+w*1.3},${tipY+44} ${cx+w*2.2},${300-len*.35} ${cx+w},300Z`;
  else if(style===2){let L1='',R1='';const n=6;for(let i=1;i<=n;i++){const y=300-len*i/n,o=(i%2?1.55:.8)*w;L1+=` L${cx-o},${y}`;R1=` L${cx+o},${y}`+R1;}
    blade=`M${cx-w},300${L1} L${cx},${tipY}${R1} L${cx+w},300Z`;}
  else if(style===3){let L1='',R1='';const n=9;for(let i=1;i<n;i++){const y=300-(len-20)*i/n,o=w+(i%2?6:0);L1+=` L${cx-o},${y}`;R1=` L${cx+o},${y}`+R1;}
    blade=`M${cx-w},300${L1} L${cx},${tipY}${R1} L${cx+w},300Z`;}
  else blade=`M${cx-w},300 L${cx-w*1.5},${300-len*.5} L${cx-w*.55},${tipY+28} L${cx},${tipY} L${cx+w*.55},${tipY+28} L${cx+w*1.5},${300-len*.5} L${cx+w},300Z`;
  const stops=rainbow?`<stop offset="0" stop-color="#ff6a8a"/><stop offset=".25" stop-color="#ffd86a"/><stop offset=".5" stop-color="#7affc8"/><stop offset=".75" stop-color="#6aa8ff"/><stop offset="1" stop-color="#d87aff"/>`
    :`<stop offset="0" stop-color="${bd}"/><stop offset=".42" stop-color="${bm}"/><stop offset=".55" stop-color="${bl}"/><stop offset="1" stop-color="${bd}"/>`;
  let d=`<defs><linearGradient id="${id}b" x1="0" x2="1" y1="0" y2="${rainbow?1:0}">${stops}</linearGradient>
   <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${goldB}"/><stop offset=".5" stop-color="${goldA}"/><stop offset="1" stop-color="${goldB}"/></linearGradient>
   <radialGradient id="${id}a"><stop offset="0" stop-color="${ac}" stop-opacity=".55"/><stop offset="1" stop-color="${ac}" stop-opacity="0"/></radialGradient>
   <filter id="${id}f" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  if(s>=7||t>=6)d+=`<circle cx="${cx}" cy="215" r="${120+t*2}" fill="url(#${id}a)"/><circle cx="${cx}" cy="215" r="${96+t*2}" fill="none" stroke="${ac}" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="${4+t} ${6}"/>`;
  if(t>=12)d+=`<ellipse cx="${cx}" cy="${tipY-10}" rx="${30+t}" ry="9" fill="none" stroke="${ac}" stroke-width="2.4" filter="url(#${id}f)"/>`;
  if(s>=9)d+=`<path d="M${cx},${tipY} C${cx-14},${tipY-16} ${cx+9},${tipY-22} ${cx},${tipY-44} C${cx+16},${tipY-22} ${cx+14},${tipY-12} ${cx},${tipY}Z" fill="${ac}" opacity=".85" filter="url(#${id}f)"/>`;
  // handle + pommel
  d+=`<rect x="${cx-5.5}" y="304" width="11" height="78" rx="4" fill="#4a3022"/>`;
  for(let i=0;i<5;i++)d+=`<line x1="${cx-5.5}" x2="${cx+5.5}" y1="${312+i*14}" y2="${318+i*14}" stroke="${s>=6?goldA:'#6b4a34'}" stroke-width="2"/>`;
  d+=`<circle cx="${cx}" cy="393" r="${9+(t>>2)}" fill="url(#${id}g)" stroke="${goldB}" stroke-width="1.5"/>`;
  if(s>=6||t>=8)d+=`<circle cx="${cx}" cy="393" r="4" fill="${gem}" filter="url(#${id}f)"/>`;
  // wings (guard extensions)
  const gw=24+t*1.6;
  if(t>=3||s>=4){const k=1+(t>=7?1:0);for(let q=0;q<k;q++){const up=14+q*12+t;
    for(const sg of [-1,1])d+=`<path d="M${cx+sg*gw*.7},300 Q${cx+sg*(gw+16+q*8)},${300-up*.5} ${cx+sg*(gw+8+q*10)},${300-up-10} Q${cx+sg*(gw*.8)},${300-up*.4} ${cx+sg*8},296Z" fill="url(#${id}g)" stroke="${goldB}" stroke-width="1"/>`;}}
  d+=`<rect x="${cx-gw}" y="294" width="${gw*2}" height="12" rx="5" fill="url(#${id}g)" stroke="${goldB}" stroke-width="1.5"/>`;
  d+=`<circle cx="${cx}" cy="300" r="${s>=3?7:4.2}" fill="${gem}" stroke="${goldB}" stroke-width="1.5"${s>=3?` filter="url(#${id}f)"`:''}/>`;
  // blade
  d+=`<path d="${blade}" fill="url(#${id}b)" stroke="${bd}" stroke-width="1.6"/>`;
  if(t===0)d+=`<path d="M${cx-w+3},${tipY+60} l5,9 l-3,9 l6,10 M${cx+w-4},${tipY+110} l-5,8 l4,9" stroke="#6b3b1c" stroke-width="2.4" fill="none" opacity=".85"/>`;
  if(s>=2)d+=`<path d="M${cx},${tipY+36} L${cx},292" stroke="${bl}" stroke-width="${2+t*.14}" stroke-linecap="round" opacity=".9"/>`;
  if(s>=1)d+=`<path d="${blade}" fill="none" stroke="${ac}" stroke-width="1.8" filter="url(#${id}f)" opacity=".95"/>`;
  if(s===0&&t>=1)d+=`<path d="M${cx},276 l7,-10 l-7,-10 l-7,10Z" fill="${ac}" opacity=".9"/>`;
  if(style===4)d+=`<path d="M${cx},${tipY+28} L${cx-w*.9},${300-len*.5} M${cx},${tipY+28} L${cx+w*.9},${300-len*.5} M${cx-w*.9},${300-len*.5} L${cx},292 M${cx+w*.9},${300-len*.5} L${cx},292" stroke="${bl}" stroke-opacity=".5" fill="none"/>`;
  if(s>=5){const n=2+s;for(let i=0;i<n;i++){const y=tipY+52+i*((len-82)/Math.max(1,n)),k=(i+L)%4;
    d+=k===0?`<path d="M${cx-4},${y} l8,0 M${cx},${y-4} l0,8" stroke="${ac}" stroke-width="1.6"/>`:k===1?`<path d="M${cx-4},${y+4} l4,-8 l4,8Z" fill="none" stroke="${ac}" stroke-width="1.5"/>`:k===2?`<circle cx="${cx}" cy="${y}" r="3" fill="none" stroke="${ac}" stroke-width="1.5"/>`:`<path d="M${cx-4},${y-4} l8,8 M${cx+4},${y-4} l-8,8" stroke="${ac}" stroke-width="1.5"/>`;}}
  if(t>=9)for(let i=0;i<3;i++){const a=i*2.094+s*.5;d+=`<circle cx="${cx+Math.cos(a)*(58+t)}" cy="${215+Math.sin(a)*(70)}" r="${4+(t>>2)}" fill="${gem}" filter="url(#${id}f)"/>`;}
  if(s>=8){const n=t+3;for(let i=0;i<n;i++){const x=cx+(rnd()-.5)*190,y=40+rnd()*340,r=3+rnd()*4;d+=`<path d="M${x},${y-r*1.6} L${x+r*.4},${y-r*.4} L${x+r*1.6},${y} L${x+r*.4},${y+r*.4} L${x},${y+r*1.6} L${x-r*.4},${y+r*.4} L${x-r*1.6},${y} L${x-r*.4},${y-r*.4}Z" fill="#fff" opacity="${.5+rnd()*.5}"/>`;}}
  return _swordCache[L]=d;
}
let swordSVG=(L,cls='')=>`<svg class="${cls}" viewBox="0 0 200 440" role="img" aria-label="+${L} 검">${swordMarkup(L)}</svg>`;
const swordTitle=L=>`${TIER_NAMES[Math.min(15,Math.floor(L/10))]} · ${L%10===0&&L>0?'각성':`${L%10}단계`}`;

// ---- odds (per level): 나락(-2) · 실패(-1) · 유지 · 성공(+1) · 대성공(+2)
const hasRelic=k=>state.relics.includes(k);
function enhProbs(L){
  let g=Math.max(1.5,4-L*.0167),s=Math.max(28,90-L*.5),a=L<20?0:Math.min(9,(L-20)*.1),f=Math.min(26,3+L*.18);   // v2.8: late-game floor eased (was 20 / 12 / 30)
  if(hasRelic('talisman')){f+=a/2;a/=2;}
  if(hasRelic('glove'))s+=2;
  if(hasRelic('eternal'))s+=3;
  if(hasRelic('hammer'))g+=2;
  if((state.inventory['강화 부적']||0)>0)s+=15;
  s=Math.min(s,99-g);
  let k=100-(g+s+a+f);
  if(k<0){f+=k;k=0;if(f<0){a+=f;f=0;}if(a<0)a=0;}
  const r=x=>Math.round(x*10)/10,o={abyss:r(a),fail:r(f),success:r(s),great:r(g)};
  o.keep=Math.max(0,r(100-o.abyss-o.fail-o.success-o.great));
  return o;
}
let lastEnh=null;
const evoMilestone=(a,b)=>Math.floor(b/10)>Math.floor(a/10)?Math.floor(b/10)*10:0;
enhance=function(){
  const lv=state.weaponLevel;
  if(lv>=MAX_ENH){toast(`이미 최대 강화 +${MAX_ENH}입니다!`);return;}
  const cost=enhCost(lv),ore=2+Math.floor(lv/5);
  if(state.gold<cost||(state.inventory['철광석']||0)<ore){toast(`재료 부족: ${cost}G와 철광석 ${ore}개 필요`);audio.sfx('error');return;}
  const p=enhProbs(lv),boosted=(state.inventory['강화 부적']||0)>0;
  state.gold-=cost;spend('철광석',ore);if(boosted)spend('강화 부적',1);
  const r=Math.random()*100;let acc=0,out='keep';
  for(const k of ['abyss','fail','keep','success','great']){acc+=p[k];if(r<acc){out=k;break;}if(k==='great')out='great';}
  let to=lv;
  if(out==='great')to=Math.min(MAX_ENH,lv+2);else if(out==='success')to=lv+1;
  else if(out==='fail'||out==='abyss'){
    const tick=state.inventory['하락 방지권']||0;
    if(state.protection&&tick>0){if(!(hasRelic('seal')&&Math.random()<.25))spend('하락 방지권',1);out='protect';}
    else to=Math.max(0,lv-(out==='abyss'?2:1));
  }
  state.weaponLevel=to;
  state.weaponLevels??={};state.weaponLevels[state.weaponName]=to;
  state.codex.weapons??=[];for(let i=lv+1;i<=to;i++){const nm=`${state.weaponName} +${i}`;if(!state.codex.weapons.includes(nm))state.codex.weapons.push(nm);}
  lastEnh={out,from:lv,to,boosted,n:(lastEnh?.n||0)+1};
  const msg={great:`대성공! +${lv} → +${to}`,success:`강화 성공! +${to}`,keep:`변화 없음 · +${to} 유지`,fail:`실패! +${to}로 하락`,abyss:`나락... +${to}로 2단계 하락`,protect:'실패! 하락 방지권이 단계를 지켜 주었습니다.'}[out];
  toast((boosted?'[강화 부적] ':'')+msg);
  const up=to>lv,evo=up?evoMilestone(lv,to):0;
  audio.sfx('enhance_start');
  if(up&&!evo)audio.sfx('enhance_success',{delay:.32,rate:out==='great'?1.18:1});
  else if(out==='protect')audio.sfx('protect',{delay:.32});
  else if(out==='keep')audio.sfx('ui_click',{delay:.3});
  else if(!up){audio.sfx('enhance_fail',{delay:.32,rate:out==='abyss'?.75:1});if(out==='abyss')audio.sfx('player_down',{delay:.4,vol:.5});}
  if(up){state.qs.wins+=to-lv;state.enhanceWins+=1;}
  buildWeapon();
  // consecutive-success challenge (unchanged rules): the 하락 방지권 is paid once per window visit
  if(up){
    if(forgeEligible&&!forgeRewarded){forgeStreak++;
      if(forgeStreak>=STREAK_NEED){forgeRewarded=true;state.streakRewardAt=Date.now();addItem('하락 방지권',1);
        toast(`${STREAK_NEED}연속 강화 성공! 하락 방지권 +1 획득 (다음 도전은 10분 후)`);audio.sfx('protect',{delay:.5});}}
  }else forgeStreak=0;
  updateHud();save();
  if(evo){showEvolution(evo);}
  openForge();
};
const v11PrevShowEvo=showEvolution;
showEvolution=function(level){
  v11PrevShowEvo(level);
  if(level===100&&$('evolution-desc'))$('evolution-desc').textContent='초월 단계에 도달했습니다! 칭호를 얻었고, 검은 +150까지 계속 진화합니다.';
  if(level===150){state.evolutionTitle='신화의 검술사';state.gold+=5000;addItem('빛나는 파편',50);
    $('evolution-title').textContent='신화 진화 완료!';$('evolution-desc').textContent='전설을 넘어선 검이 최종 형태에 도달했습니다. 칭호 · 5,000G · 빛나는 파편 50개';}
};
playEvolutionSound=function(){audio.sfx(state.weaponLevel>=100?'evolution_final':'evolution',{delay:.3});};

// ---- the forge window
const ODDS_META=[['abyss','나락','(-2)','#8a3fc0'],['fail','실패','(-1)','#d6455a'],['keep','유지','','#7d8794'],['success','성공','(+1)','#3fbf6f'],['great','대성공','(+2)','#f0b83c']];
openForge=function(){
  $('panel-backdrop').classList.remove('hidden');
  const lv=state.weaponLevel,p=enhProbs(lv),maxed=lv>=MAX_ENH,cost=enhCost(lv),ore=2+Math.floor(lv/5);
  const tick=state.inventory['하락 방지권']||0,left=streakCooldownLeft(),res=lastEnh&&lastEnh.n?lastEnh.out:'';
  const status=forgeRewarded?`이번 도전 보상 수령 · 다음 도전까지 <b id="streak-cd">${fmtMmSs(left)}</b>`:!forgeEligible?`보상 대기 중 · <b id="streak-cd">${fmtMmSs(left)}</b> 후 창에 다시 들어오면 도전 가능`:`연속 성공 <b>${forgeStreak}/${STREAK_NEED}</b> · 달성 시 방지권 1개`;
  const seg=Array.from({length:STREAK_NEED},(_,i)=>`<i class="${forgeEligible&&!forgeRewarded?(i<forgeStreak?'on':''):(forgeRewarded?'on':'')}"></i>`).join('');
  const boostN=state.inventory['강화 부적']||0;
  const RES={great:'대성공!',success:'성공!',keep:'유지',fail:'실패',abyss:'나락…',protect:'방지권 발동'};
  $('panel-content').innerHTML=`<div class="forge-ui">
   <div class="forge-head"><div><h2>${currentWeapon.name} <span class="fl">+${lv}</span></h2><small>${swordTitle(lv)} · 공격력 ${Math.round(currentWeapon.base+lv*2.4)}${boostN?` · 강화 부적 ${boostN}장 (다음 강화 성공 +15%p)`:''}</small></div></div>
   <div class="forge-stage ${res?'res-'+res:''}" data-n="${lastEnh?.n||0}">
     <svg viewBox="0 0 520 300" class="forge-scene" aria-hidden="true">
       <defs><radialGradient id="fsg"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
       <ellipse cx="260" cy="190" rx="210" ry="120" fill="url(#fsg)"/>
       <path d="M150 236 h220 l-26 20 h-168z M190 256 h140 v22 h-140z" fill="#3b3b46" stroke="#1d1d24" stroke-width="3"/>
       <path d="M120 222 h280 q10 0 6 14 h-292 q-4 -14 6 -14z" fill="#55555f" stroke="#1d1d24" stroke-width="3"/>
       <g transform="translate(258 132) rotate(-64) scale(.78) translate(-100 -230)" class="forge-sword">${swordMarkup(lv,state.weaponIndex)}</g>
       <g class="forge-hammer"><g transform="translate(366 92) rotate(-34.5)"><rect x="-6" y="14" width="12" height="118" rx="5" fill="#7a5233" stroke="#3b2616" stroke-width="2"/>
         <rect x="-31" y="-18" width="62" height="34" rx="6" fill="#8a8f9c" stroke="#3c4048" stroke-width="3"/><rect x="-31" y="-18" width="14" height="34" rx="5" fill="#b9bfcc"/></g>
         <rect x="440" y="180" width="90" height="34" rx="14" fill="#2f4a73" stroke="#1b2c47" stroke-width="3"/><circle cx="438" cy="196" r="17" fill="#c58a62" stroke="#6b4228" stroke-width="3"/></g>
     </g>
     </svg>
     ${res?`<div class="forge-res">${RES[res]}</div>`:''}
   </div>
   <div class="ticket-gauge"><div class="tg-top"><b>하락 방지권 ${tick}개</b><span>${status}</span></div><div class="tg-seg">${seg}</div>
     <label class="toggle"><input type="checkbox" id="protect-toggle" ${state.protection?'checked':''}> 실패/나락 시 하락 방지권 사용 (보유 ${tick}개)</label></div>
   <div class="odds-bar">${ODDS_META.map(([k,,,c])=>`<i style="flex:${Math.max(p[k],.6)};background:${c}"></i>`).join('')}</div>
   <div class="odds-grid">${ODDS_META.map(([k,n,sub,c])=>`<div><span style="color:${c}">${n}${sub}</span><b>${p[k]}%</b></div>`).join('')}</div>
   <div class="forge-act"><button id="enhance-btn" class="primary" ${maxed?'disabled':''}>${maxed?'최대 강화':`강화하기 · ${cost}G · 철광석 ${ore}`}</button>
     <button id="forge-craft">방지권 제작</button><button id="open-enchants">인챈트</button></div>
   <small class="forge-hint">${lv>0&&lv%10===9?'다음 성공 시 +'+(lv+1)+' 진화!':'제작: 마력 결정 5 · 철광석 8 · 정예 몬스터 핵 1'}</small></div>`;
  $('enhance-btn').onclick=()=>enhance();$('protect-toggle').onchange=e=>{state.protection=e.target.checked;};
  $('forge-craft').onclick=()=>craftProtection();$('open-enchants').onclick=()=>openPanel('enchant');
};
function openForgeWindow(){startForgeVisit();lastEnh=null;openForge();}

// ---- forge button → teleport to the forge room only; the window opens by interacting with the anvil
const ANVIL_OFF=[0,-1.5],anvilPos=()=>new THREE.Vector3(ROOMS.forge.x+ANVIL_OFF[0],0,ROOMS.forge.z+ANVIL_OFF[1]);
const nearAnvil=()=>currentRoom==='forge'&&anvilPos().distanceTo(player.position)<4.2;
const v11PrevOpenPanel=openPanel;
openPanel=function(name){
  if(name==='forge'&&state.started){
    if(state.dungeonActive){toast('던전 중에는 대장간을 이용할 수 없습니다.');return;}
    if(currentRoom!=='forge'){enterRoom('forge');toast('대장간입니다. 모루 앞에서 F(상호작용)를 눌러 강화하세요.');audio.sfx('portal',{vol:.5});return;}
    if(nearAnvil()){openForgeWindow();audio.sfx('panel_open');}else toast('모루 가까이 가서 F(상호작용)를 누르세요.');
    return;
  }
  v11PrevOpenPanel(name);
};
{const prevNear=nearTarget;nearTarget=function(){if(nearAnvil())return {type:'anvil'};return prevNear();};
 const prevInter=interact;interact=function(){if(isPaused())return;if(nearAnvil()){openForgeWindow();audio.sfx('panel_open');return;}prevInter();};
 const prevUpd=updateInteract;updateInteract=function(){if(nearAnvil()){const h=$('interact-hint');h.classList.remove('hidden');h.textContent='F · 모루에서 검 강화';return;}prevUpd();};}
// walk-up hint right after arriving: the forge room's door is south, the anvil north of the rug
// ---- merchant: relics (permanent passives) and one-shot items. No swords.
const RELICS={
  coin:{name:'행운의 동전',desc:'처치 골드 +15%',price:900},scroll:{name:'학자의 두루마리',desc:'획득 경험치 +15%',price:1100},
  heart:{name:'강철 심장',desc:'최대 체력 +40',price:1000},glove:{name:'대장장이의 장갑',desc:'강화 성공 확률 +2%p',price:2500},
  seal:{name:'불굴의 인장',desc:'하락 방지권이 25% 확률로 소모되지 않음',price:2200},whet:{name:'예리한 숫돌',desc:'공격력 +8%',price:1600},
  boots:{name:'바람의 장화',desc:'이동 속도 +10%',price:1200},hammer:{name:'행운의 망치',desc:'대성공 확률 +2%p',price:3000},
  talisman:{name:'나락의 부적',desc:'나락(-2단계) 확률 절반 (실패로 전환)',price:2800},
  crest:{name:'수호자의 문장',desc:'받는 피해 -12%',price:3400},
  eternal:{name:'영원의 성유물',desc:'공격력 +20%, 이동 속도 +10%, 강화 성공 확률 +3%p',price:12000}
};
const RELIC_RARITY={coin:'일반',scroll:'일반',heart:'일반',boots:'일반',whet:'희귀',seal:'희귀',glove:'영웅',talisman:'영웅',hammer:'전설',crest:'전설',eternal:'신화'};
const RELIC_LV={'일반':1,'희귀':10,'영웅':20,'전설':30,'신화':45};
const RARITY_W={'일반':60,'희귀':25,'영웅':10,'전설':3,'신화':1};
function pickWeighted(arr,n){const a=[...arr],o=[];while(o.length<n&&a.length){let t=a.reduce((x,y)=>x+RARITY_W[y.rarity],0),r=Math.random()*t,i=0;for(;i<a.length-1;i++){r-=RARITY_W[a[i].rarity];if(r<0)break;}o.push(a.splice(i,1)[0]);}return o;}
const CONSUMABLES=[
  {id:'ticket',name:'하락 방지권',desc:'강화 실패·나락 시 단계 하락 방지 1회',price:180,give:()=>addItem('하락 방지권',1)},
  {id:'boost',name:'강화 부적',desc:'다음 강화 1회 성공 확률 +15%p (자동 사용)',price:260,give:()=>addItem('강화 부적',1)},
  {id:'xp',name:'경험치 물약',desc:'즉시 경험치 획득 (현재 레벨 필요량의 40%)',price:400,give:()=>addXp(Math.round(xpNeed(state.level)*.4))},
  {id:'heal',name:'생명의 물약',desc:'체력 완전 회복',price:80,give:()=>{state.hp=state.maxHp;}},
  {id:'crystal',name:'마력 결정 묶음',desc:'마력 결정 4개',price:110,give:()=>addItem('마력 결정',4)},
  {id:'dust',name:'마법 가루',desc:'마법 가루 12개',price:85,give:()=>addItem('마법 가루',12)},
  {id:'shard',name:'빛나는 파편',desc:'희귀 인챈트 재료 2개',price:160,give:()=>addItem('빛나는 파편',2)},
  {id:'ench',name:'화염 인챈트',desc:'화염 인챈트 적용권',price:220,give:()=>{state.enchant='화염';}}
];
function rollMerchantStock(){
  state.merchantStock=[];
  const rel=Object.entries(RELICS).filter(([k])=>!hasRelic(k)&&state.level>=RELIC_LV[RELIC_RARITY[k]||'일반']).map(([k,r])=>({kind:'relic',relic:k,rarity:RELIC_RARITY[k]||'일반',name:`유물 · ${r.name}`,desc:`${r.desc} (영구 효과)`,price:r.price}));
  const con=CONSUMABLES.map(c=>({kind:'item',cid:c.id,name:c.name,desc:c.desc,price:c.price}));
  const pickN=(arr,n)=>{const a=[...arr],o=[];while(o.length<n&&a.length)o.push(a.splice(Math.floor(Math.random()*a.length),1)[0]);return o;};
  state.merchantStock=[...pickWeighted(rel,Math.min(2,rel.length)),...pickN(con,3)];
}
spawnMerchant=function(){
  merchantActive=true;merchant.visible=true;state.merchantRefresh=0;rollMerchantStock();
  audio.sfx('merchant');toast(`떠돌이 상인이 도착했습니다! 유물과 소모품 ${state.merchantStock.length}개`);
};
const refreshCost=()=>Math.round(500*Math.pow(1.35,state.merchantRefresh||0)/10)*10;
function refreshMerchant(){
  if(!merchantActive)return;const c=refreshCost();
  if(state.gold<c){toast('골드가 부족합니다.');return;}
  state.gold-=c;state.merchantRefresh=(state.merchantRefresh||0)+1;rollMerchantStock();audio.sfx('equip');updateHud();save();openMerchant();
}
openMerchant=function(){
  if(!merchantActive){toast('상인이 아직 도착하지 않았습니다.');return;}
  state.merchantStock=state.merchantStock.filter(p=>p.kind&&!(p.kind==='relic'&&hasRelic(p.relic)));   // old saves may hold sword blueprints
  const card=(p,i)=>`<div class="item-card ${p.kind==='relic'?'relic-card':''}">${p.rarity?`<small class="rar-${p.rarity}">${p.rarity} 유물</small>`:''}<h3>${p.name}</h3><p>${p.desc}</p><b>${p.price} G</b><br><button data-buy="${i}" ${state.gold<p.price?'disabled':''}>구매</button></div>`;
  $('panel-backdrop').classList.remove('hidden');
  $('panel-content').innerHTML=`<h2>떠돌이 상인</h2><p class="sub">유물(영구 패시브)과 일회성 아이템만 팝니다. 검은 팔지 않아요. · 보유 유물 ${state.relics.length}/${Object.keys(RELICS).length}<br>등급 해금: 희귀 Lv.${RELIC_LV['희귀']} · 영웅 Lv.${RELIC_LV['영웅']} · 전설 Lv.${RELIC_LV['전설']} · 신화 Lv.${RELIC_LV['신화']} (현재 Lv.${state.level})</p>
   <div class="item-card"><button id="merchant-refresh" ${state.gold<refreshCost()?'disabled':''}>🔄 목록 새로고침 · ${refreshCost()} G</button><p class="sub">누를 때마다 가격이 올라가며, 상인이 떠났다 다시 오면 초기화됩니다. (이번 방문 ${state.merchantRefresh||0}회)</p></div>
   <div class="panel-grid">${state.merchantStock.map(card).join('')||'<p>오늘 상품을 모두 샀습니다.</p>'}</div>
   ${state.relics.length?`<div class="item-card"><h3>내 유물</h3><p>${state.relics.map(k=>`${RELICS[k].name}: ${RELICS[k].desc}`).join('<br>')}</p></div>`:''}`;
  document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>buyMerchant(+b.dataset.buy));
  $('merchant-refresh').onclick=refreshMerchant;
};
buyMerchant=function(i){
  const p=state.merchantStock[i];if(!p)return;
  if(state.gold<p.price){toast('골드가 부족합니다.');audio.sfx('error');return;}
  state.gold-=p.price;
  if(p.kind==='relic'){state.relics.push(p.relic);if(p.relic==='heart'){recalcMaxHp();}toast(`유물 획득: ${RELICS[p.relic].name}`);audio.sfx('sword_get');}
  else{CONSUMABLES.find(c=>c.id===p.cid).give();audio.sfx('buy');toast(`${p.name} 구매`);}
  state.merchantStock.splice(i,1);updateHud();save();openMerchant();
};
{const prevRecalc=recalcMaxHp;recalcMaxHp=function(){prevRecalc();if(hasRelic('heart'))state.maxHp+=40;};
 const prevXp=addXp;addXp=function(n){prevXp(hasRelic('scroll')?Math.round(n*1.15):n);};
 const prevArm=armorBonuses;armorBonuses=function(){const b=prevArm();if(hasRelic('whet'))b.atk*=1.08;if(hasRelic('boots'))b.speed*=1.1;if(hasRelic('eternal')){b.atk*=1.2;b.speed*=1.1;}return b;};
 const prevKill=onEnemyKilled;onEnemyKilled=function(e){const g0=state.gold;prevKill(e);if(hasRelic('coin')&&state.gold>g0){const x=Math.round((state.gold-g0)*.15);state.gold+=x;state.goldEarned+=x;}};}
recalcMaxHp();
if(window.__dbg)Object.defineProperties(window.__dbg,{lastEnh:{get:()=>lastEnh},forgeStreak:{get:()=>forgeStreak}});
if(window.__dbg)Object.assign(window.__dbg,{refreshMerchant,refreshCost,pickWeighted,RELIC_RARITY,enhProbs,swordMarkup,openForgeWindow,RELICS,spawnMerchant,openMerchant,buyMerchant,setStreak:(a,b,c)=>{forgeStreak=a;forgeEligible=b;forgeRewarded=c;}});


// ---- intro polish: embers, shimmering title and a live preview of the sword's evolution line (generated images)
{
  const sc=$('start-screen'),content=sc?.querySelector('.intro-content');
  if(content&&!content.querySelector('.intro-evo')){
    const tg=content.querySelector('.intro-tagline');if(tg)tg.textContent='하나의 검, 백오십 번의 진화. 전설은 당신의 손에서 시작된다.';
    const marks=[0,30,60,100,150],evo=document.createElement('div');evo.className='intro-evo';
    evo.innerHTML=marks.map((L,i)=>`<div style="animation-delay:${.6+i*.25}s">${swordSVG(L)}<small>+${L}</small></div>`).join('<span>›</span>');
    const actions=content.querySelector('.intro-actions');content.insertBefore(evo,actions);
    const em=document.createElement('div');em.className='intro-embers';em.setAttribute('aria-hidden','true');
    for(let i=0;i<26;i++){const e=document.createElement('i');e.style.cssText=`left:${Math.random()*100}%;animation-duration:${6+Math.random()*7}s;animation-delay:${-Math.random()*10}s;width:${2+Math.random()*3}px;height:${2+Math.random()*3}px`;em.appendChild(e);}
    sc.insertBefore(em,sc.firstChild);
    const v=sc.querySelector('.intro-version');if(v)v.innerHTML='WEAPON EVOLUTION RPG <span>·</span> WORLD EDITION v1.3';
  }
}


// =====================================================================================
// v1.2 — WEAPON MODEL UPGRADE: extruded + bevelled blades, fuller, edge glow, wrapped grip,
//        tier-based wings / runes / orbiting orbs / halo / aura / sparks (falls back to the old model on error)
// =====================================================================================
const weaponFx=[];
function bladeShape(style,W,Lh){
  const sh=new THREE.Shape(),w=W/2;
  if(style===1){sh.moveTo(-w*.75,0);sh.bezierCurveTo(-w*1.8,Lh*.3,-w*1.25,Lh*.78,0,Lh);sh.bezierCurveTo(w*1.25,Lh*.78,w*1.8,Lh*.3,w*.75,0);}
  else if(style===2){sh.moveTo(-w,0);const n=6;for(let i=1;i<=n;i++)sh.lineTo((i%2?-1.5:-.85)*w,Lh*.9*i/n);sh.lineTo(0,Lh);for(let i=n;i>=1;i--)sh.lineTo((i%2?1.5:.85)*w,Lh*.9*i/n);sh.lineTo(w,0);}
  else if(style===3){sh.moveTo(-w,0);const n=8;for(let i=1;i<n;i++)sh.lineTo(-w-(i%2?w*.45:0),Lh*.86*i/n);sh.lineTo(0,Lh);for(let i=n-1;i>=1;i--)sh.lineTo(w+(i%2?w*.45:0),Lh*.86*i/n);sh.lineTo(w,0);}
  else if(style===4){sh.moveTo(-w,0);sh.lineTo(-w*1.45,Lh*.45);sh.lineTo(-w*.55,Lh*.88);sh.lineTo(0,Lh);sh.lineTo(w*.55,Lh*.88);sh.lineTo(w*1.45,Lh*.45);sh.lineTo(w,0);}
  else{sh.moveTo(-w,0);sh.lineTo(-w,Lh*.84);sh.lineTo(0,Lh);sh.lineTo(w,Lh*.84);sh.lineTo(w,0);}
  sh.closePath();return sh;
}
function buildWeaponV12(){
  weaponGroup.clear();weaponFx.length=0;
  const sword=weaponTypes[state.weaponIndex]||weaponTypes[0],lv=state.weaponLevel,t=Math.min(15,Math.floor(lv/10)),s=lv%10,D=swordDesign(state.weaponIndex);
  const accent=new THREE.Color().setHSL(((TIER_HUE[t]+20)%360)/360,.9,.6);
  const tierCol=new THREE.Color().setHSL(TIER_HUE[t]/360,Math.min(.8,TIER_SAT[t]/100+.1),.62);
  const [ms,ml]=METALS[D.metal];
  const steel=new THREE.Color().setHSL(D.hue/360,ms/100,ml/100*.92).lerp(tierCol,Math.min(.6,.12+t*.04));
  const bladeMat=new THREE.MeshStandardMaterial({color:steel,metalness:D.metal===3?.1:.55,roughness:D.metal===3?.55:.22,emissive:accent,emissiveIntensity:(D.metal===2?.35:.05)+Math.min(.45,lv*.003),transparent:D.metal===4,opacity:D.metal===4?.9:1});
  const darkMat=new THREE.MeshStandardMaterial({color:steel.clone().multiplyScalar(.45),metalness:.6,roughness:.3});
  const gold=new THREE.MeshStandardMaterial({color:t%2?0xd9d2b0:0xe0b85a,metalness:.7,roughness:.28});
  const glowMat=new THREE.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:1.6,roughness:.4});
  const grip=new THREE.MeshStandardMaterial({color:D.grip,roughness:.85});
  const add=(geo,mat,pos,rot,parent=weaponGroup)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(rot)m.rotation.set(...rot);parent.add(m);return m;};
  const L=D.L+Math.min(lv*.003,.3),W=D.W*(1+t*.03),base=.1;
  // blade: extruded profile with a bevel
  const bp=bladePts(D.kind,W,L,D.curve),bsh=new THREE.Shape();bsh.moveTo(bp[0][0],bp[0][1]);for(let k=1;k<bp.length;k++)bsh.lineTo(bp[k][0],bp[k][1]);bsh.closePath();
  const g=new THREE.ExtrudeGeometry(bsh,{depth:.035,bevelEnabled:true,bevelThickness:.018,bevelSize:.012,bevelSegments:2,steps:1});
  g.translate(0,0,-.0175);
  const blade=add(g,bladeMat,[0,base,0]);blade.castShadow=true;
  if(D.kind!==9&&D.kind!==8)add(new THREE.BoxGeometry(W*.14,L*.68,.07),darkMat,[D.curve*L*.2,base+L*.46,0]);                     // fuller groove
  if(lv>=5)for(const sx of [-1,1])add(new THREE.BoxGeometry(.014,L*.8,.06),glowMat,[sx*W*.46,base+L*.45,0]);   // glowing edges
  // grip with wraps + pommel
  add(new THREE.CylinderGeometry(.052,.062,.62,10),grip,[0,-.22,0]);
  for(let i=0;i<5;i++)add(new THREE.TorusGeometry(.058,.009,5,12),s>=6||t>=3?gold:darkMat,[0,-.46+i*.12,0],[Math.PI/2,0,0]);
  {const pk=D.pommel,pr=.085+(t>>2)*.01;
   if(pk===0)add(new THREE.SphereGeometry(pr,12,10),gold,[0,-.56,0]);
   else if(pk===1)add(new THREE.TorusGeometry(pr,.025,8,16),gold,[0,-.58,0]);
   else if(pk===2)add(new THREE.ConeGeometry(pr,.26,6),gold,[0,-.64,0],[Math.PI,0,0]);
   else if(pk===3)add(new THREE.OctahedronGeometry(pr*1.2),gold,[0,-.58,0]);
   else add(new THREE.CylinderGeometry(pr*1.25,pr*1.25,.05,14),gold,[0,-.56,0]);}
  if(lv>=6||t>=2)add(new THREE.OctahedronGeometry(.045),glowMat,[0,-.56,.07]);
  // guard
  const gw=.5+t*.015+D.trim*.14;
  switch(D.guard){
    case 0:add(new THREE.BoxGeometry(gw,.07,.13),gold,[0,.08,0]);break;
    case 1:add(new THREE.TorusGeometry(.23,.035,8,22),gold,[0,.08,0],[Math.PI/2,0,0]);break;
    case 2:for(const sx of [-1,1])add(new THREE.ConeGeometry(.11,.46,6),gold,[sx*.2,.08,0],[0,0,-sx*Math.PI/2]);break;
    case 3:add(new THREE.OctahedronGeometry(.2),gold,[0,.08,0]);break;
    case 4:for(const sx of [-1,1]){add(new THREE.ConeGeometry(.07,.4,5),gold,[sx*(gw/2),.2,0],[0,0,-sx*.55]);}add(new THREE.BoxGeometry(gw*.8,.06,.12),gold,[0,.07,0]);break;
    case 5:for(const sx of [-1,1]){add(new THREE.ConeGeometry(.07,.4,5),gold,[sx*(gw/2),-.05,0],[0,0,sx*2.4]);}add(new THREE.BoxGeometry(gw*.8,.06,.12),gold,[0,.08,0]);break;
    case 6:add(new THREE.CylinderGeometry(gw*.45,gw*.45,.04,18),gold,[0,.08,0]);break;
    case 7:add(new THREE.SphereGeometry(.24,12,8,0,Math.PI*2,Math.PI/2,Math.PI/2),gold,[0,.1,0],[Math.PI,0,0]);break;
    case 8:add(new THREE.BoxGeometry(gw,.06,.12),gold,[0,.08,0]);for(const x of [-1,0,1])add(new THREE.ConeGeometry(.04,.26,5),gold,[x*gw*.45,.22,0]);break;
    default:add(new THREE.TorusGeometry(.22,.04,8,18,Math.PI),gold,[0,.05,0],[0,0,Math.PI]);
  }
  add(new THREE.SphereGeometry(.05+(lv>=10?.02:0),10,8),glowMat,[0,.08,.075]);                  // guard gem
  if(t>=3)for(const sx of [-1,1]){add(new THREE.ConeGeometry(.07,.34+t*.012,5),gold,[sx*(gw/2+.04),.2,0],[0,0,-sx*.9]);}   // wings
  if(t>=7)for(const sx of [-1,1]){add(new THREE.ConeGeometry(.05,.3,5),gold,[sx*(gw/2+.12),.3,0],[0,0,-sx*.55]);}
  if(D.extra===1)add(new THREE.OctahedronGeometry(.05),glowMat,[W*.5,base+L*.4,.05]);
  else if(D.extra===2)add(new THREE.ConeGeometry(.045,.16,6),new THREE.MeshStandardMaterial({color:0xff8a3c,emissive:0xff6a1c,emissiveIntensity:1.4}),[0,base+L*.75,.05]);
  else if(D.extra===4)add(new THREE.OctahedronGeometry(.06),new THREE.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:1.8}),[0,base+L*.3,.05]);
  else if(D.extra===6)for(let k=0;k<4;k++)add(new THREE.SphereGeometry(.018,6,5),glowMat,[0,base+L*(.25+.13*k),.045]);
  // runes on the fuller
  if(lv>=20){const n=Math.min(8,2+t);for(let i=0;i<n;i++)add(new THREE.BoxGeometry(.035,.012,.075),glowMat,[0,base+L*(.2+.6*i/n),0],[0,0,i%2?.6:-.6]);}
  // animated extras
  if(t>=5){const ring=add(new THREE.TorusGeometry(.28+t*.012,.014,6,28),new THREE.MeshBasicMaterial({color:accent,transparent:true,opacity:.75}),[0,base+L*.5,0],[Math.PI/2,0,0]);weaponFx.push({m:ring,type:'ring',y:base+L*.5});}
  if(t>=7)for(let i=0;i<3;i++){const o=add(new THREE.OctahedronGeometry(.06),glowMat,[0,0,0]);weaponFx.push({m:o,type:'orb',a:i*2.094,r:.34+t*.01,y:base+L*.5});}
  if(t>=9){const h=add(new THREE.TorusGeometry(.17,.012,6,26),new THREE.MeshBasicMaterial({color:accent,transparent:true,opacity:.9}),[0,base+L+.16,0],[Math.PI/2,0,0]);weaponFx.push({m:h,type:'halo',y:base+L+.16});}
  if(t>=11){const gl=add(new THREE.PlaneGeometry(W*3.4,L*1.15),new THREE.MeshBasicMaterial({color:accent,transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),[0,base+L*.5,0]);weaponFx.push({m:gl,type:'pulse'});}
  if(t>=13)for(let i=0;i<5;i++){const sp=add(new THREE.TetrahedronGeometry(.035),glowMat,[0,0,0]);weaponFx.push({m:sp,type:'spark',a:i*1.26,r:.2+i*.04,y:base+L*.2,h:L*.8,sp:.4+i*.13});}
  if(t>=15)weaponFx.push({m:blade,type:'rainbow'});
  weaponGroup.rotation.z=-.2;const sc=1+lv*.003;weaponGroup.scale.set(sc,sc,1+lv*.002);
}
{const prev=buildWeapon;
 buildWeapon=function(){try{buildWeaponV12();}catch(err){console.warn('weapon v1.2 fallback',err);weaponGroup.clear();weaponFx.length=0;prev();}};
 const prevTick=tickExpandedWorld;
 tickExpandedWorld=function(dt){prevTick(dt);if(!weaponFx.length)return;const T=performance.now()/1000;
   for(const f of weaponFx){const m=f.m;
     if(f.type==='ring'){m.rotation.z=T*1.2;m.position.y=f.y+Math.sin(T*2)*.03;}
     else if(f.type==='orb'){const a=f.a+T*1.6;m.position.set(Math.cos(a)*f.r,f.y+Math.sin(T*2+f.a)*.12,Math.sin(a)*f.r*.6);m.rotation.y=T*2;}
     else if(f.type==='halo'){m.rotation.z=-T*.8;m.position.y=f.y+Math.sin(T*2.4)*.03;}
     else if(f.type==='pulse'){m.material.opacity=.14+Math.sin(T*3)*.07;}
     else if(f.type==='spark'){const ph=((T*f.sp)+f.a)%1;m.position.set(Math.cos(f.a+T)*f.r,f.y+ph*f.h,Math.sin(f.a+T)*f.r*.6);m.scale.setScalar(1-ph*.8);}
     else if(f.type==='rainbow'){m.material.emissive.setHSL((T*.2)%1,.9,.55);m.material.emissiveIntensity=.5;}
   }};
}
buildWeapon();
if(window.__dbg)Object.assign(window.__dbg,{buildWeapon:()=>buildWeapon(),weaponFx});


// ---- v1.2 UI: ☰ menu toggle + emoji icons on the menu buttons
{
  const hud=$('hud'),acts=hud.querySelector('.top-actions');
  const IC={'무기':'🗡️','강화':'🔨','스킬':'✨','방어구':'🛡️','상태':'📊','도감':'📖','가방':'🎒','인챈트':'🔮','던전':'🏰','분해·재설정':'♻️','사운드':'🔊','퀘스트':'📜','지도':'🗺️'};
  const paint=()=>acts.querySelectorAll('button').forEach(b=>{b.dataset.ic=IC[b.textContent.trim()]||'◆';});
  paint();new MutationObserver(paint).observe(acts,{childList:true});
  if(!$('menu-toggle')){const t=document.createElement('button');t.id='menu-toggle';t.innerHTML='☰<small>메뉴</small>';t.setAttribute('aria-label','메뉴');
    t.onclick=e=>{e.stopPropagation();hud.classList.toggle('menu-open');audio.sfx('ui_click');};hud.appendChild(t);
    acts.addEventListener('click',e=>{if(e.target.closest('button'))hud.classList.remove('menu-open');});
    document.addEventListener('pointerdown',e=>{if(!e.target.closest('.top-actions,#menu-toggle'))hud.classList.remove('menu-open');},true);
    window.addEventListener('keydown',e=>{if(e.code==='Escape')hud.classList.toggle('menu-open');});}
}


// =====================================================================================
// v1.3 — 100 DISTINCT SWORD DESIGNS. Every sword gets its own blade silhouette (12 kinds, curved / forked /
// serrated / rapier / cleaver …), guard (10 kinds), pommel (5 kinds), metal & hue, trim and extra ornament.
// One shared description drives BOTH the 3D weapon and the 2D images (forge window, collection cards).
// =====================================================================================
const BLADE_KINDS=12,GUARD_KINDS=10,POMMEL_KINDS=5;
const _designCache={};
function swordDesign(i){
  i=Math.max(0,i|0);if(_designCache[i])return _designCache[i];
  const r=seeded(i*2654435761+977),hue=(i*137.508)%360;
  const kind=i%BLADE_KINDS,metal=Math.floor(i/BLADE_KINDS+i)%6;
  const d={i,kind,guard:(i*3+Math.floor(i/7))%GUARD_KINDS,pommel:(i+Math.floor(i/5))%POMMEL_KINDS,metal,hue,
    W:.14+r()*.1,L:.85+r()*.5,curve:(kind===5||kind===10)?.12+r()*.1:(r()<.2?(r()-.5)*.08:0),
    extra:Math.floor(r()*7),grip:[0x4a3022,0x2b2b33,0x5a1f2a,0x1f3a2e,0x3b2d55,0x6a5030][Math.floor(r()*6)],trim:r()};
  if(kind===7){d.L*=1.2;d.W*=.55;}if(kind===6){d.W*=1.35;}if(kind===11){d.L*=1.15;d.W*=.8;}if(kind===8){d.W*=1.1;}
  return _designCache[i]=d;
}
// metal -> [saturation, lightness] (blade body), emissive trim
const METALS=[[12,72],[72,58],[18,17],[26,84],[75,70],[55,50]];
function bladePts(kind,W,L,curve){
  const w=W/2,N=28,tp=u=>Math.max(0,1-Math.pow(u,6));
  const fn={
    0:u=>[w*(u<.84?1:(1-u)/.16),w*(u<.84?1:(1-u)/.16)],
    1:u=>{const h=w*(.75+.95*Math.sin(Math.PI*u))*Math.pow(Math.max(0,1-u),.45);return[h,h];},
    2:u=>{const h=w*(1+.55*Math.sin(u*18))*(1-Math.pow(u,1.6));return[h,h];},
    3:u=>{const h=w*(1+(Math.floor(u*16)%2?.5:0))*(1-Math.pow(u,4));return[h,h];},
    4:u=>{const k=u<.45?1+u/.45*.45:u<.88?1.45-(u-.45)/.43*.9:.55*(1-u)/.12;return[w*k,w*k];},
    5:u=>{const h=w*.8*(u<.9?1:(1-u)/.1);return[h,h];},
    6:u=>{const h=w*1.5*(u<.8?1-.25*u:(1-u)/.2*.8);return[h,h];},
    7:u=>{const h=w*(u<.94?1:(1-u)/.06);return[h,h];},
    8:u=>[w*.55,u<.9?w*1.9:w*1.9*(1-u)/.1*.6+w*.2*(1-(1-u)/.1)],
    10:u=>{const h=w*(1+.7*u)*Math.pow(Math.max(0,1-Math.pow(u,3)),.6);return[h,h];},
    11:u=>{const h=w*1.15*Math.pow(Math.max(0,1-u),.7)+(Math.abs(u-.62)<.03?w*.5:0);return[h,h];}
  };
  let pts=[];
  if(kind===9){pts=[[-w,0],[-w,.7*L],[-w*1.5,L],[-w*.25,.8*L],[0,.9*L],[w*.25,.8*L],[w*1.5,L],[w,.7*L],[w,0]];}
  else{const f=fn[kind]||fn[0],left=[],right=[];for(let k=0;k<=N;k++){const u=k/N,[a,b]=f(u),y=u*L,dx=curve*L*u*u;left.push([-a+dx,y]);right.push([b+dx,y]);}pts=[...left,...right.reverse()];}
  const out=[];for(const q of pts){const l=out[out.length-1];if(!l||Math.hypot(q[0]-l[0],q[1]-l[1])>1e-4)out.push(q);}
  if(out.length>2&&Math.hypot(out[0][0]-out[out.length-1][0],out[0][1]-out[out.length-1][1])<1e-4)out.pop();
  return out;
}
const _s2=new Map();
swordMarkup=function(L,di=0){
  L=Math.max(0,Math.min(MAX_ENH,L|0));const key=L+'_'+di;if(_s2.has(key))return _s2.get(key);
  const D=swordDesign(di),t=Math.min(15,Math.floor(L/10)),s=L%10,rnd=seeded(L*7919+di*131+13),id=`sw${L}_${di}`,cx=100;
  const [ms,ml]=METALS[D.metal],hueMix=(D.hue*.65+TIER_HUE[t]*.35)%360;
  const bl=hsl(hueMix,ms,Math.min(92,ml+16)),bm=hsl(hueMix,ms,ml),bd=hsl(hueMix,ms,Math.max(8,ml-30));
  const acH=(TIER_HUE[t]+20)%360,ac=hsl(acH,95,62),gem=hsl((D.hue+s*36+180)%360,90,60),rainbow=t===15;
  const goldA=D.metal===1?'#fff0b0':(t%2?'#e9d9a0':'#f0c75e'),goldB=t%2?'#8d8466':'#8b5a24';
  const len=170+t*5+D.L*18,sc=len/D.L,wS=D.W*sc*(1+t*.02),tipY=300-len;
  const pts=bladePts(D.kind,wS,len,D.curve*1.2).map(([x,y])=>[cx+x,300-y]);
  const blade='M'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' L')+'Z';
  const stops=rainbow?`<stop offset="0" stop-color="#ff6a8a"/><stop offset=".25" stop-color="#ffd86a"/><stop offset=".5" stop-color="#7affc8"/><stop offset=".75" stop-color="#6aa8ff"/><stop offset="1" stop-color="#d87aff"/>`
    :`<stop offset="0" stop-color="${bd}"/><stop offset=".42" stop-color="${bm}"/><stop offset=".55" stop-color="${bl}"/><stop offset="1" stop-color="${bd}"/>`;
  let d=`<defs><linearGradient id="${id}b" x1="0" x2="1" y1="0" y2="${rainbow?1:0}">${stops}</linearGradient>
   <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="${goldB}"/><stop offset=".5" stop-color="${goldA}"/><stop offset="1" stop-color="${goldB}"/></linearGradient>
   <radialGradient id="${id}a"><stop offset="0" stop-color="${ac}" stop-opacity=".55"/><stop offset="1" stop-color="${ac}" stop-opacity="0"/></radialGradient>
   <filter id="${id}f" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  if(s>=7||t>=6)d+=`<circle cx="${cx}" cy="215" r="${120+t*2}" fill="url(#${id}a)"/><circle cx="${cx}" cy="215" r="${96+t*2}" fill="none" stroke="${ac}" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="${4+t} 6"/>`;
  if(t>=12)d+=`<ellipse cx="${cx}" cy="${tipY-10}" rx="${30+t}" ry="9" fill="none" stroke="${ac}" stroke-width="2.4" filter="url(#${id}f)"/>`;
  if(s>=9)d+=`<path d="M${cx},${tipY} C${cx-14},${tipY-16} ${cx+9},${tipY-22} ${cx},${tipY-44} C${cx+16},${tipY-22} ${cx+14},${tipY-12} ${cx},${tipY}Z" fill="${ac}" opacity=".85" filter="url(#${id}f)"/>`;
  // grip + pommel (5 kinds)
  const gripC='#'+D.grip.toString(16).padStart(6,'0');
  d+=`<rect x="${cx-5.5}" y="304" width="11" height="78" rx="4" fill="${gripC}"/>`;
  for(let i=0;i<5;i++)d+=`<line x1="${cx-5.5}" x2="${cx+5.5}" y1="${312+i*14}" y2="${318+i*14}" stroke="${s>=6?goldA:'#ffffff30'}" stroke-width="2"/>`;
  const pr=9+(t>>2),py=393;
  if(D.pommel===0)d+=`<circle cx="${cx}" cy="${py}" r="${pr}" fill="url(#${id}g)" stroke="${goldB}" stroke-width="1.5"/>`;
  else if(D.pommel===1)d+=`<circle cx="${cx}" cy="${py+1}" r="${pr}" fill="none" stroke="url(#${id}g)" stroke-width="4"/>`;
  else if(D.pommel===2)d+=`<path d="M${cx-7},${py-6} L${cx},${py+16} L${cx+7},${py-6}Z" fill="url(#${id}g)" stroke="${goldB}"/>`;
  else if(D.pommel===3)d+=`<path d="M${cx},${py-11} L${cx+9},${py} L${cx},${py+11} L${cx-9},${py}Z" fill="url(#${id}g)" stroke="${goldB}"/>`;
  else d+=`<ellipse cx="${cx}" cy="${py}" rx="${pr+3}" ry="5" fill="url(#${id}g)" stroke="${goldB}"/>`;
  if(s>=6||t>=8)d+=`<circle cx="${cx}" cy="${py}" r="3.6" fill="${gem}" filter="url(#${id}f)"/>`;
  // guard (10 kinds) + tier wings
  const gw=26+t*1.4+D.trim*10,G=`fill="url(#${id}g)" stroke="${goldB}" stroke-width="1.4"`;
  switch(D.guard){
    case 0:d+=`<rect x="${cx-gw}" y="294" width="${gw*2}" height="12" rx="5" ${G}/>`;break;
    case 1:d+=`<ellipse cx="${cx}" cy="300" rx="${gw*.8}" ry="${gw*.8}" fill="none" stroke="url(#${id}g)" stroke-width="6"/>`;break;
    case 2:d+=`<path d="M${cx-gw*1.15},296 L${cx-4},293 L${cx-4},307 L${cx-gw*1.15},304Z M${cx+gw*1.15},296 L${cx+4},293 L${cx+4},307 L${cx+gw*1.15},304Z" ${G}/>`;break;
    case 3:d+=`<path d="M${cx},282 L${cx+gw*.9},300 L${cx},318 L${cx-gw*.9},300Z" ${G}/>`;break;
    case 4:d+=`<path d="M${cx-4},306 Q${cx-gw},304 ${cx-gw-8},276 Q${cx-gw*.5},290 ${cx-4},294Z M${cx+4},306 Q${cx+gw},304 ${cx+gw+8},276 Q${cx+gw*.5},290 ${cx+4},294Z" ${G}/>`;break;
    case 5:d+=`<path d="M${cx-4},294 Q${cx-gw},296 ${cx-gw-6},322 Q${cx-gw*.5},308 ${cx-4},306Z M${cx+4},294 Q${cx+gw},296 ${cx+gw+6},322 Q${cx+gw*.5},308 ${cx+4},306Z" ${G}/>`;break;
    case 6:d+=`<ellipse cx="${cx}" cy="300" rx="${gw*.95}" ry="7" ${G}/>`;break;
    case 7:d+=`<path d="M${cx-gw*.8},292 Q${cx},334 ${cx+gw*.8},292 Z" ${G}/>`;break;
    case 8:d+=`<path d="M${cx-gw},294 h${gw*2} v6 h-${gw*2}Z M${cx-gw},294 l-3,-20 l8,14Z M${cx+gw},294 l3,-20 l-8,14Z M${cx-4},294 l4,-22 l4,22Z" ${G}/>`;break;
    default:d+=`<path d="M${cx-gw},296 Q${cx},322 ${cx+gw},296 Q${cx},308 ${cx-gw},296Z" ${G}/>`;
  }
  if(t>=3)for(const sg of [-1,1])d+=`<path d="M${cx+sg*gw*.7},300 Q${cx+sg*(gw+14)},${300-12-t} ${cx+sg*(gw+6)},${300-24-t} Q${cx+sg*(gw*.8)},${300-10} ${cx+sg*8},296Z" fill="url(#${id}g)" stroke="${goldB}" stroke-width="1" opacity=".95"/>`;
  d+=`<circle cx="${cx}" cy="300" r="${s>=3?7:4.2}" fill="${gem}" stroke="${goldB}" stroke-width="1.5"${s>=3?` filter="url(#${id}f)"`:''}/>`;
  // blade
  d+=`<path d="${blade}" fill="url(#${id}b)" stroke="${bd}" stroke-width="1.6"/>`;
  if(D.metal===2)d+=`<path d="${blade}" fill="none" stroke="${hsl(D.hue,90,60)}" stroke-width="1.2" opacity=".8"/>`;
  if(D.kind!==9&&D.kind!==8)d+=`<path d="M${cx+D.curve*len*.06},${tipY+len*.18} L${cx},296" stroke="${bl}" stroke-width="${1.6+t*.12}" stroke-linecap="round" opacity=".75"/>`;
  if(t===0)d+=`<path d="M${cx-wS*.4},${tipY+60} l5,9 l-3,9 l6,10 M${cx+wS*.3},${tipY+110} l-5,8 l4,9" stroke="#6b3b1c" stroke-width="2.2" fill="none" opacity=".8"/>`;
  if(s>=1)d+=`<path d="${blade}" fill="none" stroke="${ac}" stroke-width="1.8" filter="url(#${id}f)" opacity=".95"/>`;
  if(s===0&&t>=1)d+=`<path d="M${cx},276 l7,-10 l-7,-10 l-7,10Z" fill="${ac}" opacity=".9"/>`;
  // per-sword extra ornament (7 kinds) so even same-tier swords differ
  const ey=tipY+len*.45;
  if(D.extra===1)d+=`<path d="M${cx+8},${ey-30} l-8,18 l8,0 l-8,22" stroke="#9fe8ff" stroke-width="2.4" fill="none" opacity=".9"/>`;
  else if(D.extra===2)d+=`<path d="M${cx-wS*.5},${tipY+len*.7} q-8,-14 0,-26 q10,12 0,26z M${cx+wS*.2},${tipY+len*.5} q-8,-14 0,-26 q10,12 0,26z" fill="#ff8a3c" opacity=".85"/>`;
  else if(D.extra===3)d+=`<path d="M${cx-12},${ey} q12,-14 24,0 M${cx-12},${ey+18} q12,-14 24,0" stroke="${gem}" stroke-width="2" fill="none"/>`;
  else if(D.extra===4)d+=`<path d="M${cx},${tipY+len*.3} l4,10 l10,1 l-8,7 l3,10 l-9,-6 l-9,6 l3,-10 l-8,-7 l10,-1Z" fill="${gem}" opacity=".9"/>`;
  else if(D.extra===5)d+=`<path d="M${cx-10},${ey-20} q-14,10 0,22 q-14,6 -2,18 M${cx+10},${ey-20} q14,10 0,22 q14,6 2,18" stroke="#6bd47a" stroke-width="2" fill="none" opacity=".9"/>`;
  else if(D.extra===6)for(let k=0;k<4;k++)d+=`<circle cx="${cx}" cy="${tipY+len*(.25+.15*k)}" r="2.6" fill="${gem}"/>`;
  if(s>=5){const n=2+s;for(let i=0;i<n;i++){const y=tipY+len*.22+i*((len*.6)/Math.max(1,n)),k=(i+L)%4;
    d+=k===0?`<path d="M${cx-3},${y} l6,0 M${cx},${y-3} l0,6" stroke="${ac}" stroke-width="1.5"/>`:k===1?`<path d="M${cx-3},${y+3} l3,-6 l3,6Z" fill="none" stroke="${ac}" stroke-width="1.4"/>`:k===2?`<circle cx="${cx}" cy="${y}" r="2.4" fill="none" stroke="${ac}" stroke-width="1.4"/>`:`<path d="M${cx-3},${y-3} l6,6 M${cx+3},${y-3} l-6,6" stroke="${ac}" stroke-width="1.4"/>`;}}
  if(t>=9)for(let i=0;i<3;i++){const a=i*2.094+s*.5;d+=`<circle cx="${cx+Math.cos(a)*(58+t)}" cy="${215+Math.sin(a)*70}" r="${4+(t>>2)}" fill="${gem}" filter="url(#${id}f)"/>`;}
  if(s>=8){const n=t+3;for(let i=0;i<n;i++){const x=cx+(rnd()-.5)*190,y=40+rnd()*340,r=3+rnd()*4;d+=`<path d="M${x},${y-r*1.6} L${x+r*.4},${y-r*.4} L${x+r*1.6},${y} L${x+r*.4},${y+r*.4} L${x},${y+r*1.6} L${x-r*.4},${y+r*.4} L${x-r*1.6},${y} L${x-r*.4},${y-r*.4}Z" fill="#fff" opacity="${.5+rnd()*.5}"/>`;}}
  _s2.set(key,d);return d;
};
swordSVG=(L,cls='',di=state.weaponIndex)=>`<svg class="${cls}" viewBox="0 0 200 440" role="img" aria-label="+${L} 검">${swordMarkup(L,di)}</svg>`;
if(window.__dbg)Object.assign(window.__dbg,{swordMarkup:(L,i)=>swordMarkup(L,i),swordDesign});

// ---- collection cards: show each sword's own image (at the level you reached with it)
{const prev=weaponPanel;
 weaponPanel=function(...a){const r=prev.apply(this,a);
   document.querySelectorAll('#panel-content [data-sword-card]').forEach(c=>{const i=+c.dataset.swordCard,lv=(state.weaponLevels?.[weaponTypes[i]?.name])||0,owned=state.ownedWeapons.includes(weaponTypes[i]?.name);
     if(c.querySelector('.sw-ico'))return;const d=document.createElement('div');d.className='sw-ico'+(owned?'':' dim');d.innerHTML=swordSVG(lv,'',i);c.prepend(d);});
   return r;};}


// =====================================================================================
// v1.4 — PER-SWORD MASTERY SKILL UNLOCKS
// Enhancement evolves the sword only. Q/E/R unlock independently through that sword's mastery.
// =====================================================================================
state.weaponMastery ??= {};
for (const w of weaponTypes) state.weaponMastery[w.name] ??= 0;
const SWORD_SKILL_THRESHOLDS = { q: 15, e: 35, r: 60 };
const SWORD_SKILL_ORDER = ['q', 'e', 'r'];
function currentSwordMastery(){
  state.weaponMastery ??= {};
  state.weaponMastery[state.weaponName] ??= 0;
  return state.weaponMastery[state.weaponName];
}
function swordSkillId(slot){
  const slotIndex=SWORD_SKILL_ORDER.indexOf(slot);
  return ((state.weaponIndex*3+Math.max(0,slotIndex))%skillList.length)+1;
}
function swordSkillName(slot){
  const id=swordSkillId(slot);
  return `${currentWeapon.name} · ${skillList[id-1].name}`;
}

// A kill grants one mastery point to the sword currently equipped at the moment of the kill.
const masteryPrevDamageEnemy = damageEnemy;
damageEnemy = function(e, amount){
  if(!e || e.dead) return masteryPrevDamageEnemy(e, amount);
  const wasAlive=!e.dead;
  const result=masteryPrevDamageEnemy.apply(this, arguments);
  if(wasAlive && e.dead){
    state.weaponMastery ??= {};
    state.weaponMastery[state.weaponName]=(state.weaponMastery[state.weaponName]||0)+1;
    save();
    if($('panel-backdrop') && !$('panel-backdrop').classList.contains('hidden') && $('panel-content')?.querySelector('.sword-mastery-panel')) skillPanel();
  }
  return result;
};

// The skill book now displays only the current sword's three mastery-gated abilities.
skillPanel = function(){
  const c=$('panel-content');
  const mastery=currentSwordMastery();
  const next=SWORD_SKILL_ORDER.find(k=>mastery<SWORD_SKILL_THRESHOLDS[k]);
  const nextGoal=next?SWORD_SKILL_THRESHOLDS[next]:60;
  const progress=next?Math.min(100,mastery/nextGoal*100):100;
  const cards=SWORD_SKILL_ORDER.map(key=>{
    const need=SWORD_SKILL_THRESHOLDS[key], unlocked=mastery>=need, id=swordSkillId(key), sk=skillList[id-1];
    const title= `${currentWeapon.name} · ${sk.name}`;
    const desc=key==='q'?'기본 전투 기술':key==='e'?'강화 전투 기술':'검의 궁극 기술';
    return `<div class="item-card ${unlocked?'':'locked'}"><h3>${key.toUpperCase()} · ${key==='r'?'궁극기':'스킬'}</h3><p><b>${title}</b></p><p>${desc}</p><div class="rowline"><span>해금 조건</span><b>숙련도 ${need}</b></div><div class="rowline"><span>상태</span><b>${unlocked?'해금 완료':`잠김 · ${Math.max(0,need-mastery)} 남음`}</b></div></div>`;
  }).join('');
  c.innerHTML=`<div class="sword-mastery-panel"><h2>검 숙련도 · 스킬</h2><p class="sub">강화는 검의 외형과 성능을 진화시키고, 스킬은 각 검을 사용해 쌓은 숙련도로 해금됩니다.</p><div class="item-card"><h3>${currentWeapon.name} · +${state.weaponLevel}</h3><div class="rowline"><span>현재 검 숙련도</span><b>${mastery}</b></div><div class="bar" style="width:100%;margin:8px 0"><i style="width:${progress}%"></i></div><small>현재 장착한 검으로 몬스터를 처치하면 숙련도가 1 증가합니다. 다른 검의 숙련도에는 영향을 주지 않습니다.</small></div><div class="panel-grid">${cards}</div></div>`;
};

// Q/E/R invoke the current sword's own mapped abilities after its mastery requirement is met.
const masteryPrevUseSkill=useSkill;
useSkill=function(key){
  if(!SWORD_SKILL_ORDER.includes(key)) return masteryPrevUseSkill.apply(this,arguments);
  if(!state.started) return;
  const mastery=currentSwordMastery(),need=SWORD_SKILL_THRESHOLDS[key];
  if(mastery<need){
    toast(`${currentWeapon.name} 숙련도 ${need} 달성 시 ${key.toUpperCase()} ${key==='r'?'궁극기':'스킬'}가 해금됩니다. (현재 ${mastery}/${need})`);
    audio.sfx('error');
    return;
  }
  const oldBest=state.bestEnhancement||0;
  state.equippedSkills ??= {q:1,e:2,r:3};
  state.equippedSkills[key]=swordSkillId(key);
  // The legacy skill executor checks bestEnhancement; temporarily bypass that obsolete gate.
  state.bestEnhancement=100;
  try{ masteryPrevUseSkill.call(this,key); }
  finally{ state.bestEnhancement=oldBest; save(); }
};

// Show each owned sword's own mastery in the collection list as well.
{
  const masteryPrevWeaponPanel=weaponPanel;
  weaponPanel=function(...args){
    const result=masteryPrevWeaponPanel.apply(this,args);
    document.querySelectorAll('#panel-content [data-sword-card]').forEach(card=>{
      if(card.querySelector('.mastery-meta')) return;
      const i=Number(card.dataset.swordCard),name=weaponTypes[i]?.name;
      if(!name || !state.ownedWeapons.includes(name)) return;
      const p=document.createElement('p');p.className='mastery-meta';
      p.textContent=`검 숙련도 ${state.weaponMastery?.[name]||0} · Q 15 / E 35 / R 60`;
      card.appendChild(p);
    });
    return result;
  };
}


// =====================================================================================
// v1.9 — MONSTER CODEX, ACCESSORIES, ENDLESS DUNGEON & ACHIEVEMENTS
// =====================================================================================
state.monsterBook ??= {};
state.accessoryBag ??= [];
state.accessorySlots ??= {ring:null, necklace:null, bracelet:null};
state.endless ??= {active:false, floor:0, remaining:0, best:0, zone:'forest'};
state.achievementFlags ??= {};
state.endlessRewardClaimed ??= 0;

const ACCESSORIES = [
  {id:'ring_power',name:'용맹의 반지',slot:'ring',rarity:'희귀',desc:'공격 피해 +8%',damage:0.08,def:0},
  {id:'ring_crit',name:'정밀의 반지',slot:'ring',rarity:'영웅',desc:'공격 피해 +12%',damage:0.12,def:0},
  {id:'neck_guard',name:'수호자의 목걸이',slot:'necklace',rarity:'희귀',desc:'받는 피해 -10%',damage:0,def:0.10},
  {id:'neck_ancient',name:'고대 군주의 목걸이',slot:'necklace',rarity:'전설',desc:'공격 피해 +10%, 받는 피해 -8%',damage:0.10,def:0.08},
  {id:'bracelet_vital',name:'생명의 팔찌',slot:'bracelet',rarity:'희귀',desc:'최대 체력 +20',damage:0,def:0,hp:20},
  {id:'bracelet_void',name:'공허의 팔찌',slot:'bracelet',rarity:'전설',desc:'공격 피해 +15%',damage:0.15,def:0}
];
function accessoryById(id){return ACCESSORIES.find(a=>a.id===id);}
function accessoryTotals(){
  const equipped=Object.values(state.accessorySlots||{}).map(accessoryById).filter(Boolean);
  return {damage:equipped.reduce((n,a)=>n+(a.damage||0),0),def:equipped.reduce((n,a)=>n+(a.def||0),0),hp:equipped.reduce((n,a)=>n+(a.hp||0),0)};
}
function accessoryPanel(){
  const c=$('panel-content'),slots=[['ring','반지'],['necklace','목걸이'],['bracelet','팔찌']];
  const owned=state.accessoryBag||[];
  c.innerHTML=`<h2>장신구</h2><p class="sub">몬스터와 보스에게서 장신구를 획득하고 슬롯에 장착하세요.</p>
  <div class="panel-grid">${slots.map(([k,label])=>{const a=accessoryById(state.accessorySlots[k]);return `<div class="item-card"><h3>${label}</h3><b>${a?a.name:'비어 있음'}</b><p>${a?a.desc:'장신구를 장착할 수 있습니다.'}</p><button data-acc-unequip="${k}" ${a?'':'disabled'}>해제</button></div>`}).join('')}</div>
  <div class="item-card"><h3>장착 효과</h3><div class="rowline"><span>공격 피해 증가</span><b>+${Math.round(accessoryTotals().damage*100)}%</b></div><div class="rowline"><span>피해 감소</span><b>${Math.round(accessoryTotals().def*100)}%</b></div><div class="rowline"><span>추가 최대 체력</span><b>+${accessoryTotals().hp}</b></div></div>
  <h3>보유 장신구 (${owned.length})</h3><div class="panel-grid">${owned.length?owned.map((id,i)=>{const a=accessoryById(id);return a?`<div class="item-card"><small>${a.rarity} · ${a.slot==='ring'?'반지':a.slot==='necklace'?'목걸이':'팔찌'}</small><h3>${a.name}</h3><p>${a.desc}</p><button data-acc-equip="${i}">장착</button></div>`:''}).join(''):'<p class="sub">아직 획득한 장신구가 없습니다. 정예 몬스터와 보스를 사냥해 보세요.</p>'}</div>`;
  c.querySelectorAll('[data-acc-equip]').forEach(b=>b.onclick=()=>{const a=accessoryById(state.accessoryBag[Number(b.dataset.accEquip)]);if(!a)return;state.accessorySlots[a.slot]=a.id;save();accessoryPanel();toast(`${a.name} 장착 완료`);});
  c.querySelectorAll('[data-acc-unequip]').forEach(b=>b.onclick=()=>{state.accessorySlots[b.dataset.accUnequip]=null;save();accessoryPanel();});
}
function monsterCodexPanel(){
  const c=$('panel-content'), rows=Object.entries(state.monsterBook||{}), totalKnown=rows.length;
  c.innerHTML=`<h2>몬스터 도감</h2><p class="sub">직접 처치한 몬스터가 기록됩니다. 발견 ${totalKnown}종</p>
  <div class="item-card"><h3>도감 진행도</h3><div class="rowline"><span>등록 몬스터</span><b>${totalKnown}종</b></div><div class="rowline"><span>총 처치 수</span><b>${rows.reduce((n,[,v])=>n+(v.kills||0),0)}회</b></div></div>
  <div class="panel-grid">${rows.length?rows.sort((a,b)=>a[1].name.localeCompare(b[1].name,'ko')).map(([id,v])=>`<div class="item-card"><small>${v.boss?'보스':v.elite?'정예':'일반'} · ${v.zoneName||'미확인 지역'}</small><h3>${v.name}</h3><div class="rowline"><span>처치 횟수</span><b>${v.kills}</b></div><p>${v.boss?'강력한 지역의 지배자':v.elite?'희귀하게 출현하는 강력한 개체':'탐험 중 만날 수 있는 몬스터'}</p></div>`).join(''):'<p class="sub">아직 발견한 몬스터가 없습니다. 필드에서 몬스터를 처치해 보세요.</p>'}</div>`;
}
function achievementValue(){return 0;}
function checkAchievements(){achClock=0;}
function achievementPanel(){questPanel();}
function spawnEndlessWave(){
  const en=state.endless;if(!en.active)return;
  if(en.floor%5===0 && typeof spawnZoneBoss==='function' && !boss){
    en.remaining=1;spawnZoneBoss(en.zone);if(boss)boss.endlessFloor=en.floor;
    toast(`무한 던전 ${en.floor}층 · 층 보스 등장`);return;
  }
  const z=ZONES[en.zone]||ZONES.forest,defs=DEFS_BY_ZONE[en.zone]||DEFS_BY_ZONE.forest;
  en.remaining=Math.min(3+Math.floor(en.floor/2),8);
  for(let i=0;i<en.remaining;i++){
    const a=Math.random()*Math.PI*2,r=7+Math.random()*5;
    const def=defs[Math.floor(Math.random()*defs.length)];
    const e=spawnMonsterAt(player.position.x+Math.cos(a)*r,player.position.z+Math.sin(a)*r,def.id);
    if(e&&!e.dummy){const scale=1+Math.max(0,en.floor-1)*.13;e.hp=Math.round(e.hp*scale);e.maxHp=e.hp;e.attack=Math.round(e.attack*scale);e.endlessFloor=en.floor;e.goldR=e.goldR.map(v=>Math.round(v*scale));}
  }
  toast(`무한 던전 ${en.floor}층 · 몬스터 ${en.remaining}마리 출현`);
}
function endlessPanel(){
  const c=$('panel-content'),en=state.endless;
  c.innerHTML=`<h2>무한 던전</h2><p class="sub">층이 올라갈수록 몬스터가 강해집니다. 전투를 계속해 최고 기록을 갱신하세요.</p>
  <div class="item-card"><div class="rowline"><span>현재 층</span><b>${en.active?en.floor+'층':'입장 전'}</b></div><div class="rowline"><span>최고 기록</span><b>${en.best||0}층</b></div><div class="rowline"><span>진행 상태</span><b>${en.active?'도전 중':'대기 중'}</b></div></div>
  <p>5층마다 강력한 보스가 등장합니다. 층을 클리어하면 골드와 재료를 획득합니다.</p>
  <button class="primary" id="endless-start" ${en.active?'disabled':''}>도전 시작</button> <button id="endless-exit" ${en.active?'':'disabled'}>도전 포기</button>`;
  c.querySelector('#endless-start')?.addEventListener('click',()=>{if(!state.started){toast('먼저 모험을 시작하세요.');return;}if(state.dungeonActive||currentRoom){toast('현재 장소에서는 무한 던전에 입장할 수 없습니다.');return;}en.active=true;en.floor=Math.max(1,(en.best||0)+1);en.zone=zoneAt(player.position.x,player.position.z)||'forest';if(en.zone==='town')en.zone='forest';en.remaining=0;save();spawnEndlessWave();endlessPanel();});
  c.querySelector('#endless-exit')?.addEventListener('click',()=>{en.active=false;en.remaining=0;save();endlessPanel();toast('무한 던전 도전을 종료했습니다.');});
}
function registerMonsterKill(e){
  state.monsterBook??={};const id=e.id||e.name||'unknown',old=state.monsterBook[id]||{name:e.name||'알 수 없는 몬스터',kills:0,boss:!!e.boss,elite:!!e.elite,zone:e.zone||'forest',zoneName:ZONES[e.zone]?.name||'미확인 지역'};
  old.kills++;old.boss=old.boss||!!e.boss;old.elite=old.elite||!!e.elite;state.monsterBook[id]=old;
  if(Math.random()<(e.boss?.65:e.elite?.12:.018)){
    const candidates=ACCESSORIES.filter(a=>!state.accessoryBag.includes(a.id));
    if(candidates.length){const a=candidates[Math.floor(Math.random()*candidates.length)];state.accessoryBag.push(a.id);toast(`장신구 획득: ${a.name}`);audio.sfx('chest');}
  }
  if(!e.boss&&state.endless?.active&&e.endlessFloor){state.endless.remaining=Math.max(0,state.endless.remaining-1);if(state.endless.remaining===0){const en=state.endless;en.best=Math.max(en.best,en.floor);state.gold+=Math.round(120+en.floor*45);addItem('마력 결정',Math.max(1,Math.floor(en.floor/3)));if(en.floor%5===0){addItem('빛나는 파편',1+Math.floor(en.floor/5));}en.floor++;checkAchievements();save();setTimeout(()=>{if(en.active)spawnEndlessWave();},1300);}}
  checkAchievements();save();
}
const v19PrevEnemyKilled=onEnemyKilled;
onEnemyKilled=function(e){v19PrevEnemyKilled(e);if(!e?.boss)registerMonsterKill(e);};
const v19PrevBossKilled=onBossKilled;
onBossKilled=function(e){v19PrevBossKilled(e);registerMonsterKill(e);if(state.endless?.active&&e.endlessFloor){state.endless.remaining=0;state.endless.best=Math.max(state.endless.best,state.endless.floor);state.endless.floor++;checkAchievements();save();setTimeout(()=>{if(state.endless.active)spawnEndlessWave();},1400);}};
const v19PrevDamageEnemy=damageEnemy;
damageEnemy=function(e,amount){const t=accessoryTotals();return v19PrevDamageEnemy.call(this,e,Math.round(amount*(1+t.damage)));};
const v19PrevHurtPlayer=hurtPlayer;
hurtPlayer=function(raw,label){const t=accessoryTotals();return v19PrevHurtPlayer.call(this,Math.round(raw*(1-t.def)),label);};
const v19PrevOpenPanel=openPanel;
openPanel=function(name){
  if(name==='monsterbook'){monsterCodexPanel();$('panel-backdrop').classList.remove('hidden');return;}
  if(name==='accessories'){accessoryPanel();$('panel-backdrop').classList.remove('hidden');return;}
  if(name==='endless'){endlessPanel();$('panel-backdrop').classList.remove('hidden');return;}
  if(name==='achievements'){achievementPanel();$('panel-backdrop').classList.remove('hidden');return;}
  return v19PrevOpenPanel(name);
};
addNavButton('몬스터 도감','monsterbook');
addNavButton('장신구','accessories');
addNavButton('무한 던전','endless');
addNavButton('업적','achievements');


// ===== v1.9.2 safety net: one failing tick must not freeze or blank the screen =====
{
  const innerAnimate=animate;
  let errFrames=0;
  animate=function(now){
    try{innerAnimate(now);}
    catch(err){
      errFrames++;
      window.__reportError?.(err);
      try{renderer.render(scene,camera);}catch(e2){}
    }
  };
}

window.__gameBooted=true;

if(window.__dbg)Object.assign(window.__dbg,{attack:(...a)=>attack(...a)});


// =====================================================================================
// v2.0 — BIOME EXPANSION: 2 new zones in the main world (desert NE, poison swamp SW)
//        + 3 portal worlds (ancient temple, sky island, abyss) reached through the town gate
// =====================================================================================
const PORTAL_X0=640,PORTAL_X1=760,PORTAL_HALF=60;
const PORTAL_WORLDS=[
  {key:'temple',cz:-300,lv:40,label:'고대 신전'},
  {key:'sky',   cz:0,   lv:45,label:'천공의 섬'},
  {key:'abyss', cz:300, lv:50,label:'심연'}
];
const PORTAL_LV=Object.fromEntries(PORTAL_WORLDS.map(w=>[w.key,w.lv]));
const inPortalWorld=x=>x>500;
function portalCenterZ(z){return z<-150?-300:z>150?300:0;}
function boundsAt(x,z){
  if(inPortalWorld(x)){const c=portalCenterZ(z);return {x0:PORTAL_X0,x1:PORTAL_X1,z0:c-PORTAL_HALF,z1:c+PORTAL_HALF};}
  return {...FIELD_BOUNDS};
}
function clampWorldXZ(x,z,pad=0){const b=boundsAt(x,z);return [THREE.MathUtils.clamp(x,b.x0-pad,b.x1+pad),THREE.MathUtils.clamp(z,b.z0-pad,b.z1+pad)];}
function inPlayableWorld(x,z){const b=boundsAt(x,z);return x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1;}
const syncBounds=()=>{if(currentRoom)return;const b=boundsAt(player.position.x,player.position.z);for(const k in b)if(walkBounds[k]!==b[k]){Object.assign(walkBounds,b);break;}};

Object.assign(ZONES,{
  desert:{key:'desert',name:'타오르는 사막',  lv:30,tier:6, bg:0xe2c48a,ground:0xd9b873,amb:{color:0xf6e2a8,vy:.1,sway:1.8,size:.18},  track:'desert',center:[105,-105],accent:0xffc861},
  swamp: {key:'swamp', name:'독안개 늪',      lv:35,tier:7, bg:0x45604a,ground:0x2f4a35,amb:{color:0xa6ff8a,vy:.3,sway:.5,size:.2},   track:'swamp', center:[-105,105],accent:0x8aff6a},
  temple:{key:'temple',name:'고대 신전 [차원]',lv:40,tier:8, bg:0x5c4f6e,ground:0x5a5144,amb:{color:0xffd98a,vy:.15,sway:.7,size:.17}, track:'temple',center:[700,-300],accent:0xffc15a},
  sky:   {key:'sky',   name:'천공의 섬 [차원]',lv:45,tier:9, bg:0xaed8ff,ground:0xdcecff,amb:{color:0xffffff,vy:.25,sway:1.6,size:.22}, track:'sky',   center:[700,0],   accent:0xfff0a0},
  abyss: {key:'abyss', name:'심연 [차원]',    lv:50,tier:10,bg:0x1a0f2e,ground:0x150b22,amb:{color:0xc77dff,vy:-.4,sway:.4,size:.2},   track:'abyss', center:[700,300], accent:0xb04dff}
});
const baseZoneAtV2=zoneAt;
zoneAt=function(x,z){
  if(inPortalWorld(x))return ZONES[z<-150?'temple':z>150?'abyss':'sky'];
  if(x>60&&z<-60)return ZONES.desert;
  if(x<-60&&z>60)return ZONES.swamp;
  return baseZoneAtV2(x,z);
};

MONSTER_DEFS.push(
  {id:'sandscorp',name:'모래 전갈',zone:'desert',shape:'beast',color:0xd9a95a,size:1.25,hp:1500,dmg:85,spd:3.6,aggro:16,rng:2.0,cd:1.3,xp:1100,gold:[700,1000],w:4},
  {id:'sandgolem',name:'사암 골렘',zone:'desert',shape:'golem',color:0xcf9b5a,size:1.65,hp:3200,dmg:110,spd:1.2,aggro:11,rng:2.8,cd:2.4,xp:1900,gold:[1100,1600],w:2},
  {id:'mirage',name:'신기루 정령',zone:'desert',shape:'wisp',color:0xffd27a,size:1.2,hp:1400,dmg:95,spd:2.0,aggro:17,rng:11,cd:2.0,xp:1500,gold:[900,1300],ranged:true,w:3},
  {id:'toxslime',name:'독 슬라임',zone:'swamp',shape:'blob',color:0x7bd34a,size:1.5,hp:2200,dmg:100,spd:2.3,aggro:15,rng:2.0,cd:1.5,xp:1800,gold:[1200,1700],w:4},
  {id:'swampbat',name:'늪 박쥐',zone:'swamp',shape:'bat',color:0x6aa86a,size:1.2,hp:2000,dmg:115,spd:4.0,aggro:17,rng:1.8,cd:1.2,xp:2100,gold:[1400,2000],w:3},
  {id:'toxshaman',name:'독술사',zone:'swamp',shape:'humanoid',color:0x9be07a,size:1.2,hp:2100,dmg:125,spd:2.0,aggro:17,rng:11,cd:2.0,xp:2600,gold:[1600,2300],ranged:true,w:3},
  {id:'templeguard',name:'신전 수호병',zone:'temple',shape:'humanoid',color:0xe8c97a,size:1.3,hp:3800,dmg:140,spd:2.6,aggro:16,rng:2.0,cd:1.5,xp:3200,gold:[2000,2800],w:4},
  {id:'ancientspirit',name:'고대 혼령',zone:'temple',shape:'wisp',color:0xc9b6ff,size:1.3,hp:3300,dmg:150,spd:2.0,aggro:17,rng:11,cd:2.0,xp:3800,gold:[2400,3300],ranged:true,w:3},
  {id:'goldstatue',name:'황금 석상',zone:'temple',shape:'golem',color:0xf0c040,size:1.8,hp:7500,dmg:185,spd:1.1,aggro:11,rng:3.0,cd:2.4,xp:5200,gold:[3600,4800],w:2},
  {id:'wyvern',name:'구름 와이번',zone:'sky',shape:'bat',color:0xbfe3ff,size:1.5,hp:5500,dmg:180,spd:4.1,aggro:18,rng:2.2,cd:1.2,xp:6000,gold:[4200,5600],w:4},
  {id:'stormspirit',name:'폭풍 정령',zone:'sky',shape:'wisp',color:0xfff08a,size:1.4,hp:5200,dmg:195,spd:2.1,aggro:18,rng:12,cd:2.0,xp:6800,gold:[4800,6400],ranged:true,w:3},
  {id:'thunderhawk',name:'천둥 매',zone:'sky',shape:'beast',color:0x9ad0ff,size:1.5,hp:6500,dmg:205,spd:4.0,aggro:18,rng:2.2,cd:1.3,xp:7600,gold:[5400,7200],w:3},
  {id:'abyssooze',name:'심연 점액',zone:'abyss',shape:'blob',color:0x7a3cc8,size:1.8,hp:9000,dmg:240,spd:2.4,aggro:15,rng:2.2,cd:1.5,xp:11000,gold:[7000,9500],w:4},
  {id:'voidpriest',name:'공허 사제',zone:'abyss',shape:'humanoid',color:0xd04dff,size:1.35,hp:8500,dmg:265,spd:2.1,aggro:18,rng:12,cd:2.0,xp:13000,gold:[8500,11500],ranged:true,w:3},
  {id:'abysshound',name:'심연 사냥개',zone:'abyss',shape:'beast',color:0x3a1f6e,size:1.55,hp:10500,dmg:285,spd:4.2,aggro:18,rng:2.3,cd:1.2,xp:15000,gold:[10000,13500],w:3}
);
for(const d of MONSTER_DEFS){DEF_BY_ID[d.id]=d;}
for(const k of ['desert','swamp','temple','sky','abyss'])DEFS_BY_ZONE[k]=MONSTER_DEFS.filter(d=>d.zone===k);

Object.assign(ZONE_BOSSES,{
  desert:{id:'zb_desert',name:'모래 폭군 세크메트',zone:'desert',shape:'beast',color:0xffc030,size:3.0,hp:45000,melee:110,xp:30000,gold:[14000,20000],arena:[105,-105],spd:2.2},
  swamp: {id:'zb_swamp', name:'독안개의 여왕 히드라',zone:'swamp',shape:'blob',color:0x7bff4a,size:3.2,hp:70000,melee:135,xp:48000,gold:[20000,30000],arena:[-105,105],spd:1.9},
  temple:{id:'zb_temple',name:'고대의 수호자 아누비스',zone:'temple',shape:'humanoid',color:0xffd060,size:3.1,hp:110000,melee:165,xp:75000,gold:[30000,44000],arena:[725,-300],spd:2.3},
  sky:   {id:'zb_sky',   name:'폭풍의 군주 제피로스',zone:'sky',shape:'wisp',color:0xffffa0,size:3.3,hp:170000,melee:200,xp:120000,gold:[44000,64000],arena:[725,0],spd:2.4},
  abyss: {id:'zb_abyss', name:'심연의 군주 바르카',zone:'abyss',shape:'golem',color:0xb04dff,size:3.6,hp:260000,melee:250,xp:200000,gold:[70000,100000],arena:[725,300],spd:2.2}
});
DUNGEON_THEMES.push(
  {name:'모래 폭풍 유적',zone:'desert',lv:30,desc:'전갈과 사암 골렘이 지키는 모래 속 유적'},
  {name:'독안개 동굴',  zone:'swamp', lv:35,desc:'독 슬라임과 독술사가 숨어 있는 늪의 동굴'},
  {name:'신전 지하 성소',zone:'temple',lv:40,desc:'황금 석상과 혼령이 지키는 성소'},
  {name:'구름 위 궁전',  zone:'sky',   lv:45,desc:'와이번과 폭풍 정령이 날뛰는 천공의 궁전'},
  {name:'공허의 심장',  zone:'abyss', lv:50,desc:'심연의 사제와 사냥개가 기다리는 최종 던전'}
);
Object.assign(TRAVEL,{desert:[100,-100],swamp:[-100,100],temple:[670,-300],sky:[670,0],abyss:[670,300]});

// ---- scenery -------------------------------------------------------------------------
{ // remove the old ruins/volcano scatter inside the two new corners
  const gset=new Set(Object.values(G));
  for(const o of [...scene.children]){if(o.geometry&&gset.has(o.geometry)){const x=o.position.x,z=o.position.z;if((x>58&&z<-58)||(x<-58&&z>58))scene.remove(o);}}
  const slab=(cx,cz,w,d,c)=>{const m=zoneSlab(cx,cz,w,d,c);m.position.y=.027;return m;};
  slab(104,-104,88,88,ZONES.desert.ground);slab(-104,104,88,88,ZONES.swamp.ground);
  const flat=(geo,mat,x,y,z,sx,sz)=>{const m=new THREE.Mesh(geo,mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.scale.set(sx,sz,1);scene.add(m);return m;};
  // desert
  {const sand=M(0xe3c27c),sand2=M(0xc99f58),cac=M(0x4f8a45),stone=M(0xa77f4a),obe=M(0xc2a26b);
   for(let i=0;i<10;i++){const [x,z]=inRect(66,146,-146,-66);prop(G.sphere,i%2?sand:sand2,x,0,z,22+wrand()*18,3.5+wrand()*3,16+wrand()*12,wrand()*3);}
   for(let i=0;i<34;i++){const [x,z]=inRect(66,146,-146,-66);const s=.8+wrand()*.9;prop(G.pillar,cac,x,1.4*s,z,.42*s,.9*s,.42*s);prop(G.sphere,cac,x,2.9*s,z,2.2*s,2.2*s,2.2*s);
     if(wrand()<.6)prop(G.pillar,cac,x+.5*s,1.8*s,z,.26*s,.35*s,.26*s);}
   for(let i=0;i<26;i++){const [x,z]=inRect(66,146,-146,-66);const s=.7+wrand()*1.4;prop(G.rock,stone,x,.4*s,z,s*1.3,s*.8,s,wrand()*6);}
   for(let i=0;i<7;i++){const [x,z]=inRect(70,142,-142,-70);const h=1.3+wrand()*1.2;prop(G.pillar,obe,x,1.6*h,z,1.1,h,1.1);prop(G.oct,E(0xffc861,.6),x,3.4*h+.4,z,.7,1.1,.7);}}
  // swamp
  {const bark=M(0x3b3326),dead=M(0x4a4a3a),pool=new THREE.MeshStandardMaterial({color:0x1f5a3a,emissive:0x0f6a3a,emissiveIntensity:.35,roughness:.2,transparent:true,opacity:.85}),
        cap=[E(0x8aff6a,.8),E(0xc86aff,.8),E(0x6affd0,.8)],stem=M(0xd8d4b8);
   for(let i=0;i<14;i++){const [x,z]=inRect(-146,-66,66,146);const s=2.5+wrand()*5;flat(G.disc,pool,x,.04,z,s,s);}
   for(let i=0;i<34;i++){const [x,z]=inRect(-146,-66,66,146);const s=.8+wrand()*1.1;prop(G.trunk,bark,x,1.8*s,z,2.2*s,2.6*s,2.2*s);
     const b=prop(G.trunk,dead,x+.3*s,3.4*s,z,1.4*s,1.4*s,1.4*s);b.rotation.z=.9;const c2=prop(G.trunk,dead,x-.3*s,3.0*s,z,1.2*s,1.2*s,1.2*s);c2.rotation.z=-.8;}
   for(let i=0;i<36;i++){const [x,z]=inRect(-146,-66,66,146);const s=.8+wrand()*1.4;prop(G.trunk,stem,x,.5*s,z,s*.9,s*.7,s*.9);prop(G.sphere,cap[i%3],x,1.1*s,z,3.2*s,1.7*s,3.2*s);}
   for(let i=0;i<14;i++){const [x,z]=inRect(-146,-66,66,146);const s=.8+wrand()*1;prop(G.rock,M(0x3d4a40),x,.4*s,z,s*1.2,s*.8,s,wrand()*6);}}
}
{ // portal worlds
  const frame=(cx,cz,c)=>{const mat=E(c,1.0),L=PORTAL_X1-PORTAL_X0,W=2*PORTAL_HALF;
    prop(G.box,mat,cx,.15,cz-PORTAL_HALF,L,.3,.7);prop(G.box,mat,cx,.15,cz+PORTAL_HALF,L,.3,.7);
    prop(G.box,mat,PORTAL_X0,.15,cz,.7,.3,W);prop(G.box,mat,PORTAL_X1,.15,cz,.7,.3,W);};
  const mkSlab=(w)=>{const c=(PORTAL_X0+PORTAL_X1)/2;const m=zoneSlab(c,w.cz,2*PORTAL_HALF+16,2*PORTAL_HALF+16,ZONES[w.key].ground);m.position.y=.02;return m;};
  for(const w of PORTAL_WORLDS)mkSlab(w);
  const cx=(PORTAL_X0+PORTAL_X1)/2,rnd=(cz)=>[wr(PORTAL_X0+6,PORTAL_X1-6),wr(cz-PORTAL_HALF+6,cz+PORTAL_HALF-6)];
  // ancient temple
  {const cz=-300,stone=M(0x8a7d66),dark=M(0x4a4235),gold=E(0xffc15a,.9),fire=E(0xff8a2a,1.6);frame(cx,cz,0xffc15a);
   for(let r=0;r<4;r++)for(let i=0;i<7;i++){const x=PORTAL_X0+16+i*14,z=cz-36+r*24;if(Math.hypot(x-(PORTAL_X0+30),z-cz)<8)continue;
     const h=.8+wrand()*.7;const p=prop(G.pillar,stone,x,1.6*h*1.6,z,1.5,h*1.6,1.5);if(wrand()<.25)p.rotation.z=.2;if(wrand()<.5){prop(G.box,dark,x,3.4*h*1.6,z,2.6,.6,2.6);prop(G.sphere,fire,x,3.95*h*1.6,z,1.6,1.6,1.6);}}
   for(let i=0;i<20;i++){const [x,z]=rnd(cz);const s=.8+wrand()*1.2;prop(G.box,i%3?dark:stone,x,.4*s,z,s*1.6,s*.8,s*1.2,wrand()*3);}
   for(let i=0;i<8;i++){const [x,z]=rnd(cz);prop(G.oct,gold,x,1.2,z,.9,1.6,.9,wrand()*6);}}
  // sky island
  {const cz=0,cloud=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xcfe6ff,emissiveIntensity:.5,roughness:1}),gold=E(0xffe28a,.8),cry=E(0x9fe3ff,1.0);frame(cx,cz,0xfff0a0);
   for(let i=0;i<22;i++){const [x,z]=rnd(cz);prop(G.sphere,cloud,x,.2+wrand()*.8,z,14+wrand()*14,3+wrand()*3,10+wrand()*10,wrand()*3);}
   for(let i=0;i<14;i++){const [x,z]=rnd(cz);const h=1+wrand()*1.2;prop(G.pillar,gold,x,1.6*h,z,.8,h,.8);prop(G.oct,cry,x,3.5*h+.8,z,.8,1.3,.8,wrand()*6);}
   for(let i=0;i<10;i++){const [x,z]=rnd(cz);const t=new THREE.Mesh(new THREE.TorusGeometry(2.2,.18,8,24),gold);t.position.set(x,2.6+wrand()*2,z);t.rotation.y=wrand()*3;scene.add(t);}}
  // abyss
  {const cz=300,rock=M(0x241638),crys=E(0x9a4dff,1.2),orb=E(0xff4d9a,1.4),crack=E(0xc03cff,1.2);frame(cx,cz,0xb04dff);
   for(let i=0;i<24;i++){const [x,z]=rnd(cz);const s=.9+wrand()*1.6;prop(G.rock,rock,x,.5*s,z,s*1.4,s*1.1,s,wrand()*6);}
   for(let i=0;i<26;i++){const [x,z]=rnd(cz);const s=.8+wrand()*1.8;prop(G.oct,crys,x,.6*s*2,z,s*.6,s*2.6,s*.6,wrand()*6);}
   for(let i=0;i<14;i++){const [x,z]=rnd(cz);prop(G.sphere,orb,x,2.5+wrand()*3,z,2,2,2);}
   for(let i=0;i<22;i++){const [x,z]=rnd(cz);prop(G.box,crack,x,.05,z,.35,.08,3+wrand()*6,wrand()*3.1);}}
}

// ---- gates: town gate (to the portal worlds) and a return portal inside each world ----
function makePortalMesh(x,z,color){
  const g=new THREE.Group();g.position.set(x,0,z);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.7,.2,10,36),new THREE.MeshStandardMaterial({color,metalness:.6,roughness:.2,emissive:color,emissiveIntensity:1.2}));
  ring.position.y=2;ring.scale.set(1,1.3,1);g.add(ring);
  const core=new THREE.Mesh(new THREE.CircleGeometry(1.5,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5,side:THREE.DoubleSide}));
  core.position.y=2;core.scale.set(1,1.3,1);g.add(core);
  for(const sx of [-2.2,2.2]){const p=new THREE.Mesh(G.pillar,new THREE.MeshStandardMaterial({color:0x6b6678,roughness:.8}));p.position.set(sx,1.6,0);g.add(p);}
  scene.add(g);return {g,ring,core};
}
const GATE_POS=new THREE.Vector3(-11,0,9);
const gateMesh=makePortalMesh(GATE_POS.x,GATE_POS.z,0x7fe8ff);
const RETURN_POS=PORTAL_WORLDS.map(w=>new THREE.Vector3(PORTAL_X0+16,0,w.cz));
const returnMeshes=PORTAL_WORLDS.map((w,i)=>makePortalMesh(RETURN_POS[i].x,RETURN_POS[i].z,ZONES[w.key].accent));
const nearGate=()=>!currentRoom&&!state.dungeonActive&&player.position.x<500&&GATE_POS.distanceTo(player.position)<4.2;
const nearReturn=()=>player.position.x>500&&RETURN_POS.some(p=>p.distanceTo(player.position)<4);

function enterWorld(k){
  const w=PORTAL_WORLDS.find(v=>v.key===k);if(!w)return;
  if(state.dungeonActive){toast('던전 안에서는 이동할 수 없습니다.');return;}
  if(state.level<w.lv){toast(`${w.label}은(는) 레벨 ${w.lv} 이상부터 입장할 수 있습니다.`);return;}
  if(currentRoom)leaveRoom();
  player.position.set(PORTAL_X0+30,0,w.cz);Object.assign(walkBounds,boundsAt(player.position.x,player.position.z));
  snapCamera();audio.sfx('portal');effect(player.position.clone(),ZONES[k].accent,6);
  $('panel-backdrop').classList.add('hidden');
}
function leaveWorld(){
  player.position.set(GATE_POS.x+2.5,0,GATE_POS.z-2.5);Object.assign(walkBounds,boundsAt(player.position.x,player.position.z));
  snapCamera();audio.sfx('portal');toast('마을로 돌아왔습니다.');
}
function gatePanel(){
  $('panel-backdrop').classList.remove('hidden');
  const cards=PORTAL_WORLDS.map(w=>{const z=ZONES[w.key],bk=ZONE_BOSSES[w.key],ok=state.level>=w.lv,cd=Math.max(0,Math.ceil(((state.zoneBossAt[w.key]||0)-Date.now())/60000));
    return `<div class="item-card"><h3>${z.name.replace(' [차원]','')} <small>권장 Lv.${w.lv}</small></h3><p>보스: ${bk.name}${cd?` · 재출현까지 약 ${cd}분`:''} · 처치 ${state.zoneKills[w.key]||0}</p><button data-enter="${w.key}" class="${ok?'primary':''}" ${ok?'':'disabled'}>${ok?'입장':`Lv.${w.lv} 필요`}</button></div>`;}).join('');
  $('panel-content').innerHTML=`<h2>차원의 관문</h2><p class="sub">다른 차원의 세계로 건너갑니다. 돌아올 때는 각 세계의 귀환 포털(F)이나 귀환(B)을 사용하세요.</p><div class="panel-grid">${cards}</div>`;
  document.querySelectorAll('[data-enter]').forEach(b=>b.onclick=()=>enterWorld(b.dataset.enter));
}
{const prevNear=nearTarget;nearTarget=function(){if(nearGate()||nearReturn())return {type:'gate'};return prevNear();};
 const prevInter=interact;interact=function(){if(isPaused())return;if(nearGate()){gatePanel();audio.sfx('panel_open');return;}if(nearReturn()){leaveWorld();return;}prevInter();};
 const prevUpd=updateInteract;updateInteract=function(){if(nearGate()||nearReturn()){const h=$('interact-hint');h.classList.remove('hidden');h.textContent=nearGate()?'F · 차원의 관문 열기':'F · 마을로 돌아가기';return;}prevUpd();};}

// travelling from the map: level gate for portal worlds, keep bounds in sync
const v2PrevTravel=travelTo;
travelTo=function(zk){
  if(PORTAL_LV[zk]){enterWorld(zk);return;}
  v2PrevTravel(zk);Object.assign(walkBounds,boundsAt(player.position.x,player.position.z));
};
const v2PrevLeaveRoom=leaveRoom;
leaveRoom=function(){v2PrevLeaveRoom();Object.assign(walkBounds,boundsAt(player.position.x,player.position.z));};
const v2PrevTick=tickExpandedWorld;
tickExpandedWorld=function(dt){
  v2PrevTick(dt);syncBounds();
  const t=performance.now()/1000;gateMesh.core.rotation.z=t;returnMeshes.forEach((m,i)=>{m.core.rotation.z=-t*(1+i*.2);});
};

// ---- quests / achievements for the new content ----
STORY.push(
  {id:'s16',name:'모래 폭군',    desc:'사막의 모래 폭군 세크메트를 쓰러뜨리세요.',get:STAT.zb('desert'),goal:1,rw:R(30000,20000,{'빛나는 파편':10})},
  {id:'s17',name:'독안개의 여왕',desc:'독안개 늪의 히드라를 쓰러뜨리세요.',     get:STAT.zb('swamp'), goal:1,rw:R(45000,32000,{'빛나는 파편':12})},
  {id:'s18',name:'차원의 관문',  desc:'마을의 차원의 관문으로 고대 신전을 방문하세요.',get:STAT.visit('temple'),goal:1,rw:R(20000,15000,{'마력 결정':10})},
  {id:'s19',name:'신전의 수호자',desc:'고대의 수호자 아누비스를 쓰러뜨리세요.', get:STAT.zb('temple'),goal:1,rw:R(70000,50000,{'빛나는 파편':15})},
  {id:'s20',name:'하늘 위의 폭풍',desc:'천공의 섬의 제피로스를 쓰러뜨리세요.',  get:STAT.zb('sky'),   goal:1,rw:R(110000,80000,{'빛나는 파편':18})},
  {id:'s21',name:'심연의 끝',    desc:'심연의 군주 바르카를 쓰러뜨리세요.',     get:STAT.zb('abyss'), goal:1,rw:R(200000,150000,{'하락 방지권':10})}
);
[
  ['사막의 정복자','세크메트 처치',STAT.zb('desert'),1,20000],['늪의 구원자','히드라 처치',STAT.zb('swamp'),1,30000],
  ['신전의 도굴꾼','아누비스 처치',STAT.zb('temple'),1,50000],['폭풍을 잠재우다','제피로스 처치',STAT.zb('sky'),1,80000],['심연을 걷는 자','바르카 처치',STAT.zb('abyss'),1,150000],
  ['차원 여행자','차원 세계 3곳 모두 방문',()=>['temple','sky','abyss'].filter(k=>state.zonesVisited.includes(k)).length,3,15000],
  ['사막 사냥꾼','사막에서 몬스터 200마리 처치',STAT.zk('desert'),200,8000],['늪 사냥꾼','독안개 늪에서 몬스터 200마리 처치',STAT.zk('swamp'),200,10000]
].forEach(a=>ACH.push({id:'a'+ACH.length,name:a[0],desc:a[1],get:a[2],goal:a[3],gold:a[4]}));


// a zone boss left far behind (teleport / portal) must not block the other zones' bosses
const v2PrevZoneBosses=tickZoneBosses;
tickZoneBosses=function(dt){
  if(boss&&boss.zoneBoss&&!boss.isDungeon&&!state.dungeonActive&&boss.group.position.distanceTo(player.position)>90)despawnBoss(boss);
  v2PrevZoneBosses(dt);
};

if(window.__dbg)Object.assign(window.__dbg,{enterWorld,leaveWorld,gatePanel,boundsAt,PORTAL_WORLDS,ZONE_BOSSES,MONSTER_DEFS,TRAVEL,walkBounds,zoneAt:(x,z)=>zoneAt(x,z)});


// ===== v2.1 camera rotation: buttons ⟲ ⟳ (hold), keys Z / X, right-mouse drag, C = reset =====
{
  const root=$('game-root');
  const mk=(id,txt,title)=>{const b=document.createElement('button');b.id=id;b.className='cam-btn';b.textContent=txt;b.title=title;b.setAttribute('aria-label',title);root.appendChild(b);return b;};
  const L=mk('cam-left','⟲','카메라 왼쪽 회전 (Z)'),Rb=mk('cam-right','⟳','카메라 오른쪽 회전 (X)');
  const hold=(el,dir)=>{
    const on=e=>{e.preventDefault();e.stopPropagation();camSpin=dir;try{el.setPointerCapture(e.pointerId);}catch(_){}};
    const off=e=>{if(camSpin===dir)camSpin=0;};
    el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off);el.addEventListener('lostpointercapture',off);
  };
  hold(L,-1);hold(Rb,1);
  L.addEventListener('dblclick',()=>{camYaw=0;});Rb.addEventListener('dblclick',()=>{camYaw=0;});
  window.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(document.activeElement?.tagName||''))return;
    if(e.code==='KeyZ')camSpin=-1;else if(e.code==='KeyX')camSpin=1;else if(e.code==='KeyC'&&state.started){camYaw=0;toast('카메라 정면');}});
  window.addEventListener('keyup',e=>{if((e.code==='KeyZ'&&camSpin<0)||(e.code==='KeyX'&&camSpin>0))camSpin=0;});
  window.addEventListener('blur',()=>{camSpin=0;});
  let drag=null;
  renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
  // 터치: 화면을 좌우로 스와이프하면 카메라 회전 · 마우스: 우클릭 드래그
  renderer.domElement.addEventListener('pointerdown',e=>{if((e.pointerType==='mouse'&&e.button===2)||e.pointerType==='touch')drag={id:e.pointerId,x:e.clientX};});
  window.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id){camYaw-=(e.clientX-drag.x)*.008;drag.x=e.clientX;}});
  const endDrag=e=>{if(drag&&e.pointerId===drag.id)drag=null;};
  window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);
}
if(window.__dbg)Object.defineProperty(window.__dbg,'camYaw',{get:()=>camYaw,set:v=>{camYaw=v;},configurable:true});


// =====================================================================================
// v2.3 — STRUCTURES: biome landmarks, gathering sites (materials only exist at the matching
//        place — nothing lies on the ground any more), chests inside structures, nicer town/gates
// =====================================================================================
{
const SG={cyl:new THREE.CylinderGeometry(1,1,1,10),cone:new THREE.ConeGeometry(1,1,8),box:G.box,sph:new THREE.SphereGeometry(1,10,8),oct:new THREE.OctahedronGeometry(1),
  rock:new THREE.DodecahedronGeometry(1,0),tor:new THREE.TorusGeometry(1,.1,6,22),dsc:new THREE.CircleGeometry(1,22),hemi:new THREE.SphereGeometry(1,14,8,0,Math.PI*2,0,Math.PI/2),
  half:new THREE.CylinderGeometry(.3,.3,.9,10,1,false,0,Math.PI)};
const mc={};const MT=(c,e=0)=>{const k=c+':'+e;return mc[k]??=new THREE.MeshStandardMaterial({color:c,roughness:.85,emissive:e?c:0x000000,emissiveIntensity:e||0});};
const GL=(c,i=1.2)=>MT(c,i);
const part=(p,g,m,x,y,z,sx=1,sy=1,sz=1,ry=0,rz=0,rx=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);p.add(o);return o;};
const SITES=[];
const sub=(x,z,ry=0)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);SITES.push(g);return g;};
const ROT=(S,lx,lz)=>[S.position.x+lx*Math.cos(S.rotation.y)+lz*Math.sin(S.rotation.y),S.position.z-lx*Math.sin(S.rotation.y)+lz*Math.cos(S.rotation.y)];

// ---- clear everything that used to lie around: loose resource nodes, open-field chests, old gates and town houses
for(const n of nodes)scene.remove(n.mesh);nodes.length=0;
for(const c of treasureChests)scene.remove(c.group);treasureChests.length=0;
{const gset=new Set(Object.values(G));
 for(const o of [...scene.children]){if(!o.geometry||!gset.has(o.geometry))continue;const x=o.position.x,z=o.position.z,r=Math.hypot(x,z);
   const gate=[[0,-60],[0,60],[-60,0],[60,0]].some(([gx,gz])=>Math.abs(x-gx)<7&&Math.abs(z-gz)<7&&o.position.y>.5&&(o.geometry===G.pillar||o.geometry===G.box||o.geometry===G.oct));
   const house=(o.geometry===G.box||o.geometry===G.cone)&&r>10&&r<14.3&&o.position.y>.5&&o.position.y<3.5;
   if(gate||house)scene.remove(o);}}

// ---- materials & parts
const WOOD=MT(0x6b4a2c),WOOD2=MT(0x4d3520),STONE=MT(0x8a8f98),STONE2=MT(0x5a5f69),DARK=MT(0x16130f),SAND=MT(0xcaa468),IRON=MT(0x3a3f48);
const ice=new THREE.MeshStandardMaterial({color:0xaee8ff,emissive:0x5fb9e8,emissiveIntensity:.35,transparent:true,opacity:.82,roughness:.15});
const torch=(p,x,z,c=0xffa83c,h=1.6)=>{part(p,SG.cyl,WOOD2,x,h/2,z,.07,h,.07);part(p,SG.sph,GL(c,1.8),x,h+.12,z,.17,.24,.17);};
const fenceRun=(p,x0,z0,x1,z1)=>{const n=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/1.3));const ang=Math.atan2(x1-x0,z1-z0);
  for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;part(p,SG.cyl,WOOD,x,.5,z,.07,1,.07);}
  const L=Math.hypot(x1-x0,z1-z0);for(const y of [.35,.75])part(p,SG.box,WOOD2,(x0+x1)/2,y,(z0+z1)/2,.06,.07,L,ang);};

// ---- resource nodes (these are the ONLY places materials come from)
const ORE={'광석':[0x6b6f78,0x67d5e8],'구리 광맥':[0x6b5a4a,0xe0914a],'은 광맥':[0x70747c,0xe8eef5],'서리 광맥':[0x8fb4c8,0x9deeff],'화산 광맥':[0x2a2321,0xff7138],
  '사암 광맥':[0x9a7b4a,0xffd27a],'황금 광맥':[0x6e6350,0xffd04a],'수정':[0x3a4070,0xb68cff],'심층 수정맥':[0x2a3060,0x4aa8ff],'천공 수정':[0xc8d8ee,0xbff0ff],'심연 결정':[0x1a1030,0xd04dff]};
function makeNode(type,x,z){
  const g=new THREE.Group();g.position.set(x,0,z);const r=wrand;
  if(ORE[type]){const [rc,gc]=ORE[type];
    part(g,SG.rock,MT(rc),0,.55,0,.95,.8,.85,r()*6);part(g,SG.rock,MT(rc),.55,.3,.35,.5,.4,.5,r()*6);part(g,SG.rock,MT(rc),-.5,.28,-.3,.45,.38,.45,r()*6);
    for(let i=0;i<5;i++){const a=i*1.26+r(),h=.35+r()*.5;part(g,SG.oct,GL(gc,1.3),Math.cos(a)*.62,.5+r()*.4,Math.sin(a)*.62,.18,h,.18,a,.35*Math.cos(a),.35*Math.sin(a));}
    part(g,SG.oct,GL(gc,1.6),0,1.15,0,.22,.5,.22,r()*3);}
  else if(type==='약초'||type==='독초'){const c=type==='약초'?0x4fae4a:0x7a4fb0,f=type==='약초'?0xffe36a:0xff5ad0;
    for(let i=0;i<7;i++){const a=i*.9,d=.12+r()*.28;part(g,SG.cone,MT(c),Math.cos(a)*d,.32,Math.sin(a)*d,.09,.65,.09,0,.45*Math.cos(a),.45*Math.sin(a));}
    for(let i=0;i<3;i++){const a=i*2.1+.5;part(g,SG.sph,GL(f,.9),Math.cos(a)*.3,.68,Math.sin(a)*.3,.1,.1,.1);}
    if(type==='독초')part(g,SG.sph,GL(0xa6ff8a,.6),0,1.0,0,.12,.12,.12);}
  else if(type==='선인장'){const c=MT(0x4f8a45);part(g,SG.cyl,c,0,.7,0,.2,1.4,.2);part(g,SG.sph,c,0,1.4,0,.2,.2,.2);part(g,SG.cyl,c,.3,.9,0,.12,.5,.12,0,0);part(g,SG.cyl,c,-.3,.75,0,.12,.4,.12);part(g,SG.sph,GL(0xff6a9a,.8),0,1.62,0,.09,.09,.09);}
  else if(type==='독버섯'){const cols=[0x8aff6a,0xc86aff,0x6affd0];for(let i=0;i<4;i++){const a=i*1.6,d=i?.4:0,s=.7+r()*.6;part(g,SG.cyl,MT(0xd8d4b8),Math.cos(a)*d,.25*s,Math.sin(a)*d,.07*s,.5*s,.07*s);part(g,SG.hemi,GL(cols[i%3],.9),Math.cos(a)*d,.5*s,Math.sin(a)*d,.32*s,.3*s,.32*s);}}
  else if(type==='고목'){part(g,SG.cyl,MT(0x3f2f22),0,1.3,0,.5,2.6,.5);part(g,SG.cyl,MT(0x3f2f22),.45,.35,.2,.22,.7,.22,0,-.9);part(g,SG.cyl,MT(0x3f2f22),-.4,.35,-.2,.2,.7,.2,0,.9);
    part(g,SG.sph,MT(0x2f5a3a),0,3.0,0,1.5,.9,1.5);part(g,SG.sph,MT(0x3d6a45),.6,2.7,.3,1,.7,1);part(g,SG.tor,GL(0x9dffb0,1.2),0,1.2,0,.62,.62,.62,0,0,Math.PI/2);}
  else {part(g,SG.cyl,MT(0x6b4a2c),0,1.0,0,.22,2.0,.22);part(g,SG.cone,MT(0x2f6a40),0,2.2,0,1.0,1.5,1.0);part(g,SG.cone,MT(0x3a7a4a),0,3.0,0,.78,1.2,.78);part(g,SG.cone,MT(0x468a54),0,3.7,0,.52,.9,.52);}
  scene.add(g);
  const rub=new THREE.Mesh(SG.rock,MT(0x4a4640));rub.position.set(x,.15,z);rub.scale.set(.5,.2,.5);rub.visible=false;scene.add(rub);
  nodes.push({mesh:g,type,available:true,rubble:rub});return g;
}
// depleted nodes leave a little rubble until they grow back
{const prev=tickExpandedWorld;let c=0;tickExpandedWorld=function(dt){prev(dt);c-=dt;if(c>0)return;c=.4;for(const n of nodes)if(n.rubble)n.rubble.visible=!n.mesh.visible;
  // far-away structures are hidden (saves draw calls on tablets)
  const px=player.position.x,pz=player.position.z;for(const g of SITES){const v=Math.hypot(g.position.x-px,g.position.z-pz)<125;if(g.visible!==v)g.visible=v;}};}

// ---- treasure chests (inside structures)
function makeChest2(x,z,rare,ry,zk,y0=0){
  const g=new THREE.Group();g.position.set(x,y0,z);g.rotation.y=ry||0;
  const body=rare?MT(0x3d3160):MT(0x6b4421),band=rare?GL(0xbca5ff,.5):MT(0xc9a04a),gold=rare?GL(0xd8c8ff,.7):MT(0xd7a94d);
  part(g,SG.box,body,0,.3,0,.95,.5,.65);const lid=part(g,SG.half,body,0,.55,0,1.05,.7,.7,0,Math.PI/2);lid.scale.set(1,1.05,1.15);
  for(const dx of [-.34,.34]){part(g,SG.box,band,dx,.3,0,.07,.54,.7);}part(g,SG.box,gold,0,.42,.34,.14,.2,.06);
  part(g,SG.sph,GL(rare?0xb68cff:0xffd27a,1.4),0,1.15,0,.1,.1,.1);
  scene.add(g);treasureChests.push({group:g,rare,available:true,zone:zk});
}
const ZONE_LOOT={forest:['약초','나무'],crystal:['마력 결정','심층 수정'],ruins:['은 광석','고대 유물 조각'],snow:['서리 결정','심층 수정'],volcano:['화산석','구리 광석'],
  desert:['은 광석','마력 결정'],swamp:['약초','몬스터의 정수'],temple:['심층 수정','빛나는 파편'],sky:['마력 결정','빛나는 파편'],abyss:['심층 수정','빛나는 파편']};
const v23PrevChestReward=chestReward;
chestReward=function(c){
  v23PrevChestReward(c);const zk=c.zone||'forest',t=ZONES[zk]?.tier||1;
  const extra=Math.round((CHEST_GOLD[zk]||10)*(c.rare?10:3));state.gold+=extra;state.goldEarned=(state.goldEarned||0)+extra;
  const loot=ZONE_LOOT[zk]||['철광석'],it=loot[Math.floor(Math.random()*loot.length)],n=(c.rare?3:1)+Math.floor(Math.random()*2)+(t>=6?1:0);addItem(it,n);
  toast(`상자 속 보물: +${extra}G · ${it} ×${n}`);updateHud();save();
};

// ---- structure builders
function cabin(x,z,ry){const S=sub(x,z,ry);
  part(S,SG.box,STONE2,0,.2,0,5,.4,4);part(S,SG.box,WOOD,0,1.5,0,4.6,2.2,3.6);
  for(const dx of [-2.3,2.3])for(const dz of [-1.8,1.8])part(S,SG.cyl,WOOD2,dx,1.5,dz,.17,2.3,.17);
  for(const y of [.8,1.5,2.2])part(S,SG.box,WOOD2,0,y,0,4.7,.07,3.7);
  for(const sg of [-1,1])part(S,SG.box,MT(0x8a4a30),0,3.05,sg*1.0,5.6,.18,2.5,0,0,sg*.62);
  part(S,SG.box,WOOD2,0,3.75,0,5.6,.14,.2);part(S,SG.box,STONE,1.6,3.5,-.8,.7,1.6,.7);
  part(S,SG.box,DARK,0,1.1,1.82,.95,1.6,.1);for(const dx of [-1.5,1.5])part(S,SG.box,GL(0xffe39a,.9),dx,1.6,1.82,.6,.6,.08);
  torch(S,-1.2,2.4);return S;}
function logPile(x,z,ry=0){const S=sub(x,z,ry);for(let r=0;r<3;r++)for(let i=0;i<4-r;i++)part(S,SG.cyl,MT(r%2?0x7a5634:0x6b4a2c),-1+i*.52+r*.26,.22+r*.4,0,.22,2.2,.22,0,Math.PI/2);return S;}
function mineEntrance(x,z,ry,tag){const S=sub(x,z,ry);lastMine=S;
  const rc=tag==='ice'?MT(0xaad8ec):tag==='lava'?MT(0x2b2523):tag==='sand'?MT(0xb08850):STONE2;
  part(S,SG.rock,rc,0,2.0,-2.5,4.6,3.8,3.2,.4);part(S,SG.rock,rc,-3.6,1.3,-1,2.4,2.2,2.2,1);part(S,SG.rock,rc,3.6,1.3,-1,2.4,2.2,2.2,2);part(S,SG.rock,rc,0,3.4,-3.4,3,2.2,2.2,3);
  part(S,SG.box,DARK,0,1.2,.1,2.4,2.4,.6);for(const dx of [-1.35,1.35])part(S,SG.box,WOOD,dx,1.4,.55,.28,2.9,.28);part(S,SG.box,WOOD,0,2.85,.55,3.2,.3,.3);
  part(S,SG.sph,GL(0xffc760,1.7),0,2.45,.75,.14,.18,.14);
  for(const dx of [-.55,.55])part(S,SG.box,IRON,dx,.08,3.2,.08,.08,5.4);for(let i=0;i<6;i++)part(S,SG.box,WOOD2,0,.05,.8+i*.9,1.5,.06,.18);
  part(S,SG.box,IRON,0,.6,3.6,.9,.5,1.1);for(const dz of [3.2,4.0])for(const dx of [-.5,.5])part(S,SG.cyl,STONE2,dx,.2,dz,.2,.1,.2,0,Math.PI/2);
  torch(S,-2.2,1.5);torch(S,2.2,1.5);return S;}
let lastMine=null;
function oreWall(x,z,types){
  if(lastMine&&Math.hypot(lastMine.position.x-x,lastMine.position.z-z)<3){   // beside the mine mouth, clear of the rock pile, torches and rails
    const S=lastMine;types.forEach((t,i)=>{const sg=types.length===1?1:(i%2?1:-1),k=i>>1;const [ax,az]=ROT(S,sg*(6.8+3.4*k),1.4+.8*k),[bx,bz]=ROT(S,sg*(5.6+3.4*k),4.6+.8*k);makeNode(t,ax,az);makeNode(t,bx,bz);});lastMine=null;return;}
  types.forEach((t,i)=>{const dx=(i-(types.length-1)/2)*8;makeNode(t,x+dx,z);makeNode(t,x+dx+2.6,z+3.2);});}
function herbGarden(x,z,types){const S=sub(x,z,0);
  fenceRun(S,-6,-4.5,6,-4.5);fenceRun(S,-6,4.5,6,4.5);fenceRun(S,-6,-4.5,-6,4.5);fenceRun(S,6,-4.5,6,-1.2);fenceRun(S,6,1.2,6,4.5);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){const bx=-3.6+i*3.6,bz=-2.1+j*4.2;part(S,SG.box,MT(0x3a2a1c),bx,.12,bz,2.6,.24,1.6);part(S,SG.box,WOOD2,bx,.2,bz,2.8,.08,.1);makeNode(types[(i+j)%types.length],S.position.x+bx,S.position.z+bz);}
  part(S,SG.cyl,STONE,0,.35,0,.9,.7,.9);part(S,SG.box,WOOD,-.85,1.5,0,.12,2.2,.12);part(S,SG.box,WOOD,.85,1.5,0,.12,2.2,.12);part(S,SG.box,MT(0x8a4a30),0,2.7,0,2.2,.15,1.4);
  part(S,SG.tor,GL(0xffe39a,.5),0,.5,0,.9,.9,.9,0,0,Math.PI/2);torch(S,5.4,-3.6);return S;}
function grove(x,z,types,n,r0=3.5,r1=6.1){for(let i=0;i<n;i++){const a=i/n*6.28+.3,r=i%2?r1:r0;makeNode(types[i%types.length],x+Math.cos(a)*r,z+Math.sin(a)*r);}}
function stonering(x,z,r,n,c){const S=sub(x,z,0);for(let i=0;i<n;i++){const a=i/n*6.28;part(S,SG.box,STONE,Math.cos(a)*r,.9,Math.sin(a)*r,.6,1.8+((i*7)%3)*.4,.45,-a);}if(c)part(S,SG.dsc,GL(c,.5),0,.04,0,r-.6,1,r-.6,0,0,-Math.PI/2);return S;}
function pyramid(x,z,zk){const S=sub(x,z,0),sz=[20,16.5,13,9.5,6];
  sz.forEach((w,i)=>{part(S,SG.box,i%2?MT(0xc9a460):MT(0xd8b574),0,1.1+i*2.2,0,w,2.2,w);});part(S,SG.oct,GL(0xffd04a,1.4),0,12.8,0,1.1,1.6,1.1);
  part(S,SG.box,DARK,0,1.4,10.05,3.2,2.8,.4);for(const dx of [-2.4,2.4]){part(S,SG.box,MT(0xb89452),dx,2.2,10.4,1.2,4.4,1.2);torch(S,dx,12,0xffa83c,2.2);}
  part(S,SG.box,MT(0xb89452),0,.2,13,9,.4,5);part(S,SG.box,MT(0xb89452),0,.1,16,12,.2,3);
  for(const dx of [-5,5])part(S,SG.box,MT(0xb89452),dx,1.6,15.6,1.8,3.2,1.8);
  makeChest2(x-3,z+14,true,0,zk);makeChest2(x+3,z+14,false,0,zk);return S;}
function templeHall(x,z,zk,ry=0){const S=sub(x,z,ry),col=MT(0xcfc3a0);
  for(let i=0;i<3;i++)part(S,SG.box,MT(0x9a8f78),0,.25+i*.5,i*-.2,16-i*1.2,.5,10-i*.8);
  for(const sz of [-3.6,3.6])for(let i=0;i<6;i++){const px=-7+i*2.8;part(S,SG.cyl,col,px,3.4,sz,.65,5.6,.65);part(S,SG.box,MT(0xa89c80),px,.9,sz,1.5,.4,1.5);part(S,SG.box,MT(0xa89c80),px,6.4,sz,1.6,.4,1.6);}
  part(S,SG.box,MT(0xa89c80),0,6.9,-3.6,17,.6,1.3);part(S,SG.box,MT(0xa89c80),0,6.9,3.6,17,.6,1.3);
  for(const sg of [-1,1])part(S,SG.box,MT(0xb8ac8c),0,8.0,sg*1.9,18,.5,4.4,0,0,sg*.35);
  part(S,SG.box,GL(0xffc15a,.7),0,9.2,0,18,.2,.5);
  part(S,SG.box,STONE,0,.9,-1.5,3.2,1.2,1.6);part(S,SG.sph,GL(0xffd98a,1.6),0,2.2,-1.5,.6,.6,.6);torch(S,-3,-1.5,0xffc15a,2.4);torch(S,3,-1.5,0xffc15a,2.4);
  const [cx,cz]=ROT(S,-6,-6.6),[cx2,cz2]=ROT(S,6,-6.6);makeChest2(cx,cz,true,ry,zk);makeChest2(cx2,cz2,false,ry,zk);return S;}
function oasis(x,z){const S=sub(x,z,0);part(S,SG.dsc,GL(0x2f9ad8,.35),0,.05,0,6,1,4.2,0,0,-Math.PI/2);
  for(let i=0;i<12;i++){const a=i/12*6.28;part(S,SG.rock,STONE,Math.cos(a)*6.1,.25,Math.sin(a)*4.3,.6,.35,.6,a);}
  for(let k=0;k<4;k++){const a=k*1.6+.5,px=Math.cos(a)*7.2,pz=Math.sin(a)*5.2,lean=.2;
    for(let s=0;s<4;s++)part(S,SG.cyl,MT(0x8a6a3a),px+s*.1,.8+s*1.0,pz,.2-s*.02,1.1,.2-s*.02,0,-lean*.5);
    for(let l=0;l<6;l++){const b=l/6*6.28;part(S,SG.cone,MT(0x3f9a4a),px+.4+Math.cos(b)*1.1,4.2,pz+Math.sin(b)*1.1,.3,2.2,.3,0,Math.cos(b)*1.2,Math.sin(b)*1.2);}}
  return S;}
function stiltHut(x,z,ry=0){const S=sub(x,z,ry);
  for(const dx of [-2,2])for(const dz of [-1.8,1.8])part(S,SG.cyl,WOOD2,dx,.9,dz,.16,1.8,.16);
  part(S,SG.box,WOOD,0,1.85,0,5,.25,4.4);part(S,SG.box,WOOD,0,3.0,0,4.2,2.2,3.6);part(S,SG.cone,MT(0x4a5a30),0,5.0,0,3.6,2.2,3.2,Math.PI/4);
  part(S,SG.box,DARK,0,2.7,1.82,.9,1.5,.1);part(S,SG.box,GL(0x8aff6a,.9),1.3,3.3,1.82,.6,.6,.08);
  for(let i=0;i<5;i++)part(S,SG.box,WOOD,0,.9-i*.15,3.4+i*.7,1.6,.1,.55);
  part(S,SG.sph,MT(0x222a22),-2.8,.5,2.6,.8,.6,.8);part(S,SG.dsc,GL(0x8aff6a,.9),-2.8,1.1,2.6,.55,1,.55,0,0,-Math.PI/2);
  torch(S,2.4,3.2,0x8aff6a,1.8);return S;}
function crystalSpire(x,z,c,h=9,zk,chest){const S=sub(x,z,0);
  part(S,SG.rock,STONE2,0,.8,0,3.2,1.6,3.2,.5);
  part(S,SG.oct,GL(c,1.3),0,h*.5+.8,0,1.5,h*.5,1.5,.2);for(let i=0;i<5;i++){const a=i*1.26;part(S,SG.oct,GL(c,1.1),Math.cos(a)*2.4,2+(i%2),Math.sin(a)*2.4,.6,2+(i%3)*.6,.6,a,.3*Math.cos(a),.3*Math.sin(a));}
  if(chest){const [cx,cz]=ROT(S,0,4.6);makeChest2(cx,cz,true,0,zk);}return S;}
function iceFort(x,z,zk){const S=sub(x,z,0);
  for(const [px,pz,w,d] of [[0,-6,14,1],[-7,0,1,12],[7,0,1,12],[-4.5,6,5,1],[4.5,6,5,1]])part(S,SG.box,ice,px,2,pz,w,4,d);
  for(const [px,pz] of [[-7,-6],[7,-6],[-7,6],[7,6]]){part(S,SG.cyl,ice,px,3.2,pz,1.4,6.4,1.4);part(S,SG.cone,GL(0x9deeff,.5),px,7.4,pz,1.7,2.4,1.7);}
  part(S,SG.oct,GL(0xbff4ff,1.2),0,2.2,-1,.9,2.2,.9);part(S,SG.box,ice,0,.5,-1,2.4,1,2.4);
  makeChest2(x-4,z-3.5,true,0,zk);makeChest2(x+4,z-3.5,false,0,zk);return S;}
function forgeHall(x,z,zk){const S=sub(x,z,0);
  part(S,SG.box,MT(0x2b2523),0,1.8,0,7,3.6,4.4);part(S,SG.box,GL(0xff7a2a,1.5),0,1.2,2.25,3,1.6,.1);part(S,SG.box,MT(0x3a2f2b),0,3.8,0,7.6,.4,5);
  part(S,SG.cyl,MT(0x2b2523),-2.4,6,-1,.8,5,.8);part(S,SG.cyl,MT(0x2b2523),2.4,5,-1,.7,3,.7);part(S,SG.sph,GL(0xff7a2a,1.2),-2.4,8.6,-1,.9,.4,.9);
  part(S,SG.dsc,GL(0xff6a1f,1.6),5.5,.05,2.5,2.8,1,2.8,0,0,-Math.PI/2);part(S,SG.box,IRON,-4.2,.7,3,1.4,1.4,1.0);part(S,SG.box,IRON,-4.2,1.5,3,.7,.3,1.2);
  torch(S,-3,3.4,0xff8a3c,2.2);torch(S,3,3.4,0xff8a3c,2.2);
  makeChest2(x+4.6,z-3.2,true,0,zk);return S;}
function obeliskRing(x,z,c,zk,chest=true){const S=sub(x,z,0);part(S,SG.dsc,GL(c,.4),0,.05,0,7,1,7,0,0,-Math.PI/2);part(S,SG.tor,GL(c,1.2),0,.08,0,6.4,6.4,6.4,0,0,Math.PI/2);
  for(let i=0;i<8;i++){const a=i/8*6.28,px=Math.cos(a)*6.6,pz=Math.sin(a)*6.6,h=5+(i%3)*1.4;part(S,SG.box,MT(0x1c1430),px,h/2,pz,.9,h,.9,-a);part(S,SG.box,GL(c,1.4),px,h*.55,pz,.16,h*.6,.95,-a);part(S,SG.oct,GL(c,1.5),px,h+.7,pz,.4,.7,.4);}
  part(S,SG.box,MT(0x241638),0,.7,0,2.4,1.4,2.4);part(S,SG.sph,GL(c,1.8),0,2.6,0,.7,.7,.7);part(S,SG.tor,GL(c,1.2),0,2.6,0,1.1,1.1,1.1,0,0,0);
  if(chest){makeChest2(x+2.4,z+2.4,true,0,zk);makeChest2(x-2.4,z+2.4,false,0,zk);}return S;}
function gazebo(x,z,zk){const S=sub(x,z,0);part(S,SG.cyl,MT(0xe9f0fa),0,.35,0,6,.7,6);part(S,SG.cyl,MT(0xffe28a),0,.75,0,5.2,.12,5.2);
  for(let i=0;i<6;i++){const a=i/6*6.28;part(S,SG.cyl,MT(0xffffff),Math.cos(a)*4.4,2.8,Math.sin(a)*4.4,.35,4.2,.35);part(S,SG.sph,GL(0xffe28a,.9),Math.cos(a)*4.4,5.0,Math.sin(a)*4.4,.4,.4,.4);}
  part(S,SG.tor,GL(0xffe28a,.8),0,5.0,0,4.4,4.4,4.4,0,0,Math.PI/2);part(S,SG.hemi,MT(0xbfe0ff),0,5.1,0,4.6,2.8,4.6);part(S,SG.oct,GL(0xfff0a0,1.6),0,8.4,0,.6,1.0,.6);
  part(S,SG.sph,MT(0xffffff,0),-6,.4,-4,5,1.4,3);part(S,SG.sph,MT(0xffffff,0),6,.3,4,4,1.2,3);
  makeChest2(x,z-1.2,true,0,zk,.82);makeChest2(x+2.0,z+1.4,false,0,zk,.82);return S;}
function throneRuin(x,z,zk){const S=sub(x,z,0);part(S,SG.box,STONE,0,.4,0,9,.8,7);part(S,SG.box,STONE,0,.95,-.5,6.5,.3,5);
  part(S,SG.box,STONE2,0,1.7,-2.4,2.2,1.4,1.4);part(S,SG.box,STONE2,0,3.4,-2.9,2.4,4.4,.7);part(S,SG.oct,GL(0xc9b6ff,1.3),0,6.0,-2.9,.5,.8,.5);
  for(const [px,pz,h,t] of [[-4,-3,5,0],[4,-3,3,.4],[-4,3,2.5,0],[4,3,4,-.3]]){part(S,SG.cyl,MT(0x8a8794),px,h/2,pz,.6,h,.6,0,t);part(S,SG.box,MT(0x6f6c79),px,.15,pz,1.5,.3,1.5);}
  part(S,SG.cyl,MT(0x8a8794),-6,.5,2,.55,5,.55,0,0,Math.PI/2);
  torch(S,-2.6,2.6,0xc9b6ff,2);torch(S,2.6,2.6,0xc9b6ff,2);makeChest2(x,z+5.2,true,0,zk);return S;}
function fairyTree(x,z,zk){const S=sub(x,z,0);
  part(S,SG.cyl,MT(0x4a3524),0,4.8,0,1.5,9.6,1.5);for(const a of [0,2.1,4.2])part(S,SG.cyl,MT(0x4a3524),Math.cos(a)*1.6,.8,Math.sin(a)*1.6,.55,1.8,.55,0,Math.cos(a)*-.9,Math.sin(a)*.9);
  for(const [px,py,pz,r] of [[0,10.8,0,4.6],[2.8,9.6,1,3.2],[-2.6,9.8,-1.4,3.4],[.6,12.4,.8,3],[-1.2,9,2.8,2.8]])part(S,SG.sph,MT(0x2f7a46,0),px,py,pz,r,r*.7,r);
  for(let i=0;i<9;i++){const a=i*.7,rr=3+(i%3);part(S,SG.sph,GL(0xb8ffcc,1.4),Math.cos(a)*rr,6+((i*5)%4),Math.sin(a)*rr,.14,.14,.14);part(S,SG.cyl,MT(0xd8d4b8),Math.cos(a)*5,.25,Math.sin(a)*5,.08,.5,.08);part(S,SG.hemi,GL(i%2?0xff9ad8:0x9affd8,.9),Math.cos(a)*5,.5,Math.sin(a)*5,.3,.28,.3);}
  const [cx,cz]=ROT(S,0,3.4);makeChest2(cx,cz,true,0,zk);return S;}
function quarry(x,z){const S=sub(x,z,0);for(let i=0;i<7;i++){part(S,SG.box,i%2?STONE:STONE2,-5+(i%4)*3,.8+Math.floor(i/4)*1.4,-1+Math.floor(i/4)*2,2.6,1.6,1.8,(i%3)*.3);}
  part(S,SG.box,WOOD,5,2.5,-2,.3,5,.3);part(S,SG.box,WOOD,5,4.9,-.6,.3,.3,3);part(S,SG.box,IRON,5,3.4,.8,.1,3,.1);part(S,SG.box,STONE,5,.9,.8,1.4,1.4,1.4);return S;}
function greenhouse(x,z,zk){const S=sub(x,z,0);part(S,SG.box,STONE2,0,.3,0,10,.6,6);
  part(S,SG.box,MT(0xbfe8f4,0),0,2.0,0,9.6,2.8,5.6);S.children[S.children.length-1].material=ice;part(S,SG.box,ice,0,3.7,0,9.6,.5,5.6,0,0,0);
  for(const dx of [-4.8,-1.6,1.6,4.8])part(S,SG.box,MT(0x6a7f8c),dx,2.0,2.9,.15,3,.15);
  for(let i=0;i<3;i++)makeNode('약초',x-3+i*3,z-.5);makeChest2(x,z+4.2,false,0,zk);torch(S,-5.2,3.6,0x9deeff,1.8);torch(S,5.2,3.6,0x9deeff,1.8);return S;}
function warpTower(x,z){const S=sub(x,z,0);part(S,SG.cyl,STONE2,0,3.5,0,1.4,7,1.4);part(S,SG.cone,MT(0x3d4a7a),0,8.2,0,2.0,2.8,2.0);part(S,SG.sph,GL(0x9df3ff,1.4),0,9.9,0,.4,.4,.4);return S;}

// ---- placement: every gathering site lives where its material makes sense
// forest
cabin(-34,24,.6);logPile(-30,29,.3);logPile(-38,19,1.2);grove(-34,24,['나무'],7,7.4,9.6);
herbGarden(33,-27,['약초']);
mineEntrance(-31,-36,.3);oreWall(-31,-34.4,['광석','구리 광맥','광석','광석']);
fairyTree(36,32,'forest');
// crystal
mineEntrance(-30,-92,-.2);oreWall(-30,-90.4,['수정','심층 수정맥']);
mineEntrance(33,-90,.2);oreWall(33,-88.4,['은 광맥','수정']);
crystalSpire(0,-136,0x7fe8ff,10,'crystal',true);
// ruins
quarry(-100,-52);oreWall(-100,-63,['은 광맥','은 광맥']);
stonering(-122,36,6.5,9,0x9dffb0);grove(-122,36,['고목'],5,3.4,3.4);
herbGarden(-86,32,['약초','독초']);
throneRuin(-132,-80,'ruins');
// snow
mineEntrance(-33,98,.3,'ice');oreWall(-33,99.6,['서리 광맥','심층 수정맥']);
greenhouse(33,100,'snow');
iceFort(0,134,'snow');
// volcano
forgeHall(100,-42,'volcano');oreWall(100,-52,['화산 광맥','구리 광맥']);
mineEntrance(112,62,-.3,'lava');oreWall(112,63.6,['화산 광맥','광석']);
obeliskRing(136,100,0xff7a2a,'volcano');
// desert
oasis(80,-80);makeNode('선인장',72,-74);makeNode('선인장',88,-86);makeNode('약초',76,-88);makeNode('약초',86,-72);
mineEntrance(82,-132,0,'sand');oreWall(82,-130.4,['사암 광맥','사암 광맥']);
pyramid(128,-128,'desert');
// swamp
stiltHut(-80,80,.4);grove(-80,80,['독초','독버섯'],8,8.4,10.6);
grove(-135,80,['독버섯','독초'],8,4.8,6.8);stonering(-135,80,2.2,5,0x8aff6a);
obeliskRing(-130,135,0x8aff6a,'swamp');grove(-82,134,['고목'],4);
// portal worlds
templeHall(722,-338,'temple');oreWall(666,-268,['황금 광맥','황금 광맥']);grove(668,-336,['약초'],4);
gazebo(700,38,'sky');crystalSpire(668,-36,0xbff0ff,8,'sky',false);oreWall(668,-30,['천공 수정','천공 수정']);grove(740,-30,['약초'],4);
obeliskRing(722,342,0xd04dff,'abyss');oreWall(666,266,['심연 결정','심연 결정']);grove(742,262,['심연 결정'],3);

// more chests tucked into the structures
for(const [x,z,rare,zk] of [[-37.5,27,false,'forest'],[-27.5,-31,false,'forest'],[33,-21,false,'forest'],[-26.5,-89,false,'crystal'],[36.5,-87,false,'crystal'],
  [-94,-56,false,'ruins'],[-122,36,true,'ruins'],[-86,38,false,'ruins'],[-29.5,100.5,false,'snow'],[101,65.4,false,'volcano'],[104,-37,false,'volcano'],
  [72.5,-128,false,'desert'],[80,-76,false,'desert'],[-80,86,false,'swamp'],[-135,80,true,'swamp'],[668,-262,false,'temple'],[664.2,-33,false,'sky'],[667.5,273,false,'abyss']])makeChest2(x,z,rare,0,zk);

// ---- better town houses + zone gates
{const walls=[0xd9c7a0,0xc7b08c,0xe2d3b4,0xb9a07c],roofs=[0x9b4b3a,0x3f6c8c,0x6a8a4a,0x8a5a8c];
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2+.3,x=Math.cos(a)*12.5,z=Math.sin(a)*12.5;if(Math.hypot(x-5,z+5)<5||Math.hypot(x+6,z+7)<5)continue;
  const S=sub(x,z,-a);part(S,SG.box,STONE2,0,.25,0,3.6,.5,3.6);part(S,SG.box,MT(walls[i%4]),0,1.6,0,3.2,2.2,3.2);
  for(const dx of [-1.65,1.65])for(const dz of [-1.65,1.65])part(S,SG.box,WOOD2,dx,1.6,dz,.2,2.3,.2);part(S,SG.box,WOOD2,0,2.55,0,3.3,.14,3.3);
  for(const sg of [-1,1])part(S,SG.box,MT(roofs[i%4]),0,3.35,sg*.95,3.9,.16,2.2,0,0,0,0).rotation.x=sg*.62;
  part(S,SG.box,WOOD2,0,3.95,0,3.9,.12,.18);part(S,SG.box,STONE,1.0,3.9,-.7,.5,1.2,.5);
  part(S,SG.box,DARK,0,1.2,-1.62,.8,1.4,.1);part(S,SG.box,GL(0xffe39a,.9),-1.0,1.8,-1.62,.5,.55,.08);part(S,SG.box,GL(0xffe39a,.9),1.0,1.8,-1.62,.5,.55,.08);
  part(S,SG.box,WOOD2,-1.0,1.4,-1.7,.7,.14,.2);part(S,SG.sph,MT(0xe86a8a),-1.2,1.55,-1.7,.1,.1,.1);part(S,SG.sph,MT(0xffe36a),-.85,1.55,-1.7,.1,.1,.1);}
}
function zoneGate2(x,z,alongX,color){const S=sub(x,z,alongX?0:Math.PI/2),st=MT(0x4a4f59);
  for(const dx of [-5,5]){part(S,SG.box,MT(0x3a3f48),dx,.4,0,2.0,.8,2.0);part(S,SG.cyl,st,dx,3.2,0,.85,5.2,.85);part(S,SG.box,MT(0x5b616d),dx,6.0,0,1.9,.5,1.9);part(S,SG.box,GL(color,1.3),dx,3.4,.9,.16,3.0,.16);part(S,SG.oct,GL(color,1.5),dx,7.0,0,.35,.6,.35);}
  part(S,SG.box,st,0,6.7,0,12.4,1.1,1.7);part(S,SG.box,GL(color,1.2),0,6.7,.86,9,.3,.08);part(S,SG.oct,GL(color,1.7),0,8.2,0,.9,1.4,.9);
  part(S,SG.box,MT(color===0xff7a2a?0x3a2a28:0x2e3440),-3.0,5.2,.1,.1,2.2,.1);torch(S,-7.2,1.6,color,2.0);torch(S,7.2,1.6,color,2.0);return S;}
zoneGate2(0,-60,true,ZONES.crystal.accent);zoneGate2(0,60,true,ZONES.snow.accent);zoneGate2(-60,0,false,ZONES.ruins.accent);zoneGate2(60,0,false,ZONES.volcano.accent);
zoneGate2(60,-60,true,ZONES.desert.accent);zoneGate2(-60,60,true,ZONES.swamp.accent);

// ---- v2.9.2: clear the random scenery (trees, rocks, crystals, pillars…) that was scattered underneath structures, nodes and chests
{
  const gset=new Set(Object.values(G)),parts=[];
  for(const g of SITES){const c=Math.cos(g.rotation.y),sn=Math.sin(g.rotation.y);
    for(const m of g.children){const gn=m.geometry.constructor.name,top=m.position.y+m.scale.y*.5,bot=m.position.y-m.scale.y*.5;
      if(top<.5||bot>2.5||gn==='CircleGeometry'||gn==='TorusGeometry')continue;
      parts.push({x:g.position.x+m.position.x*c+m.position.z*sn,z:g.position.z-m.position.x*sn+m.position.z*c,ry:g.rotation.y+m.rotation.y,sx:m.scale.x,sz:m.scale.z,
        box:gn==='BoxGeometry'&&Math.abs(m.rotation.x)<.05&&Math.abs(m.rotation.z)<.05});}}
  const hitParts=(x,z,rad)=>{for(const p of parts){const dx=x-p.x,dz=z-p.z;
    if(p.box){const c=Math.cos(p.ry),sn=Math.sin(p.ry),lx=dx*c-dz*sn,lz=dx*sn+dz*c;if(Math.abs(lx)<p.sx/2+rad&&Math.abs(lz)<p.sz/2+rad)return true;}
    else if(Math.hypot(dx,dz)<(p.sx+p.sz)/4+rad)return true;}return false;};
  const near=(arr,x,z,r)=>arr.some(o=>Math.hypot(o.x-x,o.z-z)<r);
  const nodePts=nodes.map(n=>({x:n.mesh.position.x,z:n.mesh.position.z})),chestPts=treasureChests.map(c=>({x:c.group.position.x,z:c.group.position.z}));
  let removed=0;
  for(const o of [...scene.children]){
    if(!o.geometry||!gset.has(o.geometry))continue;
    const m=Math.max(o.scale.x,o.scale.z),r=Math.min(3,(o.geometry===G.box?.5:.7)*m)+.6;
    if(hitParts(o.position.x,o.position.z,r)||near(nodePts,o.position.x,o.position.z,r+1.2)||near(chestPts,o.position.x,o.position.z,r+.8)){scene.remove(o);removed++;}}
  window.clearPropsAround=(x,z,rad)=>{for(const o of [...scene.children]){if(o.geometry&&gset.has(o.geometry)&&Math.hypot(o.position.x-x,o.position.z-z)<rad+Math.min(3,.6*Math.max(o.scale.x,o.scale.z)))scene.remove(o);}};
  if(window.__dbg)window.__dbg.clutterRemoved=removed;
}
if(window.__dbg)window.__dbg.SITES=SITES;
} // end v2.3 structures
if(window.__dbg)Object.assign(window.__dbg,{nodes,treasureChests,scene});


// =====================================================================================
// v2.4 — BALANCE PATCH  (every knob is in this block; README has the target table)
//   · enemy HP / damage / XP / gold per zone, zone-boss stats, level-gap XP, enhancement cost curve,
//     chest rewards + respawn, death penalty
// =====================================================================================
function enhCost(l){return 25+l*18+l*l;}                 // was 25+18L: +100 now 11.8k (was 1.8k), +150 25k (was 2.7k)
const CHEST_GOLD={forest:8,crystal:48,ruins:129,snow:260,volcano:554,desert:813,swamp:1121,temple:1478,sky:2009,abyss:2585}; // = average gold of one kill in that zone
{
  // multipliers on the monsters' base stats. Old zones keep HP/damage/gold (already ~20% HP loss per pack); XP is normalised to ~15 kills per level.
  const BAL={
    crystal:{xp:.73},ruins:{xp:.80},snow:{xp:.69},volcano:{xp:.62},
    desert:{hp:.71,dmg:.94,xp:.47,gold:.78},swamp:{hp:.86,dmg:.87,xp:.41,gold:.67},
    temple:{hp:.54,dmg:.95,xp:.29,gold:.50},sky:{hp:.58,dmg:.69,xp:.21,gold:.36},abyss:{hp:.47,dmg:.63,xp:.13,gold:.26}
  };
  for(const d of MONSTER_DEFS){const b=BAL[d.zone];if(!b)continue;
    d.hp=Math.round(d.hp*(b.hp||1));d.dmg=Math.round(d.dmg*(b.dmg||1));d.xp=Math.max(1,Math.round(d.xp*(b.xp||1)));d.gold=d.gold.map(v=>Math.round(v*(b.gold||1)));}
  // zone bosses: HP so that a typical build needs ~22s (crystal) … ~55s (abyss); melee grows ~+15% per zone; XP ≈ 1.1 × the level need at zone level+3; gold ≈ 20 kills
  const BOSS={crystal:[null,1044],ruins:[null,2602],snow:[null,4872],volcano:[null,8422],desert:[36800,11551],swamp:[51200,15176],temple:[68600,19295],sky:[92400,23910],abyss:[122000,29019]};
  const avg=(k,f)=>{const l=DEFS_BY_ZONE[k],t=l.reduce((a,d)=>a+d.w,0);return l.reduce((a,d)=>a+f(d)*d.w,0)/t;};
  for(const [k,[hp,xp]] of Object.entries(BOSS)){const b=ZONE_BOSSES[k];if(!b)continue;
    if(hp)b.hp=hp;b.xp=xp;
    if(['desert','swamp','temple','sky','abyss'].includes(k)){b.melee={desert:120,swamp:145,temple:170,sky:195,abyss:225}[k];const g=avg(k,d=>(d.gold[0]+d.gold[1])/2)*20;b.gold=[Math.round(g*.85),Math.round(g*1.15)];}}
}
// XP depends on the level gap: farming a zone far below your level pays little, going in early pays a bit more
{const prev=onEnemyKilled;onEnemyKilled=function(e){if(e&&!e.boss&&e.xp&&!e.minion){const gap=(ZONES[e.zone]?.lv||1)-state.level;e.xp=Math.max(1,Math.round(e.xp*Math.min(1.3,Math.max(.25,1+gap*.07))));}prev(e);};}
// quest / achievement rewards of the new zones re-scaled to the new economy
{const R2=(id,rw)=>{const q=STORY.find(x=>x.id===id);if(q)q.rw=rw;};
 R2('s16',R(16000,7000,{'빛나는 파편':10}));R2('s17',R(22000,9000,{'빛나는 파편':12}));R2('s18',R(6000,3000,{'마력 결정':10}));
 R2('s19',R(30000,12000,{'빛나는 파편':15}));R2('s20',R(40000,16000,{'빛나는 파편':18}));R2('s21',R(52000,0,{'하락 방지권':10}));
 const G2={'사막의 정복자':10000,'늪의 구원자':15000,'신전의 도굴꾼':25000,'폭풍을 잠재우다':40000,'심연을 걷는 자':75000,'차원 여행자':8000,'사막 사냥꾼':4000,'늪 사냥꾼':5000};
 for(const a of ACH)if(G2[a.name]!=null)a.gold=G2[a.name];}
if(window.__dbg)Object.assign(window.__dbg,{enhCost,CHEST_GOLD});


// =====================================================================================
// v2.5 — ARMOR SETS (crafted at the armor workshop, enhanced in the forge window's armor tab) + STAT POINTS
// =====================================================================================
state.armorLv??={};state.stats??={str:0,vit:0,agi:0,int:0,luk:0};
const ARMOR_MAX=30,SLOTS=['머리','상의','하의','장갑','신발'],PARTS=['투구','갑옷','각반','장갑','장화'];
const ARMOR_SETS=[
  {name:'모험가',zone:'forest',lv:1,color:'#9aa3b0',a:'철광석',b:'가죽'},
  {name:'수정결계',zone:'crystal',lv:6,color:'#9b7bff',a:'마력 결정',b:'심층 수정'},
  {name:'고대수호',zone:'ruins',lv:12,color:'#c2ad7c',a:'은 광석',b:'뼈 조각'},
  {name:'서리송곳',zone:'snow',lv:18,color:'#8fe3ff',a:'서리 결정',b:'가죽'},
  {name:'용암단조',zone:'volcano',lv:25,color:'#ff7a3a',a:'화산석',b:'철광석'},
  {name:'모래폭풍',zone:'desert',lv:30,color:'#e6b865',a:'은 광석',b:'마력 결정'},
  {name:'독안개',zone:'swamp',lv:35,color:'#7bd34a',a:'약초',b:'몬스터의 정수'},
  {name:'황금성전',zone:'temple',lv:40,color:'#ffc15a',a:'심층 수정',b:'빛나는 파편'},
  {name:'천공',zone:'sky',lv:45,color:'#bff0ff',a:'마력 결정',b:'빛나는 파편'},
  {name:'공허',zone:'abyss',lv:50,color:'#b04dff',a:'심층 수정',b:'빛나는 파편'}
];
{ // the five original pieces are set 1 ("모험가"); sets 2-10 are generated
  armorRecipes.forEach((a,i)=>{a.set=0;a.tier=1;a.gold=0;});
  const W=[.8,1.4,1,.8,.8],WX=[0,0,12,26,42,58,72,86,100,118,135];
  for(let si=1;si<10;si++){const S=ARMOR_SETS[si],t=si+1,d=t-1;
    const base=[{hp:20+10*d,def:1+.4*d},{def:2+.8*d,atk:1.01,hp:15*d},{def:.3*d,speed:1.1+.005*d},{skill:1.15+.015*d,def:.15*d},{gather:1+Math.floor(d/3),speed:1+.01*d,def:.2*d}];
    for(let k=0;k<5;k++){const o={name:`${S.name}의 ${PARTS[k]}`,slot:SLOTS[k],set:si,tier:t,...base[k]};
      o.req={[S.a]:Math.round((4+2*t)*W[k]),[S.b]:Math.max(1,Math.round((1+.5*t)*W[k]))};o.gold=Math.round(enhCost(WX[t])*1.2);
      o.effect=armorEffectText(o);armorRecipes.push(o);}}
}
function armorEffectText(a){const r=[];if(a.hp)r.push(`체력 +${Math.round(a.hp)}`);if(a.def)r.push(`방어 +${(+a.def).toFixed(1)}`);if(a.atk>1)r.push(`공격 +${Math.round((a.atk-1)*1000)/10}%`);
  if(a.skill>1)r.push(`스킬 +${Math.round((a.skill-1)*1000)/10}%`);if(a.speed>1)r.push(`이동 +${Math.round((a.speed-1)*1000)/10}%`);if(a.gather)r.push(`채집 +${a.gather}`);return r.join(' · ');}
const armorLevel=n=>state.armorLv?.[n]||0;
function armorStatsOf(a){const L=armorLevel(a.name),f=1+.06*L,fp=1+.03*L;
  return {hp:(a.hp||0)*f,def:(a.def||0)*f,atk:1+((a.atk||1)-1)*fp,skill:1+((a.skill||1)-1)*fp,speed:1+((a.speed||1)-1)*fp,gather:a.gather||0};}
function applySetBonus(b){const cnt={};for(const a of armorRecipes)if(state.armor[a.slot]===a.name)cnt[a.set]=(cnt[a.set]||0)+1;const m=Math.max(0,...Object.values(cnt));
  if(m>=3){b.def*=1.15;b.hp*=1.10;}if(m>=5){b.atk*=1.10;b.skill*=1.10;}}
const SET_BONUS_TEXT='3세트: 방어력 +15% · 체력 +10% / 5세트: 공격력 +10% · 스킬 피해 +10%';
const armorByName=n=>armorRecipes.find(a=>a.name===n);
const armorEnhCost=(a,L)=>Math.round((30+25*L+L*L)*Math.pow(a.tier,1.8)*.4);
function armorOdds(L){const s=Math.max(30,96-2.4*L),f=L<6?0:Math.min(40,(L-5)*1.8);return {fail:Math.round(f*10)/10,keep:Math.round((100-s-f)*10)/10,success:Math.round(s*10)/10};}

// max HP now includes armor + stat-point HP (the old armor "체력" bonus never raised the real maximum)
{const prev=recalcMaxHp;recalcMaxHp=function(){prev();state.maxHp+=Math.round(armorBonuses().hp);};recalcMaxHp();}

// ---- stat points: 3 per level (levels 2..50)
const STAT_DEF=[['str','힘','공격력 +0.6% / pt'],['vit','체력','최대 체력 +8, 방어 +0.15 / pt'],['agi','민첩','이동 속도 +0.35% / pt'],['int','지력','스킬 피해 +1% / pt'],['luk','행운','치명타 확률 +0.3% (피해 ×1.8) / pt']];
const statPointsTotal=()=>3*Math.max(0,state.level-1),statPointsSpent=()=>Object.values(state.stats).reduce((a,b)=>a+b,0),statPointsLeft=()=>statPointsTotal()-statPointsSpent();
{const prev=armorBonuses;armorBonuses=function(){const b=prev(),t=state.stats;b.atk*=1+.006*t.str;b.hp+=8*t.vit;b.def+=.15*t.vit;b.speed*=1+.0035*t.agi;b.skill*=1+.01*t.int;b.speed=Math.min(b.speed,1.5);return b;};recalcMaxHp();}
{const prev=damageEnemy;damageEnemy=function(e,a){const l=state.stats?.luk||0;if(l&&Math.random()<.003*l)a=Math.round(a*1.8);return prev(e,a);};}
{const prev=addXp;addXp=function(n){const l0=state.level;prev(n);if(state.level>l0)setTimeout(()=>toast(`스탯 포인트 +${3*(state.level-l0)} (남은 ${statPointsLeft()}) · 상태 창에서 분배`),1400);};}
{const prev=openPanel;openPanel=function(name){prev(name);if(name!=='stats')return;const c=$('panel-content');if(!c)return;
  const left=statPointsLeft();
  (c.querySelector('h2')||c).insertAdjacentHTML(c.querySelector('h2')?'afterend':'beforeend',`<div class="item-card" style="margin:10px 0 14px"><h3>스탯 포인트 <small>남은 ${left} / 총 ${statPointsTotal()}</small></h3>${STAT_DEF.map(([k,n,d])=>`<div class="rowline"><span>${n} <small>${d}</small></span><b>${state.stats[k]} <button data-sp="${k}" data-n="1" ${left<1?'disabled':''}>+1</button> <button data-sp="${k}" data-n="5" ${left<1?'disabled':''}>+5</button></b></div>`).join('')}
    <div class="rowline"><span><small>초기화 비용 ${150*state.level}G</small></span><b><button id="sp-reset" ${statPointsSpent()?'':'disabled'}>초기화</button></b></div></div>`);
  c.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{const k=b.dataset.sp,n=Math.min(+b.dataset.n,statPointsLeft());if(n<1)return;state.stats[k]+=n;recalcMaxHp();state.hp=Math.min(state.hp,state.maxHp);audio.sfx('equip');save();updateHud();openPanel('stats');});
  const r=$('sp-reset');if(r)r.onclick=()=>{const cost=150*state.level;if(state.gold<cost){toast(`골드가 부족합니다 (${cost}G)`);return;}state.gold-=cost;for(const k in state.stats)state.stats[k]=0;recalcMaxHp();state.hp=Math.min(state.hp,state.maxHp);save();updateHud();openPanel('stats');toast('스탯 포인트를 초기화했습니다.');};
};}

// ---- armor workshop (crafting + equipping)
let armorSetSel=0;
armorPanel=function(){
  $('panel-backdrop').classList.remove('hidden');
  const S=ARMOR_SETS[armorSetSel],c=$('panel-content');
  const eq=SLOTS.map(sl=>state.armor[sl]).filter(Boolean).length;
  const chips=ARMOR_SETS.map((x,i)=>`<button class="aset ${i===armorSetSel?'on':''}" data-aset="${i}" style="--c:${x.color}">${x.name}<small>Lv.${x.lv}</small></button>`).join('');
  const cards=armorRecipes.map((a,i)=>({a,i})).filter(({a})=>a.set===armorSetSel).map(({a,i})=>{
    const crafted=state.armorCrafted.includes(a.name),L=armorLevel(a.name),st=armorStatsOf(a);
    const txt=armorEffectText({hp:st.hp,def:st.def,atk:st.atk,skill:st.skill,speed:st.speed,gather:st.gather});
    const reqs=Object.entries(a.req).map(([k,v])=>`<span style="color:${(state.inventory[k]||0)>=v?'#9fe3a8':'#ff9a9a'}">${k} ${v}<small>(${state.inventory[k]||0})</small></span>`).join(' · ');
    const gold=a.gold?` · <span style="color:${state.gold>=a.gold?'#9fe3a8':'#ff9a9a'}">${a.gold.toLocaleString()}G</span>`:'';
    return `<div class="item-card"><h3>${a.name}${crafted?` <span class="fl">+${L}</span>`:''}</h3><p>${a.slot} · ${txt}</p>${crafted?`<p>${state.armor[a.slot]===a.name?'장착 중':'제작 완료'} · 강화는 대장간 강화창의 [방어구] 탭</p>`:`<p>필요: ${reqs}${gold}</p>`}
      <button data-armor="${i}">${crafted?(state.armor[a.slot]===a.name?'해제':'장착'):'제작'}</button></div>`;}).join('');
  c.innerHTML=`<h2>방어구 제작소</h2><p class="sub">지역 세트 방어구를 제작·장착하세요. 재료는 해당 지역의 채집 장소와 몬스터에서 얻습니다. ${SET_BONUS_TEXT} · 착용 ${eq}/5</p>
    <div class="aset-chips">${chips}</div><h3 style="margin:10px 0 6px">${S.name} 세트 <small>${ZONES[S.zone].name.replace(' [차원]','')} · 권장 Lv.${S.lv}</small></h3><p class="sub">5세트 고유 효과 · <b style="color:${S.color}">${S.fxName}</b> — ${S.fx}</p><div class="panel-grid">${cards}</div>`;
  c.querySelectorAll('[data-aset]').forEach(b=>b.onclick=()=>{armorSetSel=+b.dataset.aset;armorPanel();});
  c.querySelectorAll('[data-armor]').forEach(b=>b.onclick=()=>{const a=armorRecipes[+b.dataset.armor];
    if(!state.armorCrafted.includes(a.name)){
      for(const [k,v] of Object.entries(a.req))if((state.inventory[k]||0)<v){toast(`${k} 부족`);return;}
      if(state.gold<(a.gold||0)){toast(`골드가 부족합니다 (${a.gold.toLocaleString()}G)`);return;}
      for(const [k,v] of Object.entries(a.req))spend(k,v);state.gold-=a.gold||0;state.armorCrafted.push(a.name);state.armor[a.slot]=a.name;toast(`${a.name} 제작 및 장착 완료!`);
    }else if(state.armor[a.slot]===a.name){delete state.armor[a.slot];toast(`${a.name} 해제`);}
    else{state.armor[a.slot]=a.name;toast(`${a.name} 장착`);}
    recalcMaxHp();state.hp=Math.min(state.hp,state.maxHp);updateHud();save();armorPanel();});
};

// ---- forge window: tabs [무기] [방어구]
let forgeTab='weapon',armorSel=null,lastArmorEnh=null;
const forgeTabsHtml=()=>`<div class="arm-tabs"><button data-ftab="weapon" class="${forgeTab==='weapon'?'on':''}">⚔ 무기 강화</button><button data-ftab="armor" class="${forgeTab==='armor'?'on':''}">🛡 방어구 강화</button></div>`;
const bindForgeTabs=()=>document.querySelectorAll('[data-ftab]').forEach(b=>b.onclick=()=>{forgeTab=b.dataset.ftab;audio.sfx('equip');openForge();});
const armorIcon=(slot,col)=>{const d={
  '머리':`<path d="M-48 20 q0 -62 48 -62 q48 0 48 62 v14 h-96z" fill="${col}" stroke="#1d1d24" stroke-width="4"/><rect x="-34" y="4" width="68" height="16" rx="6" fill="#14161c"/><path d="M0 -42 q18 -26 36 -14 q-14 2 -22 16z" fill="#d6455a"/>`,
  '상의':`<path d="M-62 -36 l30 -16 q32 18 64 0 l30 16 l-14 44 l-14 -6 v70 h-68 v-70 l-14 6z" fill="${col}" stroke="#1d1d24" stroke-width="4"/><path d="M-12 -44 l12 24 l12 -24" fill="none" stroke="#1d1d24" stroke-width="4"/>`,
  '하의':`<path d="M-44 -40 h88 l8 96 h-34 l-10 -58 l-10 58 h-34z" fill="${col}" stroke="#1d1d24" stroke-width="4"/><rect x="-44" y="-40" width="88" height="14" fill="#14161c" opacity=".35"/>`,
  '장갑':`<path d="M-30 50 v-46 q-18 -6 -14 -28 q4 -14 16 -8 q-4 -26 8 -30 q12 -2 14 22 q4 -36 18 -30 q10 4 6 36 q16 -14 24 0 q4 14 -18 40 l-4 44z" fill="${col}" stroke="#1d1d24" stroke-width="4"/><rect x="-32" y="42" width="66" height="18" rx="4" fill="#14161c" opacity=".5"/>`,
  '신발':`<path d="M-30 -48 h38 v52 q40 6 54 28 v18 h-92z" fill="${col}" stroke="#1d1d24" stroke-width="4"/><rect x="-30" y="-48" width="38" height="14" fill="#14161c" opacity=".4"/><rect x="-38" y="38" width="100" height="10" fill="#14161c" opacity=".55"/>`}[slot];return d;};
function openArmorForge(){
  $('panel-backdrop').classList.remove('hidden');
  const owned=armorRecipes.filter(a=>state.armorCrafted.includes(a.name));
  if(!armorSel||!owned.find(a=>a.name===armorSel))armorSel=(owned.find(a=>state.armor[a.slot]===a.name)||owned[0])?.name||null;
  const c=$('panel-content');
  if(!armorSel){c.innerHTML=`<div class="forge-ui">${forgeTabsHtml()}<div class="forge-head"><div><h2>방어구 강화</h2><small>강화할 방어구가 없습니다. 방어구 버튼의 제작소에서 먼저 제작하세요.</small></div></div></div>`;bindForgeTabs();return;}
  const a=armorByName(armorSel),L=armorLevel(a.name),maxed=L>=ARMOR_MAX,od=armorOdds(L),cost=armorEnhCost(a,L),S=ARMOR_SETS[a.set],matN=1+Math.floor(L/3),matK=S.a;
  const cur=armorStatsOf(a);const nxt=(()=>{state.armorLv[a.name]=L+1;const r=armorStatsOf(a);state.armorLv[a.name]=L;return r;})();
  const tx=o=>armorEffectText({hp:o.hp,def:o.def,atk:o.atk,skill:o.skill,speed:o.speed,gather:o.gather});
  const tick=state.inventory['하락 방지권']||0,res=lastArmorEnh?lastArmorEnh.out:'';
  const RES={success:'성공!',keep:'유지',fail:'실패',protect:'방지권 발동'};
  const list=owned.map(o=>`<button class="aset ${o.name===armorSel?'on':''}" data-asel="${o.name}" style="--c:${ARMOR_SETS[o.set].color}">${o.name}<small>+${armorLevel(o.name)}${state.armor[o.slot]===o.name?' · 장착':''}</small></button>`).join('');
  const META=[['fail','실패','(-1)','#d6455a'],['keep','유지','','#7d8794'],['success','성공','(+1)','#3fbf6f']];
  c.innerHTML=`<div class="forge-ui">${forgeTabsHtml()}
   <div class="forge-head"><div><h2>${a.name} <span class="fl">+${L}</span></h2><small>${a.slot} · ${S.name} 세트 · 현재 ${tx(cur)}${maxed?'':` → 다음 ${tx(nxt)}`}</small></div></div>
   <div class="forge-stage ${res?'res-'+res:''}">
     <svg viewBox="0 0 520 300" class="forge-scene" aria-hidden="true">
       <defs><radialGradient id="fsg"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".5"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
       <ellipse cx="260" cy="190" rx="210" ry="120" fill="url(#fsg)"/>
       <path d="M150 236 h220 l-26 20 h-168z M190 256 h140 v22 h-140z" fill="#3b3b46" stroke="#1d1d24" stroke-width="3"/>
       <path d="M120 222 h280 q10 0 6 14 h-292 q-4 -14 6 -14z" fill="#55555f" stroke="#1d1d24" stroke-width="3"/>
       <g transform="translate(258 150) scale(1.15)">${armorIcon(a.slot,S.color)}</g>
       <g class="forge-hammer"><g transform="translate(366 92) rotate(-34.5)"><rect x="-6" y="14" width="12" height="118" rx="5" fill="#7a5233" stroke="#3b2616" stroke-width="2"/>
         <rect x="-31" y="-18" width="62" height="34" rx="6" fill="#8a8f9c" stroke="#3c4048" stroke-width="3"/><rect x="-31" y="-18" width="14" height="34" rx="5" fill="#b9bfcc"/></g>
         <rect x="440" y="180" width="90" height="34" rx="14" fill="#2f4a73" stroke="#1b2c47" stroke-width="3"/><circle cx="438" cy="196" r="17" fill="#c58a62" stroke="#6b4228" stroke-width="3"/></g>
     </svg>${res?`<div class="forge-res">${RES[res]}</div>`:''}
   </div>
   <div class="arm-list">${list}</div>
   <label class="toggle"><input type="checkbox" id="protect-toggle" ${state.protection?'checked':''}> 실패 시 하락 방지권 사용 (보유 ${tick}개) <small>· 방어구 강화는 연속 성공 보상과 별개입니다</small></label>
   <div class="odds-bar">${META.map(([k,,,col])=>`<i style="flex:${Math.max(od[k],.6)};background:${col}"></i>`).join('')}</div>
   <div class="odds-grid" style="grid-template-columns:repeat(3,1fr)">${META.map(([k,n,sub,col])=>`<div><span style="color:${col}">${n}${sub}</span><b>${od[k]}%</b></div>`).join('')}</div>
   <div class="forge-act"><button id="armor-enh-btn" class="primary" ${maxed?'disabled':''}>${maxed?'최대 강화':`강화하기 · ${cost.toLocaleString()}G · ${matK} ${matN}`}</button></div>
   <small class="forge-hint">방어구는 최대 +${ARMOR_MAX} · 강화 1단계마다 체력/방어 +6%, 특수 효과 +3% (기본값 기준)</small></div>`;
  bindForgeTabs();
  c.querySelectorAll('[data-asel]').forEach(b=>b.onclick=()=>{armorSel=b.dataset.asel;lastArmorEnh=null;openArmorForge();});
  $('protect-toggle').onchange=e=>{state.protection=e.target.checked;};
  const btn=$('armor-enh-btn');if(btn)btn.onclick=()=>enhanceArmor(a.name);
}
function enhanceArmor(name){
  const a=armorByName(name);if(!a)return;const L=armorLevel(name);
  if(L>=ARMOR_MAX){toast(`이미 최대 강화 +${ARMOR_MAX}입니다.`);return;}
  const cost=armorEnhCost(a,L),matK=ARMOR_SETS[a.set].a,matN=1+Math.floor(L/3);
  if(state.gold<cost||(state.inventory[matK]||0)<matN){toast(`재료 부족: ${cost.toLocaleString()}G와 ${matK} ${matN}개 필요`);audio.sfx('error');return;}
  state.gold-=cost;spend(matK,matN);
  const od=armorOdds(L),r=Math.random()*100;let out=r<od.success?'success':r<od.success+od.keep?'keep':'fail',to=L;
  if(out==='success')to=L+1;else if(out==='fail'){if(state.protection&&(state.inventory['하락 방지권']||0)>0){spend('하락 방지권',1);out='protect';}else to=Math.max(0,L-1);}
  state.armorLv[name]=to;lastArmorEnh={out,from:L,to};
  toast({success:`강화 성공! ${name} +${to}`,keep:`변화 없음 · +${to} 유지`,fail:`실패! +${to}로 하락`,protect:'실패! 하락 방지권이 단계를 지켜 주었습니다.'}[out]);
  audio.sfx(out==='success'?'enhance_success':out==='keep'?'enhance_start':out==='protect'?'equip':'enhance_fail');
  recalcMaxHp();state.hp=Math.min(state.hp,state.maxHp);updateHud();save();openArmorForge();
}
{const prev=openForge;openForge=function(){if(forgeTab==='armor'){openArmorForge();return;}prev();const ui=document.querySelector('#panel-content .forge-ui');if(ui){ui.insertAdjacentHTML('afterbegin',forgeTabsHtml());bindForgeTabs();}};}
if(window.__dbg)Object.assign(window.__dbg,{armorRecipes,armorBonuses:()=>armorBonuses(),enhanceArmor,openArmorForge,armorPanel,statPointsLeft,ARMOR_SETS,recalcMaxHp:()=>recalcMaxHp(),setForgeTab:t=>{forgeTab=t;},armorLevel});


// =====================================================================================
// v2.6 — SET-SPECIFIC 5-PIECE EFFECTS + ARMOR SHOWN ON THE CHARACTER
// =====================================================================================
const SET_FX=[
  ['응급처치','몬스터 처치 시 최대 체력의 3% 회복'],
  ['마력 순환','스킬 재사용 대기시간 12% 감소'],
  ['고대의 가호','받는 공격의 10%를 완전히 무효화'],
  ['서리 일격','적중 시 18% 확률로 적을 빙결(공격 지연, 보스 제외)'],
  ['용암 폭발','적중 시 12% 확률로 공격력의 70% 추가 폭발 피해'],
  ['모래바람','이동 속도 +8%, 회피 재사용 대기시간 30% 감소'],
  ['독안개','적중 시 20% 확률로 3초간 독 (초당 공격력의 15%)'],
  ['황금의 축복','처치 골드 +15%'],
  ['질풍','평타 간격 15% 단축, 이동 속도 +5%'],
  ['생명 흡수','가한 피해의 3% 체력 회복 (적중당 최대 체력의 5% 한도)']
];
ARMOR_SETS.forEach((S,i)=>{S.fxName=SET_FX[i][0];S.fx=SET_FX[i][1];});
const NAME2REC=Object.fromEntries(armorRecipes.map(a=>[a.name,a]));
function activeSet(){let set=-1,n=0;const cnt={};for(const sl of SLOTS){const r=NAME2REC[state.armor[sl]];if(r){cnt[r.set]=(cnt[r.set]||0)+1;if(cnt[r.set]>n){n=cnt[r.set];set=r.set;}}}return n>=5?set:-1;}
function swingCd(){return activeSet()===8?272:320;}
function dodgeCd(){return activeSet()===5?770:1100;}
{const prev=armorBonuses;armorBonuses=function(){const b=prev(),a=activeSet();if(a===5)b.speed*=1.08;else if(a===8)b.speed*=1.05;b.speed=Math.min(b.speed,1.5);return b;};recalcMaxHp();}
{let inProc=false;const prev=damageEnemy;
 damageEnemy=function(e,a){
   const alive=!!e&&!e.dead,set=alive?activeSet():-1;
   prev(e,a);
   if(inProc||!alive||set<0||!(a>0))return;
   const pos=e.group?e.group.position.clone():null,R=Math.random();
   const extra=(x,color,fx)=>{if(!e||e.dead)return;inProc=true;try{damageEnemy(e,Math.max(1,Math.round(x)));}finally{inProc=false;}if(fx&&pos)effect(pos,color,fx);};
   if(set===3&&R<.18&&!e.dead&&!e.boss){e.attack=Math.min(1.6,(e.attack||0)+1.2);if(pos)effect(pos,0x9deeff,5);}
   else if(set===4&&R<.12)extra(a*.7,0xff7a2a,8);
   else if(set===6&&R<.20){for(let k=1;k<=3;k++)setTimeout(()=>{if(e&&!e.dead&&state.started)extra(a*.15,0x8aff6a,2);},k*1000);}
   else if(set===9){const h=Math.min(a*.03,state.maxHp*.05);if(h>0&&state.hp>0)state.hp=Math.min(state.maxHp,state.hp+h);}
 };}
{const prev=onEnemyKilled;onEnemyKilled=function(e){const g0=state.gold,a=activeSet();prev(e);
  if(a===0&&state.hp>0)state.hp=Math.min(state.maxHp,state.hp+state.maxHp*.03);
  if(a===7&&state.gold>g0){const x=Math.round((state.gold-g0)*.15);state.gold+=x;state.goldEarned=(state.goldEarned||0)+x;}};}
{const prev=hurtPlayer;hurtPlayer=function(raw,l){if(hasRelic('crest'))raw=Math.round(raw*.88);if(activeSet()===2&&state.started&&performance.now()>=invulnUntil&&Math.random()<.10){effect(player.position.clone(),0xe6d2a0,4);return false;}return prev(raw,l);};}
{const prev=tickExpandedWorld;tickExpandedWorld=function(dt){prev(dt);if(activeSet()===1&&state.started)for(const k of ['q','e','r'])if(state.cooldown[k]>0)state.cooldown[k]=Math.max(0,state.cooldown[k]-dt*.14);};}

// ---- armor shown on the character (rebuilt whenever the equipped set changes)
{
  const armorVis=new THREE.Group();player.add(armorVis);
  const GEO={sph:new THREE.SphereGeometry(1,14,10),dome:new THREE.SphereGeometry(1,16,10,0,Math.PI*2,0,Math.PI*.62),cone:new THREE.ConeGeometry(1,1,6),box:new THREE.BoxGeometry(1,1,1),tor:new THREE.TorusGeometry(1,.14,6,18),oct:new THREE.OctahedronGeometry(1),cyl:new THREE.CylinderGeometry(1,1,1,10)};
  const mc={};const MAT=(c,e=0,m=.55,r=.38)=>{const k=[c,e,m,r].join();return mc[k]??=new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:r,emissive:e?c:0x000000,emissiveIntensity:e});};
  const px=(g,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);o.castShadow=true;armorVis.add(o);return o;};
  const num=c=>parseInt(c.slice(1),16);
  const lighten=(c,f)=>{const r=Math.min(255,((c>>16)&255)*f),g=Math.min(255,((c>>8)&255)*f),b=Math.min(255,(c&255)*f);return (r<<16)|(g<<8)|b;};
  let sig='';
  const origVis=[helm,crest,chestPlate,chestEmblem];
  function build(){
    while(armorVis.children.length)armorVis.remove(armorVis.children[0]);
    const worn={};for(const sl of SLOTS){const r=NAME2REC[state.armor[sl]];if(r)worn[sl]=r;}
    helm.visible=!worn['머리'];crest.visible=!worn['머리'];chestPlate.visible=!worn['상의'];chestEmblem.visible=!worn['상의'];
    for(const sl of SLOTS){const r=worn[sl];if(!r)continue;const S=ARMOR_SETS[r.set],c=num(S.color),t=r.tier,em=.06+.035*t;
      const main=MAT(c,em),trim=MAT(lighten(c,1.35),.22+.03*t,.7,.25),glow=MAT(lighten(c,1.2),1.0,.2,.4),si=r.set;
      if(sl==='머리'){
        px(GEO.dome,main,0,1.76,0,.31,.31,.31);
        if(si===0)px(GEO.cone,MAT(0xd6455a,0,.2,.7),0,2.04,-.02,.09,.32,.09);
        if(si===1)for(const a of [-.7,0,.7])px(GEO.oct,glow,Math.sin(a)*.2,2.08-Math.abs(a)*.12,Math.cos(a)*.2-.02,.07,.2,.07);
        if(si===2){px(GEO.tor,MAT(0xd6ad62,0,.8,.3),0,1.78,0,.3,.3,.3,Math.PI/2);}
        if(si===3)for(const sd of [-1,1])px(GEO.cone,MAT(0xcff6ff,.35,.2,.15),sd*.2,2.05,0,.07,.38,.07,0,0,sd*-.35);
        if(si===4)for(const sd of [-1,1]){px(GEO.cone,MAT(0x2b2523,0,.4,.5),sd*.24,2.0,0,.07,.4,.07,0,0,sd*-.6);px(GEO.sph,glow,sd*.34,2.17,0,.05,.05,.05);}
        if(si===5){px(GEO.tor,MAT(0xe8d8b0,0,0,.9),0,1.9,0,.3,.3,.3,Math.PI/2);px(GEO.sph,MAT(0xe8d8b0,0,0,.9),0,2.0,0,.22,.18,.22);}
        if(si===6){px(GEO.sph,MAT(0x3d4a30,0,.1,.9),0,1.74,-.04,.33,.3,.33);for(const sd of [-1,1])px(GEO.dome,MAT(sd>0?0x8aff6a:0xc86aff,.9,0,.6),sd*.2,2.0,0,.12,.1,.12);}
        if(si===7)for(let i=0;i<5;i++){const a=i/5*Math.PI*2;px(GEO.cone,MAT(0xffd04a,.5,.8,.25),Math.sin(a)*.24,2.04,Math.cos(a)*.24,.05,.2,.05);}
        if(si===8){px(GEO.tor,glow,0,2.3,0,.26,.26,.26,Math.PI/2);for(const sd of [-1,1])px(GEO.cone,MAT(0xffffff,.4,.1,.5),sd*.3,1.8,-.05,.05,.3,.05,0,0,sd*-1.2);}
        if(si===9){for(const sd of [-1,1]){px(GEO.cone,MAT(0x1c1430,0,.4,.5),sd*.28,2.05,-.02,.07,.5,.07,0,0,sd*-.75);px(GEO.sph,glow,sd*.12,1.7,.27,.04,.03,.03);}}
        px(GEO.box,t>=6?MAT(0x9dffff,1.0,0,.4):MAT(0x14161c,0,.2,.6),0,1.69,.26,.17,.03,.03);
      }
      if(sl==='상의'){
        px(GEO.sph,main,0,1.02,.17,.43,.4,.27);px(GEO.tor,trim,0,.63,0,.37,.37,.37,Math.PI/2);
        for(const sd of [-1,1]){px(GEO.sph,main,sd*.4,1.36,0,.29,.21,.29);
          if(si===1)px(GEO.oct,glow,sd*.46,1.56,0,.09,.22,.09);
          if(si===3||si===9||si===4)px(GEO.cone,si===9?MAT(0x1c1430,0,.4,.5):si===4?MAT(0x2b2523,0,.4,.5):MAT(0xcff6ff,.35,.2,.15),sd*.52,1.55,0,.08,.3,.08,0,0,sd*-.6);
          if(si===7||si===2)px(GEO.tor,MAT(0xd6ad62,0,.8,.3),sd*.4,1.36,0,.27,.27,.27,Math.PI/2);
          if(si===6)px(GEO.sph,MAT(0x8aff6a,.8,0,.6),sd*.42,1.5,.06,.08,.07,.08);}
        px(GEO.oct,glow,0,1.1,.4,.11,.14,.06);
        if(si===8)for(const sd of [-1,1])px(GEO.cone,MAT(0xffffff,.35,.1,.5),sd*.34,1.25,-.38,.1,.6,.04,-.2,0,sd*-1.0);
        if(si===5)px(GEO.box,MAT(0xb04a3a,0,0,.9),0,.66,.2,.5,.46,.05);
        if(si===9)px(GEO.sph,glow,.62,1.45,0,.1,.1,.1);
      }
      if(sl==='하의'){for(const sd of [-1,1]){px(GEO.cyl,main,sd*.17,.42,0,.17,.27,.17);px(GEO.box,trim,sd*.17,.66,.06,.26,.12,.28);}
        px(GEO.cone,main,0,.62,0,.34,.3,.3);}
      if(sl==='장갑'){for(const sd of [-1,1]){px(GEO.sph,main,sd*.46,.69,.08,.17,.16,.17);px(GEO.cyl,trim,sd*.45,.83,.03,.13,.12,.13);
          if(si===3||si===4||si===9)px(GEO.cone,si===4?glow:si===9?MAT(0x1c1430,0,.4,.5):MAT(0xcff6ff,.35,.2,.15),sd*.5,.71,.22,.04,.14,.04,Math.PI/2);}}
      if(sl==='신발'){for(const sd of [-1,1]){px(GEO.box,main,sd*.17,.13,.09,.31,.23,.44);px(GEO.box,trim,sd*.17,.26,.0,.3,.08,.32);
          if(si===8)px(GEO.cone,MAT(0xffffff,.35,.1,.5),sd*.28,.16,-.1,.04,.22,.04,0,0,sd*-1.3);}}
    }
  }
  const armorSig=()=>SLOTS.map(sl=>state.armor[sl]||'').join('|');
  const prev=tickExpandedWorld;let c=0;
  tickExpandedWorld=function(dt){prev(dt);c-=dt;if(c>0)return;c=.3;const g=armorSig();if(g!==sig){sig=g;try{build();}catch(err){console.error('armor visual',err);}}};
  if(window.__dbg)Object.assign(window.__dbg,{armorVisCount:()=>armorVis.children.length,activeSet,swingCd,dodgeCd,SET_FX,damageEnemy:(...a)=>damageEnemy(...a)});
}


// =====================================================================================
// v2.7 — merchant refresh + relic level locks, final boss / ending / New Game+, melee wind-up (edited in place above)
// =====================================================================================
state.merchantRefresh??=0;state.ngPlus??=0;state.finalClears??=0;state.finalAt??=0;

// ---- New Game+ scaling: stronger monsters/bosses, better rewards
{
  const hpM=()=>1+.6*(state.ngPlus||0),dmM=()=>1+.4*(state.ngPlus||0),rwM=()=>1+.5*(state.ngPlus||0);
  const prevSpawn=spawnMonsterAt;
  spawnMonsterAt=function(...a){const e=prevSpawn.apply(this,a);if(!e||e.dummy||!state.ngPlus||e.ngDone)return e;e.ngDone=true;
    e.hp=e.maxHp=Math.round(e.maxHp*hpM());e.dmg=Math.round(e.dmg*dmM());e.xp=Math.round(e.xp*rwM());if(e.goldR)e.goldR=[Math.round(e.goldR[0]*rwM()),Math.round(e.goldR[1]*rwM())];return e;};
  const prevZB=spawnZoneBoss;
  spawnZoneBoss=function(zk){const b0=boss;prevZB(zk);if(boss&&boss!==b0&&state.ngPlus&&!boss.ngDone){boss.ngDone=true;
    boss.hp=boss.maxHp=Math.round(boss.maxHp*hpM());boss.melee=Math.round(boss.melee*dmM());boss.xp=Math.round((boss.xp||0)*rwM());boss.goldR=[Math.round(boss.goldR[0]*rwM()),Math.round(boss.goldR[1]*rwM())];state.bossMaxHp=state.bossHp=boss.maxHp;}};
}

// ---- final boss
const ZB9=['crystal','ruins','snow','volcano','desert','swamp','temple','sky','abyss'];
const FINAL_DEF={id:'zb_final',name:'종말의 군주 오메가',zone:'abyss',shape:'humanoid',color:0xff2e63,size:4.4,hp:520000,melee:320,xp:0,gold:[200000,260000],arena:[655,300],spd:2.4};
const finalReady=()=>ZB9.every(k=>(state.zoneBossKills[k]||0)>0);
const finalProgress=()=>ZB9.filter(k=>(state.zoneBossKills[k]||0)>0).length;
function spawnFinalBoss(){
  if(boss||state.dungeonActive)return;
  ZONE_BOSSES.__final=FINAL_DEF;try{spawnZoneBoss('__final');}finally{delete ZONE_BOSSES.__final;}
  const e=boss;if(!e||e.id!=='zb_final')return;
  e.zoneBoss=false;e.finalBoss=true;setBossBar(`${FINAL_DEF.name} · 최종 보스`);
  toast('종말의 군주 오메가가 깨어났습니다!');shake(.5,.6);
}
// altar in the abyss world that marks the final arena
const finalAltar=new THREE.Group();
{const m1=new THREE.MeshStandardMaterial({color:0x1b1326,roughness:.7,metalness:.3}),glow=new THREE.MeshStandardMaterial({color:0x666666,emissive:0x333333,emissiveIntensity:1,roughness:.4});
 const base=new THREE.Mesh(new THREE.CylinderGeometry(3.2,3.6,.5,12),m1);base.position.y=.25;finalAltar.add(base);
 for(let i=0;i<6;i++){const a=i/6*Math.PI*2,p=new THREE.Mesh(new THREE.BoxGeometry(.7,4+(i%2)*1.2,.7),m1);p.position.set(Math.cos(a)*2.8,2.3,Math.sin(a)*2.8);finalAltar.add(p);}
 const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.9),glow);orb.position.y=2.6;finalAltar.add(orb);finalAltar.userData={orb,glow};
 finalAltar.position.set(655,0,300);scene.add(finalAltar);}
{
  let fbClock=0,msgAt=0,lastReady=null;
  const prevT=tickZoneBosses;
  tickZoneBosses=function(dt){
    prevT(dt);
    finalAltar.userData.orb.rotation.y+=dt;
    fbClock-=dt;if(fbClock>0)return;fbClock=1;
    const rd=finalReady();if(rd!==lastReady){lastReady=rd;const g=finalAltar.userData.glow;g.color.setHex(rd?0xff2e63:0x666666);g.emissive?.setHex?.(rd?0xff2e63:0x333333);g.emissiveIntensity=rd?1.8:1;}
    if(boss||state.dungeonActive||currentRoom)return;
    if(Math.hypot(player.position.x-655,player.position.z-300)>22)return;
    if(!rd){if(Date.now()>msgAt){msgAt=Date.now()+9000;toast(`최종 보스의 문은 닫혀 있습니다 · 지역 보스 9종 처치 필요 (${finalProgress()}/9)`);}return;}
    if(Date.now()>=state.finalAt)spawnFinalBoss();
  };
}
// ---- ending
function fmtTime(sec){sec=Math.floor(sec||0);return `${Math.floor(sec/3600)}시간 ${Math.floor(sec%3600/60)}분`;}
function showEnding(){
  const n=state.ngPlus||0;let armed=false;
  $('panel-backdrop').classList.remove('hidden');
  $('panel-content').innerHTML=`<div class="ending"><h2>✦ 에필로그 ✦</h2>
   <p>종말의 군주 오메가가 무너지자, 아홉 개의 땅을 덮고 있던 어둠이 걷혔다.</p>
   <p>수정의 동굴에도, 서리의 평원에도, 심연의 끝에도 — 오랜만에 바람이 불었다.</p>
   <p>검 한 자루에서 시작한 여정은 이제 전설이 되어 대장간 불빛 속에 남는다.</p>
   <p><b>— 무기 진화 RPG · 끝 —</b></p>
   <div class="end-stats">회차 ${n+1} · 레벨 ${state.level} · 무기 ${state.weaponName} +${state.weaponLevel}<br>처치 ${state.kills} · 보스 ${state.bossKills||0} · 플레이 ${fmtTime(state.playSeconds)} · 엔딩 ${state.finalClears}회</div>
   <div class="end-btns"><button id="end-cont">계속 플레이</button><button id="end-ng">새 회차 시작 (NG+${n+1})</button></div>
   <p class="sub">계속 플레이: 그대로 모험을 이어갑니다 (오메가는 30분 뒤 다시 도전 가능).<br>새 회차: 레벨·장비·유물을 유지한 채 몬스터와 보스가 강해지고(+60% 체력, +40% 공격, 보상 +50%) 지역 보스 기록이 초기화됩니다.</p></div>`;
  $('end-cont').onclick=()=>$('panel-backdrop').classList.add('hidden');
  $('end-ng').onclick=()=>{
    if(!armed){armed=true;$('end-ng').textContent='정말 시작할까요? 한 번 더 누르세요';return;}
    startNewCycle();$('panel-backdrop').classList.add('hidden');
  };
}
function startNewCycle(){
  state.ngPlus=(state.ngPlus||0)+1;state.zoneBossKills={};state.zoneBossAt={};state.finalAt=0;
  for(const e of [...enemies]){if(e.boss)continue;e.dead=true;scene.remove(e.group);}
  if(boss)despawnBoss(boss);
  if(player.position.x>500)leaveWorld();else player.position.set(0,0,3);
  state.hp=state.maxHp;updateHud();save();
  toast(`새 회차 시작! NG+${state.ngPlus} — 몬스터가 더 강해졌습니다.`);
}
{
  const prevK=onBossKilled;
  onBossKilled=function(e){
    prevK(e);if(!e||!e.finalBoss)return;
    state.finalClears=(state.finalClears||0)+1;state.finalAt=Date.now()+30*60000;
    const m=1+.5*(state.ngPlus||0),g=Math.round((FINAL_DEF.gold[0]+Math.random()*(FINAL_DEF.gold[1]-FINAL_DEF.gold[0]))*m);
    state.gold+=g;state.goldEarned+=g;addItem('빛나는 파편',30);addItem('하락 방지권',5);addItem('마력 결정',20);
    toast(`오메가 처치! +${g}G · 빛나는 파편 30 · 하락 방지권 5`);updateHud();save();
    setTimeout(showEnding,2200);
  };
}
ACH.push({id:'a'+ACH.length,name:'세계의 끝',desc:'최종 보스 종말의 군주 오메가 처치',get:()=>state.finalClears||0,goal:1,gold:300000});
ACH.push({id:'a'+ACH.length,name:'회차의 길',desc:'새 회차(NG+) 시작',get:()=>state.ngPlus||0,goal:1,gold:100000});
if(window.__dbg)Object.assign(window.__dbg,{spawnFinalBoss,finalReady,showEnding,startNewCycle,RELIC_LV,get ngPlus(){return state.ngPlus;},finalAltar,onBossKilled:(...a)=>onBossKilled(...a),tickZoneBosses:(...a)=>tickZoneBosses(...a)});


// =====================================================================================
// v2.8 — automation devices: crafted at the 제작소, installed at signposts in gathering areas.
//        Each device produces materials in real time (also while the game is closed), up to a buffer cap; collect from the panel.
// =====================================================================================
state.autoStations??={};
const AUTO_DEVICES=[
  {name:'자동 채집기 Ⅰ',tier:1,sec:15,desc:'설치하면 15초마다 재료 1개를 모읍니다.',req:{'철광석':40,'나무':25,'마력 결정':5}},
  {name:'자동 채집기 Ⅱ',tier:2,sec:8, desc:'설치하면 8초마다 재료 1개를 모읍니다.',req:{'철광석':120,'마력 결정':20,'몬스터의 정수':10}},
  {name:'자동 채집기 Ⅲ',tier:3,sec:4, desc:'설치하면 4초마다 재료 1개를 모읍니다.',req:{'철광석':300,'심층 수정':20,'빛나는 파편':5}}
];
const AUTO_CAP=300;
for(const d of AUTO_DEVICES)if(!craftRecipes.some(r=>r.name===d.name))craftRecipes.push({name:d.name,desc:d.desc+` (보관 최대 ${AUTO_CAP}개, 수거 필요)`,req:d.req});
const STATIONS=[
  {id:'forest_iron',label:'숲 철광석 채집소',item:'철광석',pos:[-26,-26.5],zone:'forest'},
  {id:'volcano_iron',label:'화산 철광석 채집소',item:'철광석',pos:[118,58],zone:'volcano'},
  {id:'crystal_mana',label:'수정 광산 마력 결정 채집소',item:'마력 결정',pos:[-20.2,-84.9],zone:'crystal'},
  {id:'snow_frost',label:'설원 서리 결정 채집소',item:'서리 결정',pos:[-21,99.5],zone:'snow'},
  {id:'desert_silver',label:'사막 은 광석 채집소',item:'은 광석',pos:[93,-127],zone:'desert'},
  {id:'temple_deep',label:'신전 심층 수정 채집소',item:'심층 수정',pos:[660,-262],zone:'temple'},
  {id:'abyss_deep',label:'심연 심층 수정 채집소',item:'심층 수정',pos:[660,262],zone:'abyss'}
];
const stationState=id=>(state.autoStations[id]??={dev:0,last:Date.now(),buf:0});
function accrueStation(id){
  const st=stationState(id);if(!st.dev)return st;const iv=AUTO_DEVICES[st.dev-1].sec*1000,now=Date.now();
  if(st.buf>=AUTO_CAP){st.buf=AUTO_CAP;st.last=now;return st;}
  const n=Math.floor((now-st.last)/iv);if(n>0){st.buf=Math.min(AUTO_CAP,st.buf+n);st.last+=n*iv;if(st.buf>=AUTO_CAP)st.last=now;}
  return st;
}
const stationMeshes={};
for(const S of STATIONS)window.clearPropsAround?.(S.pos[0],S.pos[1],2.6);
{const wood=new THREE.MeshStandardMaterial({color:0x6b4a2b,roughness:.9}),metal=new THREE.MeshStandardMaterial({color:0x8d949e,metalness:.7,roughness:.4});
 for(const S of STATIONS){
   const g=new THREE.Group();g.position.set(S.pos[0],0,S.pos[1]);
   const post=new THREE.Mesh(new THREE.BoxGeometry(.18,2.2,.18),wood);post.position.y=1.1;g.add(post);
   const board=new THREE.Mesh(new THREE.BoxGeometry(1.5,.8,.1),wood);board.position.set(0,2.0,0);g.add(board);
   const gear=new THREE.Mesh(new THREE.TorusGeometry(.26,.08,6,10),metal);gear.position.set(0,2.0,.08);g.add(gear);
   const lamp=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),new THREE.MeshStandardMaterial({color:0x555555,emissive:0x222222,emissiveIntensity:1}));lamp.position.set(0,2.55,0);g.add(lamp);
   const base=new THREE.Mesh(new THREE.CylinderGeometry(.5,.6,.2,8),new THREE.MeshStandardMaterial({color:0x5a5a60,roughness:.9}));base.position.y=.1;g.add(base);
   scene.add(g);stationMeshes[S.id]={g,gear,lamp};
 }}
const nearStation=()=>{if(currentRoom||state.dungeonActive)return null;for(const S of STATIONS){if(Math.hypot(player.position.x-S.pos[0],player.position.z-S.pos[1])<3.6)return S;}return null;};
function stationPanel(S){
  const st=accrueStation(S.id),dev=st.dev?AUTO_DEVICES[st.dev-1]:null;
  const c=$('panel-content');$('panel-backdrop').classList.remove('hidden');
  const have=AUTO_DEVICES.map((d,i)=>({d,i,n:state.inventory[d.name]||0}));
  c.innerHTML=`<h2>⚙ ${S.label}</h2><p class="sub">제작소에서 만든 자동 채집기를 설치하면 <b>${S.item}</b>이(가) 저절로 모입니다. 게임을 꺼 둔 동안에도 모이며, 보관함이 가득(${AUTO_CAP}개) 차면 멈춥니다.</p>
   <div class="item-card"><h3>설치된 장치</h3><p>${dev?`${dev.name} · ${dev.sec}초마다 ${S.item} 1개`:'없음'}</p><p>보관 중: <b>${st.buf} / ${AUTO_CAP}</b> ${S.item}</p>
    <button id="st-collect" ${st.buf?'':'disabled'}>전부 수거</button> ${dev?'<button id="st-remove">장치 회수</button>':''}</div>
   <div class="panel-grid">${have.map(h=>`<div class="item-card"><h3>${h.d.name}</h3><p>${h.d.sec}초마다 1개 · 보유 ${h.n}개</p><button data-st-install="${h.i}" ${h.n?'':'disabled'}>설치${dev&&st.dev===h.d.tier?' (교체)':''}</button></div>`).join('')}</div>
   <p class="sub">장치는 제작소(제작 목록)에서 만들 수 있습니다. 설치 시 기존 장치는 인벤토리로 돌아옵니다.</p>`;
  $('st-collect').onclick=()=>{const s2=accrueStation(S.id);if(!s2.buf)return;addItem(S.item,s2.buf);toast(`${S.item} ×${s2.buf} 수거`);s2.buf=0;s2.last=Date.now();audio.sfx('equip');updateHud();save();stationPanel(S);};
  const rm=$('st-remove');if(rm)rm.onclick=()=>{const s2=accrueStation(S.id);addItem(AUTO_DEVICES[s2.dev-1].name,1);s2.dev=0;save();stationPanel(S);};
  c.querySelectorAll('[data-st-install]').forEach(b=>b.onclick=()=>{const d=AUTO_DEVICES[+b.dataset.stInstall],s2=accrueStation(S.id);if((state.inventory[d.name]||0)<1)return;
    if(s2.dev)addItem(AUTO_DEVICES[s2.dev-1].name,1);spend(d.name,1);s2.dev=d.tier;s2.last=Date.now();audio.sfx('craft');toast(`${d.name} 설치 완료`);save();stationPanel(S);});
}
{const prevNear=nearTarget;nearTarget=function(){if(nearStation())return {type:'station'};return prevNear();};
 const prevInter=interact;interact=function(){if(isPaused())return;const S=nearStation();if(S){stationPanel(S);audio.sfx('panel_open');return;}prevInter();};
 const prevUpd=updateInteract;updateInteract=function(){const S=nearStation();if(S){const h=$('interact-hint');h.classList.remove('hidden');h.textContent=`F · ${S.label} 자동화 창`;return;}prevUpd();};
 const prevTick=tickExpandedWorld;let sc=0;
 tickExpandedWorld=function(dt){prevTick(dt);for(const k in stationMeshes)stationMeshes[k].gear.rotation.z+=dt*(state.autoStations[k]?.dev?1.5:0);
   sc-=dt;if(sc>0)return;sc=1;for(const S of STATIONS){const st=accrueStation(S.id),m=stationMeshes[S.id].lamp.material,on=st.dev>0;m.color.setHex(st.buf>=AUTO_CAP?0xff5a3c:on?0x5aff8a:0x555555);m.emissive?.setHex?.(st.buf>=AUTO_CAP?0xff5a3c:on?0x2fd060:0x222222);}};}
if(window.__dbg)Object.assign(window.__dbg,{STATIONS,AUTO_DEVICES,accrueStation,stationPanel,stationState,craftRecipes,enhProbs});


// v2.9 — 상인 하락 방지권 가격: 기본가는 무기 강화 단계에 비례, 거기에 '최근 구매 횟수'만큼 ×1.25씩 누적 (5분마다 1회분 감소)
state.ticketBuy??={n:0,t:Date.now()};
const ticketRecent=()=>Math.max(0,(state.ticketBuy.n||0)-Math.floor((Date.now()-(state.ticketBuy.t||0))/300000));
const ticketBase=()=>Math.round((300+7*state.weaponLevel*state.weaponLevel)/10)*10;
const ticketPrice=()=>Math.round(ticketBase()*Math.pow(1.25,ticketRecent())/10)*10;
{const prevOM=openMerchant,prevBuy=buyMerchant;
 openMerchant=function(){for(const p of state.merchantStock)if(p.kind==='item'&&p.cid==='ticket'){p.price=ticketPrice();p.desc=`강화 실패·나락 시 단계 하락 방지 1회 · 기본가는 강화 단계에 비례, 최근 구매 ${ticketRecent()}회 (사면 비싸지고 5분마다 1회씩 회복)`;}prevOM();};
 buyMerchant=function(i){const p=state.merchantStock[i];if(p&&p.cid==='ticket'&&state.gold>=p.price){const r=ticketRecent();state.ticketBuy={n:r+1,t:Date.now()};}prevBuy(i);};}
if(window.__dbg)Object.assign(window.__dbg,{ticketPrice,ticketBase,ticketRecent,openMerchant:(...a)=>openMerchant(...a),spawnMerchant:(...a)=>spawnMerchant(...a),buyMerchant:(...a)=>buyMerchant(...a)});


// =====================================================================================
// v3.0 — Admin panel (password protected). Open: tap the gold counter (or the intro footer) 7 times quickly, or press ` (backquote).
//        NOTE: this is a client-side game, so the password only keeps casual players out; anyone who reads game.js can bypass it.
// =====================================================================================
const ADMIN_HASH='06450fbf969aadb622e7fd8f614e2b71c1823c725213dbc426ea20a7fa0b96f9';
const adm={god:false,one:false,speed:1,unlocked:false,fails:0,lockUntil:0};
function sha256(msg){
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const b=[...new TextEncoder().encode(msg)],l=b.length*8;b.push(0x80);while(b.length%64!==56)b.push(0);
  for(let i=7;i>=0;i--)b.push(i>3?0:(l>>>(i*8))&255);
  let h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const rr=(x,n)=>(x>>>n)|(x<<(32-n));
  for(let o=0;o<b.length;o+=64){const w=new Array(64);for(let i=0;i<16;i++)w[i]=(b[o+i*4]<<24)|(b[o+i*4+1]<<16)|(b[o+i*4+2]<<8)|b[o+i*4+3];
    for(let i=16;i<64;i++){const s0=rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3),s1=rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)|0;}
    let [A,B,C,D,E,F,G_,H]=h;
    for(let i=0;i<64;i++){const S1=rr(E,6)^rr(E,11)^rr(E,25),ch=(E&F)^(~E&G_),t1=(H+S1+ch+K[i]+w[i])|0,S0=rr(A,2)^rr(A,13)^rr(A,22),mj=(A&B)^(A&C)^(B&C),t2=(S0+mj)|0;H=G_;G_=F;F=E;E=(D+t1)|0;D=C;C=B;B=A;A=(t1+t2)|0;}
    h=[(h[0]+A)|0,(h[1]+B)|0,(h[2]+C)|0,(h[3]+D)|0,(h[4]+E)|0,(h[5]+F)|0,(h[6]+G_)|0,(h[7]+H)|0];
  }
  return h.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
{ // hooks for god mode / one-hit / speed
  const pH=hurtPlayer;hurtPlayer=function(...a){if(adm.god)return;return pH.apply(this,a);};
  const pD=damageEnemy;damageEnemy=function(e,a){if(adm.one&&!e.dead)a=Math.max(a,e.hp+1);return pD(e,a);};
  const pA=armorBonuses;armorBonuses=function(){const b=pA();if(adm.speed!==1)b.speed*=adm.speed;return b;};
}
function adminKnownItems(){
  const s=new Set(Object.keys(state.inventory));
  for(const r of craftRecipes)Object.keys(r.req||{}).forEach(k=>s.add(k));
  for(const r of armorRecipes)Object.keys(r.req||{}).forEach(k=>s.add(k));
  for(const k of ARMOR_SETS||[]){if(k.a)s.add(k.a);if(k.b)s.add(k.b);}
  for(const c of CONSUMABLES)s.add(c.name);
  ['하락 방지권','강화 부적','정예 몬스터 핵','빛나는 파편'].forEach(k=>s.add(k));
  return [...s].sort((a,b)=>a.localeCompare(b,'ko'));
}
function adminRefresh(){recalcMaxHp();updateHud();save();adminPanel();}
function adminLogin(msg=''){
  $('panel-backdrop').classList.remove('hidden');const c=$('panel-content');
  c.innerHTML=`<h2>🔒 관리자</h2><p class="sub">비밀번호를 입력하세요.</p>${msg?`<p style="color:#ff8a8a">${msg}</p>`:''}<input id="adm-pw" type="password" autocomplete="off" style="font-size:16px;padding:8px;width:min(260px,80%)"> <button id="adm-go">확인</button>`;
  c.onkeydown=e=>e.stopPropagation();c.onkeyup=e=>e.stopPropagation();
  const go=()=>{
    if(Date.now()<adm.lockUntil){adminLogin(`${Math.ceil((adm.lockUntil-Date.now())/1000)}초 뒤에 다시 시도하세요.`);return;}
    if(sha256('weapon-evolution:'+$('adm-pw').value)===ADMIN_HASH){adm.unlocked=true;adm.fails=0;adminPanel();}
    else{adm.fails++;if(adm.fails>=5){adm.lockUntil=Date.now()+60000;adm.fails=0;}adminLogin('비밀번호가 틀렸습니다.');}
  };
  $('adm-go').onclick=go;$('adm-pw').onkeydown=e=>{if(e.key==='Enter')go();};setTimeout(()=>$('adm-pw')?.focus(),50);
}
function adminOpen(){adm.unlocked?adminPanel():adminLogin();}
function adminPanel(){
  const c=$('panel-content'),top=c.scrollTop;$('panel-backdrop').classList.remove('hidden');
  const items=adminKnownItems(),zones=['town','forest','crystal','ruins','snow','volcano'],bossKeys=Object.keys(ZONE_BOSSES);
  const btn=(a,l,x='')=>`<button data-adm="${a}" ${x}>${l}</button>`;
  const row=(t,h)=>`<div class="item-card"><h3>${t}</h3>${h}</div>`;
  c.innerHTML=`<h2>🛠 관리자 패널</h2><p class="sub">Lv.${state.level} · ${state.gold.toLocaleString()}G · 무기 +${state.weaponLevel} · 회차 NG+${state.ngPlus||0}</p>
  <div class="panel-grid">
  ${row('골드',[1e5,1e6,1e7,1e8].map(v=>btn('gold',`+${(v).toLocaleString()}`,`data-v="${v}"`)).join(' ')+btn('goldset','0으로'))}
  ${row('레벨',`<input id="adm-lv" type="number" min="1" max="${MAX_LEVEL}" value="${state.level}" style="width:70px"> ${btn('level','설정')} ${btn('hp','체력 회복')} ${btn('statreset','스탯 초기화')}`)}
  ${row('무기 강화',`<input id="adm-enh" type="number" min="0" max="${MAX_ENH}" value="${state.weaponLevel}" style="width:70px"> ${btn('enh','설정')} ${btn('allweapons','무기 전부 해금')}<br>${btn('tickets','방지권 +20')} ${btn('charms','강화 부적 +20')} ${btn('ticketreset','상인 방지권 가격 초기화')}`)}
  ${row('아이템 지급',`<select id="adm-item" style="max-width:100%">${items.map(i=>`<option>${i}</option>`).join('')}</select> ×<input id="adm-qty" type="number" value="100" style="width:70px"> ${btn('give','지급')}<br>${btn('allmats','모든 재료 ×500')}`)}
  ${row('유물',Object.entries(RELICS).map(([k,r])=>`<label style="display:block"><input type="checkbox" data-relic="${k}" ${state.relics.includes(k)?'checked':''}> ${r.name} <small>(${RELIC_RARITY[k]||'일반'})</small></label>`).join('')+btn('allrelics','전부 지급')+' '+btn('norelics','전부 회수'))}
  ${row('방어구',`<select id="adm-set">${ARMOR_SETS.map((s,i)=>`<option value="${i}">${s.name}</option>`).join('')}</select> ${btn('equipset','세트 제작+장착')} <br><input id="adm-alv" type="number" min="0" max="${ARMOR_MAX}" value="${ARMOR_MAX}" style="width:60px"> ${btn('armorlv','전체 방어구 강화 단계 설정')} ${btn('allarmor','방어구 전부 제작')}`)}
  ${row('이동',zones.map(z=>btn('tp',z,`data-v="${z}"`)).join(' ')+'<br>'+btn('tp','desert','data-v="desert"')+' '+btn('tp','swamp','data-v="swamp"')+' '+PORTAL_WORLDS.map(w=>btn('world',w.key,`data-v="${w.key}"`)).join(' ')+'<br>'+btn('leaveworld','포털 월드에서 나가기'))}
  ${row('보스',bossKeys.map(k=>btn('boss',k,`data-v="${k}"`)).join(' ')+'<br>'+btn('finalboss','최종 보스')+' '+btn('unlockfinal','지역 보스 9종 처치 기록')+' '+btn('finalreset','오메가 쿨타임 초기화')+' '+btn('killboss','보스 제거')+'<br>회차 NG+ <input id="adm-ng" type="number" min="0" value="${state.ngPlus||0}" style="width:60px"> '+btn('ng','설정'))}
  ${row('전투 · 월드',`${btn('god',adm.god?'무적 ON (끄기)':'무적 OFF (켜기)')} ${btn('one',adm.one?'원킬 ON (끄기)':'원킬 OFF (켜기)')}<br>이동속도 ×<input id="adm-spd" type="number" step="0.1" min="0.5" max="4" value="${adm.speed}" style="width:60px"> ${btn('speed','적용')}<br>${btn('killall','일반 몬스터 전부 제거')} ${btn('merchant','상인 소환')} ${btn('save','저장')}`)}
  ${row('위험',btn('wipe','세이브 삭제(확인 필요)'))}
  </div><p class="sub">닫으려면 패널 바깥을 누르거나 닫기 버튼을 사용하세요. 이 패널은 이 기기에서만 동작합니다.</p>`;
  c.scrollTop=top;c.onkeydown=e=>e.stopPropagation();c.onkeyup=e=>e.stopPropagation();
  const num=id=>+$(id).value;
  c.querySelectorAll('[data-relic]').forEach(x=>x.onchange=()=>{const k=x.dataset.relic;state.relics=state.relics.filter(r=>r!==k);if(x.checked)state.relics.push(k);save();});
  c.querySelectorAll('[data-adm]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.adm,v=b.dataset.v;
    switch(a){
      case 'gold':state.gold+=+v;state.goldEarned=(state.goldEarned||0)+(+v);break;
      case 'goldset':state.gold=0;break;
      case 'level':{state.level=Math.max(1,Math.min(MAX_LEVEL,num('adm-lv')|0));state.xp=0;recalcMaxHp();state.hp=state.maxHp;break;}
      case 'hp':recalcMaxHp();state.hp=state.maxHp;break;
      case 'statreset':state.stats={str:0,vit:0,agi:0,int:0,luk:0};break;
      case 'enh':{const L=Math.max(0,Math.min(MAX_ENH,num('adm-enh')|0));state.weaponLevel=L;state.bestEnhancement=Math.max(state.bestEnhancement||0,L);state.weaponCaps??={};state.weaponCaps[state.weaponName]=Math.max(state.weaponCaps[state.weaponName]||0,L);buildWeapon();break;}
      case 'allweapons':state.ownedWeapons=weaponTypes.map(w=>w.name);break;
      case 'tickets':addItem('하락 방지권',20);break;
      case 'charms':addItem('강화 부적',20);break;
      case 'ticketreset':state.ticketBuy={n:0,t:Date.now()};break;
      case 'give':addItem($('adm-item').value,Math.max(1,num('adm-qty')|0));break;
      case 'allmats':adminKnownItems().forEach(k=>addItem(k,500));break;
      case 'allrelics':state.relics=Object.keys(RELICS);break;
      case 'norelics':state.relics=[];break;
      case 'equipset':{const s=num('adm-set')|0;for(const r of armorRecipes)if(r.set===s){if(!state.armorCrafted.includes(r.name))state.armorCrafted.push(r.name);state.armor[r.slot]=r.name;}break;}
      case 'armorlv':{const L=Math.max(0,Math.min(ARMOR_MAX,num('adm-alv')|0));for(const r of armorRecipes){if(!state.armorCrafted.includes(r.name))state.armorCrafted.push(r.name);state.armorLv[r.name]=L;}break;}
      case 'allarmor':for(const r of armorRecipes)if(!state.armorCrafted.includes(r.name))state.armorCrafted.push(r.name);break;
      case 'tp':{if(v==='desert'){player.position.set(90,0,-100);snapCamera();}else if(v==='swamp'){player.position.set(-90,0,100);snapCamera();}else travelTo(v);$('panel-backdrop').classList.add('hidden');return;}
      case 'world':{enterWorld(v);$('panel-backdrop').classList.add('hidden');return;}
      case 'leaveworld':if(player.position.x>500)leaveWorld();$('panel-backdrop').classList.add('hidden');return;
      case 'boss':{if(boss)despawnBoss(boss);const d=ZONE_BOSSES[v];player.position.set(d.arena[0]+10,0,d.arena[1]);snapCamera();spawnZoneBoss(v);$('panel-backdrop').classList.add('hidden');return;}
      case 'finalboss':{if(boss)despawnBoss(boss);state.finalAt=0;player.position.set(660,0,300);snapCamera();spawnFinalBoss();$('panel-backdrop').classList.add('hidden');return;}
      case 'unlockfinal':ZB9.forEach(k=>state.zoneBossKills[k]=Math.max(1,state.zoneBossKills[k]||0));break;
      case 'finalreset':state.finalAt=0;break;
      case 'killboss':if(boss)despawnBoss(boss);break;
      case 'ng':state.ngPlus=Math.max(0,num('adm-ng')|0);break;
      case 'god':adm.god=!adm.god;break;
      case 'one':adm.one=!adm.one;break;
      case 'speed':adm.speed=Math.max(.5,Math.min(4,num('adm-spd')||1));break;
      case 'killall':for(const e of [...enemies]){if(e.boss)continue;e.dead=true;scene.remove(e.group);}break;
      case 'merchant':spawnMerchant();break;
      case 'save':save();toast('저장했습니다.');return;
      case 'wipe':if(b.dataset.armed){localStorage.removeItem(saveKey);location.reload();return;}b.dataset.armed=1;b.textContent='정말 삭제? 한 번 더 누르세요';return;
    }
    toast('적용: '+b.textContent.trim());adminRefresh();
  });
}
{ // triggers: 7 quick taps on the gold counter / intro footer, or the backquote key
  const tap=(el)=>{if(!el)return;let n=0,t=0;el.addEventListener('click',()=>{const now=Date.now();n=now-t<900?n+1:1;t=now;if(n>=7){n=0;adminOpen();}});};
  tap($('gold-text'));tap(document.querySelector('.intro-version'));
  window.addEventListener('keydown',e=>{if(e.code==='Backquote'&&!e.repeat&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')){e.preventDefault();adminOpen();}});
}
if(window.__dbg)Object.assign(window.__dbg,{sha256,adm,adminOpen,adminPanel,ADMIN_HASH,despawnBoss:(...a)=>despawnBoss(...a)});
