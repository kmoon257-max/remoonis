// ===== 엔진 =====
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmt=n=>Math.round(n).toLocaleString('ko-KR');
const PORTS_BASE=JSON.parse(JSON.stringify(PORTS));
function resetPorts(){PORTS.forEach((p,i)=>{for(const k of Object.keys(p))delete p[k];Object.assign(p,JSON.parse(JSON.stringify(PORTS_BASE[i])))});placePorts()}

// --- 지도 ---
const MW=LANDDATA.W,MH=LANDDATA.H,LON0=LANDDATA.LON0,LAT1=LANDDATA.LAT1,RES=LANDDATA.R,RESX=LANDDATA.RX||LANDDATA.R;
const LAND=new Uint8Array(MW*MH);
{let i=0,v=0;for(const s of LANDDATA.rle.split(',')){const n=parseInt(s,36);LAND.fill(v,i,i+n);i+=n;v^=1}}
// 거친 격자(약 27km)로는 막혀 버리는 좁은 바다를 연다: 지브롤터, 보스포루스, 메시나, 다르다넬스 해협
const PATCH=new Set([[42,44],[151,23],[109,35],[143,27],[142,27],[143,26],[144,26],[144,25]].map(([x,y])=>y*MW+x));for(const i of PATCH)LAND[i]=0;
const isLand=(x,y)=>x<0||y<0||x>=MW||y>=MH||LAND[y*MW+x]===1;
const ll2t=(lat,lon)=>({x:(lon-LON0)/RESX,y:(LAT1-lat)/RES});
const t2ll=(x,y)=>({lat:LAT1-y*RES,lon:LON0+x*RESX});
const SHALLOW=new Uint8Array(MW*MH);
for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(isLand(x,y))continue;let n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(isLand(x+dx,y+dy)&&!(x+dx<0||y+dy<0||x+dx>=MW||y+dy>=MH))n=Math.max(n,(Math.abs(dx)<=1&&Math.abs(dy)<=1)?2:1);SHALLOW[y*MW+x]=n}
function placePorts(){
  for(const p of PORTS){const t=ll2t(p.lat,p.lon);let best=null,bd=1e9;const cx=Math.floor(t.x),cy=Math.floor(t.y);
    for(let dy=-8;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){const x=cx+dx,y=cy+dy;if(isLand(x,y)||x<1||y<1||x>=MW-1||y>=MH-1)continue;const d=(x+.5-t.x)**2+(y+.5-t.y)**2-(SHALLOW[y*MW+x]===2?1.5:0);if(d<bd){bd=d;best=[x,y]}}
    p.tx=best[0];p.ty=best[1];}
  for(const k in INLAND){const q=INLAND[k],h=PORTS.find(x=>x.id===q.home);q.tx=h.tx;q.ty=h.ty}
}
placePorts();

// --- 날짜 ---
const dayNum=(y,m,d)=>Math.floor(Date.UTC(y,m-1,d)/864e5);
const dDate=n=>new Date(n*864e5);
const dateStr=n=>{const d=dDate(n);return`${d.getUTCFullYear()}년 ${d.getUTCMonth()+1}월 ${d.getUTCDate()}일`};
const monthOf=n=>dDate(n).getUTCMonth()+1;
// 바람: 지중해는 여름에 북서풍(에게해는 멜테미 북풍), 겨울은 서풍이 잦고 사납다. 대서양 남쪽은 늘 북동 무역풍. 날마다 방향·세기가 흔들린다
const ARROW8=['↑','↗','→','↘','↓','↙','←','↖'];
function wind(n,base){const m=monthOf(n);let x,y,nm;const ll=G&&G.pos?t2ll(G.pos.x,G.pos.y):{lat:42,lon:10};
  if(ll.lon<-6&&ll.lat<36.5){x=-.6;y=.8;nm='북동 무역풍'}
  else if(m>=5&&m<=9){if(ll.lon>22&&ll.lon<30&&ll.lat>35&&ll.lat<41.5){x=0;y=1;nm='멜테미(북풍)'}else{x=.45;y=.89;nm='북서풍'}}
  else if(m>=11||m<=2){x=.92;y=.38;nm='겨울 서풍'}else{x=0;y=0;nm='바람이 오락가락'}
  if(!base&&G&&G.wd&&n===G.day){const d=G.wd;
    if(!x&&!y){x=Math.sin(d.a)*.5*d.s;y=-Math.cos(d.a)*.5*d.s;nm='바람이 오락가락'}
    else{const c=Math.cos(d.a),s=Math.sin(d.a);const nx=(x*c-y*s)*d.s,ny=(x*s+y*c)*d.s;x=nx;y=ny;if(Math.abs(d.a)>1.9)nm=(m>=11||m<=3)&&Math.random()<.5?'시로코(남동풍)':'바람이 꺾였다';else if(d.s<.65)nm+=' (약함)';else if(d.s>1.05)nm+=' (강함)'}}
  const a=Math.hypot(x,y)<.05?'·':ARROW8[Math.round((((Math.atan2(x,-y)*180/Math.PI)+360)%360)/45)%8];
  return{x,y,n:nm,a}}
function rollWind(){const o=G.wd||{a:0,s:1};let a=o.a*.4+(Math.random()-.5)*1.4;if(Math.random()<.06)a+=Math.PI;a=Math.atan2(Math.sin(a),Math.cos(a));G.wd={a,s:.55+Math.random()*.65}}

// --- 상태 ---
let G=null;
function newGame(){
  resetPorts();
  const home=PD.livorno;
  G={v:2,day:dayNum(1422,4,1),money:{sol:2500,duc:0,dir:0,asp:0},fleet:[{t:'barca',n:'종달새호',hull:SHIPS.barca.hull,u:{}}],crew:12,prov:24,water:22,morale:70,people:[],equip:{},yard:{},yardInv:{},
    cargo:{salt:2,olive:2},cost:{salt:5,olive:20},rateBase:{sol:1,duc:1,dir:1,asp:1},rateHist:[],pos:{...portTrue(home)},est:{...portTrue(home)},err:0,path:[],dest:null,docked:'livorno',
    seed:(Math.random()*2**31)|0,surv:new Uint8Array(0),rel:{},orders:[],out:{},col:{},vent:[],log:[],wx:'clear',drift:[0,0],track:[],lmSeen:{},portExact:{},visited:{},rumored:{},fame:0,contracts:[],newsLog:[],seen:{},fired:{},flags:{},shocks:[],
    rates:{sol:1,duc:1,dir:1,asp:1},market:{},offers:{},permitUntil:null,tradeCap:0,dist:0,battles:0,ended:0};
  for(const p of [...PORTS,...Object.values(INLAND)]){G.market[p.id]={};for(const g of GOODS)G.market[p.id][g.id]=s0(p,g.id)}
  G.visited.livorno=1;G.v=4;
  applySizes();buildWorld();dockKnow(home);startPorts();G.cbs={};chartCheck(true);G.flags.jp4=1;G.flags.w3=1;G.flags.hold=1;G.ammo=0;G.arms=0;G.mat=0;G.pax=[];G.missions=[];G.prum=[];
  // 스승 때부터 함께 다닌 늙은 뱃사람 한 명
  {const r=rng(G.seed+7);const x=makePerson('it',r);for(const k in x.sk)x.sk[k]=Math.min(x.sk[k],2);x.sk.lead=4;x.gr=1;x.spec='lead';x.loy=90;x.trait='성실함';x.fameReq=0;x.role='boat';x.n='바르톨로 '+pick(ORIGIN.it.sn,r);x.seas=['tos'];x.vet=0;x.wage=Math.min(x.wage,70);G.people.push(x)}
  G.cmd={mode:'coast',pol:'norm'};G.zexp={};G.crewSk=25;G.lastVisit={livorno:G.day};G.wd={a:0,s:1};
}
const SCARCE={saffron:.45,clove:.5,silk:.75,rsilk:.8,gold:.45,mastic:.6,incense:.6,grana:.55,coral:.6};
function s0(p,g){return Math.round((p.prod[g]?240:90)*(p.size||1)*(p.prod[g]&&SCARCE[g]?SCARCE[g]:1))}
// 사쓰마의 담배 재배는 막 시작되어 해가 갈수록 늘어난다
function tobGrow(){if(!G)return .25;const y=dDate(G.day).getUTCFullYear()+dDate(G.day).getUTCMonth()/12;return clamp((y-1608)/14,.2,1)}
// 일본 항구의 담배는 금지 물품: 몰래 팔면 비싸지만 들킬 수 있다. 단속은 해가 갈수록 느슨해지고, 금지령이 다시 내려지면 한동안 심해진다
const contra=(p,g)=>false;
function tobRisk(){const y=dDate(G.day).getUTCFullYear();let r=Math.max(.05,.22-.015*(y-1610));if(G.flags.tobHeat&&G.day-G.flags.tobHeat<365)r+=.12;return r}

// --- 화폐 ---
const curVal=c=>CUR[c].v*G.rates[c];
const toLocal=(base,c)=>base/curVal(c);
function totalSilver(){return CUR_ORDER.reduce((s,c)=>s+G.money[c]*curVal(c),0)}
function moneyStr(c,amt){return`${fmt(amt)}${CUR[c].u}`}
function payBase(base,prefer){ // 여러 화폐에서 순서대로 지불 (수수료 없음: 임금 등)
  const order=[prefer,...CUR_ORDER.filter(c=>c!==prefer)];let need=base;
  for(const c of order){if(need<=0)break;const have=G.money[c]*curVal(c);const take=Math.min(have,need);G.money[c]-=take/curVal(c);need-=take}
  for(const c of CUR_ORDER)if(G.money[c]<1e-6)G.money[c]=0;return need<=0.5;
}
function assets(){let a=totalSilver();for(const g in G.cargo)a+=G.cargo[g]*(G.cost[g]||GD[g].b*.8)*freshF(g);a+=fleet().value;a+=outValue();if(G.loan)a-=loanOwed();return a}
function exFee(p){return(hasPriv('medici')?.5:1)*(['livorno','genoa','venice','barcelona','alexandria'].includes(p.id)||(p.id==='jayakarta'&&p.n==='바타비아')?.04:.08)*(1-.12*roleSk('acct'))}

// --- 시장 ---
function shockOf(pid,g){let f=1;for(const s of G.shocks)if(s.p===pid&&s.g===g)f*=s.f;return f}
// 수요 규칙: 산지·특별 수요가 없으면 쓰임새 × 문화권으로 정한다 (0 금지 · 1 모름 · 2 앎 · 3 즐겨 찾음)
function knowLv(p,g){if(p.prod[g])return 2;const K=KNOW[p.cul]||KNOW.jp;let v=K[g]??K[GD[g].cat]??2;if(p.dem[g])v=Math.max(v,2);return v}
function mulOf(p,g){return(p.prod[g]??p.dem[g]??[.25,.3,.9,1.2][knowLv(p,g)])*(G&&G.priv?privMul(p,g):1)}
// 신선도에 따른 값 (잘 상하는 것일수록 차이가 크다)
function freshF(g){const r=GD[g].rot||0;if(!r)return 1;const c=G.cond&&G.cond[g]!=null?G.cond[g]:1;return r>=.01?.25+.75*c:.55+.45*c}
const condOf=g=>G.cond&&G.cond[g]!=null?G.cond[g]:1;
// 금방 상하는 물건은 먼 곳에서 귀하다: 처음엔 진귀품 값, 자꾸 들여오면 몇 달 동안 내려간다
function novF(p,g){if((GD[g].rot||0)<.01||p.prod[g])return 1;const n=G.nov&&G.nov[p.id+':'+g];return 1+.7*(n==null?1:n)}
function inSeason(g){const m=GD[g].mon;if(!m)return true;const k=monthOf(G.day);return k>=m[0]&&k<=m[1]}
const twShut=(p,g)=>p.tw&&g!=='deer'&&!G.flags.twJ;
function bx(p,g){return(p.tw&&g==='deer'?1.15:1)*(p.tw&&p.voc?1.1:1)}
function keepTag(g){const r=GD[g].rot||0;return r===0?'<span class="g">오래 감</span>':r<=.002?'<span class="g">좋음</span>':r<.01?'<span class="y">습기 조심</span>':'<span class="r">금방 상함</span>'}
function condTag(g){const r=GD[g].rot||0;if(!r)return'<span class="d">-</span>';const c=condOf(g);return c>=.7?'<span class="g">신선</span>':c>=.35?'<span class="y">보통</span>':'<span class="r">상함</span>'}
function unitBase(p,g,stock){const m=mulOf(p,g);const f=clamp((s0(p,g)/Math.max(stock,1))**(SCARCE[g]?.95:.6),.45,2.4);return GD[g].b*m*f*shockOf(p.id,g)}
function talk(p){if(p.langs.includes('it'))return 2;if((G.people||[]).some(x=>x.langs.some(l=>p.langs.includes(l))))return 2;if(p.jptown)return 1;return 0}
function buyMul(p){return[1.2,1.06,1][talk(p)]*1.04*(G.flags.smuggle===p.id?1.1:1)*(1-.01*roleSk('acct'))*(p.id==='ayutthaya'&&fameTier()>=4?.9:1)}
function sellMul(p){return[.8,.94,1][talk(p)]*.96*(p.cold?.85:1)*(p.tw&&p.voc?.9:1)*(1+.01*roleSk('acct'))}
function cargoUsed(){let w=(G.prov||0)*5+(G.water||0)*4+holdExtra();for(const g in G.cargo)w+=G.cargo[g]*GD[g].w;return Math.round(w)}
// 배 한 척의 실제 능력치 (개량 반영)
function shipStat(s){const t=SHIPS[s.t]||SHIPS.s,u=s.u||{};return{...t,hull:Math.round(t.hull*(u.hull?1.25:1)),cap:Math.round(t.cap*(u.hold?1.2:1)),guns:Math.round(t.guns*(u.guns?1.5:1)),up:Math.min(.95,t.up+(u.sail?.15:0))}}
const hullMax=s=>shipStat(s).hull;
function fleet(){const f=fleetBase();f.guns=gunsAll();return f}
function fleetBase(){const f={cap:0,hull:0,hullMax:0,guns:0,cmin:0,cmax:0,prov:0,spd:9,up:9,turn:9,ocean:9,view:0,acc:1,value:0,n:G.fleet.length};
  for(const s of G.fleet){const t=shipStat(s);f.cap+=t.cap;f.hull+=s.hull;f.hullMax+=t.hull;f.guns+=t.guns;f.cmin+=t.cmin;f.cmax+=t.cmax;f.prov+=t.prov;f.spd=Math.min(f.spd,t.spd);f.up=Math.min(f.up,t.up);f.turn=Math.min(f.turn,t.turn);f.ocean=Math.min(f.ocean,t.ocean);f.view=Math.max(f.view,t.view);f.value+=t.price*.5*s.hull/t.hull}
  if(G.fleet.length)f.acc=shipStat(G.fleet[0]).acc;else{f.spd=1;f.up=.5;f.turn=1;f.ocean=.5;f.view=40}return f}
function navAcc(){const e=G.equip||{};return fleet().acc*(e.astro?.8:1)*(e.chartroom?.85:1)}
const flagName=()=>G.fleet[0].n;
const flagTr=()=>G.fleet.length?(SHIPS[G.fleet[0].t]||{}).tr:null;
const trOf=s=>(SHIPS[s.t]||{}).tr;
// --- 시장: 입항할 때의 시세로 거래한다. 이번 입항에 제값으로 사고팔 수 있는 양(소화량)이 있고, 넘는 양은 웃돈·급매 값이 된다.
//     많이 사고팔면 시장 재고가 바뀌어 다음 방문의 시세가 달라지고, 시간이 지나며 회복된다.
const HUB={venice:1.6,genoa:1.5,alexandria:1.5,barcelona:1.3,constantinople:1.3,beirut:1.3,livorno:1.2,naples:1.2,tunis:1.2,seville:1.2};
const MKTVAL=900;
function takeSnap(p){G.snap={pid:p.id,st:{...G.market[p.id]}}}
// 항구별 제값 한도: 사고판 만큼 줄고, 날이 지나면 하루 15%씩 다시 찬다. 머물며 장사하면 하루 30%
const CAP_REC=.15,CAP_STAY=.15;
function capRefill(p,e,r){for(const k of['s','b'])for(const g in e[k]){const f=capFull(p,g,k),v=e[k][g]+Math.ceil(f*r);if(v>=f)delete e[k][g];else e[k][g]=v}}
function capStore(p){G.vc=G.vc||{};let e=G.vc[p.id];if(!e)e=G.vc[p.id]={s:{},b:{},d:G.day};const dt=G.day-e.d;if(dt>0){capRefill(p,e,CAP_REC*dt);e.d=G.day}return e}
const capAllFull=p=>{const e=capStore(p);return !Object.keys(e.s).length&&!Object.keys(e.b).length};
const snapSt=(p,g)=>G.snap&&G.snap.pid===p.id&&G.snap.st[g]!=null?G.snap.st[g]:G.market[p.id][g];
const unitAt=(p,g)=>unitBase(p,g,snapSt(p,g));
// 수요의 세기: 즐겨 찾을수록, 귀할수록(시세 변동), 큰 중계 항구일수록 많이 소화한다
function demK(p,g){const lv=knowLv(p,g);if(lv<=1)return 0;let k=p.dem[g]?clamp(p.dem[g]*.9,.9,2.5):lv===3?1.4:1;if((GD[g].rot||0)>=.01)k*=.3;return k*Math.min(2,shockOf(p.id,g))}
function capFull(p,g,k){const base=MKTVAL*(p.size||1)*(HUB[p.id]||1)*capMul(p)/GD[g].b*(g==='sugar'&&k==='b'&&(p.id==='kagoshima'||p.id==='naha')&&hasPriv('sugar')?2:1);return Math.max(1,Math.round(k==='b'?base*clamp(1/(p.prod[g]||1),.8,2):base*demK(p,g)))}
function capLeft(p,g,k){const e=capStore(p),f=capFull(p,g,k),v=e[k][g];return v==null?f:Math.min(v,f)}
function useCap(p,g,k,q){const l=capLeft(p,g,k);capStore(p)[k][g]=Math.max(0,l-q)}
// 소화량을 넘을 때: 살 때는 웃돈 2할, 팔 때는 수요가 셀수록 덜 깎인다
function overDisc(p,g){const k=demK(p,g);return k>=1.3?.75:knowLv(p,g)===3?.7:.55}
const BUY_OVER=1.3;
// ===== 명물 다기와 특권 (후반의 큰돈 쓸 곳) =====
// 명물: 사카이·오사카·하카타·나가사키·에도의 다도구 상인에게서 산다. 다회를 열어 호의를 얻고, 다이묘·막부에 바치면 큰 호의.
const MEIB=[
 {id:'m1',n:'청자 찻잔 「구름 물결」',v:20000,f:4},{id:'m2',n:'고려 찻사발 「이도」',v:35000,f:6},{id:'m3',n:'세토 찻통 「가을 이슬」',v:45000,f:7},
 {id:'m4',n:'루손 항아리 「바다 바람」',v:60000,f:9},{id:'m5',n:'천목 찻잔 「별빛」',v:90000,f:12},{id:'m6',n:'고려 찻사발 「쓰쓰이」',v:120000,f:15},
 {id:'m7',n:'남만 화병 「붉은 털」',v:150000,f:17},{id:'m8',n:'당물 찻통 「첫 꽃」',v:200000,f:21},{id:'m9',n:'천목 찻잔 「요변」',v:300000,f:28},
 {id:'m10',n:'당물 찻통 「닛타」',v:400000,f:34}];
const TEA_PORTS=[];
const MD=Object.fromEntries(MEIB.map(m=>[m.id,m]));
// 특권: 호의 + 돈 + 명성으로 얻는다
const PRIVS=[
 {id:'medici',n:'메디치 은행 신용장',at:['florence'],fav:0,cost:40000,tier:2,d:'어느 항구에서나 환전 수수료가 절반, 해상 대부 이자 5%p 인하'},
 {id:'galley',n:'피렌체 공영 갤리 화물 몫',at:['florence'],fav:0,cost:120000,tier:2,d:'공영 갤리선에 짐을 싣는 몫. 매년 1월 배당(투자액의 8%), 알렉산드리아·베이루트 제값 한도 ×1.3'},
 {id:'mastic',n:'키오스 마오나 지분',at:['genoa'],fav:0,cost:150000,tier:3,d:'키오스의 마스틱·명반을 2할 싸게, 키오스 제값 한도 ×1.5, 매년 1월 배당(8%)'}];
const hasPriv=id=>!!(G.priv&&G.priv[id]);
const privCap=p=>((p.id==='alexandria'||p.id==='beirut')&&hasPriv('galley')?1.3:1)*(p.id==='chios'&&hasPriv('mastic')?1.5:1)*(outHere(p,'hd')?1.3:1);
const privFee=p=>outHere(p,'hd')?0:1;
function privMul(p,g){let m=1;if(hasPriv('mastic')&&p.id==='chios'&&(g==='mastic'||g==='alum'))m*=.8;return m}
function privMonthly(){if(dDate(G.day).getUTCMonth()!==0)return;
  if(hasPriv('galley')){const v=Math.round(120000*.08);G.money.sol+=v;addNews('갤리 화물 배당',`피렌체 공영 갤리 화물 몫의 배당 ${fmt(v)}솔도를 받았다.`)}
  if(hasPriv('mastic')){const v=Math.round(150000*.08);G.money.sol+=v;addNews('마오나 배당',`키오스 마오나 지분의 배당 ${fmt(v)}솔도를 받았다.`)}}
function teaOffers(p){G.teaOff=G.teaOff||{};const k=p.id+':'+((G.lastVisit&&G.lastVisit[p.id])||0);if(G.teaOff.k!==k){const own=new Set(G.meib||[]);const pool=MEIB.filter(m=>!own.has(m.id)&&!(G.meibGone||[]).includes(m.id));
    const n=Math.min(pool.length,1+(Math.random()<.5?1:0)+(fameTier()>=2?1:0));const list=[];while(list.length<n&&pool.length){const i=Math.random()*pool.length|0;list.push({id:pool[i].id,pr:Math.round(pool[i].v*(.85+Math.random()*.4))});pool.splice(i,1)}G.teaOff={k,list}}return G.teaOff.list}
function teaRoom(p){G.meib=G.meib||[];G.favor=G.favor||0;const L=v=>moneyStr(p.cur,toLocal(v,p.cur));const off=teaOffers(p);
  const last=G.teaDay??-1e9,canTea=G.meib.length&&G.day-last>=60;
  const own=G.meib.map(id=>{const m=MD[id];return`<tr><td class="y">${esc(m.n)}</td><td class="n d">값어치 약 ${L(m.v)}</td><td><button data-sell="${id}">팔기 (${L(Math.round(m.v*.8))})</button> <button data-gift="${id}">바치기 (호의 +${m.f*2})</button></td></tr>`}).join('');
  const offs=off.map((o,i)=>{const m=MD[o.id];return`<tr><td>${esc(m.n)}</td><td class="n">${L(o.pr)}</td><td><button data-buy="${i}">사기</button></td></tr>`}).join('');
  showModal(`${p.n} — 다도구 상인과 다실`,`<p>이름난 다기(명물)는 성 하나 값에 거래된다. 명물을 가지면 다회를 열어 다이묘와 큰 상인들의 호의를 얻을 수 있고, 바치면 더 큰 호의를 얻는다. 호의는 막부와 다이묘에게 <span class="y">특권</span>을 청할 때 쓴다.</p>
   <p>지금 호의: <span class="y">${Math.round(G.favor)}</span> · 가진 명물 ${G.meib.length}점</p>
   <p class="c">가진 명물</p>${own?`<table class="tt">${own}</table>`:'<p class="d">아직 없다.</p>'}
   <p class="c">이번에 나온 명물</p>${offs?`<table class="tt">${offs}</table>`:'<p class="d">지금은 나온 물건이 없다. 다음에 들르면 다른 물건이 나올지도 모른다.</p>'}`,
   [[`다회 열기 (${L(3000)})`,()=>{if(!canTea)return;if(totalSilver()<3000){warn('돈 부족','다회를 열 돈이 모자란다.');return}payBase(3000,p.cur);G.teaDay=G.day;const best=Math.max(...G.meib.map(id=>MD[id].f));const g=Math.round(4+best*.6+G.meib.length);G.favor+=g;G.fame+=Math.round(g/2);relAdd(p,8000);addNews('다회',`${p.n}에서 명물을 내어 다회를 열었다. 손님들이 감탄했다. (호의 +${g}, 명성 +${Math.round(g/2)})`);topBar();teaRoom(p)},!canTea],
    ...(PRIVS.some(v=>v.at.includes(p.id))?[['특권 청원',()=>privRoom(p)]]:[]),['돌아간다',closeModal]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const o=off[+b.dataset.buy];if(totalSilver()<o.pr){warn('돈 부족','명물을 살 돈이 모자란다.');return}payBase(o.pr,p.cur);G.meib.push(o.id);off.splice(+b.dataset.buy,1);G.fame+=MD[o.id].f;addNews('명물을 얻다',`${MD[o.id].n}을(를) ${fmt(o.pr)}솔도에 손에 넣었다.`);topBar();teaRoom(p)});
  mb.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{const id=b.dataset.sell;G.meib=G.meib.filter(x=>x!==id);G.money.sol+=Math.round(MD[id].v*.8);addLog(`${MD[id].n}을(를) 팔았다.`);topBar();teaRoom(p)});
  mb.querySelectorAll('[data-gift]').forEach(b=>b.onclick=()=>{const id=b.dataset.gift;G.meib=G.meib.filter(x=>x!==id);G.meibGone=G.meibGone||[];G.meibGone.push(id);G.favor+=MD[id].f*2;G.fame+=MD[id].f;addNews('명물 헌상',`${MD[id].n}을(를) 바쳤다. (호의 +${MD[id].f*2})`);topBar();teaRoom(p)})}
function privRoom(p){G.priv=G.priv||{};G.favor=G.favor||0;const L=v=>moneyStr(p.cur,toLocal(v,p.cur));
  const rows=PRIVS.filter(v=>v.at.includes(p.id)).map(v=>{const own=G.priv[v.id];const need=[];if(G.favor<v.fav)need.push(`호의 ${v.fav}`);if(fameTier()<v.tier)need.push(`명성 '${RANKS[v.tier][1]}'`);
    return`<tr><td class="${own?'g':'y'}">${esc(v.n)}</td><td style="white-space:normal">${esc(v.d)}</td><td class="n">${own?'<span class="g">가짐</span>':`${L(v.cost)}${v.fav?` · 호의 ${v.fav}`:''}`}</td><td>${own?'':need.length?`<span class="r">${need.join(', ')} 필요</span>`:`<button data-pv="${v.id}">청원</button>`}</td></tr>`}).join('');
  showModal(`${p.n} — 특권 청원`,`<p>공화국과 상인 조합에 돈을 바치고 특권을 청한다. 상회의 이름(명성)이 높아야 들어준다.</p><table class="tt">${rows}</table>`,[['돌아간다',()=>TEA_PORTS.includes(p.id)?teaRoom(p):closeModal()]]);
  $('mbody').querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{const v=PRIVS.find(x=>x.id===b.dataset.pv);if(totalSilver()<v.cost){warn('돈 부족','청원에 바칠 돈이 모자란다.');return}payBase(v.cost,p.cur);G.favor-=v.fav;G.priv[v.id]={d:G.day};G.fame+=30;addNews('특권을 얻다',`${v.n}을(를) 얻었다! ${v.d}`);topBar();privRoom(p)})}
// --- 거래처 관계와 명성: 오래 거래할수록, 이름이 날수록 제값으로 사고팔 수 있는 양이 늘어난다 ---
const REL_R=30000,REL_N=['낯선 손님','아는 얼굴','단골','오랜 거래처','형제 같은 거래처'],FAME_CAP=[1,1.1,1.2,1.35,1.5];
const relMul=p=>1+1.5*(1-Math.exp(-((G.rel&&G.rel[p.id])||0)/REL_R));
const capMul=p=>relMul(p)*FAME_CAP[fameTier()]*privCap(p);
function relLv(p){const m=relMul(p);return m<1.2?0:m<1.6?1:m<2?2:m<2.3?3:4}
function relAdd(p,v){if(!p||p.minor||!(v>0))return;G.rel=G.rel||{};const a=relLv(p);G.rel[p.id]=(G.rel[p.id]||0)+v;const b=relLv(p);if(b>a)addLog(`${p.n} 상인들과 사이가 깊어졌다: ${REL_N[b]} (제값 거래 한도 ×${capMul(p).toFixed(1)})`)}
const relLine=p=>`거래처: <span class="y">${REL_N[relLv(p)]}</span> · 제값 거래 한도 ×${capMul(p).toFixed(2)} <span class="d">(관계 ×${relMul(p).toFixed(2)} · 명성 ×${FAME_CAP[fameTier()]})</span>`;
// --- 선주문: 계약금(3할)을 걸고 다음 입항 때 받을 물량을 미리 사 둔다. 이번 입항의 한도와 별개로 지금 값에 받는다 ---
const ORD_DEP=.3,ORD_READY=30,ORD_KEEP=150;
const maxOrders=()=>2+fameTier();
const ordCap=(p,g)=>Math.max(0,capFull(p,g,'b')-(G.orders||[]).filter(o=>o.p===p.id&&o.g===g).reduce((a,o)=>a+o.q,0));
function placeOrder(p,g,q){const u=unitAt(p,g)*buyMul(p)*bx(p,g),dep=u*q*ORD_DEP;if(totalSilver()<dep){warn('돈 부족','계약금이 모자란다.');return false}
  payBase(dep,p.cur);G.orders=G.orders||[];G.orders.push({p:p.id,g,q,u,ready:G.day+ORD_READY,until:G.day+ORD_READY+ORD_KEEP});relAdd(p,dep);
  addLog(`${p.n}에 ${GD[g].n} ${q}상자를 주문했다. 계약금 ${fmt(dep)}솔도. ${ORD_READY}일 뒤부터 받을 수 있다.`);return true}
function deliverOrders(p){const out=[];if(!G.orders)return out;
  for(const o of G.orders.filter(o=>o.p===p.id&&o.ready<=G.day)){const f=fleet(),room=Math.floor((f.cap-cargoUsed())/GD[o.g].w);const afford=Math.floor(totalSilver()/(o.u*(1-ORD_DEP)));const d=Math.max(0,Math.min(o.q,room,afford));
    if(!d){out.push(`${GD[o.g].n} ${o.q}상자가 준비되어 있지만 ${room<=0?'배에 실을 자리가':'잔금이'} 없어 받지 못했다.`);continue}
    payBase(o.u*(1-ORD_DEP)*d,p.cur);const have=G.cargo[o.g]||0;G.cost[o.g]=((G.cost[o.g]||0)*have+o.u*d)/(have+d);G.cond=G.cond||{};G.cond[o.g]=have?(condOf(o.g)*have+d)/(have+d):1;G.cargo[o.g]=have+d;G.market[p.id][o.g]=Math.max(0,G.market[p.id][o.g]-d);relAdd(p,o.u*(1-ORD_DEP)*d);
    o.q-=d;out.push(`주문한 ${GD[o.g].n} ${d}상자를 받았다. 잔금 ${fmt(o.u*(1-ORD_DEP)*d)}솔도.${o.q?` (${o.q}상자는 자리나 돈이 모자라 남겨 두었다)`:''}`)}
  G.orders=G.orders.filter(o=>o.q>0);return out}
function ordersExpire(){if(!G.orders)return;for(const o of G.orders.filter(o=>G.day>o.until)){const p=PD[o.p];G.fame=Math.max(0,G.fame-3);if(G.rel&&G.rel[o.p])G.rel[o.p]*=.85;addNews('주문 파기',`${p.n}에 주문한 ${GD[o.g].n} ${o.q}상자를 기한 안에 찾아가지 않아 계약금을 잃었다. (명성 -3)`)}G.orders=G.orders.filter(o=>G.day<=o.until)}
// --- 상관: 일본인 마을이 있는 항구에 대리인을 두고, 내가 없는 동안 사 모으고 맡긴 짐을 팔게 한다 ---
const JTOWN=['alexandria','beirut','tunis','constantinople','chios','seville'],OUT_COST=25000,OUT_FEE=250,OUT_WH=12000;
const maxOut=()=>fameTier()>=4?2:fameTier()>=3?1:0;
const OUT_BUD=[0,1000,2000,4000,8000];
const whUsed=o=>Object.entries(o.st).reduce((a,[g,q])=>a+q*GD[g].w,0);
const outOk=g=>(GD[g].rot||0)<.01;
// 상관 키우기: 창고 · 지배인 · 경비대 · 수리소 · 마을 두령
const OUT_UP={wh:{n:'창고 넓히기',c:[20000,50000],d:['창고 24,000관','창고 45,000관']},
 ag:{n:'지배인 두기',c:[30000,80000],d:['수완 좋은 지배인: 매달 한도의 8할까지 사고팖, 횡령 위험 절반, 급료 400','노련한 대지배인: 한도를 다 써서 사고팖, 횡령 없음, 급료 600']},
 gd:{n:'경비병',c:[30000],d:['불·도둑 피해 절반, 마을에 큰 난리가 나도 짐과 돈의 절반을 건짐, 급료 +200']},
 yd:{n:'상관 수리소',c:[40000],d:['이 항구 선착장에서 배 수리비 반값']},
 hd:{n:'영사 자리',c:[150000],d:['입항세 면제, 이 항구 제값 한도 ×1.3, 매달 영사 수수료 1,500솔도가 상관 자금으로']}};
const upLv=(o,k)=>(o&&o.up&&o.up[k])||0;
const outWH=o=>[OUT_WH,24000,45000][upLv(o,'wh')];
const outLim=o=>[.6,.8,1][upLv(o,'ag')];
const outFee=o=>[OUT_FEE,400,600][upLv(o,'ag')]+(upLv(o,'gd')?200:0);
const outHere=(p,k)=>!!(G.out&&G.out[p.id]&&upLv(G.out[p.id],k));
const hdReady=o=>['wh','ag','gd','yd'].filter(k=>upLv(o,k)).length>=3&&fameTier()>=4;
function outTick(){if(!G.out)return;
  for(const id in G.out){const o=G.out[id],p=PD[id];const rep=[];
    if(id==='ayutthaya'&&G.day>=dayNum(1630,8,1)&&!G.flags.outAyu){G.flags.outAyu=1;if(upLv(o,'gd')){const v=Math.round(outValue1(o)*.5);G.money.sol+=v;addNews('상관를 잃었다',`아유타야 일본인 마을이 불탔다. 낭인 경비대가 불길 속에서 짐과 돈의 절반을 건져 내 ${fmt(v)}솔도어치를 되찾았다. 마을은 다시 세울 수 없다.`)}else addNews('상관를 잃었다',`아유타야 일본인 마을이 불타면서 상관도 잿더미가 되었다. 창고의 짐과 맡긴 돈을 모두 잃었다.`);delete G.out[id];continue}
    const fee=outFee(o);if(o.fund>=fee){o.fund-=fee;o.unpaid=0}else{o.unpaid=(o.unpaid||0)+1;o.rep=`${p.n} 상관: 급료가 밀려 ${o.unpaid}달째 일을 하지 않는다.`;continue}
    if(upLv(o,'hd')){o.fund+=1500;rep.push('영사 수수료 1,500솔도')}
    const r=Math.random(),gd=upLv(o,'gd'),emb=[.015,.0075,0][upLv(o,'ag')];if(r<.02){for(const g in o.st)o.st[g]=Math.floor(o.st[g]*(gd?.85:.7));rep.push(`불이 나 창고 짐의 ${gd?'1할 5푼':'3할'}을 잃었다`)}else if(r<.02+emb){const l=Math.round(o.fund*(gd?.12:.25));o.fund-=l;rep.push(`대리인이 맡긴 돈 ${fmt(l)}솔도를 빼돌렸다`)}
    for(const g in o.sell){if(!o.sell[g]||!o.st[g]||knowLv(p,g)<2)continue;const q=Math.min(o.st[g],Math.ceil(capFull(p,g,'s')*outLim(o)));const v=q*unitBase(p,g,G.market[id][g])*.94;o.fund+=v;o.st[g]-=q;G.market[id][g]+=q;relAdd(p,v*.5);rep.push(`${GD[g].n} ${q}상자를 팔아 ${fmt(v)}솔도`);if(!o.st[g]){delete o.st[g];delete o.cost[g];delete o.sell[g]}}
    for(const g in o.buy){const B=o.buy[g];if(!B||!p.prod[g]||!inSeason(g))continue;const u=unitBase(p,g,G.market[id][g])*bx(p,g)*1.04;const avail=Math.max(0,Math.floor(G.market[id][g]-s0(p,g)*.2));
      const q=Math.max(0,Math.min(Math.floor(Math.min(B,o.fund)/u),Math.ceil(capFull(p,g,'b')*outLim(o)),avail,Math.floor((outWH(o)-whUsed(o))/GD[g].w)));if(!q)continue;
      o.fund-=q*u;const h=o.st[g]||0;o.cost[g]=((o.cost[g]||0)*h+q*u)/(h+q);o.st[g]=h+q;G.market[id][g]-=q;relAdd(p,q*u*.5);rep.push(`${GD[g].n} ${q}상자를 ${fmt(q*u)}솔도에 사 모음`)}
    o.rep=`${p.n} 상관 (${dDate(G.day).getUTCMonth()+1}월): ${rep.length?rep.join(' · '):'별일 없음'}`;if(rep.length)addLog(o.rep,false)}}
function outValue1(o){let a=o.fund;for(const g in o.st)a+=o.st[g]*((o.cost&&o.cost[g])||GD[g].b*.8);return a}
function outValue(){let a=0;for(const id in G.out||{})a+=outValue1(G.out[id]);for(const id in G.col||{})a+=outValue1(G.col[id]);return a}
function outpost(p){G.out=G.out||{};const o=G.out[p.id];const L=v=>moneyStr(p.cur,toLocal(v,p.cur));
  if(!o){const n=Object.keys(G.out).length,ok=maxOut()>n;
    showModal(`${p.n} — 상관 세우기`,`<p>이 도시의 상인 거리(폰다코)에 방과 창고를 얻고 대리인을 두면, 내가 없는 동안에도 물건을 사 모으고 맡긴 짐을 팔아 준다.</p>
     <table class="tt"><tr><td>세우는 비용</td><td class="n">${L(OUT_COST)}</td></tr><tr><td>대리인 급료</td><td class="n">매달 ${L(OUT_FEE)} (상관 자금에서)</td></tr><tr><td>창고</td><td class="n">${fmt(OUT_WH)}관</td></tr><tr><td>세울 수 있는 수</td><td class="n">${n}/${maxOut()}곳 <span class="d">(명성 '${RANKS[3][1]}' 1곳 · '${RANKS[4][1]}' 2곳)</span></td></tr></table>
     <p class="d">대리인은 매달 이곳 제값 한도의 6할까지 사고판다. 상하는 물건은 맡을 수 없다. 불이나 대리인의 횡령 같은 사고가 가끔 일어난다.</p>${ok?'':`<p class="r">${maxOut()?'더 세울 수 없다.':`명성이 '${RANKS[3][1]}'에 이르러야 세울 수 있다.`}</p>`}`,
     [['세운다',()=>{if(!ok)return;if(totalSilver()<OUT_COST){warn('돈 부족','세울 돈이 모자란다.');return}payBase(OUT_COST,p.cur);G.out[p.id]={fund:0,st:{},cost:{},buy:{},sell:{},since:G.day,rep:''};addNews('상관 설립',`${p.n} 일본인 마을에 칼비 상회 상관를 세웠다.`);topBar();outpost(p)},!ok],['돌아간다',closeModal]]);return}
  const room=outWH(o)-whUsed(o);o.up=o.up||{};const prods=Object.keys(p.prod).filter(g=>GD[g]&&outOk(g));
  const whRows=Object.keys(o.st).map(g=>`<tr><td>${esc(GD[g].n)}</td><td class="n">${o.st[g]}</td><td class="n d">${fmt(toLocal(o.cost[g]||0,p.cur))}</td><td>${knowLv(p,g)>=2?`<button data-sl="${g}" class="${o.sell[g]?'on':''}">${o.sell[g]?'위탁 판매 중':'위탁 판매'}</button>`:'<span class="d">여기선 안 팔림</span>'}</td><td><button data-ld="${g}">배로 싣기</button></td></tr>`).join('');
  const cgRows=Object.keys(G.cargo).filter(g=>outOk(g)).map(g=>`<button data-ul="${g}">${esc(GD[g].n)} ${G.cargo[g]}</button>`).join(' ');
  const byRows=prods.map(g=>`<tr><td>${esc(GD[g].n)}</td><td class="n d">${fmt(toLocal(unitBase(p,g,G.market[p.id][g])*bx(p,g)*1.04,p.cur))}</td><td>${OUT_BUD.map(b=>`<button data-by="${g}:${b}" class="${(o.buy[g]||0)===b?'on':''}">${b?fmt(b/1000)+'천':'안 삼'}</button>`).join('')}</td></tr>`).join('');
  showModal(`${p.n} 상관${upLv(o,'hd')?' (영사)':''} — 자금 ${L(o.fund)} · 창고 ${fmt(whUsed(o))}/${fmt(outWH(o))}관`,
   `${o.rep?`<p class="c">${esc(o.rep)}</p>`:''}${o.unpaid?'<p class="r">자금이 모자라 대리인이 일을 멈췄다. 자금을 넣어 주자.</p>':''}
   <p class="y">창고</p>${whRows?`<table class="tt"><tr class="c"><td>물건</td><td class="n">상자</td><td class="n">원가</td><td></td><td></td></tr>${whRows}</table>`:'<p class="d">비어 있다.</p>'}
   <p>배의 짐을 창고로 내리기: ${cgRows||'<span class="d">내릴 짐이 없다 (상하는 물건은 맡지 않는다)</span>'}</p>
   <p class="y">매달 사 모으기 <span class="d">(달마다 쓸 돈, 솔도)</span></p><table class="tt">${byRows||'<tr><td class="d">이곳에서 사 모을 물건이 없다.</td></tr>'}</table>
   <p class="d">매달 1일 급료 ${L(outFee(o))}를 상관 자금에서 치르고, 정한 돈만큼 이곳 제값 한도${outLim(o)>=1?' 안에서':`의 ${Math.round(outLim(o)*10)}할 안에서`} 사 모으고, 위탁 판매로 맡긴 짐을 판다.</p>
   <p class="y">상관 키우기</p><table class="tt">${Object.entries(OUT_UP).map(([k,u])=>{const lv=upLv(o,k),mx=u.c.length,lock=k==='hd'&&!lv&&!hdReady(o);return`<tr><td class="c">${u.n}${mx>1?` <span class="d">${lv}/${mx}</span>`:''}</td><td class="d">${lv>=mx?'<span class="g">'+u.d[mx-1]+'</span>':u.d[lv]}${lock?`<br><span class="r">명성 '${RANKS[4][1]}'과, 앞의 넷 중 셋을 갖추어야 한다</span>`:''}</td><td>${lv>=mx?'<span class="g">갖춤</span>':`<button data-up="${k}" ${lock?'disabled':''}>${L(u.c[lv])}</button>`}</td></tr>`}).join('')}</table>`,
   [['자금 1만 넣기',()=>{const a=10000;if(totalSilver()<a){warn('돈 부족','넣을 돈이 모자란다.');return}payBase(a,p.cur);o.fund+=a;o.unpaid=0;topBar();outpost(p)}],['자금 모두 빼기',()=>{G.money[p.cur]+=o.fund/curVal(p.cur);o.fund=0;topBar();outpost(p)},!(o.fund>0)],['돌아간다',closeModal]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-sl]').forEach(b=>b.onclick=()=>{const g=b.dataset.sl;o.sell[g]=o.sell[g]?0:1;outpost(p)});
  mb.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const k=b.dataset.up,u=OUT_UP[k],lv=upLv(o,k),c=u.c[lv];if(c==null)return;if(k==='hd'&&!hdReady(o))return;if(totalSilver()<c){warn('돈 부족','돈이 모자란다.');return}payBase(c,p.cur);o.up[k]=lv+1;o.inv=(o.inv||OUT_COST)+c;
    if(k==='hd'){G.fame+=30;addNews('상관의 영사',`${p.n}에 머무는 우리 쪽 상인들의 영사 자리에 올랐다. 그곳 상인들이 칼비 상회의 이름으로 모인다. (명성 +30)`)}else addLog(`${p.n} 상관: ${u.n}${u.c.length>1?' '+(lv+1)+'단계':''}를 갖추었다.`);topBar();outpost(p)});
  mb.querySelectorAll('[data-by]').forEach(b=>b.onclick=()=>{const[g,v]=b.dataset.by.split(':');o.buy[g]=+v;outpost(p)});
  mb.querySelectorAll('[data-ld]').forEach(b=>b.onclick=()=>{const g=b.dataset.ld,f=fleet();const q=Math.min(o.st[g],Math.floor((f.cap-cargoUsed())/GD[g].w));if(q<=0){warn('싣기','배에 실을 자리가 없다.');return}
    const have=G.cargo[g]||0;G.cost[g]=((G.cost[g]||0)*have+(o.cost[g]||0)*q)/(have+q);G.cond=G.cond||{};G.cond[g]=have?(condOf(g)*have+q)/(have+q):1;G.cargo[g]=have+q;o.st[g]-=q;if(!o.st[g]){delete o.st[g];delete o.cost[g];delete o.sell[g]}topBar();outpost(p)});
  mb.querySelectorAll('[data-ul]').forEach(b=>b.onclick=()=>{const g=b.dataset.ul;const q=Math.min(G.cargo[g],Math.floor((outWH(o)-whUsed(o))/GD[g].w));if(q<=0){warn('내리기','창고에 자리가 없다.');return}
    const h=o.st[g]||0;o.cost[g]=((o.cost[g]||0)*h+(G.cost[g]||0)*q)/(h+q);o.st[g]=h+q;G.cargo[g]-=q;if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}topBar();outpost(p)})}
// --- 개척지: 아무도 다스리지 않는 땅에 상회의 마을을 세우고 키운다 ---
const COL_SITES={};
const COL_LV=[null,
 {n:'개척촌',c:60000,wh:9000,tax:0,up:300,pm:.5,def:0,fame:10},
 {n:'마을',c:120000,wh:18000,tax:600,up:500,pm:1,def:0,fame:10},
 {n:'항구 마을',c:250000,wh:30000,tax:2500,up:800,pm:2,def:1,fame:20},
 {n:'성채 도시',c:500000,wh:48000,tax:6000,up:1200,pm:3,def:3,fame:40,tier:4}];
const COL_DEF=25000,COL_DEFMAX=8,COL_SETTLE=20;
const maxCol=()=>fameTier()>=4?2:fameTier()>=3?1:0;
const colWH=k=>COL_LV[k.lv].wh;
const colDef=k=>(k.def||0)+COL_LV[k.lv].def;
const colUp=k=>COL_LV[k.lv].up+(k.def||0)*100;
function colTick(){if(!G.col)return;const mo=dDate(G.day).getUTCMonth()+1;
  for(const id in G.col){const k=G.col[id],S=COL_SITES[id];const rep=[];
    if(id==='keelung'&&!G.flags.colSp){
      if(G.day>=dayNum(1625,9,1)&&!G.flags.colSpR){G.flags.colSpR=1;addNews('스페인 원정 소문',`마닐라의 스페인이 북부 타이완에 요새를 세우려고 함대를 모은다는 소문이 돈다. ${S.n}의 방비가 9에 못 미치면 버티기 어려울 것이다. (지금 방비 ${colDef(k)})`)}
      if(G.day>=dayNum(1626,5,1)){G.flags.colSp=1;if(colDef(k)>=9){G.fame+=30;addNews('스페인 함대를 물리치다',`스페인 함대가 기룽 앞바다에 나타났지만, ${S.n}의 포대와 낭인들을 보고 뱃머리를 돌렸다. (명성 +30)`)}else{addNews('개척지를 잃었다',`스페인 함대가 기룽에 상륙해 ${S.n}을 빼앗고 요새를 쌓기 시작했다. 개척민들은 배를 타고 흩어졌다.`);delete G.col[id];continue}}}
    const fee=colUp(k);if(k.fund>=fee){k.fund-=fee;k.unpaid=0}else{k.unpaid=(k.unpaid||0)+1;if(k.unpaid>=3){k.unpaid=0;k.lv--;addNews('개척민이 떠났다',`${S.n}에 석 달째 돈이 오지 않아 사람들이 떠났다.${k.lv?` 이제 ${COL_LV[k.lv].n}이다.`:' 개척지가 버려졌다.'}`);if(!k.lv){delete G.col[id];continue}}k.rep=`${S.n}: 유지비가 밀려 일손이 놀고 있다.`;continue}
    const L=COL_LV[k.lv];if(L.tax){k.fund+=L.tax;rep.push(`세금 ${fmt(L.tax)}솔도`)}
    for(const g in S.pr){const q=Math.max(0,Math.min(Math.round(S.pr[g]*L.pm),Math.floor((colWH(k)-whUsed(k))/GD[g].w)));if(q>0){const h=k.st[g]||0;k.cost[g]=((k.cost[g]||0)*h+GD[g].b*.4*q)/(h+q);k.st[g]=h+q;rep.push(`${GD[g].n} ${q}상자`)}}
    if(Math.random()<S.th+(k.lv>=3?.01:0)){const who=pick(S.foe,Math.random),str=2+Math.floor(Math.random()*7),d=colDef(k);
      if(d>=str){G.fame+=2;rep.push(`${who}의 습격을 막아냈다`)}
      else{for(const g in k.st)k.st[g]=Math.floor(k.st[g]*.5);const l=Math.round(k.fund*.3);k.fund-=l;let t=`${who}에게 습격당해 창고 짐 절반과 ${fmt(l)}솔도를 잃었다`;
        if(str-d>=4){k.lv--;t+=k.lv?`. 마을이 불타 ${COL_LV[k.lv].n}으로 줄었다`:'. 개척지가 잿더미가 되었다'}addNews('개척지 습격',`${S.n}: ${t}.`);if(!k.lv){delete G.col[id];continue}rep.push(t)}}
    k.rep=`${S.n} (${mo}월): ${rep.join(' · ')||'별일 없음'}`;if(rep.length)addLog(k.rep,false)}}
function colony(p){G.col=G.col||{};const S=COL_SITES[p.id],k=G.col[p.id];const L=v=>moneyStr(p.cur,toLocal(v,p.cur));
  if(!k){const n=Object.keys(G.col).length,ok=maxCol()>n&&G.crew>=COL_SETTLE+10;
    showModal(`${p.n} — 개척지 세우기`,`<p>${S.d}</p><p>이 땅에 칼비 상회의 마을을 세운다. 선원 ${COL_SETTLE}명이 개척민으로 남는다.</p>
     <table class="tt"><tr><td>세우는 비용</td><td class="n">${L(COL_LV[1].c)}</td></tr><tr><td>나는 물건</td><td>${Object.keys(S.pr).map(g=>GD[g].n).join(', ')} <span class="d">(마을이 커질수록 많이)</span></td></tr><tr><td>세울 수 있는 수</td><td class="n">${n}/${maxCol()}곳 <span class="d">(명성 '${RANKS[3][1]}' 1곳 · '${RANKS[4][1]}' 2곳)</span></td></tr></table>
     <p class="d">매달 유지비가 개척지 자금에서 나가고, 석 달 밀리면 사람들이 떠난다. 해적과 이웃 세력이 노리니 방비를 갖추어야 한다.${p.id==='keelung'?' 마닐라의 스페인도 이 땅을 눈여겨보고 있다.':''}</p>${ok?'':`<p class="r">${maxCol()<=n?(maxCol()?'더 세울 수 없다.':`명성이 '${RANKS[3][1]}'에 이르러야 세울 수 있다.`):`선원이 ${COL_SETTLE+10}명 이상 있어야 한다.`}</p>`}`,
     [['세운다',()=>{if(!ok)return;if(totalSilver()<COL_LV[1].c){warn('돈 부족','세울 돈이 모자란다.');return}payBase(COL_LV[1].c,p.cur);G.crew-=COL_SETTLE;G.col[p.id]={lv:1,def:0,fund:0,st:{},cost:{},since:G.day,inv:COL_LV[1].c,rep:''};G.fame+=COL_LV[1].fame;
       addNews('개척지를 세웠다',`${p.n}에 칼비 상회의 개척촌을 세웠다. 선원 ${COL_SETTLE}명이 땅을 일구기 시작했다. (명성 +${COL_LV[1].fame})`);topBar();colony(p)},!ok],['돌아간다',closeModal]]);return}
  const Lv=COL_LV[k.lv],nx=COL_LV[k.lv+1],nxLock=nx&&nx.tier&&fameTier()<nx.tier;
  const whRows=Object.keys(k.st).map(g=>`<tr><td>${esc(GD[g].n)}</td><td class="n">${k.st[g]}</td><td><button data-cld="${g}">배로 싣기</button></td></tr>`).join('');
  const cgRows=Object.keys(G.cargo).filter(g=>outOk(g)).map(g=>`<button data-cul="${g}">${esc(GD[g].n)} ${G.cargo[g]}</button>`).join(' ');
  showModal(`${S.n} — ${Lv.n} · 자금 ${L(k.fund)} · 창고 ${fmt(whUsed(k))}/${fmt(colWH(k))}관`,
   `${k.rep?`<p class="c">${esc(k.rep)}</p>`:''}${k.unpaid?'<p class="r">자금이 모자라 일손이 놀고 있다. 석 달 밀리면 사람들이 떠난다.</p>':''}
   <table class="tt"><tr><td>매달 유지비</td><td class="n">${L(colUp(k))}</td></tr><tr><td>매달 세금</td><td class="n">${L(Lv.tax)}</td></tr><tr><td>매달 나는 물건</td><td>${Object.entries(S.pr).map(([g,q])=>GD[g].n+' '+Math.round(q*Lv.pm)+'상자').join(', ')}</td></tr><tr><td>방비</td><td class="n">${colDef(k)}</td></tr></table><p class="d">습격해 오는 세력은 세기 2~8 정도. 방비가 모자라면 짐과 돈을 잃고, 4 이상 모자라면 마을이 한 단계 줄어든다.</p>
   <p class="y">창고</p>${whRows?`<table class="tt">${whRows}</table>`:'<p class="d">비어 있다.</p>'}
   <p>배의 짐을 창고로 내리기: ${cgRows||'<span class="d">내릴 짐이 없다 (상하는 물건은 둘 수 없다)</span>'}</p>
   ${nx?`<p class="y">다음 단계: ${nx.n}</p><p class="d">창고 ${fmt(nx.wh)}관 · 세금 ${fmt(nx.tax)}솔도 · 나는 물건 ×${nx.pm} · 유지비 ${fmt(nx.up)}솔도${nx.def?` · 방비 +${nx.def}`:''} · 명성 +${nx.fame}${k.lv+1===3?' · 선착장 수리비 반값':''}</p>${nxLock?`<p class="r">명성이 '${RANKS[nx.tier][1]}'에 이르러야 한다.</p>`:''}`:'<p class="g">더 키울 수 없을 만큼 컸다.</p>'}`,
   [[nx?`${nx.n}로 키우기 (${L(nx.c)})`:'다 키웠다',()=>{if(!nx||nxLock)return;if(totalSilver()<nx.c){warn('돈 부족','돈이 모자란다.');return}payBase(nx.c,p.cur);k.lv++;k.inv+=nx.c;G.fame+=nx.fame;addNews('개척지가 자랐다',`${S.n}이 ${nx.n}로 자랐다. (명성 +${nx.fame})`);topBar();colony(p)},!nx||nxLock],
    [`방비 강화 +1 (${L(COL_DEF)})`,()=>{if((k.def||0)>=COL_DEFMAX)return;if(totalSilver()<COL_DEF){warn('돈 부족','돈이 모자란다.');return}payBase(COL_DEF,p.cur);k.def=(k.def||0)+1;k.inv+=COL_DEF;addLog(`${S.n}에 포대와 목책을 더했다. (방비 ${colDef(k)}, 유지비 +100)`,false);topBar();colony(p)},(k.def||0)>=COL_DEFMAX],
    ['자금 1만 넣기',()=>{const a=10000;if(totalSilver()<a){warn('돈 부족','넣을 돈이 모자란다.');return}payBase(a,p.cur);k.fund+=a;topBar();colony(p)}],
    ['자금 모두 빼기',()=>{G.money[p.cur]+=k.fund/curVal(p.cur);k.fund=0;topBar();colony(p)},!(k.fund>0)],['돌아간다',closeModal]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-cld]').forEach(b=>b.onclick=()=>{const g=b.dataset.cld,f=fleet();const q=Math.min(k.st[g],Math.floor((f.cap-cargoUsed())/GD[g].w));if(q<=0){warn('싣기','배에 실을 자리가 없다.');return}
    const have=G.cargo[g]||0;G.cost[g]=((G.cost[g]||0)*have+(k.cost[g]||0)*q)/(have+q);G.cond=G.cond||{};G.cond[g]=have?(condOf(g)*have+q)/(have+q):1;G.cargo[g]=have+q;k.st[g]-=q;if(!k.st[g]){delete k.st[g];delete k.cost[g]}topBar();colony(p)});
  mb.querySelectorAll('[data-cul]').forEach(b=>b.onclick=()=>{const g=b.dataset.cul;const q=Math.min(G.cargo[g],Math.floor((colWH(k)-whUsed(k))/GD[g].w));if(q<=0){warn('내리기','창고에 자리가 없다.');return}
    const h=k.st[g]||0;k.cost[g]=((k.cost[g]||0)*h+(G.cost[g]||0)*q)/(h+q);k.st[g]=h+q;G.cargo[g]-=q;if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}topBar();colony(p)})}
// --- 모험 사업: 큰돈을 걸고 역사의 큰 판에 끼어든다 ---
const VENT={};
const ventOpen=(k,v)=>G.day>=dayNum(...v.from)&&G.day<dayNum(...v.to)&&!(G.vent||[]).some(x=>x.k===k)&&!(G.flags.ventDone||{})[k];
const ventHere=p=>Object.entries(VENT).some(([k,v])=>v.at===p.id&&(ventOpen(k,v)||(G.vent||[]).some(x=>x.k===k)));
const acaShips=()=>G.fleet.map((s,i)=>({s,i})).filter(o=>o.i>0&&(SHIPS[o.s.t].tier||0)>=5);
function ventures(p){G.vent=G.vent||[];const L=v=>moneyStr(p.cur,toLocal(v,p.cur));
  const list=Object.entries(VENT).filter(([k,v])=>v.at===p.id&&(ventOpen(k,v)||G.vent.some(x=>x.k===k)));
  let h='';const btns=[];
  for(const[k,v]of list){const on=G.vent.find(x=>x.k===k);h+=`<p class="y">${v.n} <span class="d">— ${v.who}</span></p><p>${v.d}</p>`;
    if(on){h+=`<p class="g">출자함: ${L(on.b)}${on.ship?` · ${esc(on.ship.n)} 출항 중 (${Math.max(0,on.end-G.day)}일 뒤 돌아올 예정)`:''}</p>`;continue}
    const lock=fameTier()<v.tier;
    if(k==='aca'){const sh=acaShips();const need=lock?`명성 '${RANKS[v.tier][1]}' 필요`:!sh.length?'기함 말고 5등급 이상의 큰 배가 한 척 더 있어야 한다':'';
      h+=`<p class="d">보낼 배: 기함이 아닌 5등급 이상 배 한 척 (선원도 함께 간다) · 성공하면 실어 보낸 돈의 2.2~3배 · 걸리는 날 약 300일 · 마감 ${dateStr(dayNum(...v.to))}</p>${need?`<p class="r">${need}</p>`:''}`;
      if(!need)h+=`<p>배: ${sh.map(o=>`<button data-as="${o.i}" class="${acaPick===o.i?'on':''}">${esc(o.s.n)} (${SHIPS[o.s.t].n})</button>`).join(' ')}</p><p>실어 보낼 짐값: ${v.bud.map(b=>`<button data-vb="${k}:${b}">${L(b)}</button>`).join(' ')}</p>`}
    else{h+=`<p class="d">${k==='luzon'?'결과는 그해 겨울에 난다.':'결과는 하마다가 대원에 닿는 1628년 여름에 난다.'} · 마감 ${dateStr(dayNum(...v.to))}</p>${lock?`<p class="r">명성 '${RANKS[v.tier][1]}' 필요</p>`:`<p>출자: ${v.bud.map(b=>`<button data-vb="${k}:${b}">${L(b)}</button>`).join(' ')}</p>`}`}}
  showModal(`${p.n} — 모험 사업`,h||'<p class="d">지금은 끼어들 만한 큰 판이 없다.</p>',[['돌아간다',closeModal]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-as]').forEach(b=>b.onclick=()=>{acaPick=+b.dataset.as;ventures(p)});
  mb.querySelectorAll('[data-vb]').forEach(b=>b.onclick=()=>{const[k,s]=b.dataset.vb.split(':'),bud=+s,v=VENT[k];if(totalSilver()<bud){warn('돈 부족','돈이 모자란다.');return}
    if(k==='aca'){const o=acaShips().find(o=>o.i===acaPick);if(!o){warn('배를 고르자','보낼 배를 먼저 고르자.');return}const st=shipStat(o.s);
      const rest=G.fleet.filter((_,i)=>i!==o.i);let rc=0,rcap=0;for(const s of rest){const t=shipStat(s);rc+=t.cmin;rcap+=t.cap}
      if(cargoUsed()>rcap){warn('짐이 너무 많다',`${J(o.s.n,'을','를')} 보내면 남은 배에 짐이 다 실리지 않는다. 짐을 먼저 줄이자.`);return}
      const cr=Math.min(st.cmin,G.crew-rc);if(cr<st.cmin){warn('선원 부족',`${o.s.n}에 태울 선원 ${st.cmin}명이 모자란다. (남는 배에 필요한 선원 ${rc}명은 남겨야 한다)`);return}
      payBase(bud,p.cur);G.fleet.splice(o.i,1);G.crew-=cr;G.water=Math.min(G.water,fleet().prov);acaPick=-1;
      G.vent.push({k,b:bud,ship:o.s,crew:cr,end:G.day+280+Math.floor(Math.random()*50)});addNews('아카풀코로 출항',`${J(o.s.n,'이','가')} 선원 ${cr}명과 ${fmt(bud)}솔도어치 짐을 싣고 우라가에서 태평양으로 나아갔다.`)}
    else{payBase(bud,p.cur);G.vent.push({k,b:bud,end:k==='luzon'?dayNum(1630,12,20):dayNum(1628,6,29)});addLog(`${v.who}에게 ${fmt(bud)}솔도를 댔다.`)}
    topBar();ventures(p)})}
let acaPick=-1;
function ventTick(){if(!G.vent||!G.vent.length)return;const keep=[];
  for(const x of G.vent){if(G.day<x.end){keep.push(x);continue}G.flags.ventDone=G.flags.ventDone||{};G.flags.ventDone[x.k]=1;
    if(x.k==='aca'){const t=SHIPS[x.ship.t],r=Math.random();const ps=Math.min(.85,.45+(t.ocean||.8)*.3+(t.tier>=6?.1:0)+((G.crewSk??30)-30)/400);
      if(r<ps){const m=2.2+Math.random()*.8,v=Math.round(x.b*m);G.money.sol+=v;G.fame+=80;x.ship.hull=Math.round(hullMax(x.ship)*.7);G.fleet.push(x.ship);G.crew+=x.crew;
        ventMsg('아카풀코에서 돌아오다',`${J(x.ship.n,'이','가')} 태평양을 건너 돌아왔다!\n아카풀코에서 짐을 팔고 멕시코 은 ${fmt(v)}솔도어치를 싣고 왔다. (실어 보낸 짐의 ${m.toFixed(1)}배)\n태평양을 건넌 상회로 이름이 났다. (명성 +80)\n${J(x.ship.n,'과','와')} 선원 ${x.crew}명이 함대로 돌아왔다. 배는 많이 상했다.`)}
      else if(r<ps+(1-ps)*.4){const v=Math.round(x.b*1.1);G.money.sol+=v;G.fame+=20;x.ship.hull=Math.round(hullMax(x.ship)*.35);G.fleet.push(x.ship);const c=Math.round(x.crew*.6);G.crew+=c;
        ventMsg('겨우 돌아온 배',`${J(x.ship.n,'이','가')} 폭풍과 괴혈병에 시달리다 겨우 돌아왔다.\n짐 일부를 잃어 은 ${fmt(v)}솔도어치만 건졌다.\n선원 ${c}명만 살아 돌아왔다. (명성 +20)`)}
      else ventMsg('돌아오지 않는 배',`${J(x.ship.n,'이','가')} 기한이 지나도 돌아오지 않는다. 태평양 어딘가에서 짐과 선원 ${x.crew}명과 함께 사라진 듯하다.`)}
    else if(x.k==='luzon'){const back=Math.round(x.b*.5),fav=Math.round(x.b/4000),fm=Math.round(x.b/5000);G.money.sol+=back;G.favor=(G.favor||0)+fav;G.fame+=fm;const got=[];for(const z of['luz','vis'])if(addChartPiece(z))got.push(ZD[z].n);
      ventMsg('마쓰쿠라 시게마사의 죽음',`루손 원정을 준비하던 마쓰쿠라 시게마사가 세상을 떠났다. 원정은 없던 일이 되었다.\n아들 가쓰이에가 출자금의 절반 ${fmt(back)}솔도를 돌려주었다.\n막부는 남쪽 바다에 돈을 댄 상회를 눈여겨보았다. (호의 +${fav}, 명성 +${fm})${got.length?`\n정찰선이 가져온 ${got.join('·')}의 해도를 얻었다.`:''}`)}
    else if(x.k==='tay'){const b=x.b;const show=()=>showModal('타이오완 사건',`<p>대원에 닿은 하마다 야효에가 네덜란드의 통행세 요구에 맞서 총독 피터르 누이츠를 인질로 잡았다. 스에쓰구 헤이조가 출자한 상인들의 뜻을 묻는다.</p>`,
        [[`생사로 배상을 받아낸다`,()=>{const v=Math.round(b*2.2);G.money.sol+=v;G.fame+=25;G.flags.dutchBan=Math.max(G.flags.dutchBan||0,dayNum(1633,1,1));closeModal();msg('강경한 결말',`네덜란드가 억류한 생사와 배상금을 받아 냈다. 몫으로 ${fmt(v)}솔도를 받았다. (명성 +25)\n네덜란드는 이 일을 잊지 않을 것이다. 네덜란드 항구 입항 금지가 1633년까지 이어진다.`)}],
         [`중재에 나선다`,()=>{const v=Math.round(b*1.4);G.money.sol+=v;G.fame+=10;G.favor=(G.favor||0)+15;G.flags.dutchBan=Math.min(G.flags.dutchBan||dayNum(1632,9,1),dayNum(1631,1,1));closeModal();msg('조용한 결말',`양쪽을 오가며 인질을 풀고 셈을 맞추었다. 몫으로 ${fmt(v)}솔도를 받았다. (명성 +10, 호의 +15)\n네덜란드 항구 입항 금지가 1631년 정월에 풀린다.`)}]]);
      if(modalOpen())modalQueue.push(show);else show()}}
  G.vent=keep}
function ventMsg(t,x){addNews(t,x.split('\n')[0]);msg(t,x)}
// --- 짐칸을 차지하는 것들: 대포·화약·석궁·선원 거처·수리 자재·승객 ---
const GUNW=50,AMMOW=5,ARMSW=4,MATW=10,BERTHW=6,PAXW=15,GUNP=900,AMMOP=12,ARMSP=60,MATP=25;
const gunsOn=s=>s.gn!=null?s.gn:shipStat(s).guns;
const gunsAll=()=>G.fleet.reduce((a,s)=>a+gunsOn(s),0);
const paxN=()=>(G.pax||[]).reduce((a,x)=>a+x.n,0);
function holdExtra(){const f=fleetBase();return gunsAll()*GUNW+(G.ammo||0)*AMMOW+(G.arms||0)*ARMSW+(G.mat||0)*MATW+Math.max(0,G.crew-f.cmin)*BERTHW+paxN()*PAXW}
function holdLines(){const f=fleetBase();return[['대포',gunsAll()+'문',gunsAll()*GUNW],['화약·포탄',(G.ammo||0)+'단위',(G.ammo||0)*AMMOW],['석궁·창',(G.arms||0)+'벌',(G.arms||0)*ARMSW],['수리 자재',(G.mat||0)+'단위',(G.mat||0)*MATW],['선원 거처',`최소 인원 넘는 ${Math.max(0,G.crew-f.cmin)}명`,Math.max(0,G.crew-f.cmin)*BERTHW],['승객',paxN()+'명',paxN()*PAXW]]}
function supplies(p){const f=fleet(),room=f.cap-cargoUsed(),L=v=>moneyStr(p.cur,toLocal(v,p.cur));
  const buy=(k,n,price,w,max)=>{n=Math.min(n,Math.floor((fleet().cap-cargoUsed())/w),max??1e9);if(n<=0){warn('자리 부족','짐칸에 자리가 없다.');return}if(totalSilver()<n*price){warn('돈 부족','돈이 모자란다.');return}payBase(n*price,p.cur);G[k]=(G[k]||0)+n;topBar();supplies(p)};
  const sell=(k,n,price)=>{n=Math.min(n,G[k]||0);if(n<=0)return;G.money[p.cur]+=toLocal(n*price*.5,p.cur);G[k]-=n;topBar();supplies(p)};
  showModal(`${p.n} — 군수품·자재`,`<p>남은 짐 자리: <span class="${room<50?'r':''}">${fmt(room)}관</span></p><table class="tt">
   <tr><td class="c">화약·포탄</td><td class="n">${G.ammo||0}단위</td><td class="d">포격 한 번에 대포 한 문당 1단위를 쓴다. 떨어지면 대포를 쏠 수 없다. 1단위 ${AMMOW}관 · ${L(AMMOP)}</td></tr>
   <tr><td class="c">석궁·창</td><td class="n">${G.arms||0}벌</td><td class="d">선원을 무장시켜 백병전에서 강해진다 (선원 수만큼 갖추면 최대 1.6배). 1벌 ${ARMSW}관 · ${L(ARMSP)}</td></tr>
   <tr><td class="c">수리 자재</td><td class="n">${G.mat||0}단위</td><td class="d">목재와 돛천. 바다 위에서 선장실 [상태]의 [자재로 수리]로 선체를 고친다 (1단위 선체 +6). 1단위 ${MATW}관 · ${L(MATP)}</td></tr></table>
   <p class="d">대포는 조선소에서 싣고 내린다 (1문 ${GUNW}관). 최소 인원을 넘는 선원은 한 명당 ${BERTHW}관, 승객은 한 명당 ${PAXW}관의 자리를 차지한다. 되팔면 반값이다.</p>`,
   [['화약 +20',()=>buy('ammo',20,AMMOP,AMMOW)],['화약 +50',()=>buy('ammo',50,AMMOP,AMMOW)],['석궁 +10',()=>buy('arms',10,ARMSP,ARMSW)],['석궁 선원 수만큼',()=>buy('arms',Math.max(0,G.crew-(G.arms||0)),ARMSP,ARMSW),(G.arms||0)>=G.crew],['자재 +5',()=>buy('mat',5,MATP,MATW)],
    ['화약 -20 팔기',()=>sell('ammo',20,AMMOP),!(G.ammo>0)],['석궁 -10 팔기',()=>sell('arms',10,ARMSP),!(G.arms>0)],['자재 -5 팔기',()=>sell('mat',5,MATP),!(G.mat>0)],['돌아간다',()=>dockyard(p)]])}
function matRepair(){if(!(G.mat>0)){warn('자재 없음','수리 자재가 없다.');return}const hurt=G.fleet.filter(s=>s.hull<hullMax(s));if(!hurt.length){warn('수리','고칠 곳이 없다.');return}
  let used=0;while(G.mat>0){const s=G.fleet.filter(s=>s.hull<hullMax(s)).sort((a,b)=>a.hull/hullMax(a)-b.hull/hullMax(b))[0];if(!s)break;s.hull=Math.min(hullMax(s),s.hull+6);G.mat--;used++;if(used>=10)break}
  addLog(`수리 자재 ${used}단위로 배를 손보았다.`,false);topBar()}
// 승객
const PAX_K={pil:{n:'성지 순례자',per:90},mer:{n:'상인 일행',per:110},env:{n:'사절단',per:400}};
function genPax(p){const out=[];const majors=PORTS.filter(q=>!q.minor&&q.id!==p.id);
  const dist=q=>Math.hypot(q.tx-p.tx,q.ty-p.ty);const mk=(k,to,n)=>{const d=dist(to);return{kind:k,n,from:p.id,to:to.id,pay:Math.round(PAX_K[k].per*n*(1+d/90)/10)*10,due:G.day+Math.round(25+d*1.6+Math.random()*30)}};
  if(['venice','genoa','marseille','barcelona','livorno','naples','ancona'].includes(p.id)&&Math.random()<.45)out.push(mk('pil',PD.jaffa,6+Math.random()*16|0));
  if(Math.random()<.6){const cand=majors.filter(q=>dist(q)<90);if(cand.length)out.push(mk('mer',pick(cand,Math.random),3+Math.random()*8|0))}
  if(Math.random()<.08){const cand=majors.filter(q=>dist(q)<120);if(cand.length){const o=mk('env',pick(cand,Math.random),4+Math.random()*5|0);out.push(o)}}
  return out}
function paxCheckDock(p){G.pax=G.pax||[];const keep=[];for(const x of G.pax){if(x.to!==p.id){keep.push(x);continue}const K=PAX_K[x.kind];
    if(x.kind==='mis'&&Math.random()<.3){const fine=Math.round(totalSilver()*.2);payBase(fine,'sol');G.fame=Math.max(0,G.fame-30);msg('선교사가 붙잡혔다',`${p.n} 관리들이 배를 뒤져 숨어 있던 선교사 ${x.n}명을 찾아냈다.\n금교령을 어긴 죄로 벌금 ${fmt(fine)}솔도를 물고 명성 -30.`);continue}
    G.money.sol+=x.pay;G.fame+=x.kind==='env'?10:x.kind==='mis'?0:2;addLog(`${K.n} ${x.n}명을 ${p.n}에 내려 주고 운임 ${fmt(x.pay)}솔도를 받았다.`);if(x.kind==='env')addNews('사절단을 태워 주다',`${PD[x.from].n}에서 온 사절단을 ${p.n}까지 무사히 모셨다. (명성 +10)`)}G.pax=keep}
function paxDaily(){if(!G.pax||!G.pax.length)return;G.pax=G.pax.filter(x=>{if(G.day>x.due){G.fame=Math.max(0,G.fame-5);addLog(`${PAX_K[x.kind].n} ${x.n}명이 약속한 날짜를 넘겨 화를 냈다. 다음 항구에서 내리겠다고 한다. (명성 -5)`);return false}return true})}
const paxLine=x=>`${PAX_K[x.kind].n} ${x.n}명 → ${PD[x.to].n} · ${fmt(x.pay)}솔도 · ${x.due-G.day}일 남음`;
function quoteBuy(p,g,q){const u=unitAt(p,g)*buyMul(p)*bx(p,g),c=capLeft(p,g,'b');return Math.min(q,c)*u+Math.max(0,q-c)*u*BUY_OVER}
function sellUnit(p,g){return unitAt(p,g)*sellMul(p)*freshF(g)*novF(p,g)*(contra(p,g)?1.3:1)}
function quoteSell(p,g,q){const u=sellUnit(p,g),c=knowLv(p,g)<=1?q:capLeft(p,g,'s');return Math.min(q,c)*u+Math.max(0,q-c)*u*overDisc(p,g)}
// 하루 더 머물며 장사: 새 손님과 되파는 상인이 찾아와 소화량이 3할씩 다시 찬다. 시세는 그날의 시장을 따른다
const MOR_PORT=p=>p.minor?(p.minor==='tav'?7:4):10;
function restDay(p){dailyTick(false);G.morale=Math.min(90,(G.morale??60)+MOR_PORT(p));G.seaD=0}
function stayDay(p,quiet){restDay(p);if(p.minor){if(!quiet)addLog(`${p.n}에서 하루 쉬었다. (사기 ${Math.round(G.morale)})`,false);topBar();return}
  capRefill(p,capStore(p),CAP_STAY);relAdd(p,1200);if(G.offers&&G.offers[p.id]&&G.day-G.offers[p.id].day>=3)delete G.offers[p.id];takeSnap(p);
  if(!quiet)addLog(`${p.n}에 하루 더 머물렀다. 새 손님들이 찾아왔고 선원들도 쉬었다. (사기 ${Math.round(G.morale)})`,false);topBar()}
function stayUntil(p){let n=0;while(n<5){if(!p.minor&&capAllFull(p)&&(G.morale??60)>=70)break;if(p.minor&&(G.morale??60)>=80)break;stayDay(p,true);n++;if(modalOpen())break}
  addLog(n?`${p.n}에 ${n}일 머물렀다. ${p.minor?'':capAllFull(p)?'손님들이 다시 넉넉해졌다. ':'아직 덜 찼다. '}(사기 ${Math.round(G.morale)})`:`더 머물 까닭이 없다.`,false);topBar();return n}
function maxBuy(p,g){
  if(!p.prod[g]||!inSeason(g)||twShut(p,g))return 0;const st=G.market[p.id][g];let lim=Math.floor(st-s0(p,g)*.2);lim=Math.min(lim,Math.floor((fleet().cap-cargoUsed())/GD[g].w));
  if(p.voc&&g==='clove')lim=Math.min(lim,Math.max(0,((p.id==='ambon'?25:10)*(fameTier()>=4?2:1))-(G.flags.cloveBought||0)));
  const money=G.money[p.cur]*curVal(p.cur);let lo=0,hi=Math.max(0,lim);while(lo<hi){const m=(lo+hi+1)>>1;if(quoteBuy(p,g,m)<=money+1e-6)lo=m;else hi=m-1}
  if(p.korea){let capQ=0;while(capQ<lo&&quoteBuy(p,g,capQ+1)<=G.tradeCap)capQ++;lo=capQ}
  return lo}

// --- 세이브 ---
const SAVEKEY='ponente_med_save_v1';
function rleEnc(a){const r=[];let c=0,n=0;for(const v of a){if(v===c)n++;else{r.push(n);c=v;n=1}}r.push(n);return r.map(x=>x.toString(36)).join(',')}
function rleDec(s,a){let i=0,v=0;for(const t of s.split(',')){const n=parseInt(t,36);a.fill(v,i,i+n);i+=n;v^=1}}
// 쓰시마 허가: null이면 허가 없음 (날짜 0은 1970년이라 쓰면 안 된다)
function permitOk(){return typeof G.permitUntil==='number'&&G.permitUntil<dayNum(1700,1,1)&&G.day<G.permitUntil}
function migrate(){
  if(G.haz){for(const i of PATCH)G.haz[i]=0;for(let i=MW;i<MW*MH-MW;i++)if(G.haz[i]===1&&(LAND[i-1]||LAND[i+1]||LAND[i-MW]||LAND[i+MW]))G.haz[i]=0}
  for(const p of [...PORTS,...Object.values(INLAND)]){G.market[p.id]=G.market[p.id]||{};for(const gd of GOODS)if(G.market[p.id][gd.id]==null)G.market[p.id][gd.id]=s0(p,gd.id);}
  G.cond=G.cond||{};G.ledger=G.ledger||{};G.nov=G.nov||{};G.orders=G.orders||[];G.out=G.out||{};G.col=G.col||{};G.vent=G.vent||[];G.surveys=G.surveys||[];G.pax=G.pax||[];G.missions=G.missions||[];G.prum=G.prum||[];for(const x of G.people||[])if(x.sk&&x.sk.war==null)x.sk.war=1+(Math.random()<.35?1:0)+(x.o==='jp'&&Math.random()<.4?2:0);if(!G.flags.hold){G.flags.hold=1;G.ammo=(G.ammo||0)+gunsAll()*6+20}if(!G.flags.w3){G.flags.w3=1;setTimeout(()=>{try{if(cargoUsed()>fleet().cap)addLog('교역품 무게 기준이 바뀌어 짐이 짐칸을 넘었다. 과적이라 배가 느려지니 짐을 덜어 내자.')}catch(e){}},0)}if(!G.cbs){G.cbs={};setTimeout(()=>{try{chartCheck(true)}catch(e){}},0)}if(!G.rel){G.rel={};for(const p of PORTS)if(!p.minor&&G.visited&&G.visited[p.id])G.rel[p.id]=5000}
  G.cmd=G.cmd||{mode:'coast',pol:'norm'};if(G.crewSk==null)G.crewSk=30;G.lastVisit=G.lastVisit||{};G.anchor=null;G.cf=null;G.halfSail=0;
  if(typeof G.permitUntil==='number'&&G.permitUntil>=dayNum(1700,1,1))G.permitUntil=G.permitUntil>0?G.day+365:null;
  if(!G.fleet){G.fleet=[{t:G.ship||'s',n:G.shipName||'후쿠마루',hull:G.hull??SHIPS[G.ship||'s'].hull}];delete G.ship;delete G.shipName;delete G.hull}
  G.equip=G.equip||{};G.yard=G.yard||{};G.yardInv=G.yardInv||{};for(const sh of G.fleet)sh.u=sh.u||{};
  G.rateBase=G.rateBase||{sol:1,duc:1,dir:1,asp:1};G.rateHist=G.rateHist||[];
  if(!G.seed){G.seed=(Math.random()*2**31)|0;G.surv=new Uint8Array(MW*MH);G.log=[];G.wx='clear';G.drift=[0,0];G.track=[];G.lmSeen={};G.portExact={};G.est={...G.pos};G.err=0;delete G.rev;if(G.docked){G.pos={...portTrue(PD[G.docked])};G.est={...G.pos}}}
  // v0.7: 통역·안내인 → 인물, 식량·물·사기
  if(!G.people){G.people=[];const r=rng(G.seed+11);
    for(const l of G.interp||[]){const o={ib:'pt',cn:'cn',ms:'ms',siam:'th',kr:'kr',jp:'jp'}[l]||'jp';const x=makePerson(o,r);if(!x.langs.includes(l))x.langs.push(l);x.fameReq=0;G.people.push(x)}
    for(const z of G.pilots||[]){const o={kyu:'jp',chn:'cn',scs:'cn',phi:'es',sia:'th',mal:'ms',mol:'nl'}[z]||'jp';const x=makePerson(o,r);if(!x.seas.includes(z))x.seas.push(z);x.fameReq=0;x.role=roleP('nav')?null:'nav';G.people.push(x)}}
  delete G.interp;delete G.pilots;
  if(G.water==null){G.water=fleet().prov;G.prov=Math.min(G.prov||0,foodRate()*20)}
  if(G.morale==null)G.morale=70;
  {const f=fleet();while(cargoUsed()>f.cap&&G.prov>1)G.prov=Math.max(0,G.prov-1);if(cargoUsed()>f.cap){const r=Math.max(0,f.cap-((G.prov||0)*5+(G.water||0)*4))/Math.max(1,cargoUsed()-((G.prov||0)*5+(G.water||0)*4));for(const g in G.cargo){G.cargo[g]=Math.floor(G.cargo[g]*r);if(!G.cargo[g])delete G.cargo[g]}}}
  for(const x of G.people||[])x.spec=topSkill(x.sk,x.spec);for(const k in G.tav||{})for(const x of G.tav[k].list||[])x.spec=topSkill(x.sk,x.spec);
  {const mapZ=(x,z)=>z==='yel'?(x.o==='kr'?'ykr':'sdg'):z==='kyu'?(x.o==='kr'?'tsu':x.o==='ryu'?'oki':'kyw'):z==='chn'?'fuj':z==='scs'?(x.o==='vn'?'cha':x.o==='cn'||x.o==='pt'?'gd':'par'):z==='phi'?'luz':z==='mal'?'mlk':z;
   const fix=x=>{if(x&&x.gr==null){x.gr=x.trait==='배움이 빠름'?1.4:[.7,1,1,1.4][(parseInt(String(x.id).slice(1),36)||0)%4];x.xp={}}if(x&&x.seas)x.seas=[...new Set(x.seas.map(z=>mapZ(x,z)))].filter(z=>ZD[z])};(G.people||[]).forEach(fix);for(const k in G.tav||{})(G.tav[k].list||[]).forEach(fix);G.zexp=G.zexp||{};if(G.zexp.yel){G.zexp.ykr=(G.zexp.ykr||0)+G.zexp.yel;delete G.zexp.yel}if(G.cpc&&G.cpc.yel){G.cpc.ykr=G.cpc.yel;delete G.cpc.yel}}
  G.v=4;
}
function save(){try{const hz=[];if(G.haz)for(let i=0;i<G.haz.length;i++)if(G.haz[i])hz.push(i*4+G.haz[i]);const o={...G,surv:'',ck:ckEnc(G.ck),haz:hz};localStorage.setItem(SAVEKEY,JSON.stringify(o));return true}catch(e){return false}}
function hasSave(){try{return!!localStorage.getItem(SAVEKEY)}catch(e){return false}}
function load(){try{const o=JSON.parse(localStorage.getItem(SAVEKEY));if(!o)return false;resetPorts();{const sv=new Uint8Array(MW*MH);if(o.surv)rleDec(o.surv,sv);o.surv=sv}const oldCk=typeof o.ck!=='string';if(!oldCk)o.ck=ckDec(o.ck);else delete o.ck;{const hz=new Uint8Array(MW*MH);if(Array.isArray(o.haz))for(const v of o.haz)hz[v>>2]=v&3;o.haz=hz}G=o;migrate();applySizes();buildWorld();if(oldCk){for(let i=0;i<MW*MH;i++)if(G.surv[i])G.ck[i]=Math.max(G.ck[i],230);for(const p of PORTS)if(G.visited[p.id])dockKnow(p);refreshChart()}G.surv=new Uint8Array(0);if(!G.flags.jp4){G.flags.jp4=1;for(const id of ['osaka','edo','tsuruga']){const p=PD[id],t=portTrue(p);if(cqAt(t.x,t.y)>=.28)G.rumored[id]=1}}if(!G.flags.minor3){G.flags.minor3=1;for(const p of PORTS)if(p.minor&&!G.rumored[p.id]&&cqAt(portTrue(p).x,portTrue(p).y)>=.4)G.rumored[p.id]=1}
  for(const ev of EVENTS)if(G.fired[ev.id]&&ev.fx)ev.fx(G);return true}catch(e){console.error(e);return false}}

// 한국어 조사
function J(w,a,b){const m=String(w).replace(/[^가-힣0-9]+$/,'');const c=m.charCodeAt(m.length-1);let bat;if(c>=0xac00&&c<=0xd7a3)bat=(c-0xac00)%28!==0;else bat='013678'.includes(m.slice(-1));return w+(bat?a:b)}
// ===== 항해: 실제 지형 · 틀린 해도 · 추정 위치 =====
// --- 세밀한 실제 지형 (0.05도) ---
const FW=FINEDATA.FW,FH=FINEDATA.FH,FS=5;
const FINE=new Uint8Array(FW*FH);rleDec(FINEDATA.rle,FINE);
// 지도 자료에서 붙어 버린 좁은 해협을 물길로 뚫는다 (위도·경도, 폭은 도 단위)
const CHANNELS=[{n:'보스포루스 해협',pts:[[41.24,29.13],[41.17,29.07],[41.09,29.06],[41.04,29.02],[40.99,28.99]],w:.03,cell:[151,22]},{n:'다르다넬스 해협',pts:[[40.02,26.17],[40.12,26.38],[40.21,26.43],[40.33,26.62],[40.42,26.70],[40.47,26.80]],w:.04,cell:[143,27],cells:[[142,27],[143,27],[143,26],[144,26]]},{n:'메시나 해협',pts:[[38.31,15.65],[38.22,15.62],[38.14,15.57]],w:.03,cell:[109,35]}];
for(const c of CHANNELS){const la=c.pts.map(p=>p[0]),lo=c.pts.map(p=>p[1]);c.bb=[Math.min(...la)-c.w,Math.max(...la)+c.w,Math.min(...lo)-c.w,Math.max(...lo)+c.w]}
function inChanLL(lat,lon){for(const c of CHANNELS){if(lat<c.bb[0]||lat>c.bb[1]||lon<c.bb[2]||lon>c.bb[3])continue;const k=Math.cos(lat*Math.PI/180);
  for(let i=0;i+1<c.pts.length;i++){const[a0,b0]=c.pts[i],[a1,b1]=c.pts[i+1];const ax=(b0)*k,ay=a0,bx=b1*k,by=a1,px=lon*k,py=lat;const dx=bx-ax,dy=by-ay;const t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy)));if(Math.hypot(px-ax-t*dx,py-ay-t*dy)<c.w/2)return true}}return false}
const inChan=(x,y)=>{const l=t2ll(x,y);return inChanLL(l.lat,l.lon)};
for(const c of CHANNELS){const a=ll2t(c.bb[1],c.bb[2]),b=ll2t(c.bb[0],c.bb[3]);for(let fy=Math.floor(a.y*FS);fy<=b.y*FS;fy++)for(let fx=Math.floor(a.x*FS);fx<=b.x*FS;fx++)if(inChan((fx+.5)/FS,(fy+.5)/FS))FINE[fy*FW+fx]=0}
const isLandF=(fx,fy)=>fx<0||fy<0||fx>=FW||fy>=FH||FINE[fy*FW+fx]===1;
const landAtPos=(x,y)=>landV(x,y);
const REEF=new Uint8Array(FW*FH);
// ===== 해안선 (벡터): 확대해도 매끄러운 육지와 정밀한 육지 판정 =====
// 좌표는 0.25도 칸 단위 (x: 동쪽, y: 남쪽)
const RINGS=[];
{const k=COASTDATA.Q/RES,kx=(COASTDATA.QX||COASTDATA.Q)/RESX,ox=(COASTDATA.LON0-LON0)/RESX,oy=(LAT1-COASTDATA.LAT1)/RES;
  for(const r of COASTDATA.d.split(';')){const v=r.split(',').map(t=>parseInt(t,36));const n=v.length/2;const a=new Float32Array(n*2);let x=0,y=0,mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;
    for(let i=0;i<n;i++){x=i?x+v[i*2]:v[0];y=i?y+v[i*2+1]:v[1];const X=x*kx+ox,Y=y*k+oy;a[i*2]=X;a[i*2+1]=Y;if(X<mnx)mnx=X;if(X>mxx)mxx=X;if(Y<mny)mny=Y;if(Y>mxy)mxy=Y}
    RINGS.push({p:a,b:[mnx,mny,mxx,mxy]})}}
// 가로 띠마다 그 띠를 지나는 변을 모아 둔다 → 점이 육지인지 빠르게 판정
const BAND=.1,NB=Math.ceil(MH/BAND)+1;const BANDS=Array.from({length:NB},()=>[]);
for(const R of RINGS){const a=R.p,n=a.length/2;for(let i=0;i<n;i++){const j=(i+1)%n;const y1=a[i*2+1],y2=a[j*2+1];const b0=Math.max(0,Math.floor(Math.min(y1,y2)/BAND)),b1=Math.min(NB-1,Math.floor(Math.max(y1,y2)/BAND));for(let b=b0;b<=b1;b++)BANDS[b].push(a[i*2],y1,a[j*2],y2)}}
const BANDF=BANDS.map(b=>Float32Array.from(b));
// 해안선을 짧은 토막으로 나눠 둔다 (화면 근처만 그리기 위해)
const CHUNKS=[];for(const R of RINGS){const a=R.p,n=a.length/2;for(let s=0;s<n;s+=40){const e=Math.min(n,s+41);const q=new Float32Array((e-s+(e===n?1:0))*2);let k=0,mnx=1e9,mxx=-1e9,mny=1e9,mxy=-1e9;for(let i=s;i<e;i++){q[k++]=a[i*2];q[k++]=a[i*2+1]}if(e===n){q[k++]=a[0];q[k++]=a[1]}for(let i=0;i<q.length;i+=2){mnx=Math.min(mnx,q[i]);mxx=Math.max(mxx,q[i]);mny=Math.min(mny,q[i+1]);mxy=Math.max(mxy,q[i+1])}CHUNKS.push({p:q,b:[mnx,mny,mxx,mxy]})}}
function landV(x,y){if(x<0||y<0||x>=MW||y>=MH)return true;if(inChan(x,y))return false;const e=BANDF[Math.floor(y/BAND)];let c=0;for(let i=0;i<e.length;i+=4){const y1=e[i+1],y2=e[i+3];if((y1>y)!==(y2>y)){const xi=e[i]+(y-y1)/(y2-y1)*(e[i+2]-e[i]);if(xi>x)c^=1}}return c===1}
// 암초 지점 (세밀 칸마다 1~2개, 반경 약 0.6km)
const REEFR=.022;const REEFP=new Map();
function buildReefPoints(r){REEFP.clear();for(let i=0;i<REEF.length;i++){if(!REEF[i])continue;const fx=i%FW,fy=(i/FW)|0;const pts=[];const n=1+(r()<.4?1:0);for(let k=0;k<n;k++){const x=(fx+.15+r()*.7)/FS,y=(fy+.15+r()*.7)/FS;if(!landV(x,y))pts.push([x,y])}if(pts.length)REEFP.set(i,pts);else REEF[i]=0}}
function reefAt(x,y){const fx=Math.floor(x*FS),fy=Math.floor(y*FS);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const p=REEFP.get((fy+dy)*FW+fx+dx);if(!p)continue;for(const q of p)if((q[0]-x)**2+(q[1]-y)**2<REEFR*REEFR)return true}return false}
// 항구: 실제 해안선 기준으로 가장 가까운 바다 지점
function portTrueV(p){const t=ll2t(p.lat,p.lon);let best=null,bd=1e9;
  for(let dy=-30;dy<=30;dy++)for(let dx=-30;dx<=30;dx++){const x=t.x+dx*.01,y=t.y+dy*.01;if(landV(x,y))continue;let coast=0;for(const[a,b]of[[.03,0],[-.03,0],[0,.03],[0,-.03]])if(landV(x+a,y+b))coast=1;const d=dx*dx+dy*dy+(coast?0:400);if(d<bd){bd=d;best=[x,y]}}
  return best?{x:best[0],y:best[1]}:null}

function portTrue(p){
  if(p._px==null){const v=portTrueV(p);if(v){p._px=v.x;p._py=v.y;return v}}
  if(p._px==null){const t=ll2t(p.lat,p.lon);const cx=Math.floor(t.x*FS),cy=Math.floor(t.y*FS);let best=null,bd=1e9;
    for(let dy=-12;dy<=12;dy++)for(let dx=-12;dx<=12;dx++){const x=cx+dx,y=cy+dy;if(isLandF(x,y))continue;let coast=0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(isLandF(x+a,y+b))coast=1;const d=dx*dx+dy*dy-(coast?3:0);if(d<bd){bd=d;best=[x,y]}}
    p._px=(best[0]+.5)/FS;p._py=(best[1]+.5)/FS}
  return{x:p._px,y:p._py}}
const fmtLat=lat=>`${lat>=0?'북위':'남위'} ${Math.floor(Math.abs(lat))}°${String(Math.round(Math.abs(lat)%1*60)).padStart(2,'0')}′`;
const fmtLon=lon=>`동경 ${Math.floor(lon)}°${String(Math.round(lon%1*60)).padStart(2,'0')}′`;
const KM=27.75; // 0.25도 한 칸 ≈ 27.75km
const inB=(lat,lon,b)=>lat>=b.lat0&&lat<=b.lat1&&lon>=b.lon0&&lon<=b.lon1;

// --- 해도: 칸마다 아는 정도(0~1)가 다르다. 모르는 곳일수록 해안이 어긋나고 뭉개지고, 작은 섬은 빠진다 ---
const CHART=new Uint8Array(MW*MH),CQ=new Float32Array(MW*MH),CQS=new Float32Array(MW*MH),BASEQ=new Float32Array(MW*MH),CDX=new Float32Array(MW*MH),CDY=new Float32Array(MW*MH),FLX=new Float32Array(MW*MH),FLY=new Float32Array(MW*MH);
const SEEN=new Uint8Array(MW*MH); // 오늘 눈으로 본 칸 (하루가 지나면 해도에 반영)
const EXACTQ=.88,NAVQ=.5;
let chartVer=0,PHANTOM=[],nExact=-1;
const hsh=(a,b)=>{let h=Math.imul(a|0,374761393)^Math.imul((b|0)+1,668265263)^((G&&G.seed)|0);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return(h>>>0)/4294967296};
function qAt(lat,lon){let q=.15;for(const b of CHARTQ)if(inB(lat,lon,b)){q=b.q;break}
  const k=Math.cos(lat*Math.PI/180);let d=9;for(let i=0;i+1<FATHER_ROUTE.length;i++){const[a0,b0]=FATHER_ROUTE[i],[a1,b1]=FATHER_ROUTE[i+1];const ax=b0*k,ay=a0,bx=b1*k,by=a1,px=lon*k,py=lat,dx=bx-ax,dy=by-ay;const t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy),0,1);d=Math.min(d,Math.hypot(px-ax-t*dx,py-ay-t*dy))}
  const c=d<.6?.45:d<1.5?.45-(d-.6)/.9*.2:0;return Math.max(q,c)}
function boxBlur(src,dst,R){const tmp=new Float32Array(MW*MH),D=2*R+1;
  for(let y=0;y<MH;y++){let s=0;for(let x=-R;x<=R;x++)s+=src[y*MW+clamp(x,0,MW-1)];for(let x=0;x<MW;x++){tmp[y*MW+x]=s/D;s+=src[y*MW+clamp(x+R+1,0,MW-1)]-src[y*MW+clamp(x-R,0,MW-1)]}}
  for(let x=0;x<MW;x++){let s=0;for(let y=-R;y<=R;y++)s+=tmp[clamp(y,0,MH-1)*MW+x];for(let y=0;y<MH;y++){dst[y*MW+x]=s/D;s+=tmp[clamp(y+R+1,0,MH-1)*MW+x]-tmp[clamp(y-R,0,MH-1)*MW+x]}}}
function buildBaseQ(){const raw=new Float32Array(MW*MH);for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const{lat,lon}=t2ll(x+.5,y+.5);raw[y*MW+x]=qAt(lat,lon)}boxBlur(raw,BASEQ,1)}
function buildField(){const r=rng(G.seed);const ph=[...Array(14)].map(()=>r()*6.28),fr=[...Array(10)].map(()=>.03+r()*.07);
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const i=y*MW+x;
    FLX[i]=(Math.sin(x*fr[0]+ph[0])*Math.cos(y*fr[1]+ph[1])+.5*Math.sin((x+y)*fr[2]+ph[2])+.3*Math.sin(y*fr[6]+ph[8]))/1.5;
    FLY[i]=(Math.cos(x*fr[3]+ph[3])*Math.sin(y*fr[4]+ph[4])+.5*Math.sin((x-y)*fr[5]+ph[5])+.3*Math.cos(x*fr[7]+ph[9]))/1.5}
  // 소문으로만 전하는, 실제로는 없는 섬
  PHANTOM=[];let tries=0;while(PHANTOM.length<9&&tries++<6000){const x=r()*MW|0,y=r()*MH|0,i=y*MW+x;if(BASEQ[i]<.08||BASEQ[i]>.4)continue;let near=false;for(let dy=-4;dy<=4&&!near;dy++)for(let dx=-4;dx<=4;dx++)if(x+dx>=0&&y+dy>=0&&x+dx<MW&&y+dy<MH&&LAND[(y+dy)*MW+x+dx]){near=true;break}if(near)continue;
    const rad=.35+r()*.6,n=10,pts=[];for(let k=0;k<n;k++){const a=k/n*6.283,rr=rad*(.6+r()*.7);pts.push(x+.5+Math.cos(a)*rr*1.4,y+.5+Math.sin(a)*rr)}PHANTOM.push({x:x+.5,y:y+.5,i,p:Float32Array.from(pts)})}}
function ensureCk(){if(!G.ck||G.ck.length!==MW*MH)G.ck=new Uint8Array(MW*MH)}
const qOf=i=>Math.max(BASEQ[i],G.ck[i]/255);
const sminT=(q,key)=>{const u=1-q;return 2.4*u*u*u*u*(.7+.6*hsh(key,7))/RES}; // 이보다 작은 섬은 해도에서 빠진다 (칸 단위)
function refreshChart(){ensureCk();
  for(let i=0;i<MW*MH;i++)CQ[i]=qOf(i);
  boxBlur(CQ,CQS,1);
  for(let i=0;i<MW*MH;i++){const u=1-CQS[i],A=7*u*u*u;CDX[i]=A*FLX[i];CDY[i]=A*.45*FLY[i]} // 위도는 정오 관측으로 비교적 맞고, 경도가 크게 틀린다
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const i=y*MW+x;if(CQ[i]>=EXACTQ){CHART[i]=LAND[i];continue}if(CQ[i]<.04){CHART[i]=0;continue}
    CHART[i]=isLand(Math.round(x+CDX[i]),Math.round(y+CDY[i]))&&!(LAND[i]===0&&PATCH.has(i)&&CQ[i]>=.35)?1:0}
  const seen=new Uint8Array(MW*MH);
  for(let i=0;i<MW*MH;i++){if(!CHART[i]||seen[i]||CQ[i]>=EXACTQ)continue;const comp=[i];seen[i]=1;for(let k=0;k<comp.length&&comp.length<12;k++){const j=comp[k],x=j%MW,y=(j/MW)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+a,yy=y+b;if(xx<0||yy<0||xx>=MW||yy>=MH)continue;const n=yy*MW+xx;if(CHART[n]&&!seen[n]){seen[n]=1;comp.push(n)}}}
    if(comp.length<=10&&Math.sqrt(comp.length)<sminT(CQ[i],i))for(const j of comp)CHART[j]=0}
  for(const P of PHANTOM)if(CQ[P.i]<.5)CHART[P.i]=1;
  let ne=0;for(let i=0;i<MW*MH;i++)if(CQ[i]>=.85)ne++;if(ne!==nExact){nExact=ne;landDirty=true}
  chartVer++}
// 해도 좌표: 실제 위치가 해도에서는 어디에 그려져 있나
function cdAt(x,y){const fx=clamp(x-.5,0,MW-1.001),fy=clamp(y-.5,0,MH-1.001),x0=fx|0,y0=fy|0,tx=fx-x0,ty=fy-y0,i=y0*MW+x0;
  const a=(1-tx)*(1-ty),b=tx*(1-ty),c=(1-tx)*ty,d=tx*ty;return[CDX[i]*a+CDX[i+1]*b+CDX[i+MW]*c+CDX[i+MW+1]*d,CDY[i]*a+CDY[i+1]*b+CDY[i+MW]*c+CDY[i+MW+1]*d]}
function warp(x,y){const[dx,dy]=cdAt(x,y);return[x-dx,y-dy]}
const cqAt=(x,y)=>CQ[clamp(Math.floor(y),0,MH-1)*MW+clamp(Math.floor(x),0,MW-1)];
const accWord=q=>q<.12?'거의 없음':q<.3?'아주 대략':q<.5?'빈약함':q<.7?'쓸 만함':q<EXACTQ?'좋음':'정확';
// --- 해도를 고치는 길: 직접 본 것 · 아는 사람 · 지도 조각 · 입항 ---
function applySeen(){ensureCk();const inc=.075*Math.min(1.6,1+.1*roleSk('sur'));let n=0;{let c=0;for(let i=0;i<MW*MH;i++)if(SEEN[i])c++;roleXp('sur',c?.6+Math.min(.8,c/20):.15)}
  for(let i=0;i<MW*MH;i++){if(!SEEN[i])continue;SEEN[i]=0;const v=Math.min(255,Math.round((qOf(i)+inc)*255));if(v>G.ck[i]){G.ck[i]=v;n++}}
  if(peopleKnow()||n)refreshChart()}
let ZCELLS=null;
function zoneCells(){if(ZCELLS)return ZCELLS;ZCELLS=PILOTZ.map(()=>[]);const ix=new Map(PILOTZ.map((z,i)=>[z,i]));for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){const z=zoneAt(x+.5,y+.5);if(z)ZCELLS[ix.get(z)].push(y*MW+x)}return ZCELLS}
function raiseCells(L,floor,add,cap){ensureCk();let ch=0;for(const i of L){const cur=qOf(i);let nv=cur;if(floor!=null)nv=Math.max(nv,floor);if(add&&cur<cap)nv=Math.min(cap,Math.max(nv,cur+add));const b=Math.min(255,Math.round(nv*255));if(b>G.ck[i]){G.ck[i]=b;ch=1}}return ch}
function peopleKnow(){ensureCk();let ch=0;const nav=roleP('nav');PILOTZ.forEach((z,zi)=>{const who=aboard().filter(x=>x.seas.includes(z.id));if(!who.length)return;ch|=raiseCells(zoneCells()[zi],nav&&nav.seas.includes(z.id)?.55:.35)});return ch}
function zoneQ(zid){const zi=PILOTZ.findIndex(z=>z.id===zid);const L=zoneCells()[zi]||[];let s=0,n=0;for(const i of L){if(LAND[i])continue;s+=CQ[i];n++}return n?s/n:0}
const CP_MAX=4;
function addChartPiece(zid){const zi=PILOTZ.findIndex(z=>z.id===zid);if(zi<0)return false;G.cpc=G.cpc||{};if((G.cpc[zid]||0)>=CP_MAX)return false;G.cpc[zid]=(G.cpc[zid]||0)+1;raiseCells(zoneCells()[zi],null,.13,.7);refreshChart();return true}
function cellsNear(x,y,r){const L=[];for(let yy=Math.floor(y-r);yy<=y+r;yy++)for(let xx=Math.floor(x-r);xx<=x+r;xx++){if(xx<0||yy<0||xx>=MW||yy>=MH)continue;if((xx+.5-x)**2+(yy+.5-y)**2<=r*r)L.push(yy*MW+xx)}return L}
function dockKnow(p){const t=portTrue(p);raiseCells(cellsNear(t.x,t.y,2.6),null,.075,1);raiseCells(cellsNear(t.x,t.y,1.6),.72);peopleKnow();refreshChart()}
// 직접 본 칸을 적어 둔다 (해도에는 하루에 조금씩 반영). 해도와 어긋난 칸 수를 돌려준다
function survey(cx,cy,r){let miss=0,n=0,dsum=0;r=Math.max(r,.5);for(const i of cellsNear(cx,cy,r+.35)){if(SEEN[i])continue;SEEN[i]=1;n++;if(CQ[i]<EXACTQ&&CHART[i]!==LAND[i]){miss++;dsum+=Math.hypot(CDX[i],CDY[i])}}return{miss,n,off:miss?dsum/miss:0}}
function buildWorld(){
  if(!FCNT[0]&&!FCNT.some(v=>v))for(let y=0;y<FH;y++)for(let x=0;x<FW;x++)if(FINE[y*FW+x])FCNT[((y/FS)|0)*MW+((x/FS)|0)]++;
  if(!G.haz)G.haz=new Uint8Array(MW*MH);
  buildBaseQ();buildField();ensureCk();SEEN.fill(0);refreshChart();
  // 암초 (실제 해역 안에서 위치는 판마다 다르다)
  const r=rng(G.seed^0x5bd1);
  REEF.fill(0);for(const z of REEFS){const a=ll2t(z.lat1,z.lon0),b=ll2t(z.lat0,z.lon1);for(let fy=Math.floor(a.y*FS);fy<=b.y*FS;fy++)for(let fx=Math.floor(a.x*FS);fx<=b.x*FS;fx++){if(isLandF(fx,fy))continue;if(r()<z.d*.25)REEF[fy*FW+fx]=1}}
  buildReefPoints(r);
}
const chartLand=(x,y)=>x<0||y<0||x>=MW||y>=MH?1:(G.haz[y*MW+x]?1:CQ[y*MW+x]>=EXACTQ?LAND[y*MW+x]:CHART[y*MW+x]);
// 작은 섬·암초를 직접 보면 해도에 적어 넣는다 (거친 격자로는 안 보이는 것들)
const FCNT=new Uint8Array(MW*MH);
function markHaz(x,y,reef){const cx=Math.floor(x),cy=Math.floor(y);if(cx<0||cy<0||cx>=MW||cy>=MH)return;const i=cy*MW+cx;if(G.haz[i]||LAND[i]||PATCH.has(i))return;if(!reef&&(LAND[i-1]||LAND[i+1]||LAND[i-MW]||LAND[i+MW]))return;if(!reef&&FCNT[i]<2)return;G.haz[i]=reef?2:1}
function chartPortPos(p){const t=portTrue(p);const[x,y]=warp(t.x,t.y);if(G.visited[p.id]||G.portExact[p.id])return{x,y};const k=PORTS.indexOf(p);const a=hsh(k,11)*6.283,r=.7+hsh(k,13)*1.1;return{x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*.6}}
const portOnChart=p=>G.visited[p.id]||G.portExact[p.id]||G.rumored[p.id];
// 처음 아는 항구: 해도에 그 바다가 어느 정도 그려진 곳만
function startPorts(){for(const p of PORTS){const t=portTrue(p);const q=cqAt(t.x,t.y);if((p.known&&q>=.28)||q>=.4)G.rumored[p.id]=1;if(G.rumored[p.id]&&(q>=.5||p.id==='hoian'))G.portExact[p.id]=1}}
function ckEnc(a){const r=[];let c=a[0]>>4,n=0;for(const v of a){const q=v>>4;if(q===c)n++;else{r.push(c.toString(36)+n.toString(36));c=q;n=1}}r.push(c.toString(36)+n.toString(36));return r.join(',')}
function ckDec(s){const a=new Uint8Array(MW*MH);let i=0;for(const t of s.split(',')){const v=parseInt(t[0],36),n=parseInt(t.slice(1),36);a.fill(v?v*16+8:0,i,i+n);i+=n}return a}

// --- 해도 그리기 (양피지 · 잉크) ---
// 해안선을 아는 정도에 맞게 줄이고 비튼 모양을 만들어 두고, 화면은 조각(타일)으로 그려 둔다
let GEOM=[],geomVer=-1,geomT=0,FOGC=null,PARCH=null,LANDP=null;
const TS=256,CTILE=new Map();let OLDT=new Map();
const ROSES=[[22,117],[8,108],[30,130],[-3,122]];
function buildGeom(){const out=[];
  RINGS.forEach((R,ri)=>{const a=R.p,n=a.length/2,b=R.b;const sz=Math.max(b[2]-b[0],b[3]-b[1]);
    let q=cqAt((b[0]+b[2])/2,(b[1]+b[3])/2);const st=Math.max(1,(n/16)|0);for(let i=0;i<n;i+=st)q=Math.max(q,cqAt(a[i*2],a[i*2+1]));
    const hasPort=PORTS.some(pp=>{if(!portOnChart(pp))return false;const t=portTrue(pp);return t.x>=b[0]-.3&&t.x<=b[2]+.3&&t.y>=b[1]-.3&&t.y<=b[3]+.3});
    if(q<.03&&!hasPort)return;if(q<EXACTQ&&!hasPort&&sz<sminT(q,ri+9000))return;
    const tol=new Float32Array(n);for(let i=0;i<n;i++){const u=1-cqAt(a[i*2],a[i*2+1]);tol[i]=(.0015+.35*u*u*u*u)/RES}
    const keep=new Uint8Array(n);let far=0,fd=-1;for(let i=1;i<n;i++){const d=(a[i*2]-a[0])**2+(a[i*2+1]-a[1])**2;if(d>fd){fd=d;far=i}}keep[0]=keep[far]=keep[n-1]=1;
    const stk=[0,far,far,n-1];while(stk.length){const e=stk.pop(),s=stk.pop();if(e-s<2)continue;const x1=a[s*2],y1=a[s*2+1],x2=a[e*2],y2=a[e*2+1],dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1e-9;let md=0,mi=-1;
      for(let i=s+1;i<e;i++){const d=Math.abs(dy*a[i*2]-dx*a[i*2+1]+x2*y1-y2*x1)/L-tol[i];if(d>md){md=d;mi=i}}
      if(mi>=0){keep[mi]=1;stk.push(s,mi,mi,e)}}
    let m=0;for(let i=0;i<n;i++)if(keep[i])m++;if(m<3)return;
    const p=new Float32Array(m*2),qq=new Float32Array(m);let k=0,mnx=1e9,mny=1e9,mxx=-1e9,mxy=-1e9;
    for(let i=0;i<n;i++){if(!keep[i])continue;const[X,Y]=warp(a[i*2],a[i*2+1]);p[k*2]=X;p[k*2+1]=Y;qq[k]=cqAt(a[i*2],a[i*2+1]);k++;if(X<mnx)mnx=X;if(X>mxx)mxx=X;if(Y<mny)mny=Y;if(Y>mxy)mxy=Y}
    let mq=0;for(let i=0;i<m;i++)mq+=qq[i];mq/=m;let P=p,Q=qq;
    for(let it=mq<.45?2:mq<.8?1:0;it>0&&P.length/2<4000;it--){const n2=P.length/2,np=new Float32Array(n2*4),nq=new Float32Array(n2*2);for(let i=0;i<n2;i++){const j=(i+1)%n2,ax=P[i*2],ay=P[i*2+1],bx=P[j*2],by=P[j*2+1];np[i*4]=ax*.75+bx*.25;np[i*4+1]=ay*.75+by*.25;np[i*4+2]=ax*.25+bx*.75;np[i*4+3]=ay*.25+by*.75;nq[i*2]=Q[i];nq[i*2+1]=Q[j]}P=np;Q=nq}
    out.push({p:P,q:Q,b:[mnx-.5,mny-.5,mxx+.5,mxy+.5]})});
  for(const P of PHANTOM){if(CQ[P.i]>=.5)continue;const p=P.p;let mnx=1e9,mny=1e9,mxx=-1e9,mxy=-1e9;for(let i=0;i<p.length;i+=2){mnx=Math.min(mnx,p[i]);mxx=Math.max(mxx,p[i]);mny=Math.min(mny,p[i+1]);mxy=Math.max(mxy,p[i+1])}out.push({p,q:new Float32Array(p.length/2).fill(.15),b:[mnx,mny,mxx,mxy]})}
  GEOM=out;geomVer=chartVer;geomT=performance.now();OLDT=new Map(CTILE);CTILE.clear();
  // 모르는 바다는 바랜 얼룩으로
  if(!FOGC){FOGC=document.createElement('canvas');FOGC.width=MW;FOGC.height=MH}
  const fq=new Float32Array(MW*MH);boxBlur(CQ,fq,4);const fc=FOGC.getContext('2d'),im=fc.createImageData(MW,MH);for(let i=0;i<MW*MH;i++){const q=fq[i];im.data[i*4]=150;im.data[i*4+1]=128;im.data[i*4+2]=88;im.data[i*4+3]=Math.round(clamp((.4-q)/.4,0,1)*110)}fc.putImageData(im,0,0)}
function texture(base,amp,seed){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),im=x.createImageData(128,128);
  for(let i=0;i<128*128;i++){const px=i&127,py=i>>7;const n=(hsh(i,seed)*amp+hsh((px>>2)+(py>>2)*32,seed+1)*amp*.8)|0;im.data[i*4]=base[0]-n;im.data[i*4+1]=base[1]-n;im.data[i*4+2]=base[2]-n;im.data[i*4+3]=255}x.putImageData(im,0,0);return c}
function renderTile(L,tx,ty){const c=document.createElement('canvas');c.width=c.height=TS;const x=c.getContext('2d');const wx0=tx*TS/L,wy0=ty*TS/L,ww=TS/L;
  if(!PARCH){PARCH=texture([222,206,160],12,3);LANDP=texture([206,182,128],14,5)}
  x.fillStyle=x.createPattern(PARCH,'repeat');x.fillRect(0,0,TS,TS);
  // 방위선
  x.strokeStyle='rgba(138,106,58,.2)';x.lineWidth=1;for(const[lat,lon]of ROSES){const q=ll2t(lat,lon);const cx=(q.x-wx0)*L,cy=(q.y-wy0)*L;for(let a=0;a<16;a++){const t=a/16*Math.PI*2;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+Math.cos(t)*3e5,cy+Math.sin(t)*3e5);x.stroke()}}
  const pad=6/L,vis=GEOM.filter(g=>!(g.b[2]<wx0-pad||g.b[0]>wx0+ww+pad||g.b[3]<wy0-pad||g.b[1]>wy0+ww+pad));
  const S=[new Path2D(),new Path2D(),new Path2D()];
  const paths=vis.map(g=>{const P=new Path2D(),p=g.p,q=g.q,n=p.length/2;let lx=1e9,ly=1e9;
    let px=(p[(n-1)*2]-wx0)*L,py=(p[(n-1)*2+1]-wy0)*L,pq=q[n-1];
    for(let i=0;i<n;i++){const X=(p[i*2]-wx0)*L,Y=(p[i*2+1]-wy0)*L;if(i&&i<n-1&&Math.abs(X-lx)+Math.abs(Y-ly)<.7)continue;i?P.lineTo(X,Y):P.moveTo(X,Y);lx=X;ly=Y;
      const bd=Math.min(pq,q[i])>=.6?2:Math.min(pq,q[i])>=.3?1:0;S[bd].moveTo(px,py);S[bd].lineTo(X,Y);px=X;py=Y;pq=q[i]}
    P.closePath();return P});
  x.lineJoin='round';x.lineCap='round';x.strokeStyle='rgba(120,96,52,.14)';x.lineWidth=Math.min(10,2.5+L*.05);for(const P of paths)x.stroke(P);
  x.strokeStyle='rgba(120,96,52,.12)';x.lineWidth=Math.min(18,5+L*.1);for(const P of paths)x.stroke(P);
  x.fillStyle=x.createPattern(LANDP,'repeat');for(const P of paths)x.fill(P);
  x.strokeStyle='#7a5a34';x.lineWidth=1;x.setLineDash([5,4]);x.stroke(S[0]);x.setLineDash([]);
  x.strokeStyle='#5a3c1c';x.lineWidth=1.1;x.stroke(S[1]);
  x.strokeStyle='#33200c';x.lineWidth=L>=32?1.6:1.3;x.stroke(S[2]);
  if(FOGC){x.imageSmoothingEnabled=true;x.drawImage(FOGC,wx0,wy0,ww,ww,0,0,TS,TS)}
  return c}
function chartTiles(){const vw=640/czoom,vh=360/czoom;let L=2;while(L<czoom&&L<256)L*=2;let budget=TOUCH?2:4;
  const tx0=Math.floor(ccam.x*L/TS),tx1=Math.floor((ccam.x+vw)*L/TS),ty0=Math.floor(ccam.y*L/TS),ty1=Math.floor((ccam.y+vh)*L/TS);
  mc.imageSmoothingEnabled=true;
  for(let ty=ty0;ty<=ty1;ty++)for(let tx=tx0;tx<=tx1;tx++){const key=L+','+tx+','+ty;let c=CTILE.get(key);
    if(!c&&budget>0){c=renderTile(L,tx,ty);budget--;CTILE.set(key,c);if(CTILE.size>90)CTILE.delete(CTILE.keys().next().value)}
    const wx=tx*TS/L,wy=ty*TS/L,ww=TS/L,dx=(wx-ccam.x)*czoom,dy=(wy-ccam.y)*czoom,dw=ww*czoom;
    if(!c)c=OLDT.get(key);if(c){mc.drawImage(c,dx,dy,dw+.6,dw+.6);continue}
    for(let L2=L/2;L2>=2;L2/=2){const t2x=Math.floor(wx*L2/TS),t2y=Math.floor(wy*L2/TS),c2=CTILE.get(L2+','+t2x+','+t2y);if(!c2)continue;const s=(wx-t2x*TS/L2)*L2,t=(wy-t2y*TS/L2)*L2,sw=ww*L2;mc.drawImage(c2,s,t,sw,sw,dx,dy,dw+.6,dw+.6);break}}
  mc.imageSmoothingEnabled=false}

// --- 날씨 · 해류 · 안내인 ---
const WX={clear:{n:'맑음',km:55},cloudy:{n:'흐림',km:45},rain:{n:'비',km:25},fog:{n:'안개',km:12}};
function rollWeather(){const m=monthOf(G.day),{lat}=t2ll(G.pos.x,G.pos.y);const r=Math.random();
  const fog=(m>=3&&m<=6)?.07:.03,rain=(m>=11||m<=3)?.22:(m>=6&&m<=8)?.03:.1;
  G.wx=r<fog?'fog':r<fog+rain?'rain':r<fog+rain+.25?'cloudy':'clear'}
const vis=()=>Math.min(WX[G.wx||'clear'].km,viewKm()*.5*(1+.06*roleSk('obs')))/KM;
function currentAt(x,y){const{lat,lon}=t2ll(x,y);const m=monthOf(G.day);let vx=0,vy=0,name=null;
  for(const c of CURRENTS){if(!inB(lat,lon,c))continue;let s=1;if(c.mon){s=(m>=11||m<=3)?1:(m>=5&&m<=9)?-1:0}vx+=c.v[0]*s;vy+=c.v[1]*s;if(s)name=c.n}
  return{x:vx,y:vy,n:name}}
// --- 해역과 아는 정도 ---
const inZ=(lat,lon,z)=>z.bx?z.bx.some(b=>lat>=b[0]&&lat<=b[1]&&lon>=b[2]&&lon<=b[3]):inB(lat,lon,z);
const zoneLL=(lat,lon)=>PILOTZ.find(z=>inZ(lat,lon,z))||null;
function zoneAt(x,y){const{lat,lon}=t2ll(x,y);return zoneLL(lat,lon)}
const ZD=Object.fromEntries(PILOTZ.map(z=>[z.id,z]));
// 0 모름 · 1 대략 앎 · 2 잘 앎 — 부하의 지식과 선장이 직접 다닌 날수 중 높은 쪽
function zoneKnow(zid){const who=aboard().filter(x=>x.seas.includes(zid));const nav=roleP('nav');const nv=nav&&nav.seas.includes(zid)?nav:null;
  const exp=(G.zexp&&G.zexp[zid])||0;const cl=exp>=40?2:exp>=10?1:0;return{lv:Math.max(nv?2:who.length?1:0,cl),who,nav:nv,exp,cl}}
function pilotHere(){const z=zoneAt(G.pos.x,G.pos.y);return z&&zoneKnow(z.id).lv>0?z:null}
function pilotStrong(){const z=pilotHere();if(!z)return 0;return zoneKnow(z.id).lv>=2?1:.5}
const KNOWW=['모름','대략 앎','잘 앎'];
function knowWhy(k){const a=[];if(k.cl)a.push(`선장이 ${k.cl===2?'익숙함':'다녀 봄'}(${k.exp}일)`);else if(k.exp)a.push(`선장 ${k.exp}일`);for(const x of k.who)a.push(`${x.n}${x===k.nav?'(항해사)':''}`);return a.join(' · ')}

// --- 항해 일지 ---
let toastT=0,toastMsg='';
function addLog(t,toast){G.log.unshift({d:G.day,t});if(G.log.length>300)G.log.length=300;if(toast!==false){toastMsg=t;toastT=performance.now()}const h=$('hint');if(h&&mode==='sea')h.textContent=t}

// --- 경로 탐색: 내 해도를 믿고 짠다 ---
const passable=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH&&!chartLand(x,y);
function astar(sx,sy,tx,ty,W,strict){
  if(!passable(tx,ty))return null;const N=MW*MH;const gs=new Float32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),closed=new Uint8Array(N);
  const heap=[];const push=(i,f)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m}}return top};
  const h=(x,y)=>{const dx=Math.abs(x-tx),dy=Math.abs(y-ty);return Math.max(dx,dy)+.414*Math.min(dx,dy)};
  const s=sy*MW+sx;gs[s]=0;push(s,h(sx,sy));const t=ty*MW+tx;let it=0;
  while(heap.length&&it++<600000){const[,i]=pop();if(closed[i])continue;closed[i]=1;if(i===t)break;const x=i%MW,y=(i/MW)|0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(!passable(nx,ny))continue;if(dx&&dy&&(!passable(x+dx,y)||!passable(x,y+dy)))continue;
      const j=ny*MW+nx;const c=(dx&&dy?1.414:1)*(W?W[j]:1);const ng=gs[i]+c;if(ng<gs[j]){gs[j]=ng;from[j]=i;push(j,ng+h(nx,ny))}}}
  if(from[t]<0&&t!==s)return null;const pts=[];let k=t;while(k!==s&&k>=0){pts.push([k%MW+.5,((k/MW)|0)+.5]);k=from[k]}pts.reverse();
  const out=[];let a=[sx+.5,sy+.5],i=0;while(i<pts.length){let j=pts.length-1;while(j>i&&!(los(a,pts[j])&&(!strict||flatW(a,pts[j],W))))j--;out.push(pts[j]);a=pts[j];i=j+1}
  return out;
}
function los(a,b){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.ceil(d/.3);for(let k=1;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,y=a[1]+(b[1]-a[1])*k/n;if(!passable(Math.floor(x),Math.floor(y)))return false;
  for(const[ox,oy]of[[.35,.35],[-.35,.35],[.35,-.35],[-.35,-.35]])if(!passable(Math.floor(x+ox),Math.floor(y+oy)))return false}return true}
function nearestSea(x,y){for(let r=0;r<12;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;if(passable(x+dx,y+dy))return[x+dx,y+dy]}return null}
// 항로 방식: 섬·해안 따라가기(coast)는 해안에서 멀어질수록 비싸게, 먼바다(open)는 해안 바로 옆을 피한다
function flatW(a,b,W){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.ceil(d/.5);for(let k=1;k<n;k++){const x=Math.floor(a[0]+(b[0]-a[0])*k/n),y=Math.floor(a[1]+(b[1]-a[1])*k/n);if(W[y*MW+x]>1.01)return false}return true}
function coastField(){const N=MW*MH,d=new Uint8Array(N).fill(255),q=new Int32Array(N);let h=0,t=0;
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(chartLand(x,y)){const i=y*MW+x;d[i]=0;q[t++]=i}
  while(h<t){const i=q[h++];if(d[i]>=10)continue;const x=i%MW,y=(i/MW)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=MW||ny>=MH)continue;const j=ny*MW+nx;if(d[j]===255){d[j]=d[i]+1;q[t++]=j}}}return d}
function routeW(mode){const d=coastField(),W=new Float32Array(MW*MH);for(let i=0;i<W.length;i++){const v=d[i];W[i]=mode==='coast'?(v<=1?1:v===2?1.12:Math.min(3,1.3+.3*(v-3))):(v<=1?1.25:1)}return W}
function routeFrom(st,tx,ty,mode){let s=[Math.floor(st[0]),Math.floor(st[1])];if(!passable(s[0],s[1]))s=nearestSea(s[0],s[1]);
  let t=[Math.floor(tx),Math.floor(ty)];if(!passable(t[0],t[1]))t=nearestSea(t[0],t[1]);if(!s||!t)return null;
  const m=mode||(G.cmd&&G.cmd.mode)||'coast';const p=astar(s[0],s[1],t[0],t[1],routeW(m),m==='coast');if(!p)return null;
  if(m==='coast')hugCoast(p,st);
  chanSplice(p,st);offLand(p);
  const e=p.length?p[p.length-1]:[st[0],st[1]];const de=Math.hypot(tx-e[0],ty-e[1]);if(de>.05&&de<2)p.push([tx,ty]);return p}
// 항로가 좁은 해협 칸을 지나가면 해협 물길을 따라가게 경유점을 끼워 넣는다
function chanSplice(p,st){for(const c of CHANNELS){const cells=c.cells||[c.cell];const inCell=q=>cells.some(([cx,cy])=>Math.floor(q[0])===cx&&Math.floor(q[1])===cy);
    const P0=()=>c.pts.map(([la,lo])=>{const t=ll2t(la,lo);return[t.x,t.y]});const near=(pts,q)=>{let j=0,d=1e9;pts.forEach((t,k)=>{const e=Math.hypot(t[0]-q[0],t[1]-q[1]);if(e<d){d=e;j=k}});return j};
    if(inCell(st)&&p.length){const end=p[p.length-1];let pts=P0();if(Math.hypot(pts[0][0]-end[0],pts[0][1]-end[1])<Math.hypot(pts[pts.length-1][0]-end[0],pts[pts.length-1][1]-end[1]))pts.reverse();
      if(inCell(end)){const j0=near(pts,st),j1=near(pts,end);pts=j0<=j1?pts.slice(j0,j1+1):[]}else pts=pts.slice(near(pts,st));p.splice(0,0,...pts);continue}
    let a=st;for(let i=0;i<p.length;i++){const b=p[i];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);let hit=false;for(let k=0;k<=L;k+=.1){const x=a[0]+(b[0]-a[0])*k/(L||1),y=a[1]+(b[1]-a[1])*k/(L||1);if(inCell([x,y])){hit=true;break}}
    if(hit){let pts=P0();if(Math.hypot(pts[0][0]-a[0],pts[0][1]-a[1])>Math.hypot(pts[pts.length-1][0]-a[0],pts[pts.length-1][1]-a[1]))pts.reverse();
      if(inCell(b)&&i===p.length-1)p.splice(i,1,...pts.slice(0,near(pts,b)+1),b);else if(inCell(b))p.splice(i,1,...pts);else p.splice(i,0,...pts);break}a=b}}}
// 거친 격자 칸 가운데가 실제로는 뭍인 경유점을 가까운 물 위로 옮긴다
function offLand(p){for(let i=0;i<p.length-1;i++){const[x,y]=p[i];if(!landV(x,y))continue;let best=null;
  for(let r=.04;r<=.9&&!best;r+=.04)for(let a=0;a<24;a++){const t=a/24*Math.PI*2,nx=x+Math.cos(t)*r,ny=y+Math.sin(t)*r;if(!landV(nx,ny)&&!isLandF(Math.floor(nx*FS),Math.floor(ny*FS))){best=[nx,ny];break}}
  if(best)p[i]=best}}
// 해안 따라가기: 경유점을 해안 쪽으로 당겨 늘 뭍이 보이게 한다
function hugCoast(p,st){for(let i=0;i<p.length-1;i++){const[x,y]=p[i];let bd=99,ba=0;
    for(let a=0;a<16;a++){const t=a/16*Math.PI*2;for(let s=.25;s<=1.8;s+=.15)if(chartLand(Math.floor(x+Math.sin(t)*s),Math.floor(y-Math.cos(t)*s))){if(s<bd){bd=s;ba=t}break}}
    if(bd>.75&&bd<9){const k=bd-.6;const n=[x+Math.sin(ba)*k,y-Math.cos(ba)*k];const pr=i?p[i-1]:st,nx=p[i+1];if(passable(Math.floor(n[0]),Math.floor(n[1]))&&los(pr,n)&&los(n,nx))p[i]=n}}}
function routeTo(tx,ty,append){ // 해도 좌표로 항로
  const st=append&&G.path.length?G.path[G.path.length-1]:[G.est.x,G.est.y];const p=routeFrom(st,tx,ty);if(!p)return false;
  if(append&&G.path.length)G.path.push(...p);else{G.path=p;G.approachN=0}return true}

// ===== 화면 =====
const map=$('map'),mc=map.getContext('2d');mc.imageSmoothingEnabled=false;
let chartOpen=false,czoom=8,ccam={x:0,y:0},wpMode=false;
let wake=[];
const STYLECOL={jp:['#e8e0c8','#404858'],kr:['#e8e4d8','#4a5468'],ryu:['#e8dcc0','#c84828'],cn:['#c03828','#3c4c3c'],pt:['#f0ece0','#b84a28'],es:['#e8d8b8','#b84a28'],vn:['#e0b848','#5a4a3a'],th:['#e8c040','#b08820'],my:['#b89868','#8a6a3a'],nl:['#a04030','#d8d0c0']};
function hud(){
  const w=wind(G.day),pl=pilotHere(),cur=currentAt(G.pos.x,G.pos.y);
  const lines=[`망루 시야: ${WX[G.wx||'clear'].n} · 약 ${Math.round(vis()*KM)}km`,`바람: ${w.a} ${w.n}`,
    `추정 위치: ${fmtLat(t2ll(G.est.x,G.est.y).lat)} ${fmtLon(t2ll(G.est.x,G.est.y).lon)}`,`위치 오차: ±${Math.round(Math.max(.15,G.err)*KM)}km`,
    pl?`안내인(${pl.n}): ${cur.n?`${cur.n}이 흐른다`:'해류 약함'}`:'해류: 알 수 없음',`뱃머리: ${dirName(G.bear||0)}쪽 · 이 근처 해도: ${accWord(cqAt(G.pos.x,G.pos.y))}`,
    G.anchor?'닻을 내리고 기다리는 중':cmdOn()?`명령 항해 · ${G.cmd.mode==='coast'?'해안 따라':`먼바다 (항해력 ${oceanScore().t}점 · ${riskWord(oceanScore().t)})`} · ${POL[G.cmd.pol].n}`:G.cf?'해안 따라가기':'선장이 직접 지휘'];
  const n0=lines.length,cols=[];for(const x of (G.surveys||[]).slice(0,2)){lines.push(`측량 ${ZD[x.z].n} ${Math.round(zoneScore(x.z)*100)}/${Math.round(x.tgt*100)}% → ${PD[x.from].n} ${svLeft(x)}일`);cols.push(zoneScore(x.z)>=x.tgt?'#55ff55':ctCol(svLeft(x)))}for(const m of (G.missions||[]).slice(0,2)){lines.push(msLine(m));cols.push(m.done?'#55ff55':'#55ffff')}for(const c of G.contracts.slice(0,3)){const h=G.cargo[c.g]||0;lines.push(`의뢰 ${GD[c.g].n}${c.q}→${PD[c.to].n} ${ctLeft(c)}일 ${h>=c.q?'✓준비':h+'/'+c.q}`);cols.push(ctCol(ctLeft(c)))}
  mc.font='12px Galmuri11';mc.textAlign='left';const bw=Math.max(250,...lines.slice(n0).map(l=>mc.measureText(l).width+14));mc.fillStyle='#000b';mc.fillRect(4,4,bw,lines.length*15+6);mc.strokeStyle='#d08850';mc.strokeRect(4.5,4.5,bw-1,lines.length*15+5);
  lines.forEach((l,i)=>{mc.fillStyle=i===3?(G.err>3?'#ff5555':G.err>1.2?'#ffff55':'#55ff55'):i>=n0?cols[i-n0]:'#ffffff';mc.fillText(l,10,14+i*15)})}
// --- 아는 바다 표시 ---
let knOn=false,ZMAP=null,ZCEN=null;
function buildZMap(){ZMAP=new Int8Array(MW*MH).fill(-1);const acc=PILOTZ.map(()=>[0,0,0]);
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(isLand(x,y))continue;const z=zoneAt(x+.5,y+.5);if(!z)continue;const i=PILOTZ.indexOf(z);ZMAP[y*MW+x]=i;acc[i][0]+=x+.5;acc[i][1]+=y+.5;acc[i][2]++}
  ZCEN=acc.map(a=>a[2]?[a[0]/a[2],a[1]/a[2]]:null)}
function drawKnow(S){if(!ZMAP)buildZMap();const lv=PILOTZ.map(z=>zoneKnow(z.id).lv);const cz=czoom;
  const x0=Math.max(0,Math.floor(ccam.x)),y0=Math.max(0,Math.floor(ccam.y)),x1=Math.min(MW,Math.ceil(ccam.x+640/cz)),y1=Math.min(MH,Math.ceil(ccam.y+360/cz));
  const col=[null,'rgba(30,150,60,.38)','rgba(0,100,30,.62)'];
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const z=ZMAP[y*MW+x];if(z<0||chartLand(x,y))continue;const[sx,sy]=S(x,y);if(col[lv[z]]){mc.fillStyle=col[lv[z]];mc.fillRect(sx,sy,cz,cz)}
    mc.fillStyle='#2a1c0c88';if(x+1<MW&&ZMAP[y*MW+x+1]>=0&&ZMAP[y*MW+x+1]!==z&&(y&1))mc.fillRect(sx+cz-1,sy,1,cz);if(y+1<MH&&ZMAP[(y+1)*MW+x]>=0&&ZMAP[(y+1)*MW+x]!==z&&(x&1))mc.fillRect(sx,sy+cz-1,cz,1)}
  mc.textAlign='center';mc.font='12px Galmuri11';
  PILOTZ.forEach((z,i)=>{const c=ZCEN[i];if(!c||(cz<4&&!lv[i]))return;const[sx,sy]=S(c[0],c[1]);if(sx<-60||sx>700||sy<-10||sy>370)return;const t=`${z.n} · ${KNOWW[lv[i]]}`;const w=mc.measureText(t).width+6;
    mc.fillStyle='#f0e0c0cc';mc.fillRect(sx-w/2,sy-7,w,14);mc.fillStyle=['#8a2a1a','#2a6a2a','#0a4a1a'][lv[i]];mc.fillText(t,sx,sy)})}
function zoneInfo(z){if(!z){pop('알 수 없는 바다','<p>이름 붙은 해역 밖이다. 아는 사람이 없다.</p>');return}const k=zoneKnow(z.id);
  const src=PORTS.filter(p=>(PORT_PILOTS[p.id]||[]).includes(z.id)&&(G.visited[p.id]||G.rumored[p.id])).map(p=>p.n);
  pop(z.n,`<p>아는 정도: <span class="${['r','y','g'][k.lv]}">${KNOWW[k.lv]}</span></p><p>선장이 이 바다를 다닌 날: ${k.exp}일 <span class="d">(10일이면 '다녀 봄', 40일이면 '익숙함')</span></p>
   <p>아는 사람: ${k.who.length?k.who.map(x=>esc(x.n)+(x===k.nav?' <span class="g">(항해사)</span>':' <span class="d">(동승)</span>')).join(', '):'<span class="d">없음</span>'}</p>
   ${k.lv<2?`<p class="d">${k.who.length&&!k.nav?'이 바다를 아는 사람을 항해사 자리에 앉히면 \'잘 앎\'이 된다. ':''}${!k.who.length&&src.length?`${src.join('·')} 주점에서 이 바다를 아는 사람을 구할 수 있을지도 모른다.`:''}</p>`:''}`)}
// --- 해도 펼친 화면 ---
function drawChart(){
  const vw=640/czoom,vh=360/czoom;ccam.x=vw>MW?(MW-vw)/2:clamp(ccam.x,0,MW-vw);ccam.y=vh>MH?(MH-vh)/2:clamp(ccam.y,0,MH-vh);
  if(geomVer!==chartVer&&(geomVer<0||performance.now()-geomT>2500))buildGeom();
  mc.fillStyle='#3a2a16';mc.fillRect(0,0,640,360);chartTiles();
  const S=(x,y)=>[(x-ccam.x)*czoom,(y-ccam.y)*czoom];mc.font='12px Galmuri11';mc.textBaseline='middle';
  // 경위도
  mc.strokeStyle='#5a3a1a55';mc.fillStyle='#5a3a1a';
  for(let la=Math.ceil((LAT1-MH*RES)/5)*5;la<=LAT1;la+=5){const[,y]=S(0,(LAT1-la)/RES);mc.beginPath();mc.moveTo(0,y+.5);mc.lineTo(640,y+.5);mc.stroke();mc.textAlign='left';mc.fillText(`${la>=0?'북':'남'}${Math.abs(la)}°`,3,y-7)}
  for(let lo=Math.ceil(LON0/5)*5;lo<=LON0+MW*RESX;lo+=5){const[x]=S((lo-LON0)/RESX,0);mc.beginPath();mc.moveTo(x+.5,0);mc.lineTo(x+.5,360);mc.stroke();mc.textAlign='center';mc.fillText(lo<0?`서${-lo}°`:`동${lo}°`,x,9)}
  // 지명
  for(const[n,la,lo,k]of LABELS){const q=ll2t(la,lo);const i=clamp(Math.floor(q.y),0,MH-1)*MW+clamp(Math.floor(q.x),0,MW-1);if(CQ[i]<.25)continue;const[x,y]=S(q.x,q.y);mc.textAlign='center';mc.fillStyle=k==='sea'?'#6a5a8a':'#4a2a10';mc.fillText(n,x,y)}
  // 미상 해역 표시
  for(const[la,lo]of[[15,135],[-6,140],[10,131]]){const q=ll2t(la,lo);if(cqAt(q.x,q.y)>=.04)continue;const[x,y]=S(q.x,q.y);mc.fillStyle='#8a7a5a';mc.textAlign='center';mc.fillText('— 미상의 바다 —',x,y)}
  if(knOn)drawKnow(S);
  if(G.voy&&G.voy.wps.length){mc.font='12px Galmuri11';mc.textAlign='left';for(const w of G.voy.wps){const q=chartPortPos(PD[w.id]);const[x,y]=S(q.x,q.y);mc.strokeStyle=G.voy.stop[w.id]?'#108010':'#7a4a10';mc.lineWidth=2;mc.beginPath();mc.arc(x+.5,y+.5,7,0,7);mc.stroke();mc.lineWidth=1}}
  // 직접 본 암초·여울
  if(vw*vh<60000){for(let y=Math.max(0,ccam.y|0);y<Math.min(MH,ccam.y+vh+1);y++)for(let x=Math.max(0,ccam.x|0);x<Math.min(MW,ccam.x+vw+1);x++){const h=G.haz[y*MW+x];if(!h)continue;const[wx,wy]=warp(x+.5,y+.5);const[sx,sy]=S(wx,wy);mc.fillStyle='#3a2410';if(h===2){mc.fillRect(sx-3,sy,7,1);mc.fillRect(sx,sy-3,1,7)}else{mc.fillRect(sx-2,sy-1,2,2);mc.fillRect(sx+1,sy+1,2,2);mc.fillRect(sx-1,sy+2,2,2)}}}
  // 본 랜드마크
  for(const[n,la,lo]of LANDMARKS){if(!G.lmSeen[n])continue;const q=ll2t(la,lo);const[x,y]=S(q.x,q.y);mc.fillStyle='#2a1c0c';mc.beginPath();mc.moveTo(x,y-4);mc.lineTo(x+3,y+2);mc.lineTo(x-3,y+2);mc.fill();if(czoom>=4){mc.textAlign='left';mc.fillText(n,x+5,y)}}
  // 항적
  mc.fillStyle='#7a5a3a';for(const[a,b]of G.track){const[x,y]=S(a,b);mc.fillRect(x,y,2,2)}
  // 항구
  for(const p of PORTS){if(!portOnChart(p))continue;const q=chartPortPos(p);const[x,y]=S(q.x,q.y);const v=G.visited[p.id];
    if(p.minor){mc.fillStyle='#2a1c0c';mc.beginPath();mc.arc(x+.5,y+.5,4,0,7);mc.fill();mc.fillStyle=p.minor==='ban'?'#5a5a5a':v?'#c03020':'#f0e0c0';mc.beginPath();mc.arc(x+.5,y+.5,3,0,7);mc.fill();if(czoom<6&&!v)continue}
    else{mc.fillStyle='#2a1c0c';mc.fillRect(x-4,y-4,9,9);mc.fillStyle=v?'#c03020':'#f0e0c0';mc.fillRect(x-3,y-3,7,7)}
    const L=p.lab<0,nm=p.n+(v||G.portExact[p.id]?'':' (?)'),sym=' '+LANGMARK[talk(p)];const tw=mc.measureText(nm).width,sw=mc.measureText(sym).width;const sx=L?x-7-tw-sw:x+7;
    mc.textAlign='left';mc.fillStyle='#2a1c0c';mc.fillText(nm,sx,y);mc.fillStyle=['#b01818','#a07800','#187018'][talk(p)];mc.fillText(sym,sx+tw,y)}
  // 항로
  if(G.path.length){mc.fillStyle='#a01010';let a=[G.est.x,G.est.y];for(const b of G.path){const d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let k=0;k<d;k+=.5){const[x,y]=S(a[0]+(b[0]-a[0])*k/d,a[1]+(b[1]-a[1])*k/d);mc.fillRect(x-1,y-1,2,2)}a=b}}
  // 추정 위치
  const[ex,ey]=S(G.est.x,G.est.y);mc.strokeStyle='#c02020';mc.lineWidth=1;mc.beginPath();mc.arc(ex,ey,Math.max(3,G.err*czoom),0,7);mc.stroke();
  mc.fillStyle='#000';mc.fillRect(ex-3,ey-3,7,7);mc.fillStyle='#ffff55';mc.fillRect(ex-2,ey-2,5,5);
  // 범례
  {const t=['✔ 말이 통함','△ 상관 통역','✖ 말이 안 통함','(?) 위치 확실치 않음','■ 가 본 항구','● 작은 항구'];mc.font='12px Galmuri11';mc.textAlign='left';const w=t.reduce((a,s)=>a+mc.measureText(s).width+12,6);
   mc.fillStyle='#f0e0c0dd';mc.fillRect(4,341,w,16);mc.strokeStyle='#5a3a1a';mc.strokeRect(4.5,341.5,w-1,15);let xx=10;t.forEach((s,i)=>{mc.fillStyle=['#187018','#a07800','#b01818','#2a1c0c','#c03020','#2a1c0c'][i];mc.fillText(s,xx,349);xx+=mc.measureText(s).width+12})}
  // 나침반
  const rx=600,ry=320;mc.strokeStyle='#5a3a1a';mc.fillStyle='#5a3a1a';for(let a=0;a<8;a++){const t=a/8*Math.PI*2;const L=a%2?10:20;mc.beginPath();mc.moveTo(rx,ry);mc.lineTo(rx+Math.cos(t)*L,ry+Math.sin(t)*L);mc.stroke()}mc.textAlign='center';mc.fillText('북',rx,ry-28);
}
// ===== 갑판 시점: 화면 범위 = 배의 시야, 뱃머리가 항상 위 =====
// ===== 갑판 시점: 위에서 내려다보되, 뱃머리가 항상 화면 위쪽 =====
const ELEV=new Float32Array(FW*FH);
{const q=new Int32Array(FW*FH);const cd=new Uint16Array(FW*FH);let h=0,t=0;
  for(let i=0;i<FW*FH;i++){if(FINE[i]){cd[i]=65535}else{cd[i]=0}}
  for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){const i=y*FW+x;if(!FINE[i])continue;if((x>0&&!FINE[i-1])||(x<FW-1&&!FINE[i+1])||(y>0&&!FINE[i-FW])||(y<FH-1&&!FINE[i+FW])){cd[i]=1;q[t++]=i}}
  while(h<t){const i=q[h++],x=i%FW,y=(i/FW)|0;for(const j of[x>0?i-1:-1,x<FW-1?i+1:-1,y>0?i-FW:-1,y<FH-1?i+FW:-1]){if(j<0||cd[j]!==65535)continue;cd[j]=cd[i]+1;q[t++]=j}}
  for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){const i=y*FW+x;if(!FINE[i])continue;
    const n=clamp(.55+.25*Math.sin(x*.11+1.3)*Math.cos(y*.13+.7)+.2*Math.sin((x+y)*.037+2.1)+.12*Math.sin(x*.47)*Math.sin(y*.41),.15,1.1);
    ELEV[i]=1.5*(1-Math.exp(-cd[i]/9))*n*(.72+.28*Math.sin(x*.83+y*.29)*Math.sin(y*.61+x*.17))+.01}}
const wrapA=a=>{while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a};
const bearOf=(dx,dy)=>Math.atan2(dx,-dy);
let SHIPX=320,SHIPY=190;
let headUp=false;try{headUp=localStorage.getItem('ponente_view')==='up'}catch(e){}
const viewB=()=>headUp?(G.bear||0):0;
const lowCv=document.createElement('canvas');lowCv.width=320;lowCv.height=180;const lc=lowCv.getContext('2d');
let viewTargets=[],PX=500;
function viewKm(){return fleet().view*(G.equip&&G.equip.scope?1.5:1)}
function updPX(){PX=640/(viewKm()/KM)}
function w2s(x,y){const dx=(x-G.pos.x)*PX,dy=(y-G.pos.y)*PX;const b=-viewB(),c=Math.cos(b),s=Math.sin(b);return[SHIPX+dx*c-dy*s,SHIPY+dx*s+dy*c]}
function s2w(sx,sy){const dx=sx-SHIPX,dy=sy-SHIPY;const b=viewB(),c=Math.cos(b),s=Math.sin(b);return[G.pos.x+(dx*c-dy*s)/PX,G.pos.y+(dx*s+dy*c)/PX]}
function chunksPath(ctx,x0,y0,x1,y1){ctx.beginPath();for(const C of CHUNKS){const b=C.b;if(b[2]<x0||b[0]>x1||b[3]<y0||b[1]>y1)continue;const a=C.p;ctx.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1])}}
// 육지 그림 캐시: 배 주변을 한 번 그려 두고, 배가 멀리 가거나 해도가 바뀌면 다시 그린다
let LCACHE=null,landDirty=true;
function buildLandCache(S,cx,cy,Rc){
  const w=Math.min(1600,Math.ceil(2*Rc*S)),h=w;const x0=cx-w/S/2,y0=cy-h/S/2;
  const mk=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const L=LCACHE&&LCACHE.w===w?LCACHE:{cv:mk(),mem:mk(),tmp:mk(),w,h};
  const lat=t2ll(cx,cy).lat;const lc0=lat>33?[0x3a7a4a,0x306a3c]:lat>20?[0x3a8a5a,0x307a4a]:[0x3a8a3a,0x327a2c]; // 0xBBGGRR
  const ti=L.tmp.getContext('2d');const img=ti.createImageData(w,h);const U=new Uint32Array(img.data.buffer);
  const mi=ti.createImageData(w,h);const M=new Uint32Array(mi.data.buffer);
  const xs=[];
  for(let r=0;r<h;r++){const wy=y0+(r+.5)/S;if(wy<0||wy>=MH)continue;const e=BANDF[Math.floor(wy/BAND)];xs.length=0;
    for(let i=0;i<e.length;i+=4){const y1=e[i+1],y2=e[i+3];if((y1>wy)!==(y2>wy))xs.push(e[i]+(wy-y1)/(y2-y1)*(e[i+2]-e[i]))}
    if(!xs.length)continue;xs.sort((a,b)=>a-b);const cyI=Math.floor(wy);const wl=t2ll(0,wy).lat;const chanRow=CHANNELS.some(c=>wl>=c.bb[0]&&wl<=c.bb[1]);
    for(let k=0;k+1<xs.length;k+=2){let p0=Math.max(0,Math.ceil((xs[k]-x0)*S-.5)),p1=Math.min(w-1,Math.floor((xs[k+1]-x0)*S-.5));
      for(let px=p0;px<=p1;px++){if(chanRow&&inChan(x0+(px+.5)/S,wy))continue;const hh=((px>>2)*73856093^(r>>2)*19349663)>>>0;U[r*w+px]=(255<<24)|lc0[hh&1];
        const cxI=Math.floor(x0+(px+.5)/S),ci=cyI*MW+cxI;if(cxI>=0&&cxI<MW&&CQ[ci]>=.85)M[r*w+px]=(255<<24)|0x86542c}}}
  // 진짜 육지: 얕은 물 띠 → 육지 → 모래 해안선
  let c=L.cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
  c.setTransform(S,0,0,S,-x0*S,-y0*S);chunksPath(c,x0,y0,x0+w/S,y0+h/S);c.lineJoin='round';c.strokeStyle='#2a6ab4';c.lineWidth=Math.max(.035,3/S);c.stroke();
  ti.putImageData(img,0,0);c.setTransform(1,0,0,1,0,0);c.drawImage(L.tmp,0,0);
  c.setTransform(S,0,0,S,-x0*S,-y0*S);c.strokeStyle='#d8c888';c.lineWidth=1.6/S;c.stroke();
  // 해도 기억 (익숙한 바다만)
  c=L.mem.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);ti.putImageData(mi,0,0);c.drawImage(L.tmp,0,0);
  c.setTransform(S,0,0,S,-x0*S,-y0*S);c.save();c.beginPath();for(let yy=Math.max(0,Math.floor(y0));yy<Math.min(MH,y0+h/S);yy++)for(let xx=Math.max(0,Math.floor(x0));xx<Math.min(MW,x0+w/S);xx++){const i=yy*MW+xx;if(CQ[i]>=.85)c.rect(xx,yy,1,1)}c.clip();
  chunksPath(c,x0,y0,x0+w/S,y0+h/S);c.strokeStyle='#8a9aa0';c.lineWidth=1.2/S;c.setLineDash([3/S,2/S]);c.stroke();c.setLineDash([]);c.restore();
  Object.assign(L,{x0,y0,S,cx,cy,Rc,w,h});LCACHE=L;landDirty=false}
function drawDeck(now){
  SHIPY=headUp?238:190;updPX();const P=G.pos,t=now/1000,V=vis(),S=PX/2,b=viewB(),hb=G.bear||0,pl=pilotHere();
  const R=Math.hypot(330,220)/S,x0=P.x-R,y0=P.y-R,x1=P.x+R,y1=P.y+R;
  const{lat}=t2ll(P.x,P.y);const landCol=lat>33?'#4a7a3a':lat>20?'#5a8a3a':'#3a8a3a';
  lc.setTransform(1,0,0,1,0,0);lc.fillStyle='#164686';lc.fillRect(0,0,320,180);
  lc.translate(SHIPX/2,SHIPY/2);lc.rotate(-b);lc.scale(S,S);lc.translate(-P.x,-P.y);
  // 물결 (세계 좌표에 붙어 있어 배가 움직이면 흘러간다)
  {const g=18/S;lc.fillStyle='#2a5e9e';for(let gy=Math.floor(y0/g);gy<=y1/g;gy++)for(let gx=Math.floor(x0/g);gx<=x1/g;gx++){const h=((gx*73856093)^(gy*19349663))>>>0;if(h%7)continue;const ph=Math.sin(t*1.2+(h&31))*.25;lc.fillRect((gx+(h>>5&7)/8+ph)*g,(gy+(h>>8&7)/8)*g,5/S,1/S)}}
  {const Rc=R*1.45;if(landDirty||!LCACHE||LCACHE.S!==S||Math.hypot(P.x-LCACHE.cx,P.y-LCACHE.cy)>Rc-R-.02)buildLandCache(S,P.x,P.y,Rc)}
  const LCc=LCACHE;lc.drawImage(LCc.mem,LCc.x0,LCc.y0,LCc.w/S,LCc.h/S);
  lc.save();lc.beginPath();lc.arc(P.x,P.y,V,0,Math.PI*2);lc.clip();
  lc.drawImage(LCc.cv,LCc.x0,LCc.y0,LCc.w/S,LCc.h/S);
  // 산 (높은 땅에 작은 표시)
  {const n=Math.ceil(V*FS)+1,fx0=Math.floor(P.x*FS),fy0=Math.floor(P.y*FS);for(let fy=fy0-n;fy<=fy0+n;fy++)for(let fx=fx0-n;fx<=fx0+n;fx++){if(fx<0||fy<0||fx>=FW||fy>=FH)continue;const e=ELEV[fy*FW+fx];if(e<.45||!FINE[fy*FW+fx])continue;const cx=(fx+.5)/FS,cy=(fy+.5)/FS;if(!landV(cx,cy))continue;
    lc.fillStyle=e>.8?'#7a7a62':'#3c6a30';const s=(e>.8?5:4)/S;lc.beginPath();lc.moveTo(cx,cy-s);lc.lineTo(cx+s,cy+s*.6);lc.lineTo(cx-s,cy+s*.6);lc.fill()}}
  // 암초
  for(const[k,pts]of REEFP){const fx=k%FW,fy=(k/FW)|0;const cx=(fx+.5)/FS,cy=(fy+.5)/FS;const d=Math.hypot(cx-P.x,cy-P.y);if(d>V*.6+(pl?.4:0)+.2)continue;for(const q of pts){if(Math.hypot(q[0]-P.x,q[1]-P.y)>V*.6+(pl?.4:0))continue;lc.fillStyle=(Math.floor(t*3)+fx)%2?'#e8f8ff':'#90d8e0';lc.beginPath();lc.arc(q[0],q[1],REEFR*1.1,0,7);lc.fill();lc.fillStyle='#4a8ac0';lc.beginPath();lc.arc(q[0],q[1],REEFR*.5,0,7);lc.fill()}}
  lc.restore();
  // 항적
  for(let i=0;i<wake.length;i++){lc.fillStyle=i%2?'#9cc8f0':'#ffffff';lc.globalAlpha=.15+.6*i/wake.length;lc.fillRect(wake[i][0]-1/S,wake[i][1]-1/S,2/S,2/S)}lc.globalAlpha=1;
  // 시야 경계: 수평선 너머는 아지랑이로 흐려진다 (날씨에 따라 색이 다르다)
  lc.setTransform(1,0,0,1,0,0);
  {const r=V*S,col={clear:'14,40,90',cloudy:'40,56,80',rain:'60,70,86',fog:'176,186,196'}[G.wx||'clear'];const gr=lc.createRadialGradient(SHIPX/2,SHIPY/2,r*.75,SHIPX/2,SHIPY/2,r*1.25);gr.addColorStop(0,`rgba(${col},0)`);gr.addColorStop(1,`rgba(${col},${G.wx==='fog'?.95:.75})`);lc.fillStyle=gr;lc.fillRect(0,0,320,180)}
  mc.imageSmoothingEnabled=false;mc.drawImage(lowCv,0,0,640,360);
  // 글씨와 그림 (원래 해상도)
  mc.font='12px Galmuri11';mc.textBaseline='middle';viewTargets=[];
  for(const[nm,la,lo]of LANDMARKS){const q=ll2t(la,lo);const d=Math.hypot(q.x-P.x,q.y-P.y);if(d>V)continue;const[x,y]=w2s(q.x,q.y);if(x<-40||x>680||y<-20||y>380)continue;label(nm,x,y-12,'#f0e8b0')}
  for(const p of PORTS){const q=portTrue(p);const d=Math.hypot(q.x-P.x,q.y-P.y);if(d>V)continue;const[x,y]=w2s(q.x,q.y);if(x<20||x>620||y<44||y>340){const a=Math.atan2(x-SHIPX,-(y-SHIPY));const ex=clamp(SHIPX+Math.sin(a)*400,70,570);let ey=clamp(SHIPY-Math.cos(a)*400,52,330);if(ex>ROSE.x-ROSE.r-60&&ey<ROSE.y+ROSE.r+26)ey=ROSE.y+ROSE.r+34;label(`⚓ ${portOnChart(p)?p.n:'항구 마을'} ${'↑↗→↘↓↙←↖'[((Math.round(a/(Math.PI/4))%8)+8)%8]}`,ex,ey,'#ffff55');viewTargets.push({x:ex,y:ey,r:30,p});continue}const col=STYLECOL[p.st]||['#ddd','#555'];
    for(let k=0;k<5;k++){const hx=x-18+k*8,hy=y-10+(k%2)*4;mc.fillStyle='#000';mc.fillRect(hx-1,hy-1,8,10);mc.fillStyle=col[0];mc.fillRect(hx,hy+3,6,6);mc.fillStyle=col[1];mc.fillRect(hx-1,hy,8,3)}
    mc.fillStyle='#3a2a1a';mc.fillRect(x+20,y-22,1,16);mc.fillStyle='#ff5555';mc.fillRect(x+21,y-22,7,4);
    label(`⚓ ${portOnChart(p)?p.n:'항구 마을'}`,x,y-30,'#ffff55');if(d>.12)viewTargets.push({x,y:y-6,r:26,p})}
  // 멀리 보이는 높은 산 (화면 가장자리에 표시)
  {const seen=new Set();for(let a=0;a<36;a++){const ang=a/36*Math.PI*2;for(let s=V;s<=V*2.6;s+=V*.15){const x=P.x+Math.sin(ang)*s,y=P.y-Math.cos(ang)*s,fx=Math.floor(x*FS),fy=Math.floor(y*FS);if(fx<0||fy<0||fx>=FW||fy>=FH)break;if(FINE[fy*FW+fx]&&ELEV[fy*FW+fx]>.55){const k=Math.round(a/3);if(!seen.has(k)){seen.add(k);const rel=ang-b;const ex=SHIPX+Math.sin(rel)*292,ey=SHIPY-Math.cos(rel)*190;const X=clamp(ex,18,622),Y=clamp(ey,40,344);mc.fillStyle='#000a';mc.fillRect(X-15,Y-9,30,18);mc.fillStyle='#8a94a4';mc.beginPath();mc.moveTo(X-10,Y+6);mc.lineTo(X-3,Y-6);mc.lineTo(X+1,Y);mc.lineTo(X+4,Y-4);mc.lineTo(X+11,Y+6);mc.fill()}break}}}}
  // 함대
  {const r=hb-b,c=Math.cos(r),sn=Math.sin(r);for(let i=G.fleet.length-1;i>=1;i--){const ox=i%2?-16:16,oy=28*i;mc.save();mc.translate(SHIPX+ox*c-oy*sn,SHIPY+ox*sn+oy*c);mc.rotate(r);drawShipUp(0,0,.7);mc.restore()}
    mc.save();mc.translate(SHIPX,SHIPY);mc.rotate(r);drawShipUp(0,0,1);mc.restore()}
  drawThreat(b);
  if(headUp){const nb=-b;const nx=SHIPX+Math.sin(nb)*130,ny=SHIPY-Math.cos(nb)*130;label('북',clamp(nx,14,626),clamp(ny,30,350),'#ff8888');mc.strokeStyle='#ff888888';mc.beginPath();mc.moveTo(SHIPX+Math.sin(nb)*30,SHIPY-Math.cos(nb)*30);mc.lineTo(SHIPX+Math.sin(nb)*118,SHIPY-Math.cos(nb)*118);mc.stroke()}
  if(G.wx==='rain'){mc.fillStyle='#a0c0e0';for(let i=0;i<90;i++){const x=(i*97+t*300)%640,y=(i*53+t*500)%360;mc.fillRect(x,y,1,5)}}
  if(headUp)compassTape(hb);hud();compassRose(hb,b);
  if(performance.now()-toastT<3500&&toastMsg){const w=Math.min(600,mc.measureText(toastMsg).width+20);mc.fillStyle='#000c';mc.fillRect(320-w/2,322,w,22);mc.strokeStyle='#ffff55';mc.strokeRect(320-w/2+.5,322.5,w-1,21);mc.fillStyle='#ffff55';mc.textAlign='center';mc.fillText(toastMsg,320,333)}
}
function label(n,x,y,c){mc.textAlign='center';const w=mc.measureText(n).width+6;mc.fillStyle='#000a';mc.fillRect(x-w/2,y-7,w,14);mc.fillStyle=c;mc.fillText(n,x,y)}
// 위에서 본 배 (뱃머리가 위)
function drawShipUp(x,y,s){const P=(a,b,w,h,c)=>{mc.fillStyle=c;mc.fillRect(Math.round(x+a*s),Math.round(y+b*s),Math.ceil(w*s),Math.ceil(h*s))};
  P(-6,-11,12,24,'#000');P(-4,-14,8,4,'#000');P(-2,-16,4,3,'#000');
  P(-5,-10,10,22,'#8a4a1c');P(-3,-13,6,4,'#8a4a1c');P(-1,-15,2,3,'#8a4a1c');P(-4,9,8,3,'#6a3414');
  P(-4,-8,8,1,'#5a2a0c');P(-4,0,8,1,'#5a2a0c');
  P(-9,-6,18,3,'#f0e0b0');P(-8,2,16,3,'#f0e0b0');P(-9,-5,18,1,'#c84020');P(-8,3,16,1,'#c84020');P(-1,-7,2,12,'#3a2a1a')}
// 나침반 띠 (8방위)
const DIR8=['북','북동','동','남동','남','남서','서','북서'];
const dirName=b=>DIR8[Math.round((((b*180/Math.PI)%360)+360)%360/45)%8];
function compassTape(bear){const X=258,W=196,Y=4,H=26;mc.fillStyle='#000c';mc.fillRect(X,Y,W,H);mc.strokeStyle='#aa8844';mc.strokeRect(X+.5,Y+.5,W-1,H-1);
  mc.save();mc.beginPath();mc.rect(X,Y,W,H);mc.clip();mc.textAlign='center';mc.font='12px Galmuri11';
  const deg=bear*180/Math.PI;const pxDeg=W/120;
  for(let a=-180;a<=540;a+=15){const rel=((a-deg+540)%360)-180;const x=X+W/2+rel*pxDeg;if(x<X-10||x>X+W+10)continue;const k=((a%360)+360)%360;
    if(k%45===0){const z=DIR8[k/45];mc.fillStyle=k%90===0?'#ffff55':'#d8c8a0';mc.fillText(z,x,Y+11)}mc.fillStyle='#aa8844';mc.fillRect(x,Y+H-6,1,k%45===0?6:3)}
  mc.restore();mc.fillStyle='#ff5555';mc.beginPath();mc.moveTo(X+W/2-4,Y+H+5);mc.lineTo(X+W/2+4,Y+H+5);mc.lineTo(X+W/2,Y+H-1);mc.fill();
  if(Math.abs(G.look||0)>.05){const rel=-(G.look)*180/Math.PI;const x=X+W/2+rel*pxDeg;if(x>X&&x<X+W){mc.fillStyle='#55ffff';mc.fillRect(x-1,Y+H-4,3,4)}mc.fillStyle='#55ffff';mc.textAlign='center';mc.fillText(G.look>0?'우현 쪽을 보는 중':'좌현 쪽을 보는 중',X+W/2,Y+H+14)}}

// 고정 나침도: 8방위를 누르면 그 방향으로 키를 돌린다
const ROSE={x:584,y:66,r:52};
function compassRose(hb,vb){const{x:X,y:Y,r}=ROSE;mc.save();
  mc.fillStyle='#000c';mc.beginPath();mc.arc(X,Y,r+3,0,7);mc.fill();mc.strokeStyle='#aa8844';mc.lineWidth=1;mc.beginPath();mc.arc(X,Y,r+2.5,0,7);mc.stroke();mc.beginPath();mc.arc(X,Y,r*.62,0,7);mc.strokeStyle='#5a4a2a';mc.stroke();
  mc.font='12px Galmuri11';mc.textAlign='center';mc.textBaseline='middle';
  for(let k=0;k<8;k++){const a=k*Math.PI/4-vb,ax=Math.sin(a),ay=-Math.cos(a);const tgt=G.targetBear!=null&&Math.abs(wrapA(G.targetBear-k*Math.PI/4))<.2;
    mc.strokeStyle='#5a4a2a';mc.beginPath();mc.moveTo(X+ax*r*.3,Y+ay*r*.3);mc.lineTo(X+ax*r*.6,Y+ay*r*.6);mc.stroke();
    mc.fillStyle=tgt?'#55ffff':k===0?'#ff7777':k%2?'#b8a880':'#ffff55';if(k%2){mc.fillRect(X+ax*r*.8-2,Y+ay*r*.8-2,4,4)}else mc.fillText(DIR8[k],X+ax*r*.8,Y+ay*r*.8)}
  {const w=wind(G.day);if(Math.hypot(w.x,w.y)>.05){const a=Math.atan2(w.x,-w.y)-vb;const ax=Math.sin(a),ay=-Math.cos(a);mc.strokeStyle='#7ab8ff';mc.lineWidth=2;mc.beginPath();mc.moveTo(X-ax*r*.55,Y-ay*r*.55);mc.lineTo(X-ax*r*.22,Y-ay*r*.22);mc.stroke();mc.lineWidth=1}}
  {const a=hb-vb,ax=Math.sin(a),ay=-Math.cos(a),px=-ay,py=ax;mc.fillStyle='#ffdd44';mc.beginPath();mc.moveTo(X+ax*r*.56,Y+ay*r*.56);mc.lineTo(X+px*5,Y+py*5);mc.lineTo(X-ax*8,Y-ay*8);mc.lineTo(X-px*5,Y-py*5);mc.fill();mc.fillStyle='#000';mc.beginPath();mc.arc(X,Y,2.5,0,7);mc.fill()}
  mc.fillStyle='#000a';mc.fillRect(X-44,Y+r+6,88,15);mc.fillStyle='#d8c8a0';mc.fillText(`뱃머리 ${dirName(hb)}`,X,Y+r+13);mc.restore()}
function cmdBlock(){if(!cmdOn())return false;setHint('명령 항해 중입니다. 키를 직접 잡으려면 [직접 지휘] 버튼을 누르세요.');return true}
function setHeading(a){if(cmdBlock())return;manualTake();G.targetBear=wrapA(a);if(paused)setSail(true);else bottomSea();setHint(`키를 ${dirName(a)}쪽으로 돌린다.`)}
const DIRKEY={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};
const DIAG={q:7,e:1,z:5,c:3,'8':0,'9':1,'6':2,'3':3,'2':4,'1':5,'4':6,'7':7};
const held=new Set();
function relWord(rel){if(!headUp)return dirName(wrapA(rel+(G.bear||0)))+'쪽';const s=['정면','우현 앞쪽','우현','우현 뒤쪽','선미','좌현 뒤쪽','좌현','좌현 앞쪽'];return s[((Math.round(rel/(Math.PI/4))%8)+8)%8]}
function openSeaBearing(){let best=0,bn=-1;for(let k=0;k<24;k++){const a=k/24*Math.PI*2;let n=0;for(let s=.05;s<=4;s+=.05){if(landAtPos(G.pos.x+Math.sin(a)*s,G.pos.y-Math.cos(a)*s))break;n++}if(n>bn){bn=n;best=a}}return best}
// --- 조타 ---
const keys={};let turnBtn=0;
function manualTake(){if(G.path.length){if(cmdOn())G.resume={dest:G.voy?G.voy.dest:G.dest,end:G.voy?[G.voy.tx,G.voy.ty]:G.path[G.path.length-1],cmd:{...G.cmd}};G.voy=null;G.path=[];G.dest=null;addLog('명령 항해를 멈추고 선장이 직접 키를 잡았다.',false)}if(G.cf){G.cf=null;bottomSea()}G.anchor=null;G.manual=1}
// 멈춘 배는 키가 듣지 않는다. 출항 직후(또는 좌초에서 빼낸 뒤) 돛을 내린 동안만 끌배·거룻배로 제자리에서 돌린다
const stopped=()=>paused||!!G.anchor;
const towOn=()=>!!G.tow&&stopped()&&!G.path.length;
let noHelmMsg=0;
// 배속은 빨리감기: 선회도 게임 시간으로 돈다. 좌현·우현 키를 누르고 있는 동안만 2배속으로 늦춰 손으로 맞추기 쉽게 한다
const effSpeed=()=>((keys.a||keys.d||turnBtn)&&!cmdOn()&&speed>2)?2:speed;
function steerFrame(dt){ // 실제 시간 기준으로 키를 돌린다
  if(mode!=='sea'||chartOpen||modalOpen()||G.docked)return;
  const turn=cmdOn()?0:(keys.a?-1:0)+(keys.d?1:0)+turnBtn;
  const can=!stopped()||towOn(),rate=dt*effSpeed()*Math.PI/4*fleet().turn*(towOn()?3:1);
  if(!turn&&!can&&G.targetBear!=null&&performance.now()-noHelmMsg>6000){noHelmMsg=performance.now();setHint('멈춘 배는 키가 듣지 않습니다. 돛을 올리면 정한 방향으로 돌기 시작합니다.')}
  if(turn&&!can){if(performance.now()-noHelmMsg>4000){noHelmMsg=performance.now();setHint('멈춘 배는 키가 듣지 않습니다. 돛을 올려 배가 나아가야 방향을 바꿀 수 있습니다.')}return}
  if(turn){manualTake();G.targetBear=null;G.bear=wrapA((G.bear||0)+turn*rate)}
  else if(can&&G.targetBear!=null&&!G.path.length){const dlt=wrapA(G.targetBear-(G.bear||0));if(Math.abs(dlt)<=rate){G.bear=G.targetBear;G.targetBear=null}else G.bear=wrapA(G.bear+Math.sign(dlt)*rate)}
}
function setSail(on){if(G.docked)return;paused=!on;if(on){G.halfSail=0;if(!G.path.length)G.manual=1;if(G.tow){G.tow=0;addLog('끌배가 밧줄을 풀고 돌아갔다. 돛을 올렸다.',false)}}bottomSea()}
const TOWD=[['북서',7],['북',0],['북동',1],['서',6],null,['동',2],['남서',5],['남',4],['남동',3]];
function towBox(){const el=$('towbox');if(!el)return;const on=mode==='sea'&&!G.docked&&towOn()&&!chartOpen;el.style.display=on?'block':'none';if(!on)return;
  if(!el.dataset.built){el.dataset.built=1;el.innerHTML=`<div class="c">출항 준비: 끌배로 방향 잡기</div><div class="g3">${TOWD.map(d=>d?`<button data-tw="${d[1]}">${d[0]}</button>`:'<span>⚓</span>').join('')}</div><div class="d">방향키·나침도도 된다</div><button id="towgo" style="color:#ffff55;width:100%">돛 올리고 출발</button>`;
    el.querySelectorAll('[data-tw]').forEach(b=>b.onclick=()=>{G.targetBear=+b.dataset.tw*Math.PI/4});$('towgo').onclick=()=>setSail(true)}}
function resumeCmd(){const r=G.resume;if(!r)return;G.cmd={...r.cmd};cmdDialog(r.dest?PD[r.dest]:null,r.end[0],r.end[1])}
function deckClick(sx,sy){
  if(G.docked)return;if(cmdBlock())return;
  {const d=Math.hypot(sx-ROSE.x,sy-ROSE.y);if(d<=ROSE.r+4){if(d<ROSE.r*.28)return;const a=wrapA(Math.round(Math.atan2(sx-ROSE.x,-(sy-ROSE.y))/(Math.PI/4))*(Math.PI/4)+viewB());setHeading(a);return}}
  for(const v of viewTargets){if(Math.hypot(v.x-sx,v.y-sy)<v.r){const q=portTrue(v.p);G.path=[[G.est.x+q.x-G.pos.x,G.est.y+q.y-G.pos.y]];G.dest=v.p.id;G.approachN=1;G.manual=1;G.cf=null;G.anchor=null;G.targetBear=null;paused=false;addLog(`${portOnChart(v.p)?J(v.p.n,'을','를'):'항구 마을을'} 향해 키를 돌렸다.`,false);bottomSea();return}}
  const[wx,wy]=s2w(sx,sy);manualTake();G.targetBear=bearOf(wx-G.pos.x,wy-G.pos.y);paused=false;bottomSea();
}
function draw(now){if(!G)return;if(chartOpen)drawChart();else drawDeck(now)}


// ===== 바다 UI =====
const scr=$('wrap');
// 화면 맞추기: 기기 화면 가운데에 놓고 가득 차게 확대한다. 터치 기기는 버튼을 키우고, 세로면 돌려 달라고 안내한다
const TOUCH=matchMedia('(pointer:coarse)').matches||'ontouchstart'in window;if(TOUCH)document.body.classList.add('touch');
function fit(){const vv=window.visualViewport;const w=vv?vv.width:innerWidth,h=vv?vv.height:innerHeight;let s=Math.min(w/640,h/400);if(s>=1&&!TOUCH)s=Math.floor(s*4)/4;
  scr.style.transform=`translate(-50%,-50%) scale(${s})`;document.body.classList.toggle('portrait',TOUCH&&h>w*1.05)}
addEventListener('resize',fit);if(window.visualViewport)visualViewport.addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,250));fit();
$('rotGo').onclick=()=>document.body.classList.add('noRotate');
let mode='title';let paused=false,speed=1;
// ===== 상단 표시줄 · 지갑 · ESC 메뉴 =====
const short=n=>n>=1e5?(Math.round(n/1e3)/10).toLocaleString('ko-KR')+'만':fmt(n);
function topBar(){
  if(!G)return;const w=wind(G.day),f=fleet();const used=cargoUsed();
  const c=G.docked?PD[G.docked].cur:'sol';const others=CUR_ORDER.filter(k=>k!==c&&G.money[k]>=1).length;
  const fd=foodDays(),wd=waterDays();
  $('top').innerHTML=`<span>${dateStr(G.day)}</span><span class="c">${w.a} ${w.n.replace('(북풍)','').replace(' (강함)',' 강').replace(' (약함)',' 약').replace('바람이 꺾였다','바람 꺾임').replace('(남동풍)','').replace('바람이 오락가락','바람 오락가락').replace('계절풍 교체기','교체기')}</span>`+
   `<span id="wallet" style="cursor:pointer" title="지갑 보기"><b>${short(G.money[c])}</b>${CUR[c].u}${others?` <span class="d">외${others}</span>`:''}</span>`+
   `<span>식량 <b class="${fd<4?'r':''}">${fd}</b> 물 <b class="${wd<3?'r':''}">${wd}</b></span>`+
   `<span title="함대 배 수와 선체 상태">${f.n>1?`${f.n}척 `:'선체 '}<b>${Math.round(f.hull/f.hullMax*100)}</b>%</span><span>선원<b>${G.crew}</b> 사기<b class="${(G.morale??60)<40?'r':(G.morale??60)<60?'o':''}">${Math.round(G.morale??60)}</b></span><span${used>f.cap?' title="짐이 너무 많아 배가 느려진다"':''}>짐 <b class="${used>f.cap?'r':''}">${short(used)}</b>/${short(f.cap)}${used>f.cap?' 과적':''}</span>`;
  $('wallet').onclick=wallet}
function wallet(){if(modalOpen())return;
  showModal('지갑',`<table><tr><th>화폐</th><th class="n">보유</th><th class="n">은 환산</th></tr>${CUR_ORDER.map(c=>`<tr><td>${CUR[c].n}</td><td class="n">${fmt(G.money[c])}${CUR[c].u}</td><td class="n d">${fmt(G.money[c]*curVal(c))}솔도</td></tr>`).join('')}
   <tr><td class="y">합계</td><td></td><td class="n y">${fmt(totalSilver())}솔도</td></tr></table><p class="d" style="margin-top:6px">총자산(배·짐 포함): ${fmt(assets())}솔도</p>`,[['닫기',closeModal]])}
// ESC 메뉴
let musicOn=false;
function sysMenu(){if(modalOpen()||mode==='title'||!G)return;const wasPaused=paused;paused=true;const inPort=!!G.docked;
  showModal('메뉴',`<p class="d">${inPort?'항구에 머무는 중이다. 기록할 수 있다.':'바다 위에서는 기록할 수 없다. 항구에 들어가면 자동으로 기록된다.'}</p>`,
   [['계속하기',()=>{closeModal();paused=wasPaused;if(mode==='sea')bottomSea()}],['저장하기',()=>{closeModal();msg('기록',save()?'항해 일지를 기록했습니다.':'이 브라우저에서는 저장할 수 없습니다.')},!inPort],
    ['불러오기',()=>{closeModal();if(hasSave()&&load()){enterAfterLoad();msg('불러오기','마지막 기록에서 다시 시작합니다.')}else msg('불러오기','기록이 없습니다.')}],
    ['저장 코드',()=>{closeModal();saveCode()}],['설정',()=>{closeModal();settings()}],['처음 화면',()=>{closeModal();showModal('처음 화면으로',`<p>저장하지 않은 진행은 사라집니다. 처음 화면으로 갈까요?</p>`,[['처음 화면',toTitle],['취소',closeModal]])}]]);
  // 메뉴 안에서 ESC는 계속하기
  $('mfoot').querySelector('button').dataset.esc='1'}
// --- 저장 코드: 다른 기기로 옮기기 ---
async function encodeSave(raw){const b=new TextEncoder().encode(raw);let bytes=b,pre='PONM0:';
  if(window.CompressionStream){try{bytes=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());pre='PONM1:'}catch(e){bytes=b;pre='PONM0:'}}
  let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+8192));return pre+btoa(s)}
async function decodeSave(code){code=(code||'').replace(/\s+/g,'');const m=code.match(/^PONM([01]):(.+)$/);if(!m)throw new Error('형식');const bin=atob(m[2]);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  let out=u;if(m[1]==='1'){if(!window.DecompressionStream)throw new Error('이 브라우저는 압축 코드를 풀 수 없다');out=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
  const raw=new TextDecoder().decode(out);JSON.parse(raw);return raw}
async function saveCode(){const inPort=G&&G.docked&&mode!=='title';if(inPort)save();let raw=null;try{raw=localStorage.getItem(SAVEKEY)}catch(e){}
  const code=raw?await encodeSave(raw):'';
  showModal('저장 코드',`<p class="c">내보내기 <span class="d">— 이 기기의 마지막 기록${inPort?'(방금 저장함)':''}을 글자로 바꾼 것. 다른 기기의 [저장 코드]에 붙여 넣으면 이어 할 수 있다.</span></p>
   ${raw?`<textarea id="cOut" readonly>${code}</textarea><p><button id="cCopy">복사</button> <span class="d">${fmt(code.length)}자</span></p>`:'<p class="d">이 기기에는 아직 기록이 없다.</p>'}
   <p class="c" style="margin-top:6px">불러오기 <span class="d">— 다른 기기에서 받은 코드를 붙여 넣는다. 이 기기의 기록은 덮어쓴다.</span></p>
   <textarea id="cIn" placeholder="여기에 저장 코드를 붙여 넣으세요"></textarea><p><button id="cLoad">이 코드로 불러오기</button> <button id="cOpen">파일 열기</button><input id="cFileIn" type="file" accept=".txt,text/plain" style="display:none"> <span id="cMsg" class="r"></span></p>`,[['닫기',closeModal]]);
  if($('cCopy'))$('cCopy').onclick=async()=>{const t=$('cOut');try{await navigator.clipboard.writeText(t.value);$('cCopy').textContent='복사됨'}catch(e){t.focus();t.select();t.setSelectionRange(0,t.value.length);$('cCopy').textContent='선택됨 — 길게 눌러 복사'}};
  $('cOpen').onclick=()=>$('cFileIn').click();$('cFileIn').onchange=async e=>{const f=e.target.files[0];if(f)$('cIn').value=await f.text()};
  $('cLoad').onclick=async()=>{try{const raw=await decodeSave($('cIn').value);localStorage.setItem(SAVEKEY,raw);if(!load())throw new Error('불러오기 실패');closeModal();$('title').style.display='none';enterAfterLoad();msg('저장 코드','코드로 기록을 불러왔습니다.')}catch(err){$('cMsg').textContent='코드를 읽을 수 없다. 끝까지 빠짐없이 붙여 넣었는지 확인해 주세요.'}}}
function settings(){showModal('설정',`<p>음악: <button id="sMus">${Music.isOn()?'켜짐':'꺼짐'}</button></p><p>기본 항해 속도: ${[1,2,4,8].map(v=>`<button data-sp="${v}" class="${speed===v?'on':''}">×${v}</button>`).join(' ')}</p><p>갑판 화면: <button id="sVw0" class="${headUp?'':'on'}">북쪽 고정</button> <button id="sVw1" class="${headUp?'on':''}">뱃머리 위</button></p>`,[['닫기',closeModal]]);
  $('sVw0').onclick=()=>{headUp=false;try{localStorage.setItem('ponente_view','n')}catch(e){}landDirty=true;settings()};$('sVw1').onclick=()=>{headUp=true;try{localStorage.setItem('ponente_view','up')}catch(e){}landDirty=true;settings()};
  $('sMus').onclick=()=>{Music.toggle();settings()};$('mbody').querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{speed=+b.dataset.sp;try{localStorage.setItem('ponente_speed',speed)}catch(e){}settings()})}

function nearPort(){let best=null,bd=9;for(const p of PORTS){const q=portTrue(p);const d=Math.hypot(q.x-G.pos.x,q.y-G.pos.y);if(d<bd){bd=d;best=p}}return bd<=Math.min(vis(),1.1)?best:null}
function bottomSea(){
  if(chartOpen){
    if(portChart){$('bottom').innerHTML=`<button id="bx" style="color:#ffff55">⚓ 항구로</button><button id="bzi">확대</button><button id="bzo">축소</button><button id="bclr">항로 지우기</button><button id="bkn" class="${knOn?'on':''}">아는 바다</button><span id="hint">${knOn?'해역을 누르면 누가 그 바다를 아는지 보여 줍니다.':G.path.length?`다음 항해: ${G.dest?esc(PD[G.dest].n):'지정한 바다'} (${CMODE[G.cmd.mode]} · ${POL[G.cmd.pol].n})`:'가고 싶은 항구를 누르면 항해 명령을 정합니다.'}</span>`;
      $('bx').onclick=closePortChart;zoomBtns();$('bclr').onclick=()=>{G.path=[];G.dest=null;bottomSea()};$('bkn').onclick=()=>{knOn=!knOn;bottomSea()};return}
    $('bottom').innerHTML=`<button id="bx" style="color:#ffff55">⚓ 갑판으로</button><button id="bzi">확대</button><button id="bzo">축소</button><button id="bw" class="${wpMode?'on':''}">경유지</button><button id="bclr">항로 지우기</button><button id="bkn" class="${knOn?'on':''}">아는 바다</button><span id="hint">${knOn?'해역을 누르면 누가 그 바다를 아는지 보여 줍니다.':'항구나 바다를 누르면 항해 명령을 정합니다. 해도는 틀릴 수 있습니다.'}</span>`;
    $('bx').onclick=()=>{chartOpen=false;bottomSea()};zoomBtns();
    $('bw').onclick=()=>{wpMode=!wpMode;bottomSea()};$('bclr').onclick=()=>{G.path=[];G.dest=null;bottomSea()};$('bkn').onclick=()=>{knOn=!knOn;bottomSea()};return}
  const np=nearPort();
  // 늘 있는 버튼은 앞에 고정하고, 그때그때 생기는 버튼은 뒤에 붙인다
  let h=G.anchor?`<button id="banc" style="color:#55ffff">⚓ 닻 올리기</button>`:`<button id="bp">${paused?'돛 올리기':'돛 내리기'}</button>`;
  h+=`<button id="bs">속도×${speed}</button><button id="bch">해도</button><button id="bc">선장실</button><button id="bmn">메뉴</button>`;
  if(G.path.length)h+=`<button id="bman" style="color:#55ffff">직접 지휘</button>`+voyNextBtn();
  else h+=`<button id="bkl">◀ 좌현</button><button id="bkr">우현 ▶</button>`+(G.cf?`<button id="bcf" class="on">해안 따라 그만</button>`:'')+(G.resume&&!G.docked?`<button id="bres" style="color:#55ffff">명령 항해로 복귀</button>`:'');
  h+=`${nearCoast(.25)?'<button id="bwt">물 긷기</button>':''}<span id="hint"></span>${np?`<button id="bd" style="color:#ffff55">⚓ ${esc(np.n)} 입항</button>`:''}<button id="bm">♪</button>`;
  $('bottom').innerHTML=h;
  if($('bp'))$('bp').onclick=()=>setSail(paused);
  if($('banc'))$('banc').onclick=()=>{G.anchor=null;G.flags.hwDone=G.day;G.flags.fogDone=G.day;addLog('기다리지 않고 닻을 올렸다.',false);bottomSea()};
  $('bs').onclick=()=>{speed=speed===1?2:speed===2?4:speed===4?8:speed===8?16:1;bottomSea()};
  if($('bman'))$('bman').onclick=()=>{manualTake();G.targetBear=null;setHint('선장이 직접 키를 잡았다. 원래 항로로 돌아가려면 [명령 항해로 복귀]를 누르세요.');bottomSea()};
  if($('bres'))$('bres').onclick=resumeCmd;
  if($('bwp'))$('bwp').onclick=()=>{const v=G.voy,w=v&&v.wps[0];if(!w)return;v.stop[w.id]=!v.stop[w.id];setHint(v.stop[w.id]?`${PD[w.id].n}에 들르기로 했다.`:`${PD[w.id].n}은 지나가기로 했다.`);bottomSea()};
  for(const[id,v]of[['bkl',-1],['bkr',1]]){const b=$(id);if(!b)continue;b.onpointerdown=e=>{turnBtn=v;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{turnBtn=0}}
  if($('bcf'))$('bcf').onclick=()=>{G.cf=null;addLog('해안 따라 찾기를 그만두었다.',false);bottomSea()};
  $('bch').onclick=openChart;$('bc').onclick=cabin;$('bmn').onclick=sysMenu;if($('bwt'))$('bwt').onclick=fetchWater;
  $('bm').onclick=()=>Music.toggle();if(np)$('bd').onclick=()=>tryDock(np);
  setHint();
}
function zoomBtns(){$('bzi').onclick=()=>zoomAt(czoom*2,320,180);$('bzo').onclick=()=>zoomAt(czoom/2,320,180)}
function openChart(){if(peopleKnow())refreshChart();if(mode!=='sea')return;chartOpen=true;ccam.x=G.est.x-320/czoom;ccam.y=G.est.y-180/czoom;bottomSea()}
function setHint(t){const h=$('hint');if(!h)return;if(t){h.textContent=t;return}
  if(G.anchor){h.textContent=`닻을 내리고 ${{wind:'바람이 바뀌길',fog:'안개가 걷히길',noon:'정오 관측을'}[G.anchor.why]} 기다리는 중… (${G.day-G.anchor.from+1}일째)`;return}
  h.textContent=G.log[0]&&G.day-G.log[0].d<3?G.log[0].t:G.path.length?`항해 중… ${G.dest?J(PD[G.dest].n,'으로','로'):''} · ${CMODE[G.cmd.mode]} · ${POL[G.cmd.pol].n}`:G.cf?`해안을 ${G.cf.side<0?'좌현':'우현'}에 두고 따라가는 중`:(paused?'방향을 정하면 돛을 올립니다 · ':'')+(TOUCH?'직접 지휘 중 · 나침도나 바다를 눌러 방향을 정합니다 · [해도]에서 항해 명령':'직접 지휘 중 · 방향키·WASD(대각선은 함께 누르거나 Q·E·Z·C)로 방향 · 쉼표·마침표로 미세 조정 · [해도]에서 항해 명령')}
// 입력
let drag=null;
// 해도: 두 손가락으로 확대·축소, 마우스 휠도 된다
const tps=new Map();let pinch=null;
function zoomAt(nz,sx,sy){nz=clamp(nz,1.5,200);const wx=ccam.x+sx/czoom,wy=ccam.y+sy/czoom;czoom=nz;ccam.x=wx-sx/nz;ccam.y=wy-sy/nz}
function mapXY(e){const r=map.getBoundingClientRect();return[(e.clientX-r.left)/r.width*640,(e.clientY-r.top)/r.height*360]}
map.addEventListener('wheel',e=>{if(!chartOpen)return;e.preventDefault();const[sx,sy]=mapXY(e);zoomAt(czoom*(e.deltaY<0?1.2:1/1.2),sx,sy);bottomSea()},{passive:false});
map.addEventListener('pointercancel',e=>{tps.delete(e.pointerId);if(tps.size<2)pinch=null;drag=null});
map.addEventListener('pointerdown',e=>{if((mode!=='sea'&&!portChart)||modalOpen())return;tps.set(e.pointerId,mapXY(e));
  if(tps.size===2&&chartOpen){const[a,b]=[...tps.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,z:czoom};drag=null;map.setPointerCapture(e.pointerId);return}
  if(tps.size>1)return;drag={x:e.clientX,y:e.clientY,cx:ccam.x,cy:ccam.y,moved:false};map.setPointerCapture(e.pointerId)});
map.addEventListener('pointermove',e=>{if(!tps.has(e.pointerId))return;tps.set(e.pointerId,mapXY(e));if(pinch&&tps.size>=2){const[a,b]=[...tps.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomAt(pinch.z*d/pinch.d,(a[0]+b[0])/2,(a[1]+b[1])/2)}},true);
map.addEventListener('pointermove',e=>{if(!drag)return;const s=scr.getBoundingClientRect().width/640;const dx=(e.clientX-drag.x)/s,dy=(e.clientY-drag.y)/s;if(Math.abs(dx)+Math.abs(dy)>6)drag.moved=true;if(!drag.moved)return;if(chartOpen){ccam.x=drag.cx-dx/czoom;ccam.y=drag.cy-dy/czoom}});
map.addEventListener('pointerup',e=>{tps.delete(e.pointerId);if(pinch){if(tps.size<2)pinch=null;drag=null;bottomSea();return}if(!drag)return;const d=drag;drag=null;if(d.moved)return;const rect=map.getBoundingClientRect();const sx=(e.clientX-rect.left)/rect.width*640,sy=(e.clientY-rect.top)/rect.height*360;
  if(chartOpen)chartClick(ccam.x+sx/czoom,ccam.y+sy/czoom,e.shiftKey||wpMode);else deckClick(sx,sy)});
function chartClick(tx,ty,append){
  if(G.docked&&!portChart)return;let port=null;
  for(const p of PORTS){if(!portOnChart(p))continue;const q=chartPortPos(p);if(Math.hypot(q.x-tx,q.y-ty)<=8/czoom+.8){port=p;break}}
  if(knOn&&!port){zoneInfo(zoneAt(tx,ty));return}
  if(port){tx=chartPortPos(port).x;ty=chartPortPos(port).y}
  if(append&&!G.docked&&G.path.length){if(!routeTo(tx,ty,true)){setHint('해도상으로는 갈 수 있는 바닷길이 없습니다.');return}G.dest=port?port.id:null;G.manual=0;bottomSea();return}
  cmdDialog(port,tx,ty);
}
// --- 경유 항해 (섬·해안 따라): 가 본 항구를 징검다리로 잇는다. 경유지는 찍고 지나가고, 미리 정하면 들른다 ---
const LEG_KM=460,WP_NEAR=1.5,OPENQ=.65,OPEN_MIN=40;
function arcInfo(st,path){const pts=[st,...path];const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));return{pts,cum,L:cum[cum.length-1]}}
function projArc(A,x,y){let bd=1e9,bs=0;for(let i=1;i<A.pts.length;i++){const[a0,a1]=A.pts[i-1],[b0,b1]=A.pts[i];const dx=b0-a0,dy=b1-a1,l2=dx*dx+dy*dy||1e-9;const t=clamp(((x-a0)*dx+(y-a1)*dy)/l2,0,1);const d=Math.hypot(a0+dx*t-x,a1+dy*t-y);if(d<bd){bd=d;bs=A.cum[i-1]+t*Math.sqrt(l2)}}return{d:bd,s:bs}}
function arcPt(A,s){for(let i=1;i<A.pts.length;i++)if(A.cum[i]>=s){const t=(s-A.cum[i-1])/((A.cum[i]-A.cum[i-1])||1);return[A.pts[i-1][0]+(A.pts[i][0]-A.pts[i-1][0])*t,A.pts[i-1][1]+(A.pts[i][1]-A.pts[i-1][1])*t]}return A.pts[A.pts.length-1]}
function accArc(A,s0,s1){let s=0,n=0;for(let k=s0;k<=s1;k+=.4){const[x,y]=arcPt(A,k);s+=cqAt(x,y);n++}return n?s/n:1}
const wpOk=p=>G.visited[p.id]&&p.minor!=='ban';
// 가 본 항구를 징검다리로 잇는 길을 찾는다 (직선 430km 이내끼리 잇고, 거리 합이 가장 짧은 사슬)
const HOP_KM=430,LEGPATH_KM=640;
const LEGC=new Map();
function coastChain(st,port,tx,ty){const here=G.docked;
  const N=[{id:here||'@',x:st[0],y:st[1],n:here?PD[here].n:'지금 위치'}];
  for(const p of PORTS){if(!wpOk(p)||p.id===here||(port&&p.id===port.id))continue;const q=chartPortPos(p);N.push({id:p.id,x:q.x,y:q.y,n:p.n})}
  N.push({id:port?port.id:'#',x:tx,y:ty,n:port?port.n:'정한 바다'});const T=N.length-1;
  const km=(a,b)=>Math.hypot(N[a].x-N[b].x,N[a].y-N[b].y)*KM;
  // 실제 해안 뱃길 길이로 잇는다 (계산한 구간은 잠시 기억)
  const leg=(a,b)=>{const key=(a===0&&!here?st.join(','):N[a].id)+'|'+(b===T&&!port?tx+','+ty:N[b].id)+'|'+(chartVer>>4);let r=LEGC.get(key);
    if(r===undefined){const from=a===0?st:[N[a].x,N[a].y];const pth=routeFrom(from,N[b].x,N[b].y,'coast');if(!pth||!pth.length)r=null;else{const L=pathLen(from,pth)*KM,A=arcInfo(from,pth);r={pth,L,q:accArc(A,0,A.L)}}LEGC.set(key,r);if(LEGC.size>600)LEGC.delete(LEGC.keys().next().value)}return r};
  const D=N.map(()=>Infinity),prev=N.map(()=>-1),done=N.map(()=>false),why={};D[0]=0;
  for(;;){let u=-1;for(let i=0;i<N.length;i++)if(!done[i]&&D[i]<Infinity&&(u<0||D[i]<D[u]))u=i;if(u<0||u===T)break;done[u]=true;
    for(let v=1;v<N.length;v++){if(done[v]||v===u||km(u,v)>HOP_KM)continue;const r=leg(u,v);if(!r){continue}if(r.L>LEGPATH_KM){why[v]=why[v]||`${N[u].n}~${N[v].n} 바닷길이 너무 멀다 (약 ${fmt(Math.round(r.L/10)*10)}km)`;continue}
      if(r.q<NAVQ){why[v]=why[v]||`${N[u].n}~${N[v].n} 사이 해도가 부실하다 (약 ${Math.round(r.q*100)}% · ${Math.round(NAVQ*100)}% 이상 필요)`;continue}
      const nd=D[u]+r.L+25;if(nd<D[v]){D[v]=nd;prev[v]=u}}}
  if(D[T]===Infinity){if(why[T])return{ok:false,why:why[T]};let best=0;for(let i=0;i<T;i++)if(D[i]<Infinity&&km(i,T)<km(best,T))best=i;let nx=-1;for(let j=0;j<T;j++)if(D[j]===Infinity&&km(j,T)<km(best,T)&&(nx<0||km(best,j)<km(best,nx)))nx=j;
    const tgt=nx<0?T:nx;return{ok:false,why:why[tgt]||`${N[best].n}에서 더 이어 갈 가 본 항구가 없다 (${N[tgt].n}까지 약 ${fmt(Math.round(km(best,tgt)/10)*10)}km · 한 구간 ${HOP_KM}km까지)`}}
  const seq=[];for(let v=T;v>=0;v=prev[v]){seq.unshift(v);if(v===0)break}
  let path=[],maxLeg=0;const marks=[];
  for(let k=1;k<seq.length;k++){const r=leg(seq[k-1],seq[k]);path=path.concat(r.pth);if(k<seq.length-1)marks.push({id:N[seq[k]].id,at:path.length});maxLeg=Math.max(maxLeg,r.L)}
  const total=pathLen(st,path),days=estDays(st,path,G.cmd.pol,'coast'),dpt=days/Math.max(.1,total);
  const A=arcInfo(st,path),seen=new Set(marks.map(m=>m.id));const wps=marks.map(m=>({id:m.id,s:A.cum[m.at],rem:A.L-A.cum[m.at]}));
  for(const p of PORTS){if(!wpOk(p)||seen.has(p.id)||p.id===here||(port&&p.id===port.id))continue;const q=chartPortPos(p),r=projArc(A,q.x,q.y);if(r.d<=WP_NEAR&&r.s>.6&&r.s<A.L-.6)wps.push({id:p.id,s:r.s,rem:A.L-r.s})}
  wps.sort((a,b)=>a.s-b.s);
  return{ok:true,path,ch:{wps,maxLeg:maxLeg/KM*dpt,dpt}}}
function chainPlan(st,path,destPort,days){const A=arcInfo(st,path),dpt=days/Math.max(.1,A.L),here=G.docked;
  const wps=[];for(const p of PORTS){if(!wpOk(p)||p.id===here||(destPort&&p.id===destPort.id))continue;const q=chartPortPos(p);const r=projArc(A,q.x,q.y);if(r.d<=WP_NEAR&&r.s>.6&&r.s<A.L-.6)wps.push({id:p.id,s:r.s,rem:A.L-r.s})}
  wps.sort((a,b)=>a.s-b.s);
  const nodes=[{n:here?PD[here].n:'지금 위치',s:0},...wps.map(w=>({n:PD[w.id].n,s:w.s})),{n:destPort?destPort.n:'정한 바다',s:A.L}];
  let maxLeg=0,bad=null;for(let i=1;i<nodes.length;i++){const km=(nodes[i].s-nodes[i-1].s)*KM,d=(nodes[i].s-nodes[i-1].s)*dpt;maxLeg=Math.max(maxLeg,d);
    if(!bad&&km>LEG_KM)bad={a:nodes[i-1].n,b:nodes[i].n,d,km,why:'gap'};if(!bad){const q=accArc(A,nodes[i-1].s,nodes[i].s);if(q<NAVQ)bad={a:nodes[i-1].n,b:nodes[i].n,q,why:'chart'}}}
  return{wps,maxLeg,bad,dpt}}
// 원양 항해력: 배의 원양 적합도 40 · 항해사 솜씨 35 (그 바다를 알면 온전히) · 선원 숙련도 25
function oceanScore(zs){const f=fleet(),nv=roleP('nav');const nl=nv?nv.sk.nav:0;const kn=!!(nv&&zs&&zs.some(z=>nv.seas.includes(z)));
  const s={ship:Math.round(40*f.ocean),nav:Math.round(35*nl/10*(kn?1:.85)),crew:Math.round(25*clamp((G.crewSk??30)/100,0,1)),kn};s.t=s.ship+s.nav+s.crew;return s}
const riskWord=t=>t>=80?'안정':t>=60?'보통':'위험',riskCls=t=>t>=80?'g':t>=60?'y':'r';
const openRisk=()=>clamp((80-oceanScore().t)/40,0,1);
const openOn=()=>cmdOn()&&G.cmd.mode==='open';
// 다음 경유지가 남은 뱃길에서 어디쯤인가 (항로를 다시 짜도 맞도록 지금 항로에 비춰 본다)
function wpWhere(w){const p=PD[w.id],q=chartPortPos(p),e=[G.est.x,G.est.y];const A=arcInfo(e,G.path),r=projArc(A,q.x,q.y);const dq=Math.hypot(q.x-e[0],q.y-e[1]);
  const b=G.path[0]||[q.x,q.y],fw=(q.x-e[0])*(b[0]-e[0])+(q.y-e[1])*(b[1]-e[1]);return{p,q,s:r.s,off:r.d,dq,behind:r.s<.2&&fw<0}}
function voyCheck(){const v=G.voy;if(!v||!cmdOn()||!v.wps.length||(G.dest&&G.dest!==v.dest))return false;const w=v.wps[0],W=wpWhere(w),p=W.p;
  if(v.stop[w.id]&&!W.behind&&W.dq<2.5){v.wps.shift();const path=routeFrom([G.est.x,G.est.y],W.q.x,W.q.y,'coast');G.path=path&&path.length?path:[[W.q.x,W.q.y]];G.dest=p.id;G.approachN=0;addLog(`${p.n}에 들르기로 했다. 뱃머리를 돌린다.`);bottomSea();return true}
  if(W.dq<.6||W.behind){v.wps.shift();addLog(`${p.n} 앞바다를 지났다.`,false);bottomSea()}return false}
function voyNextBtn(){const v=G.voy;if(!v||!cmdOn()||!v.wps.length||(G.dest&&G.dest!==v.dest))return'';const w=v.wps[0],W=wpWhere(w);const d=Math.max(0,W.s*(v.dpt||.5));
  return`<button id="bwp" style="color:${v.stop[w.id]?'#55ff55':'#aaaaaa'}">다음 경유지 ${esc(W.p.n)} (${d<1?'곧':'약 '+Math.round(d)+'일'}) · ${v.stop[w.id]?'들른다':'지나간다'}</button>`}
function routeAcc(st,path){let a=st,s=0,n=0,bad=0;const zq={};for(const b of path){const L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let k=0;k<L;k+=.4){const x=a[0]+(b[0]-a[0])*k/L,y=a[1]+(b[1]-a[1])*k/L,q=cqAt(x,y);s+=q;n++;if(q<.3)bad++;const z=zoneAt(x,y);if(z){const e=zq[z.id]||(zq[z.id]=[0,0]);e[0]+=q;e[1]++}}a=b}
  let worst=null,wq=9;for(const k in zq){const v=zq[k][0]/zq[k][1];if(v<wq){wq=v;worst=k}}return{avg:n?s/n:cqAt(st[0],st[1]),bad:n?bad/n:0,worst:wq<NAVQ?worst:null}}
function planStart(){if(G.docked){const e=harborExit(PD[G.docked]);return[e.x,e.y]}return[G.est.x,G.est.y]}
function pathLen(st,path){let a=st,L=0;for(const b of path){L+=Math.hypot(b[0]-a[0],b[1]-a[1]);a=b}return L}
function estDays(st,path,pk,md){let a=st,t=0;const P=POL[pk||'norm'];for(const b of path){const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L>1e-6)t+=L/Math.max(.2,shipSpeed([dx/L,dy/L],true)*P.spd);a=b}return t*((md||(G.cmd&&G.cmd.mode))==='coast'?1.5:1.15)}
function pathInfo(st,path){const zs=[];let pir=false,a=st;for(const b of path){const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;for(let k=0;k<=L;k+=.5){const{lat,lon}=t2ll(a[0]+(b[0]-a[0])*k/L,a[1]+(b[1]-a[1])*k/L);const z=zoneLL(lat,lon);if(z&&!zs.includes(z.id))zs.push(z.id);if(PIRBOX.some(q=>inBox(lat,lon,...q)))pir=true}a=b}return{zs,pir}}
function portInfoHtml(p){if(!p||!G.visited[p.id]||p.minor)return'';const N=g=>GD[g]?GD[g].n:g;
  const sells=Object.keys(p.prod).filter(g=>GD[g]).map(N).join(', ')||'없음',buys=Object.entries(p.dem).filter(([g,m])=>GD[g]&&m>=1.3).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([g])=>N(g)).join(', ')||'없음';
  const L=G.ledger&&G.ledger[p.id];let last='';if(L){const ago=G.day-L.d;const b=Object.entries(L.buy).map(([g,v])=>N(g)+' '+fmt(v)).join(' · '),sl=Object.entries(L.sell).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([g,v])=>N(g)+' '+fmt(v)).join(' · ');last=`<p class="d">${ago<=0?'오늘':ago+'일 전'} 시세 (솔도/상자) — 살 때: ${b||'없음'}${sl?` / 팔 때: ${sl}`:''}</p>`}
  return`<div style="border-bottom:1px solid #d08850;margin-bottom:4px;padding-bottom:2px"><p><span class="c">${esc(p.n)}</span> 파는 것: <span class="y">${esc(sells)}</span></p><p>비싸게 사는 것: ${esc(buys)}</p>${last}${p.minor?'':`<p class="d">${relLine(p).replace(/<[^>]+>/g,'')}</p>`}</div>`}
function cmdDialog(port,tx,ty,o){o=o||{};
  const c=G.cmd,st=planStart();const pathC=routeFrom(st,tx,ty,'coast'),pathO=routeFrom(st,tx,ty,'open');
  if((!pathC||!pathC.length)&&(!pathO||!pathO.length)){setHint('해도상으로는 갈 수 있는 바닷길이 없습니다.');if(o.go)warn('항해 명령','해도상으로는 갈 수 있는 바닷길이 없다.');else if(port&&G.visited[port.id])pop(port.n,portInfoHtml(port)+'<p class="d">해도상으로는 지금 갈 수 있는 바닷길이 없다.</p>');return}
  const EC=coastChain(st,port,tx,ty);
  const EO=(()=>{if(!pathO||!pathO.length)return{ok:false,why:'해도상으로 바닷길이 없다'};const ra=routeAcc(st,pathO),sc=oceanScore(pathInfo(st,pathO).zs),w=[];
    if(ra.avg<OPENQ)w.push(`뱃길 해도 ${Math.round(ra.avg*100)}% (${Math.round(OPENQ*100)}% 이상 필요)`);if(sc.t<OPEN_MIN)w.push(`원양 항해력 ${sc.t}점 (${OPEN_MIN}점 이상 필요)`);return{ok:!w.length,why:w.join(' · '),sc,ra}})();
  if(!EC.ok&&!EO.ok){pop('명령 항해를 할 수 없다',`${portInfoHtml(port)}<p>${port?esc(port.n)+'까지 ':''}부하들에게 맡길 수 있는 뱃길이 없다.</p><p><span class="c">섬·해안 따라:</span> ${esc(EC.why)}</p><p><span class="c">먼바다:</span> ${esc(EO.why)}</p><p class="d">· 직접 키를 잡고 가 보면 그 항구를 알게 되고, 지나간 바다의 해도도 나아진다<br>· 그 바다를 아는 사람을 태우거나 주점에서 해도를 구하자<br>· 원양 항해력은 배의 원양 적합도·항해사의 항해 솜씨·선원 숙련도로 정해진다</p>`);return}
  if(c.mode==='coast'&&!EC.ok)c.mode='open';else if(c.mode==='open'&&!EO.ok)c.mode='coast';
  const path=c.mode==='coast'?EC.path:pathO,E=c.mode==='coast'?EC:EO;
  const days=estDays(st,path,c.pol),km=pathLen(st,path)*KM,info=pathInfo(st,path),need=Math.max(1,Math.round(days));
  const fd=foodDays(),wd=waterDays(),short=fd<need*1.2||wd<need*1.2;
  const zl=info.zs.map(id=>{const z=ZD[id];const k=zoneKnow(id);return`${esc(z.n)} <span class="${['r','y','g'][k.lv]}">(${KNOWW[k.lv]})</span>`}).join(' · ');
  const opt=(k,v,lab)=>`<button data-${k}="${v}" class="${G.cmd[k]===v?'on':''}">${lab}</button>`;
  const lv=port&&G.lastVisit[port.id];
  showModal(`항해 명령 — ${port?port.n:'지정한 바다'}`,`
   <p><span class="c">항로</span> ${EC.ok?opt('mode','coast','섬·해안 따라가기'):'<button disabled>섬·해안 따라가기 (불가)</button>'} ${EO.ok?opt('mode','open','먼바다 가로지르기'):'<button disabled>먼바다 가로지르기 (불가)</button>'}</p>
   <table class="tt" style="margin-bottom:4px"><tr><td class="c">거리</td><td>약 ${fmt(Math.round(km/10)*10)}km · 예상 <span class="y">${need}일</span> <span class="d">(지금 바람 기준 · 바람과 선원 솜씨에 따라 달라짐)</span></td></tr>
   <tr><td class="c">보급</td><td>식량 <span class="${fd<need*1.2?'r':''}">${fd}일</span> · 물 <span class="${wd<need*1.2?'r':''}">${wd}일</span>${short?' <span class="r">— 넉넉하지 않다</span>':` <span class="d">(${need}일 항해에 넉넉하다)</span>`}</td></tr>
   ${port?G.contracts.filter(c=>c.to===port.id).map(c=>`<tr><td class="c">의뢰</td><td>${esc(GD[c.g].n)} ${c.q}상자 · 기한까지 <span class="${ctLeft(c)<need*1.2?'r':ctCls(ctLeft(c))}">${ctLeft(c)}일</span> (도착 예상 ${need}일)${ctLeft(c)<need?' <span class="r">— 늦을 수 있다</span>':''} · ${ctState(c)}</td></tr>`).join(''):''}</table>
   ${c.mode==='coast'?`<p class="d">가 본 항구를 징검다리 삼아 해안을 따라간다. 느리지만 위치를 잃을 일이 적다. 경유지는 찍고 지나가고, 항해 중 [다음 경유지] 버튼으로 미리 들르기로 정할 수 있다.</p><p><span class="c">경유</span> ${E.ch.wps.length?E.ch.wps.map(w=>esc(PD[w.id].n)).join(' → ')+' → '+(port?esc(port.n):'정한 바다'):'경유지 없이 바로 간다'} <span class="d">(한 구간 최장 약 ${Math.max(1,Math.round(E.ch.maxLeg))}일)</span></p>`
     :`<p class="d">바다를 곧장 가로지른다. 빠르지만 원양 항해력이 낮으면 위치 오차·폭풍·표류·괴혈병 위험이 커진다.</p><p><span class="c">원양 항해력</span> <span class="${riskCls(E.sc.t)}">${E.sc.t}점 — ${riskWord(E.sc.t)}</span> <span class="d">(배 ${E.sc.ship}/40 · 항해사 ${E.sc.nav}/35${E.sc.kn?'':' (이 바다를 모름)'} · 선원 ${E.sc.crew}/25)</span></p>`}
   ${!EC.ok?`<p class="d">섬·해안 따라 불가: ${esc(EC.why)}</p>`:''}${!EO.ok?`<p class="d">먼바다 불가: ${esc(EO.why)}</p>`:''}
   <p><span class="c">방침</span> ${opt('pol','safe','안전 우선')} ${opt('pol','norm','보통')} ${opt('pol','rush','서두름')}</p>
   <p class="d">${{safe:'역풍과 짙은 안개에는 알아서 닻을 내리고 기다린다. 폭풍 피해가 줄고 조타가 차분하다.',norm:'역풍·물 부족·위치 불안 같은 때에 선장에게 판단을 묻는다.',rush:'역풍에도 안개에도 나아간다. 빠르지만 위치 오차와 폭풍 피해가 커지고 선원들이 지친다.'}[c.pol]}</p>
   <table class="tt">${port&&G.ledger&&G.ledger[port.id]?(()=>{const e=G.ledger[port.id];const s=Object.entries(e.sell).sort((a,b)=>b[1]/GD[b[0]].b-a[1]/GD[a[0]].b).slice(0,3).map(([g])=>GD[g].n);const b=Object.entries(e.buy).sort((a,b)=>a[1]/GD[a[0]].b-b[1]/GD[b[0]].b).slice(0,2).map(([g])=>GD[g].n);return`<tr><td class="c">아는 시세</td><td>${s.length?`비싸게 팖: <span class="y">${s.join('·')}</span>`:''}${b.length?` · 싸게 삼: <span class="g">${b.join('·')}</span>`:''} <span class="d">(${ledAge(e.d)}${e.r?' 소문':''})</span></td></tr>`})():''}
   ${port?`<tr><td class="c">말</td><td>${esc(langLine(port).txt)}</td></tr><tr><td class="c">마지막 방문</td><td>${lv?dateStr(lv):G.visited[port.id]?'가 본 적 있음':'가 본 적 없음'}</td></tr>`:''}
   <tr><td class="c">지나는 바다</td><td>${zl||'<span class="d">알 수 없음</span>'}</td></tr>
   ${info.pir?'<tr><td class="c">소문</td><td class="r">해적이 나온다는 바다를 지난다</td></tr>':''}${(()=>{const rz=(info.zs||[]).filter(z=>rumorAt(z));return rz.length?`<tr><td class="c">해적 소문</td><td class="r">${rz.map(z=>`${ZD[z].n}: ${EK[rumorAt(z).k].n}`).join(' · ')}</td></tr>`:''})()}</table>
   ${portInfoHtml(port)}`,
   [[G.docked?(o.go?'출항':'이 항로로 정한다'):'출발',()=>{closeModal();G.path=path;G.dest=port?port.id:null;G.approachN=0;G.manual=0;G.cf=null;G.anchor=null;G.halfSail=0;G.resume=null;
      G.voy=c.mode==='coast'&&E.ch.wps.length?{dest:port?port.id:null,tx,ty,wps:E.ch.wps.map(w=>({id:w.id,rem:w.rem})),stop:{},dpt:E.ch.dpt}:null;
      if(G.docked){if(o.go){depart(PD[G.docked]);return}bottomSea();return}
      chartOpen=false;paused=false;addLog(`${port?J(port.n,'으로','로'):'정한 바다로'} 향한다. (${CMODE[c.mode]} · ${POL[c.pol].n})`,false);bottomSea()}],['취소',closeModal]]);
  $('mbody').querySelectorAll('[data-mode],[data-pol]').forEach(b=>b.onclick=()=>{if(b.dataset.mode)G.cmd.mode=b.dataset.mode;else G.cmd.pol=b.dataset.pol;cmdDialog(port,tx,ty,o)});
}
// 항구에서 해도 보기
let portChart=null;
function openPortChart(p){portChart=p;chartOpen=true;if(peopleKnow())refreshChart();ccam.x=G.est.x-320/czoom;ccam.y=G.est.y-180/czoom;$('port').style.display='none';$('map').style.display='block';bottomSea()}
function closePortChart(){const p=portChart;portChart=null;chartOpen=false;$('map').style.display='none';showPort(p)}
addEventListener('keydown',e=>{if(mode!=='sea'||modalOpen()||e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();
  if(k===' '){e.preventDefault();if(!chartOpen)setSail(paused);return}
  if(k==='m'){chartOpen?(chartOpen=false,bottomSea()):openChart();return}
  if(chartOpen||G.docked)return;
  if(k===','||k==='<'){keys.a=1;e.preventDefault();return}if(k==='.'||k==='>'){keys.d=1;e.preventDefault();return}
  if(DIRKEY[k]){e.preventDefault();if(e.repeat)return;held.add(k);let x=0,y=0;for(const h of held){x+=DIRKEY[h][0];y+=DIRKEY[h][1]}if(x||y)setHeading(bearOf(x,y));return}
  if(k in DIAG&&!e.ctrlKey&&!e.metaKey){e.preventDefault();setHeading(DIAG[k]*Math.PI/4)}});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();held.delete(k);if(k===','||k==='<')keys.a=0;if(k==='.'||k==='>')keys.d=0});
addEventListener('blur',()=>{keys.a=keys.d=0;turnBtn=0;held.clear()});

// ===== 항해 시뮬레이션 =====
let last=performance.now();
function loop(t){
  const dt=Math.min(.1,(t-last)/1000);last=t;
  steerFrame(dt);if(G&&G.tow&&mode==='sea'&&!stopped())G.tow=0;if(G)towBox();
  if(mode==='sea'&&!paused&&!chartOpen&&!modalOpen()&&!G.docked&&G.fleet.length){updPX();const f=fleet();sail(dt*(G.anchor?.6:clamp(55/(PX*4*f.spd),.012,.3))*effSpeed()*(cargoUsed()>f.cap?.8:1));if(G.threat&&!paused&&!modalOpen())threatStep(dt*(G.anchor?.6:clamp(55/(PX*4*f.spd),.012,.3))*effSpeed())}
  if(mode==='sea'||portChart)draw(t);
  requestAnimationFrame(loop);
}
let dayAcc=0,sightAcc=0,wakeAcc=0;
function shipSpeed(dir,base){
  const sh=fleet(),w=wind(G.day,base),cs=G.crewSk??30;const dot=dir[0]*w.x+dir[1]*w.y;const up=Math.min(.95,sh.up+.07+.02*roleSk('nav')+.001*cs);let wf=w.x||w.y?(dot>=0?1+.55*dot:1+dot*(1.05-up)):.8;wf=Math.max(.2,wf);
  const lat=t2ll(G.pos.x,G.pos.y).lat;if(lat<-2)wf=1+(wf-1)*.4;
  const cf=G.crew>=sh.cmin?1:.35+.65*G.crew/sh.cmin;const hf=.6+.4*sh.hull/sh.hullMax;
  const mf=(G.prov<=0||G.water<=0?.7:1)*((G.morale??60)<40?.85:1);
  return 4*sh.spd*wf*cf*hf*mf*(.92+.0016*cs);
}
function sail(days){
  if(!G.fleet.length)return;
  if(G.anchor){dayAcc+=days;while(dayAcc>=1){dayAcc-=1;dailyTick(true);if(mode!=='sea'||!G.anchor)return;if(anchorDone())return;if(modalOpen())return}return}
  let rem=days;const auto=G.path.length>0;
  while(rem>1e-6){
    let dir,d=1e9;
    if(G.path.length){const b=G.path[0];const dx=b[0]-G.est.x,dy=b[1]-G.est.y;d=Math.hypot(dx,dy);
      if(G._wpRef!==b){G._wpRef=b;G._wpBest=d;G._wpT=0}else if(d<G._wpBest-.05){G._wpBest=d;G._wpT=0}
      if(d<.08||(d<.35&&landAtPos(b[0]+G.pos.x-G.est.x,b[1]+G.pos.y-G.est.y))||(G._wpT>1.2&&(G.path.length>1||d<1))||G._wpT>3){G.path.shift();G._wpRef=null;if(!G.path.length)break;continue}
      dir=[dx/d,dy/d];const want=bearOf(dir[0],dir[1]);const dl=wrapA(want-(G.bear||0));G.bear=Math.abs(dl)<.15?want:wrapA((G.bear||0)+Math.sign(dl)*.15)}
    else if(auto)break;
    else{if(G.cf){cfSteer(.008);if(!G.cf&&paused)return}dir=[Math.sin(G.bear||0),-Math.cos(G.bear||0)]}
    if(G.path.length){dir=[Math.sin(G.bear),-Math.cos(G.bear)];const a=avoidDir(dir);
      if(!a){const ob=openSeaBearing();G.bear=ob;dir=[Math.sin(ob),-Math.cos(ob)];G._wpT=(G._wpT||0)+.3;if(G.flags.boxDay!==G.day){G.flags.boxDay=G.day;addLog('사방이 막혀 일단 트인 바다 쪽으로 배를 돌렸다.',false)}}
      else if(a!==dir){dir=a;G.bear=bearOf(a[0],a[1]);if(G.flags.avoidDay!==G.day){G.flags.avoidDay=G.day;addLog('앞이 육지라 해안을 따라 돌아간다.',false)}}}
    const cmd=cmdOn();const v=shipSpeed(dir)*(cmd?pol().spd:1)*(G.halfSail&&!G.path.length?.5:1)*(cmd&&G.cmd.mode==='open'&&G._ocr>0?1.1:1)*(flagTr()==='coastal'&&!G._ocr?1.1:1);const dt=Math.min(rem,.008,d/v);
    const cur=currentAt(G.pos.x,G.pos.y),pl=pilotHere();
    // 실제 뱃길은 조타 오차(키잡이의 버릇·바람에 밀림)만큼 의도와 어긋난다
    const hb=G.hb||0,ch=Math.cos(hb),shb=Math.sin(hb),tx=dir[0]*ch-dir[1]*shb,ty=dir[0]*shb+dir[1]*ch;
    const mx=tx*v*dt+(cur.x+G.drift[0])*dt,my=ty*v*dt+(cur.y+G.drift[1])*dt;
    let nx=G.pos.x+mx,ny=G.pos.y+my;
    // 키잡이가 눈앞의 육지는 피한다 (짙은 안개 속에서는 놓칠 수 있다)
    if((G.path.length||G.cf)&&landAtPos(nx,ny)&&!(G.wx==='fog'&&Math.random()<.02)){let ok=false;const ax=G.pos.x+tx*v*dt,ay=G.pos.y+ty*v*dt;if(!landAtPos(ax,ay)){nx=ax;ny=ay;ok=true}
      else{const b0=bearOf(tx,ty);for(let k=1;k<=8&&!ok;k++)for(const sg of[1,-1]){const a=b0+sg*k*Math.PI/8,bx=G.pos.x+Math.sin(a)*v*dt,by=G.pos.y-Math.cos(a)*v*dt;if(!landAtPos(bx,by)){nx=bx;ny=by;ok=true;if(G.cf)G.bear=a;break}}}}
    // 좌초?
    if(landAtPos(nx,ny)){if(nearAnyPort(1.2)){ // 항구 근처: 좌초 없이 해안에 걸려 미끄러진다
        if(!landAtPos(nx,G.pos.y)){ny=G.pos.y}else if(!landAtPos(G.pos.x,ny)){nx=G.pos.x}else{nx=G.pos.x;ny=G.pos.y}
        if(G.flags.bumpDay!==G.day){G.flags.bumpDay=G.day;addLog('얕은 물이다. 키를 돌려 빠져나가자.')}
        const np=nearPort();if(np&&G.dest===np.id){tryDock(np);return}}
      else{markHaz(nx,ny,false);ground(false);return}}
    if(reefAt(nx,ny)){if(pl&&Math.random()<(pilotStrong()>=1?.995:.85)){if(!G.flags.reefDodge||G.day-G.flags.reefDodge>3){G.flags.reefDodge=G.day;addLog(`안내인이 암초를 보고 키를 돌렸다.`)}}else{markHaz(nx,ny,true);ground(true);return}}
    G.pos.x=nx;G.pos.y=ny;
    // 추정 위치: 안내인은 해류를 알고, 항해사는 솜씨만큼 해류를 어림한다
    // 해안을 끼고 가면 뭍을 보며 흘러가는 정도를 어림할 수 있다
    let kc=pl?1:Math.min(.6,.15*roleSk('nav'));if(cmd&&G.cmd.mode==='coast'&&G.day-(G.flags.lastLand??-1e9)<=1)kc=Math.max(kc,.75);
    G.est.x+=dir[0]*v*dt+(cur.x*kc+(pl?G.drift[0]*.8:0))*dt;G.est.y+=dir[1]*v*dt+(cur.y*kc+(pl?G.drift[1]*.8:0))*dt;
    G.err+=(zPrecise()?.7:1)*(.06*v+.35)*dt*(pl?(pilotStrong()>=1?.2:.5):1)*navAcc()*(1-.08*roleSk('nav'))*(cmd?pol().err:1)*({fog:1.5,rain:1.2}[G.wx]||1)*(cmd&&G.cmd.mode==='open'&&G._ocr>0?1+.8*openRisk():1);
    if(G.dest){const q=portTrue(PD[G.dest]);if(Math.hypot(q.x-G.pos.x,q.y-G.pos.y)<=.6){G.pos.x=nx;G.pos.y=ny;tryDock(PD[G.dest]);return}}
    G.dist+=v*dt;rem-=dt;G._wpT=(G._wpT||0)+dt;dayAcc+=dt;sightAcc+=dt;wakeAcc+=dt;
    if(wakeAcc>.03){wakeAcc=0;wake.push([G.pos.x,G.pos.y]);if(wake.length>28)wake.shift()}
    G._lk=(G._lk||0)+dt;if(G._lk>=.03){G._lk=0;if(lookout(dir))return}if(sightAcc>=.2){sightAcc=0;sight();if(voyCheck())return}
    G._pc=(G._pc||0)+dt;if(G._pc>=.25){G._pc=0;if(cmd&&G.path.length&&policyCheck(dir))return}
    while(dayAcc>=1){dayAcc-=1;dailyTick(true);if(modalOpen()||mode!=='sea')return}
  }
  if(auto&&!G.path.length)arrive();
}
// 자동 조타: 앞이 육지면 가장 덜 꺾이는 쪽으로 해안을 따라 돈다
function blockedRay(dx,dy,L){for(let s=.012;s<=L;s+=.012)if(landV(G.pos.x+dx*s,G.pos.y+dy*s))return true;return false}
function avoidDir(dir){const L=.14;if(!blockedRay(dir[0],dir[1],L))return dir;const base=bearOf(dir[0],dir[1]);const sg0=G._avs||1;
  for(let k=1;k<=14;k++)for(const sg of[sg0,-sg0]){const a=base+sg*k*Math.PI/16;const d=[Math.sin(a),-Math.cos(a)];if(!blockedRay(d[0],d[1],L)){G._avs=sg;return d}}return null}
// 출항: 항구 뱃사람이 배를 끌어 항구 어귀까지 내보낸다
function harborExit(p){if(p._ex)return p._ex;const o=portTrue(p),st=.02,N=36;const seen=new Map(),q=[[0,0]];seen.set('0,0',1);let best=null,bs=-1;
  const clear=(x,y)=>{let m=9;for(let a=0;a<8;a++){const t=a/8*Math.PI*2;for(let r=.03;r<=.18;r+=.03)if(landV(x+Math.cos(t)*r,y+Math.sin(t)*r)){m=Math.min(m,r);break}}return m};
  while(q.length){const[i,j]=q.shift();const x=o.x+i*st,y=o.y+j*st;const d=Math.hypot(i,j)*st;if(d>=.3){const c=clear(x,y);const sc=c+Math.min(d,.6)*.1;if(sc>bs){bs=sc;best={x,y}}if(c>=.18&&d>=.35)break}
    if(d>.7)continue;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const k=(i+a)+','+(j+b);if(seen.has(k))continue;seen.set(k,1);if(!landV(o.x+(i+a)*st,o.y+(j+b)*st))q.push([i+a,j+b])}}
  p._ex=best||o;return p._ex}
// 항로 끝: 항구가 실제로 보이면 그쪽으로 몰고 가서 입항, 안 보이면 선장이 정한다
function arrive(){
  paused=true;
  if(G.dest){const p=PD[G.dest];const q=portTrue(p);const d=Math.hypot(q.x-G.pos.x,q.y-G.pos.y);
    if(d<=.6||(G.approachN>4&&d<1.2)){G.dest=null;tryDock(p);return}
    if(d<=vis()){G.approachN=(G.approachN||0)+1;G.path=[[G.est.x+q.x-G.pos.x,G.est.y+q.y-G.pos.y]];paused=false;
      if(G.approachN===1)addLog(`망루: "${J(p.n,'이','가')} 보입니다!" 항구 쪽으로 배를 몬다.`);bottomSea();return}
    G.dest=null;G.manual=1;bottomSea();lostPort(p);return}
  if(!G.manual)addLog('정한 곳에 이르렀다. 돛을 내렸다.');G.manual=1;bottomSea();
}
function lostPort(p){paused=true;const opts=[];
  if(G.flags.landVis){const ls=landSide();const L=['해안 따라 찾기 (육지를 좌현에)',()=>{G.cf={side:-1,t:p.id};G.manual=1;paused=false}],R=['해안 따라 찾기 (육지를 우현에)',()=>{G.cf={side:1,t:p.id};G.manual=1;paused=false}];opts.push(...(ls>0?[R,L]:[L,R]))}
  if(G.wx!=='fog')opts.push(['하루 기다려 정오 관측',()=>anchorAt('noon',1,p.id)]);
  opts.push(['직접 지휘',()=>{G.manual=1;paused=true}]);
  askDecision('항구가 보이지 않는다',`<p>해도상으로는 이 근처가 ${esc(p.n)}인데, 망루에서 항구가 보이지 않는다.</p><p class="d">위치 오차 ±${Math.round(Math.max(.15,G.err)*KM)}km · 지금 시야 약 ${Math.round(vis()*KM)}km${G.flags.landVis?' · 해안이 보인다':' · 해안이 보이지 않는다'}</p>`,opts)}
// 가장 가까운 육지가 어느 뱃전 쪽인가 (+1 우현, -1 좌현)
function landSide(){let best=0,bd=99;for(let a=0;a<36;a++){const t=a/36*Math.PI*2;for(let s=.03;s<=1.5;s+=.03)if(landV(G.pos.x+Math.sin(t)*s,G.pos.y-Math.cos(t)*s)){if(s<bd){bd=s;best=t}break}}return wrapA(best-(G.bear||0))>=0?1:-1}
function askDecision(t,html,opts){paused=paused||false;showModal(t,html,opts.map(([l,fn])=>[l,()=>{closeModal();fn();bottomSea()}]))}
// --- 명령 항해: 방침·결정 순간·닻 ---
const POL={safe:{n:'안전 우선',spd:.9,err:.8,storm:.8,hb:.85},norm:{n:'보통',spd:1,err:1,storm:1,hb:1},rush:{n:'서두름',spd:1.12,err:1.25,storm:1.2,hb:1.3}};
const CMODE={coast:'섬·해안 따라가기',open:'먼바다 가로지르기'};
const pol=()=>POL[(G.cmd&&G.cmd.pol)||'norm'];
const cmdOn=()=>G.path.length>0&&!G.manual;
function headwind(dir){const w=wind(G.day);return dir[0]*w.x+dir[1]*w.y<-.42}
// 앞으로 갈 큰 방향 (경유점 몇 개 앞, 대략 3칸 이상)
function aheadDir(){let a=[G.est.x,G.est.y],L=0,b=null;for(const q of G.path){L+=Math.hypot(q[0]-a[0],q[1]-a[1]);a=q;b=q;if(L>=3)break}if(!b)return null;const dx=b[0]-G.est.x,dy=b[1]-G.est.y,d=Math.hypot(dx,dy)||1;return[dx/d,dy/d]}
function anchorAt(why,days,then){G.anchor={why,until:G.day+days,from:G.day,then:then||null};paused=false;bottomSea()}
function anchorDone(){const a=G.anchor;let ok=G.day>=a.until;
  if(a.why==='wind'){const ad=aheadDir();if(!ad||!headwind(ad))ok=true}
  if(a.why==='fog'&&G.wx!=='fog')ok=true;
  if(!ok)return false;
  G.anchor=null;G.flags.hwDone=G.day;G.flags.fogDone=G.day;
  if(a.then&&PD[a.then]){const q=chartPortPos(PD[a.then]);if(routeTo(q.x,q.y)){G.dest=a.then;G.manual=0}}
  addLog(a.why==='wind'?`${G.day-a.from}일을 기다렸다. 닻을 올리고 다시 나아간다.`:a.why==='fog'?'안개가 걷혔다. 닻을 올린다.':'정오에 해 높이를 재고 위치를 바로잡았다. 다시 나아간다.');bottomSea();return true}
function policyCheck(dir){
  const pk=G.cmd.pol;
  if(G.wx==='fog'&&pk==='safe'&&G.day-(G.flags.fogDone??-1e9)>=3){anchorAt('fog',4);addLog('짙은 안개다. 닻을 내리고 안개가 걷히길 기다린다.');return true}
  const ad=aheadDir()||dir;
  if(headwind(ad)&&nearCoast(1.6)&&G.day-(G.flags.hwDone??-1e9)>=6){
    if(pk==='safe'){anchorAt('wind',8);addLog('역풍이 거세다. 섬 그늘에 닻을 내리고 바람이 바뀌길 기다린다.');return true}
    if(pk==='norm'&&G.day-(G.flags.hwAsk??-1e9)>=6){G.flags.hwAsk=G.day;const b=roleP('boat');
      askDecision('역풍',`<p>${b?esc(b.n):'갑판장'}: "역풍이 거셉니다. 가까운 해안에 닻을 내리고 바람을 기다릴까요?"</p><p class="d">기다리면 날짜는 가지만 배는 제자리다. 그대로 나아가면 지그재그로 느리게 거슬러 오른다.</p>`,
        [['바람을 기다린다',()=>{anchorAt('wind',8);addLog('닻을 내리고 바람을 기다린다.',false)}],['그대로 나아간다',()=>{G.flags.hwDone=G.day}]]);return true}}
  if(waterDays()<=3&&waterDays()<waterCap()/waterRate()*.5&&nearCoast(1.6)&&G.day-(G.flags.wAsk??-1e9)>=3){G.flags.wAsk=G.day;
    if(pk==='safe'){waterStop();return true}
    askDecision('물이 모자라다',`<p>물이 ${waterDays()}일 치밖에 남지 않았다. 가까운 해안에 들르면 하루이틀 걸려 물을 길을 수 있다.</p>`,[['해안에 들러 물을 긷는다',()=>waterStop()],['그냥 간다',()=>{}]]);return true}
  if(G.dest&&G.err>2.2&&G.wx!=='fog'&&G.day-(G.flags.dAsk??-1e9)>=8){G.flags.dAsk=G.day;const nv=roleP('nav');
    askDecision('위치가 불확실하다',`<p>${nv?`${esc(nv.n)}: "지금 위치를 확신할 수 없습니다. 오차가 ±${Math.round(G.err*KM)}km는 됩니다."`:`항해사가 없어 지금 어디쯤인지 가늠하기 어렵다. (오차 ±${Math.round(G.err*KM)}km)`}</p><p class="d">하루 멈추고 정오에 해 높이를 재면 남북 위치를 바로잡을 수 있다.</p>`,
      [['하루 멈추고 정오 관측',()=>anchorAt('noon',1,G.dest)],['그대로 간다',()=>{}]]);return true}
  return false}
// 명령 항해 중 가까운 해안에 들러 물 긷기 (해안이 멀면 이틀)
function waterStop(){const cap=waterCap(),room=Math.floor((fleet().cap-cargoUsed())/WATERW);const add=Math.max(0,Math.min(cap-G.water,room));
  const days=nearCoast(.25)?1:2;for(let i=0;i<days;i++)dailyTick(false);G.water+=add;G.morale=Math.min(100,(G.morale||60)+5);
  addLog(add>0?`가까운 해안에 들러 ${days}일 동안 물을 길었다. (물 +${Math.floor(add/waterRate())}일치)`:'해안에 들렀지만 물을 더 실을 자리가 없다.');topBar();paused=false}
// --- 해안 따라가기: 육지를 한쪽 뱃전에 두고 일정 거리를 지킨다 ---
function cfSteer(dt){const s=G.cf.side,b=G.bear||0,D=.3;
  const ray=(a,L)=>{for(let k=.02;k<=L;k+=.02)if(landV(G.pos.x+Math.sin(a)*k,G.pos.y-Math.cos(a)*k))return k;return 99};
  const f=ray(b,D*1.4),sf=ray(b+s*Math.PI/4,D*1.6),sd=ray(b+s*Math.PI/2,D*3);
  let t=0;if(f<D*1.4||sf<D*.9)t=-s;else if(sd>D*2.6&&sf>D*2.4)t=s*.7;
  if(f>90&&sf>90&&sd>90){G.cf.lost=(G.cf.lost||0)+dt;if(G.cf.lost>.6){G.cf=null;paused=true;addLog('해안을 놓쳤다. 해안 따라가기를 멈추고 돛을 내렸다.');bottomSea();return}}else G.cf.lost=0;
  G.bear=wrapA(b+t*dt*12*fleet().turn)}
// 망루: 앞에 육지나 암초가 보이면 멈춘다
const nearAnyPort=(r)=>PORTS.some(p=>{const q=portTrue(p);return Math.hypot(q.x-G.pos.x,q.y-G.pos.y)<=r});
function lookout(dir){
  if(nearAnyPort(1))return false;
  const V=vis();const pl=pilotHere();const notice={clear:.9,cloudy:.85,rain:.6,fog:.4}[G.wx||'clear']+(pl?.08:0)+.03*roleSk('obs');
  const wp=G.path[0];const L=Math.min(V*.7,1.6,wp?Math.hypot(wp[0]-G.est.x,wp[1]-G.est.y)+.25:9);
  const cu=currentAt(G.pos.x,G.pos.y),vv=shipSpeed(dir);const mvx=dir[0]*vv+cu.x+G.drift[0],mvy=dir[1]*vv+cu.y+G.drift[1],mm=Math.hypot(mvx,mvy)||1;
  // 암초: 보이면 멈춘다 (안내인이 있으면 피해 간다)
  if(!pl)for(const[rx,ry,LL]of[[dir[0],dir[1],L],[mvx/mm,mvy/mm,Math.min(L,.8)]])for(let s=.01;s<=Math.min(LL,V*.6);s+=Math.max(.008,LL/30)){const x=G.pos.x+rx*s,y=G.pos.y+ry*s;
    if(!reefAt(x,y))continue;if(Math.random()>notice)return false;markHaz(x,y,true);
    if(G.path.length&&G.dest){const e=G.path[G.path.length-1],dest=G.dest;if(routeTo(e[0],e[1],false)&&los([G.est.x,G.est.y],G.path[0])){G.dest=dest;addLog('망루: "앞에 암초가 있습니다!" 해도에 적고 돌아가는 항로를 잡았다.',false);return false}G.dest=dest}
    paused=true;G.path=[];G.dest=null;G.cf=null;addLog('망루: "앞에 하얀 파도가 부서집니다. 암초입니다!" 배를 멈췄다.');bottomSea();return true}
  // 손으로 몰 때 앞쪽 육지: 멀면 경고하고 돛을 줄이고, 바로 앞일 때만 멈춘다
  if(!G.path.length){let ls=null;const LL=Math.min(V*.7,1.6);for(let s=.01;s<=LL;s+=Math.max(.008,LL/40))if(landAtPos(G.pos.x+dir[0]*s,G.pos.y+dir[1]*s)){ls=s;break}
    if(ls!=null){if(G.cf&&ls<.12){G.bear=wrapA((G.bear||0)-G.cf.side*Math.PI/3);return false}
      if(ls<.2){paused=true;G.halfSail=0;G.cf=null;addLog('망루: "바로 앞이 육지입니다!" 배를 멈췄다. 키를 돌리자.');bottomSea();return true}
      if(!G.cf){const w=G.lw;if((!w||Math.abs(wrapA((G.bear||0)-w.b))>.7||ls<w.d*.5)&&Math.random()<=notice){G.lw={b:G.bear||0,d:ls};markHaz(G.pos.x+dir[0]*ls,G.pos.y+dir[1]*ls,false);
        if(!G.halfSail){G.halfSail=1;addLog(`망루: "앞쪽 약 ${Math.round(ls*KM)}km에 육지가 보입니다!" 돛을 반으로 줄였다.`);bottomSea()}else addLog(`망루: "육지가 가까워집니다. 약 ${Math.round(ls*KM)}km!"`)}}}
    else if(G.halfSail){G.halfSail=0;addLog('앞이 트였다. 돛을 다시 올렸다.',false);bottomSea()}}
  return false}
// 눈에 보이는 것으로 위치를 바로잡고 해도를 고친다
function sight(){
  {const nc=nearCoast(.25);if(nc!==G._nc){G._nc=nc;if(mode==='sea'&&!modalOpen())bottomSea()}}
  const V=vis(),P=G.pos;let coast=false;
  for(let a=0;a<24;a++){const t=a/24*Math.PI*2;for(let s=V/10;s<=V;s+=V/10){const x=P.x+Math.cos(t)*s,y=P.y+Math.sin(t)*s;if(landAtPos(x,y)){coast=true;markHaz(x,y,false);break}}}
  if(coast&&!G.flags.landVis){let best=null,bd=99;for(let a=0;a<36;a++){const t=a/36*Math.PI*2;for(let s=V/12;s<=V;s+=V/12)if(landAtPos(P.x+Math.sin(t)*s,P.y-Math.cos(t)*s)){if(s<bd){bd=s;best=t}break}}
    if(best!=null)addLog(`망루: "${relWord(wrapA(best-(G.bear||0)))}에 육지가 보입니다!" (약 ${Math.round(bd*KM)}km)`)}
  if(!coast){let fb=null,fd=99;for(let a=0;a<24;a++){const t=a/24*Math.PI*2;for(let s=V;s<=V*2.6;s+=V*.15){const x=P.x+Math.sin(t)*s,y=P.y-Math.cos(t)*s,fx=Math.floor(x*FS),fy=Math.floor(y*FS);if(isLandF(fx,fy)&&ELEV[fy*FW+fx]>.55){if(s<fd){fd=s;fb=t}break}}}
    if(fb!=null&&!G.flags.farSeen){G.flags.farSeen=1;addLog(`망루: "${relWord(wrapA(fb-(G.bear||0)))} 멀리 높은 산이 보입니다." (약 ${Math.round(fd*KM)}km)`)}if(fb==null)G.flags.farSeen=0}else G.flags.farSeen=1;
  if(!!G.flags.landVis!==coast&&!G.path.length){G.flags.landVis=coast;if(mode==='sea'&&!modalOpen())bottomSea()}
  G.flags.landVis=coast;if(coast)G.flags.lastLand=G.day;
  // 랜드마크
  for(const[n,la,lo]of LANDMARKS){const q=ll2t(la,lo);if(Math.hypot(q.x-P.x,q.y-P.y)>V*.9*(1+.1*roleSk('sur')))continue;
    const off=Math.hypot(G.est.x-P.x,G.est.y-P.y);G.est={x:P.x,y:P.y};G.err=.05;
    if(!G.lmSeen[n]){G.lmSeen[n]=1;addLog(`${J(n,'을','를')} 확인했다. ${off>.8?`추정 위치가 ${Math.round(off*KM/3.9)}리나 어긋나 있었다. `:''}위치를 바로잡았다.`)}
    else if(off>.8)addLog(`${J(n,'을','를')} 보고 위치를 바로잡았다. (${Math.round(off*KM/3.9)}리 어긋나 있었다)`,false);break}
  // 항구 발견
  for(const p of PORTS){const q=portTrue(p);if(Math.hypot(q.x-P.x,q.y-P.y)>V)continue;const rw=relWord(wrapA(bearOf(q.x-P.x,q.y-P.y)-(G.bear||0)));if(!G.portExact[p.id]&&!G.visited[p.id]){G.portExact[p.id]=1;G.rumored[p.id]=1;addLog(`망루: "${rw}에 항구가 보입니다!" ${p.n}이다. 해도에 정확한 위치를 적었다.`)}else if(!G.flags['pv_'+p.id]){addLog(`망루: "${rw}에 ${J(p.n,'이','가')} 보입니다!"`)}G.flags['pv_'+p.id]=1;
    if(G.cf&&G.cf.t===p.id&&!G.path.length){G.cf=null;G.dest=p.id;G.path=[[G.est.x+q.x-P.x,G.est.y+q.y-P.y]];G.approachN=1;G.manual=0;addLog(`${J(p.n,'을','를')} 찾았다! 항구 쪽으로 배를 몬다.`);bottomSea()}}
  for(const p of PORTS){const q=portTrue(p);if(Math.hypot(q.x-P.x,q.y-P.y)>V)G.flags['pv_'+p.id]=0}
  if(coast){const off=Math.hypot(G.est.x-P.x,G.est.y-P.y);G.est.x+=(P.x-G.est.x)*.6;G.est.y+=(P.y-G.est.y)*.6;G.err=Math.max(.05,G.err*.6);
    const r=survey(P.x,P.y,V*.9*(1+.15*roleSk('sur')));if(r.miss>=4&&G.flags.fixDay!==G.day){G.flags.fixDay=G.day;const z=zoneAt(P.x,P.y);if(r.off>1.2)addLog(`${z?z.n+'의 ':''}해안이 해도와 약 ${Math.round(r.off*KM/3.9)}리 어긋나 있다. 본 것을 해도에 적어 둔다.`);else addLog('해도와 다른 해안선을 보고 해도에 적어 두었다.',false)}
    if(off>1.5&&!G.flags.offWarned){G.flags.offWarned=1;addLog(`해안을 보니 추정 위치와 실제가 ${Math.round(off*KM/3.9)}리나 달랐다. 해류에 밀린 것 같다.`)}}
  else{survey(P.x,P.y,Math.min(V,2)*.7);G.flags.offWarned=0}
  if(!G.manual&&G.path.length&&!(G.day-(G.flags.replanDay??-9)<2)&&G.path.some((b,i)=>{const a=i?G.path[i-1]:[G.est.x,G.est.y];return!inChan(a[0],a[1])&&!inChan(b[0],b[1])&&!los(a,b)})){const e=G.path[G.path.length-1];const dest=G.dest;const keep=G.path.slice();if(routeTo(e[0],e[1],false)){const o=keep[0],n0=G.path[0];if(o&&n0&&G._wpRef===o&&Math.hypot(n0[0]-o[0],n0[1]-o[1])<.4)G._wpRef=n0;if(G.flags.replanDay!==G.day){G.flags.replanDay=G.day;addLog('고친 해도에 맞춰 항로를 다시 짰다.',false)}}else{G.path=keep;if(G.flags.replanFail!==G.day){G.flags.replanFail=G.day;addLog('고친 해도로는 길이 잘 보이지 않는다. 일단 하던 대로 해안을 피해 간다.',false)}}G.dest=dest}
}
function ground(reef){
  const f=fleet();const dmg=Math.round(f.hullMax*(.06+Math.random()*.12));const sunk=hurtFleet(dmg);
  G.path=[];G.dest=null;paused=true;G.tow=1;
  // 바다 쪽으로 물러난다
  for(let k=0;k<60;k++){const a=Math.random()*6.28,r=.02+k*.006;const x=G.pos.x+Math.cos(a)*r,y=G.pos.y+Math.sin(a)*r;if(!landAtPos(x,y)&&!reefAt(x,y)){G.pos={x,y};break}}
  if(!G.fleet.length)return shipwreck();
  const days=1+(Math.random()*3|0);for(let i=0;i<days;i++)dailyTick(false);
  const z=zoneAt(G.pos.x,G.pos.y);const where=reef?(REEFS.find(q=>inB(t2ll(G.pos.x,G.pos.y).lat,t2ll(G.pos.x,G.pos.y).lon,q))?.n||'이름 모를 암초'):(z?z.n:'이름 모를 해안');
  addLog(`${reef?'암초':'얕은 해안'}에 좌초했다! (${where}) 선체 손상 ${dmg}, ${days}일을 허비했다.`);
  survey(G.pos.x,G.pos.y,1.5);
  msg('좌초!',`${reef?'배 밑에서 끔찍한 소리가 났다. 암초에 걸렸다!':'해도를 믿고 나아가다 얕은 바다에 얹혔다!'}\n\n선체 손상 ${dmg}, 배를 빼내느라 ${days}일을 허비했다.${sinkText(sunk)}\n\n${pilotHere()?'':'이 해역의 수로 안내인이 있었다면 피할 수 있었을지도 모른다.'}`);
}
// --- 의뢰 표시 ---
const ctLeft=c=>c.due-G.day;
const ctCol=d=>d<=10?'#ff5555':d<=30?'#ffff55':'#ffffff';
const ctCls=d=>d<=10?'r':d<=30?'y':'';
function ctState(c){const h=G.cargo[c.g]||0;return h>=c.q?'✓준비됨':`${h}/${c.q}상자`}
function ctLine(c){return`${GD[c.g].n} ${c.q} → ${PD[c.to].n} · ${ctLeft(c)}일 남음 · ${ctState(c)}`}
const PIRBOX=[[35,38.2,-1,11.5],[35.5,40.8,22.5,28],[38,41.5,0,5],[30,34,10,16]];
function inBox(lat,lon,a,b,c,d){return lat>=a&&lat<=b&&lon>=c&&lon<=d}
function dailyTick(atSea){
  G.day++;rollWind();cargoDecay();if(atSea)G.seaD=(G.seaD||0)+1;
  if(atSea!==null){
    applySeen();
    dailySupply();
    for(const sh of G.fleet){sh.wa=(sh.wa||0)+hullMax(sh)*.0015*(trOf(sh)==='teak'?.5:1);if(sh.wa>=1){const k=Math.floor(sh.wa);sh.wa-=k;sh.hull=Math.max(1,sh.hull-k)}}
    // 날씨 · 표류 · 정오 관측
    rollWeather();G.drift=[(Math.random()-.5)*.5,(Math.random()-.5)*.5];
    {const z=zoneAt(G.pos.x,G.pos.y);if(z){G.zexp=G.zexp||{};const e=(G.zexp[z.id]||0)+1;G.zexp[z.id]=e;if(e===10)addLog(`${z.n}: 몇 번 다녀 보니 이 바다가 눈에 익기 시작했다.`);if(e===40)addLog(`${z.n}: 이제 이 바다는 손바닥 보듯 훤하다.`)}}
    {const cmd=cmdOn(),sd=Math.max(.015,.09-.014*roleSk('nav')-.0004*(G.crewSk??30))*(cmd?pol().hb:1);G.hb=(Math.random()+Math.random()+Math.random()-1.5)*sd*1.6;
     if(!G.anchor)G.crewSk=Math.min(100,(G.crewSk??30)+.2*(cmd&&G.cmd.pol==='rush'?1.3:1));if(cmd&&G.cmd.pol==='rush')G.morale=Math.max(0,(G.morale??60)-.3)}
    G.track.push([+G.est.x.toFixed(2),+G.est.y.toFixed(2)]);if(G.track.length>400)G.track.shift();
    if(G.wx==='clear'||(G.wx==='cloudy'&&Math.random()<.35)){const lat=t2ll(G.pos.x,G.pos.y).lat;const before=G.est.y;G.est.y=G.pos.y+(Math.random()-.5)*.25*navAcc()*(G.equip&&G.equip.astro?.5:1);G.err=Math.max(.05,G.err*.85);
      if(Math.abs(before-G.est.y)>.8)addLog(`정오 관측: ${fmtLat(lat)}. 추정보다 ${G.est.y<before?'북':'남'}쪽에 있었다.`,false);else if(G.day%5===0)addLog(`정오 관측: ${fmtLat(lat)}.`,false)}
  }
  if(G.day%2===0)for(const p of PORTS){const m=G.market[p.id];for(const g of GOODS){const s=s0(p,g.id);m[g.id]+=(s-m[g.id])*.05}}
  for(const c of G.contracts){const d=ctLeft(c);if(d===30||d===10)addLog(`의뢰 기한 ${d}일 남음: ${ctLine(c)}`);
    if(!c.late&&G.day>c.due){c.late=1;G.fame=Math.max(0,G.fame-15);const t=`${PD[c.to].n}에 ${GD[c.g].n} ${c.q}상자를 기한 안에 납품하지 못했다. (명성 -15)`;addNews('의뢰 실패',t);msg('의뢰 실패',t)}}
  G.contracts=G.contracts.filter(c=>!c.late);svDaily();paxDaily();msDaily();
  if(dDate(G.day).getUTCDate()===1)monthly();
  for(const ev of EVENTS){if(G.fired[ev.id])continue;if(G.day>=dayNum(...ev.d)){G.fired[ev.id]=G.day;ev.fx&&ev.fx(G);if(ev.fxr)for(const c in ev.fxr)G.rateBase[c]*=ev.fxr[c];if(ev.end){endGame();return}}}
  if(atSea&&flagTr()==='mixed'&&(G.morale??60)<70)G.morale=(G.morale??60)+.15;
  if(atSea){roleXp('nav',openOn()?1.4:1);roleXp('obs',.8);roleXp('boat',.6);roleXp('gun',.25);roleXp('med',.3)}
  if(atSea&&!modalOpen()){
    const {lat,lon}=t2ll(G.pos.x,G.pos.y);const m=monthOf(G.day);const np=nearAnyPort(2.5);
    let off=true;for(let a=0;a<12&&off;a++){const t=a/12*Math.PI*2;for(let r=.2;r<=1.2;r+=.2){const fx=Math.floor((G.pos.x+Math.cos(t)*r)*FS),fy=Math.floor((G.pos.y+Math.sin(t)*r)*FS);if(isLandF(fx,fy)){off=false;break}}}
    const fo=fleet().ocean;G._ocr=off?1-fo:0;
    if(off&&fo<.35&&!G.flags.oceanWarn){G.flags.oceanWarn=1;addLog('해안이 멀어졌다. 이 배로 먼 바다는 위험하다…')}if(!off)G.flags.oceanWarn=0;
    let storm=((m>=11||m<=2)?.01:(m===3||m===10)?.005:.002)*(lon<-6?1.4:1)*(1+2*G._ocr);
    if(off&&openOn()){const rk=openRisk();storm*=1+rk;
      if(Math.random()<rk*.03){const c=currentAt(G.pos.x,G.pos.y);G.pos.x+=c.x*1.5+(Math.random()-.5)*.6;G.pos.y+=c.y*1.5+(Math.random()-.5)*.6;G.err+=.8;addLog('먼바다에서 해류에 떠밀려 한참 흘러갔다. 위치를 가늠하기 어렵다.')}
      if(G.day-(G.flags.depDay??G.day)>12&&Math.random()<rk*.04){const l=Math.max(0,Math.min(G.crew-1,1+(Math.random()*2|0)-(roleSk('med')>=3?1:0)));if(l){G.crew-=l;addLog(`긴 원양 항해에 잇몸에서 피가 나는 병이 돌아 선원 ${l}명이 죽었다.`)}}}
    let pir=(PIRBOX.some(q=>inBox(lat,lon,...q))?.014:.003)*(flagTr()==='gundeck'?.6:1);{const zz=zoneAt(G.pos.x,G.pos.y);if(zz&&rumorAt(zz.id))pir*=3;if(zz&&(G.missions||[]).some(m=>m.t==='hunt'&&!m.done&&m.z===zz.id))pir*=3;if((G.missions||[]).some(m=>m.t==='esc'))pir*=1.6;if(G.threat)pir=0;if(G.convoy>G.day)pir*=.3;if(G.flags.hs&&G.flags.hs.djq>G.day&&zz&&['syr','tun','sic'].includes(zz.id))pir*=.3;}
    if(lat>41.8&&lat<43.6&&lon>2.8&&lon<6.6){storm*=2.2;if(G.flags.enshu!==G.day&&!np){G.flags.enshu=G.day;if(Math.random()<.15)addLog('리옹만이다. 미스트랄이 몰아치는 바다라 뱃사람들이 하늘을 살핀다.',false)}}else if(lat>30&&lat<33&&lon>15&&lon<21)storm*=1.5;
    if(np){storm*=.3;pir*=.2}
    const r=Math.random();
    if(r>.995&&!np)castawayEvent();else if(r<storm){stormEvent();G.err+=1.2;addLog('폭풍에 휩쓸려 위치를 가늠하기 어려워졌다.',false)}else if(r<storm+pir){const zz=zoneAt(G.pos.x,G.pos.y),hm=(G.missions||[]).find(m=>m.t==='hunt'&&!m.done&&zz&&m.z===zz.id),ru=zz&&rumorAt(zz.id);spawnThreat(hm?hm.k:ru&&Math.random()<.7?ru.k:null)}else if(!np)zoneEvent();
  }
  topBar();
}
// --- 해역 사건: 해금 바다의 밀무역선, 암초 바다의 난파선 ---
const speaksL=l=>(G.people||[]).some(x=>x.langs&&x.langs.includes(l));
function zoneEvent(){const z=zoneAt(G.pos.x,G.pos.y);if(!z)return;if(histSea(z))return;G.flags.zev=G.flags.zev||{};const since=k=>G.day-(G.flags.zev[k]??-1e9);
  if(['tun','sar','sic'].includes(z.id)&&since('sm')>40&&Math.random()<.035){G.flags.zev.sm=G.day;smuggleEvent(z)}
  else if(['syr','lib','boj'].includes(z.id)&&since('wr')>60&&Math.random()<.025){G.flags.zev.wr=G.day;wreckEvent(z)}
  else if(typeof zoneEvent2==='function')zoneEvent2(z,since)}
function zoneEvent2(z,since){
  if(['tyn','ion','aeg','bal','wmed'].includes(z.id)&&since('wh')>45&&Math.random()<.03){G.flags.zev.wh=G.day;G.morale=Math.min(90,(G.morale??60)+4);roleXp('obs',2);addLog(`${z.n}에서 돌고래 떼가 뱃머리를 따라 뛰어오른다. 선원들이 좋은 징조라며 환호한다. (사기 +4)`)}
  else if(['sic','tyn'].includes(z.id)&&since('vo')>90&&Math.random()<.02){G.flags.zev.vo=G.day;roleXp('obs',1);addLog(`${z.n}: 멀리 화산이 연기를 뿜는다. 뱃사람들은 "지옥의 굴뚝"이라며 성호를 긋는다. 좋은 길잡이 표시이기도 하다.`);G.err=Math.max(0,G.err-.3)}
  else if(['atl','mad','can','boj','mca'].includes(z.id)&&since('pm')>60&&Math.random()<.02){G.flags.zev.pm=G.day;G.err+=.4;addLog(`${z.n}: 해초가 끝없이 떠 있고 낯선 새들이 난다. 해도에 없는 바다다.`)}}
function maoEvent(){const have=['sulf','katana','copper'].filter(g=>(G.cargo[g]||0)>0);paused=true;
  if(!have.length){showModal('가도의 군선','<p>명나라 장수 모문룡의 군선이 다가와 배를 살핀다. 후금과 싸우는 그는 가도 섬에 진을 치고, 조선과 상인들을 상대로 장사를 벌여 군비를 댄다고 한다.</p><p>"화약이나 칼, 구리를 싣고 오면 값을 후하게 쳐 주겠다"는 말을 남기고 돌아갔다.</p>',[['확인',()=>{closeModal();paused=false}]]);return}
  const g=have[0],q=G.cargo[g],u=Math.round(GD[g].b*1.7),v=u*q;
  showModal('가도의 군선',`<p>명나라 장수 모문룡의 군선이 다가왔다. 후금과 싸우는 그는 가도 섬에 진을 치고 해금령 밖에서 장사를 벌여 군비를 댄다.</p><p>배에 실린 ${esc(GD[g].n)} ${q}상자를 상자당 <span class="y">${fmt(u)}솔도</span>(모두 ${fmt(v)}솔도)에 사겠다고 한다.</p><p class="d">군대와의 거래라 이 바다의 눈길을 끌 수 있다.</p>`,
   [['판다',()=>{G.money.sol+=v;delete G.cargo[g];delete G.cost[g];G.fame+=3;closeModal();addLog(`모문룡의 군선에 ${GD[g].n} ${q}상자를 ${fmt(v)}솔도에 넘겼다.`);topBar();paused=false}],['거절한다',()=>{closeModal();paused=false}]])}
function smuggleEvent(z){const g='coral';const q=2+Math.random()*5|0;
  const u=Math.round(GD[g].b*(.55+Math.random()*.15)),room=Math.floor((fleet().cap-cargoUsed())/GD[g].w),qq=Math.min(q,room);
  paused=true;showModal('산호잡이 배',`<p>${z.n}에서 산호를 건지던 작은 배들이 다가온다. 세금을 내기 전에 몰래 넘기려는 모양이다.</p>
   <p>${esc(GD[g].n)} ${q}상자를 상자당 <span class="y">${fmt(u)}솔도</span>에 넘기겠다고 한다.${qq<q?` <span class="r">(실을 자리는 ${qq}상자뿐)</span>`:''}</p>`,
   [[`${qq}상자 산다 (${fmt(u*qq)}솔도)`,()=>{if(qq<=0)return;if(totalSilver()<u*qq){warn('돈 부족','돈이 모자란다.');return}payBase(u*qq,'sol');closeModal();
      const h=G.cargo[g]||0;G.cost[g]=((G.cost[g]||0)*h+u*qq)/(h+qq);G.cond=G.cond||{};G.cond[g]=h?(condOf(g)*h+qq)/(h+qq):1;G.cargo[g]=h+qq;addLog(`산호잡이 배에서 ${GD[g].n} ${qq}상자를 샀다.`);topBar();
      paused=false},qq<=0],['지나간다',()=>{closeModal();paused=false}]])}
function wreckEvent(z){paused=true;showModal('여울 위의 난파선',`<p>${z.n}의 여울에 걸린 커다란 배의 잔해가 보인다. 선창 일부가 아직 물 위에 남아 있다.</p><p class="d">이틀 동안 작은 배를 내려 짐을 건져 볼 수 있다. 암초 사이라 배가 긁힐 수도 있다.</p>`,
  [['건져 본다 (2일)',()=>{closeModal();for(let i=0;i<2;i++)dailyTick(false);const out=[];const r=Math.random();
     if(r<.45){const v=Math.round(1500+Math.random()*12000);G.money.sol+=v;out.push(`물에 젖은 은화 ${fmt(v)}솔도어치`)}
     if(r>.25){const g=pick(['pepper','cloth','olive','wine','glass'],Math.random),q=5+Math.random()*25|0,room=Math.floor((fleet().cap-cargoUsed())/GD[g].w),qq=Math.min(q,room);if(qq>0){const h=G.cargo[g]||0;G.cost[g]=(G.cost[g]||0)*h/(h+qq);G.cond=G.cond||{};G.cond[g]=h?(condOf(g)*h+qq*.6)/(h+qq):.6;G.cargo[g]=h+qq;out.push(`${GD[g].n} ${qq}상자 (물에 젖음)`)}}
     if(Math.random()<.25){const d=Math.round(fleet().hullMax*(.04+Math.random()*.08));hurtFleet(d);out.push(`암초에 배가 긁혀 선체 -${d}`)}
     roleXp('boat',3);msg('난파선 인양',out.length?`이틀 동안 건져 낸 것:\n${out.join('\n')}`:'썩은 판자와 깨진 그릇뿐이었다.');topBar();paused=false}],['지나간다',()=>{closeModal();paused=false}]])}


// 시대에 따라 커지고 작아지는 항구 (1423 마르세유 약탈)
function applySizes(){PD.marseille.size=G.day>=dayNum(1423,11,20)?.55:.9}
function monthly(){
  applySizes();privMonthly();
  fameCheck();
  yardTick();
  const wage=G.crew*12+aboard().reduce((a,x)=>a+x.wage,0);const paid=payBase(wage,'sol');peopleMonthly(paid,G.flags.starve);G.flags.starve=0;
  if(!paid){const left=Math.round(G.crew*.12);G.crew-=left;G.fame=Math.max(0,G.fame-5);addNews('급료 체불',`급료를 주지 못해 선원 ${left}명이 배를 떠났다.`);if(mode==='sea')msg('급료 체불',`돈이 모자라 급료를 다 치르지 못했다.\n선원 ${left}명이 배를 떠났다.`)}
  updateRates();loanMonthly();outTick();colTick();ventTick();chartCheck();rumorTick();histNews();ordersExpire();
  if(G.nov)for(const k in G.nov)G.nov[k]=Math.min(1,G.nov[k]+.15);
  G.shocks=G.shocks.filter(s=>s.until>G.day);
  if(Math.random()<.55){const TP=PORTS.filter(q=>!q.minor),p=TP[Math.random()*TP.length|0];const gs=Object.keys({...p.prod,...p.dem});const g=gs[Math.random()*gs.length|0];const up=Math.random()<.55;
    const why=up?['흉작','전란 소문','왕실의 대량 주문','상인들의 사재기','큰 상회들의 주문'][Math.random()*5|0]:['풍작','대량 입하','수요 감소','경쟁 상선 도착'][Math.random()*4|0];
    G.shocks.push({p:p.id,g,f:up?1.5+Math.random()*.4:.6+Math.random()*.15,until:G.day+60+Math.random()*90|0,why})}
  // 흉년: 밀을 들여오는 도시에 밀값이 치솟는다
  if(Math.random()<.12){const FC=['genoa','venice','livorno','florence','barcelona','constantinople','ragusa','lisbon','candia','chios','rhodes','naples'].filter(id=>!G.shocks.some(s=>s.p===id&&s.g==='grain'));
    if(FC.length){const id=FC[Math.random()*FC.length|0],p=PD[id];G.shocks.push({p:id,g:'grain',f:2.2+Math.random()*.6,until:G.day+60+Math.random()*60|0,why:'흉년'});addNews(`${p.n}에 흉년`,`${p.n}에 흉년이 들어 밀값이 두세 배로 뛰었다. 시칠리아·풀리아·흑해의 밀을 실어 가면 큰돈이 된다. (두세 달 동안)`)}}
}
function updateRates(){
  const m=monthOf(G.day);G.rateHist.push({...G.rates});if(G.rateHist.length>6)G.rateHist.shift();
  for(const c of ['duc','dir','asp']){G.rateBase[c]+=(1-G.rateBase[c])*.02;
    let season=1;if(c==='duc'&&m>=9&&m<=11)season*=.93;
    const target=G.rateBase[c]*season;G.rates[c]=clamp(G.rates[c]+(target-G.rates[c])*.4+(Math.random()-.5)*.09,.7,1.4)}
}
function addNews(t,x){G.newsLog.unshift({d:G.day,t,x});G.newsLog=G.newsLog.slice(0,60)}

// --- 짐이 상한다: 더운 바다일수록 빨리, 통풍 짐칸과 회계의 관리로 늦출 수 있다 ---
function decayMul(){const lat=Math.abs(t2ll(G.pos.x,G.pos.y).lat);return(lat<12?1.8:lat<22?1.4:1)*(G.equip&&G.equip.vent?.65:1)*(1-.06*roleSk('acct'))*(G.docked?.8:1)}
function cargoDecay(){G.cond=G.cond||{};const k=decayMul();const lost=[];
  for(const g in G.cargo){const r=GD[g].rot||0;if(!r)continue;const c=Math.max(0,condOf(g)-r*k);G.cond[g]=c;
    if(c<.1){const q=Math.max(1,Math.round(G.cargo[g]*.25));G.cargo[g]-=q;lost.push(`${GD[g].n} ${q}상자`);if(G.cargo[g]<=0){delete G.cargo[g];delete G.cost[g]}}}
  if(lost.length)addLog(`짐이 썩어 버렸다: ${lost.join(', ')}`)}
function wetCargo(){let n=0;for(const g in G.cargo){const r=GD[g].rot||0;if(!r)continue;G.cond[g]=Math.max(0,condOf(g)-(r>=.01?.15:.08)*(G.equip&&G.equip.vent?.5:1));n++}return n}
// --- 함대 피해 ---
function hurtFleet(total){ // 피해를 배들에 나눠 준다. 침몰한 배 목록을 돌려준다
  const sunk=[];let left=total,sv=0;const v0=G.fleet.reduce((a,s)=>a+shipStat(s).price,0);
  while(left>0&&G.fleet.length){const s=G.fleet[Math.random()*G.fleet.length|0];const d=Math.min(left,Math.max(1,Math.round(total/G.fleet.length*(.6+Math.random()*.8))));s.hull-=trOf(s)==='bulkhead'?Math.max(1,Math.round(d*.7)):d;left-=d;
    if(s.hull<=0){sunk.push(s.n);sv+=shipStat(s).price;G.fleet.splice(G.fleet.indexOf(s),1)}}
  if(G.loan&&sv>=v0*.4){const o=loanOwed();G.loan=null;G.fame=Math.max(0,G.fame-5);addNews('해상 대부 면제',`배를 잃어 해상 대부 ${fmt(o)}솔도를 갚지 않아도 되게 되었다. 다만 출자자들 사이에 평판이 조금 떨어졌다. (명성 -5)`)}
  if(sunk.length&&G.fleet.length)afterSink();
  return sunk;
}
function afterSink(){ // 남은 배에 다 들어가지 않는 짐과 선원을 잃는다
  const f=fleet();let used=cargoUsed();const lost=[];
  if(used>f.cap){const r=f.cap/used;for(const g in G.cargo){const keep=Math.floor(G.cargo[g]*r);if(keep<G.cargo[g])lost.push(`${GD[g].n} ${G.cargo[g]-keep}`);G.cargo[g]=keep;if(!keep){delete G.cargo[g];delete G.cost[g]}}}
  if(G.crew>f.cmax)G.crew=f.cmax;G.water=Math.min(G.water,f.prov);
  return lost;
}
function sinkText(sunk){return sunk.length?`\n${sunk.map(n=>`'${n}'`).join(', ')}호가 가라앉았다! 실려 있던 짐과 선원 일부를 잃었다.`:''}
// --- 폭풍 ---
function stormEvent(){roleXp('boat',4);roleXp('med',2);
  const f=fleet();const m=monthOf(G.day);const ty=m>=11||m<=2;
  const dmg=Math.round(f.hullMax*(.08+Math.random()*(ty?.3:.18))*(1+2*(G._ocr||0))*(cmdOn()?pol().storm:1)*(1-.002*(G.crewSk??30)));const sunk=hurtFleet(dmg);
  if(!G.fleet.length)return shipwreck();
  G.cond=G.cond||{};const wet=wetCargo();
  let lost=[];if(Math.random()<.5){for(const g in G.cargo){const q=Math.floor(G.cargo[g]*Math.random()*.15);if(q>0){G.cargo[g]-=q;lost.push(`${GD[g].n} ${q}`);if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}}}}
  const cl=Math.random()<.5?Math.round(G.crew*Math.random()*.08*(1-.1*roleSk('med'))*(1-.004*(G.crewSk??30))):0;G.crew-=cl;G.morale=Math.max(0,(G.morale??60)-(ty?7:4));
  const nf=fleet();
  msg(ty?'겨울 폭풍이다!':'폭풍우',`${ty?'하늘이 검게 물들고 사나운 겨울 폭풍이 덮쳐 왔다. 뱃사람들이 겨울 바다에 나서지 않는 까닭이다.':'갑작스런 폭풍우가 몰아쳤다.'}\n\n함대 선체 손상 ${dmg} (남은 내구 ${nf.hull}/${nf.hullMax})${sinkText(sunk)}${cl?`\n선원 ${cl}명이 파도에 휩쓸렸다.`:''}${lost.length?`\n화물을 잃었다: ${lost.join(', ')}`:''}${wet?'\n짐칸에 물이 들어 상하기 쉬운 짐이 젖었다.':''}`);
}
function shipwreck(){
  G.ended=1;Music.stop();
  showModal('난파',`<p class="r">칼비 상회의 배가 모두 파도 속으로 가라앉았다…</p><p>${dateStr(G.day)}, 마테오 칼비의 항해는 여기서 끝났다.</p><p class="d">마지막으로 기록한 항해 일지부터 다시 시작할 수 있습니다.</p>`,
   [['기록에서 다시',()=>{if(load()){closeModal();enterAfterLoad()}else{toTitle()}}],['처음 화면',toTitle]]);
}
// --- 해적 ---
// ===== 수평선의 돛: 해적은 먼저 돛으로 보이고, 다가와서 맞닿으면 해전 =====
function spawnThreat(kind,lvl){if(G.threat)return;const V=vis();const f=fleet();let L=lvl??(Math.random()<.5?0:Math.random()<.7?1:2);if(lvl==null&&f.n>=3&&L<2&&Math.random()<.3)L++;
  const k=kind||pickEnemyKind();for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,r=V*(1.4+Math.random()*.8);const x=G.pos.x+Math.sin(a)*r,y=G.pos.y-Math.cos(a)*r;if(x>0&&y>0&&x<MW&&y<MH&&!isLand(Math.floor(x),Math.floor(y))){G.threat={kind:k,lvl:L,x,y,seen:0,early:0,age:0};return}}}
function threatStep(days){const T=G.threat;if(!T||G.docked)return;T.age+=days;const dx=G.pos.x-T.x,dy=G.pos.y-T.y,d=Math.hypot(dx,dy)||1e-6,V=vis();
  const es=EK[T.kind].ships[T.lvl].reduce((m,id)=>Math.min(m,SHIPS[id].spd),9)*(EK[T.kind].n.includes('말레이')?1.1:1);
  const v=shipSpeed([-dx/d,-dy/d])/Math.max(.3,fleet().spd)*es;const st=Math.min(d,v*days);const nx=T.x+dx/d*st,ny=T.y+dy/d*st;if(!isLand(Math.floor(nx),Math.floor(ny))){T.x=nx;T.y=ny}else{T.x+=dy/d*st*.7;T.y-=dx/d*st*.7}
  const d2=Math.hypot(G.pos.x-T.x,G.pos.y-T.y);
  if(!T.seen&&d2<=V){T.seen=1;T.early=d2>V*.7?1:0;sightModal(T,d2)}
  if(d2<.22){G.threat=null;paused=true;addLog(`${EK[T.kind].n}이(가) 따라붙었다!`);pirateEvent(T.lvl,T.kind,T.seen?(T.early?4:3):2);return}
  if(d2>V*3.2||T.age>4){G.threat=null;if(T.seen)addLog('수상한 돛이 수평선 너머로 사라졌다.')}}
function sightModal(T,d){paused=true;const K=EK[T.kind],dir=dirName(bearOf(T.x-G.pos.x,T.y-G.pos.y)),km=Math.round(d*28);const n=K.ships[T.lvl].length;
  const know=roleSk('obs')>=2||(G.people||[]).some(x=>x.role==='obs');
  showModal('수상한 돛',`<p>${dir} 쪽 수평선에 돛 ${n}개가 보인다. 약 ${km}km. 이쪽으로 뱃머리를 돌리고 있다.</p><p>${know?`망루수가 깃발과 배 모양을 알아보았다: <span class="r">${K.n}</span> (${K.ships[T.lvl].map(id=>SHIPS[id].n).join(', ')})`:'어떤 배인지 아직 알 수 없다.'}</p><p class="d">빠른 배라면 달아날 수 있다. 바람을 거슬러야 하면 따라잡히기 쉽다.${G.path.length?' 달아나거나 맞서면 명령 항해가 풀리고 직접 지휘로 바뀐다.':''}</p>`,
   [['반대쪽으로 달아난다',()=>{closeModal();manualTake();G.manual=1;G.halfSail=0;G.anchor=0;G.targetBear=bearOf(G.pos.x-T.x,G.pos.y-T.y);paused=false;addLog('돛을 모두 올리고 반대쪽으로 달아난다.')}],
    ['맞서러 간다',()=>{closeModal();manualTake();G.manual=1;G.halfSail=0;G.anchor=0;G.targetBear=bearOf(T.x-G.pos.x,T.y-G.pos.y);paused=false}],
    ['그대로 간다',()=>{closeModal();paused=false}]])}
function drawThreat(b){const T=G.threat;if(!T||!T.seen)return;const S=PX/2,dx=T.x-G.pos.x,dy=T.y-G.pos.y;if(Math.hypot(dx,dy)>vis()*1.05)return;
  const x=SHIPX+2*S*(dx*Math.cos(b)+dy*Math.sin(b)),y=SHIPY+2*S*(-dx*Math.sin(b)+dy*Math.cos(b));const n=EK[T.kind].ships[T.lvl].length;
  for(let i=0;i<n;i++){const ox=x+(i-(n-1)/2)*14,oy=y+(i%2)*6;mc.fillStyle='#3a2210';mc.fillRect(ox-5,oy+2,10,4);mc.fillStyle='#c84040';mc.beginPath();mc.moveTo(ox,oy-9);mc.lineTo(ox+5,oy+1);mc.lineTo(ox-4,oy+1);mc.closePath();mc.fill()}
  mc.fillStyle='#ff8080';mc.font='12px Galmuri11, monospace';mc.textAlign='center';mc.fillText('수상한 돛',x,y-13);mc.textAlign='left'}
// ===== 해적 소문 =====
function rumorTick(){G.prum=(G.prum||[]).filter(r=>r.until>G.day);if(G.prum.length>=3||Math.random()<.4)return;const zs=['tun','alg','syr','sic','sar','bal','aeg','dod','cat','lyo','alb','mor'].filter(z=>ZD[z]&&!G.prum.some(r=>r.z===z));if(!zs.length)return;
  const z=pick(zs,Math.random),c=ZD[z];const{lat,lon}={lat:(c.lat0+c.lat1)/2,lon:(c.lon0+c.lon1)/2};const sv=G.pos;G.pos=ll2t(lat,lon);const k=pickEnemyKind();G.pos=sv;G.prum.push({z,k,until:G.day+60+Math.round(Math.random()*60)})}
const rumorAt=z=>(G.prum||[]).find(r=>r.z===z&&r.until>G.day);
// ===== 토벌·호위 의뢰 =====
function genMissions(p){const out=[];const near=PILOTZ.filter(z=>{const c=zCenter(z.id);return Math.hypot(c.x-p.tx,c.y-p.ty)<60&&(G.prum||[]).some(r=>r.z===z.id)});
  if(near.length&&Math.random()<.8){const z=pick(near,Math.random),r=rumorAt(z.id);out.push({t:'hunt',z:z.id,k:r.k,from:p.id,iss:svIssuer(p),r:Math.round((6000+Math.random()*8000)*(r.k==='cat'||r.k==='gen'?1.6:1)/100)*100,due:G.day+90})}
  if(Math.random()<.55){const cand=PORTS.filter(q=>!q.minor&&q.id!==p.id&&!q.ming&&Math.hypot(q.tx-p.tx,q.ty-p.ty)>15&&Math.hypot(q.tx-p.tx,q.ty-p.ty)<80);if(cand.length){const q=pick(cand,Math.random),dd=Math.hypot(q.tx-p.tx,q.ty-p.ty);out.push({t:'esc',to:q.id,from:p.id,iss:'상인 조합',r:Math.round((3000+dd*90)/100)*100,due:G.day+Math.round(20+dd*1.4)})}}
  return out}
const msLine=m=>m.t==='hunt'?`토벌: ${ZD[m.z].n}의 ${EK[m.k].n} → ${PD[m.from].n} ${m.iss} · ${fmt(m.r)}솔도 · ${m.due-G.day}일 남음`:`호위: 상선을 ${PD[m.to].n}까지 · ${fmt(m.r)}솔도 · ${m.due-G.day}일 남음`;
function msDaily(){if(!G.missions||!G.missions.length)return;G.missions=G.missions.filter(m=>{if(G.day>m.due){G.fame=Math.max(0,G.fame-8);addNews('의뢰 실패',`${m.t==='hunt'?'해적 토벌':'호위'} 의뢰를 기한 안에 마치지 못했다. (명성 -8)`);return false}return true})}
function msDock(p){G.missions=G.missions||[];G.missions=G.missions.filter(m=>{if(m.t==='esc'&&m.to===p.id){const cu=p.cur;G.money[cu]+=toLocal(m.r,cu);G.fame+=6;addLog(`호위한 상선이 ${p.n}에 무사히 닿았다. 보수 ${moneyStr(cu,toLocal(m.r,cu))}, 명성 +6.`);return false}
    if(m.t==='hunt'&&m.done&&m.from===p.id){const cu=p.cur;G.money[cu]+=toLocal(m.r,cu);G.fame+=25;msg('토벌 의뢰 완료',`${m.iss}이(가) 현상금 ${J(moneyStr(cu,toLocal(m.r,cu)),'을','를')} 내주었다. (명성 +25)`);return false}return true})}
function msBattle(B,won){if(!G.missions)return;const z=zoneAt(G.pos.x,G.pos.y);for(const m of G.missions){if(m.t==='hunt'&&!m.done&&won&&z&&z.id===m.z&&B.kind===m.k){m.done=1;m.due=Math.max(m.due,G.day+60);addLog(`토벌 의뢰의 ${EK[m.k].n}을(를) 물리쳤다! ${PD[m.from].n}에 알리면 현상금을 받는다.`);const r=rumorAt(m.z);if(r)r.until=G.day}
  if(m.t==='esc'&&!won){m.due=G.day-1;addLog('호위하던 상선이 해적에게 털렸다.')}}}
// ===== 해전 역사 사건: 정지룡 선단, 방어 함대(히라야마 조친 사건), 명 수군 =====
// ===== 바다의 역사 사건 (3차) =====
function histSea(z){if(!z)return false;const D=G.day;G.flags.hs=G.flags.hs||{};const since=k=>D-(G.flags.hs[k]??-1e9);const P=(a,b)=>D>=dayNum(...a)&&D<dayNum(...b);
  // 1422 콘스탄티노플 포위: 마르마라해에 튀르크 배
  if(z.id==='mar'&&P([1422,6,10],[1422,9,6])&&since('cp')>30&&Math.random()<.04&&!G.threat){G.flags.hs.cp=D;addLog('콘스탄티노플을 에워싼 술탄의 배들이 마르마라해를 돌고 있다!');spawnThreat('tur',Math.random()<.5?1:2);return true}
  // 1424~1426 맘루크의 키프로스 원정
  if(['cyp','lev'].includes(z.id)&&P([1424,7,1],[1426,8,1])&&since('mam')>60&&Math.random()<.03&&!G.threat){G.flags.hs.mam=D;addLog('키프로스로 향하는 맘루크 술탄의 함대가 보인다!');spawnThreat('mam',Math.random()<.5?1:2);return true}
  // 1431~1433 베네치아·제노바 전쟁: 피렌체 배를 노리는 밀라노 편 제노바 함대
  if(['lig','tos','cor','tyn'].includes(z.id)&&P([1431,6,1],[1433,5,1])&&since('gw')>45&&Math.random()<.025&&!G.threat){G.flags.hs.gw=D;addLog('밀라노 공작의 깃발을 함께 단 제노바 갤리들이 피렌체 배를 찾고 있다!');spawnThreat('gen',2);return true}
  // 1432 아라곤 대함대의 제르바 원정
  if(['syr','tun','sic'].includes(z.id)&&P([1432,8,1],[1432,10,1])&&!G.flags.hs.dj){G.flags.hs.dj=D;G.morale=Math.min(90,(G.morale??60)+2);addLog('수평선 가득 아라곤 왕 알폰소의 대함대가 제르바섬 쪽으로 지나간다. 백 척이 넘는다고 한다. 이 바다의 해적들도 숨을 죽였다.');G.flags.hs.djq=D+40;return true}
  // 로도스 기사단의 검문: 이교도에게 무기를 파는 배를 찾는다
  if(['dod','cyp','egy','lev'].includes(z.id)&&since('kn')>90&&Math.random()<.02&&!G.threat){G.flags.hs.kn=D;knightsEvent();return true}
  // 베네치아 국영 갤리 선단(무다)과 만남
  if(['ion','cre','adn','ads','mor'].includes(z.id)&&since('muda')>120&&!(G.convoy>D)&&Math.random()<.02){G.flags.hs.muda=D;mudaEvent();return true}
  return false}
function knightsEvent(){paused=true;const a=G.cargo.arms||0;
  showModal('기사단 갤리의 검문',`<p>붉은 바탕에 흰 십자가를 단 로도스 성 요한 기사단의 갤리가 다가와 돛을 내리라고 신호한다. 교황이 금한 대로, 이교도에게 무기를 팔러 가는 배를 찾고 있다고 한다.</p>${a?`<p class="r">짐칸에 갑옷·무기 ${a}상자가 있다. 들키면 빼앗긴다.</p>`:'<p class="d">숨길 것이 없다.</p>'}`,
   [['검문을 받는다',()=>{closeModal();if(a){delete G.cargo.arms;delete G.cost.arms;G.fame=Math.max(0,G.fame-5);addNews('무기를 빼앗겼다',`기사단이 짐칸의 갑옷·무기 ${a}상자를 "이교도에게 갈 물건"이라며 가져갔다. (명성 -5)`)}else{G.fame+=1;addLog('기사단이 짐을 뒤져 보고는 축복을 빌어 주며 보내 주었다.')}paused=false;topBar()}],
    ...(a?[['뇌물을 쥐여 준다',()=>{const c=Math.round(GD.arms.b*a*.25);if(!payBase(c,'sol')){warn('돈 부족','건넬 돈이 모자란다.');return}closeModal();addLog(`기사에게 ${fmt(c)}솔도를 쥐여 주고 짐칸을 못 본 척하게 했다.`);paused=false;topBar()}]]:[]),
    ['달아난다',()=>{closeModal();G.threat={kind:'kni',lvl:1,x:G.pos.x+.8,y:G.pos.y+.4,seen:1,early:0,age:0};paused=false;manualTake();G.manual=1;G.targetBear=bearOf(-.8,-.4);addLog('돛을 모두 올리고 기사단 갤리에서 달아난다.')}]])}
function mudaEvent(){paused=true;const c=Math.round(800+fleet().n*600);
  showModal('베네치아 갤리 선단',`<p>베네치아 국영 갤리 선단(무다)이 줄지어 지나간다. 석궁수를 가득 태운 큰 갤리들이라 해적도 덤비지 못한다. 선단장에게 돈을 내면 한동안 선단 뒤를 따라가게 해 준다고 한다.</p><p>값: <span class="y">${fmt(c)}솔도</span> · 30일 동안 해적이 크게 줄어든다</p>`,
   [['선단을 따라간다',()=>{if(!payBase(c,'sol')){warn('돈 부족','돈이 모자란다.');return}G.convoy=G.day+30;closeModal();paused=false;addLog('베네치아 갤리 선단 뒤를 따라가기로 했다. 30일 동안 해적이 덜 덤빈다.');topBar()}],['혼자 간다',()=>{closeModal();paused=false}]])}
function fodEvent(){paused=true;const mis=(G.pax||[]).filter(x=>x.kind==='mis');
  showModal('방어 함대의 검문',`<p>영국과 네덜란드가 함께 꾸린 '방어 함대'의 배들이 다가와 돛을 내리라고 신호한다. 마닐라와 마카오로 가는 짐, 그리고 몰래 건너는 선교사를 찾고 있다고 한다.</p>${mis.length?'<p class="r">배에 몰래 태운 선교사가 있다. 들키면 배와 짐이 끌려갈 수 있다.</p>':'<p class="d">숨길 것이 없다면 검문을 받아도 된다.</p>'}`,
   [['검문을 받는다',()=>{closeModal();if(mis.length){G.pax=G.pax.filter(x=>x.kind!=='mis');let lost=[];for(const g in G.cargo){const q=Math.ceil(G.cargo[g]*.5);G.cargo[g]-=q;lost.push(`${GD[g].n} ${q}`);if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}}G.fame=Math.max(0,G.fame-15);
        addNews('선교사가 끌려갔다',`방어 함대가 배에 숨은 선교사를 찾아내 데려갔다. 짐의 절반(${lost.join(', ')||'없음'})도 빼앗겼다. 히라야마 조친의 배가 당한 일과 같다. (명성 -15)`)}
      else addLog('방어 함대가 짐을 뒤져 보고는 그냥 보내 주었다.');paused=false;topBar()}],
    ['달아난다',()=>{closeModal();G.threat={kind:'fod',lvl:Math.random()<.5?0:1,x:G.pos.x+.8,y:G.pos.y+.4,seen:1,early:0,age:0};paused=false;manualTake();G.manual=1;G.targetBear=bearOf(-.8,-.4);addLog('돛을 모두 올리고 방어 함대에서 달아난다.')}],
    ['맞서 싸운다',()=>{closeModal();pirateEvent(Math.random()<.5?0:1,'fod',3)}]])}
function zhengPass(){paused=true;const c=Math.round(3000+fleet().n*1500);
  showModal('정지룡의 깃발',`<p>명나라에 귀순해 이 바다의 장수가 된 정지룡의 배가 다가왔다. 그의 깃발을 사서 달면 1년 동안 푸젠·타이완 바다의 해적이 건드리지 않는다고 한다.</p><p>값: <span class="y">${fmt(c)}솔도</span></p>`,
   [['깃발을 산다',()=>{if(!payBase(c,'sol')){warn('돈 부족','돈이 모자란다.');return}G.zpass=G.day+365;closeModal();paused=false;addLog('정지룡의 깃발을 샀다. 1년 동안 푸젠 해적이 건드리지 않는다.')}],['사지 않는다',()=>{closeModal();paused=false}]])}
function histNews(){const D=G.day;G.flags.hn=G.flags.hn||{};const N=(k,d,t,x)=>{if(D>=dayNum(...d)&&!G.flags.hn[k]){G.flags.hn[k]=1;addNews(t,x)}};
  N('br',[1423,2,20],'사절단이 돌아왔다','알렉산드리아로 갔던 피렌체 사절 브란카치와 페데리기가 돌아왔다. 술탄에게서 피렌체 상인을 위한 특권 문서를 받아 왔다고 한다.');
  N('cy24',[1424,9,1],'맘루크가 키프로스를 노린다','맘루크 술탄의 배들이 키프로스 해안을 약탈했다는 소식이다. 키프로스와 레반트 바다에 군선이 오간다.');
  N('fe',[1428,4,19],'페라라 평화 조약','베네치아·피렌체와 밀라노 공작이 페라라에서 평화를 맺었다. 한동안 바다가 조용해질 것이다.');
  N('az',[1432,9,1],'대서양의 새 섬 소식','포르투갈 배가 서쪽 먼바다에서 새 섬(아소르스)을 찾았다는 소문이 리스본에 돈다.');
  N('mu',[1431,6,1],'베네치아·밀라노 전쟁','베네치아와 밀라노가 다시 싸운다. 밀라노 편인 제노바의 갤리들이 피렌체와 베네치아의 배를 노린다.');}
// ===== 해전: 거리 0~4, 바람 위치, 앞줄·뒷줄, 라운드마다 움직임·공격·목표 =====
const EK={
 mam:{n:'맘루크 함대',ai:'board',arm:1.1,mor:74,gunF:.7,ships:[['kadirga'],['kadirga','galiot'],['kadirga','kadirga','galiot']]},
 kni:{n:'기사단 갤리',ai:'board',arm:1.3,mor:82,gunF:.8,ships:[['lgalley'],['lgalley'],['lgalley','lgalley']]},
 bar:{n:'바르바리 해적',ai:'board',arm:1.2,mor:72,gunF:.5,ships:[['galiot'],['galiot','galiot'],['galiot','galiot','galiot']]},
 tur:{n:'튀르크 해적',ai:'board',arm:1.15,mor:70,gunF:.6,ships:[['galiot','galiot'],['kadirga','galiot'],['kadirga','kadirga','galiot']]},
 cat:{n:'카탈루냐 사략선',ai:'gun',arm:1.0,mor:74,gunF:1.1,ships:[['saettia'],['coca','saettia'],['coca','coca','saettia']]},
 gen:{n:'제노바 사략선',ai:'gun',arm:1.0,mor:74,gunF:1.1,ships:[['saettia'],['cog','saettia'],['nave','saettia','saettia']]},
 pro:{n:'프로방스 사략선',ai:'swarm',arm:1.0,mor:68,gunF:.9,ships:[['saettia','barca'],['saettia','saettia'],['cog','saettia','saettia']]}};
const BHIT=[.8,.75,.5,.25,0];
const shipH=t=>(t.tier||1)+({it:1,ib:1,gr:0,tr:0,mg:-1}[t.c]||0)+(t.tr==='castle'?2:0);
function pickEnemyKind(){const{lat,lon}=t2ll(G.pos.x,G.pos.y),y=dDate(G.day).getUTCFullYear(),c=[];
  if(lat<37.8&&lon>-2.5&&lon<16)c.push('bar','bar');
  if(lon>=-6&&lon<-2.5&&lat<37)c.push('bar');
  if(lon>=19&&lon<=31&&lat>=34.5&&lat<=41.5)c.push('tur','tur');
  if(lat>41&&lon>27)c.push('tur');
  if(lon>=-1&&lon<=16&&lat>=37.5)c.push('cat');
  if(y>=1424&&lon>=3&&lon<=9.5&&lat>=40.5)c.push('pro');
  if(y>=1424&&y<=1432&&lat>=40&&lon>=7&&lon<=13)c.push('gen');
  if(!c.length)c.push(lat<38?'bar':'cat');return pick(c,Math.random)}
function makeEnemy(kind,lvl){const K=EK[kind];return K.ships[lvl].map((id,i)=>{const t=SHIPS[id];const hull=Math.round(t.hull*.9);
  return{id,n:`${K.n.split(' ').pop()} ${i+1}호 (${t.n})`,t,hull,hmax:hull,sail:100,crew:Math.round(t.cmax*(K.ai==='gun'?.8:1.45)),crew0:0,guns:Math.max(0,Math.round(t.guns*K.gunF)),h:shipH(t),fire:0,mor:K.mor+Math.round(Math.random()*10-5),dist:3,gone:null}}).map(e=>(e.crew0=e.crew,e))}
function pirateEvent(lvlIn,kindIn,startDist,opt){
  const f=fleet();let lvl=lvlIn??(Math.random()<.5?0:Math.random()<.7?1:2);if(lvlIn==null&&f.n>=3&&lvl<2&&Math.random()<.3)lvl++;
  const kind=kindIn||pickEnemyKind();const en=makeEnemy(kind,lvl);const d=startDist??(2+Math.round(Math.random()*.6+(roleSk('obs')>2?.5:0)));en.forEach(e=>e.dist=Math.min(4,d));
  const B={opt:opt||{},kind,K:EK[kind],en,round:0,log:[],up:Math.random()<.5,mv:'hold',at:'hull',ti:0,board:'rush',auto:null,sunk:[],cap:[],morale0:G.morale??60,crew0:G.crew,ammo0:G.ammo||0};
  G.fleet.forEach(s=>{s._row=s._row||(shipStat(s).tier>=3||G.fleet.length===1?'f':'b');s._sail=100;s._fire=0});if(!G.fleet.some(s=>s._row==='f'))G.fleet[0]._row='f';
  paused=true;B.log.push(`${B.K.n} ${en.length}척이 나타났다! ${B.up?'우리가 바람을 등지고 있다.':'적이 바람을 등지고 있다.'}`);battleUI(B)}
const bAlive=B=>B.en.filter(e=>!e.gone);
const bFront=()=>{const f=G.fleet.filter(s=>s._row==='f');return f.length?f:G.fleet};
function bTarget(B){let e=B.en[B.ti];if(!e||e.gone){B.ti=B.en.findIndex(x=>!x.gone);e=B.en[B.ti]}return e}
function battleUI(B){
  const e=bTarget(B);if(!e)return battleEnd(B,'win');const d=e.dist;const L=s=>`<span style="display:inline-block;width:${Math.max(0,Math.min(100,s))*0.6}px;height:6px;background:${s>60?'#55ff55':s>30?'#ffff55':'#ff5555'};vertical-align:middle"></span>`;
  const track=en=>{let t='';for(let k=4;k>=0;k--)t+=`<span style="display:inline-block;width:22px;text-align:center;border:1px solid #335;${k===en.dist?'background:#552222;color:#ff8888':''}">${k===en.dist?'◆':k}</span>`;return t};
  const my=G.fleet.map((s,i)=>{const t=shipStat(s);return`<tr><td>${s._row==='f'?'<span class="y">앞</span>':'<span class="d">뒤</span>'} ${esc(s.n)}${s._fire?' <span class="r">불!</span>':''}</td><td>${L(s.hull/t.hull*100)} ${s.hull}/${t.hull}</td><td>돛 ${Math.round(s._sail)}%</td><td class="n">대포 ${gunsOn(s)}</td><td>${G.fleet.length>1?`<button data-row="${i}">${s._row==='f'?'뒤로':'앞으로'}</button>`:''}</td></tr>`}).join('');
  const ens=B.en.map((x,i)=>`<tr${i===B.ti?' style="background:#223"':''}><td>${x.gone?`<span class="d">${esc(x.n)} — ${x.gone}</span>`:`<button data-ti="${i}" ${i===B.ti?'class="on"':''}>${esc(x.n)}</button>${x.fire?' <span class="r">불!</span>':''}`}</td>${x.gone?'<td colspan="4"></td>':`<td>${track(x)}</td><td>${L(x.hull/x.hmax*100)}</td><td>돛 ${Math.round(x.sail)}%</td><td class="n">선원 ${x.crew}${x.mor<35?' <span class="y">동요</span>':''}</td>`}</tr>`).join('');
  const mvs=[['in','다가간다'],['hold','거리 지키기'],['out','물러난다'],['wind','바람 위로']];
  const ats=d===0?[['rush','돌격한다'],['guard','버틴다'],['cut','밧줄을 끊고 떨어진다']]:[['hull','포격: 선체',d<=3],['sail','포격: 돛',d<=3],['deck','포격: 갑판',d<=3],['musket','석궁 사격',d<=1&&(G.arms||0)>0],['hook','갈고리 걸기',d===1],['none','쏘지 않는다',true]];
  if(d===0&&!['rush','guard','cut'].includes(B.at))B.at='rush';if(d>0&&['rush','guard','cut'].includes(B.at))B.at='hull';const cur=ats.find(a=>a[0]===B.at);if(d>0&&cur&&cur[2]===false)B.at='none';
  const body=`<p>${B.up?'<span class="g">▲ 우리가 풍상(바람을 등짐)</span>':'<span class="r">▼ 적이 풍상</span>'} · ${B.round}라운드 / 해 질 녘 12 · 화약 <span class="${(G.ammo||0)<gunsAll()?'r':'y'}">${G.ammo||0}</span> · 선원 ${G.crew} · 석궁 ${G.arms||0} · 사기 ${Math.round(G.morale??60)}</p>
   <table>${my}</table><table style="margin-top:4px">${ens}</table>
   <p style="margin-top:4px"><span class="c">움직임</span> ${d===0?'<span class="d">(맞붙어 있다)</span>':mvs.map(([k,n])=>`<button data-mv="${k}" class="${B.mv===k?'on':''}">${n}</button>`).join(' ')}</p>
   <p><span class="c">${d===0?'백병전':'공격'}</span> ${ats.map(([k,n,ok])=>`<button data-at="${k}" class="${B.at===k?'on':''}" ${ok===false?'disabled':''}>${n}</button>`).join(' ')}</p>
   <div style="margin-top:4px;min-height:64px;border-top:1px solid #335">${B.log.slice(-5).map(l=>`<div>${esc(l)}</div>`).join('')}</div>`;
  const toll=Math.round(totalSilver()*.12+50);
  showModal(`해전 — ${B.K.n}`,body,[['이번 라운드 진행',()=>bRound(B)],['부하에게 맡긴다',()=>bAutoAsk(B)],...(B.round<=2&&B.K.ai!=='gun'?[[`통행료 (${fmt(toll)}솔도)`,()=>{if(payBase(toll,'sol')){closeModal();paused=false;msg('통행료',`${B.K.n}에 ${fmt(toll)}솔도를 주고 지나갔다.`)}}]]:[]),['항복한다',()=>battleEnd(B,'surrender')]]);
  const mb=$('mbody');mb.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>{B.mv=b.dataset.mv;battleUI(B)});mb.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{B.at=b.dataset.at;battleUI(B)});
  mb.querySelectorAll('[data-ti]').forEach(b=>b.onclick=()=>{B.ti=+b.dataset.ti;battleUI(B)});mb.querySelectorAll('[data-row]').forEach(b=>b.onclick=()=>{const s=G.fleet[+b.dataset.row];s._row=s._row==='f'?'b':'f';s._moved=1;if(!G.fleet.some(x=>x._row==='f'))s._row='f';battleUI(B)})}
function bAutoAsk(B){showModal('부하에게 맡긴다','<p>어떤 방침으로 싸울지 정하면 남은 싸움을 부하들이 이어 간다.</p>',[['포격 위주',()=>bAuto(B,'gun')],['백병전 위주',()=>bAuto(B,'board')],['신중하게',()=>bAuto(B,'safe')],['돌아간다',()=>battleUI(B)]])}
function bAuto(B,pol){B.auto=pol;let n=0;while(!B.over&&n<20){n++;bAutoPick(B);bRound(B,true)}if(!B.over)battleUI(B)}
function bAutoPick(B){const e=bTarget(B);if(!e)return;const d=e.dist,hurt=G.fleet.reduce((a,s)=>a+s.hull/hullMax(s),0)/G.fleet.length;const ammo=(G.ammo||0)>0&&gunsAll()>0;
  if(hurt<(B.auto==='safe'?.5:.3)){B.mv='out';B.at=d===0?'cut':d<=3&&ammo?'sail':'none';return}
  if(B.auto==='board'||(B.auto==='safe'&&(e.hull/e.hmax<.5||e.crew<G.crew*.6))||!ammo){B.mv='in';B.at=d===0?'rush':d===1?'hook':d<=3&&ammo?'deck':'none';return}
  B.mv=d>2?'in':d<2?'out':'hold';B.at=d<=3?'hull':'none'}
function bSpd(ships,up){let v=9;for(const s of ships){const t=s.t||shipStat(s);v=Math.min(v,t.spd*(.4+.6*(s._sail??s.sail)/100))}return v*(up?1.2:1)}
function bRound(B,quiet){const log=[];B.round++;const front=bFront(),fH=Math.max(...front.map(s=>shipH(shipStat(s))));
  const crewF=Math.min(1,G.crew/Math.max(1,fleet().cmin));const gunSk=roleSk('gun'),navSk=roleSk('nav'),warSk=roleSk('war'),medSk=roleSk('med');
  const mySpd=bSpd(G.fleet,B.up)*(1+.06*navSk);
  // 1. 움직임
  for(const e of bAlive(B)){const K=B.K;let ew=0;
    if(e.mor<28)ew=1;else if(K.ai==='gun')ew=e.dist>2?-1:e.dist<2?1:0;else ew=e.dist>0?-1:0;
    const ow=e.dist===0?0:B.mv==='in'?-1:B.mv==='out'?1:0;
    const enSpd=bSpd([e],!B.up)*(K.n.includes('말레이')?1.1:1);
    if(B.mv==='wind'&&e.dist>0){if(mySpd*(.7+.6*Math.random())*(B.up?1:.9)>enSpd*(.7+.6*Math.random())){if(!B.up)log.push('바람 위로 돌아 풍상을 빼앗았다!');B.up=true}else{if(B.up&&Math.random()<.4){B.up=false;log.push('적에게 풍상을 내주었다.')}}}
    let dd;if(e.dist===0){dd=0}else if(ow===ew)dd=ow;else if(ow===0)dd=ew;else if(ew===0)dd=ow;else{const win=mySpd*(.7+.6*Math.random())>enSpd*(.7+.6*Math.random());dd=win?ow:ew}
    e.dist=clamp(e.dist+dd,0,5);
    if(e.dist>=5){e.gone=ew>0?'달아남':'따돌림';log.push(ew>0?`${e.n}이(가) 달아났다.`:`${e.n}을(를) 따돌렸다.`);continue}
    if(e.dist===1&&K.ai!=='gun'&&e.mor>=40&&Math.random()<.5){if(B.mv==='out'&&mySpd*Math.random()>enSpd*Math.random())log.push(`${e.n}이(가) 갈고리를 던졌지만 피했다.`);else{e.dist=0;log.push(`${e.n}이(가) 갈고리를 걸고 뛰어든다!`)}}}
  // 2. 우리 공격
  const e=bTarget(B);
  if(e&&!e.gone){const d=e.dist;
    if(d===0){bBoard(B,e,B.at,fH,log,{warSk,medSk})}
    else if(['hull','sail','deck'].includes(B.at)&&d<=3){let shots=0;for(const s of G.fleet){const g=gunsOn(s);const want=Math.round(g*(s._row==='f'?1:.5)*(s._moved?0:1));shots+=want}s0:{}
      const fire=Math.min(shots,G.ammo||0);G.ammo=(G.ammo||0)-Math.min(G.ammo||0,Math.round(fire));if(!fire)log.push(gunsAll()?'화약이 떨어져 쏠 수 없다!':'쏠 대포가 없다.');
      else{const dmg=fire*BHIT[d]*4*(.7+.6*Math.random())*crewF*(1+.12*gunSk)*(flagTr()==='gundeck'?1.25:1);
        if(B.at==='hull'){e.hull-=Math.round(dmg);if(dmg>10&&Math.random()<.12){e.fire=1;log.push('적선에 불이 붙었다!')}}
        if(B.at==='sail'){e.sail=Math.max(0,e.sail-dmg/e.hmax*160);e.hull-=Math.round(dmg*.25)}
        if(B.at==='deck'){const k=Math.round(dmg*.45);e.crew=Math.max(0,e.crew-k);e.hull-=Math.round(dmg*.35)}
        e.mor-=dmg/e.hmax*35;log.push(`포격 ${Math.round(fire)}발 → ${e.n}: ${B.at==='hull'?'선체':B.at==='sail'?'돛':'갑판'}에 피해 ${Math.round(dmg)}`)}}
    else if(B.at==='musket'&&d<=1){const n=Math.min(G.arms||0,G.crew);const k=Math.round(n*.07*(.6+.8*Math.random())*(1+.1*warSk));e.crew=Math.max(0,e.crew-k);e.mor-=k/Math.max(1,e.crew0)*60;log.push(`석궁 일제 사격! ${e.n}의 선원 ${k}명이 쓰러졌다.`)}
    else if(B.at==='hook'&&d===1){const ok=e.mor<40||Math.random()<(.45+.1*warSk-(e.t.spd>1?.1:0));if(ok){e.dist=0;log.push(`${e.n}에 갈고리를 걸었다! 맞붙었다.`)}else log.push('갈고리가 빗나갔다.')}}
  G.fleet.forEach(s=>s._moved=0);
  // 3. 적의 공격
  for(const x of bAlive(B)){if(x.dist===0){if(x!==e)bBoard(B,x,'guard',fH,log,{warSk,medSk});continue}if(x.dist>3||!x.guns)continue;
    let dmg=x.guns*BHIT[x.dist]*3.6*(.7+.6*Math.random())*Math.min(1,x.crew/Math.max(1,x.crew0*.5))*(flagTr()==='castle'?.75:1);
    const tgt=pick(front,Math.random);const deck=B.K.ai!=='gun'?.45:.15;const hd=Math.round(dmg*(1-deck)*(trOf(tgt)==='bulkhead'?.7:1));tgt.hull-=hd;
    const ck=Math.round(dmg*deck*.6*(1-.08*medSk));G.crew=Math.max(0,G.crew-ck);if(Math.random()<.3)tgt._sail=Math.max(10,tgt._sail-dmg/hullMax(tgt)*60);
    if(dmg>8&&Math.random()<.06&&!tgt._fire){tgt._fire=1;log.push(`${tgt.n}에 불이 붙었다!`)}
    log.push(`${x.n}의 포격 → ${tgt.n} 선체 -${hd}${ck?`, 선원 ${ck}명 쓰러짐`:''}`);G.morale=Math.max(0,(G.morale??60)-hd/hullMax(tgt)*8)}
  // 4. 불
  for(const s of G.fleet)if(s._fire){s.hull-=3+Math.round(Math.random()*4);if(Math.random()<.4+.004*(G.crewSk??30)){s._fire=0;log.push(`${s.n}의 불을 껐다.`)}}
  for(const x of bAlive(B))if(x.fire){x.hull-=3+Math.round(Math.random()*4);if(Math.random()<.45)x.fire=0}
  // 5. 침몰·항복
  if(G.fleet.every(s=>s.hull<=0)){const s=G.fleet[0];s.hull=1;B.log.push(...log,'기함이 가라앉기 직전이다. 적이 올라와 배를 턴다.');return battleEnd(B,'lose')}
  const sunkNow=G.fleet.filter(s=>s.hull<=0);for(const s of sunkNow){B.sunk.push(s.n);G.fleet.splice(G.fleet.indexOf(s),1);log.push(`'${s.n}'호가 가라앉았다!`);G.morale=Math.max(0,(G.morale??60)-15)}if(sunkNow.length&&G.fleet.length)afterSink();
  for(const x of bAlive(B)){if(x.hull<=0){x.gone='침몰';log.push(`${x.n}이(가) 가라앉았다!`);B.en.forEach(o=>o.mor-=12);continue}
    if((x.mor<15||x.crew<x.crew0*.15)&&x.dist<=1){x.gone='나포';B.cap.push(x);log.push(`${x.n}이(가) 항복했다! 배를 빼앗았다.`);continue}
    if(x.mor<15&&x.sail<30&&x.dist<=2){x.gone='나포';B.cap.push(x);log.push(`돛을 잃은 ${x.n}이(가) 항복했다!`)}}
  B.log.push(...log);
  if(!G.fleet.length){B.over=1;return shipwreck()}
  if(G.crew<Math.max(3,fleet().cmin*.25))return battleEnd(B,'lose');
  {const hf=G.fleet.reduce((a,s)=>a+Math.max(0,s.hull)/hullMax(s),0)/G.fleet.length;if(hf<.18){B.log.push('배가 더 버티지 못한다. 적이 올라와 짐을 턴다.');return battleEnd(B,'lose')}}
  if(!bAlive(B).length)return battleEnd(B,B.cap.length||B.en.some(x=>x.gone==='침몰')?'win':'escape');
  if(B.round>=12)return battleEnd(B,'night');
  if(!quiet)battleUI(B)}
function bBoard(B,e,act,fH,log,{warSk,medSk}){const armF=1+.6*Math.min(1,(G.arms||0)/Math.max(1,G.crew));const mor=clamp((G.morale??60)/70,.5,1.2);
  const fc=G.fleet.reduce((a,s)=>a+shipStat(s).cmax,0),ff=bFront().reduce((a,s)=>a+shipStat(s).cmax,0);const my=G.crew*Math.max(.5,ff/Math.max(1,fc))*armF*(1+.15*warSk)*mor*(1+.06*(fH-e.h)),en=e.crew*B.K.arm*clamp(e.mor/70,.4,1.2)*(1+.06*(e.h-fH));
  if(act==='cut'){const ok=Math.random()<.5+(e.mor<35?.2:0);const tk=Math.round(en*.05*Math.random());G.crew=Math.max(0,G.crew-tk);if(ok){e.dist=1;log.push(`밧줄을 끊고 ${e.n}에서 떨어졌다.${tk?` (선원 ${tk}명 희생)`:''}`)}else log.push('떨어지지 못했다!');return}
  const a=act==='rush'?[.17,.16]:[.09,.09];const dealt=Math.round(my*a[0]*(.6+.8*Math.random())),taken=Math.round(en*a[1]*(.6+.8*Math.random())*(1-.08*medSk)*(flagTr()==='castle'?.8:1));
  e.crew=Math.max(0,e.crew-dealt);G.crew=Math.max(0,G.crew-taken);e.mor-=dealt/Math.max(1,e.crew0)*70;G.morale=Math.max(0,(G.morale??60)-taken/Math.max(1,B.crew0)*40);
  log.push(`${act==='rush'?'돌격':'방어'}! ${e.n}과(와) 백병전 — 적 ${dealt}명, 아군 ${taken}명 쓰러짐`)}
function battleEnd(B,res){B.over=1;closeModal();paused=false;G.fleet.forEach(s=>{delete s._sail;delete s._fire;delete s._moved});const used=(B.ammo0||0)-(G.ammo||0),lostC=B.crew0-G.crew;
  const tail=`\n(쓴 화약 ${used}단위 · 잃은 선원 ${Math.max(0,lostC)}명${B.sunk.length?` · 잃은 배 ${B.sunk.map(n=>`'${n}'`).join(', ')}`:''})`;
  if(res==='win'||res==='night'&&B.cap.length){let loot=0;for(const x of B.en){if(x.gone==='나포')loot+=Math.round(x.hmax*(5+Math.random()*9));if(x.gone==='침몰')loot+=Math.round(x.hmax*(1+Math.random()*2))}G.money.sol+=loot;
    const fm=Math.round(8+B.en.filter(x=>x.gone==='나포'||x.gone==='침몰').reduce((a,x)=>a+x.hmax/6,0));G.fame+=fm;G.battles=(G.battles||0)+1;roleXp('gun',8);roleXp('war',8);roleXp('nav',4);roleXp('boat',4);roleXp('med',3);G.morale=Math.min(90,(G.morale??60)+8);
    const txt=`${B.K.n}을(를) 물리쳤다!\n빼앗은 은 ${fmt(loot)}솔도, 명성 +${fm}`+tail;
    msBattle(B,true);if(B.opt.onWin)B.opt.onWin();if(B.cap.length)return prizeUI(B,txt);msg('승리!',txt);return}
  if(res!=='escape'&&res!=='night')msBattle(B,false);
  if(res!=='escape'&&res!=='night'&&B.opt.onLose)B.opt.onLose();
  if(res==='escape'||res==='night'){if(B.opt.onEscape)B.opt.onEscape();G.battles=(G.battles||0)+1;roleXp('nav',4);msg(res==='night'?'해가 졌다':'싸움을 벗어났다',(res==='night'?'날이 저물어 어둠 속에서 서로를 놓쳤다.':'적을 따돌리고 싸움을 벗어났다.')+tail);return}
  const lost=[];for(const g in G.cargo){const q=Math.ceil(G.cargo[g]*(res==='surrender'?.3:.45));G.cargo[g]-=q;lost.push(`${GD[g].n} ${q}`);if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}}
  G.money.sol*=res==='surrender'?.7:.55;let shipLost='';if(res==='lose'&&G.fleet.length>1&&Math.random()<.5){const s=G.fleet.reduce((a,b)=>shipStat(b).price>shipStat(a).price?b:a);if(s!==G.fleet[0]){G.fleet.splice(G.fleet.indexOf(s),1);afterSink();shipLost=`\n'${s.n}'호까지 끌려갔다.`}}
  G.fame=Math.max(0,G.fame-(res==='surrender'?6:10));G.morale=Math.max(0,(G.morale??60)-10);if(G.crew<3)G.crew=3;
  msg(res==='surrender'?'항복':'패배',`${B.K.n}에게 ${res==='surrender'?'항복했다. 목숨은 건졌다':'졌다'}.\n빼앗긴 화물: ${lost.join(', ')||'없음'}\n가진 은의 ${res==='surrender'?'3할':'4할 5푼'}을 잃었다.${shipLost}`+tail)}
function prizeUI(B,txt){const x=B.cap[0];if(!x){msg('승리!',txt);return}const val=Math.round(x.t.price*.3*Math.max(.3,x.hull/x.hmax));const room=G.fleet.length<MAXFLEET,need=x.t.cmin;
  showModal('나포한 배',`<p>${esc(txt).replace(/\n/g,'<br>')}</p><p class="y" style="margin-top:6px">${esc(x.n)}</p><p>선체 ${Math.max(1,x.hull)}/${x.hmax} · 적재 ${fmt(x.t.cap)}관 · 대포 ${x.guns}</p><p class="d">함대에 넣으려면 자리(최대 ${MAXFLEET}척)와 최소 선원 ${need}명이 더 필요하다. 아니면 근처 상인에게 넘겨 값을 받는다.</p>`,
   [['함대에 넣는다',()=>{if(!room||G.crew<fleet().cmin+need){warn('넣을 수 없다',!room?'함대가 가득 찼다.':'배를 몰 선원이 모자란다.');return}const ns={t:x.id,n:`나포선 ${x.t.n}`,hull:Math.max(1,Math.round(x.hull*.6)),gn:x.guns};G.fleet.push(ns);B.cap.shift();addLog(`나포한 ${x.t.n}을(를) 함대에 넣었다.`);topBar();prizeUI(B,'')},!room],
    [`팔아넘긴다 (${fmt(val)}솔도)`,()=>{G.money.sol+=val;B.cap.shift();topBar();prizeUI(B,'')}]])}

// ===== 모달 =====
const modalOpen=()=>$('modalbg').style.display==='block';
addEventListener('keydown',e=>{if(e.key==='Escape'&&portChart&&!modalOpen()&&!popOpen()){e.preventDefault();closePortChart();return}if(e.key==='Escape'&&!modalOpen()&&!popOpen()&&(mode==='sea'||mode==='port')){e.preventDefault();if(chartOpen){chartOpen=false;bottomSea();return}sysMenu()}});
// 대화창 단축키: ESC = 나가기, 스페이스·엔터 = 확인
const OKS=['확인','다음 ▶','시작','환전 확정','출항한다','밀무역을 시도한다','출발','이 항로로 정한다'],EXITS=['닫기','물러난다','그만둔다','취소','계속하기','지나친다','모른 척한다'];
addEventListener('keydown',e=>{if(!popOpen())return;if(e.key==='Escape'||e.key===' '||e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();const b=$('pfoot').querySelector('button');if(b)b.click()}},true);
addEventListener('keydown',e=>{if(!modalOpen()||popOpen())return;const inInput=e.target&&e.target.tagName==='INPUT';const bs=[...$('mfoot').querySelectorAll('button')].filter(b=>!b.disabled);
  if(e.key==='Escape'){const b=bs.find(b=>b.dataset.esc)||bs.find(b=>EXITS.includes(b.textContent))||(bs.length===1&&OKS.includes(bs[0].textContent)?bs[0]:null);e.preventDefault();e.stopImmediatePropagation();if(b)b.click();return}
  if((e.key===' '&&!inInput)||e.key==='Enter'){const b=bs.find(b=>OKS.includes(b.textContent));e.preventDefault();e.stopImmediatePropagation();if(b)b.click()}},true);
let modalQueue=[];
// 대화창 위에 뜨는 작은 창 (거절·돈 부족·능력치 등)
const popOpen=()=>$('popbg').style.display==='block';
function pop(title,html,buttons){$('ptitle').textContent=title;$('pbody').innerHTML=html;const f=$('pfoot');f.innerHTML='';
  for(const[l,fn]of(buttons||[['확인',closePop]])){const b=document.createElement('button');b.textContent=l;b.onclick=fn;f.appendChild(b)}
  $('popbg').style.display='block';if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}
function closePop(){$('popbg').style.display='none'}
// 지금 열린 창이 있으면 그 위에 바로 띄운다
function warn(t,x){if(modalOpen())pop(t,x.split('\n').map(l=>`<p>${esc(l)||'&nbsp;'}</p>`).join(''));else msg(t,x)}
function showModal(title,html,buttons=[['확인',closeModal]],wide){
  $('mtitle').textContent=title;$('mbody').innerHTML=html;const f=$('mfoot');f.innerHTML='';
  for(const[l,fn,dis]of buttons){const b=document.createElement('button');b.textContent=l;b.onclick=fn;if(dis)b.disabled=true;f.appendChild(b)}
  $('modalbg').style.display='block';if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
}
function closeModal(){closePop();$('modalbg').style.display='none';if(modalQueue.length){const q=modalQueue.shift();q()}else{if(mode==='sea')bottomSea();topBar()}}
function msg(t,x,after){const fn=()=>showModal(t,x.split('\n').map(l=>`<p>${esc(l)||'&nbsp;'}</p>`).join(''),[['확인',()=>{closeModal();after&&after()}]]);if(modalOpen())modalQueue.push(fn);else fn()}
function story(pages,done){let i=0;const show=()=>{const pg=pages[i];showModal(pg.title||'',`<div class="story"><canvas width="48" height="56" id="sf"></canvas><div class="t">${pg.who?`<div class="c">${esc(pg.who)}</div>`:''}${pg.text.split('\n').map(l=>`<p>${esc(l)}</p>`).join('')}</div></div>`,[[i<pages.length-1?'다음 ▶':'시작',()=>{i++;if(i<pages.length)show();else{closeModal();done&&done()}}]]);drawPortrait($('sf'),pg.face,pg.seed||3)};show()}

// ===== 항구 =====
function tryDock(p){
  paused=true;G.path=[];G.dest=null;
  if(p.minor==='ban'){G.rumored[p.id]=1;G.portExact[p.id]=1;showModal(`${p.n} — 들어갈 수 없다`,`<p>${esc(p.desc)}</p><p>${p.cul==='gu'?'원주민들이 바닷가에 모여 돌을 던지며 물러가라고 외친다.':'수비대의 배가 다가오며 물러가라고 외친다.'}</p><p class="d">조금 떨어진 해안에 몰래 배를 대고 물만 길어 갈 수는 있다. 들키면 쫓겨나고 벌금을 물거나 선원을 잃는다.</p>`,
    [['몰래 물만 긷는다',()=>{closeModal();sneakWater(p)}],['물러난다',closeModal]]);return}
  if(p.voc&&G.flags.dutchBan&&G.day<G.flags.dutchBan){msg('입항 거부',`${p.n}의 네덜란드 요새에서 포를 겨누며 경고한다.\n"타이오완의 일이 해결될 때까지 일본 배는 들어올 수 없다!"`);return}
  if(p.ming){showModal('해금령',`<p>명나라는 해금령으로 일본 배의 입항을 금하고 있다. 관헌의 눈을 피해 밀무역을 시도할 수 있다.</p><p class="d">성공하면 거래할 수 있지만 매입가가 1할 비싸진다. 들키면 은의 일부를 벌금으로 빼앗긴다.</p>`,
    [['밀무역을 시도한다',()=>{closeModal();if(Math.random()<.7){G.flags.smuggle=p.id;dock(p)}else{const f=Math.round(G.money.sol*.25+100);G.money.sol=Math.max(0,G.money.sol-f);G.fame=Math.max(0,G.fame-5);msg('발각!',`명나라 수군에게 들켰다! 벌금으로 은 ${fmt(f)}솔도를 빼앗기고 쫓겨났다.`)}}],['물러난다',closeModal]]);return}
  dock(p);
}
function sneakWater(p){dailyTick(true);if(Math.random()<.65){const cap=waterCap(),room=Math.floor((fleet().cap-cargoUsed())/WATERW);const add=Math.max(0,Math.min(cap-G.water,room));G.water+=add;addLog(`${p.n} 근처 해안에서 몰래 물을 길었다. (물 +${add})`);msg('몰래 물 긷기',`밤을 틈타 물을 길어 왔다. 물 +${add}단위.`)}
  else{const f=Math.round(G.money.sol*.1+50),lost=Math.min(G.crew-1,1+(Math.random()*2|0));G.money.sol=Math.max(0,G.money.sol-f);G.crew-=lost;G.fame=Math.max(0,G.fame-5);addLog(`${p.n}에서 물을 긷다 들켰다! 벌금 ${fmt(f)}솔도, 선원 ${lost}명이 붙잡혔다.`);msg('발각!',`수군에게 들켰다! 은 ${fmt(f)}솔도를 빼앗기고 선원 ${lost}명이 붙잡혔다.`)}topBar();bottomSea()}
function dock(p){
  if(G.voy&&(G.voy.dest===p.id||!G.voy.wps.length&&!G.voy.dest))G.voy=null;G.resume=null;G.docked=p.id;G.tow=0;G.pos={...portTrue(p)};G.est={...G.pos};G.err=0;G.path=[];G.dest=null;G.anchor=null;G.cf=null;G.halfSail=0;G.lastVisit=G.lastVisit||{};G.lastVisit[p.id]=G.day;chartOpen=false;mode='port';
  if(G.flags.smuggle&&G.flags.smuggle!==p.id)delete G.flags.smuggle;
  G.flags.cloveBought=0;G.curio={};if(!p.minor)takeSnap(p);
  if(p.korea){G.flags.wgUsed=0;G.tradeCap=wgLeft()>0?KOREA_CAP:0}
  if(p.river){for(let i=0;i<p.river;i++)dailyTick(false);addLog(`강을 ${p.river}일 동안 거슬러 올라갔다.`,false)}
  if(p.tw){const m=monthOf(G.day);G.flags.twJ=p.voc?1:(m>=2&&m<=6?Math.random()<.75:Math.random()<.15)?1:0;addLog(p.voc?'회사 요새 아래 정박지에 닻을 내렸다.':G.flags.twJ?'모래톱 안쪽에 명나라 밀무역선 몇 척이 닻을 내리고 있다.':'명나라 배는 보이지 않는다. 섬사람들만 사슴가죽을 들고 나왔다.')}
  const first=!G.visited[p.id];G.visited[p.id]=1;
  {let fee=0;for(const sh of G.fleet)fee+=shipStat(sh).cap/100*1.5;fee*=(['mm','mg','tr'].includes(p.cul)?1.5:p.id==='venice'?1.3:1)*(p.minor?(p.minor==='sup'||p.minor==='tav'?.4:0):1)*(G.flags.smuggle===p.id?2:1)*(fameTier()>=3?.5:1)*privFee(p)*(p.inland?0:1);fee=Math.round(fee);if(fee>0){if(G.money[p.cur]*curVal(p.cur)>=fee)G.money[p.cur]-=toLocal(fee,p.cur);else payBase(fee,p.cur);addLog(`입항세 ${J(moneyStr(p.cur,toLocal(fee,p.cur)),'을','를')} 냈다.`,false)}}
  if((G.morale??60)<30){const left=Math.round(G.crew*.15);G.crew-=left;if(left)addNews('선원 이탈',`사기가 떨어진 선원 ${left}명이 ${p.n}에서 배를 내렸다.`)}G.morale=Math.min(90,(G.morale??60)+3);G.seaD=0;if(G.morale>=30)G.flags.moraleWarn=0;
  fameCheck();dockKnow(p);chartCheck();svCheckDock(p);paxCheckDock(p);msDock(p);G.threat=null;if(first)addLog(`${p.n}에 처음 입항했다.`,false);else addLog(`${p.n}에 입항했다.`,false);
  portSite=null;showPort(p);Music.play(p.st);
  const q=[];
  if(first){const fm=p.minor?10:40;G.fame+=fm;q.push(()=>showModal(`새 항구 발견 — ${p.n}`,`${bannerBox(p)}<p>${esc(p.shock||p.desc)}</p><p class="y">명성 +${fm}</p>`,[['확인',closeModal]]));}
  // 소식 (멀리 있을수록 늦게 도착)
  const near=p.cul==='it';const fresh=[];
  for(const ev of EVENTS){if(!G.fired[ev.id]||G.seen[ev.id])continue;const delay=near?0:70;if(G.day>=dayNum(...ev.d)+delay){G.seen[ev.id]=1;fresh.push(ev);addNews(ev.t,ev.x)}}
  if(fresh.length)q.push(()=>showModal(`${p.n}에 전해진 소식`,fresh.map(ev=>`<p class="y">[${ev.d[0]}년 ${ev.d[1]}월] ${esc(ev.t)}</p><p>${esc(ev.x)}</p>`).join('')+(near?'':'<p class="d">먼 곳의 소식은 몇 달 늦게 전해진다.</p>'),[['확인',closeModal]]));
  // 의뢰 납품 알림
  {const od=p.minor?[]:deliverOrders(p);if(od.length){addNews('주문한 물건',od.join(' '));q.push(()=>msg(`${p.n} — 주문한 물건`,od.join('\n\n')))}}
  const can=G.contracts.filter(c=>c.to===p.id&&(G.cargo[c.g]||0)>=c.q);if(can.length)q.push(()=>msg('의뢰 납품 가능',`이 항구에 납품할 의뢰가 있다. 교역소에서 납품하자.`));
  peopleLeaveAtPort(p);hometownTalk(p);portMeetEvent(p);
  if(q.length){modalQueue.push(...q.slice(1));q[0]();if(first)setTimeout(()=>{const c=$('fb');if(c&&c.getContext)drawBanner(c,p.id,p.st)},0)}else if(modalQueue.length){const f=modalQueue.shift();f()}
  save();
}
const SHORTL={'다도구·다실':'다실','남은 경유 항로로 출항':'경유 출항','상관 세우기':'상관','개척지 세우기':'개척지','북부 타이완 개척지':'개척지','곤륜도 개척지':'개척지','푸꾸옥 개척지':'개척지'};
const shortL=l=>{const t=l.replace(/ \(.*\)$/,'');return SHORTL[t]||t};
// ===== 항구 화면 (GPT판 v0.5 배치: 그림 → 왼쪽 시설 목록 → 오른쪽 사람 한마디 → 장부) =====
// 그림은 아티팩트의 pics/ 파일. 못 불러오면 코드로 그린 풍경·초상으로 바꾼다
const PICS=[...Array(22)].map((_,i)=>`pics/${String(i).padStart(2,'0')}.webp`);
const PICBAD=new Set();
function picFail(el){PICBAD.add(+el.dataset.pic);if(el.id==='heroimg'){el.style.display='none';el.dataset.pic='';const p=G&&G.docked&&PD[G.docked];if(p)drawBanner($('banner'),p.id,p.st);return}
  const c=document.createElement('canvas');c.width=48;c.height=56;c.className=el.className;el.replaceWith(c);drawPortrait(c,el.dataset.npc||'pt',+el.dataset.seed||1)}
const CITY_PIC={livorno:0,florence:1,genoa:2,portovenere:7};
const TOWNS={livorno:[14,'하역인 마테오'],genoa:[15,'선박 중개인 루치아'],portovenere:[16,'선주 피에트로'],florence:[18,'서기 톰마소']};
const EU_CUL=['it','pr','ib','gr'];
let portSite=null; // {id:항구, k:고른 시설}
const baseL=l=>l.replace(/ \(.*\)$/,'');
const FAC2={'피렌체 다녀오기':'피렌체행','상인 조합':'조합','모직물 시장':'시장','대성당 공사장':'대성당','메디치 저택':'메디치','상관 세우기':'상관','특권 청원':'마오나','시뇨리아':'청원','물 긷기':'물 긷기'};
function portItems(p){
  const all=p.inland?inlandItems(p):p.minor?minorItems(p):p.tw?[['모래톱 장터',()=>trade(p)],['보급',()=>dockyard(p)],['해도',()=>openPortChart(p)],['선장실',cabin],['출항',()=>depart(p)]]:[['교역소',()=>trade(p)],['환전상',()=>exchange(p)],['주점',()=>tavern(p)],
    ...(p.yd?[['조선소',()=>{yTab='ships';shipyard(p)}]]:[]),['선착장 (보급·수리)',()=>dockyard(p)],
    ...(p.id==='livorno'?[[`피렌체 다녀오기 (${PD.florence.days}일)`,()=>goInland(PD.florence)]]:[]),
    ...(TEA_PORTS.includes(p.id)&&fameTier()>=1?[['다도구·다실',()=>teaRoom(p)]]:[]),...(['genoa'].includes(p.id)&&fameTier()>=2?[['특권 청원 (마오나)',()=>privRoom(p)]]:[]),
    ...(ventHere(p)?[['모험 사업',()=>ventures(p)]]:[]),...(JTOWN.includes(p.id)&&(G.out&&G.out[p.id]||fameTier()>=3)?[[G.out&&G.out[p.id]?'상관':'상관 세우기',()=>outpost(p)]]:[]),...(p.guild?[['상인 조합 (의뢰)',()=>guild(p)]]:[]),...(p.permit?[['번청 (조선 도항 허가)',()=>permit(p)]]:[]),
    ...(G.voy&&G.voy.dest!==p.id?[[`남은 경유 항로로 출항 (→${G.voy.dest?PD[G.voy.dest].n:'정한 바다'})`,()=>{const v=G.voy;cmdDialog(v.dest?PD[v.dest]:null,v.tx,v.ty,{go:true})}]]:[]),
    ['해도',()=>openPortChart(p)],['선장실',cabin],['출항',()=>depart(p)]];
  const isCmd=l=>/^(해도|선장실|출항)$/.test(l)||l.startsWith('남은 경유 항로로')||(p.inland&&l.startsWith(PD[p.home].n+'로'));
  const fac=[],cmd=[];for(const it of all)(isCmd(it[0])?cmd:fac).push(it);return{fac,cmd}}
// 시설마다: [그림, 얼굴, 누구, 한마디, 장부 버튼]  (그림 -1 = 도시 그림, 얼굴 null = 코드 초상)
function facScene(p,l,fn){const k=baseL(l);if(k==='메디치 저택'||k==='대성당 공사장')return figScene(p,k);
  const tus=['livorno','florence','piombino'].includes(p.id),office=tus?10:9,eu=EU_CUL.includes(p.cul);
  const S={
   '교역소':[9,21,'교역소 상인','짐을 풀어 보시지요. 오늘 값은 이 장부에 적어 두었습니다.','거래 장부 펼치기'],
   '모직물 시장':[9,21,'모직물 상인','양모 조합 공방에서 나온 천이 오늘도 산더미요. 사 가시겠소, 팔 물건이 있소?','거래 장부 펼치기'],
   '모래톱 장터':[-1,null,'장터 사람','물건을 펼쳐 놓았소.','거래 장부 펼치기'],
   '환전상':[office,18,'환전상','금화든 은화든 저울에 올려 보시오. 수수료는 정직하게 받소.','환전 장부 펼치기'],
   '주점':[8,20,'주점 주인','먼 길 오셨소. 부두 쪽 자리가 방금 비었소. 선원을 찾소, 소문을 찾소?','주점 둘러보기'],
   '조선소':[11,19,'조선공','저 배의 용골을 한번 보시오. 실을 짐에 맞는 배를 골라 드리지.','배 살펴보기'],
   '선착장':[-1,eu?14:null,'부두지기','물을 채우고 밧줄을 살펴봅시다. 출항 전에 필요한 게 있소?','배 정비하기'],
   '보급':[-1,null,'부두지기','물과 식량이라면 여기서 채우시오.','배 정비하기'],
   '물 긷기':[-1,eu?14:null,'뱃사람','샘이 저 바위 뒤에 있소. 하루면 물통을 다 채울 거요.','물 긷기 (하루)'],
   '상인 조합':[office,16,'조합의 원로','기한 안에 물건을 대 주면 보수는 넉넉하오. 맡아 볼 일을 고르시오.','의뢰 장부 펼치기'],
   '상관':[office,18,'상관 서기','어느 물건을 맡기실 겁니까? 지난 거래도 여기서 살펴보실 수 있습니다.','상관 장부 펼치기'],
   '상관 세우기':[office,18,'건물 주인','이 건물을 빌려 상관을 여시려오? 창고도 딸려 있소.','상관 세우기'],
   '특권 청원':[office,16,'마오나의 서기','키오스 마오나의 지분 이야기라면 이리 오시오. 아무에게나 내주는 몫은 아니오.','청원서 내기'],
   '시뇨리아':[10,18,'시뇨리아의 서기','공화국에 청원할 일이 있으시오? 서류부터 갖춰 오시오.','청원서 내기'],
   '피렌체 다녀오기':[6,17,'운송인 안나','아르노강 강배에 짐을 옮겨 실어 드릴게요. 피사를 지나 피렌체까지 나흘이면 닿아요. 배는 여기 두고 가시면 돼요.','강배 타기']
  }[k]||[-1,null,k,'',k+' 들어가기'];
  let line=S[3];if(talk(p)===0&&S[3])line=`(알아들을 수 없는 말로 무언가 말한다. 손짓을 보니 '${S[4]}'를 권하는 것 같다.)`;
  return{img:S[0],face:S[1],who:S[2],line,acts:[[S[4],fn,1]]}}
// 피렌체의 역사 인물 (생몰·사건은 사실, 만남과 대사는 게임용 창작)
function figScene(p,k){const ids=k==='메디치 저택'?['gio','cos']:['bru'];const f=FIG.find(x=>ids.includes(x.id)&&x.on());const img=k==='메디치 저택'?10:13;
  if(!f)return{img,face:18,who:'저택의 서기',line:G.day>=dayNum(1433,9,7)&&G.day<dayNum(1434,10,6)?'코시모 님은 피렌체에서 쫓겨나 지금은 안 계십니다. 돌아오실 날만 기다리고 있지요.':'오늘은 주인께서 손님을 맞지 않으십니다.',acts:[]};
  const again=G.fig&&G.day-(G.fig[f.id]??-1e9)<120;
  return{img,face:f.pic,npc:f.face,seed:f.seed,who:f.n,role:f.where,line:f.line,acts:[[again?'인사만 나누기 (하루)':'찾아뵙기 (하루)',()=>meet(p,f),1]]}}
function townScene(p){const t=TOWNS[p.id],eu=EU_CUL.includes(p.cul);
  return{img:-1,face:t?t[0]:eu?[14,16,17,15][hashStr(p.id)%4]:null,who:t?t[1]:`${p.n} 사람`,line:talkLine(p),acts:[],hint:'왼쪽에서 갈 곳을 고르세요. 해도·선장실·출항은 아래 명령줄에 있습니다.'}}
function heroSet(p,i){const h=$('heroimg');if(i==null||i<0)i=CITY_PIC[p.id]??-1;
  if(i>=0&&!PICBAD.has(i)){if(h.dataset.pic!==String(i)){h.dataset.pic=i;h.src=PICS[i]}h.style.display='block'}
  else{h.style.display='none';h.dataset.pic='';drawBanner($('banner'),p.id,p.st)}}
function bannerBox(p){const i=CITY_PIC[p.id];return i!=null&&!PICBAD.has(i)?`<img class="bannerbox" id="fb" src="${PICS[i]}" alt="" style="aspect-ratio:320/110">`:`<canvas class="bannerbox" width="320" height="90" id="fb"></canvas>`}
function showPort(p){
  $('map').style.display='none';$('port').style.display='block';
  if(!portSite||portSite.id!==p.id)portSite={id:p.id,k:null};
  const{fac,cmd}=portItems(p);
  if(portSite.k&&!fac.some(x=>x[0]===portSite.k))portSite.k=null;
  const cur=portSite.k?fac.find(x=>x[0]===portSite.k):null;
  const sc=cur?facScene(p,cur[0],cur[1]):townScene(p);
  heroSet(p,sc.img);portHead(p);
  const m=$('pmenu');m.innerHTML='';const two=fac.length>(TOUCH?6:8);m.classList.toggle('two',two);
  for(const[l,fn]of fac){const b=document.createElement('button');b.textContent=two?(FAC2[baseL(l)]||baseL(l)):baseL(l);b.title=l;if(l===portSite.k){b.className='act';b.setAttribute('aria-current','location')}
    b.onclick=()=>{if(portSite.k===l)fn();else{portSite.k=l;showPort(p)}};if(p.korea&&!G.tradeCap&&l==='교역소')b.disabled=true;m.appendChild(b)}
  portTalk(p,sc);
  const back=cur?`<button id="bback">◀ ${p.inland?'거리로':'부두로'}</button>`:'';
  $('bottom').innerHTML=`<span class="cap">${G.path.length?`<span class="y">다음 항해: ${G.dest?esc(PD[G.dest].n):'지정한 바다'} (${CMODE[G.cmd.mode]} · ${POL[G.cmd.pol].n})</span>`:esc(p.desc)}</span>${back}`+
    cmd.map((c,i)=>`<button data-cmd="${i}"${c[0]==='출항'||c[0].startsWith('남은 경유')?' class="embark"':''} title="${esc(c[0])}">${esc(shortL(c[0]))}</button>`).join('')+`<button id="bmn">메뉴</button><button id="bm">♪</button>`;
  $('bottom').querySelectorAll('[data-cmd]').forEach(b=>b.onclick=cmd[+b.dataset.cmd][1]);
  if($('bback'))$('bback').onclick=()=>{portSite.k=null;showPort(p)};
  $('bm').onclick=()=>Music.toggle();$('bmn').onclick=sysMenu;topBar();
}
function portTalk(p,sc){const npc=sc.npc||PORT_NPC[p.id]||'pt',seed=sc.seed||hashStr(p.id);
  const fh=sc.face!=null&&!PICBAD.has(sc.face)?`<img class="face" src="${PICS[sc.face]}" data-pic="${sc.face}" data-npc="${npc}" data-seed="${seed}" alt="" onerror="picFail(this)">`:'<canvas class="face" width="48" height="56"></canvas>';
  const t=$('ptalk');t.innerHTML=`${fh}<div class="voice"><div class="who">${esc(sc.who)}${sc.role?` <span class="d">· ${esc(sc.role)}</span>`:''}</div><div class="line">${(sc.line||'').split('\n').map(l=>`<p>${esc(l)}</p>`).join('')}</div><div class="choices"></div></div>`;
  const c=t.querySelector('canvas.face');if(c)drawPortrait(c,npc,seed);
  const ch=t.querySelector('.choices');for(const[l,fn,main]of sc.acts||[]){const b=document.createElement('button');b.textContent=l;if(main)b.className='main';b.onclick=fn;ch.appendChild(b)}
  if(!(sc.acts||[]).length&&sc.hint)ch.innerHTML=`<span class="d">${esc(sc.hint)}</span>`}
// --- 내륙 도시 (피렌체): 배는 강 하구 항구에 두고 다녀온다 ---
function inlandItems(p){return[['모직물 시장',()=>trade(p)],['환전상',()=>exchange(p)],['메디치 저택',()=>{const f=FIG.find(x=>['gio','cos'].includes(x.id)&&x.on());if(f)meet(p,f)}],['대성당 공사장',()=>meet(p,FIG.find(x=>x.id==='bru'))],...(fameTier()>=2?[['시뇨리아 (특권 청원)',()=>privRoom(p)]]:[]),['상인 조합 (의뢰)',()=>guild(p)],['선장실',cabin],[`${PD[p.home].n}로 (${p.days}일)`,()=>backFromInland(p)]]}
function goInland(p){const h=PD[p.home];showModal(`${p.n}로`,`<p>배는 ${esc(h.n)}에 두고, 짐은 강배에 옮겨 싣고 아르노강을 따라 ${esc(p.n)}로 간다. ${p.days}일 걸린다.</p><p class="d">배에 실린 짐은 강배로 함께 간다. 선원들은 ${esc(h.n)}에서 쉰다.</p>`,
  [['간다',()=>{closeModal();for(let i=0;i<p.days;i++){dailyTick(false);G.morale=Math.min(90,(G.morale??60)+2)}addLog(`아르노강을 따라 ${p.days}일 만에 ${p.n}에 닿았다.`,false);dock(p)}],['그만둔다',closeModal]])}
function backFromInland(p){const h=PD[p.home];for(let i=0;i<p.days;i++){dailyTick(false);G.morale=Math.min(90,(G.morale??60)+2)}G.docked=h.id;G.lastVisit[h.id]=G.day;portSite=null;addLog(`${p.days}일 만에 ${h.n}로 돌아와 배에 올랐다.`,false);showPort(h);Music.play(h.st);save()}
// --- 피렌체의 사람들 (역사 인물: 생몰·사건은 사실, 만남과 대사는 게임용 창작) ---
const FIG=[
 {id:'gio',n:'조반니 디 비치 데 메디치',face:'pt',seed:21,pic:3,line:'자네가 떠난 뒤에 누가 물건을 받아 줄지, 그 이름부터 듣고 싶군.',where:'은행가 · 메디치 은행',on:()=>G.day<dayNum(1429,2,20)},
 {id:'bru',n:'필리포 브루넬레스키',face:'nl',seed:33,pic:4,line:'긴 들보를 배에서 내릴 때, 자네들 배에서는 어느 쪽 밧줄을 먼저 푸나?',where:'건축가 · 대성당 공사장',on:()=>true},
 {id:'cos',n:'코시모 데 메디치',face:'pt',seed:47,pic:5,line:'다음 편지가 닿기 전에 배가 먼저 떠나는 수도 있지. 자네의 서쪽 항구 사정은 어떤가?',where:'은행가 · 메디치 저택',on:()=>G.day>=dayNum(1429,2,21)&&!(G.day>=dayNum(1433,9,7)&&G.day<dayNum(1434,10,6))}];
function figures(p){G.fig=G.fig||{};const av=FIG.filter(f=>f.on());
  const away=G.day>=dayNum(1433,9,7)&&G.day<dayNum(1434,10,6)?'<p class="d">코시모 데 메디치는 피렌체에서 쫓겨나 지금은 없다.</p>':'';
  showModal(`${p.n} — 사람들 만나기`,`<p>찾아가 이야기를 나누면 하루가 지난다.</p>${av.map(f=>`<div class="story" style="margin:4px 0"><canvas width="48" height="56" data-fg="${f.id}"></canvas><div class="t"><p class="y">${esc(f.n)}</p><p class="d">${esc(f.where)}</p><button data-meet="${f.id}">찾아간다</button></div></div>`).join('')}${away}`,[['돌아간다',closeModal]]);
  document.querySelectorAll('canvas[data-fg]').forEach(c=>{const f=FIG.find(x=>x.id===c.dataset.fg);drawPortrait(c,f.face,f.seed)});
  $('mbody').querySelectorAll('[data-meet]').forEach(b=>b.onclick=()=>meet(p,FIG.find(x=>x.id===b.dataset.meet)))}
function meet(p,f){if(!f)return;G.fig=G.fig||{};dailyTick(false);const k=f.id,last=G.fig[k]??-1e9,again=G.day-last<120;G.fig[k]=G.day;let t='',fx='';
  if(k==='gio'){const best=Object.entries(G.rel||{}).filter(([id])=>PD[id]&&!PD[id].minor&&id!=='livorno'&&id!=='florence').sort((a,b)=>b[1]-a[1])[0];
    t='"장사는 물건보다 사람을 고르는 일이오. 누구에게 거래를 맡길지, 그 사람이 내 이름을 어떻게 쓸지 늘 생각하시오. 은행도 마찬가지요."';
    if(!again&&best&&best[1]>8000){relAdd(PD[best[0]],20000);fx=`조반니가 ${PD[best[0]].n}의 믿을 만한 상인을 소개해 주었다. (그곳 거래처 관계가 깊어졌다)`}else if(!again){G.fame+=3;fx='조반니가 이름을 기억해 두겠다고 했다. (명성 +3)'}}
  else if(k==='bru'){const y=dDate(G.day).getUTCFullYear(),sunk=G.day>=dayNum(1428,6,1);
    t=sunk?'"내 큰 강배가 대리석을 싣고 가다 아르노강에 가라앉았소. 그래도 둥근 지붕은 올라가오. 쇠로 만든 고리와 사슬이 더 있어야 하오."':'"긴 들보를 배에서 내릴 때 당신네 뱃사람들은 어떻게 하오? 나는 강에 띄울 큰 배를 만들었소. 대리석을 싣고 아르노강을 거슬러 올라올 거요."';
    const iron=G.cargo.iron||0;if(!again&&iron>=5){const q=Math.min(iron,20),v=Math.round(GD.iron.b*q*3);G.cargo.iron-=q;if(!G.cargo.iron){delete G.cargo.iron;delete G.cost.iron}G.money.sol+=v;G.fame+=5;fx=`대성당 공사에 쓸 쇠 ${q}상자를 세 배 값 ${fmt(v)}솔도에 사 갔다. (명성 +5)`}
    else if(!again){G.fame+=2;fx='공사장의 거대한 기중기를 구경했다. (명성 +2) 쇠를 가져오면 비싸게 사 줄 것 같다.'}}
  else if(k==='cos'){const n=Object.keys(G.visited).length,back=G.day>=dayNum(1434,10,6);
    t=back?'"돌아왔소. 1년 동안 베네치아에서 많은 것을 보았지. 이제 피렌체는 바다 너머를 더 멀리 봐야 하오."':'"요즘 항구들은 어떻소? 알렉산드리아의 후추 값, 제노바 사람들의 움직임… 편지보다 뱃사람의 말이 빠르오."';
    if(!again&&n>=12&&!hasPriv('medici')){G.priv=G.priv||{};G.priv.medici={d:G.day};G.fame+=10;fx=`${n}개 항구의 소식을 전하자, 코시모가 메디치 은행 신용장을 써 주었다! (환전 수수료 절반 · 명성 +10)`}
    else if(!again){G.fame+=3;fx=`항구 소식을 전했다. (명성 +3)${n<12?' 더 많은 항구를 다녀 보면 코시모가 크게 쓸 것 같다.':''}`}}
  if(again)fx='얼마 전에 만났다. 짧게 인사만 나누었다.';
  const face=PICBAD.has(f.pic)?'<canvas width="48" height="56" id="fgc"></canvas>':`<img src="${PICS[f.pic]}" data-pic="${f.pic}" data-npc="${f.face}" data-seed="${f.seed}" alt="" onerror="picFail(this)">`;
  showModal(f.n,`<div class="story">${face}<div class="t"><p>${esc(t)}</p><p class="g">${esc(fx)}</p></div></div>`,[['돌아간다',()=>{closeModal();showPort(p)}]]);if($('fgc'))drawPortrait($('fgc'),f.face,f.seed);topBar()}

const MINORT={anch:'정박지 — 물만 길을 수 있다',sup:'보급항 — 식량·물·수리',tav:'주점이 있는 포구 — 보급·사람·소문·해도',ev:'',ban:'이국 배 금지'};
const inPeriod=(a,b)=>G.day>=dayNum(...a)&&G.day<dayNum(...b);
const GADO=[[1622,8,1],[1637,3,1]],PENGHU=[[1622,7,1],[1624,9,1]],EIC=[[1613,6,1],[1624,1,1]];
function minorItems(p){const a=minorItems0(p);if(!COL_SITES[p.id])return a;const c=G.col&&G.col[p.id];if(!c&&fameTier()<3)return a;const D='선착장 (보급·수리)';const r=[[c?COL_SITES[p.id].n:'개척지 세우기',()=>colony(p)],...a];if(c&&!r.some(x=>x[0]===D))r.splice(1,0,[D,()=>dockyard(p)]);return r}
function minorItems0(p){const E=[...(G.voy&&G.voy.dest!==p.id?[[`남은 경유 항로로 출항 (→${G.voy.dest?PD[G.voy.dest].n:'정한 바다'})`,()=>{const v=G.voy;cmdDialog(v.dest?PD[v.dest]:null,v.tx,v.ty,{go:true})}]]:[]),['해도',()=>openPortChart(p)],['선장실',cabin],['출항',()=>depart(p)]];const W=['물 긷기 (하루)',()=>minorWater(p)],D=['선착장 (보급·수리)',()=>dockyard(p)];
  if(p.id==='hirado')return[['주점',()=>tavern(p)],[inPeriod(...EIC)?'상관 (네덜란드·영국)':'상관 (네덜란드)',()=>factory(p)],D,...E];
  if(p.id==='gado')return inPeriod(...GADO)?[['동강진 군영',()=>gadoCamp(p)],W,...E]:[W,...E];
  if(p.id==='penghu')return inPeriod(...PENGHU)?[['네덜란드 요새',()=>penghuFort(p)],W,...E]:[D,...E];
  if(p.minor==='tav')return[['주점',()=>tavern(p)],...(TEA_PORTS.includes(p.id)&&fameTier()>=1?[['다도구·다실',()=>teaRoom(p)]]:[]),D,...E];if(p.minor==='sup')return[D,...E];return[W,...E]}
function minorWater(p){const cap=waterCap(),room=Math.floor((fleet().cap-cargoUsed())/WATERW);const add=Math.max(0,Math.min(cap-G.water,room));if(add<=0){warn('물 긷기',cap-G.water<=0?'물통이 이미 가득하다.':'짐이 너무 많아 물을 더 실을 자리가 없다.');return}
  dailyTick(false);G.water+=add;addLog(`${p.n}에서 하루를 들여 물을 길었다. (물 +${add})`,false);msg('물 긷기',`하루를 들여 물을 길었다. 물 +${add}단위 (${waterDays()}일치).`);topBar();showPort(p)}
function visitKey(p){return p.id+':'+((G.lastVisit&&G.lastVisit[p.id])||0)}
function gadoCamp(p){const k=visitKey(p);G.flags.ev=G.flags.ev||{};const done=G.flags.ev[k];const late=G.day>=dayNum(1629,7,1);const mult=late?2:3.5,fp=foodPrice(PD.nagasaki)*mult;const can=Math.max(0,Math.floor(G.prov-foodRate()*8));
  showModal('동강진 군영',`<p>${late?'모문룡이 처형된 뒤 군영은 어수선하다. 그래도 군량은 늘 모자라다.':'요동을 잃은 명나라 장수 모문룡이 이 섬에 군영을 세웠다. 피란민과 병사가 섬을 가득 메웠고, 군량이 늘 모자라다.'}</p>
   <p>군량을 사겠다고 한다. 식량 1단위에 은 <span class="y">${fp.toFixed(1)}솔도</span> (나가사키의 ${mult}배).</p><p class="d">돌아갈 식량(8일치)은 남겨 둔다. 팔 수 있는 식량: ${can}단위</p>${done?'<p class="d">이번에 들른 동안에는 이미 거래했다.</p>':''}`,
   [[`식량 ${can}단위 팔기`,()=>{if(done||!can)return;const v=Math.round(can*fp);G.prov-=can;G.money.sol+=v;G.fame+=3;G.flags.ev[k]=1;addLog(`동강진에 식량 ${can}단위를 팔아 은 ${fmt(v)}솔도를 받았다.`);
      const z=['ykr','boh','sdg'].find(z=>((G.cpc&&G.cpc[z])||0)<CP_MAX&&zoneQ(z)<.7);let ex='';if(z&&Math.random()<.6){addChartPiece(z);ex=`

군영의 장교가 고맙다며 ${ZD[z].n}의 해도 한 장을 건넸다.`}
      closeModal();msg('군량 거래',`식량 ${can}단위를 팔아 은 ${fmt(v)}솔도를 받았다.${ex}`);topBar()},!!done||!can],['돌아간다',closeModal]])}
function penghuFort(p){const k=visitKey(p);G.flags.ev=G.flags.ev||{};const done=G.flags.ev[k];const knows=G.visited.yuegang||G.visited.taiwan||G.visited.macau;
  showModal('펑후의 네덜란드 요새',`<p>네덜란드 동인도회사가 섬에 흙 요새를 쌓고 명나라에 교역을 요구하며 해협의 배를 막고 있다. 요새의 상관원이 명나라 배와 해안의 사정을 묻는다.</p>${knows?'<p class="d">푸젠이나 타이완, 마카오에서 본 것을 알려 주면 대가를 줄 것이다. 다만 명나라 쪽에 알려지면 좋을 게 없다.</p>':'<p class="d">알려 줄 만한 것이 없다.</p>'}${done?'<p class="d">이번에 들른 동안에는 이미 만났다.</p>':''}`,
   [['아는 것을 알려 준다',()=>{if(done||!knows)return;G.flags.ev[k]=1;G.fame=Math.max(0,G.fame-3);const got=[];for(const z of['pgh','twe','fuj'])if(got.length<2&&((G.cpc&&G.cpc[z])||0)<CP_MAX&&zoneQ(z)<.7&&addChartPiece(z))got.push(ZD[z].n);
      closeModal();addLog(`펑후의 네덜란드 요새에 해안 사정을 알려 주었다.${got.length?' 해도 사본을 받았다.':''}`);msg('네덜란드 요새',got.length?`상관원이 고맙다며 ${got.join('·')}의 해도 사본을 베껴 주었다.`:'상관원이 고개를 끄덕였지만, 줄 것은 없다고 한다.')},!!done||!knows],['돌아간다',closeModal]])}
function factory(p){const eic=inPeriod(...EIC),pre=G.day<dayNum(...EIC[0]);const zs=['twe','luz','par','mlk','jav'];
  showModal('히라도 상관',`<p>${eic?'바닷가에 네덜란드 상관과 영국 상관이 나란히 서 있다. 두 회사는 서로를 몹시 미워한다.':pre?'1609년에 문을 연 네덜란드 상관이 있다. 붉은 머리 사람들은 아직 이곳뿐이다.':'네덜란드 상관만 남았다. 영국 상관은 1623년에 문을 닫고 떠났다.'}</p><p>상관원들은 남쪽 바다의 해도를 가지고 있다. 값만 맞으면 사본을 베껴 준다.</p>`,
   [['해도 사본 사기',()=>chartShop(p,zs,eic?'네덜란드·영국 상관의 해도 사본':'네덜란드 상관의 해도 사본',eic?1.3:1.5)],['돌아간다',closeModal]])}
function portHead(p){const L=langLine(p),k=portSite&&portSite.id===p.id&&portSite.k?baseL(portSite.k):null;const z=p.inland?'토스카나':(zoneLL(p.lat,p.lon)||{n:'바다'}).n;
  $('ploc').textContent=k?`${p.n} · ${p.inland?'내륙':'항구'}`:`${z} · ${p.inland?'내륙':'정박 중'}`;
  $('pname').textContent=k||p.n;const c=[`${CUR[p.cur].n}(${CUR[p.cur].u}) 통용 · <span class="${['r','y','g'][L.t]}">${esc(L.txt)}</span>`,...portConds(p)];const el=$('pcond');el.innerHTML=c.map(x=>`<div>${x}</div>`).join('');el.style.display=c.length?'block':'none'}
// 항구의 특수 조건 (항구 화면 왼쪽 위에 늘 보인다)
function portConds(p){const c=[];if(!p.minor&&G.visited[p.id]){c.push(`거래처: ${REL_N[relLv(p)]} · 한도 ×${capMul(p).toFixed(1)}`)}{const od=(G.orders||[]).filter(o=>o.p===p.id);if(od.length)c.push(`<span class="g">선주문: ${od.map(o=>GD[o.g].n+' '+o.q+(o.ready>G.day?` (${o.ready-G.day}일 뒤)`:' (준비됨)')).join(', ')}</span>`)}if(G.out&&G.out[p.id])c.push(`<span class="g">상관: 자금 ${fmt(G.out[p.id].fund)}솔도 · 창고 ${fmt(whUsed(G.out[p.id]))}관</span>`);if(G.col&&G.col[p.id]){const k=G.col[p.id];c.push(`<span class="g">${COL_SITES[p.id].n} (${COL_LV[k.lv].n}): 자금 ${fmt(k.fund)}솔도 · 방비 ${colDef(k)}</span>`)}if(p.minor&&MINORT[p.minor])c.push(`<span class="c">${MINORT[p.minor]}</span>`);
  for(const x of (G.surveys||[])){const ok=zoneScore(x.z)>=x.tgt,here=x.from===p.id;c.push(`<span class="${ok?'g':ctCls(svLeft(x))}">${here&&ok?'▶ 다 그렸다 — 이 항구에 해도를 바칠 수 있다 · ':''}${esc(svLine(x))}</span>`)}
  for(const k of G.contracts){const d=ctLeft(k),here=k.to===p.id;c.push(`<span class="${here?'g':ctCls(d)}">${here?'▶ 이 항구에 납품할 의뢰 — 교역소에서 납품 · ':'의뢰: '}${esc(ctLine(k))}</span>`)}
  if(p.korea){if(!permitOk())c.push('<span class="r">쓰시마 허가가 없다 — 거래할 수 없다 (물·식량만)</span>');else c.push(`쓰시마 허가 ${dateStr(G.permitUntil)}까지 · 남은 입항 <span class="y">${wgLeft()+(G.flags.wgUsed?0:0)}/${wgVisits()}번</span>${G.flags.wgUsed?' (이번 입항 사용 중)':''} · 이번 입항 남은 한도 <span class="y">${fmt(G.tradeCap)}솔도</span>`);if(permitOk()&&!wgLeft()&&!G.flags.wgUsed)c.push('<span class="r">올해 입항 횟수를 다 썼다 — 허가를 새로 받아야 한다</span>')}
  if(p.ming)c.push('해금령 — 일본 배는 밀무역만 가능 (매입가 1할 비쌈)');
  if(p.voc&&!p.tw)c.push(`정향은 회사 독점 — 이번 입항에 ${Math.max(0,((p.id==='ambon'?25:10)*(fameTier()>=4?2:1))-(G.flags.cloveBought||0))}상자까지`);
  if(p.voc&&G.flags.dutchBan&&G.day<G.flags.dutchBan)c.push(`<span class="r">네덜란드 항구 입항 금지 ${dateStr(G.flags.dutchBan)}까지</span>`);
  if(p.tw)c.push(p.voc?'회사 요새 — 사고팔 때 통행세 1할':G.flags.twJ?'<span class="g">명나라 밀무역선이 와 있다</span> — 생사·설탕을 살 수 있다':'명나라 배가 없다 — 사슴가죽만 거래 (보통 2~6월에 온다)');
  if(p.cold)c.push('그리스도교 상인을 보는 눈이 냉랭하다 — 판매가 1할 5푼 낮음');
  if(p.river)c.push(`강 항구 — 오갈 때 각각 ${p.river}일 걸린다`);
  if(p.free)c.push('누구에게나 열린 항구 — 회사 독점 밖의 정향·육두구');
  if(p.lender)c.push('상인 조합에서 해상 대부(항해 출자)을 받을 수 있다');
  if(p.id==='ayutthaya'&&fameTier()>=4)c.push('<span class="g">왕실 직거래 — 매입가 1할 인하</span>');
  return c}
function talkLine(p){
  const t=talk(p);
  if(p.korea&&!G.tradeCap)return permitOk()&&!wgLeft()&&!G.flags.wgUsed?'올해 귀 상회 몫의 거래는 이미 끝났소. 쓰시마 번에서 허가를 새로 받아 오시오.':permitOk()?'이번 입항에 허락된 거래는 다 하셨소.':'쓰시마 번의 허가 없이는 거래할 수 없소. 물과 식량만 받아 가시오.';
  if(p.id==='gado'&&inPeriod(...GADO))p={...p,greet:'군량을 싣고 왔소? 값은 넉넉히 쳐 주겠소.'};if(p.id==='penghu'&&inPeriod(...PENGHU))p={...p,greet:'붉은 머리들이 섬에 요새를 쌓았소. 조심하시오.'};
  if(t===0)return`${p.greet.split(/[.!?]/)[0]}… (무슨 말인지 알아들을 수 없다. 통역이 있으면 좋을 텐데.)`;
  if(t===1)return`${p.greet}\n(이탈리아 상관 사람이 대신 말을 옮겨 준다. 거래는 조금 불리하다.)`;
  return p.greet;
}
function depart(p){
  if(G.crew<fleet().cmin*.5){msg('출항 불가','선원이 너무 적어 배를 움직일 수 없다. 주점에서 선원을 모집하자.');return}
  const go=()=>{if(p.river){for(let i=0;i<p.river;i++)dailyTick(false);addLog(`강을 ${p.river}일 동안 내려왔다.`,false)}G.docked=null;mode='sea';G.flags.depDay=G.day;{const ex=harborExit(p),o=portTrue(p);G.pos={x:ex.x,y:ex.y};if(Math.hypot(ex.x-o.x,ex.y-o.y)>.05)addLog('항구 뱃사람들이 배를 끌어 항구 어귀까지 내보냈다.',false)}G.est={...G.pos};G.err=.1;wake=[];for(const q of PORTS)G.flags['pv_'+q.id]=Math.hypot(portTrue(q).x-G.pos.x,portTrue(q).y-G.pos.y)<=vis()?1:0;G.bear=openSeaBearing();G.targetBear=null;G.tow=1;G.manual=1;keys.a=keys.d=0;G.flags.landVis=1;chartOpen=false;rollWeather();addLog(`${J(p.n,'을','를')} 떠났다. 날씨 ${WX[G.wx].n}.`,false);delete G.flags.smuggle;$('port').style.display='none';$('map').style.display='block';paused=!G.path.length;G.anchor=null;G.cf=null;G.halfSail=0;if(G.path.length){G.manual=0;addLog(`${G.dest?J(PD[G.dest].n,'으로','로'):'정한 바다로'} 항해를 시작한다. (${CMODE[G.cmd.mode]} · ${POL[G.cmd.pol].n})`,false)}Music.play('sea');bottomSea();topBar()};
  if(foodDays()<6||waterDays()<4){showModal('식량·물 부족',`<p>식량 ${foodDays()}일, 물 ${waterDays()}일 치밖에 없다. 그래도 출항할까?</p>`,[['출항한다',()=>{closeModal();go()}],['그만둔다',closeModal]]);return}
  if(p.id==='nagasaki'&&G.flags.hosho){if(!payBase(300,'sol')){msg('봉서 비용','봉서 발급 비용 300솔도가 없어 출항할 수 없다.');return}addNews('봉서 발급','출항 허가 비용 300솔도를 냈다.')}
  go();
}

// --- 언어 표시 ---
function langMark(p){return LANGMARK[talk(p)]}
function langLine(p){
  const t=talk(p);const names=p.langs.map(l=>LANGS[l]).join('·');
  const why=t===2?(p.langs.includes('it')?'이탈리아어가 통한다':'통역이 있다'):t===1?'이탈리아 상관(폰다코) 사람이 말을 옮겨 준다':'말이 통하지 않는다';
  return{t,txt:`${LANGMARK[t]} ${names} — ${why}`};
}
const KOREA_CAP=3000;
// --- 교역소 ---
let tSel=null,tQty=1;
function canBuyStock(p,g){return p.prod[g]&&inSeason(g)&&!twShut(p,g)?Math.max(0,Math.floor(G.market[p.id][g]-s0(p,g)*.2)):0}
// 이익이 가장 큰 판매 수량 (제값까지만 팔지, 급매까지 다 팔지)
function bestSell(p,g){const ms=maxSell(p,g),cost=G.cost[g]||0;let best=0,bv=-1e18;for(const q of[Math.min(ms,capLeft(p,g,'s')),ms]){if(q<=0)continue;const v=quoteSell(p,g,q)-cost*q;if(v>bv){bv=v;best=q}}return best}
function maxSell(p,g){let q=G.cargo[g]||0;const lv=knowLv(p,g);if(!lv)return 0;if(lv===1)q=Math.min(q,Math.max(0,4-((G.curio||{})[p.id+':'+g]||0)));if(p.korea){while(q>0&&quoteSell(p,g,q)>G.tradeCap+1e-6)q--}return q}
let tTab='buy';
// 시세 장부: 교역소에 들를 때마다 이 항구의 값을 적어 둔다 (은 솔도 기준)
function recordLedger(p){G.ledger=G.ledger||{};const e={d:G.day,buy:{},sell:{}};
  for(const g of GOODS){const st=G.market[p.id][g.id];if(p.prod[g.id]&&inSeason(g.id)&&!twShut(p,g.id))e.buy[g.id]=Math.round(unitBase(p,g.id,st)*buyMul(p)*bx(p,g.id));
    const lv=knowLv(p,g.id);if(!p.prod[g.id]&&lv>=2&&(p.dem[g.id]||lv===3))e.sell[g.id]=Math.round(unitBase(p,g.id,st)*sellMul(p)*novF(p,g.id))}
  G.ledger[p.id]=e}
function seekLine(p){if(talk(p)===0)return'<p class="d">말이 통하지 않아 이곳 사람들이 무엇을 찾는지 알 수 없다.</p>';
  const s=GOODS.filter(g=>!p.prod[g.id]&&knowLv(p,g.id)>=2).map(g=>[g,mulOf(p,g.id)*novF(p,g.id)]).filter(x=>x[1]>=1.3).sort((a,b)=>b[1]-a[1]).slice(0,7);
  const no=GOODS.filter(g=>knowLv(p,g.id)<=1).map(g=>g.n);
  return`<p class="c">이곳에서 찾는 물건: ${s.map(([g])=>esc(g.n)).join(' · ')||'<span class="d">특별히 없다</span>'}</p>${no.length?`<p class="d">이곳에서 잘 모르는 물건: ${no.join(' · ')}</p>`:''}`}
let oSel=null,oQty=10;
function tradeTabs(p,buyN,sellN){const n=(G.orders||[]).filter(o=>o.p===p.id).length;return`<div class="qty" style="margin:0 0 4px"><button data-tt="buy" class="${tTab==='buy'?'on':''}">사기 (${buyN})</button><button data-tt="sell" class="${tTab==='sell'?'on':''}">팔기 (${sellN})</button>${p.korea||p.tw?'':`<button data-tt="ord" class="${tTab==='ord'?'on':''}">선주문${n?` (${n})`:''}</button>`}</div>`}
function orderView(p){const L=v=>moneyStr(p.cur,toLocal(v,p.cur));const mine=(G.orders||[]).filter(o=>o.p===p.id);const n=(G.orders||[]).length;
  const gs=Object.keys(p.prod).filter(g=>GD[g]);if(oSel&&!gs.includes(oSel))oSel=null;
  const rows=gs.map(g=>{const u=unitAt(p,g)*buyMul(p)*bx(p,g),c=ordCap(p,g);return`<tr class="row ${oSel===g?'sel':''}" data-g="${g}"><td>${esc(GD[g].n)}</td><td class="n">${fmt(toLocal(u,p.cur))}</td><td class="n ${c?'':'d'}">${c}</td><td class="n d">${GD[g].w}</td><td class="d">${(GD[g].rot||0)>=.01?'받을 때 신선':''}</td></tr>`}).join('');
  let ctl=`<p class="d">지금 값으로 정하고 계약금 3할을 먼저 낸다. ${ORD_READY}일 뒤부터 이 항구에 들어오면 받고, 그 뒤 ${ORD_KEEP}일 안에 찾아가야 한다. 주문 물량은 이번 입항의 제값 한도와 따로 센다.</p>`;
  if(oSel){const g=oSel,c=ordCap(p,g),u=unitAt(p,g)*buyMul(p)*bx(p,g);oQty=clamp(oQty,1,Math.max(1,c));const can=c>0&&n<maxOrders();
    ctl=`<div class="qty" style="margin-top:0"><span class="y">${esc(GD[g].n)}</span><button data-q="-10">-10</button><button data-q="-1">-1</button><span class="v">${oQty}</span><button data-q="1">+1</button><button data-q="10">+10</button><button data-q="max">최대</button><button id="ordGo" ${can?'':'disabled'}>주문 ${oQty}상자</button></div>
    <p class="d">계약금 ${L(u*oQty*ORD_DEP)} (지금) · 잔금 ${L(u*oQty*(1-ORD_DEP))} (받을 때) · 무게 ${fmt(oQty*GD[g].w)}관</p>${n>=maxOrders()?`<p class="r">주문은 ${maxOrders()}건까지 걸어 둘 수 있다 (명성이 오르면 늘어난다).</p>`:c?'':'<p class="r">이번에 더 주문할 수 있는 양이 없다.</p>'}`}
  const cur=mine.map(o=>`<p>· ${esc(GD[o.g].n)} ${o.q}상자 — ${o.ready>G.day?`${o.ready-G.day}일 뒤 준비`:'<span class="g">준비됨</span> (다음 입항 때 받는다)'} · 찾아갈 기한 ${o.until-G.day}일</p>`).join('');
  const all=(G.orders||[]).filter(o=>o.p!==p.id).map(o=>`${PD[o.p].n} ${GD[o.g].n} ${o.q}상자`).join(' · ');
  showModal(`${p.n} 교역소 — 선주문 ${n}/${maxOrders()}건`,`<p class="c">${relLine(p)}</p>${tradeTabs(p,GOODS.filter(g=>p.prod[g.id]).length,GOODS.filter(g=>G.cargo[g.id]).length)}<div style="min-height:50px;border-bottom:1px solid #d08850;margin-bottom:4px">${ctl}</div>
   <table class="tt"><tr><th>상품</th><th class="n">값 (고정)</th><th class="n">주문 가능</th><th class="n">무게</th><th></th></tr>${rows}</table>${cur?'<p class="y">이 항구에 걸어 둔 주문</p>'+cur:''}${all?`<p class="d">다른 항구 주문: ${esc(all)}</p>`:''}`,
   [['닫기',()=>{tSel=null;oSel=null;closeModal();showPort(p)}]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>{tTab=b.dataset.tt;tSel=null;trade(p)});
  mb.querySelectorAll('tr.row').forEach(r=>r.onclick=()=>{oSel=r.dataset.g;oQty=Math.max(1,Math.min(10,ordCap(p,oSel)));orderView(p)});
  mb.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const v=b.dataset.q;oQty=v==='max'?Math.max(1,ordCap(p,oSel)):clamp(oQty+ +v,1,9999);orderView(p)});
  if($('ordGo'))$('ordGo').onclick=()=>{if(placeOrder(p,oSel,Math.min(oQty,ordCap(p,oSel)))){topBar();orderView(p)}}}
function trade(p){
  const f=fleet();const used=cargoUsed();recordLedger(p);
  if(tTab==='ord'){if(!p.korea&&!p.tw)return orderView(p);tTab='buy'}
  const buyG=GOODS.filter(g=>p.prod[g.id]),sellG=GOODS.filter(g=>G.cargo[g.id]);
  if(tSel&&!(tTab==='buy'?buyG:sellG).some(g=>g.id===tSel))tSel=null;
  let head,rows;
  if(tTab==='buy'){head=`<tr><th>상품</th><th class="n">무게</th><th class="n">매입가</th><th class="n">제값 수량</th><th class="n">재고</th><th>보존</th><th class="n">보유</th></tr>`;
    rows=buyG.map(g=>{const ok=inSeason(g.id)&&!twShut(p,g.id);const bp=toLocal(unitAt(p,g.id)*buyMul(p)*bx(p,g.id),p.cur);const stock=canBuyStock(p,g.id);const have=G.cargo[g.id]||0;const cl=capLeft(p,g.id,'b');
      return`<tr class="row ${tSel===g.id?'sel':''}" data-g="${g.id}"><td>${esc(g.n)}</td><td class="n d">${g.w}</td><td class="n">${ok?(cl?fmt(bp):`<span class="d">${fmt(bp)}→</span><span class="y">${fmt(bp*BUY_OVER)}</span>`):`<span class="d">${!inSeason(g.id)?'제철 아님':'배가 없다'}</span>`}</td><td class="n ${cl?'':'y'}">${ok?(cl?cl:'웃돈'):'-'}</td><td class="n ${ok&&stock<20?'r':'d'}">${ok?stock:'-'}</td><td>${keepTag(g.id)}</td><td class="n">${have||''}</td></tr>`}).join('')||'<tr><td class="d">이곳에서 나는 물건이 없다</td></tr>'}
  else{head=`<tr><th>상품</th><th class="n">보유</th><th>상태</th><th>이곳 수요</th><th class="n">매각가</th><th class="n">제값 수량</th><th class="n">원가</th><th class="n">이익/상자</th></tr>`;
    rows=sellG.map(g=>{const lv=knowLv(p,g.id);const sp=lv?toLocal(unitAt(p,g.id)*sellMul(p)*freshF(g.id)*novF(p,g.id),p.cur):null;const cl=lv>=2?capLeft(p,g.id,'s'):null;const cost=G.cost[g.id]?toLocal(G.cost[g.id],p.cur):null;const pr=sp!=null&&cost?sp*(contra(p,g.id)?1.3:1)*(cl===0?overDisc(p,g.id):1)-cost:null;
      return`<tr class="row ${tSel===g.id?'sel':''}" data-g="${g.id}"><td>${esc(g.n)}</td><td class="n">${G.cargo[g.id]}</td><td>${condTag(g.id)}</td><td class="${contra(p,g.id)?'r':['r','d','','y'][lv]}">${contra(p,g.id)?'금지 (몰래 팖)':KNOWN_N[lv]}</td><td class="n">${sp!=null?(cl===0?`<span class="d">${fmt(sp*(contra(p,g.id)?1.3:1))}→</span><span class="y">${fmt(sp*(contra(p,g.id)?1.3:1)*overDisc(p,g.id))}</span>`:fmt(sp*(contra(p,g.id)?1.3:1))):'<span class="r">못 판다</span>'}</td><td class="n ${cl===0?'y':''}">${cl==null?'-':cl?cl:'급매'}</td><td class="n d">${cost?fmt(cost):''}</td><td class="n ${pr==null?'':pr>=0?'g':'r'}">${pr==null?'':(pr>=0?'+':'')+fmt(pr)}</td></tr>`}).join('')||'<tr><td class="d">실은 짐이 없다</td></tr>'}
  const L=langLine(p);
  const note=`<p class="${['r','y','g'][L.t]}">${esc(L.txt)}${L.t===0?' (사고팔 때 2할 가까이 손해)':L.t===1?' (약간 불리)':''}</p>`;
  let cap='';
  if(p.korea){const r=clamp(G.tradeCap/KOREA_CAP,0,1);cap=`<p class="c">왜관 거래 한도 <span style="display:inline-block;width:120px;height:8px;border:1px solid #aaa;vertical-align:middle"><span class="bar" style="width:${r*100}%;height:6px;display:block;background:${r<.25?'#ff5555':'#55ff55'}"></span></span> 남은 ${fmt(G.tradeCap)}솔도 / ${fmt(KOREA_CAP)}솔도</p>`}
  const voc=p.voc&&!p.tw?`<p class="c">정향은 회사 독점. 이번 입항에 살 수 있는 양: ${Math.max(0,((p.id==='ambon'?25:10)*(fameTier()>=4?2:1))-(G.flags.cloveBought||0))}상자</p>`:'';
  const tw=p.tw?`<p class="${G.flags.twJ?'g':'y'}">${p.voc?'회사 요새 아래의 장터. 사고팔 때 통행세 1할을 낸다.':G.flags.twJ?'명나라 밀무역선이 와 있다. 생사와 설탕을 살 수 있다.':'명나라 배가 없다. 섬사람들의 사슴가죽만 손짓으로 거래할 수 있다.'}</p>`:'';
  const rt=p.cur==='sol'?'':` · 100솔도 ≈ ${fmt(toLocal(100,p.cur))}${CUR[p.cur].u}`;
  let ctl=`<p class="d">상품을 고르세요. (가격: ${CUR[p.cur].u}/상자${rt}${tTab==='buy'?' · 무게: 관/상자':''})</p>`;
  if(tSel){const g=tSel,have=G.cargo[g]||0;const mb=maxBuy(p,g),ms=maxSell(p,g);tQty=Math.max(1,tQty);
    const qb=Math.min(tQty,mb),qs=Math.min(tQty,ms);const lv=knowLv(p,g);
    const bcB=qb?quoteBuy(p,g,qb):0,scB=qs?quoteSell(p,g,qs):0;const bc=toLocal(bcB,p.cur),sc=toLocal(scB,p.cur);
    const prof=qs&&G.cost[g]?toLocal(scB-G.cost[g]*qs,p.cur):null;
    const capB=p.korea?` · 한도 ${fmt(G.tradeCap-bcB)}솔도 남음`:'',capS=p.korea?` · 한도 ${fmt(G.tradeCap-scB)}솔도 남음`:'';
    const why=[];if(tTab==='buy'&&!mb){if(!inSeason(g))why.push('제철이 아니다');else if(twShut(p,g))why.push('명나라 배가 와 있지 않다');else if(!canBuyStock(p,g))why.push('재고가 바닥났다');else if(f.cap-used<GD[g].w)why.push('배에 실을 자리가 없다');else if(p.korea&&G.tradeCap<unitBase(p,g,G.market[p.id][g]))why.push('왜관 거래 한도를 다 썼다');else why.push(`${J(CUR[p.cur].n,'이','가')} 모자란다`)}
    if(tTab==='sell'&&have&&!ms)why.push(lv===0?'이곳에서는 거래가 금지된 물건이다':p.korea&&G.tradeCap<=0?'왜관 거래 한도 때문에 팔 수 없다':lv===1?'이곳 사람들은 이 물건을 잘 몰라, 신기해하던 몇 사람이 이미 사 갔다':'왜관 거래 한도 때문에 팔 수 없다');
    if(tTab==='sell'&&contra(p,g)&&ms)why.push(`막부가 금지한 물건이다. 값은 3할 비싸지만, 들키면 물건을 빼앗기고 벌금을 낸다. (지금 들킬 확률 약 ${Math.round(tobRisk()*100)}%)`);
    else if(tTab==='sell'&&lv===1&&ms)why.push('이곳 사람들은 이 물건을 잘 모른다. 신기해하는 사람에게 몇 상자만 헐값에 팔 수 있다');
    const rot=GD[g].rot||0;
    const cB=capLeft(p,g,'b'),cS=lv>=2?capLeft(p,g,'s'):Infinity;
    const L=v=>toLocal(v,p.cur),uB=unitAt(p,g)*buyMul(p)*bx(p,g),uS=sellUnit(p,g),dS=overDisc(p,g),cst=G.cost[g];
    const seg=(n,u,lab,cls)=>`${lab} ${n}상자 × <span class="${cls}">${fmt(L(u))}</span> = ${fmt(L(u*n))}`;
    const pf=(n,u)=>{if(cst==null)return'';const v=L((u-cst)*n);return` <span class="${v>=0?'g':'r'}">(${v>=0?'+':''}${fmt(v)})</span>`};
    let split='';
    if(tTab==='buy'){const n1=Math.min(qb,cB),n2=qb-n1;
      split=n2>0?`<p class="y">${n1?seg(n1,uB,'제값','')+' · ':''}${seg(n2,uB*BUY_OVER,'웃돈','y')} · 합계 ${fmt(bc)}</p><p class="d">이번 입항에 산지 값으로 살 수 있는 양을 넘어 웃돈 3할이 붙는다</p>`:`<p class="d">제값 단가 ${fmt(L(uB))} · 이번 입항에 이 값으로 ${cB}상자 더 살 수 있다 (넘으면 ${fmt(L(uB*BUY_OVER))})</p>`}
    else if(lv>=2){const n1=Math.min(qs,cS),n2=qs-n1;
      split=n2>0?`<p class="y">${n1?seg(n1,uS,'제값','')+pf(n1,uS)+' · ':''}${seg(n2,uS*dS,'급매','y')}${pf(n2,uS*dS)} · 합계 ${fmt(sc)}</p><p class="d">이번 입항에 이곳이 제값에 받아 줄 양을 넘어 ${Math.round((1-dS)*100)}% 깎인다. 하루 머물면 손님이 다시 모인다</p>`:`<p class="d">제값 단가 ${fmt(L(uS))}${cst!=null?` (원가 ${fmt(L(cst))})`:''} · 이 값으로 ${cS}상자 더 팔 수 있다 (넘으면 급매 ${fmt(L(uS*dS))})</p>`}
    ctl=`<div class="qty" style="margin-top:0"><span class="y">${esc(GD[g].n)}</span><span class="d">${esc(GD[g].d)}</span></div>
    <div class="qty"><button data-q="-10">-10</button><button data-q="-1">-1</button><span class="v">${tQty}</span><button data-q="1">+1</button><button data-q="10">+10</button><button data-q="max">최대</button>${tTab==='sell'&&G.cost[g]?'<button data-q="best">이익 최대</button>':''}
    ${tTab==='buy'?`<button id="tb" ${qb?'':'disabled'}>사기 ${qb}상자 (${fmt(bc)}${capB})</button>`:`<button id="ts" ${qs?'':'disabled'}>${contra(p,g)?'몰래 팔기':'팔기'} ${qs}상자 (${fmt(sc)}${prof!=null?` / 이익 ${prof>=0?'+':''}${fmt(prof)}`:''}${capS})</button>`}</div>
    ${split}<p class="d">${tTab==='buy'?`살 수 있는 최대 ${mb}상자 · ${qb?`실으면 ${fmt(used+qb*GD[g].w)}/${fmt(f.cap)}관 · `:''}`:`${rot?`상태: ${condTag(g)} (신선도 ${Math.round(condOf(g)*100)}) · `:''}`}보유 ${moneyStr(p.cur,G.money[p.cur])}${rt}</p>${why.length?`<p class="${lv===1&&ms?'y':'r'}">${why.join(' · ')}</p>`:''}`}
  const dels=G.contracts.filter(c=>c.to===p.id);
  const delHtml=dels.map(c=>`<p>의뢰: ${esc(GD[c.g].n)} ${c.q}상자 납품 → 보수 ${moneyStr(p.cur,toLocal(c.r,p.cur))} <button data-del="${G.contracts.indexOf(c)}" ${(G.cargo[c.g]||0)>=c.q?'':'disabled'}>납품</button></p>`).join('');
  const tabs=tradeTabs(p,buyG.length,sellG.length);
  showModal(`${p.n} ${p.tw?'모래톱 장터':'교역소'} — 보유 ${moneyStr(p.cur,G.money[p.cur])} · 짐 ${fmt(used)}/${fmt(f.cap)}관`,
   `${note}${p.korea?'':`<p class="c">${relLine(p)}</p>`}${tw}${cap}${voc}${delHtml}${tTab==='sell'?seekLine(p):''}${tabs}<div style="min-height:50px;border-bottom:1px solid #d08850;margin-bottom:4px">${ctl}</div><table class="tt">${head}${rows}</table>`,
   [['하루 머물며 장사',()=>{stayDay(p);trade(p)}],['찰 때까지 머물기',()=>{stayUntil(p);if(!modalOpen())trade(p)}],['환전상으로',()=>{closeModal();exchange(p)},!!p.tw],['닫기',()=>{tSel=null;closeModal();showPort(p)}]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-tt]').forEach(b=>b.onclick=()=>{tTab=b.dataset.tt;tSel=null;trade(p)});
  mb.querySelectorAll('tr.row').forEach(r=>r.onclick=()=>{tSel=r.dataset.g;tQty=1;trade(p)});
  mb.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const v=b.dataset.q;if(v==='max'){tQty=Math.max(tTab==='buy'?maxBuy(p,tSel):maxSell(p,tSel),1)}else if(v==='best'){tQty=Math.max(1,bestSell(p,tSel))}else tQty=clamp(tQty+ +v,1,999);trade(p)});
  mb.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const c=G.contracts[+b.dataset.del];G.cargo[c.g]-=c.q;if(!G.cargo[c.g]){delete G.cargo[c.g];delete G.cost[c.g]}G.money[p.cur]+=toLocal(c.r,p.cur);G.fame+=30;G.contracts.splice(+b.dataset.del,1);addNews('의뢰 완수',`${GD[c.g].n} ${c.q}상자를 납품했다. (명성 +30)`);trade(p)});
  const wgUse=()=>{if(p.korea&&!G.flags.wgUsed){G.flags.wgUsed=1;G.permitUsed=(G.permitUsed||0)+1;addLog(`왜관 거래를 시작했다. 올해 남은 입항 ${wgLeft()}/${wgVisits()}번.`,false)}};
  if($('tb'))$('tb').onclick=()=>{const g=tSel,q=Math.min(tQty,maxBuy(p,g));if(!q)return;wgUse();const c=quoteBuy(p,g,q);G.money[p.cur]-=c/curVal(p.cur);
    useCap(p,g,'b',q);relAdd(p,c);roleXp('acct',c/1000);const have=G.cargo[g]||0;G.cost[g]=((G.cost[g]||0)*have+c)/(have+q);G.cond=G.cond||{};G.cond[g]=have?(condOf(g)*have+q)/(have+q):1;G.cargo[g]=have+q;G.market[p.id][g]-=q;if(p.korea)G.tradeCap-=c;if(g==='clove'&&p.voc)G.flags.cloveBought=(G.flags.cloveBought||0)+q;topBar();trade(p)};
  if($('ts'))$('ts').onclick=()=>{const g=tSel,q=Math.min(tQty,maxSell(p,g));if(!q)return;const lv=knowLv(p,g),key=p.id+':'+g;
    if(contra(p,g)&&Math.random()<tobRisk()){const v=quoteSell(p,g,q),fine=Math.round(v*.1);G.cargo[g]-=q;if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}payBase(fine,p.cur);G.fame=Math.max(0,G.fame-5);
      addNews('담배 단속',`${p.n}에서 담배를 몰래 팔다 관리에게 들켰다. ${q}상자를 빼앗기고 벌금 ${fmt(fine)}솔도를 냈다. (명성 -5)`);topBar();trade(p);warn('단속에 걸렸다',`관리가 들이닥쳤다! 담배 ${q}상자를 빼앗기고 벌금 ${fmt(fine)}솔도를 냈다.`);return}
    wgUse();const v=quoteSell(p,g,q);if(lv>=2)useCap(p,g,'s',q);relAdd(p,v);roleXp('acct',v/1000);G.money[p.cur]+=v/curVal(p.cur);G.cargo[g]-=q;G.market[p.id][g]+=q;if(p.korea)G.tradeCap-=v;
    if(lv===1){G.curio=G.curio||{};G.curio[key]=(G.curio[key]||0)+q}
    if((GD[g].rot||0)>=.01&&!p.prod[g]){G.nov=G.nov||{};G.nov[key]=Math.max(0,(G.nov[key]??1)-q/30)}
    if(!G.cargo[g]){delete G.cargo[g];delete G.cost[g]}topBar();trade(p)};
}
// --- 환전상 ---
let ex={from:null,to:null,amt:0};
function rateTrend(c){const h=G.rateHist;if(!h.length||c==='sol')return'';const prev=h[h.length-1][c],old=h[0][c];const d=G.rates[c]/prev-1,d6=G.rates[c]/old-1;
  const a=x=>Math.abs(x)<.01?'<span class="d">―</span>':x>0?`<span class="g">▲${(x*100).toFixed(0)}%</span>`:`<span class="r">▼${(-x*100).toFixed(0)}%</span>`;return`${a(d)} <span class="d">(${h.length}달 전 대비</span> ${a(d6)}<span class="d">)</span>`}
function rateNotes(){const m=monthOf(G.day);const n=[];
  if(m>=9&&m<=11)n.push('베네치아 갤리 선단이 레반트에서 향신료를 사느라 두카트를 풀어, 동쪽 항구에서 두카트 가치가 조금 떨어졌다.');
  for(const c of ['duc','dir','asp']){const b=G.rateBase[c];if(b>1.03)n.push(`최근 사건으로 ${CUR[c].n}의 가치가 오름세다.`);if(b<.97)n.push(`최근 사건으로 ${CUR[c].n}의 가치가 내림세다.`)}
  return n}
function exchange(p){
  const fee=exFee(p);const lc=p.cur;
  if(!ex.from||ex.pid!==p.id){ex.pid=p.id;ex.to=lc;ex.from=CUR_ORDER.filter(c=>c!==lc).sort((a,b)=>G.money[b]*curVal(b)-G.money[a]*curVal(a))[0];ex.amt=0}
  if(ex.from===ex.to)ex.to=ex.from===lc?CUR_ORDER.find(c=>c!==lc):lc;
  const rows=CUR_ORDER.map(c=>{const rate=curVal(c)/curVal(lc);return`<tr><td>${CUR[c].n}${c===lc?' <span class="y">(현지)</span>':''}</td><td class="n">${fmt(G.money[c])}${CUR[c].u}</td><td class="n d">1${CUR[c].u} = ${rate>=10?fmt(rate):rate.toFixed(rate<.1?4:2)}${CUR[lc].u}</td><td>${rateTrend(c)}</td></tr>`}).join('');
  const pick=(k)=>CUR_ORDER.map(c=>`<button data-${k}="${c}" class="${ex[k]===c?'on':''}" ${k==='to'&&c===ex.from?'disabled':''}>${CUR[c].n}</button>`).join('');
  const have=Math.floor(G.money[ex.from]);ex.amt=clamp(Math.floor(ex.amt),0,have);
  const got=ex.amt*curVal(ex.from)*(1-fee)/curVal(ex.to);const feeAmt=ex.amt*fee;
  const notes=rateNotes();
  showModal(`${p.n} 환전상`,`<p>이곳은 <span class="y">${CUR[lc].n}</span>(으)로 거래한다. 수수료 <span class="y">${Math.round(fee*100)}%</span>${fee<.05?' (큰 항구라 싸다)':''}.</p>
  <table><tr><th>화폐</th><th class="n">보유</th><th class="n">시세</th><th>추이</th></tr>${rows}</table>
  ${notes.length?`<p class="c" style="margin-top:4px">${notes.map(esc).join('<br>')}</p>`:''}
  <div class="qty">내는 돈: ${pick('from')}</div><div class="qty">받는 돈: ${pick('to')}</div>
  <div class="qty">금액: <input id="exA" type="number" min="0" max="${have}" value="${ex.amt}" style="width:110px;font:inherit;background:#000;color:#ffff55;border:1px solid #aaa;height:18px;padding:0 4px">${CUR[ex.from].u}
   <button data-p=".25">25%</button><button data-p=".5">50%</button><button data-p="1">전부</button> <span class="d">(보유 ${fmt(have)}${CUR[ex.from].u})</span></div>
  <p id="exP" style="margin-top:6px"></p>`,
  [['환전 확정',()=>doEx(),],['닫기',()=>{closeModal();showPort(p)}]]);
  const prev=()=>{const a=clamp(Math.floor(+$('exA').value||0),0,have);ex.amt=a;const g=a*curVal(ex.from)*(1-fee)/curVal(ex.to);
    $('exP').innerHTML=a?`${fmt(a)}${CUR[ex.from].u} → 수수료 ${fmt(a*fee)}${CUR[ex.from].u} → <span class="y">${fmt(g)}${CUR[ex.to].u}</span> 받음`:'<span class="d">금액을 정하세요.</span>';
    const btn=$('mfoot').querySelector('button');btn.disabled=!(a>0&&g>=1)};
  $('exA').oninput=prev;prev();
  const mb=$('mbody');
  mb.querySelectorAll('[data-from]').forEach(b=>b.onclick=()=>{ex.from=b.dataset.from;ex.amt=0;exchange(p)});
  mb.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{ex.to=b.dataset.to;exchange(p)});
  mb.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ex.amt=Math.floor(have*+b.dataset.p);$('exA').value=ex.amt;prev()});
  function doEx(){const a=ex.amt;if(!(a>0))return;const g=a*curVal(ex.from)*(1-fee)/curVal(ex.to);G.money[ex.from]-=a;G.money[ex.to]+=g;
    if(G.money[ex.from]<1e-6)G.money[ex.from]=0;addNews('환전',`${J(fmt(a)+CUR[ex.from].u,'을','를')} ${fmt(g)}${CUR[ex.to].u}${/[문]$/.test(CUR[ex.to].u)?'으로':'로'} 바꿨다.`);ex.amt=0;topBar();exchange(p)}
}
// --- 주점 ---
function tavern(p){
  const f=fleet();const t=talk(p);const unit=toLocal(15,p.cur);const list=tavernPeople(p);
  showModal(`${p.n} 주점`,`<div class="story"><canvas width="48" height="56" id="tf"></canvas><div class="t">
   ${(G.prum||[]).length?`<p class="r">뱃사람들의 소문: ${G.prum.map(r=>`${ZD[r.z].n}에 ${EK[r.k].n}이 돈다`).join(' · ')}</p>`:''}
   <p>선원 ${G.crew}명 (함대 필요 ${f.cmin} · 최대 ${f.cmax}) · 선원 1명 모집비 ${moneyStr(p.cur,unit)}</p><p class="d">선원 숙련도 ${Math.round(G.crewSk??30)} — 새로 뽑은 뱃사람은 서툴러 숙련도가 조금 내려간다</p>
   <p class="c">주점에 있는 사람들 <span class="d">(계약금은 석 달 치 월급)</span></p>
   ${list.length?list.map((x,i)=>personCard(x,`<button data-h="${i}">고용</button>`)).join(''):'<p class="d">오늘은 일거리를 찾는 사람이 없다. 몇 달 뒤에 다시 와 보자.</p>'}
   <p class="d">함께 탄 사람 ${aboard().length}/${MAXPEOPLE}명 · 관리는 선장실의 [인물] 탭에서</p>
   <div id="rumor" class="c" style="margin-top:6px"></div></div></div>`,
   [['선원 +5',()=>hire(5)],['선원 채우기',()=>hire(f.cmax-G.crew)],[`소문 듣기 (${moneyStr(p.cur,toLocal(20,p.cur))})`,()=>rumor(p),t===0],['해도 구하기',()=>chartShop(p),t===0],['닫기',()=>{closeModal();showPort(p)}]]);
  drawPortrait($('tf'),PORT_NPC[p.id],hashStr(p.id)+5);drawFaces();
  function hire(n){n=Math.min(n,f.cmax-G.crew);if(n<=0)return;const c=n*15;if(G.money[p.cur]*curVal(p.cur)<c){warn('돈 부족',`${J(CUR[p.cur].n,'이','가')} 모자란다. 환전상에서 바꿔 오자.`);return}G.money[p.cur]-=toLocal(c,p.cur);G.crewSk=((G.crewSk??30)*G.crew+10*n)/(G.crew+n);G.crew+=n;topBar();tavern(p)}
  $('mbody').querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{const x=list[+b.dataset.h];if(hirePerson(x,p,list)){tavern(p);setTimeout(()=>portHead(p),0)}});
}
// 해도 조각: 그 항구 뱃사람들이 아는 바다의 해도 사본
const CP_SRC={it:'제노바 해도 제작자의 포르톨라노',ib:'마요르카 해도첩 사본',pr:'프로방스 뱃사람의 해도',gr:'그리스 뱃사람의 항해 안내서',mg:'아랍 뱃사람이 일러 준 뱃길',mm:'아랍 뱃사람이 일러 준 뱃길',tr:'튀르크 뱃사람이 일러 준 뱃길'};
function chartShop(p,zs0,src0,pm){const zs=(zs0||PORT_PILOTS[p.id]||[]).filter(z=>ZD[z]);pm=pm||1;G.cpBuy=G.cpBuy||{};const back=()=>zs0?factory(p):tavern(p);
  const rows=zs.map(z=>{const n=(G.cpc&&G.cpc[z])||0,q=zoneQ(z),price=toLocal(Math.round((150+n*90)*pm),p.cur),wait=G.cpBuy[p.id+'_'+z]!=null&&G.day-G.cpBuy[p.id+'_'+z]<60;
    const ok=n<CP_MAX&&q<.7&&!wait;return`<tr><td>${esc(ZD[z].n)}</td><td>${accWord(q)} <span class="d">(${Math.round(q*100)}%)</span></td><td>${n}/${CP_MAX}장</td><td>${ok?moneyStr(p.cur,price):''}</td><td>${ok?`<button data-z="${z}">사기</button>`:`<span class="d">${n>=CP_MAX?'다 모음':q>=.7?'더 나을 게 없다':'다음 기회에'}</span>`}</td></tr>`}).join('');
  showModal(`${p.n} — 해도 구하기`,`<p>${esc(src0||CP_SRC[p.cul]||'뱃사람의 해도 사본')}를 구할 수 있다. 한 장으로 바다가 다 드러나지는 않지만, 여러 장을 맞춰 보면 조금씩 정확해진다 <span class="d">(지도만으로는 '쓸 만함'까지)</span>.</p>
   <table class="tt"><tr class="c"><td>바다</td><td>지금 해도</td><td>모은 장수</td><td>값</td><td></td></tr>${rows||'<tr><td class="d">이 항구에선 구할 해도가 없다.</td></tr>'}</table>`,[['돌아가기',back]]);
  $('mbody').querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{const z=b.dataset.z,n=(G.cpc&&G.cpc[z])||0,price=toLocal(Math.round((150+n*90)*pm),p.cur);if(G.money[p.cur]<price){warn('돈 부족',`${J(CUR[p.cur].n,'이','가')} 모자란다.`);return}
    const q0=zoneQ(z);G.money[p.cur]-=price;G.cpBuy[p.id+'_'+z]=G.day;addChartPiece(z);topBar();addLog(`${p.n}에서 ${ZD[z].n}의 해도 사본을 구했다. (해도 ${Math.round(q0*100)}% → ${Math.round(zoneQ(z)*100)}%)`);chartShop(p,zs0,src0,pm)})}
function rumor(p){
  if(G.money[p.cur]*curVal(p.cur)<20){warn('돈 부족','술값이 없다.');return}G.money[p.cur]-=toLocal(20,p.cur);topBar();
  const opts=[];
  const unk0=PORTS.filter(q=>!G.rumored[q.id]&&!G.visited[q.id]),unk=unk0.filter(q=>q.known).length?unk0.filter(q=>q.known):unk0;if(unk.length&&Math.random()<.6){const q=unk[Math.random()*unk.length|0];opts.push(()=>{G.rumored[q.id]=1;return`"${q.n}이라는 항구를 아시오? ${q.desc}" (해도에 ${q.n}의 대략적인 위치를 적었다)`})}
  {const zs=(PORT_PILOTS[p.id]||[]).filter(z=>ZD[z]&&((G.cpc&&G.cpc[z])||0)<CP_MAX&&zoneQ(z)<.7);if(zs.length&&Math.random()<.18){const z=zs[Math.random()*zs.length|0];opts.length=0;opts.push(()=>{addChartPiece(z);return`늙은 뱃사람이 술 한 잔에 신이 나서 ${ZD[z].n}의 바닷길을 탁자 위에 그려 주었다. (해도에 옮겨 적었다)`})}}
  const sh=G.shocks.filter(s=>PD[s.p]);if(sh.length)opts.push(()=>{const s=sh[Math.random()*sh.length|0];return`"${PD[s.p].n}에서 ${s.why} 때문에 ${GD[s.g].n} 값이 ${s.f>1?'크게 올랐다':'뚝 떨어졌다'}고 하더군." (${Math.max(1,Math.round((s.until-G.day)/30))}달쯤 갈 소문)`});
  opts.push(()=>{const g=GOODS[Math.random()*GOODS.length|0];let best=null,bv=0;for(const q of PORTS){if(!G.visited[q.id]&&!G.rumored[q.id])continue;const v=q.dem[g.id]||0;if(v>bv){bv=v;best=q}}return best?`"${g.n}라면 ${best.n}에서 제값을 받을 수 있지."`:'"요즘 바다는 조용하다네."'});
  {const cand=PORTS.filter(q=>q.id!==p.id&&!q.minor&&(G.visited[q.id]||G.rumored[q.id])&&!(G.ledger&&G.ledger[q.id]&&G.day-G.ledger[q.id].d<90));if(cand.length)opts.push(()=>{const q=cand[Math.random()*cand.length|0];const e={d:G.day,buy:{},sell:{},r:1};
    for(const g of GOODS){const st=G.market[q.id][g.id];const n=.85+Math.random()*.3;if(q.prod[g.id]&&Math.random()<.7)e.buy[g.id]=Math.round(unitBase(q,g.id,st)*n);else if(!q.prod[g.id]&&knowLv(q,g.id)>=2&&(q.dem[g.id]||knowLv(q,g.id)===3)&&Math.random()<.6)e.sell[g.id]=Math.round(unitBase(q,g.id,st)*n)}
    G.ledger=G.ledger||{};G.ledger[q.id]=e;const top=Object.entries(e.sell).sort((a,b)=>b[1]/GD[b[0]].b-a[1]/GD[a[0]].b)[0];return`"${q.n}에서 왔지. ${top?`거기선 ${GD[top[0]].n}${J(GD[top[0]].n,'이','가').slice(-1)} 꽤 비싸더군.`:'요즘 거기 장사는 그저 그래.'}" (선장실 시세 장부에 적었다)`})}
  const rn=rateNotes();if(rn.length)opts.push(()=>`"${rn[Math.random()*rn.length|0]}"`);
  opts.push(()=>['"여름엔 북서풍, 겨울엔 서풍과 폭풍. 겨울 바다에는 웬만하면 나가지 말게."','"11월부터 2월까지는 큰 배들도 항구에 묶여 있지. 겨울 폭풍은 무섭다네."','"북아프리카 해안과 에게해에는 해적이 들끓어."','"소금과 밀은 싸도 무거워서 배가 금방 차지. 사프란이나 산호는 가벼운데 비싸고."','"아랍 말이 안 통하면 바가지를 쓰기 마련이야. 통역을 쓰게나."','"지브롤터 밖으로 나가 본 사람은 드물어. 포르투갈 왕자의 배들이나 가는 바다지."'][Math.random()*6|0]);
  const text=opts[Math.random()*opts.length|0]();const el=$('rumor');if(el)el.textContent=text;
}
// --- 조선소: 배 · 개량 · 장비 · 투자 ---
const MAXFLEET=5;let yTab='ships';
const CULTN={it:'이탈리아',ib:'이베리아',gr:'그리스',mg:'마그레브',tr:'오스만'};
function yardLv(p){const y=G.yard&&G.yard[p.id];return y?y.lv:(p.yd?p.yd.lv:0)}
function yardDisc(p){return G.yardInv&&G.yardInv[p.id]?.9:1}
function yardTick(){if(!G.yard)return;for(const id in G.yard){const y=G.yard[id];if(y.until&&G.day>=y.until){y.lv=y.to;y.until=0;addNews('조선소 확장',`${PD[id].n} 조선소가 ${y.lv}단계이 되었다.`);addLog(`${PD[id].n} 조선소 확장 공사가 끝났다. (${y.lv}단계)`,false)}}}
function canEquip(p,k){const e=EQUIP[k];if(yardLv(p)<e.lv)return false;if(e.c&&!e.c.some(c=>p.yd.c.includes(c)))return false;if(e.from&&G.day<dayNum(...e.from))return false;return true}
const trTag=k=>{const x=STRAITS[k];return`<span class="c">[${x.k==='flag'?'★':''}${x.n}]</span>`};
const trScope=k=>STRAITS[k].k==='flag'?'<span class="y">기함일 때 함대 전체에 적용</span>':'<span class="y">이 배에만 적용</span>';
function shipSpecPop(s,p){const buy=!!s.buy;const t=shipStat(s),b=SHIPS[s.t]||SHIPS.s,u=s.u||{};const pc=v=>v>=.8?'<span class="g">좋음</span>':v>=.55?'보통':'<span class="r">약함</span>';
  const ups=Object.entries(UPGRADES).filter(([k])=>u[k]).map(([,v])=>v.n);const val=t.price*.5*s.hull/t.hull;
  const cell=(k,v,base)=>`<td class="c">${k}</td><td class="n">${v}${base!=null&&base!==v?` <span class="d">(기본 ${base})</span>`:''}</td>`;
  pop(buy?`${b.tier||''}등급 ${b.n} — 조선소에서 파는 배`:`${s.n} — ${b.tier||''}등급 ${b.n}`,`<table class="tt">
   <tr>${cell('적재',fmt(t.cap)+'관',fmt(b.cap)+'관')}${cell('내구',`${s.hull}/${t.hull}`,`${b.hull}`===`${t.hull}`?null:b.hull)}</tr>
   <tr>${cell('속도',t.spd.toFixed(2))}${cell('역풍',pc(t.up),t.up!==b.up?pc(b.up):null)}</tr>
   <tr>${cell('대양',pc(t.ocean))}${cell('회전',t.turn.toFixed(2))}</tr>
   <tr>${cell('시야',t.view+'km')}${cell('선원',`${t.cmin}~${t.cmax}명`)}</tr>
   <tr>${cell('대포',t.guns+'문',t.guns!==b.guns?b.guns+'문':null)}${cell('물통',t.prov)}</tr></table>
   <p>${b.tr?`${trTag(b.tr)} ${esc(STRAITS[b.tr].d)} — ${trScope(b.tr)}`:'<span class="d">고유 특성 없음</span>'}${s===G.fleet[0]?' <span class="y">(지금 기함)</span>':''}</p>
   ${buy?`<p class="d">${esc(b.d||'')}</p>${G.fleet.length?`<p>지금 기함: <span class="y">${esc(G.fleet[0].n)}</span> (${SHIPS[G.fleet[0].t].n}${flagTr()?` · ${trTag(flagTr())} ${esc(STRAITS[flagTr()].d)}`:' · 기함 특성 없음'})</p>`:''}`
   :`<p class="d">개량: ${ups.length?ups.join(', '):'없음'} · 지금 팔면 ${p?moneyStr(p.cur,toLocal(val,p.cur)):fmt(val)+'솔도'}</p>`}`,[['닫기',closePop]])}
function shipyard(p){
  yardTick();const f=fleet();const used=cargoUsed();const lv=yardLv(p),disc=yardDisc(p);const P=x=>moneyStr(p.cur,toLocal(x*disc,p.cur));
  const pay=(x)=>{x*=disc;if(G.money[p.cur]*curVal(p.cur)<x){warn('돈 부족',`${J(CUR[p.cur].n,'이','가')} 모자란다. 환전상에서 바꿔 오자.`);return false}G.money[p.cur]-=toLocal(x,p.cur);topBar();return true};
  const tabs=[['ships','배'],['up','개량'],['eq','장비'],['inv','조선소 투자']];
  const y=G.yard&&G.yard[p.id];
  let h=`<p class="c">${esc(p.n)} 조선소 · ${p.yd.c.map(c=>CULTN[c]).join('·')}식 · <span class="y">${lv}단계</span> / 최대 ${p.yd.mx}단계${y&&y.until?` <span class="g">(확장 공사 중: ${dateStr(y.until)} 완료)</span>`:''}${disc<1?' · <span class="g">투자 상회 할인 10%</span>':''}</p>`;
  if(yTab==='ships'){
    const mine=G.fleet.map((s,i)=>{const t=shipStat(s);const val=t.price*.5*s.hull/t.hull;return`<tr><td>${i===0?'<span class="y">기함</span> ':''}<button data-mi="${i}" title="세부 사양 보기" style="text-decoration:underline">${esc(s.n)}</button></td><td>${t.n}</td><td class="n">${s.hull}/${t.hull}</td><td class="n">${fmt(t.cap)}관</td><td class="n">대포 ${gunsOn(s)}/${t.guns} ${t.guns?`<button data-gp="${i}" ${gunsOn(s)>=t.guns?'disabled':''}>+</button><button data-gm="${i}" ${gunsOn(s)<=0?'disabled':''}>-</button>`:''}</td><td>${G.fleet.length>1?`<button data-sell="${i}">팔기 (${moneyStr(p.cur,toLocal(val,p.cur))})</button>`:''}${i>0?` <button data-flag="${i}">기함으로</button>`:''}</td></tr>`}).join('');
    const list=Object.entries(SHIPS).filter(([,s])=>p.yd.c.includes(s.c)).sort((a,b)=>(a[1].tier||0)-(b[1].tier||0)||a[1].price-b[1].price);
    const pc=v=>v>=.8?'<span class="g">좋음</span>':v>=.55?'보통':'<span class="r">약함</span>';
    const rows=list.map(([id,s])=>{const ok=s.lv<=lv;return`<tr class="${ok?'':'d'}"><td><span class="d">${s.tier||''}등급</span> <button data-bi="${id}" title="세부 사양 보기" style="text-decoration:underline">${s.n}</button>${s.tr?` <span title="${esc(STRAITS[s.tr].d)}">${trTag(s.tr)}</span>`:''}</td><td class="n">${fmt(s.cap)}</td><td class="n">${s.hull}</td><td class="n">${s.spd.toFixed(2)}</td><td>${pc(s.up)}</td><td>${pc(s.ocean)}</td><td class="n">${s.view}km</td><td class="n">${s.cmin}~${s.cmax}</td><td class="n">${ok?P(s.price):`조선소 ${s.lv}단계 필요`}</td><td>${ok?(bigShipOk(s)?`<button data-buy="${id}" ${G.fleet.length<MAXFLEET?'':'disabled'}>구입</button>`:'<span class="r">명성 300 필요</span>'):''}</td></tr>`}).join('');
    h+=`<p class="c">칼비 함대 (${f.n}/${MAXFLEET}척) · 짐 ${fmt(used)}/${fmt(f.cap)}관 · 선원 ${G.crew} (필요 ${f.cmin}~최대 ${f.cmax})</p><table><tr><th>배 이름</th><th>종류</th><th class="n">선체</th><th class="n">적재</th><th></th></tr>${mine}</table>
     <table style="margin-top:6px"><tr><th>배</th><th class="n">적재</th><th class="n">내구</th><th class="n">속도</th><th>역풍</th><th>대양</th><th class="n">시야</th><th class="n">선원</th><th class="n">값</th><th></th></tr>${rows}</table>
     <p class="d">역풍: 맞바람을 거스르는 힘 · 대양: 먼 바다에서 버티는 힘(원양 항해력) · 시야: 한눈에 보이는 바다의 넓이.</p><p class="d">함대 규칙 — 속도·역풍·대양은 <span class="y">가장 약한 배</span>를 따른다 · 칸막이 선창·티크 선체 같은 선체 특성은 <span class="y">그 배에만</span> · 혼합 범장·쾌속·높은 선루·대포 갑판·연안 짐배 같은 지휘 특성은 <span class="y">기함일 때만</span> 함대 전체에 듣는다. ★ 표시는 기함 특성. 배 이름을 누르면 세부 사양과 특성 설명이 나온다.</p>${G.fleet.length?`<p>지금 기함: <span class="y">${esc(G.fleet[0].n)}</span> (${SHIPS[G.fleet[0].t].n}${flagTr()?` · ${STRAITS[flagTr()].n}: ${STRAITS[flagTr()].d}`:' · 특성 없음'})</p>`:''}`}
  if(yTab==='up'){
    h+=G.fleet.map((s,i)=>{const t=SHIPS[s.t];const u=s.u||{};return`<p><span class="y">${esc(s.n)}</span> (${t.n}) ${Object.entries(UPGRADES).map(([k,v])=>{const cost=v.cost*t.price;if(u[k])return`<span class="g">✔${v.n}</span>`;const ok=lv>=v.lv&&(!v.c||v.c.some(c=>p.yd.c.includes(c)));return`<button data-up="${i}:${k}" ${ok?'':'disabled'} title="${v.d}">${v.n} ${ok?P(cost):`(${v.lv}단계${v.c?'·'+v.c.map(c=>CULTN[c]).join('/'):''})`}</button>`}).join(' ')}</p>`}).join('')+
     `<p class="d">${Object.values(UPGRADES).map(v=>`${v.n}: ${v.d}`).join(' · ')}</p>`}
  if(yTab==='eq'){
    h+=Object.entries(EQUIP).map(([k,e])=>{const have=G.equip&&G.equip[k];const ok=canEquip(p,k);let why='';if(!ok){if(e.from&&G.day<dayNum(...e.from))why='아직 전해지지 않았다';else if(yardLv(p)<e.lv)why=`${e.lv}단계 조선소 필요`;else why=`${e.c.map(c=>CULTN[c]).join('·')} 조선소에서만`}
      return`<p>${have?'<span class="g">✔ 보유</span>':`<button data-eq="${k}" ${ok?'':'disabled'}>${e.n} 구입 ${ok?P(e.price):''}</button>`} <span class="y">${e.n}</span> — ${esc(e.d)}${why&&!have?` <span class="r">(${why})</span>`:''}</p>`}).join('')+'<p class="d">장비는 함대 전체에 적용된다.</p>'}
  if(yTab==='inv'){
    const can=lv<p.yd.mx&&!(y&&y.until);const cost=YARDCOST[lv]*1;const days=60+lv*30;
    const next=Object.values(SHIPS).filter(s=>p.yd.c.includes(s.c)&&s.lv===lv+1).map(s=>s.n);
    h+=`<p>조선소에 돈을 대어 시설을 늘리면 더 크고 좋은 배를 만들 수 있다. 투자한 상회는 이 조선소에서 1할 할인을 받는다.</p>
     ${lv>=p.yd.mx?'<p class="y">이 조선소는 더 키울 수 없다. 더 좋은 배는 다른 나라의 조선소를 찾아가야 한다.</p>':y&&y.until?`<p class="g">확장 공사 중 — ${dateStr(y.until)} 완료 예정</p>`:
     `<p>다음 단계: <span class="y">${lv+1}단계</span> · 비용 ${moneyStr(p.cur,toLocal(cost,p.cur))} · 공사 약 ${Math.round(days/30)}달${next.length?` · 새로 만들 수 있는 배: ${next.join(', ')}`:''}</p><p><button data-inv="1" ${can?'':'disabled'}>투자하기</button></p>`}`}
  showModal(`${p.n} 조선소`,`<div class="qty" style="margin:0 0 6px">${tabs.map(([k,l])=>`<button data-t="${k}" class="${yTab===k?'on':''}">${l}</button>`).join('')}</div>${h}`,[['닫기',()=>{closeModal();showPort(p)}]]);
  const mb=$('mbody');
  mb.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{yTab=b.dataset.t;shipyard(p)});
  mb.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{const id=b.dataset.buy,s=SHIPS[id];if(!pay(s.price))return;
    const used=new Set(G.fleet.map(x=>x.n));const name=SHIPNAMES.find(n=>!used.has(n))||`제${G.fleet.length+1}칼비호`;
    G.fleet.push({t:id,n:name,hull:s.hull,u:{}});G.fame+=10;addNews('새 배',`${s.n} '${name}'를 함대에 더했다.`);shipyard(p)});
  mb.querySelectorAll('[data-mi]').forEach(b=>b.onclick=()=>shipSpecPop(G.fleet[+b.dataset.mi],p));
  mb.querySelectorAll('[data-gp]').forEach(b=>b.onclick=()=>{const s=G.fleet[+b.dataset.gp];if(fleet().cap-cargoUsed()<GUNW){warn('자리 부족','대포를 실을 짐 자리가 없다.');return}if(totalSilver()<GUNP){warn('돈 부족','돈이 모자란다.');return}payBase(GUNP,p.cur);s.gn=gunsOn(s)+1;topBar();shipyard(p)});
  mb.querySelectorAll('[data-gm]').forEach(b=>b.onclick=()=>{const s=G.fleet[+b.dataset.gm];s.gn=gunsOn(s)-1;G.money[p.cur]+=toLocal(GUNP*.5,p.cur);topBar();shipyard(p)});
  mb.querySelectorAll('[data-bi]').forEach(b=>b.onclick=()=>{const id=b.dataset.bi;shipSpecPop({t:id,n:SHIPS[id].n,hull:SHIPS[id].hull,u:{},buy:1},p)});
  mb.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{const i=+b.dataset.sell,s=G.fleet[i],t=shipStat(s);const capAfter=f.cap-t.cap;
    if(used>capAfter){warn('짐이 너무 많다',`이 배를 팔면 짐이 다 실리지 않는다. (${fmt(used)}관 > ${fmt(capAfter)}관) 먼저 짐을 팔자.`);return}
    const val=t.price*.5*s.hull/t.hull;G.money[p.cur]+=toLocal(val,p.cur);G.fleet.splice(i,1);const nf=fleet();let left='';if(G.crew>nf.cmax){left=` 남는 선원 ${G.crew-nf.cmax}명을 내보냈다.`;G.crew=nf.cmax}G.water=Math.min(G.water,nf.prov);
    addNews('배 매각',`'${s.n}'를 팔았다.${left}`);topBar();shipyard(p)});
  mb.querySelectorAll('[data-flag]').forEach(b=>b.onclick=()=>{const i=+b.dataset.flag;const[s]=G.fleet.splice(i,1);G.fleet.unshift(s);shipyard(p)});
  mb.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const[i,k]=b.dataset.up.split(':');const s=G.fleet[+i];const cost=UPGRADES[k].cost*SHIPS[s.t].price;if(!pay(cost))return;s.u=s.u||{};const before=hullMax(s);s.u[k]=1;if(k==='hull')s.hull+=hullMax(s)-before;addNews('개량',`'${s.n}'의 ${UPGRADES[k].n} 개량을 마쳤다.`);shipyard(p)});
  mb.querySelectorAll('[data-eq]').forEach(b=>b.onclick=()=>{const k=b.dataset.eq;if(!pay(EQUIP[k].price))return;G.equip=G.equip||{};G.equip[k]=1;addLog(`${J(EQUIP[k].n,'을','를')} 갖추었다.`,false);shipyard(p)});
  mb.querySelectorAll('[data-inv]').forEach(b=>b.onclick=()=>{const cost=YARDCOST[lv]*1;if(G.money[p.cur]*curVal(p.cur)<cost){warn('돈 부족',`${J(CUR[p.cur].n,'이','가')} 모자란다.`);return}
    G.money[p.cur]-=toLocal(cost,p.cur);G.yard=G.yard||{};G.yard[p.id]={lv,to:lv+1,until:G.day+60+lv*30};G.yardInv=G.yardInv||{};G.yardInv[p.id]=1;G.fame+=15;addNews('조선소 투자',`${p.n} 조선소 확장에 투자했다. ${dateStr(G.yard[p.id].until)}에 공사가 끝난다.`);topBar();shipyard(p)});
}
// --- 선착장 ---
function dockyard(p){
  const f=fleet();const fp=foodPrice(p),wp=.3;let rp=14;{let a=0,b=0;for(const sh of G.fleet){const d=hullMax(sh)-sh.hull;a+=d*(trOf(sh)==='teak'?.5:1);b+=d}if(b>0)rp=14*a/b}if(outHere(p,'yd')||(G.col&&G.col[p.id]&&G.col[p.id].lv>=3))rp*=.5;const room=f.cap-cargoUsed();const dmg=f.hullMax-f.hull;const cap=waterCap();
  const ships=G.fleet.map(s=>`${esc(s.n)} ${s.hull}/${hullMax(s)}`).join(' · ');
  const fr=foodRate();
  showModal(`${p.n} 선착장`,`<p>식량: <span class="y">${foodDays()}일치</span> (${Math.round(G.prov)}단위, 하루 ${fr.toFixed(1)}단위 · 1단위 ${FOODW}관 · ${moneyStr(p.cur,toLocal(fp,p.cur))})</p>
   <p>물: <span class="y">${waterDays()}일치</span> · 물통 최대 <span class="c">${Math.floor(cap/waterRate())}일치</span> <span class="d">(${Math.round(G.water)}/${cap}단위 · 물통 크기는 배마다 다르다 · 1단위 ${WATERW}관 · 10단위 ${moneyStr(p.cur,toLocal(wp*10,p.cur))})</span></p>
   <p>남은 짐 자리: <span class="${room<50?'r':''}">${fmt(room)}관</span> — 식량과 물도 짐칸을 차지한다.</p>
   <p>함대 선체: ${f.hull}/${f.hullMax} · 1 수리 ${moneyStr(p.cur,toLocal(rp,p.cur))}</p><p class="d">${ships}</p>
   <p class="d">식량은 오래 실어 두면 상한다(여름과 남쪽 바다에서 더 빨리). 물은 해안 가까이에서 길을 수도 있다.</p>`,
   [['하루 쉬기',()=>{stayDay(p);if(!modalOpen())dockyard(p)}],['군수품·자재',()=>supplies(p)],['식량 +1일',()=>buyF(1)],['식량 +5일',()=>buyF(5)],['식량 +10일',()=>buyF(10)],['물 +5일',()=>buyW(5),G.water>=cap],['물 +10일',()=>buyW(10),G.water>=cap],[`물 가득`,()=>buyW(0),G.water>=cap],[p.tw?'수리할 곳이 없다':`전부 수리 (${moneyStr(p.cur,toLocal(rp*dmg,p.cur))})`,()=>rep(dmg),dmg<=0||!!p.tw],['닫기',()=>{closeModal();showPort(p)}]]);
  function afford(c){return G.money[p.cur]*curVal(p.cur)>=c}
  function buyF(days){let n=fr*days;n=Math.min(n,Math.floor((f.cap-cargoUsed())/FOODW));if(n<=0){warn('자리 부족','짐칸에 식량을 더 실을 자리가 없다.');return}if(!afford(n*fp))n=Math.floor(G.money[p.cur]*curVal(p.cur)/fp);if(n<=0){warn('돈 부족',`${J(CUR[p.cur].n,'이','가')} 모자란다.`);return}G.money[p.cur]-=toLocal(n*fp,p.cur);G.prov+=n;topBar();dockyard(p)}
  function buyW(days){const want=days?Math.ceil(waterRate()*days):cap;const room=Math.floor((f.cap-cargoUsed())/WATERW);let n=Math.min(want,cap-G.water,room);if(cap-G.water<=0){warn('물통이 가득','물통이 이미 가득하다. 더 실으려면 물통이 큰 배나 조선소의 [물통 추가]가 필요하다.');return}if(n<=0){warn('자리 부족','짐칸에 물을 더 실을 자리가 없다. 짐을 줄이자.');return}const why=n<want?(n===room?'짐칸이 모자라':'물통이 작아'):'';if(!afford(n*wp))n=Math.floor(G.money[p.cur]*curVal(p.cur)/wp);G.money[p.cur]-=toLocal(n*wp,p.cur);G.water+=n;topBar();dockyard(p);if(why&&days)warn('물을 다 싣지 못했다',`${why} ${Math.floor(n/waterRate())}일치만 실었다.`)}
  function rep(n){if(!afford(n*rp))n=Math.floor(G.money[p.cur]*curVal(p.cur)/rp);if(n<=0){warn('돈 부족',`${J(CUR[p.cur].n,'이','가')} 모자란다.`);return}G.money[p.cur]-=toLocal(n*rp,p.cur);
    for(const s of G.fleet){const d=Math.min(n,hullMax(s)-s.hull);s.hull+=d;n-=d}topBar();dockyard(p)}
}
// ===== 식량 · 물 =====
const FOODW=5,WATERW=4; // 1단위 무게(관)
function foodRate(){return Math.max(.5,G.crew/10*1.5*(1-.05*roleSk('boat')))}
function waterRate(){return Math.max(.5,G.crew/10*1.5*(1-.03*roleSk('boat')))}
const foodDays=()=>Math.floor((G.prov||0)/foodRate());
const waterDays=()=>Math.floor((G.water||0)/waterRate());
function waterCap(){return Math.round(fleet().prov*(G.equip&&G.equip.cask?1.5:1))}
function foodPrice(p){const k={jp:1,kr:.9,ryu:1.1,cn:.8,vn:.85,th:.8,my:1,pt:1.3,es:1.3,nl:1.4}[p.st]||1;return 1.8*k}
function nearCoast(r){for(let a=0;a<16;a++){const t=a/16*Math.PI*2;for(let s=.02;s<=r;s+=.02)if(landV(G.pos.x+Math.cos(t)*s,G.pos.y+Math.sin(t)*s))return true}return false}
function fetchWater(){
  if(G.docked||!nearCoast(.25)){warn('물 긷기','물을 길으려면 해안 가까이(약 7km 안)에 배를 대야 한다.');return}
  const cap=waterCap(),room=Math.floor((fleet().cap-cargoUsed())/WATERW);const add=Math.max(0,Math.min(cap-G.water,room));
  if(add<=0){warn('물 긷기',cap-G.water<=0?'물통이 이미 가득하다.':'짐이 너무 많아 물을 더 실을 자리가 없다.');return}
  paused=true;dailyTick(false);G.water+=add;G.morale=Math.min(100,(G.morale||60)+5);addLog(`해안에 배를 대고 하루 동안 물을 길었다. (물 +${Math.floor(add/waterRate())}일치)`);topBar();bottomSea()}
// 하루치 소모 · 부패 · 굶주림
function dailySupply(){
  G.prov-=foodRate();G.water-=waterRate();
  const m=monthOf(G.day),lat=t2ll(G.pos.x,G.pos.y).lat;G.prov*=1-((m>=6&&m<=9)||lat<30?.012:.005);
  let hungry=false,thirsty=false;if(G.prov<=0){G.prov=0;hungry=true}if(G.water<=0){G.water=0;thirsty=true}
  if(hungry||thirsty){const rate=(thirsty?.06:0)+(hungry?.03:0);const lost=Math.max(1,Math.round(G.crew*rate*(1-.12*roleSk('med'))));G.crew=Math.max(1,G.crew-lost);G.morale=Math.max(0,(G.morale||60)-(thirsty?8:5));G.flags.starve=1;
    addLog(`${thirsty?'물':'식량'}이 떨어졌다! 선원 ${lost}명이 쓰러졌다.`)}
  else if(G.docked){}
  else{const d=G.seaD||0;if(d<=10)G.morale=Math.min(75,(G.morale??60)+.3);else if(d>25){G.morale=Math.max(0,(G.morale??60)-.5);if(d===26)addLog('긴 항해에 선원들이 지쳐 간다. 어디든 뭍에 닿고 싶어 한다.')}}
  if(G.morale<25&&!G.flags.moraleWarn){G.flags.moraleWarn=1;addLog('선원들이 수군거린다. 다음 항구에서 배를 떠나는 자가 나올 것 같다.')}}

// ===== 등장인물: 무작위 인물, 직책, 통역·해역 지식 =====
const SKILLS={nav:'항해',sur:'측량',obs:'관찰',lead:'통솔',trd:'교역',gun:'포술',war:'무예',med:'의술'};
const ROLES={nav:{n:'항해사',sk:'nav',d:'위치 오차가 덜 쌓이고 역풍에서 조금 빨라진다. 해역 지식이 있으면 효과가 크다.'},
  sur:{n:'측량사',sk:'sur',d:'해안을 볼 때 해도를 더 넓게 고치고 랜드마크를 멀리서 알아본다.'},
  obs:{n:'망루수',sk:'obs',d:'시야가 넓어지고 육지·암초를 놓치지 않는다.'},
  boat:{n:'갑판장',sk:'lead',d:'선원 사기를 지키고 식량을 아낀다.'},
  acct:{n:'회계',sk:'trd',d:'사고팔 때 조금 유리하고 환전 수수료가 낮아진다.'},
  gun:{n:'포술장',sk:'gun',d:'해전에서 포격이 정확하고 세진다.'},
  war:{n:'용병 대장',sk:'war',d:'해전에서 석궁 사격·갈고리 걸기·백병전이 강해진다.'},
  med:{n:'의원',sk:'med',d:'굶주림·갈증·폭풍으로 잃는 선원이 줄어든다.'}};
const ROLE_ORDER=['nav','sur','obs','boat','acct','gun','war','med'];
const MAXPEOPLE=10;
const ORIGIN={
  it:{n:'토스카나',west:1,face:['pt'],langs:['it'],seas:['tos','lig','tyn'],sn:['로시','베키','마르티니','칸치','펠리치','델 벤토','차니','구이디','파니','바르톨리'],gn:['안드레아','로렌초','조반니','피에로','니콜로','바스티아노','야코포','프란체스코','루카','시모네']},
  gen:{n:'제노바',west:1,face:['pt'],langs:['it'],seas:['lig','cor','lyo','sar'],sn:['카네파','론고','파로디','카스텔리','페라로','가스탈디','보초','레바'],gn:['조르조','바티스타','안살도','오토보노','레오나르도','도메니코','루카','바르톨로메오']},
  ven:{n:'베네치아',west:1,face:['nl'],langs:['it'],seas:['adn','ads','ion','cre'],sn:['체키','보나','다 카날','부라','차네','로소','폴로','트레비산'],gn:['알비세','자네','마르코','제롤라모','니콜로','토니','베토르','피에로']},
  cat:{n:'카탈루냐',west:1,face:['es'],langs:['ib'],seas:['cat','bal','lyo'],sn:['페레르','푸치','솔레르','바르트라','마스','리우','비달','코스타'],gn:['조안','페레','자우메','베르나트','아르나우','폰스','마르티','기엠']},
  cas:{n:'카스티야',west:1,face:['es'],langs:['ib'],seas:['cdz','gib','alb'],sn:['가르시아','로페스','페레스','산체스','마르티네스','고메스'],gn:['후안','페드로','디에고','알론소','곤살로','로드리고']},
  pt:{n:'포르투갈',west:1,face:['es'],langs:['ib'],seas:['por','cdz','mca'],sn:['페레이라','코스타','실바','곤살베스','디아스','로드리게스','멘드스','소자'],gn:['주앙','안탕','디오구','곤살루','알바루','페루','아폰수','루이스']},
  pr:{n:'프로방스',west:1,face:['pt'],langs:['pr'],seas:['lyo','lig'],sn:['블랑','오디베르','레노','지로','파브르','마르탱','로슈'],gn:['장','피에르','앙투안','기욤','오노레','베르트랑','자크']},
  gr:{n:'그리스',west:1,face:['nl'],langs:['gr'],seas:['aeg','cre','mor','mar'],sn:['파라스케바스','니콜라이디스','칼로게로스','멜리시노스','코라키스','바실레이우'],gn:['요르기오스','디미트리오스','니콜라오스','이오안니스','미하일','스타브로스','콘스탄티노스','안드레아스']},
  mg:{n:'마그레브',west:1,face:['ms'],langs:['ar'],seas:['tun','alg','syr','alb'],sn:['알 튀니시','알 마그리비','알 부지','이븐 할둔','알 안달루시'],gn:['아흐마드','유수프','알리','이브라힘','하산','우마르','무함마드','압둘라']},
  mm:{n:'이집트·시리아',west:1,face:['ms'],langs:['ar'],seas:['egy','lev','cyp'],sn:['알 이스칸다라니','알 디미아티','알 바이루티','알 하라비'],gn:['칼릴','수라이만','마흐무드','이스마일','바크르','무사','이사','유누스']},
  tr:{n:'튀르크',west:1,face:['ms'],langs:['tr'],seas:['aeg','mar','bsw','dod'],sn:[''],gn:['메흐메트','무스타파','오스만','카심','투르굿','이스켄데르','휘세인','오르한']}
};
const PORT_ORIGINS=(()=>{const D={it:['it'],ib:['cat'],pr:['pr'],gr:['gr'],tr:['tr'],mg:['mg'],mm:['mm'],gu:['cas']};const O={};for(const p of PORTS)O[p.id]=D[p.cul]||['it'];
  Object.assign(O,{genoa:['gen'],savona:['gen'],bonifacio:['gen'],portovenere:['gen'],chios:['gr','gen'],caffa:['gen','gr'],famagusta:['gr','gen'],venice:['ven'],candia:['gr','ven'],modon:['gr','ven'],corfu:['gr','ven'],negroponte:['gr','ven'],ragusa:['gr','ven'],
   constantinople:['gr','gen','ven'],rhodes:['gr','it'],lisbon:['pt'],lagos:['pt'],ceuta:['pt'],madeira:['pt'],seville:['cas'],cadiz:['cas'],lanzarote:['cas'],palermo:['it','cat'],messina:['it','cat'],trapani:['it','cat'],syracuse:['it','cat']});return O})();
const TRAITS=[['성실함','충성도가 잘 떨어지지 않는다'],['술꾼','급료를 1할 더 달라고 한다'],['겁쟁이','해전에서 사기를 떨어뜨린다'],['고향 생각','고향 항구에 들르면 기운을 낸다'],['욕심쟁이','급료가 밀리면 금방 떠난다'],['농담을 잘함','특별한 것은 없다'],['과묵함','특별한 것은 없다']];
const pick=(a,r)=>a[Math.floor(r()*a.length)];
// 특기 = 가장 높은 능력치 (같으면 원래 특기 우선)
function topSkill(sk,pref){let b=pref&&sk[pref]!=null?pref:'nav';for(const k in SKILLS)if(sk[k]>sk[b])b=k;return b}
function makePerson(orig,r,boost,pid){
  const O=ORIGIN[orig];const sk={};for(const k in SKILLS)sk[k]=1+(r()<.35?1:0)+(r()<.12?1:0);
  const u=r(),gr=u<.15?.7:u<.62?1:u<.9?1.4:1.8; // 배우는 속도: 빨리 배우는 사람은 처음 솜씨가 낮다
  let spec=Object.keys(SKILLS)[Math.floor(r()*8)];sk[spec]=clamp(3+Math.floor(r()*2.2)+(boost||0)+(gr<1?1:gr>1?-1:0),2,5);
  if(r()<.4){const s2=Object.keys(SKILLS)[Math.floor(r()*8)];if(s2!==spec)sk[s2]=Math.min(4,Math.max(sk[s2],2+Math.floor(r()*2)))}
  spec=topSkill(sk,spec);
  const langs=[...O.langs];if(r()<.3){const extra=pick(['it','ib','gr','ar','tr','pr'],r);if(!langs.includes(extra))langs.push(extra)}
  // 아는 바다: 보통은 고향 앞바다 하나, 가끔 이웃 바다까지. 드물게 큰 항로를 다 아는 노련한 뱃사람
  const loc=(pid&&PORT_PILOTS[pid])||[],both=loc.filter(z=>O.seas.includes(z));const seas=[pick(both.length?both:(loc.length&&r()<.5?loc:O.seas),r)];
  if(r()<.3){const nb=[...new Set([...loc,...O.seas])].filter(z=>!seas.includes(z));if(nb.length)seas.push(pick(nb,r))}
  let vet=0;if(r()<.08){const rs=SEA_ROUTES.filter(R=>R.some(z=>seas.includes(z)));const R=pick(rs.length?rs:SEA_ROUTES,r);for(const z of R)if(!seas.includes(z))seas.push(z);vet=1}
  const name=O.west?pick(O.gn,r)+(O.sn[0]?' '+pick(O.sn,r):''):(O.sn[0]?pick(O.sn,r)+' ':'')+pick(O.gn,r);const tr=pick(TRAITS,r);
  const tot=Object.values(sk).reduce((a,b)=>a+b,0);
  return{id:'p'+Math.floor(r()*1e9).toString(36),n:name,o:orig,face:pick(O.face,r),seed:Math.floor(r()*1e6),sk,spec,langs,seas,vet,trait:tr[0],gr,
    wage:Math.round((tot*4+langs.length*6+seas.length*6)*(tr[0]==='술꾼'?1.1:1)*(vet?1.3:1)),loy:60+Math.floor(r()*20),xp:{},role:null,fameReq:sk[spec]>=5?60+Math.floor(r()*80):0}
}
const aboard=()=>G.people||[];
function roleP(role){return aboard().find(x=>x.role===role)||null}
function roleSk(role){const p=roleP(role);return p?p.sk[ROLES[role].sk]/2:0} // 능력치 1~10을 효과 계산에서는 절반으로 (10 = 예전 최고 5)
// --- 성장: 직책을 맡아 일할수록 그 솜씨가 는다. 단계가 오를수록 더디고, 사람마다 배우는 속도가 다르다 ---
const GRW={.7:'더딤',1:'보통',1.4:'빠름',1.8:'아주 빠름'},XPN=lv=>6*lv*lv;
function gainXp(x,k,a){if(!x||!(a>0)||x.sk[k]>=10)return;x.xp=x.xp||{};x.xp[k]=(x.xp[k]||0)+a*(x.gr||1);
  while(x.sk[k]<10&&x.xp[k]>=XPN(x.sk[k])){x.xp[k]-=XPN(x.sk[k]);x.sk[k]++;x.wage=Math.round(x.wage+3);x.spec=topSkill(x.sk,x.spec);
    addLog(`${x.n}의 ${SKILLS[k]} 솜씨가 늘었다! (${x.sk[k]}/10)`);if(x.sk[k]>=10){x.xp[k]=0;addNews('경지에 이르다',`${x.n}의 ${SKILLS[k]} 솜씨가 더 오를 데 없는 경지에 이르렀다.`)}}}
const roleXp=(role,a)=>{const x=roleP(role);if(x)gainXp(x,ROLES[role].sk,a)};
function knowsSea(zid){return aboard().filter(x=>x.seas.includes(zid))}
// 주점에 있는 사람들 (몇 달마다 바뀐다)
function tavernPeople(p){G.tav=G.tav||{};const t=G.tav[p.id];if(t&&G.day-t.day<100)return t.list;
  const r=rng((G.seed^hashStr(p.id))+G.day);const n=(r()<.25?0:r()<.6?1:2)+(p.id==='hoian'&&hasPriv('quang')?2:0);const list=[];const ori=PORT_ORIGINS[p.id]||['it'];
  for(let i=0;i<n;i++)list.push(makePerson(pick(ori,r),r,0,p.id));
  // 이 항구에서 쓰는 말을 아는 사람이 하나쯤은 있게
  if(p.interp&&p.interp.length&&!list.some(x=>x.langs.some(l=>p.interp.includes(l)))&&r()<.7){const q=makePerson(pick(ori,r),r,0,p.id);const l=pick(p.interp,r);if(!q.langs.includes(l))q.langs.push(l);list.push(q)}
  G.tav[p.id]={day:G.day,list};return list}
const SK_ORDER=['nav','sur','obs','lead','trd','gun','war','med'];
let PCARD={};
function personCard(x,btn){PCARD[x.id]=x;
  return`<div style="display:flex;gap:8px;margin:4px 0;align-items:center"><canvas width="48" height="56" data-face="${x.face}:${x.seed}" style="width:36px;height:42px;border:1px solid #aaa;flex:none"></canvas>
  <div style="flex:1"><span class="y">${esc(x.n)}</span> <span class="d">${ORIGIN[x.o].n} · ${esc(x.trait)}</span>${x.role?` <span class="g">[${ROLES[x.role].n}]</span>`:''}<br>
  특기 <span class="c">${SKILLS[x.spec]} ${x.sk[x.spec]}/10</span> · 배우는 속도 <span class="${(x.gr||1)>1?'g':(x.gr||1)<1?'r':''}">${GRW[x.gr||1]||'보통'}</span> <button data-stat="${x.id}" style="height:14px;line-height:12px;padding:0 4px">세부 능력치</button> · 말: ${x.langs.map(l=>LANGS[l]).join('·')} · ${x.vet?'<span class="y">노련한 뱃사람</span> · ':''}아는 바다: ${x.seas.map(z=>ZD[z]?ZD[z].n:z).join('·')} · 월급 ${x.wage}솔도${x.loy<40?` · <span class="r">충성 ${x.loy}</span>`:''}</div>${btn||''}</div>`}
// 세부 능력치 창
const SK_ROLE={};for(const k in ROLES)SK_ROLE[ROLES[k].sk]=ROLES[k].n;
function statPop(x){const bar=v=>'■'.repeat(v)+'<span class="d">'+'□'.repeat(10-v)+'</span>';
  pop(`${x.n} — 능력치`,`<table class="sk7">${SK_ORDER.map(k=>`<tr><td class="${k===x.spec?'y':'c'}">${SKILLS[k]}${k===x.spec?' ★':''}</td><td class="y">${bar(x.sk[k])}</td><td>${x.sk[k]}${x.sk[k]<10&&x.xp&&x.xp[k]?` <span class="d">(${Math.floor(x.xp[k]/XPN(x.sk[k])*100)}%)</span>`:''}</td><td class="d">${SK_ROLE[k]} 자리에 쓰임</td></tr>`).join('')}</table>
   <p class="d" style="margin-top:6px">★ 특기 · 배우는 속도 ${GRW[x.gr||1]||'보통'} · 직책을 맡아 일하면 그 직책의 능력치가 경험으로 오른다 (최대 10, 오를수록 더디다)</p>`)}
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-stat]');if(!b)return;e.stopPropagation();const x=PCARD[b.dataset.stat];if(x)statPop(x)},true);
function drawFaces(){document.querySelectorAll('canvas[data-face]').forEach(c=>{const[f,s]=c.dataset.face.split(':');drawPortrait(c,f,+s)})}
// 인물 관리 (선장실 탭)
function crewTab(){
  const ps=aboard();
  const rows=ROLE_ORDER.map(k=>{const x=roleP(k);return`<tr><td class="c">${ROLES[k].n} <span class="d">(${SKILLS[ROLES[k].sk]})</span></td><td>${x?esc(x.n)+` <span class="d">(${SKILLS[ROLES[k].sk]} ${x.sk[ROLES[k].sk]})</span>`:'<span class="d">비어 있음</span>'}</td><td class="d">${ROLES[k].d}</td></tr>`}).join('');
  return`<table><tr><th>직책 (주요 능력)</th><th>맡은 사람</th><th>효과</th></tr>${rows}</table>
   <p class="c" style="margin-top:8px">함께 탄 사람들 (${ps.length}/${MAXPEOPLE}) — 직책 버튼으로 자리를 맡긴다</p>
   ${ps.map((x,i)=>personCard(x,`<div style="display:flex;flex-direction:column;gap:2px">${`<select data-role="${i}" style="font:inherit;background:#000;color:#fff;border:1px solid #aaa"><option value="">동승</option>${ROLE_ORDER.map(k=>`<option value="${k}" ${x.role===k?'selected':''}>${ROLES[k].n} (${SKILLS[ROLES[k].sk]} ${x.sk[ROLES[k].sk]})</option>`).join('')}</select>`}<button data-fire="${i}">내보내기</button></div>`)).join('')||'<p class="d">아직 아무도 없다. 항구 주점에서 사람을 찾아보자.</p>'}
   <p class="d">말을 아는 사람이 타고 있으면 직책과 상관없이 통역이 된다. 아는 바다는 그 해역에서 길잡이가 되며, 항해사 자리에 있으면 효과가 더 크다.</p>
   <p class="c" style="margin-top:6px">아는 바다 <span class="d">(해도의 [아는 바다] 버튼으로 지도에서 볼 수 있다)</span></p>
   <table class="tt"><tr><th>해역</th><th>아는 정도</th><th>근거</th></tr>${PILOTZ.map(z=>({z,k:zoneKnow(z.id)})).filter(o=>o.k.lv||o.k.exp).sort((a,b)=>b.k.lv-a.k.lv).map(({z,k})=>`<tr><td>${esc(z.n)}</td><td class="${['r','y','g'][k.lv]}">${KNOWW[k.lv]}</td><td class="d">${esc(knowWhy(k))}</td></tr>`).join('')||'<tr><td class="d">아직 아는 바다가 없다</td></tr>'}</table>`}
function bindCrewTab(redraw){const mb=$('mbody');drawFaces();
  mb.querySelectorAll('[data-role]').forEach(s=>s.onchange=()=>{const x=aboard()[+s.dataset.role];const r=s.value||null;if(r){const prev=roleP(r);if(prev)prev.role=null}x.role=r;redraw()});
  mb.querySelectorAll('[data-fire]').forEach(b=>b.onclick=()=>{const x=aboard()[+b.dataset.fire];G.people.splice(+b.dataset.fire,1);addLog(`${J(x.n,'을','를')} 내보냈다.`,false);redraw()})}
function hirePerson(x,p,from){
  if(aboard().length>=MAXPEOPLE){warn('자리가 없다',`배에 더 태울 자리가 없다. (최대 ${MAXPEOPLE}명)`);return false}
  const qg=p&&p.id==='hoian'&&hasPriv('quang');if(qg)x.fameReq=0;
  if(G.fame<x.fameReq){warn('거절',`${x.n}: "이름도 없는 상회 밑에서 일할 생각은 없소." (명성 ${x.fameReq} 이상 필요)`);return false}
  const fee=Math.round(x.wage*(qg?1.5:3));if(p){if(G.money[p.cur]*curVal(p.cur)<fee){warn('돈 부족',`계약금 ${fee}솔도 상당이 모자란다.`);return false}G.money[p.cur]-=toLocal(fee,p.cur)}
  G.people=G.people||[];G.people.push(x);if(from)from.splice(from.indexOf(x),1);
  if(!roleP(x.spec==='lead'?'boat':x.spec==='trd'?'acct':x.spec))x.role=x.spec==='lead'?'boat':x.spec==='trd'?'acct':x.spec;
  addLog(`${J(x.n,'이','가')} 칼비 상회에 합류했다.${x.role?` (${ROLES[x.role].n})`:''}`,false);topBar();return true}
// 매달: 경험·충성도
function peopleMonthly(paid,starving){
  for(const x of aboard()){
    if(!paid)x.loy-=x.trait==='욕심쟁이'?30:x.trait==='성실함'?8:18;
    if(starving)x.loy-=x.trait==='성실함'?4:10;
    if(paid&&!starving)x.loy=Math.min(100,x.loy+3);
  }}
function peopleLeaveAtPort(p){const gone=[];G.people=aboard().filter(x=>{if(x.loy<25){gone.push(x);return false}return true});
  for(const x of gone){addNews('이탈',`${J(x.n,'이','가')} ${p.n}에서 배를 떠났다.`);}
  if(gone.length)modalQueue.push(()=>msg('떠나는 사람',gone.map(x=>`${x.n}: "${x.loy<0?'급료도 못 받고 굶으며 더는 못 버티겠소.':'미안하지만 여기서 내리겠소.'}"`).join('\n')))}
function hometownTalk(p){for(const x of aboard()){const home=(PORT_ORIGINS[p.id]||[])[0];if(home===x.o&&x.trait==='고향 생각'){x.loy=Math.min(100,x.loy+10);addLog(`${x.n}: "고향 바다 냄새가 나는군." (충성 상승)`,false)}else if(home===x.o&&Math.random()<.3)addLog(`${x.n}: "여기라면 내가 잘 알지."`,false)}}
// 바다에서 표류자를 만난다
function castawayEvent(){const r=rng((Math.random()*1e9)|0);const{lat,lon}=t2ll(G.pos.x,G.pos.y);
  const ori=lon<-6?pick(['pt','cas'],r):lon>22?pick(['gr','tr','ven'],r):lat<37?pick(['mg','cat','gen'],r):pick(['it','gen','ven','cat','pr'],r);const x=makePerson(ori,r);
  showModal('표류자',`<div class="story"><canvas width="48" height="56" id="cwf"></canvas><div class="t"><p>부서진 배 조각에 매달린 사람을 발견했다. 구조하는 데 하루가 걸린다.</p><p class="d">${ORIGIN[ori].n} 사람으로 보인다.</p></div></div>`,
   [['구조한다',()=>{closeModal();dailyTick(false);modalQueue.length=0;showModal('구조',`<p>${esc(x.n)}: "목숨을 구해 주셨으니 이 은혜는 갚겠소. 배에 태워 주시겠소?"</p>${personCard(x)}`,[['태운다 (계약금 없음)',()=>{closeModal();x.loy=85;x.fameReq=0;hirePerson(x,null,null)}],['다음 항구에 내려 준다',()=>{closeModal();G.fame+=5;addLog(`${J(x.n,'을','를')} 구해 주었다. (명성 +5)`)}]]);setTimeout(drawFaces,0)}],['지나친다',closeModal]]);
  drawPortrait($('cwf'),x.face,x.seed)}
// 항구에서 생기는 만남
function portMeetEvent(p){if(Math.random()>.12||aboard().length>=MAXPEOPLE)return;const r=rng((Math.random()*1e9)|0);const x=makePerson(pick(PORT_ORIGINS[p.id]||['it'],r),r,1);const debt=Math.round(x.wage*6);
  modalQueue.push(()=>{showModal('부두의 소란',`<p>빚쟁이들에게 둘러싸인 사람이 있다. 빚 ${debt}솔도 상당을 대신 갚아 주면 그 대가로 일하겠다고 한다.</p>${personCard(x)}`,
   [[`빚을 갚아 준다 (${moneyStr(p.cur,toLocal(debt,p.cur))})`,()=>{if(G.money[p.cur]*curVal(p.cur)<debt){warn('돈 부족','갚아 줄 돈이 없다.');return}closeModal();G.money[p.cur]-=toLocal(debt,p.cur);x.fameReq=0;x.loy=80;hirePerson(x,null,null)}],['모른 척한다',closeModal]]);setTimeout(drawFaces,0)})}

// --- 상인 조합 · 의뢰 ---
// --- 해도집: 해역마다 얼마나 정확히 그렸는지. 해안 칸(해안이 적은 먼바다는 바다 칸)을 기준으로 잰다 ---
const CB_ST=[[0,'모름'],[.4,'윤곽'],[.65,'쓸 만함'],[.85,'정밀']];
let ZT=null;
function zoneTargets(){if(ZT)return ZT;ZT={};const near=(x,y)=>{for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<MW&&yy<MH&&isLand(xx,yy))return true}return false};
  const coast={},all={};for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(isLand(x,y))continue;const z=zoneAt(x+.5,y+.5);if(!z)continue;const i=y*MW+x;(all[z.id]=all[z.id]||[]).push(i);if(near(x,y))(coast[z.id]=coast[z.id]||[]).push(i)}
  for(const z of PILOTZ){const c=coast[z.id]||[],a=all[z.id]||[];ZT[z.id]=c.length>=25?c:a.filter(i=>(i%MW)%2===0&&Math.floor(i/MW)%2===0)}return ZT}
function zoneScore(id){const t=zoneTargets()[id];if(!t||!t.length)return 0;let s=0;for(const i of t)s+=Math.min(1,CQ[i]/.85);return s/t.length}
const zStage=v=>{let k=0;for(let i=0;i<CB_ST.length;i++)if(v>=CB_ST[i][0])k=i;return k};
const zCenter=id=>{const t=zoneTargets()[id]||[];let x=0,y=0;for(const i of t){x+=i%MW;y+=Math.floor(i/MW)}return t.length?{x:x/t.length,y:y/t.length}:{x:0,y:0}};
function chartCheck(quiet){G.cbs=G.cbs||{};for(const z of PILOTZ){const st=zStage(zoneScore(z.id)),was=G.cbs[z.id]||0;if(st>was){G.cbs[z.id]=st;
    if(st>=2){const base=cqAt(zCenter(z.id).x,zCenter(z.id).y),fm=st===3?Math.round(15+25*(1-Math.min(1,base/.5))):5;G.fame+=fm;
      if(!quiet)addNews(st===3?'정밀 해도 완성':'해도가 쓸 만해졌다',`${z.n}의 해도를 ${st===3?'정밀하게 완성했다. 이 바다에서는 위치를 덜 잃는다':'쓸 만하게 고쳐 그렸다'}. (명성 +${fm})`)}}}}
const zPrecise=()=>{const z=zoneAt(G.pos.x,G.pos.y);return !!(z&&G.cbs&&G.cbs[z.id]>=3)};
function chartBookHtml(){chartCheck();const rows=PILOTZ.map(z=>{const v=zoneScore(z.id),st=zStage(v),sv=(G.surveys||[]).find(s=>s.z===z.id);const w=Math.round(v*100);
    return`<tr><td>${esc(z.n)}</td><td><span style="display:inline-block;width:80px;height:7px;background:#223;vertical-align:middle"><span style="display:block;width:${Math.round(v*80)}px;height:7px;background:${['#666','#aa8844','#55aaff','#55ff55'][st]}"></span></span> <span class="n">${w}%</span></td><td class="${['d','','c','g'][st]}">${CB_ST[st][1]}</td><td>${sv?`<span class="y">측량 의뢰 ${Math.round(sv.tgt*100)}%까지</span>`:''}</td></tr>`}).join('');
  const tot=PILOTZ.reduce((a,z)=>a+zoneScore(z.id),0)/PILOTZ.length,nP=PILOTZ.filter(z=>(G.cbs||{})[z.id]>=3).length;
  return`<p>해도집 완성도 <span class="y">${Math.round(tot*100)}%</span> · 정밀하게 그린 바다 <span class="y">${nP}</span>/${PILOTZ.length}곳</p><p class="d">해안을 따라 다니고, 안내인과 지도 조각을 모으면 해도가 정확해진다. '쓸 만함'에 이르면 명성 +5, '정밀'에 이르면 명성(먼 바다일수록 많이)을 얻고 그 바다에서 위치를 덜 잃는다.</p><table class="tt">${rows}</table>`}
// --- 측량 의뢰 ---
const svIssuer=p=>p.id==='venice'?'베네치아 해상 관리청':p.id==='livorno'?'피렌체 해상 집정관':'상인 조합';
function genSurveys(p){const out=[];const cand=PILOTZ.map(z=>{const c=zCenter(z.id),d=Math.hypot(c.x-p.tx,c.y-p.ty),v=zoneScore(z.id);return{z,d,v}}).filter(o=>o.d<70&&o.v<.8&&!(G.surveys||[]).some(s=>s.z===o.z.id));
  cand.sort((a,b)=>a.d-b.d);const pool=cand.slice(0,6);for(let i=0;i<2&&pool.length;i++){if(Math.random()<.35&&i>0)break;const o=pool.splice(Math.random()*pool.length|0,1)[0];
    const tgt=CB_ST.map(s=>s[0]).find(t=>t>=o.v+.12)||.85;const r=Math.round((2500+16000*(tgt-o.v))*(1+o.d/60)*(['boj','can','mad','atl','mca'].includes(o.z.id)?1.8:1)/100)*100;
    out.push({z:o.z.id,tgt,r,from:p.id,iss:svIssuer(p),due:G.day+Math.round(150+o.d*1.5+Math.random()*90)})}
  return out}
const svLeft=s=>s.due-G.day;
function svCheckDock(p){G.surveys=G.surveys||[];const keep=[];for(const s of G.surveys){if(s.from===p.id&&zoneScore(s.z)>=s.tgt){const cu=p.cur;G.money[cu]+=toLocal(s.r,cu);G.fame+=20;relAdd(p,3000);
      msg('측량 의뢰 완료',`${s.iss}에 ${ZD[s.z].n}의 해도를 바쳤다.\n보수 ${moneyStr(cu,toLocal(s.r,cu))}와 명성 +20을 얻었다.`);addNews('측량 의뢰 완료',`${ZD[s.z].n} 해도를 ${PD[s.from].n} ${s.iss}에 넘겼다.`)}else keep.push(s)}G.surveys=keep}
function svDaily(){if(!G.surveys||!G.surveys.length)return;G.surveys=G.surveys.filter(s=>{const d=svLeft(s);if(d===30)addLog(`측량 의뢰 기한 30일 남음: ${ZD[s.z].n} ${Math.round(zoneScore(s.z)*100)}/${Math.round(s.tgt*100)}%`);
  if(d<0){G.fame=Math.max(0,G.fame-10);addNews('측량 의뢰 실패',`${ZD[s.z].n} 해도를 기한 안에 그려 가지 못했다. (명성 -10)`);return false}return true})}
const svLine=s=>`${ZD[s.z].n} 해도 ${Math.round(zoneScore(s.z)*100)}/${Math.round(s.tgt*100)}% → ${PD[s.from].n} ${s.iss} · ${svLeft(s)}일 남음`;
function genOffers(p){
  // 의뢰는 의뢰를 낸 항구와 관계있게: 이 항구 물건을 가까운 곳으로 보내거나, 가까운 곳 물건을 이 항구로 가져오기
  const known=q=>q.id!==p.id&&!q.minor&&(G.visited[q.id]||G.rumored[q.id])&&!q.ming;const dist=q=>Math.hypot(q.tx-p.tx,q.ty-p.ty);
  let near=PORTS.filter(q=>known(q)&&dist(q)<=42);if(near.length<2)near=PORTS.filter(q=>known(q)&&dist(q)<=70);
  const list=[],mk=(g,q,to,src,m,d)=>{const days=Math.round(35+d*1.1+Math.random()*50);list.push({g,q,to,from:p.id,src,due:G.day+days,r:Math.round(GD[g].b*q*(m+.5)*(1+d/120)*(fameTier()>=1?1.1:1))})};
  for(let i=0;i<4&&near.length&&list.length<3;i++){const qn=10*(2+Math.random()*6|0);
    if(i%2===0){const gs=Object.keys(p.prod).filter(g=>GD[g]&&inSeason(g));const opts=[];for(const t of near)for(const g of gs)if((t.dem[g]||0)>=1.2)opts.push([g,t]);if(!opts.length)continue;const[g,t]=opts[Math.random()*opts.length|0];mk(g,qn,t.id,p.id,t.dem[g],dist(t))}
    else{const opts=[];for(const[g,m]of Object.entries(p.dem))if(m>=1.2)for(const s of near)if(s.prod[g])opts.push([g,s,m]);if(!opts.length)continue;const[g,s2,m]=opts[Math.random()*opts.length|0];mk(g,qn,p.id,s2.id,m,dist(s2))}}
  if(p.lender&&fameTier()>=3&&Math.random()<.5){const g=pick(['silk','pepper','grana','saffron','furs','alum'],Math.random);const q=10*(8+Math.random()*8|0);list.unshift({g,q,to:p.id,from:p.id,due:G.day+200+Math.random()*120|0,r:Math.round(GD[g].b*q*2.3),sp:1})}
  G.offers[p.id]={day:G.day,list,sv:p.ming?[]:genSurveys(p)};
}
const ctPay=c=>{const cu=PD[c.to].cur;return moneyStr(cu,toLocal(c.r,cu))};
function guild(p){
  if(!G.offers[p.id]||G.day-G.offers[p.id].day>45)genOffers(p);const o=G.offers[p.id].list;
  const t=talk(p);
  const rows=o.map((c,i)=>`<tr><td>${c.sp?'<span class="y">[큰 상회의 주문]</span> ':''}${esc(GD[c.g].n)} ${c.q}상자${c.src&&c.src!==p.id&&PD[c.src]?` <span class="d">(${esc(PD[c.src].n)} 등에서 구함)</span>`:''}</td><td>→ ${esc(PD[c.to].n)}</td><td class="n">${dateStr(c.due)}까지</td><td class="n y">${ctPay(c)}</td><td><button data-c="${i}" ${G.contracts.length<maxContracts()&&t>0?'':'disabled'}>맡는다</button></td></tr>`).join('');
  const mine=G.contracts.map(c=>`<p>· ${esc(GD[c.g].n)} ${c.q}상자 → ${esc(PD[c.to].n)} (${dateStr(c.due)}까지 · <span class="${ctCls(ctLeft(c))}">${ctLeft(c)}일 남음</span>, ${ctPay(c)})</p>`).join('')||'<p class="d">맡은 의뢰 없음</p>';
  showModal(`${p.n} 상인 조합`,`${t===0?'<p class="r">말이 통하지 않아 의뢰를 받을 수 없다.</p>':''}<p>운송·납품 의뢰. 기한 안에 물건을 목적지 교역소에 납품하면 보수와 명성(+30)을 얻는다. 보수는 목적지 화폐로 받는다. 실패하면 명성 -15.</p><table><tr><th>물건</th><th>목적지</th><th class="n">기한</th><th class="n">보수</th><th></th></tr>${rows||'<tr><td class="d">지금은 의뢰가 없다</td></tr>'}</table><p class="c" style="margin-top:6px">맡은 의뢰 (최대 ${maxContracts()}건)</p>${mine}`,[['닫기',()=>{closeModal();showPort(p)}]]);
  if(p.lender){$('mbody').insertAdjacentHTML('beforeend',loanHtml(p));bindLoan(p,()=>guild(p))}
  {const sv=G.offers[p.id].sv||(G.offers[p.id].sv=genSurveys(p));G.surveys=G.surveys||[];const L=v=>moneyStr(p.cur,toLocal(v,p.cur));
   $('mbody').insertAdjacentHTML('beforeend',`<p class="c" style="margin-top:6px">측량 의뢰 — ${svIssuer(p)} <span class="d">(그 바다 해도를 정해진 만큼 그려 이 항구로 가져온다 · 동시에 2건까지 · 명성 +20, 실패하면 -10)</span></p><table>${sv.map((s,i)=>`<tr><td>${esc(ZD[s.z].n)}</td><td class="n">지금 ${Math.round(zoneScore(s.z)*100)}% → ${Math.round(s.tgt*100)}%</td><td class="n">${dateStr(s.due)}까지</td><td class="n y">${L(s.r)}</td><td><button data-sv="${i}" ${G.surveys.length<2&&t>0?'':'disabled'}>맡는다</button></td></tr>`).join('')||'<tr><td class="d">지금은 측량 의뢰가 없다</td></tr>'}</table>${G.surveys.map(s=>`<p>· ${esc(svLine(s))}</p>`).join('')}`);
   $('mbody').querySelectorAll('[data-sv]').forEach(b=>b.onclick=()=>{G.surveys.push(sv.splice(+b.dataset.sv,1)[0]);guild(p)})}
  {const px=G.offers[p.id].px||(G.offers[p.id].px=genPax(p));G.pax=G.pax||[];const room=fleet().cap-cargoUsed();
   $('mbody').insertAdjacentHTML('beforeend',`<p class="c" style="margin-top:6px">승객 <span class="d">(한 명당 ${PAXW}관의 자리 · 기한 안에 내려 주면 운임 · 늦으면 명성 -5)</span></p><table>${px.map((x,i)=>`<tr><td>${PAX_K[x.kind].n} ${x.n}명</td><td>→ ${esc(PD[x.to].n)}</td><td class="n">${dateStr(x.due)}까지</td><td class="n y">${fmt(x.pay)}솔도</td><td><button data-px="${i}" ${room>=x.n*PAXW?'':'disabled'}>태운다</button></td></tr>${x.kind==='mis'?'':''}`).join('')||'<tr><td class="d">지금은 태울 승객이 없다</td></tr>'}</table>${G.pax.map(x=>`<p>· ${esc(paxLine(x))}</p>`).join('')}`);
   $('mbody').querySelectorAll('[data-px]').forEach(b=>b.onclick=()=>{G.pax.push(px.splice(+b.dataset.px,1)[0]);topBar();guild(p)})}
  {const ms=G.offers[p.id].ms||(G.offers[p.id].ms=genMissions(p));G.missions=G.missions||[];
   $('mbody').insertAdjacentHTML('beforeend',`<p class="c" style="margin-top:6px">토벌·호위 <span class="d">(토벌: 그 바다에서 그 해적을 물리치고 이 항구로 알리면 현상금·명성 +25 / 호위: 함께 가는 상선이 해적을 부른다 · 기한 넘기면 명성 -8)</span></p><table>${ms.map((m,i)=>`<tr><td>${esc(msLine(m))}</td><td><button data-ms="${i}" ${G.missions.length<2?'':'disabled'}>맡는다</button></td></tr>`).join('')||'<tr><td class="d">지금은 없다</td></tr>'}</table>${G.missions.map(m=>`<p>· ${esc(msLine(m))}${m.done?' <span class="g">(물리침 — 알리러 가자)</span>':''}</p>`).join('')}`);
   $('mbody').querySelectorAll('[data-ms]').forEach(b=>b.onclick=()=>{G.missions.push(ms.splice(+b.dataset.ms,1)[0]);guild(p)})}
  $('mbody').querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const c=o.splice(+b.dataset.c,1)[0];G.contracts.push(c);guild(p)});
}
function permit(p){
  const ok=permitOk();const fee=fameTier()>=2?1200:1500;
  showModal('쓰시마 번청',`<p>조선과의 무역은 쓰시마 번의 손을 거쳐야 한다. 번에 은을 바치면 1년 동안 부산 왜관 출입을 허락하는 문서(도서)를 내준다.</p>
   <p>${ok?`<span class="g">허가 유효: ${dateStr(G.permitUntil)}까지</span>`:'<span class="y">허가 없음</span>'}</p>${ok?`<p>올해 남은 왜관 입항: <span class="y">${wgLeft()}/${wgVisits()}번</span></p>`:''}<p class="d">허가 1년 동안 왜관에서 거래할 수 있는 횟수는 ${wgVisits()}번이다(명성이 높을수록 늘어난다). 거래를 하지 않고 물·식량만 받으면 횟수를 쓰지 않는다. 한 번 입항에 ${fmt(KOREA_CAP)}솔도 상당까지 거래할 수 있다. 허가를 새로 받으면 횟수도 새로 생긴다. 조선어 통역도 이곳에서 구할 수 있다.</p>`,
   [[`허가 받기 (은 ${fmt(fee)}솔도)`,()=>{if(G.money.sol<fee){warn('돈 부족','은이 모자란다.');return}G.money.sol-=fee;G.permitUntil=(permitOk()?G.permitUntil:G.day)+365;G.permitUsed=0;addNews('쓰시마 허가',`부산 왜관 출입 허가를 얻었다. 1년 동안 ${wgVisits()}번 거래할 수 있다.`);topBar();permit(p)}],['닫기',()=>{closeModal();showPort(p)}]]);
}
// --- 선장실 ---
const RANKS=[[0,'신참 상인'],[100,'이름을 알린 상인'],[300,'바다의 상인'],[700,'리보르노의 거상'],[1500,'지중해의 대상인']];
const rank=f=>(RANKS.filter(r=>f>=r[0]).pop()||RANKS[0])[1];
// 명성 단계와 열리는 것
const fameTier=()=>{let i=0;RANKS.forEach((r,k)=>{if(G.fame>=r[0])i=k});return i};
const PERKS=[
  [],
  ['상인 조합 의뢰 4건까지 · 보수 1할 증가','모든 항구 제값 거래 한도 +10%','선주문 3건까지'],
  ['해상 대부 이자 5%p 인하','큰 배(카라크 등 20만 솔도 이상) 구매 자격','제값 거래 한도 +20%','선주문 4건까지'],
  ['입항세 절반','큰 상회의 특별 주문','제값 거래 한도 +35%','선주문 5건까지'],
  ['제값 거래 한도 +50%','선주문 6건까지']];
const wgVisits=()=>[4,5,6,6,8][fameTier()];
const wgLeft=()=>permitOk()?Math.max(0,wgVisits()-(G.permitUsed||0)):0;
const maxContracts=()=>fameTier()>=1?4:3;
const bigShipOk=s=>s.price<200000||fameTier()>=2;
function perksNow(){const t=fameTier();const out=[];for(let i=1;i<=t;i++)out.push(...PERKS[i]);return out}
function fameCheck(){const t=fameTier();if(G.flags.fameTier==null){G.flags.fameTier=t;return}if(t>G.flags.fameTier){for(let i=G.flags.fameTier+1;i<=t;i++)addNews(`명성: ${RANKS[i][1]}`,`칼비 상회의 이름이 널리 알려졌다. 이제 ${PERKS[i].join(', ')}.`);G.flags.fameTier=t}else if(t<G.flags.fameTier)G.flags.fameTier=t}
// --- 해상 대부: 출자를 받아 항해하고, 돌아오면 이자를 붙여 갚는다. 배를 잃으면 갚지 않는다 ---
const loanOwed=()=>G.loan?Math.round(G.loan.amt*(1+G.loan.rate+(G.loan.late?.1:0))):0;
function rankIdx(){const a=assets()+(G.loan?loanOwed():0);let i=0;HOUSE.forEach((r,k)=>{if(a>=r[0])i=k});return i}
function loanOffers(){const ri=rankIdx();const mx=[8000,20000,50000,120000,300000,600000][ri];const rate=clamp(.42-.04*ri-Math.min(.08,G.fame/2500)-(fameTier()>=2?.05:0)-(hasPriv('medici')?.05:0),.1,.45);return[mx/3,mx*2/3,mx].map(a=>({amt:Math.round(a/100)*100,rate}))}
function loanMonthly(){const L=G.loan;if(!L)return;
  if(!L.late&&G.day>L.due){L.late=1;G.fame=Math.max(0,G.fame-15);addNews('해상 대부 기한 넘김',`해상 대부을 기한 안에 갚지 못했다. 이자가 1할 더 붙었다. (명성 -15)`)}
  if(L.late&&G.day>L.due+180){const o=loanOwed();const paid=Math.min(o,totalSilver());payBase(paid,'sol');G.loan=null;G.fame=Math.max(0,G.fame-30);G.flags.noLoan=G.day+730;
    addNews('해상 대부 추심',`출자자들이 빚을 받으러 왔다. ${fmt(paid)}솔도를 빼앗겼다. 2년 동안은 아무도 돈을 대 주지 않을 것이다. (명성 -30)`)}}
function loanHtml(p){const L=G.loan;
  if(L)return`<p class="c" style="margin-top:8px">해상 대부 (코멘다)</p><p>빌린 돈 ${fmt(L.amt)}솔도 · 이자 ${Math.round(L.rate*100)}%${L.late?' <span class="r">+ 기한 넘김 1할</span>':''} · 갚을 돈 <span class="y">${fmt(loanOwed())}솔도</span> · 기한 ${dateStr(L.due)}</p>
   <p><button id="lpay" ${totalSilver()>=loanOwed()?'':'disabled'}>갚는다 (${fmt(loanOwed())}솔도)</button></p><p class="d">배를 잃으면(함대 값의 4할 이상) 갚지 않아도 된다. 기한을 반년 넘기면 출자자들이 강제로 받아 간다.</p>`;
  if(G.flags.noLoan&&G.day<G.flags.noLoan)return`<p class="c" style="margin-top:8px">해상 대부 (코멘다)</p><p class="r">빚을 떼먹은 소문 때문에 ${dateStr(G.flags.noLoan)}까지는 아무도 돈을 대 주지 않는다.</p>`;
  const of=loanOffers();
  return`<p class="c" style="margin-top:8px">해상 대부 (코멘다)</p><p class="d">출자자에게 은을 빌려 항해한다. 1년 안에 돌아와 이자를 붙여 갚는다. 배를 잃으면 빚은 사라진다. 상회의 위상이 높을수록 많이, 싸게 빌릴 수 있다.</p>
   <p>${of.map((o,i)=>`<button data-loan="${i}">${fmt(o.amt)}솔도 빌리기 (이자 ${Math.round(o.rate*100)}%)</button>`).join(' ')}</p>`}
function bindLoan(p,redraw){const mb=$('mbody');
  mb.querySelectorAll('[data-loan]').forEach(b=>b.onclick=()=>{const o=loanOffers()[+b.dataset.loan];G.loan={amt:o.amt,rate:o.rate,day:G.day,due:G.day+365,from:p.id};G.money.sol+=o.amt;addNews('해상 대부',`${p.n}의 출자자에게서 은 ${fmt(o.amt)}솔도를 빌렸다. ${dateStr(G.day+365)}까지 ${fmt(loanOwed())}솔도를 갚아야 한다.`);topBar();redraw()});
  if($('lpay'))$('lpay').onclick=()=>{const o=loanOwed();if(!payBase(o,'sol'))return;G.loan=null;G.fame+=10;addNews('해상 대부 상환',`해상 대부 ${fmt(o)}솔도를 갚았다. 출자자들의 신용을 얻었다. (명성 +10)`);topBar();redraw()}}
const HOUSE=[[0,'이름 없는 상회'],[20000,'리보르노의 작은 상회'],[100000,'토스카나에 이름난 상회'],[400000,'티레니아해에 이름난 상회'],[1200000,'지중해에 이름난 상회'],[3000000,'지중해 제일의 상회']];
const houseRank=a=>(HOUSE.filter(r=>a>=r[0]).pop()||HOUSE[0])[1];
let cabTab='st',ledG=null;
function ledAge(d){const m=Math.floor((G.day-d)/30);return m<1?'이번 달':m+'달 전'}
function bizHtml(){const od=G.orders||[],out=G.out||{};let h='';
  if(od.length)h+=`<p class="y">선주문 (${od.length}/${maxOrders()}건)</p>`+od.map(o=>`<p>· ${PD[o.p].n} — ${GD[o.g].n} ${o.q}상자 · ${o.ready>G.day?`${o.ready-G.day}일 뒤 준비`:'준비됨'} · 기한 ${o.until-G.day}일 · 잔금 ${fmt(o.u*o.q*(1-ORD_DEP))}솔도</p>`).join('');
  for(const id in out){const o=out[id];h+=`<p class="y">${PD[id].n} 상관${upLv(o,'hd')?' (영사)':''} — 자금 ${fmt(o.fund)}솔도 · 창고 ${fmt(whUsed(o))}/${fmt(outWH(o))}관</p><p class="d">${Object.keys(o.st).map(g=>GD[g].n+' '+o.st[g]).join(' · ')||'창고 비어 있음'}${o.rep?' · '+esc(o.rep):''}</p>`}
  for(const id in G.col||{}){const k=G.col[id];h+=`<p class="y">${COL_SITES[id].n} — ${COL_LV[k.lv].n} · 자금 ${fmt(k.fund)}솔도 · 방비 ${colDef(k)} · 창고 ${fmt(whUsed(k))}/${fmt(colWH(k))}관</p><p class="d">${Object.keys(k.st).map(g=>GD[g].n+' '+k.st[g]).join(' · ')||'창고 비어 있음'}${k.rep?' · '+esc(k.rep):''}</p>`}
  for(const x of G.vent||[])h+=`<p class="y">모험 사업: ${VENT[x.k].n}</p><p class="d">${fmt(x.b)}솔도${x.ship?` · ${esc(x.ship.n)} 출항 중`:''} · ${Math.max(0,x.end-G.day)}일 뒤 결과</p>`;
  const rl=PORTS.filter(p=>!p.minor&&G.rel&&G.rel[p.id]).sort((a,b)=>G.rel[b.id]-G.rel[a.id]).slice(0,8).map(p=>`${p.n} ${REL_N[relLv(p)]}(×${capMul(p).toFixed(1)})`).join(' · ');
  if(rl)h+=`<p class="y">거래처</p><p class="d">${rl}</p>`;return h}
function ledgerTab(){const L=G.ledger||{};const ids=Object.keys(L).filter(id=>PD[id]).sort((a,b)=>L[b].d-L[a].d);
  if(!ids.length)return'<p class="d">아직 적어 둔 시세가 없다. 교역소에 들르거나 주점에서 소문을 들으면 적힌다.</p>';
  const gb=`<div class="qty" style="margin-top:0;flex-wrap:wrap">${[`<button data-lg="" class="${ledG?'':'on'}">항구별</button>`,...GOODS.map(g=>`<button data-lg="${g.id}" class="${ledG===g.id?'on':''}">${esc(g.n)}</button>`)].join('')}</div>`;
  const rt=(g,v)=>v/GD[g].b;
  if(!ledG)return gb+`<p class="d">값은 은 솔도 기준. 오래된 기록은 지금과 다를 수 있다. 상품을 누르면 그 상품의 항구별 값을 비교한다.</p><table class="tt"><tr><th>항구</th><th>기록</th><th>싸게 사는 것</th><th>비싸게 파는 것</th></tr>${ids.map(id=>{const e=L[id];
      const b=Object.entries(e.buy).sort((x,y)=>rt(...x)-rt(...y)).slice(0,3).map(([g,v])=>`${GD[g].n} ${fmt(v)}`).join(', ');
      const s=Object.entries(e.sell).sort((x,y)=>rt(...y)-rt(...x)).slice(0,4).map(([g,v])=>`${GD[g].n} ${fmt(v)}`).join(', ');
      return`<tr><td>${esc(PD[id].n)}${e.r?' <span class="d">(소문)</span>':''}</td><td class="d">${ledAge(e.d)}</td><td class="g">${b||'-'}</td><td class="y">${s||'-'}</td></tr>`}).join('')}</table>`;
  const rows=ids.filter(id=>L[id].buy[ledG]||L[id].sell[ledG]).sort((a,b)=>(L[b].sell[ledG]||0)-(L[a].sell[ledG]||0));
  return gb+`<p class="y">${esc(GD[ledG].n)} <span class="d">· 기준값 ${GD[ledG].b}솔도 · ${keepTag(ledG)}</span></p><table class="tt"><tr><th>항구</th><th class="n">살 때</th><th class="n">팔 때</th><th>기록</th></tr>${rows.map(id=>{const e=L[id];return`<tr><td>${esc(PD[id].n)}${e.r?' <span class="d">(소문)</span>':''}</td><td class="n g">${e.buy[ledG]?fmt(e.buy[ledG]):''}</td><td class="n y">${e.sell[ledG]?fmt(e.sell[ledG]):''}</td><td class="d">${ledAge(e.d)}</td></tr>`}).join('')||'<tr><td class="d">이 상품의 값을 적어 둔 항구가 없다</td></tr>'}</table>`}
function cabin(){
  const f=fleet();const tabs=[['st','상태'],['pp','인물'],['cg','화물·의뢰'],['mk','시세 장부'],['ch','해도집'],['lg','항해 일지'],['nw','소식'],['hp','도움말']];
  let h='';
  if(cabTab==='st'){h=`<div class="story"><canvas width="48" height="56" id="cf"></canvas><div class="t"><p class="y">마테오 칼비 · ${rank(G.fame)} (명성 ${G.fame})</p>
   <p class="d">명성 혜택: ${perksNow().join(' · ')||'아직 없다'}${RANKS[fameTier()+1]?` <br>다음 단계 '${RANKS[fameTier()+1][1]}'(명성 ${RANKS[fameTier()+1][0]}): ${PERKS[fameTier()+1].join(' · ')}`:''}</p>
   <p>함대 ${f.n}척: ${G.fleet.map(s=>`${esc(s.n)}(${SHIPS[s.t].n} ${s.hull}/${hullMax(s)})`).join(', ')}</p><p>대포 ${f.guns} · 선원 ${G.crew}/${f.cmax} · 짐 ${fmt(cargoUsed())}/${fmt(f.cap)}관</p>
   <p>소지금: ${CUR_ORDER.map(c=>`${CUR[c].n} ${fmt(G.money[c])}${CUR[c].u}`).join(' · ')}</p>
   <p>총자산(은 환산): <span class="y">${fmt(assets())}솔도</span> · 상회의 위상: <span class="y">${houseRank(assets())}</span> <span class="d">(목표: 지중해 제일의 상회)</span></p><p>식량 ${foodDays()}일 · 물 ${waterDays()}일 · 선원 사기 ${Math.round(G.morale??60)} · 선원 숙련도 ${Math.round(G.crewSk??30)}</p>
   <p>함께 탄 사람 ${aboard().length}명 · 통하는 말: ${[...new Set(aboard().flatMap(x=>x.langs))].map(l=>LANGS[l]).join(', ')||'이탈리아어뿐'} · 발견한 항구 ${Object.keys(G.visited).length}/${PORTS.length} · 항해 거리 ${fmt(G.dist*RES*111)}km</p>
   <p>${permitOk()?`쓰시마 허가 ${dateStr(G.permitUntil)}까지`:''}${G.loan?`${permitOk()?' · ':''}<span class="${G.loan.late?'r':'y'}">해상 대부 ${fmt(loanOwed())}솔도를 ${dateStr(G.loan.due)}까지 갚아야 한다</span>`:''}</p><p class="d">서쪽 바다의 편지(1434년 말)까지 ${Math.max(0,Math.ceil((dayNum(1434,12,31)-G.day)/365))}년 남짓</p></div></div>`}
  if(cabTab==='cg'){const cg=Object.entries(G.cargo);h=`<table><tr><th>화물</th><th class="n">수량</th><th class="n">무게(관)</th><th class="n">평균 원가(솔도)</th><th>상태</th><th>보존</th></tr>${cg.map(([g,q])=>`<tr><td>${esc(GD[g].n)}</td><td class="n">${q}</td><td class="n">${q*GD[g].w}</td><td class="n">${fmt(G.cost[g]||0)}</td><td>${condTag(g)}</td><td>${keepTag(g)}</td></tr>`).join('')||'<tr><td class="d">비어 있음</td></tr>'}</table><p class="y" style="margin-top:6px">교역품 말고 짐칸을 차지하는 것</p><table>${holdLines().map(([k,v,w])=>`<tr><td>${k}</td><td class="n">${v}</td><td class="n">${fmt(w)}관</td></tr>`).join('')}<tr><td>식량·물</td><td class="n">${foodDays()}일·${waterDays()}일</td><td class="n">${fmt(Math.round((G.prov||0)*5+(G.water||0)*4))}관</td></tr></table>${G.docked?'':`<p><button id="bmat" ${(G.mat||0)>0?'':'disabled'}>자재로 수리 (자재 ${G.mat||0}단위 · 최대 10단위)</button></p>`}${(G.pax||[]).map(x=>`<p>· ${esc(paxLine(x))}</p>`).join('')}
   <p class="c" style="margin-top:8px">맡은 의뢰</p>${(G.surveys||[]).map(x=>`<p>· <span class="${zoneScore(x.z)>=x.tgt?'g':ctCls(svLeft(x))}">${esc(svLine(x))}</span></p>`).join('')}${(G.missions||[]).map(m=>`<p>· ${esc(msLine(m))}${m.done?' <span class="g">(물리침 — 알리러 가자)</span>':''}</p>`).join('')}${G.contracts.map(c=>`<p>· ${esc(GD[c.g].n)} ${c.q}상자 → ${esc(PD[c.to].n)} (${dateStr(c.due)}까지 · <span class="${ctCls(ctLeft(c))}">${ctLeft(c)}일 남음</span>, ${ctPay(c)}) ${(G.cargo[c.g]||0)>=c.q?'<span class="g">준비됨</span>':`<span class="d">${G.cargo[c.g]||0}/${c.q}상자</span>`}</p>`).join('')||((G.surveys||[]).length||(G.missions||[]).length?'':'<p class="d">없음</p>')}`}
  if(cabTab==='pp'){h=crewTab()}
  if(cabTab==='mk'){h=bizHtml()+ledgerTab()}
  if(cabTab==='ch'){h=chartBookHtml()}
  if(cabTab==='lg'){h=G.log.map(n=>`<p><span class="d">${dateStr(n.d)}</span> ${esc(n.t)}</p>`).join('')||'<p class="d">아직 기록이 없다.</p>'}
  if(cabTab==='nw'){h=G.newsLog.map(n=>`<p><span class="d">${dateStr(n.d)}</span> <span class="y">${esc(n.t)}</span><br>${esc(n.x)}</p>`).join('')||'<p class="d">아직 기록이 없다.</p>'}
  if(cabTab==='hp'){h=`<p class="y">갑판과 해도</p><p>주 화면은 배를 위에서 내려다본 바다이며, 화면 위쪽이 늘 북쪽입니다(설정에서 뱃머리가 위로 오게 바꿀 수 있습니다). 오른쪽 위 나침도의 노란 바늘이 뱃머리, 파란 선이 바람이 불어오는 쪽입니다. 나침도의 8방위를 누르거나 바다를 누르면 그쪽으로 키를 돌립니다. 키보드로는 방향키나 W·A·S·D(두 개를 함께 누르면 대각선), Q·E·Z·C(북서·북동·남서·남동), 숫자 키패드로 방향을 정하고, 쉼표·마침표로 조금씩 돌리며, 스페이스로 돛을 올리고 내립니다. 화면에 보이는 바다의 넓이는 배의 시야에 따라 달라지고(바르카는 약 36km), 비와 안개가 오면 더 좁아집니다. 많이 다녀 본 바다는 시야 밖 해안도 해도 기억으로 흐리게 보이지만, 처음 가는 바다에서는 눈에 보이는 것만 보입니다. 시야 밖의 높은 산은 화면 가장자리에 산 모양으로 표시됩니다.</p><p class="y">해도집과 측량 의뢰</p><p>선장실 [해도집]에서 해역마다 해도를 얼마나 정확히 그렸는지 볼 수 있습니다. 해안 가까운 바다(해안이 거의 없는 먼바다는 바다 전체)를 기준으로 재며, 모름 → 윤곽(40%) → 쓸 만함(65%) → 정밀(85%) 단계가 있습니다. '쓸 만함'에 이르면 명성 +5, '정밀'에 이르면 명성(먼 바다일수록 많이)을 얻고 그 바다에서 위치 오차가 3할 줄어듭니다. 상인 조합에서는 측량 의뢰도 받을 수 있습니다(베네치아는 해상 관리청, 리보르노는 피렌체 해상 집정관). 기한 안에 그 해역 해도를 정해진 만큼 그려 의뢰한 항구에 입항하면 보수와 명성 +20을 받고, 기한을 넘기면 명성 -10입니다.</p><p class="y">바다의 사건</p><p>튀니스·사르데냐·시칠리아 바다에서는 산호잡이 배가 몰래 산호를 싸게 넘기기도 합니다. 시르트만과 보자도르 앞 여울에서는 난파선을 만나 이틀 동안 짐을 건져 볼 수 있습니다(배가 긁힐 수 있음). 돌고래 떼를 만나면 선원들의 사기가 오릅니다.</p><p class="y">북쪽과 동쪽 바다</p><p>흑해, 레반트, 그리고 지브롤터 밖 대서양(마데이라·카나리아·보자도르 너머)도 해도집에 들어 있습니다. 대서양은 처음에 거의 모르는 바다라, 먼저 그려 나가면 큰 명성을 얻습니다.</p><p class="y">짐칸을 차지하는 것</p><p>교역품(상자 무게는 실제 꾸러미에 가깝게), 식량·물 말고도 대포(1문 50관, 조선소에서 싣고 내림), 화약·포탄(포격 한 번에 대포 한 문당 1단위, 떨어지면 못 쏨), 석궁·창(선원을 무장시켜 백병전이 강해짐), 수리 자재(바다 위에서 선장실 [화물·의뢰]의 [자재로 수리]), 최소 인원을 넘는 선원의 거처(한 명당 6관), 승객(한 명당 15관)이 짐칸을 차지합니다. 군수품과 자재는 선착장의 [군수품·자재]에서, 승객은 상인 조합에서 태웁니다.베네치아·제노바·마르세유·바르셀로나 같은 항구에서는 야파로 가는 성지 순례자를 태울 수 있습니다. 짐이 짐칸을 넘으면 '과적'으로 배가 2할 느려집니다.</p><p class="y">해전</p><p>적 배마다 거리가 4(멀리)~0(맞붙음)으로 있습니다. 매 라운드 움직임(다가간다·거리 지키기·물러난다·바람 위로)과 공격(포격: 선체·돛·갑판 / 석궁 사격 / 갈고리 걸기)과 목표를 고르고 [이번 라운드 진행]을 누릅니다. 바람을 등진 쪽(풍상)이 거리 싸움에서 유리합니다. 포격은 대포 한 문당 화약 1단위를 쓰고, 거리가 가까울수록 잘 맞습니다. 돛을 노리면 적이 달아나지 못하고, 갑판을 노리면 선원이 줄어 나포하기 쉬워집니다. 맞붙으면 돌격·버티기·밧줄 끊기 중에서 고르며, 선원 수·석궁·용병 대장·사기·선루 높이로 겨룹니다. 배는 앞줄(싸우고 맞음)과 뒷줄(덜 맞지만 포격 절반)로 나눌 수 있습니다. 거리를 4 밖으로 벌리면 도망칠 수 있고, 12라운드가 지나면 해가 져서 끝납니다. 적의 사기가 꺾이면 항복해 배를 나포할 수 있습니다(함대에 넣거나 팔기). [부하에게 맡긴다]를 누르면 고른 방침대로 끝까지 자동으로 싸웁니다. 포술장은 포격, 용병 대장은 석궁·백병전, 항해사는 거리 싸움, 의원은 사상자를 맡습니다. 해적은 먼저 수평선의 '수상한 돛'으로 보입니다. 보이면 달아날지, 맞서러 갈지, 그대로 갈지 고르고, 따라잡히면 해전이 시작됩니다(일찍 볼수록 먼 거리에서 시작). 망루수가 있으면 어떤 배인지 알아봅니다. 주점에서는 해적 소문을 듣고, 명령 항해 창에도 소문 난 바다가 표시됩니다. 상인 조합에서는 해적 토벌(그 바다에서 그 해적을 물리치고 알리면 현상금)과 상선 호위 의뢰를 받을 수 있습니다. 북아프리카 해안에는 바르바리 해적, 에게해에는 튀르크 해적, 서지중해에는 카탈루냐 사략선이 많습니다. 1423년 마르세유 약탈 뒤에는 프로방스 사략선이, 1424~1432년 피렌체·밀라노 전쟁 동안에는 제노바 사략선이 나타납니다. 역사 사건도 있습니다: 1422년 콘스탄티노플 포위 때 마르마라해의 튀르크 배, 1424~1426년 키프로스로 가는 맘루크 함대, 1431~1433년 피렌체 배를 노리는 제노바 갤리, 1432년 아라곤 대함대의 제르바 원정. 로도스 기사단은 이교도에게 갈 무기를 싣고 있는지 검문하고, 베네치아 갤리 선단을 만나면 돈을 내고 뒤를 따라가 해적을 피할 수 있습니다.</p><p class="y">멈춘 배와 키</p><p>배의 키는 배가 나아갈 때만 듣습니다. 돛을 내리고 멈춘 배는 방향을 바꿀 수 없고, 정해 둔 방향은 돛을 올리면 그쪽으로 돌기 시작합니다. 단, 항구에서 막 출항했을 때(그리고 좌초에서 배를 빼낸 뒤)에는 끌배가 붙어 있어 제자리에서 빠르게 뱃머리를 돌릴 수 있습니다. 방향을 정하고 [돛 올리고 출발]을 누르세요.</p><p class="y">명령 항해</p><p>선장은 키를 잡지 않고 명령을 내립니다. 해도(M 키, 항구에서는 [해도] 메뉴)에서 항구나 바다를 누르면 항해 명령 창이 뜹니다. 항로는 [섬·해안 따라가기](느리지만 안전)와 [먼바다 가로지르기](빠르지만 위치를 잃기 쉬움) 중에 고르고, 방침은 [안전 우선]·[보통]·[서두름] 중에 고릅니다. 항해는 부하들이 맡습니다. 항해사의 솜씨와 선원 숙련도에 따라 뱃길이 어긋나는 정도와 속도가 달라지고, 역풍·물 부족·위치 불안 같은 때에는 선장에게 판단을 묻습니다. 항구에서 미리 정해 두면 출항하자마자 그 항로로 떠납니다. 목적지에 이르러 항구가 보이면 그리로 몰고 가 입항하고, 보이지 않으면 해안을 따라 찾거나 정오 관측을 기다릴 수 있습니다.</p><p class="y">직접 지휘</p><p>명령 항해 중에는 바다를 누르거나 방향키를 눌러도 키가 바뀌지 않습니다(실수로 풀리지 않게). 직접 몰려면 아래의 [직접 지휘] 버튼을 누르세요. 그 뒤에는 나침도·바다·방향키로 방향을 정합니다. 원래 가던 항구로 다시 맡기려면 [명령 항해로 복귀]를 누르면 지금 자리에서 항로를 다시 짭니다(그 뱃길의 해도가 50% 이상일 때).</p><p class="y">나침반</p><p>위쪽 나침반 띠는 배가 바라보는 방위입니다(북·북동·동·남동·남·남서·서·북서). 망루는 "우현 앞쪽" 같은 배 기준 방향으로 보고합니다.</p>
   <p>먼 항로는 [해도] 버튼(M 키)에서 정합니다. 해도는 바다마다 아는 정도가 다릅니다. 이 시대 지중해의 포르톨라노 해도는 꽤 정확해서 이탈리아 앞바다는 잘 알지만, 동쪽과 북아프리카 해안은 <span class="y">대략적</span>이고 지브롤터 밖 대서양은 <span class="y">거의 모르는 바다</span>라, 해안선이 수십 km씩 어긋나 있고 작은 섬은 빠져 있으며 없는 섬이 그려져 있기도 합니다. 해안선이 진한 실선이면 믿을 만하고, 점선이면 짐작으로 그린 것입니다. 바랜 얼룩은 거의 모르는 바다입니다. 해도를 고치는 길은 세 가지입니다. 직접 배로 지나가면 본 해안이 하루에 조금씩 고쳐지고(같은 길을 여러 번 다녀야 정확해집니다. 측량사가 있으면 빠릅니다), 그 바다를 아는 사람을 태우면 그 바다 전체가 나아지며(항해사 자리면 더), 주점에서 해도 사본을 여러 장 모을 수 있습니다. 확대하면 아는 바다일수록 섬과 해안이 자세히 보입니다. 해도에 찍힌 내 위치는 경위도로 짐작한 것이라, 해도가 엉성한 곳에서는 주변 해안과 맞지 않을 수 있습니다.</p><p class="y">명령 항해와 해도</p><p><span class="c">섬·해안 따라가기</span>는 가 본 항구를 징검다리로 이어 갑니다. 가 본 항구끼리 430km 안쪽으로 이어지고 그 구간의 해도가 50% 이상이어야 합니다. 경유지는 찍고 지나가며, 항해 중 아래의 [다음 경유지] 버튼을 눌러 두면 그 항구에 들릅니다. 들른 항구에서는 [남은 경유 항로로 출항]으로 이어 갈 수 있습니다. <span class="c">먼바다 가로지르기</span>는 뱃길 해도 65% 이상, 원양 항해력 40점 이상이어야 합니다. 원양 항해력은 배의 원양 적합도(40)·항해사의 항해 솜씨(35, 그 바다를 알면 온전히)·선원 숙련도(25)로 정해지며, 점수가 낮을수록 위치 오차·폭풍·표류·괴혈병 위험이 큽니다(80점 이상이면 안정). 대신 곧장 가고 돛을 다 펴서 훨씬 빠릅니다.</p><p> 해도가 부실한 바다는 선장이 직접 키를 잡고 가야 합니다. 갑판 화면 왼쪽 위에 지금 있는 곳의 해도 수준이 나옵니다. 처음 듣는 항구는 주점 소문으로 대략적인 위치가 해도에 적히고, 직접 보면 정확한 위치로 고쳐집니다.</p><p class="y">작은 항구</p><p>교역소가 없는 작은 항구도 있습니다(해도에 ● 표시). 정박지는 물만, 보급항은 식량·물·수리를, 주점이 있는 포구는 사람과 소문과 해도 사본을 구할 수 있습니다. 카나리아의 그란카나리아처럼 원주민이 배를 쫓아내는 곳에서는 몰래 물만 길을 수 있습니다.</p>
   <p class="y">추정 위치</p><p>배의 위치는 방향과 속도로 계산한 추정값입니다. 해류와 바람에 밀려 실제 위치와 점점 어긋나고, 해도에는 빨간 오차 원으로 표시됩니다. 맑은 날 정오 관측으로 위도(남북)는 바로잡히지만 경도(동서)는 그대로 남습니다. 해안이 보이면 오차가 줄고, 이름 있는 곶·섬(랜드마크)을 보면 위치가 확정됩니다. 목적지 위도까지 먼저 내려간 뒤 동서로 가는 것이 옛 항해사들의 요령이었습니다.</p>
   <p class="y">위험과 안내인</p><p>해도를 믿고 가다 얕은 바다나 암초에 좌초하면 배가 상하고 며칠을 잃습니다. 망루가 미리 발견하면 배를 멈춥니다(비·안개 땐 놓치기 쉽습니다). 파라셀 군도와 남중국해 남쪽은 이름난 암초 지대입니다. 그 바다를 아는 사람을 태우면(특히 항해사 자리에) 그 해역에서는 오차가 거의 쌓이지 않고, 해류를 알려 주며, 암초를 피합니다.</p>
   <p class="y">바람과 계절</p><p>여름(5~9월)에는 북서풍이 많고 에게해에는 멜테미(북풍)가 붑니다. 겨울(11~2월)에는 서풍이 잦고 사나운 겨울 폭풍이 자주 옵니다. 4월과 10월은 바람이 오락가락합니다. 지브롤터 밖 남쪽 대서양에는 늘 북동 무역풍이 붑니다. 바람을 거스르면 매우 느려집니다.</p>
   <p class="y">교역</p><p>교역소는 [사기]와 [팔기]로 나뉩니다. 사기에는 이 항구에서 나는 물건만, 팔기에는 내 배에 실린 짐만 보입니다. 값은 입항할 때의 시세로 정해집니다. 이번 입항에 제값으로 사고팔 수 있는 양(제값 수량)이 있고, 넘는 양은 살 때 웃돈이 붙고 팔 때 급매 값으로 깎입니다. 인기 있는 물건일수록 덜 깎이고, 큰 항구와 중계 항구일수록 많이 받아 줍니다. 제값 수량은 항구마다 기억되어, 나갔다 바로 들어와도 다시 차지 않습니다. 다 쓴 수량은 하루에 1할 5푼씩 다시 차고, [하루 머물며 장사]를 하면 하루 3할씩 차며 선원도 쉬고 거래처와도 가까워집니다. [찰 때까지 머물기]는 수량이 다 차고 사기가 70이 될 때까지 최대 5일 머뭅니다. 머무는 동안에도 식량과 급료는 들고 짐은 계속 상합니다. 많이 사고팔고 떠나면 그 항구의 다음 시세가 달라지고, 몇 달에 걸쳐 회복됩니다. 물건이 팔리는 정도는 쓰임새와 문화에 따라 다릅니다(즐겨 찾음·앎·모름·금지). 그 지역 사람들이 모르는 물건은 아무리 귀해도 몇 상자밖에, 그것도 헐값에 팔리지 않습니다. 말이 통하면 그 항구에서 무엇을 찾는지 알려 줍니다.</p><p class="y">거래처 · 선주문 · 상관</p><p>한 항구에서 사고판 돈이 쌓이면 그곳 상인들과 사이가 깊어져(낯선 손님 → 아는 얼굴 → 단골 → 오랜 거래처 → 형제 같은 거래처) 제값 수량이 최대 2.5배까지 늘어납니다. 명성이 오르면 모든 항구의 제값 수량이 단계마다 늘어납니다(최대 +50%). 교역소의 [선주문]에서는 계약금 3할을 걸고 물건을 미리 주문해 둘 수 있습니다. 30일 뒤부터 그 항구에 들어오면 지금 정한 값으로 받고(잔금을 냅니다), 이번 입항의 제값 수량과는 따로 셉니다. 150일 안에 찾아가지 않으면 계약금을 잃습니다. 명성이 '리보르노의 거상'에 이르면 알렉산드리아·베이루트·튀니스·콘스탄티노플·키오스·세비야에 상관을 세울 수 있습니다. 대리인이 매달 정한 돈만큼 물건을 사 모아 창고에 쌓고, 맡긴 짐을 대신 팔아 줍니다. 선장실 [시세 장부]에서 주문과 상관 형편을 볼 수 있습니다.</p><p class="y">시세 장부</p><p>교역소에 들를 때마다 그 항구의 값이 선장실 [시세 장부]에 적힙니다. 주점의 소문으로 다른 항구 값을 들을 수도 있지만 틀릴 수 있습니다. 오래된 기록은 지금과 다를 수 있습니다.</p><p class="y">상하는 짐</p><p>포도주·대추야자·설탕처럼 시간이 지나면 상하는 짐, 밀·가죽처럼 습기에 약한 짐이 있습니다. 여름 바다와 남쪽 바다일수록 빨리 상하고, 폭풍에 젖으면 한 번에 나빠집니다. 상태(신선·보통·상함)에 따라 파는 값이 달라지고, 다 상하면 버려야 합니다. 조선소의 [통풍 짐칸·방수]와 회계 직책이 상하는 속도를 늦춥니다.</p><p class="y">해상 대부</p><p>리보르노·제노바·베네치아·바르셀로나의 상인 조합에서 출자를 받아 항해할 수 있습니다(코멘다). 1년 안에 이자를 붙여 갚아야 하지만, 배를 잃으면 갚지 않아도 됩니다.</p><p class="y">아는 바다</p><p>바다는 30여 개 해역으로 나뉩니다. 그 해역을 아는 사람이 타고 있으면 "대략 앎", 항해사 자리에 있으면 "잘 앎"이 됩니다. 선장이 직접 10일을 다니면 "다녀 봄", 40일을 다니면 "익숙함"이 되어 부하 없이도 길을 압니다. 해도의 [아는 바다] 버튼으로 지도에서 볼 수 있습니다.</p>
   <p class="y">식량과 물</p><p>식량과 물도 짐칸 무게를 차지합니다. 많이 실을수록 팔 물건을 덜 싣게 됩니다. 물은 물통 크기만큼만 실을 수 있고, 해안 가까이(약 7km 안)에서 [물 긷기]로 하루를 들여 채울 수 있습니다. 식량은 오래 두면 상하고, 식량·물이 떨어지면 선원이 쓰러지고 배가 느려지며 사기가 떨어집니다. 사기(위쪽 줄에 표시)는 열흘 넘게 바다에 있으면 오르지 않고, 25일을 넘기면 떨어집니다. 폭풍과 해전 패배에도 떨어지고, 이기면 오릅니다. 입항만으로는 거의 회복되지 않고, 항구에서 머물며 쉬어야 오릅니다(큰 항구 하루 +10, 주점 있는 작은 항구 +7, 그 밖 +4). 사기가 40 아래면 배가 느려지고, 30 아래로 입항하면 선원 일부가 떠납니다.</p><p class="y">인물</p><p>주점에서 만나거나 바다에서 표류자를 구하거나 항구의 사건으로 사람을 얻을 수 있습니다. 직책은 선장실 [인물] 탭에서 자유롭게 맡기며, 효과는 직책에 맞는 능력치로 정해집니다. 말을 아는 사람이 타고 있으면 통역이 되고, 아는 바다에서는 길잡이가 됩니다(항해사 자리면 효과가 큼). 급료가 밀리거나 굶주리면 충성도가 떨어져 떠납니다.</p><p>능력치는 1~10입니다. 처음 만나는 사람은 특기라도 5를 넘지 않지만, 직책을 맡아 일하면 그 능력치가 경험으로 오릅니다(항해사·망루·갑판장·포수장·의원은 항해한 날과 폭풍·해전에서, 측량사는 새 해안을 볼 때, 회계는 거래한 만큼). 단계가 오를수록 더디고, 사람마다 배우는 속도(더딤·보통·빠름·아주 빠름)가 다릅니다. 빨리 배우는 사람은 대개 처음 솜씨가 낮습니다. 솜씨가 늘면 급료도 조금 오릅니다.</p><p class="y">메뉴</p><p>ESC로 메뉴를 엽니다. 기록은 항구에서만 할 수 있고, 입항할 때 자동으로 기록됩니다.</p><p class="y">배와 조선소</p><p>배마다 속도, 역풍 성능(맞바람을 거스르는 힘), 대양 적합도(먼 바다에서 버티는 힘), 시야(한 화면에 보이는 바다의 넓이), 선회력, 항해 정확도가 다릅니다. 시작 배인 바르카는 연안용이라 해안에서 멀어지면 폭풍 피해가 크게 늘고, 식량 창고도 작습니다. 조선소의 등급에 따라 살 수 있는 배와 개량이 달라지며, 조선소에 투자하면 몇 달 공사 뒤 등급이 오릅니다. 나라마다 만드는 배가 다르니 좋은 배를 얻으려면 그 배를 만드는 항구까지 가야 합니다. 사분의(1430년 이후 이베리아 조선소)는 위치 오차를 줄여 줍니다. 갤리는 노꾼이 많아 역풍과 바람 없는 날에 강하지만 급료와 식량이 엄청나게 듭니다.</p><p class="y">무게와 재고</p><p>상품마다 무게(관/상자)가 달라, 구리·주석 같은 무거운 짐은 금방 배를 채웁니다. 항구마다 살 수 있는 재고가 정해져 있고, 다 사면 몇 달에 걸쳐 천천히 회복됩니다.</p><p class="y">함대</p><p>조선소에서 배를 최대 5척까지 사서 함께 움직일 수 있습니다. 적재량·대포·필요 선원은 합산되고, 속도는 가장 느린 배를 따릅니다. 폭풍과 해전 피해는 배마다 나뉘며 가라앉는 배도 생깁니다.</p><p class="y">화폐와 말</p><p>항구마다 쓰는 돈이 다릅니다. 환전상에서 바꾸되 수수료가 붙습니다. 말이 통하지 않으면 거래가 2할 가까이 불리하고 소문도 들을 수 없습니다. 그 말을 아는 사람을 배에 태우세요. 해도의 항구 이름 옆 점이 초록(통함)·노랑(상관 통역)·빨강(안 통함)으로 표시됩니다. 환율은 계절(베네치아 갤리 선단의 레반트 구매철)과 역사 사건에 따라 움직입니다.</p>
   <p class="y">역사</p><p>실제 역사 사건이 일어나며 시장과 규칙이 바뀝니다. 먼 항구에는 소식이 늦게 전해집니다. 1434년 말, 보자도르곶 너머의 바다가 열렸다는 편지와 함께 한 판이 끝납니다.</p>`}
  showModal('선장실',`<div class="qty" style="margin:0 0 8px">${tabs.map(([k,l])=>`<button data-t="${k}" class="${cabTab===k?'on':''}">${l}</button>`).join('')}</div>${h}`,[['닫기',closeModal]]);
  $('mbody').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{cabTab=b.dataset.t;cabin()});
  $('mbody').querySelectorAll('[data-lg]').forEach(b=>b.onclick=()=>{ledG=b.dataset.lg||null;cabin()});
  if($('cf'))drawPortrait($('cf'),'pt',11);
  if(cabTab==='pp')bindCrewTab(cabin);
  if($('bmat'))$('bmat').onclick=()=>{matRepair();cabin()};
}

// ===== 엔딩 =====
function endGame(){
  G.ended=1;paused=true;const a=assets();const home=G.docked&&['livorno','genoa','venice'].includes(G.docked);
  const grade=houseRank(a);const nextR=HOUSE.find(r=>r[0]>a);
  const tail=home?'마테오는 부두에서 그 편지를 읽고, 다음 해의 장부를 펼쳤다. 바다의 중심이 서쪽으로 옮겨 가도, 장사는 계속된다.':'마테오는 낯선 항구에서 그 편지를 읽었다. 바다는 아직 넓고, 칼비 상회의 장부는 계속된다.';
  showModal('서쪽 바다에서 온 편지',`<p class="y">1434년, 포르투갈의 질 이아느스가 보자도르곶 너머까지 다녀왔다는 편지가 지중해의 항구들을 돌았다.</p><p>${esc(tail)}</p>
   <table><tr><td>총자산</td><td class="n y">${fmt(a)}솔도</td></tr><tr><td>명성</td><td class="n">${G.fame} (${rank(G.fame)})</td></tr><tr><td>발견한 항구</td><td class="n">${Object.keys(G.visited).length}/${PORTS.length}</td></tr><tr><td>해전 승리</td><td class="n">${G.battles}</td></tr>${(()=>{const b=Object.entries(G.rel||{}).filter(([id])=>PD[id]).sort((x,y)=>y[1]-x[1])[0];const o=Object.keys(G.out||{}).length;return`<tr><td>가장 깊은 거래처</td><td class="n">${b?`${esc(PD[b[0]].n)} (${REL_N[relLv(PD[b[0]])]})`:'없음'}</td></tr><tr><td>마지막 정박지</td><td class="n">${G.docked&&PD[G.docked]?esc(PD[G.docked].n):'바다 위'}</td></tr><tr><td>세운 상관</td><td class="n">${o}곳</td></tr>`})()}</table>
   <p class="c" style="margin-top:8px">칼비 상회의 위상: <span class="y">${grade}</span> · 마테오의 이름: <span class="y">${rank(G.fame)}</span></p>${nextR?`<p class="d">다음 위상(${nextR[1]})까지 ${fmt(nextR[0]-a)}솔도가 모자랐다.</p>`:'<p class="g">지중해 제일의 상회라는 이름이 오래도록 전해졌다.</p>'}`,[['처음 화면',toTitle]]);
}

// ===== 화면 전환 =====
function toTitle(){modalQueue=[];$('modalbg').style.display='none';mode='title';Music.stop();$('title').style.display='flex';$('bload').disabled=!hasSave();drawBanner($('tbanner'),'livorno','it')}
function enterAfterLoad(){$('title').style.display='none';chartOpen=false;if(G.docked){showPort(PD[G.docked]);mode='port';Music.play(PD[G.docked].st)}else{mode='sea';$('port').style.display='none';$('map').style.display='block';paused=true;Music.play('sea');bottomSea()}topBar()}
$('bnew').onclick=()=>{Music.unlock();newGame();$('title').style.display='none';dock0()};
$('bload').onclick=()=>{Music.unlock();if(load())enterAfterLoad()};
$('bcode').onclick=()=>{Music.unlock();saveCode()};
function dock0(){mode='port';showPort(PD.livorno);Music.play('it');
  const old=(G.people[0]&&G.people[0].n)||'바르톨로';
  story([
   {face:'pt',seed:11,title:'1422년 봄, 리보르노',who:'마테오 칼비',text:'스승 피에로가 겨울 바다에서 배와 함께 돌아오지 못한 지 석 달이 지났다.\n남은 것은 연안을 오가던 작은 바르카 \'종달새호\' 한 척, 소금 몇 상자와 올리브기름, 그리고 손때 묻은 장부 한 권뿐.'},
   {face:'pt',seed:5,who:'늙은 뱃사람 '+old,text:'이 바르카로는 레반트 바다는 무리요. 먼바다에 나가면 파도 한 번에 뒤집힐 거요.\n먼저 제노바, 마르세유, 나폴리 같은 가까운 항구에서 밑천을 모읍시다. 돈이 모이면 제노바나 베네치아 조선소에서 큰 배를 사고, 언젠가는 알렉산드리아까지 가서 후추를 사 옵시다.\n올여름에는 피렌체 공화국의 첫 갤리선도 알렉산드리아로 떠난다더이다. 피렌체가 이제 바다로 나가는 거요.'},
   {face:'pt',seed:5,who:'늙은 뱃사람 '+old,text:'잊지 마시오. 항구마다 쓰는 돈도, 말도, 법도도 다르오.\n베네치아 땅에서는 두카트를, 튀니스와 알렉산드리아에서는 디르함을 쓰지. 아랍 말을 못 하면 바가지를 쓰니 환전상과 통역을 잘 쓰시오.\n그리고 11월부터 2월까지 겨울 바다는 사납소. 큰 배들도 항구에 묶여 있는 때요.'},
   {face:'pt',seed:5,who:'늙은 뱃사람 '+old,text:'이건 스승이 쓰던 포르톨라노 해도요. 리구리아와 토스카나 바다는 정확하지만, 동쪽으로 갈수록, 그리고 지브롤터 밖 대서양으로 갈수록 믿을 게 못 되오.\n바다 한가운데서는 내가 어디 있는지도 어림짐작뿐이오. 해와 별로 남북은 가늠해도 동서는 알 길이 없지. 곶이나 섬을 보면 위치를 바로잡고, 낯선 바다에서는 그 바다를 아는 안내인을 쓰시오.'},
   {face:'pt',seed:11,who:'마테오 칼비',text:'좋아. 스승이 다니던 바다를 나도 건너 보겠다.\n언젠가 내가 자리를 비워도 거래가 이어지는 상회를, 칼비 상회를 세우고 말겠어.\n\n(목표: 1434년 말까지, 칼비 상회를 지중해에 이름난 상회로)'}

  ],()=>{save()});
}

// ===== 칩튠 음악 =====
const Music=(()=>{
  let ac=null,on=false,cur=null,timer=null,next=0,step=0,r=rng(1);
  const SC={it:[0,2,4,5,7,9,11],ib:[0,1,4,5,7,8,10],pt:[0,2,3,5,7,8,10],pr:[0,2,4,5,7,9,10],gr:[0,1,3,5,7,8,10],tr:[0,1,4,5,7,8,11],mg:[0,1,4,5,7,8,10],mm:[0,1,4,5,7,8,11],gu:[0,3,5,7,10],sea:[0,2,4,7,9]};
  const TEMPO={it:.26,ib:.22,pt:.25,pr:.27,gr:.28,tr:.3,mg:.27,mm:.3,gu:.3,sea:.36};
  const ROOT={it:62,ib:64,pt:62,pr:60,gr:62,tr:63,mg:63,mm:61,gu:61,sea:57};
  let deg=0;
  function note(f,t,d,type,vol){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02)}
  const mf=m=>440*2**((m-69)/12);
  function tick(){if(!ac||!on||!cur)return;const sc=SC[cur],tp=TEMPO[cur],root=ROOT[cur];
    while(next<ac.currentTime+.3){
      if(step%16===0)note(mf(root-24),next,tp*7.5,'triangle',.12);
      if(step%16===8)note(mf(root-24+7),next,tp*7.5,'triangle',.09);
      const rest=r()<(cur==='sea'?.45:.25);
      if(!rest){deg=clamp(deg+[-2,-1,-1,0,1,1,2][r()*7|0],0,sc.length*2-1);const m=root+sc[deg%sc.length]+12*Math.floor(deg/sc.length);note(mf(m),next,tp*(r()<.3?1.8:.9),'square',.035)}
      if(cur!=='sea'&&step%4===2&&r()<.5)note(mf(root+sc[(deg+2)%sc.length]-12),next,tp*.5,'square',.015);
      next+=tp;step++}}
  return{isOn(){return on},unlock(){try{if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)()}ac.resume()}catch(e){}},
    toggle(){this.unlock();on=!on;if(on&&cur){next=ac.currentTime+.05}if(!timer)timer=setInterval(tick,80)},
    play(s){cur=s;r=rng(hashStr(s));deg=3;if(ac)next=ac.currentTime+.1},stop(){cur=null}}
})();

// ===== 시작 =====
document.fonts&&document.fonts.load('12px Galmuri11').then(()=>{});
toTitle();requestAnimationFrame(loop);
