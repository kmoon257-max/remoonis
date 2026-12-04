// ===== 픽셀 아트: 항구 풍경 · 인물 초상 =====
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
const BAYER=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];

function Pix(ctx){
  const p=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
  return p;
}
// 디더링 그라데이션
function ditherBand(ctx,x0,y0,w,h,c1,c2){
  const P=Pix(ctx);
  for(let y=0;y<h;y++){const t=y/h*16;for(let x=0;x<w;x++){P(x0+x,y0+y,1,1,BAYER[(y0+y)&3][(x0+x)&3]<t?c2:c1)}}
}
function sky(ctx,W,top,cols){
  const n=cols.length-1,h=top/n;
  for(let i=0;i<n;i++)ditherBand(ctx,0,Math.round(i*h),W,Math.ceil(h),cols[i],cols[i+1]);
}
function hills(ctx,W,base,amp,col,r,freq=1){
  const P=Pix(ctx);const ph=r()*10,ph2=r()*10;
  for(let x=0;x<W;x++){const y=base-amp*(0.55+0.3*Math.sin(x*0.03*freq+ph)+0.2*Math.sin(x*0.071*freq+ph2));P(x,y,1,base-y+40,col)}
}
function water(ctx,W,y0,y1,c1,c2,c3,r){
  const P=Pix(ctx);P(0,y0,W,y1-y0,c1);
  for(let y=y0;y<y1;y+=2){for(let x=0;x<W;x++){if(r()<0.05)P(x,y,3+r()*5|0,1,r()<0.4?c3:c2)}}
}
// --- 건물 부품 ---
function roofFlare(P,x,y,w,h,c,flare=2){ // 처마가 휘어 올라간 지붕
  for(let i=0;i<h;i++){const inset=Math.round((h-i)*0.9);P(x+inset-flare*(i===h-1?1:0),y+i,w-inset*2+flare*2*(i===h-1?1:0),1,c)}
  P(x-flare,y+h-2,2,1,c);P(x+w+flare-2,y+h-2,2,1,c);
}
function house(P,x,base,w,h,wall,roof,rh,opt={}){
  P(x,base-h,w,h,wall);
  if(opt.beam){for(let i=x;i<x+w;i+=opt.beam)P(i,base-h,1,h,opt.beamC)}
  if(opt.win){for(let i=x+2;i<x+w-2;i+=4)P(i,base-h+3,2,2,opt.win)}
  if(opt.door)P(x+w/2-1,base-4,3,4,opt.door);
  roofFlare(P,x-2,base-h-rh,w+4,rh,roof,opt.flare??1);
}
function junk(P,x,y,hull,sail,big=1){
  const s=big;
  P(x,y,14*s,3*s,hull);P(x-2*s,y-2*s,4*s,3*s,hull);P(x+12*s,y-3*s,4*s,4*s,hull);
  P(x+5*s,y-14*s,1,14*s,'#3a2a1a');
  for(let i=0;i<5;i++)P(x+1*s,y-13*s+i*2.4*s,8*s,2*s,i%2?sail:shade(sail,-25));
  P(x+10*s,y-9*s,1,9*s,'#3a2a1a');for(let i=0;i<3;i++)P(x+10*s,y-8*s+i*2.4*s,4*s,2*s,sail);
}
function nao(P,x,y,flagCross=1){
  P(x,y,22,4,'#4a2c14');P(x-3,y-3,6,4,'#4a2c14');P(x+18,y-5,6,6,'#4a2c14');P(x,y+1,22,1,'#2a180a');
  for(const [mx,mh] of [[6,18],[13,22],[19,14]]){P(x+mx,y-mh,1,mh,'#2a1a0a');P(x+mx-4,y-mh+2,9,5,'#f0ead8');P(x+mx-5,y-mh+9,11,6,'#e8e0c8')}
  if(flagCross){P(x+12,y-16,3,1,'#c02020');P(x+13,y-17,1,3,'#c02020')}
}
function palm(P,x,base,h,trunk='#6a4a2a',leaf='#2a7a2a'){
  for(let i=0;i<h;i++)P(x+Math.round(Math.sin(i*0.15)*2),base-i,2,1,trunk);
  const tx=x+Math.round(Math.sin(h*0.15)*2),ty=base-h;
  for(const [dx,dy] of [[-1,0],[1,0],[-.7,.5],[.7,.5],[0,-.4],[-.9,.25],[.9,.25]])for(let i=0;i<7;i++)P(tx+dx*i,ty+dy*i+(i*i)*0.08,2,1,leaf);
}
function pagoda(P,x,base,tiers,wall,roof){
  let w=16,y=base;
  for(let i=0;i<tiers;i++){const h=5;P(x-w/2+2,y-h,w-4,h,wall);roofFlare(P,x-w/2,y-h-3,w,3,roof,2);y-=h+3;w-=2}
  P(x-0.5,y-6,1,6,roof);
}
function stupa(P,x,base,h,c,dark){
  for(let i=0;i<h;i++){const w=Math.max(1,Math.round((1-i/h)**1.4*h*0.38));P(x-w,base-i,w*2,1,(i%5===0)?dark:c)}
}
function church(P,x,base,wall,roof){
  P(x,base-22,26,22,wall);P(x-4,base-34,8,34,wall);P(x+22,base-34,8,34,wall);
  P(x-4,base-38,8,4,roof);P(x+22,base-38,8,4,roof);P(x-1,base-42,2,4,'#e8c860');P(x+25,base-42,2,4,'#e8c860');
  P(x+9,base-28,8,6,wall);P(x+12,base-31,2,3,wall);P(x+11,base-10,4,10,'#3a2a20');P(x+11,base-19,4,4,'#4060a0');
  P(x-2,base-30,3,4,'#3a2a20');P(x+24,base-30,3,4,'#3a2a20');
}
function wallCren(P,x0,x1,base,h,c,dark){P(x0,base-h,x1-x0,h,c);for(let x=x0;x<x1;x+=4)P(x,base-h-2,2,2,c);P(x0,base-h+2,x1-x0,1,dark)}
function stilt(P,x,base,w,roof,wall){
  for(let i=0;i<w;i+=4)P(x+i,base-6,1,6,'#4a3018');P(x,base-12,w,6,wall);
  for(let i=0;i<7;i++)P(x-2+i,base-13-i,w+4-i*2,1,roof);
}
function tieredRoof(P,x,base,w,c,wall){P(x+2,base-8,w-4,8,wall);let y=base-8,ww=w;for(let i=0;i<3;i++){for(let j=0;j<4;j++)P(x+(w-ww)/2+j,y-j,ww-j*2,1,c);y-=6;ww-=8}P(x+w/2-1,y-2,2,4,c)}
function gableNL(P,x,base,w,h,c,trim){P(x,base-h,w,h,c);const steps=3;for(let s=0;s<steps;s++){P(x+s*2,base-h-(s+1)*3,w-s*4,3,c)}P(x+w/2-1,base-h-12,2,2,trim);for(let i=x+2;i<x+w-2;i+=3)P(i,base-h+3,2,3,'#f0f0e0')}
function choga(P,x,base,w,wall,roof){P(x,base-7,w,7,wall);for(let i=0;i<5;i++)P(x-2+i*0.6,base-8-i,w+4-i*1.2,1,roof)}
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=(n>>16)+amt,g=(n>>8&255)+amt,b=(n&255)+amt;r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));return'#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0')}

// 항구 풍경 320x90
function drawBanner(cv,portId,style){
  style=({it:'pt',pr:'pt',gr:'gr',ib:'es',mg:'isl',mm:'isl',tr:'isl',gu:'tw'})[style]||style;
  const ctx=cv.getContext('2d');const W=320,H=90;ctx.clearRect(0,0,W,H);
  const P=Pix(ctx);const r=rng(hashStr(portId));
  const sea=62;
  const S={
    jp:{sky:['#284c8c','#5a80c0','#9cc0e0','#e8d8b8'],hill:['#3a5a40','#2a4630'],water:['#14386c','#2a5a9c','#8cb4e0']},
    kr:{sky:['#3c5c9c','#7c9cd0','#b8cce0','#e8e0d0'],hill:['#4a6448','#38503a'],water:['#1c3c70','#3a64a0','#a0c0e0']},
    ryu:{sky:['#1a6cc0','#48a0e0','#a0d8f0','#f0f0d8'],hill:['#3a8048','#2a6a38'],water:['#108ca0','#30b8c0','#c0f0f0']},
    cn:{sky:['#5c3c6c','#a06c70','#e0a070','#f0d890'],hill:['#5a5a48','#44443a'],water:['#3c4c5c','#5c6c78','#c0b090']},
    pt:{sky:['#2c64b4','#64a0dc','#b4d8f0','#f0e8d0'],hill:['#5a7a48','#486838'],water:['#1c4c8c','#3c7cbc','#c0e0f8']},
    es:{sky:['#d06030','#f09048','#f8c070','#f8e8b0'],hill:['#4a6a38','#3a5a2c'],water:['#284c7c','#4c7ca8','#f8c880']},
    vn:{sky:['#1c1c48','#3c2c68','#8c4c78','#e08c60'],hill:['#2c3c38','#20302c'],water:['#1c2438','#30405c','#f0c060']},
    th:{sky:['#3c7cc8','#78b0e0','#c8e0f0','#f8f0d0'],hill:['#3c7038','#2c5c2c'],water:['#7c5c34','#9c7c4c','#d0b880']},
    my:{sky:['#e0e8f0','#b8d8f0','#80c0e8','#f0f0e0'],hill:['#2c7034','#1c5c28'],water:['#1c7c8c','#3ca0a8','#d0f0f0']},
    nl:{sky:['#5c6c84','#8c9cb0','#bcc8d4','#e0e4e0'],hill:['#3c6c3c','#2c5c30'],water:['#2c4c64','#4c6c84','#b0c0cc']},
    gr:{sky:['#2c6cc0','#5c9ce0','#a8d0f0','#f4f0e0'],hill:['#8a8a5a','#6a6a44'],water:['#1a5aa0','#3a8ad0','#c0e8f8']},
    isl:{sky:['#3c78c0','#7cb0e0','#d8e4e8','#f8e8c0'],hill:['#b09060','#907048'],water:['#1c5c94','#3c8cbc','#d0e8e8']},
    tw:{sky:['#3c80c0','#78b0e0','#c0e0f0','#f8f0d8'],hill:['#5a8a48','#4a7a3a'],water:['#1c6c8c','#3c94b0','#e0f0e8']},
    tw2:{sky:['#5c6c84','#8c9cb0','#bcc8d4','#e8e4d8'],hill:['#5a8a48','#4a7a3a'],water:['#2c5c74','#4c7c94','#d0dcd8']}
  }[style];
  sky(ctx,W,sea,S.sky);
  if(style==='vn'){for(let i=0;i<30;i++)P(r()*W,r()*30,1,1,'#f8f0d0');P(250,10,7,7,'#f8f0c0');P(249,11,9,5,'#f8f0c0')}
  if(style==='es'){for(let i=0;i<8;i++)P(240-i,46-i*2,16+i*2,1,'#f8d878');}
  hills(ctx,W,sea-6,style==='kr'||style==='jp'?26:style==='th'||style==='cn'?10:18,S.hill[0],r,0.8);
  hills(ctx,W,sea,style==='jp'||style==='ryu'?14:8,S.hill[1],r,1.4);
  water(ctx,W,sea,H,S.water[0],S.water[1],S.water[2],r);
  const B=sea+1; // 해안선
  const pier=(x,w,c='#5a3a1c')=>{P(x,B,w,2,c);for(let i=x;i<x+w;i+=5)P(i,B+2,1,4,shade(c,-20))};
  switch(style){
  case 'tw':case 'tw2':{
    for(let x=0;x<W;x+=2){const h=3+Math.round(2*Math.sin(x*.07)+Math.sin(x*.21));P(x,B-h,2,h,'#e8d8a8')}
    for(const x of [20,60,250,290]){P(x,B-12,12,7,'#b09060');for(let i=0;i<4;i++)P(x-1+i,B-14-i,14-i*2,1,'#8a7040')}
    for(const x of [40,110,270])palm(P,x,B-3,18,'#6a5a3a','#3a7a3a');
    P(84,B-9,5,3,'#8a6a3a');P(85,B-11,1,2,'#8a6a3a');P(88,B-11,1,2,'#8a6a3a');
    if(style==='tw2'){P(150,B-20,70,20,'#a85a40');wallCren(P,146,224,B-20,4,'#b86a50','#7a3c30');P(182,B-38,1,18,'#3a3a3a');P(183,B-38,10,2,'#e07020');P(183,B-36,10,2,'#f0f0f0');P(183,B-34,10,2,'#2040a0');nao(P,200,B+16,0)}
    junk(P,140,B+14,'#5a3018','#c89060',1);junk(P,40,B+20,'#6a3418','#c8b080',1);break}
  case 'jp':{
    if(portId==='kagoshima'){for(let i=0;i<40;i++)P(Math.round(268-i*1.7),sea-48+i,Math.round(8+i*3.4),1,i<4?'#5a5a58':'#4a5a48');for(let i=0;i<7;i++)P(268+i*3-(i%2)*4,sea-54-i*4,7,3,'#d0d0d0')}
    if(portId==='nagasaki'){church(P,40,B-6,'#e8e0d0','#384050');pagoda(P,250,B-4,3,'#d8c8a8','#384058')}
    for(let x=6;x<W-10;x+=18+r()*10|0){if(portId==='nagasaki'&&x>34&&x<74)continue;house(P,x,B,12+r()*6|0,8+r()*5|0,'#e8e0c8','#404858',4,{beam:4,beamC:'#5a4030',door:'#3a2a1a'})}
    pier(120,70);junk(P,140,B+12,'#7a3a1c','#d8c090',1);junk(P,40,B+18,'#6a3418','#c8b080',1);
    if(portId==='nagasaki')nao(P,220,B+20,1);
    break}
  case 'kr':{
    wallCren(P,10,300,B,5,'#a8a090','#7a7468');
    for(let x=20;x<180;x+=22){house(P,x,B-5,14,7,'#e8e4d8','#4a5468',5,{flare:3,door:'#5a3a1c'})}
    for(let x=190;x<300;x+=16)choga(P,x,B-5,11,'#d8ccb0','#b89850');
    P(150,B-26,2,21,'#c03020');P(166,B-26,2,21,'#c03020');P(148,B-26,22,2,'#c03020');for(let i=150;i<168;i+=3)P(i,B-28,1,3,'#c03020');
    pier(220,50);junk(P,230,B+14,'#5a3a20','#e0d8c0',1);break}
  case 'ryu':{
    for(let x=10;x<W;x+=26){P(x,B-4,20,4,'#c8b898');house(P,x+3,B-4,14,7,'#e8dcc0','#c84828',4,{door:'#5a3a1c'});P(x+9,B-17,2,2,'#c8a060')}
    P(200,B-30,60,6,'#c8b898');P(196,B-24,68,24,'#b8a888');house(P,212,B-30,36,10,'#c03028','#d85030',6,{flare:3});
    palm(P,160,B,22,'#6a4a2a','#2a8a3a');palm(P,290,B,18,'#6a4a2a','#2a8a3a');junk(P,100,B+14,'#8a3a1c','#f0d8a0',1);break}
  case 'cn':{
    wallCren(P,0,W,B,14,'#8c8478','#5c5448');
    for(let x=12;x<W;x+=30){house(P,x,B-14,18,8,'#c03828','#3c4c3c',5,{flare:3,beam:6,beamC:'#802018'})}
    pagoda(P,70,B-14,7,'#d8c8a8','#3c4c3c');pagoda(P,250,B-14,5,'#c8b898','#4c5c40');
    P(150,B-26,20,12,'#802018');roofFlare(P,146,B-32,28,6,'#c8a030',3);
    for(let i=0;i<6;i++)junk(P,10+i*52+(r()*10|0),B+10+(i%2)*8,'#5a3018',i%2?'#b07040':'#c89060',1);break}
  case 'pt':case 'es':{
    const wall=style==='pt'?'#f0ece0':'#e8d8b8',roof='#b84a28';
    wallCren(P,170,W,B,10,'#b8a888','#8a7a68');
    church(P,style==='pt'?60:200,B-(style==='pt'?2:10),wall,'#808890');
    if(portId==='florence'){for(let i=0;i<21;i++){const h=Math.round(Math.sqrt(110-(i-10)*(i-10))*1.6);P(230+i,B-14-h,1,h,i%5===0?'#f0e8d8':'#c0583a')}P(228,B-14,25,14,'#e8dcc4');P(238,B-36,4,6,'#f0e8d8');for(let i=0;i<5;i++)P(226+i*6,B-34+i,1,20,'#7a5a3a');P(200,B-40,6,40,'#e8dcc4');P(199,B-42,8,3,'#a04a30')}
    for(let x=6;x<W;x+=20+r()*8|0){if((style==='pt'&&x>50&&x<96)||(style==='es'&&x>190&&x<236))continue;const h=10+r()*8|0;P(x,B-h,15,h,wall);for(let i=0;i<4;i++)P(x-1+i,B-h-i,17-i*2,1,roof);P(x+3,B-h+3,2,3,'#3a4a6a');P(x+9,B-h+3,2,3,'#3a4a6a')}

    pier(100,60);nao(P,120,B+18,1);nao(P,30,B+12,0);break}
  case 'vn':{
    for(let x=4;x<W;x+=19){house(P,x,B,15,10,'#e0b848','#5a4a3a',5,{door:'#4a2a1a',win:'#f8e080'});P(x+7,B-12,2,3,['#e03030','#f0c030','#30a0e0'][x%3])}
    P(130,B-8,60,3,'#8a5a30');P(130,B-14,60,6,'#a04028');P(136,B-5,2,5,'#8a5a30');P(182,B-5,2,5,'#8a5a30');
    for(let i=0;i<40;i++)P(r()*W,B+3+r()*24,1,2,'#f0c060');
    junk(P,220,B+16,'#3a2a18','#a07850',1);break}
  case 'th':{
    stupa(P,80,B,46,'#e8c040','#b08820');stupa(P,110,B,30,'#e8c040','#b08820');stupa(P,200,B,38,'#f0ece0','#c0b8a8');stupa(P,52,B,24,'#e8c040','#b08820');
    for(let x=230;x<W;x+=18)stilt(P,x,B,14,'#7a5a30','#a88858');palm(P,150,B,26);palm(P,170,B,20);palm(P,20,B,22);
    for(let i=0;i<3;i++){P(40+i*90,B+12+i*5,16,2,'#4a3018');P(46+i*90,B+9+i*5,3,3,'#e08020')}break}
  case 'my':{
    for(let x=4;x<W;x+=20)stilt(P,x,B,15,'#8a6a3a','#b89868');
    tieredRoof(P,140,B-6,40,'#5a4030','#e8e0d0');
    for(const x of [30,90,200,260,300])palm(P,x,B,20+r()*10|0);
    junk(P,60,B+16,'#5a3018','#c89060',1);P(220,B+18,18,2,'#4a3018');P(228,B+6,1,12,'#4a3018');P(222,B+8,6,8,'#e8d0a0');break}
  case 'gr':{
    for(let x=4;x<W;x+=17+r()*6|0){const h=8+r()*7|0;P(x,B-h,13,h,'#f4f0e8');P(x,B-h-1,13,1,'#d8d0c0');P(x+4,B-h+3,2,3,'#3a5a9a');P(x+8,B-5,3,5,'#3a5a9a')}
    P(150,B-22,22,22,'#f0ece0');for(let i=0;i<6;i++)P(152+i*3-(i>2?(i-2)*2:0),B-28+i,18-i*2>0?18-i*2:2,1,'#3060c0');P(160,B-34,2,6,'#c8a040');
    wallCren(P,230,W,B,12,'#c8b898','#9a8a70');pier(90,50);P(100,B+12,20,2,'#5a3a1c');P(108,B,1,12,'#5a3a1c');P(103,B+2,10,9,'#e8e0c8');break}
  case 'isl':{
    for(let x=4;x<W;x+=16+r()*6|0){const h=7+r()*8|0;P(x,B-h,13,h,'#f0e8d8');P(x+3,B-h+3,2,2,'#6a5040');P(x+8,B-h+3,2,2,'#6a5040')}
    P(70,B-40,6,40,'#e8dcc4');P(68,B-42,10,3,'#c8b898');P(71,B-48,4,6,'#e8dcc4');P(72,B-51,2,3,'#c8a040');
    for(let i=0;i<9;i++)P(140+i,B-18-Math.round(Math.sqrt(81-(i-4)*(i-4))*1.1),1,Math.round(Math.sqrt(81-(i-4)*(i-4))*1.1)+1,'#e0d4b8');P(134,B-18,22,18,'#e8dcc4');
    for(let i=0;i<7;i++)P(214+i,B-12-Math.round(Math.sqrt(49-(i-3)*(i-3))),1,Math.round(Math.sqrt(49-(i-3)*(i-3)))+1,'#d8ccb0');P(210,B-12,14,12,'#e8dcc4');
    for(const x of [20,110,260,300])palm(P,x,B,18+r()*8|0);
    pier(170,40);P(180,B+12,18,2,'#4a3018');P(188,B+2,1,10,'#4a3018');for(let i=0;i<8;i++)P(189,B+3+i,7-i,1,'#e8d8b0');break}
  case 'nl':{
    P(220,B-18,90,18,'#8c5040');wallCren(P,216,314,B-18,4,'#9c6050','#6c3c30');P(260,B-36,1,18,'#3a3a3a');P(261,B-36,10,2,'#e07020');P(261,B-34,10,2,'#f0f0f0');P(261,B-32,10,2,'#2040a0');
    for(let x=10;x<200;x+=17)gableNL(P,x,B,14,12+r()*8|0,['#a04030','#c0a080','#704030','#d8d0c0'][x%4],'#f0f0e0');
    if(portId==='ambon'){for(const x of [40,90,150,190])palm(P,x,B,22)}
    nao(P,120,B+16,0);P(132,B-4,1,1,'#000');break}
  }
}

// 인물 초상 48x56
function drawPortrait(cv,type,seed=1){
  const ctx=cv.getContext('2d');ctx.clearRect(0,0,48,56);const P=Pix(ctx);const r=rng(seed);
  const T={
   jp:{skin:'#e8c09c',bg:'#2a3a6a',cloth:'#2c3c7c',trim:'#e8e0d0',hair:'#1a1410'},
   jpold:{skin:'#dcb490',bg:'#3a2a4a',cloth:'#5a4a3a',trim:'#c8b890',hair:'#a8a8a0'},
   pt:{skin:'#f0c8b0',bg:'#5a2a2a',cloth:'#1a1a1a',trim:'#f8f8f0',hair:'#4a3020'},
   es:{skin:'#e8bca0',bg:'#6a4a1a',cloth:'#5a1a1a',trim:'#e8d8a0',hair:'#2a1a10'},
   cn:{skin:'#e8c098',bg:'#4a1a1a',cloth:'#8a2a20',trim:'#e0c050',hair:'#141010'},
   kr:{skin:'#e8c4a0',bg:'#2a4a4a',cloth:'#e8e8e0',trim:'#8aa0c0',hair:'#141010'},
   th:{skin:'#c8946c',bg:'#5a3a0a',cloth:'#c08a20',trim:'#f0d060',hair:'#141010'},
   ms:{skin:'#b88458',bg:'#1a4a2a',cloth:'#2a7a4a',trim:'#e8d080',hair:'#141010'},
   nl:{skin:'#f4d0b8',bg:'#2a3a4a',cloth:'#2a2a2a',trim:'#f8f8f0',hair:'#c89050'},
   vn:{skin:'#dcb088',bg:'#3a2a1a',cloth:'#2a4a7a',trim:'#d0a040',hair:'#141010'},
   ryu:{skin:'#dcac84',bg:'#1a4a5a',cloth:'#c8a020',trim:'#c03020',hair:'#141010'}
  }[type]||{skin:'#e8c09c',bg:'#333',cloth:'#555',trim:'#ddd',hair:'#111'};
  // 배경
  ditherBand(ctx,0,0,48,56,T.bg,shade(T.bg,-20));
  // 몸
  P(6,44,36,12,T.cloth);P(4,48,40,8,T.cloth);
  if(type==='pt'||type==='nl'||type==='es'){P(12,40,24,5,T.trim);for(let x=12;x<36;x+=3)P(x,44,2,1,shade(T.trim,-40))}
  else{P(20,42,8,10,T.trim);P(22,42,4,14,T.skin)}
  // 목·얼굴
  P(20,36,8,7,shade(T.skin,-15));
  P(14,14,20,24,T.skin);P(13,18,22,16,T.skin);P(16,37,16,2,T.skin);
  P(12,22,2,6,shade(T.skin,-15));P(34,22,2,6,shade(T.skin,-15));
  // 눈·코·입
  const ey=24;P(17,ey,4,2,'#fff');P(27,ey,4,2,'#fff');P(18,ey,2,2,'#201810');P(28,ey,2,2,'#201810');
  P(16,ey-3,6,1,T.hair==='#a8a8a0'?'#707070':'#2a2018');P(26,ey-3,6,1,T.hair==='#a8a8a0'?'#707070':'#2a2018');
  P(23,ey+3,2,5,shade(T.skin,-25));P(20,ey+10,8,1,'#8a4a3a');
  // 헤어·모자
  switch(type){
   case 'jp':case 'jpold':P(14,12,20,3,T.hair);P(13,14,3,8,T.hair);P(32,14,3,8,T.hair);P(17,9,14,3,shade(T.skin,8));P(22,6,4,5,T.hair);P(23,4,2,3,T.hair);break;
   case 'pt':case 'es':P(8,8,32,3,'#1a1a1a');P(14,2,20,7,'#1a1a1a');if(type==='es')P(30,1,3,6,'#c02020');P(13,11,3,10,T.hair);P(32,11,3,10,T.hair);P(16,32,16,6,T.hair);P(18,30,12,2,T.hair);break;
   case 'nl':P(6,9,36,3,'#2a2a2a');P(14,2,20,8,'#2a2a2a');P(13,12,3,14,T.hair);P(32,12,3,14,T.hair);P(19,32,10,5,T.hair);break;
   case 'cn':P(13,6,22,9,'#141414');P(10,10,4,2,'#141414');P(34,10,4,2,'#141414');P(21,33,1,8,T.hair);P(26,33,1,8,T.hair);P(18,31,12,1,T.hair);break;
   case 'kr':P(4,10,40,2,'#141414');P(15,1,18,10,'#141414');P(16,2,16,8,'#2a2a2a');P(13,12,22,3,T.hair);P(19,33,10,5,'#1a1410');P(12,22,1,14,'#141414');P(35,22,1,14,'#141414');break;
   case 'th':P(14,9,20,6,T.hair);P(16,4,16,6,T.trim);P(20,0,8,5,T.trim);P(23,-2,2,4,T.trim);break;
   case 'ms':P(12,7,24,8,'#e8e0c8');P(12,9,24,1,'#c8a040');P(13,12,22,1,'#c8a040');P(19,33,10,4,T.hair);break;
   case 'vn':P(12,8,24,8,'#2a2a4a');P(12,10,24,1,'#4a4a7a');P(12,13,24,1,'#4a4a7a');P(20,33,8,3,T.hair);break;
   case 'ryu':P(12,6,24,9,T.trim);P(12,9,24,1,'#f0d060');P(22,3,4,4,'#f0d060');break;
  }
}
const PORT_NPC=Object.fromEntries(PORTS.map(p=>[p.id,({it:'pt',pr:'pt',ib:'es',gr:'nl',tr:'ms',mg:'ms',mm:'ms',gu:'th'})[p.cul]||'pt']));PORT_NPC.venice='nl';PORT_NPC.lisbon='es';PORT_NPC.genoa='pt';
