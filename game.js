import * as THREE from 'three';
import { audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const state = {
  started:false, hp:100, maxHp:100, gold:120, weaponLevel:0, weaponName:'초보자의 검',
  kills:0, bossKills:0, gathers:0, damage:0, playSeconds:0, merchantIn:90,
  inventory:{'철광석':12,'마력 결정':2,'몬스터의 정수':0,'마법 가루':0,'나무':0,'약초':0,'하락 방지권':0},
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
  return {id:i,name:`${swordPrefixes[tier]} ${swordCores[i%10]}검`,base:12+tier*2+(i%10)*.65,color:new THREE.Color().setHSL(hue,.58,.62).getHex(),rarity:['일반','고급','희귀','영웅','전설','신화','고대','초월','성역','절대'][tier],trait:trait[0],traitText:trait[1],multiplier:1+(i%10)*.012,reach:2.9+(i%5)*.16,bladeStyle:i%5,bladeWidth:.11+(i%4)*.025,bladeLength:1.15+(i%6)*.07};
});
let currentWeapon=weaponTypes[0];
state.weaponIndex ??= 0; state.ownedWeapons ??= [weaponTypes[0].name]; state.equippedSkills ??= {q:1,e:2,r:3}; state.armor ??= {}; state.armorCrafted ??= []; state.bestEnhancement ??= state.weaponLevel;
currentWeapon=weaponTypes[state.weaponIndex]||weaponTypes[0]; state.weaponName=currentWeapon.name;

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x91aeb8); scene.fog=new THREE.Fog(0x91aeb8,28,85);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,150); camera.position.set(0,8,12);
const isTouchDevice=('ontouchstart' in window)||navigator.maxTouchPoints>0;
const renderer=new THREE.WebGLRenderer({antialias:!isTouchDevice, powerPreference:'high-performance'}); renderer.setPixelRatio(Math.min(devicePixelRatio,isTouchDevice?1.5:2)); renderer.setSize(innerWidth,innerHeight); renderer.shadowMap.enabled=!isTouchDevice; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; $('game-root').prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd8edff,0x344333,2)); const sun=new THREE.DirectionalLight(0xffe2b4,2.2); sun.position.set(-10,20,8); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.MeshStandardMaterial({color:0x496b4e,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
const grid=new THREE.GridHelper(150,75,0x597a5b,0x597a5b);grid.position.y=.012;grid.material.opacity=.17;grid.material.transparent=true;scene.add(grid);
// scattered rocks, trees and glowing crystals
for(let i=0;i<85;i++){const x=(Math.random()-.5)*90,z=(Math.random()-.5)*90;if(Math.hypot(x,z)<8)continue;const tree=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.13,.22,1.5,7),new THREE.MeshStandardMaterial({color:0x59422e}));trunk.position.y=.75;tree.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(.9,2.4,7),new THREE.MeshStandardMaterial({color:[0x244c38,0x315d40,0x3d6747][i%3]}));crown.position.y=2.25;tree.add(crown);tree.position.set(x,0,z);tree.scale.setScalar(.7+Math.random()*.7);scene.add(tree);}
const player=new THREE.Group();scene.add(player);const body=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.75,5,8),new THREE.MeshStandardMaterial({color:0x293c58,roughness:.7}));body.position.y=.9;body.castShadow=true;player.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.28,12,10),new THREE.MeshStandardMaterial({color:0xe0b58f}));head.position.y=1.65;player.add(head);const weaponGroup=new THREE.Group();weaponGroup.position.set(.48,1.05,-.1);player.add(weaponGroup);
function buildWeapon__superseded1(){weaponGroup.clear();const mat=new THREE.MeshStandardMaterial({color:currentWeapon.color,metalness:.75,roughness:.25,emissive:currentWeapon.color,emissiveIntensity:Math.min(.15+state.weaponLevel*.012,1.2)});const handle=new THREE.Mesh(new THREE.CylinderGeometry(.055,.07,.65,8),new THREE.MeshStandardMaterial({color:0x4c3020}));handle.position.y=-.2;weaponGroup.add(handle);const blade=new THREE.Mesh(new THREE.BoxGeometry(.16,1.25,.09),mat);blade.position.y=.65;blade.castShadow=true;weaponGroup.add(blade);const guard=new THREE.Mesh(new THREE.BoxGeometry(.55,.09,.15),new THREE.MeshStandardMaterial({color:0xc99d50,metalness:.8}));guard.position.y=.08;weaponGroup.add(guard);const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.13+state.weaponLevel*.0015),new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL((state.weaponLevel*.037)%1,.85,.58),emissive:new THREE.Color().setHSL((state.weaponLevel*.037)%1,.85,.4),emissiveIntensity:1.3}));gem.position.y=1.25;weaponGroup.add(gem);weaponGroup.rotation.z=-.2;weaponGroup.scale.set(1+state.weaponLevel*.004,1+state.weaponLevel*.003,1+state.weaponLevel*.002);}
buildWeapon();
const enemies=[],nodes=[],effects=[];let boss=null;const enemyGeo=new THREE.SphereGeometry(.55,14,12);const enemyMat=new THREE.MeshStandardMaterial({color:0x9b594b,roughness:.8});
function addEnemy(x,z,bossFlag=false){const g=new THREE.Group();const m=new THREE.Mesh(bossFlag?new THREE.DodecahedronGeometry(1.45,1):enemyGeo,bossFlag?new THREE.MeshStandardMaterial({color:0x542c43,roughness:.65}):enemyMat.clone());m.position.y=bossFlag?1.55:.65;m.castShadow=true;g.add(m);const eyeMat=new THREE.MeshBasicMaterial({color:0xff5d52});for(const s of [-1,1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(bossFlag?.09:.055,8,8),eyeMat);eye.position.set(s*(bossFlag?.35:.16),bossFlag?1.8:.78,.48);g.add(eye);}g.position.set(x,0,z);scene.add(g);const e={group:g,mesh:m,hp:bossFlag?state.bossMaxHp:45,maxHp:bossFlag?state.bossMaxHp:45,boss:bossFlag,attack:0,dead:false};enemies.push(e);if(bossFlag){boss=e;$('boss-bar-wrap').classList.remove('hidden');}return e;}
function addNode(x,z,type){const color=type==='광석'?0x67d5e8:type==='수정'?0xb68cff:type==='약초'?0x75c86e:0xb98251;const mesh=new THREE.Mesh(type==='나무'?new THREE.CylinderGeometry(.22,.28,1.2,7):new THREE.OctahedronGeometry(.48),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.18}));mesh.position.set(x,type==='나무'?.6:.45,z);mesh.castShadow=true;scene.add(mesh);nodes.push({mesh,type,available:true});}
for(let i=0;i<12;i++){let a=Math.random()*Math.PI*2,r=9+Math.random()*25;addEnemy(Math.cos(a)*r,Math.sin(a)*r);}
for(let i=0;i<24;i++){let a=Math.random()*Math.PI*2,r=5+Math.random()*35;addNode(Math.cos(a)*r,Math.sin(a)*r,['광석','수정','약초','나무'][i%4]);}
// simple merchant stall
const merchant=new THREE.Group();merchant.position.set(5,0,-5);scene.add(merchant);const cart=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.1,1.1),new THREE.MeshStandardMaterial({color:0x765032}));cart.position.y=.8;merchant.add(cart);const canopy=new THREE.Mesh(new THREE.ConeGeometry(1.6,.8,4),new THREE.MeshStandardMaterial({color:0x8c3445}));canopy.position.y=1.8;canopy.rotation.y=Math.PI/4;merchant.add(canopy);merchant.visible=false;
const walkBounds={x0:-65,x1:65,z0:-65,z1:65}; // v0.9.1: widened/narrowed when the player is inside a room
let merchantActive=false;let last=performance.now(),toastTimer=0;const keys={};let mouseAttack=false;const touchMove={x:0,z:0};
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');toastTimer=2.5;}
function save(){const data={...state,cooldown:{q:0,e:0,r:0}};localStorage.setItem(saveKey,JSON.stringify(data));}
function addItem(name,n=1){state.inventory[name]=(state.inventory[name]||0)+n;if(!state.codex.materials.includes(name))state.codex.materials.push(name);}
function spend(name,n){if((state.inventory[name]||0)<n)return false;state.inventory[name]-=n;return true;}
function nearTarget(){let best=null,d=3;for(const n of nodes){if(!n.available)continue;const v=n.mesh.position.distanceTo(player.position);if(v<d){d=v;best={type:'node',obj:n};}}if(merchantActive&&merchant.position.distanceTo(player.position)<4)return{type:'merchant'};if(boss&&boss.group.position.distanceTo(player.position)<4)return{type:'boss'};return best;}
function interact(){const t=nearTarget();if(!t){toast('주변에 상호작용할 대상이 없습니다.');return;}if(t.type==='node'){const n=t.obj;n.available=false;n.mesh.visible=false;const item=n.type==='광석'?'철광석':n.type==='수정'?'마력 결정':n.type==='약초'?'약초':'나무';const amount=(n.type==='수정'?1:2)+armorBonuses().gather;addItem(item,amount);if(Math.random()<.08)addItem('가죽',1);state.gathers++;toast(`${item} ${amount}개 획득`);setTimeout(()=>{n.available=true;n.mesh.visible=true;},18000);}else if(t.type==='merchant')openMerchant();else if(t.type==='boss')toast('보스가 근처에 있습니다. 마우스로 공격하세요!');updateHud();save();}
function damageEnemy(e,amount){if(e.dead)return;e.hp-=amount;state.damage+=amount;if(e.boss){state.bossHp=Math.max(0,e.hp);$('boss-bar').style.width=(e.hp/e.maxHp*100)+'%';}if(e.hp<=0){e.dead=true;scene.remove(e.group);if(e.boss){state.bossKills++;state.gold+=250;addItem('몬스터의 정수',8);addItem('마력 결정',6);unlockRandomSword();toast('보스 처치! 골드 250G와 희귀 재료 획득!');$('boss-bar-wrap').classList.add('hidden');boss=null;state.bossSpawned=false;}else{state.kills++;state.gold+=12+Math.floor(Math.random()*9);addItem('몬스터의 정수',1);if(Math.random()<.2)addItem('마법 가루',1);if(Math.random()<.12)addItem('가죽',1);if(Math.random()<.08)addItem('빛나는 파편',1);toast('몬스터 처치! 골드와 재료 획득');if(enemies.filter(x=>!x.dead&&!x.boss).length<7){const a=Math.random()*6.28;addEnemy(player.position.x+Math.cos(a)*12,player.position.z+Math.sin(a)*12);}}updateHud();save();}}
function hitNearby(range,damage){let hit=false;for(const e of enemies){if(e.dead)continue;const d=e.group.position.distanceTo(player.position);if(d<range){damageEnemy(e,damage);hit=true;}}return hit;}
function effect__superseded1(position,color,scale=1){const m=new THREE.Mesh(new THREE.RingGeometry(.5,1,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.copy(position);m.position.y=.12;m.scale.setScalar(.2);scene.add(m);effects.push({mesh:m,age:0,scale});}
function attack__superseded1(){if(!state.started)return;weaponGroup.rotation.x=-.8;setTimeout(()=>weaponGroup.rotation.x=0,130);const ab=armorBonuses();const dmg=Math.round((currentWeapon.base+state.weaponLevel*2.4)*ab.atk*(state.enchant==='파괴'?1.15:1)*(state.enchant==='치명'&&Math.random()<.25?2:1));const hit=hitNearby(3.1,dmg);effect(player.position.clone(),0xe9d18c,1.8);if(!hit)toast('공격이 빗나갔습니다.');}
function useSkill__superseded1(key){if(!state.started)return;const cd=state.cooldown[key];if(cd>0){toast(`${key.toUpperCase()} 스킬 재사용 대기 ${cd.toFixed(1)}초`);return;}const unlocked=Math.max(0,state.weaponLevel);if(unlocked===0){toast('스킬은 무기 강화 +1부터 해금됩니다.');return;}const skill=skillList[Math.min(unlocked-1,99)];const base=currentWeapon.base+state.weaponLevel*3;let range=key==='q'?7:key==='e'?4.5:5.5;let multiplier=key==='q'?2.2:key==='e'?1.7:3.6;if(key==='e'){player.rotation.y+=Math.PI*2;}if(key==='r'){effect(player.position.clone(),0xff9a47,4.5);}else effect(player.position.clone(),key==='q'?0x6edaff:0xc49bff,range);const count=enemies.filter(e=>!e.dead&&e.group.position.distanceTo(player.position)<range).length;hitNearby(range,Math.round(base*multiplier));state.cooldown[key]=key==='q'?5:key==='e'?8:14;toast(`${skill.name} 발동! ${count}개 대상 범위`);}
function dodge__superseded1(){const dir=new THREE.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));player.position.add(dir.multiplyScalar(-3));player.position.y=0;}
function openPanel__superseded1(name){$('panel-backdrop').classList.remove('hidden');const c=$('panel-content');if(name==='stats'){c.innerHTML=`<h2>캐릭터 상태</h2><p class="sub">전투 능력치와 모험 기록</p><div class="panel-grid"><div class="item-card"><h3>전투 능력치</h3><div class="rowline"><span>공격력</span><b>${Math.round(currentWeapon.base+state.weaponLevel*2.4)}</b></div><div class="rowline"><span>방어력</span><b>5</b></div><div class="rowline"><span>최대 체력</span><b>${state.maxHp}</b></div><div class="rowline"><span>치명타 확률</span><b>5%</b></div><div class="rowline"><span>인챈트</span><b>${state.enchant}</b></div></div><div class="item-card"><h3>플레이 통계</h3><div class="rowline"><span>몬스터 처치</span><b>${state.kills}</b></div><div class="rowline"><span>보스 처치</span><b>${state.bossKills}</b></div><div class="rowline"><span>누적 피해량</span><b>${Math.floor(state.damage)}</b></div><div class="rowline"><span>채집 횟수</span><b>${state.gathers}</b></div><div class="rowline"><span>최고 강화</span><b>+${state.weaponLevel}</b></div></div></div>`;}
else if(name==='inventory'){const items=Object.entries(state.inventory).map(([k,v])=>`<span class="chip">${k} × ${v}</span>`).join('');c.innerHTML=`<h2>가방</h2><p class="sub">획득한 재료와 소모품</p><div class="resource-list">${items}</div><div class="item-card"><h3>하락 방지권 제작</h3><p>마력 결정 10 · 철광석 15 · 몬스터의 정수 5 · 마법 가루 20</p><button id="craft-protect">하락 방지권 제작</button> <b>보유: ${state.inventory['하락 방지권']||0}개</b></div>`;setTimeout(()=>{const b=$('craft-protect');if(b)b.onclick=craftProtection;},0);}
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
window.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyF')interact();if(e.code==='KeyQ')useSkill('q');if(e.code==='KeyE')useSkill('e');if(e.code==='KeyR')useSkill('r');if(e.code==='Space'){e.preventDefault();dodge();}});window.addEventListener('keyup',e=>keys[e.code]=false);renderer.domElement.addEventListener('click',()=>{if(state.started&&$('panel-backdrop').classList.contains('hidden'))attack();});document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>openPanel(b.dataset.panel));$('close-panel').onclick=()=>$('panel-backdrop').classList.add('hidden');$('panel-backdrop').addEventListener('click',e=>{if(e.target===$('panel-backdrop'))$('panel-backdrop').classList.add('hidden');});$('start-btn').onclick=()=>{state.started=true;$('start-screen').classList.add('intro-exit');setTimeout(()=>$('start-screen').classList.add('hidden'),850);toast('모험을 시작합니다. 몬스터를 처치해 보세요!');};
let introCameraClock=0;
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05);last=now;if(state.started){state.playSeconds+=dt;for(const k of ['q','e','r']){state.cooldown[k]=Math.max(0,state.cooldown[k]-dt);const el=$(`${k}-cd`);el.textContent=state.cooldown[k]>0?state.cooldown[k].toFixed(1)+'초':'준비';}const move=new THREE.Vector3((keys.KeyD?1:0)-(keys.KeyA?1:0)+touchMove.x,0,(keys.KeyS?1:0)-(keys.KeyW?1:0)+touchMove.z);if(move.lengthSq()>0){move.normalize();player.position.addScaledVector(move,dt*7*armorBonuses().speed);player.rotation.y=Math.atan2(move.x,move.z);weaponGroup.rotation.z=-.2;}player.position.x=THREE.MathUtils.clamp(player.position.x,walkBounds.x0,walkBounds.x1);player.position.z=THREE.MathUtils.clamp(player.position.z,walkBounds.z0,walkBounds.z1);
for(const e of enemies){if(e.dead)continue;const d=e.group.position.distanceTo(player.position);if(d<18&&d>1.3){const dir=player.position.clone().sub(e.group.position).normalize();e.group.position.addScaledVector(dir,dt*(e.boss?1.6:2.1));e.group.lookAt(player.position.x,0,player.position.z);}if(e.boss&&d<7){e.attack-=dt;if(e.attack<=0){const slam=d<3.5;state.hp=Math.max(0,state.hp-(slam?16:9)/(1+armorBonuses().def*.12));effect(player.position.clone(),0xd64b70,slam?4.2:2.8);e.attack=slam?2.2:3.1;if(state.hp<=0){state.hp=state.maxHp;player.position.set(0,0,0);state.gold=Math.max(0,state.gold-20);toast('보스의 공격에 쓰러졌습니다. 시작 지점에서 부활합니다. 골드 20G 손실');}}}else if(d<1.55){e.attack-=dt;if(e.attack<=0){state.hp=Math.max(0,state.hp-5/(1+armorBonuses().def*.12));e.attack=1.5;if(state.hp<=0){state.hp=state.maxHp;player.position.set(0,0,0);state.gold=Math.max(0,state.gold-20);toast('쓰러졌습니다. 시작 지점에서 부활합니다. 골드 20G 손실');}}}}
if(!merchantActive){state.merchantIn-=dt;if(state.merchantIn<=0)spawnMerchant();}else{state.merchantIn-=dt;if(state.merchantIn<=-35){merchantActive=false;merchant.visible=false;state.merchantIn=90;toast('떠돌이 상인이 떠났습니다.');}}
for(let i=effects.length-1;i>=0;i--){const ef=effects[i];ef.age+=dt;ef.mesh.scale.setScalar(.2+ef.age*ef.scale*2);if(ef.material)ef.material.opacity=Math.max(0,.9-ef.age);else if(ef.mesh.material)ef.mesh.material.opacity=Math.max(0,.8-ef.age);if(ef.age>.5){scene.remove(ef.mesh);effects.splice(i,1);}}if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show');}updateInteract();updateHud();if(Math.floor(state.playSeconds)%10===0&&Math.floor(state.playSeconds)!==Math.floor(state.playSeconds-dt))save();}
if(state.started){tickExpandedWorld(dt);camera.position.lerp(new THREE.Vector3(player.position.x,8,player.position.z+11),.08);camera.lookAt(player.position.x,0.8,player.position.z);}else{introCameraClock+=dt;const t=Math.min(introCameraClock/5.2,1),e=t*t*(3-2*t);camera.position.set(7.5*(1-e),5.2+2.8*e,8.5+3.5*e);camera.lookAt(0,1.05,0);}renderer.render(scene,camera);}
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
function attackV3(){if(!state.started||performance.now()-lastSwingAt<260)return;lastSwingAt=performance.now();originalAttack();swingClock=.28;swingWeapon=0;}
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
  if(!boss&&!state.bossSpawned&&state.kills>=needed){state.bossSpawned=true;state.bossCycle=state.bossKills||0;addEnemy(-18, -18, true);toast('새로운 지역 보스가 나타났습니다!');}
}

// Update the effect cleanup to support groups with a shared material.
const oldAnimate=animate;
// The main loop calls this hook through a small injected line below.
function tickExpandedWorld(dt){tickCombatVisuals(dt);tickBossAbilities(dt);checkBossProgress();}


requestAnimationFrame(animate);window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});updateHud();


// ===== Expanded systems: weapon collection, 100 distinct skills, armor, enchants =====
state.weaponIndex ??= 0;
state.ownedWeapons ??= [weaponTypes[0].name];
state.equippedSkills ??= {q:1,e:2,r:3};
state.armor ??= {};
state.armorCrafted ??= [];
state.bestEnhancement ??= state.weaponLevel;
state.enchant ??= '없음';
state.inventory ??= {};
for (const [k,v] of Object.entries({'철광석':12,'마력 결정':2,'몬스터의 정수':0,'마법 가루':0,'나무':0,'약초':0,'하락 방지권':0,'가죽':0,'빛나는 파편':0})) state.inventory[k] ??= v;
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
  const cards=weaponTypes.map((w,i)=>`<div class="item-card sword-card ${state.ownedWeapons.includes(w.name)?'':'locked'}" data-sword-card="${i}"><h3>${String(i+1).padStart(3,'0')}. ${w.name}</h3><p>${w.rarity} · 기본 공격력 ${Math.round(w.base)} · ${w.trait}</p><p>${w.traitText}</p><p>${state.ownedWeapons.includes(w.name)?`보유 중 · +${state.weaponLevels?.[w.name]||0}강`:'미발견 · 상인 또는 보스 보상으로 획득'}</p><button data-weapon="${i}" ${!state.ownedWeapons.includes(w.name)?'disabled':''}>${state.weaponIndex===i?'장착 중':'장착'}</button></div>`).join('');
  c.innerHTML=`<h2>검 도감 · ${state.ownedWeapons.filter(n=>weaponTypes.some(w=>w.name===n)).length}/100</h2><p class="sub">이 게임의 무기는 전부 검입니다. 100종의 검은 각각 공격력, 외형, 고유 특성을 가집니다. 각 검은 별도의 +0~+100 강화 기록을 가집니다.</p><input id="sword-search" class="search-input" placeholder="검 이름, 등급, 특성 검색"><div class="panel-grid" id="sword-grid">${cards}</div>`;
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
 {name:'광전사의 갑옷',slot:'상의',effect:'공격력 +12%',atk:1.12,def:2,req:{'철광석':14,'몬스터의 정수':4}},
 {name:'그림자 하의',slot:'하의',effect:'이동 속도 +10%',speed:1.1,req:{'가죽':8,'약초':4}},
 {name:'마력 장갑',slot:'장갑',effect:'스킬 피해 +15%',skill:1.15,req:{'마력 결정':5,'마법 가루':8}},
 {name:'탐험가의 신발',slot:'신발',effect:'채집 보상 +1 확률',gather:1,req:{'가죽':5,'나무':8,'약초':3}}
];
function armorPanel(){const c=$('panel-content');c.innerHTML=`<h2>방어구 제작소</h2><p class="sub">재료를 모아 다섯 부위의 고유 방어구를 제작하고 장착하세요.</p><div class="panel-grid">${armorRecipes.map((a,i)=>`<div class="item-card"><h3>${a.name}</h3><p>${a.slot} · ${a.effect}</p><p>필요 재료: ${Object.entries(a.req).map(([k,v])=>`${k} ${v}`).join(' · ')}</p><p>${state.armorCrafted.includes(a.name)?'제작 완료':'미제작'}</p><button data-armor="${i}">${state.armorCrafted.includes(a.name)?(state.armor[a.slot]===a.name?'장착 중':'장착'):'제작'}</button></div>`).join('')}</div>`;
 c.querySelectorAll('[data-armor]').forEach(b=>b.onclick=()=>{const a=armorRecipes[+b.dataset.armor];if(!state.armorCrafted.includes(a.name)){for(const [k,v] of Object.entries(a.req)){if((state.inventory[k]||0)<v){toast(`${k} 부족`);return;}}for(const [k,v] of Object.entries(a.req))spend(k,v);state.armorCrafted.push(a.name);toast(`${a.name} 제작 완료!`);}state.armor[a.slot]=a.name;save();armorPanel();updateHud();});}
function armorBonuses(){let b={hp:0,def:0,atk:1,skill:1,speed:1,gather:0};for(const a of armorRecipes)if(state.armor[a.slot]===a.name){b.hp+=a.hp||0;b.def+=a.def||0;b.atk*=a.atk||1;b.skill*=a.skill||1;b.speed*=a.speed||1;b.gather+=a.gather||0;}return b;}
function enchantPanel(){const c=$('panel-content');const enchants=[['화염','화상 피해','마력 결정',3],['빙결','둔화 효과','마력 결정',3],['번개','연쇄 피해','빛나는 파편',3],['독','지속 피해','약초',8],['흡혈','적중 시 체력 회복','몬스터의 정수',5],['치명','치명타 확률 증가','마법 가루',10],['파괴','방어력 일부 무시','철광석',15],['행운','재료 획득 확률 증가','빛나는 파편',2]];c.innerHTML=`<h2>무기 인챈트</h2><p class="sub">인챈트는 무기 강화와 별도로 속성과 특수 효과를 부여합니다.</p><div class="panel-grid">${enchants.map(a=>`<div class="item-card"><h3>${a[0]}</h3><p>${a[1]}</p><p>${a[2]} ${a[3]}개</p><button data-enchant="${a[0]}">적용</button></div>`).join('')}</div><div class="item-card"><b>현재 인챈트: ${state.enchant}</b> <button id="clear-enchant">해제</button></div>`;c.querySelectorAll('[data-enchant]').forEach(b=>b.onclick=()=>setEnchant(b.dataset.enchant));$('clear-enchant').onclick=()=>{state.enchant='없음';save();enchantPanel();};}
function setEnchant(type){const recipes={'화염':['마력 결정',3],'빙결':['마력 결정',3],'번개':['빛나는 파편',3],'독':['약초',8],'흡혈':['몬스터의 정수',5],'치명':['마법 가루',10],'파괴':['철광석',15],'행운':['빛나는 파편',2]};const r=recipes[type];if(!r){state.enchant='없음';}else if(spend(r[0],r[1])){state.enchant=type;toast(`${type} 인챈트 적용!`);}else{toast(`${r[0]} ${r[1]}개가 필요합니다.`);}save();enchantPanel();}
function openPanel(name){$('panel-backdrop').classList.remove('hidden');const c=$('panel-content');
 if(name==='weapons'){weaponPanel();return;}if(name==='skills'){skillPanel();return;}if(name==='armor'){armorPanel();return;}if(name==='forge'){openForge();return;}if(name==='enchant'){enchantPanel();return;}
 if(name==='stats'){const b=armorBonuses();c.innerHTML=`<h2>캐릭터 상태 및 통계</h2><div class="panel-grid"><div class="item-card"><h3>전투 능력치</h3><div class="rowline"><span>공격력</span><b>${Math.round((currentWeapon.base+state.weaponLevel*2.4)*b.atk*(state.enchant==='파괴'?1.15:1))}</b></div><div class="rowline"><span>방어력</span><b>${5+b.def}</b></div><div class="rowline"><span>최대 체력</span><b>${state.maxHp+b.hp}</b></div><div class="rowline"><span>스킬 피해 보정</span><b>${Math.round((b.skill-1)*100)}%</b></div><div class="rowline"><span>이동 속도 보정</span><b>${Math.round((b.speed-1)*100)}%</b></div><div class="rowline"><span>인챈트</span><b>${state.enchant}</b></div></div><div class="item-card"><h3>모험 통계</h3>${[['몬스터 처치',state.kills],['보스 처치',state.bossKills],['누적 피해량',Math.floor(state.damage)],['채집 횟수',state.gathers],['최고 강화',`+${Math.max(state.bestEnhancement||0,state.weaponLevel)}`],['플레이 시간',`${Math.floor(state.playSeconds/60)}분`],['보유 골드',state.gold+' G']].map(x=>`<div class="rowline"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div></div>`;return;}
 if(name==='inventory'){const items=Object.entries(state.inventory).map(([k,v])=>`<span class="chip">${k} × ${v}</span>`).join('');c.innerHTML=`<h2>가방</h2><p class="sub">재료와 소모품</p><div class="resource-list">${items}</div><div class="item-card"><h3>하락 방지권 제작</h3><p>마력 결정 10 · 철광석 15 · 몬스터의 정수 5 · 마법 가루 20</p><button id="craft-protect">하락 방지권 제작</button><b>보유: ${state.inventory['하락 방지권']||0}개</b></div>`;$('craft-protect').onclick=craftProtection;return;}
 if(name==='codex'){c.innerHTML=`<h2>모험 도감</h2><div class="panel-grid"><div class="item-card"><h3>몬스터 도감</h3><p>숲의 몬스터: ${state.kills>0?'발견':'미발견'} · 처치 ${state.kills}회</p><p>숲의 수호자: ${state.bossKills>0?'발견':'미발견'} · 처치 ${state.bossKills}회</p></div><div class="item-card"><h3>검 도감</h3><p>수집한 검: ${state.ownedWeapons.filter(n=>weaponTypes.some(w=>w.name===n)).length}/100</p><p>${state.ownedWeapons.join(' · ')}</p><p>현재 검 강화: +${state.weaponLevel}</p></div><div class="item-card"><h3>방어구 도감</h3><p>${state.armorCrafted.join(' · ')||'아직 제작한 방어구가 없습니다.'}</p></div><div class="item-card"><h3>재료 도감</h3><p>${state.codex.materials.join(' · ')||'미발견'}</p></div><div class="item-card"><h3>스킬 도감</h3><p>해금 ${state.bestEnhancement||0}/100</p><p>${skillList.slice(0,state.bestEnhancement||0).map(x=>x.name).join(' · ')||'강화 +1부터 해금'}</p></div></div>`;return;}
}
function openForge(){ $('panel-backdrop').classList.remove('hidden');$('panel-content').innerHTML=`<h2>대장간 · 무기 강화</h2><p class="sub">+1마다 외형이 달라지고 새로운 스킬이 해금됩니다.</p><div class="panel-grid"><div class="item-card"><h3>${currentWeapon.name} +${state.weaponLevel}</h3><p>공격력 ${Math.round(currentWeapon.base+state.weaponLevel*2.4)} · 해금 스킬 ${state.weaponLevel}/100</p><p>다음 강화 성공 확률 ${Math.round(Math.max(.18,.92-state.weaponLevel*.007)*100)}%</p><div class="rowline"><span>골드</span><b>${25+state.weaponLevel*18} G</b></div><div class="rowline"><span>철광석</span><b>${2+Math.floor(state.weaponLevel/5)}개</b></div><button id="enhance-btn" class="primary">강화 시도</button></div><div class="item-card"><h3>하락 방지권</h3><p>보유 ${state.inventory['하락 방지권']||0}개</p><label class="toggle"><input type="checkbox" id="protect-toggle" ${state.protection?'checked':''}> 이번 강화에 사용</label><p>제작: 마력 결정 10 · 철광석 15 · 몬스터의 정수 5 · 마법 가루 20</p><button id="forge-craft">제작하기</button></div></div><div class="item-card"><h3>인챈트 관리</h3><p>현재: ${state.enchant}</p><button id="open-enchants">인챈트 목록 보기</button></div>`;$('enhance-btn').onclick=enhance;$('protect-toggle').onchange=e=>state.protection=e.target.checked;$('forge-craft').onclick=craftProtection;$('open-enchants').onclick=()=>openPanel('enchant');}
function enhance(){const lv=state.weaponLevel;if(lv>=100){toast('최대 강화 +100!');return;}const cost=25+lv*18,ore=2+Math.floor(lv/5);if(state.gold<cost||(state.inventory['철광석']||0)<ore){toast(`재료 부족: ${cost}G와 철광석 ${ore}개 필요`);return;}state.gold-=cost;spend('철광석',ore);const chance=Math.max(.18,.92-lv*.007);if(Math.random()<chance){state.weaponLevel++;state.bestEnhancement=Math.max(state.bestEnhancement,state.weaponLevel);toast(`강화 성공! +${state.weaponLevel} · ${skillList[state.weaponLevel-1].name} 해금`);}else if(state.protection&&(state.inventory['하락 방지권']||0)>0){spend('하락 방지권',1);toast('실패! 하락 방지권으로 단계 하락 방지');}else{state.weaponLevel=Math.max(0,state.weaponLevel-1);toast(`강화 실패! +${state.weaponLevel}로 하락`);}state.weaponLevels??={};state.weaponLevels[state.weaponName]=state.weaponLevel;buildWeapon();updateHud();save();openForge();}
function craftProtection(){const req={'마력 결정':10,'철광석':15,'몬스터의 정수':5,'마법 가루':20};for(const [k,v] of Object.entries(req))if((state.inventory[k]||0)<v){toast(`${k} ${v}개가 필요합니다.`);return;}for(const [k,v] of Object.entries(req))spend(k,v);addItem('하락 방지권',1);toast('하락 방지권 제작 완료!');save();openForge();}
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
function dodge(){if(!state.started)return;const now=performance.now();if(now<dodgeReadyAt){toast('회피 재사용 대기 중');return;}dodgeReadyAt=now+1100;const dir=new THREE.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));player.position.add(dir.multiplyScalar(-4));player.position.y=0;toast('회피!');}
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
  setTimeout(()=>{chest.available=true;chest.group.visible=true;},60000);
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
attack=function(){const now=performance.now();if(now-(state.lastComboAt||0)<1150)state.comboCount=(state.comboCount||0)+1;else state.comboCount=1;state.lastComboAt=now;baseAttackWithCombo();if(state.comboCount>=5&&state.comboCount%5===0)toast(`${state.comboCount}연속 공격!`);};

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
function resizeGame(){const w=window.innerWidth,h=window.innerHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,isTouchDevice?1.5:2));renderer.setSize(w,h);}
window.addEventListener('resize',resizeGame,{passive:true});window.addEventListener('orientationchange',()=>setTimeout(resizeGame,180),{passive:true});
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
  const finish=()=>{
    introRoot.classList.add('intro-exit');
    originalStartButtonHandler?.();
  };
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
  transferIntroSwordToPlayer();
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
  if(boss&&!boss.dead)return 'boss';
  if(state.dungeonActive)return 'dungeon';
  return 'field';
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
  weapons:{label:'무기의 방',x:150,z:-50,floor:0x28324a,wall:0x1d2638,accent:0x6aa6ff,bg:0x0f1523},
  armor:{label:'방어구의 방',x:150,z:0,floor:0x28423a,wall:0x1b2e28,accent:0x7be0b0,bg:0x0e1c17},
  forge:{label:'대장간',x:150,z:50,floor:0x45302a,wall:0x2e1d18,accent:0xff9a3c,bg:0x1f120c}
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
function snapCamera(){camera.position.set(player.position.x,8,player.position.z+11);camera.lookAt(player.position.x,.8,player.position.z);}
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
  Object.assign(walkBounds,{x0:-65,x1:65,z0:-65,z1:65});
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
