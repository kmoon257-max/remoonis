// ===== 데이터: 화폐 · 상품 · 항구 · 선박 · 역사 사건 (지중해 판, 1422~1434) =====
const CUR = {
  sol: {n:'은화', u:'솔도', v:1,    hint:'피렌체·제노바·바르셀로나에서 셈하는 돈. 20솔도가 1리라, 피오리노 금화 한 닢은 약 80솔도.'},
  duc: {n:'베네치아 금화', u:'두카트', v:80, hint:'베네치아 금화. 베네치아와 그 식민지, 레반트 어디서나 믿고 받는다.'},
  dir: {n:'아랍 은화', u:'디르함', v:3, hint:'북아프리카와 맘루크 땅의 은화. 무게와 순도가 들쭉날쭉하다.'},
  asp: {n:'튀르크 은화', u:'아스프르', v:2, hint:'오스만과 흑해 연안의 작은 은화(악체). 제노바 식민지 카파에서도 쓴다.'}
};
const CUR_ORDER = ['sol','duc','dir','asp'];

const GOODS = [
  {id:'wool',   n:'양모',       b:30,  w:9, rot:.001, cat:'tex',   d:'카스티야와 잉글랜드, 북아프리카의 양털. 피렌체 모직 공방이 끝없이 사들인다.'},
  {id:'cloth',  n:'모직물',     b:150, w:8,  rot:.0005,cat:'tex',   d:'피렌체와 카탈루냐의 고급 모직. 레반트와 북아프리카에서 귀하게 팔린다.'},
  {id:'rsilk',  n:'생사',       b:130, w:3,  rot:.001, cat:'tex',   d:'카스피해 연안과 시리아의 생사. 루카·제노바·피렌체의 비단 공방이 찾는다.'},
  {id:'silk',   n:'비단',       b:210, w:3,  rot:.0005,cat:'tex',   d:'루카·제노바의 벨벳과 그라나다의 비단.'},
  {id:'cotton', n:'목화',       b:26,  w:8,  rot:.001, cat:'tex',   d:'시리아와 키프로스의 목화. 베네치아를 거쳐 남독일의 면포 공방으로 간다.'},
  {id:'carpet', n:'양탄자',     b:130, w:6,  rot:0,    cat:'tex',   d:'아나톨리아와 페르시아의 양탄자. 이탈리아 부자들의 탁자와 바닥을 덮는다.'},
  {id:'alum',   n:'명반',       b:32,  w:10, rot:0,    cat:'dye',   d:'모직을 물들일 때 꼭 필요한 매염제. 포카이아의 명반은 제노바 상인이 쥐고 있다.'},
  {id:'grana',  n:'그라나 염료',b:150, w:1,  rot:0,    cat:'dye',   d:'연지벌레에서 얻는 진홍 염료. 피렌체의 가장 비싼 붉은 모직에 쓴다.'},
  {id:'woad',   n:'대청',       b:20,  w:8,  rot:.001, cat:'dye',   d:'푸른 물감을 내는 풀. 롬바르디아와 랑그도크에서 기른다.'},
  {id:'pepper', n:'후추',       b:70,  w:4,  rot:.0005,cat:'spice', d:'인도에서 홍해를 거쳐 알렉산드리아와 베이루트에 닿는 향신료.'},
  {id:'ginger', n:'생강',       b:60,  w:4,  rot:.001, cat:'spice', d:'말린 생강. 약재이자 양념으로 유럽 어디서나 찾는다.'},
  {id:'cinna',  n:'계피',       b:80,  w:3,  rot:0,    cat:'spice', d:'실론과 인도의 계수나무 껍질.'},
  {id:'clove',  n:'정향',       b:150, w:2,  rot:0,    cat:'spice', d:'먼 동쪽 섬에서만 난다는 귀한 향신료.'},
  {id:'saffron',n:'사프란',     b:260, w:1,  rot:0,    cat:'spice', d:'꽃술을 말린 노란 향신료. 아라곤과 토스카나에서 난다. 같은 무게의 은만큼 비싸다.'},
  {id:'sugar',  n:'설탕',       b:55,  w:6,  rot:.003, cat:'food',  d:'키프로스와 시칠리아, 발렌시아의 사탕수수 설탕.'},
  {id:'salt',   n:'소금',       b:18,   w:12, rot:0,    cat:'food',  d:'이비사와 트라파니, 키프로스의 소금. 무겁고 값싸지만 어디서나 필요해, 큰 배로 잔뜩 실어 나르면 돈이 된다.'},
  {id:'olive',  n:'올리브기름', b:26,  w:9, rot:.001, cat:'food',  d:'풀리아와 세비야, 튀니스의 기름. 먹고, 불 밝히고, 비누와 모직 손질에 쓴다.'},
  {id:'wine',   n:'포도주',     b:32,  w:9, rot:.002, cat:'food',  d:'크레타의 말바시아와 나폴리의 포도주. 오래 실으면 시어진다.'},
  {id:'grain',  n:'밀',         b:20,   w:12, rot:.002, cat:'food',  d:'시칠리아와 풀리아, 흑해 초원의 밀. 무겁지만 큰 배로 나르면 남고, 흉년이 든 도시에서는 금값이 된다.'},
  {id:'dates',  n:'대추야자',   b:30,  w:6,  rot:.004, cat:'food',  d:'북아프리카와 이집트의 말린 대추야자.'},
  {id:'currant',n:'건포도',     b:28,  w:6,  rot:.001, cat:'food',  d:'모레아와 그라나다의 말린 포도.'},
  {id:'coral',  n:'산호',       b:200, w:2,  rot:0,    cat:'craft', d:'튀니스 앞바다와 사르데냐에서 건진 붉은 산호. 레반트를 거쳐 인도까지 팔려 간다.'},
  {id:'glass',  n:'유리 그릇',  b:90,  w:6,  rot:0,    cat:'craft', d:'베네치아 무라노섬의 유리. 깨지지 않게 짚으로 싸서 싣는다.'},
  {id:'paper',  n:'종이',       b:45,  w:4,  rot:0,    cat:'craft', d:'파브리아노와 하티바의 종이. 장부와 편지의 시대에 날로 귀해진다.'},
  {id:'soap',   n:'비누',       b:26,  w:7,  rot:0,    cat:'craft', d:'올리브기름으로 만든 카스티야와 베네치아의 비누.'},
  {id:'wax',    n:'밀랍',       b:45,  w:5,  rot:0,    cat:'craft', d:'흑해와 북아프리카의 밀랍. 교회의 초와 봉인에 쓴다.'},
  {id:'arms',   n:'갑옷·무기',  b:170, w:5,  rot:0,    cat:'arms',  d:'밀라노의 갑옷과 칼. 제노바를 거쳐 팔려 나간다. 교황은 이교도에게 파는 것을 금했다.'},
  {id:'iron',   n:'철',         b:30,  w:12, rot:0,    cat:'metal', d:'엘바섬의 철광석과 비스카야의 쇠.'},
  {id:'copper', n:'구리',       b:40,  w:14, rot:0,    cat:'metal', d:'독일 광산의 구리. 베네치아 독일 상관을 거쳐 레반트로 간다.'},
  {id:'gold',   n:'금',         b:480, w:1,  rot:0,    cat:'metal', d:'사하라를 건너온 금가루. 튀니스와 오랑, 트리폴리에서 살 수 있다.'},
  {id:'leather',n:'가죽',       b:35,  w:5,  rot:.002, cat:'hide',  d:'코르도바 가죽과 북아프리카의 무두질한 가죽.'},
  {id:'furs',   n:'모피',       b:150, w:3,  rot:.001, cat:'hide',  d:'흑해 북쪽 초원과 숲에서 온 모피. 카파와 콘스탄티노플에 모인다.'},
  {id:'mastic', n:'마스틱',     b:130, w:1,  rot:0,    cat:'med',   d:'키오스섬에서만 나는 나무 진. 약과 향, 씹는 것으로 쓴다.'},
  {id:'incense',n:'유향',       b:140, w:2,  rot:0,    cat:'med',   d:'아라비아의 향. 교회 미사에 빠질 수 없다.'}
];
for(const g of GOODS)g.w*=3;
const GD = Object.fromEntries(GOODS.map(g=>[g.id,g]));

const LANGS = {it:'이탈리아어', ib:'카탈루냐·카스티야어', pr:'프로방스어', gr:'그리스어', ar:'아랍어', tr:'튀르크어', gu:'원주민 말'};
// 쓰임새와 문화권별로 아는 정도: 0 금지 · 1 모름 · 2 앎 · 3 즐겨 찾음
const CATS={tex:'직물',craft:'공예품',metal:'금속',arms:'무기',hide:'가죽',dye:'염료',med:'약재·향',spice:'향신료',food:'먹거리'};
const KNOW={
  it:{tex:3,craft:2,metal:2,arms:2,hide:2,dye:3,med:2,spice:3,food:2},
  ib:{tex:2,craft:2,metal:2,arms:2,hide:2,dye:2,med:2,spice:3,food:2},
  pr:{tex:2,craft:2,metal:2,arms:2,hide:2,dye:2,med:2,spice:2,food:2},
  gr:{tex:3,craft:2,metal:2,arms:2,hide:2,dye:2,med:3,spice:2,food:2},
  tr:{tex:3,craft:2,metal:3,arms:3,hide:2,dye:2,med:2,spice:2,food:2,wine:1},
  mg:{tex:3,craft:2,metal:3,arms:3,hide:1,dye:2,med:2,spice:2,food:2,wine:1},
  mm:{tex:3,craft:3,metal:3,arms:3,hide:2,dye:1,med:2,spice:1,food:2,wine:1,coral:3},
  gu:{tex:1,craft:1,metal:2,arms:1,hide:1,dye:1,med:1,spice:1,food:1}
};
const KNOWN_N=['금지','모름','앎','즐겨 찾음'];

// prod: 이곳에서 사들일 수 있는 상품과 가격 배율 / dem: 팔 때 가격 배율
const PORTS = [
 {id:'livorno', cul:'it', size:.8, n:'리보르노', lat:43.55, lon:10.30, st:'it', cur:'sol', langs:['it'], known:1,
  prod:{cloth:.85, silk:.9, paper:.9, iron:0.8}, dem:{wool:1.6, alum:1.6, grana:1.7, woad:1.5, rsilk:1.5, pepper:1.3, ginger:1.3, sugar:1.3, grain:1.5, salt:1.4, cotton:1.2, carpet:1.3, olive:1.15, gold:1.25, clove:1.3, wax:1.3, leather:1.25},
  yd:{c:['it'],lv:1,mx:3}, interp:['ib','ar'], guild:1, lender:1,
  greet:'포르토 피사노에 잘 왔소. 이제 이 바다는 피렌체 것이라오.',
  desc:'1421년 피렌체가 제노바에게서 사들인 항구. 옛 피사의 항구와 함께 피렌체 공화국이 바다로 나가는 문이 되었다. 아르노강을 따라 피사와 피렌체로 짐이 오간다.', shock:''},
 {id:'genoa', cul:'it', size:1.5, n:'제노바', lat:44.40, lon:8.93, st:'it', cur:'sol', langs:['it'], known:1,
  prod:{arms:.75, silk:.85, paper:.95, coral:.95, woad:0.8, alum:0.85}, dem:{grain:1.6, wool:1.3, salt:1.3, olive:1.3, wine:1.3, pepper:1.25, sugar:1.3, leather:1.2, cotton:1.2, furs:1.3, dates:1.3, currant:1.3, gold:1.25, mastic:1.3, cinna:1.3, incense:1.25, carpet:1.3, grana:1.2, wax:1.2},
  yd:{c:['it'],lv:3,mx:5}, interp:['ib','gr','ar'], guild:1, lender:1,
  greet:'제노바 사람은 바다 건너 돈 냄새도 맡는다오.',
  desc:'바다의 공화국. 1421년부터 밀라노 공작 비스콘티의 지배를 받는다. 키오스·카파·페라에 식민지를 두고 명반과 흑해 무역을 쥐고 있다.', shock:''},
 {id:'venice', cul:'it', size:1.7, n:'베네치아', lat:45.43, lon:12.34, st:'it', cur:'duc', langs:['it'], known:1,
  prod:{glass:.6, soap:.85, copper:.85, salt:.85}, dem:{pepper:1.4, ginger:1.4, cinna:1.4, clove:1.4, cotton:1.5, rsilk:1.4, sugar:1.3, grain:1.6, olive:1.3, alum:1.3, wax:1.3, incense:1.3, dates:1.3, currant:1.4, gold:1.2, mastic:1.3, carpet:1.3, grana:1.3},
  yd:{c:['it'],lv:4,mx:5}, interp:['gr','ar','tr'], guild:1, lender:1,
  greet:'베네치아는 장사꾼이 다스리는 도시요. 규칙만 지키면 누구든 환영이오.',
  desc:'석호 위의 공화국. 국영 갤리 선단이 해마다 알렉산드리아·베이루트·콘스탄티노플로 떠난다. 아르세날레 조선소는 유럽에서 가장 크다.', shock:''},
 {id:'naples', cul:'it', size:1.1, n:'나폴리', lat:40.84, lon:14.25, st:'it', cur:'sol', langs:['it'], known:1,
  prod:{silk:.9, wine:.8, olive:.85, grain:.85}, dem:{cloth:1.4, wool:1.2, pepper:1.3, sugar:1.2, arms:1.3, paper:1.3, glass:1.3},
  yd:{c:['it'],lv:2,mx:3}, interp:['ib'], guild:1,
  greet:'여왕 폐하와 아라곤 왕 사이가 시끄러워도 장사는 계속되지.',
  desc:'나폴리 왕국의 수도. 조반나 2세 여왕을 두고 아라곤의 알폰소와 앙주 가문이 후계 다툼을 벌이고 있다.', shock:''},
 {id:'palermo', cul:'it', size:1.0, n:'팔레르모', lat:38.12, lon:13.36, st:'ib', cur:'sol', langs:['it','ib'], known:1,
  prod:{sugar:.7, grain:.65, rsilk:.9}, dem:{cloth:1.4, pepper:1.3, arms:1.2, wool:1.2, glass:1.3, paper:1.3},
  yd:{c:['ib'],lv:1,mx:2}, interp:['ar'],
  greet:'시칠리아의 밀과 설탕이라면 여기가 제일이오.',
  desc:'아라곤 왕이 다스리는 시칠리아 왕국의 큰 항구. 사탕수수밭과 밀밭이 펼쳐져 있다.', shock:''},
 {id:'messina', cul:'it', size:.8, n:'메시나', lat:38.19, lon:15.56, st:'ib', cur:'sol', langs:['it','ib'], known:1,
  prod:{rsilk:.8, grain:.8, wine:.9}, dem:{cloth:1.3, pepper:1.25, glass:1.2, arms:1.2},
  yd:null, interp:['gr'],
  greet:'해협 물살이 세니 키잡이를 잘 쓰시오.',
  desc:'시칠리아와 칼라브리아 사이 해협의 항구. 레반트로 가는 배들이 반드시 지나는 길목이다.', shock:''},
 {id:'cagliari', cul:'ib', size:.6, n:'칼리아리', lat:39.21, lon:9.11, st:'ib', cur:'sol', langs:['ib','it'], known:1,
  prod:{salt:.6, grain:.8, coral:.85, leather:.85}, dem:{cloth:1.3, olive:1.2, wine:1.3, pepper:1.3, paper:1.3},
  yd:null, interp:[],
  greet:'사르데냐는 바람 많고 사람 적은 섬이오.',
  desc:'아라곤 왕국이 다스리는 사르데냐 남쪽 항구. 소금밭과 산호, 가죽이 난다.', shock:''},
 {id:'ancona', cul:'it', size:.8, n:'안코나', lat:43.62, lon:13.51, st:'it', cur:'sol', langs:['it'], known:1,
  prod:{grain:.85, paper:.8}, dem:{cloth:1.2, pepper:1.25, rsilk:1.2, cotton:1.3, wax:1.2, alum:1.2, leather:1.2},
  yd:null, interp:['gr'],
  greet:'베네치아 눈치만 보지 않으면 여기도 장사할 만하오.',
  desc:'교황령의 아드리아 항구. 라구사와 그리스가 가깝고, 근처 파브리아노의 종이가 이곳으로 나온다.', shock:''},
 {id:'ragusa', cul:'it', size:.8, n:'라구사', lat:42.64, lon:18.11, st:'gr', cur:'duc', langs:['it','gr'], known:1,
  prod:{wax:.8, leather:.8}, dem:{cloth:1.4, grain:1.4, olive:1.3, salt:1.3, pepper:1.2, glass:1.2},
  yd:null, interp:['tr'], guild:1,
  greet:'라구사는 작지만, 누구와도 거래하오.',
  desc:'달마티아의 작은 상인 공화국. 발칸 내륙의 밀랍과 가죽을 바다로 내보낸다. 베네치아와 오스만 사이에서 능숙하게 줄을 탄다.', shock:''},
 {id:'bari', cul:'it', size:.6, n:'바리', lat:41.13, lon:16.87, st:'it', cur:'sol', langs:['it'], known:1,
  prod:{olive:.6, grain:.7, wine:.85}, dem:{cloth:1.3, pepper:1.2, glass:1.3, arms:1.2},
  yd:null, interp:['gr'],
  greet:'성 니콜라오께 기도하고 떠나시오.',
  desc:'풀리아의 항구. 올리브기름과 밀을 실어 베네치아로 보낸다. 성 니콜라오의 유해가 모셔져 있다.', shock:''},
 {id:'candia', cul:'gr', size:1.0, n:'칸디아', lat:35.34, lon:25.14, st:'gr', cur:'duc', langs:['gr','it'], known:1,
  prod:{wine:.6, sugar:.85, wax:.9}, dem:{cloth:1.4, grain:1.4, arms:1.2, soap:1.2, copper:1.2},
  yd:{c:['it'],lv:1,mx:2}, interp:[],
  greet:'말바시아 한 잔 하고 가시오. 레반트 바다는 아직 멀었소.',
  desc:'베네치아가 다스리는 크레타의 중심 항구. 말바시아 포도주가 서쪽으로 실려 나간다. 레반트 항로의 중간 기지다.', shock:''},
 {id:'modon', cul:'gr', size:.5, n:'모돈', lat:36.81, lon:21.71, st:'gr', cur:'duc', langs:['gr','it'], known:1,
  prod:{currant:.65, wine:.85}, dem:{cloth:1.3, grain:1.3, salt:1.2},
  yd:null, interp:[],
  greet:'갤리 선단도 여기서 물을 긷고 간다오.',
  desc:'펠로폰네소스 남서쪽 끝의 베네치아 요새 항구. 코론과 함께 "공화국의 두 눈"이라 불린다.', shock:''},
 {id:'chios', cul:'gr', size:.8, n:'키오스', lat:38.37, lon:26.14, st:'gr', cur:'duc', langs:['gr','it'], known:1,
  prod:{mastic:.7, alum:.6, wine:.9}, dem:{cloth:1.35, grain:1.4, soap:1.2, olive:1.2, glass:1.2, paper:1.2},
  yd:null, interp:['tr'], guild:1,
  greet:'마스틱은 이 섬 말고는 어디에도 없소.',
  desc:'제노바 상인 조합(마오나)이 다스리는 섬. 이 섬에서만 나는 마스틱과, 건너편 포카이아의 명반을 실어 나른다.', shock:''},
 {id:'constantinople', cul:'gr', size:1.3, n:'콘스탄티노플', lat:41.01, lon:28.98, st:'gr', cur:'duc', langs:['gr','it'], known:1,
  prod:{furs:.85, wax:.85, carpet:.9, rsilk:.95}, dem:{cloth:1.5, glass:1.3, soap:1.3, arms:1.4, olive:1.3, wine:1.2, pepper:1.2, sugar:1.3, copper:1.3, grain:1.3, silk:1.3, mastic:1.3, incense:1.3},
  yd:{c:['gr'],lv:1,mx:2}, interp:['tr'], guild:1,
  greet:'황제 폐하의 도시에 오신 걸 환영하오. 튀르크 군대만 성 밖에 오지 않으면 좋으련만.',
  desc:'로마 제국의 마지막 수도. 성벽 안은 옛 영광에 비해 쓸쓸하지만, 금각만 건너 제노바의 페라와 베네치아 거류지가 흑해 무역으로 북적인다.', shock:''},
 {id:'caffa', cul:'it', size:.9, n:'카파', lat:45.03, lon:35.38, st:'gr', cur:'asp', langs:['it','gr'], known:0,
  prod:{grain:.6, furs:.6, wax:.7}, dem:{cloth:1.5, olive:1.4, wine:1.3, glass:1.3, soap:1.3, sugar:1.3},
  yd:null, interp:['tr'],
  greet:'초원 끝의 제노바 도시요. 타타르 칸에게 공물만 바치면 조용하지.',
  desc:'크림반도의 제노바 식민 도시. 흑해 북쪽 초원의 밀과 모피, 밀랍이 모인다.', shock:''},
 {id:'trebizond', cul:'gr', size:.8, n:'트레비존드', lat:41.00, lon:39.72, st:'gr', cur:'asp', langs:['gr'], known:0,
  prod:{rsilk:.75, carpet:.8}, dem:{cloth:1.4, glass:1.3, soap:1.2, olive:1.2, arms:1.3, coral:1.4},
  yd:null, interp:['it','tr'],
  greet:'타브리즈에서 대상이 오면 이 항구가 들썩이오.',
  desc:'흑해 남쪽 기슭, 트레비존드 제국의 수도. 타브리즈에서 오는 페르시아 생사와 비단길의 물건이 이곳에서 배에 실린다.', shock:''},
 {id:'rhodes', cul:'it', size:.8, n:'로도스', lat:36.45, lon:28.23, st:'gr', cur:'duc', langs:['it','gr'], known:1,
  prod:{sugar:.8, soap:.9}, dem:{cloth:1.3, grain:1.4, arms:1.4, olive:1.2},
  yd:{c:['it'],lv:1,mx:2}, interp:['ar'],
  greet:'기사단의 섬이오. 이교도의 배라면 조심하시오.',
  desc:'성 요한 기사단의 섬. 레반트로 오가는 배가 들러 물을 긷고 소식을 듣는다. 기사단 갤리선이 이교도의 배를 노린다.', shock:''},
 {id:'famagusta', cul:'gr', size:.9, n:'파마구스타', lat:35.12, lon:33.94, st:'pr', cur:'duc', langs:['gr','it'], known:1,
  prod:{sugar:.65, cotton:.7, salt:.6}, dem:{cloth:1.3, grain:1.3, arms:1.2, olive:1.2, glass:1.2},
  yd:null, interp:['ar'],
  greet:'섬은 왕의 것이지만, 이 항구는 제노바 것이오.',
  desc:'키프로스 동쪽의 항구. 1374년부터 제노바가 차지하고 있다. 섬은 뤼지냥 왕가가 다스리며 설탕과 목화, 소금이 유명하다.', shock:''},
 {id:'beirut', cul:'mm', size:1.0, n:'베이루트', lat:33.90, lon:35.50, st:'mm', cur:'dir', langs:['ar'], known:1,
  prod:{pepper:.8, ginger:.75, cinna:.85, cotton:.7, rsilk:.85}, dem:{cloth:1.6, copper:1.5, coral:1.6, paper:1.3, olive:1.3, saffron:1.3, glass:1.2, iron:1.3},
  yd:null, interp:['it'], jptown:1,
  greet:'다마스쿠스의 물건은 모두 이 항구를 지나오.',
  desc:'다마스쿠스의 바다 관문. 베네치아 갤리 선단이 해마다 와서 시리아의 향신료와 목화를 싣는다. 맘루크 술탄의 관리들이 세관을 지킨다.', shock:''},
 {id:'alexandria', cul:'mm', size:1.5, n:'알렉산드리아', lat:31.20, lon:29.92, st:'mm', cur:'dir', langs:['ar'], known:1,
  prod:{pepper:.7, ginger:.7, cinna:.75, clove:.8, incense:.75, sugar:.85}, dem:{cloth:1.6, copper:1.6, coral:1.7, olive:1.4, saffron:1.3, glass:1.2, paper:1.3, furs:1.4, silk:1.3, iron:1.4, mastic:1.35},
  yd:null, interp:['it'], jptown:1, guild:1,
  greet:'해 지기 전에 상관으로 돌아가시오. 문은 밖에서 잠기오.',
  desc:'인도양의 향신료가 홍해와 카이로를 거쳐 닿는 곳. 베네치아·제노바·카탈루냐 상인들이 각자의 상관(폰다코)에 머물며, 해 질 녘이면 문이 밖에서 잠긴다.', shock:''},
 {id:'tunis', cul:'mg', size:1.0, n:'튀니스', lat:36.80, lon:10.18, st:'mg', cur:'dir', langs:['ar'], known:1,
  prod:{gold:.85, dates:.6, olive:.75, wax:.75, leather:.75, coral:.8}, dem:{cloth:1.5, saffron:1.4, glass:1.3, paper:1.3, copper:1.3, iron:1.3, silk:1.3},
  yd:{c:['mg'],lv:1,mx:2}, interp:['it','ib'], jptown:1,
  greet:'술탄 폐하의 세관을 먼저 들르시오.',
  desc:'하프스 왕조의 수도. 제노바·피사·베네치아·카탈루냐 상인들이 폰다코를 두고, 사하라를 건너온 금가루와 밀랍, 가죽을 산다.', shock:''},
 {id:'tripoli', cul:'mg', size:.6, n:'트리폴리', lat:32.89, lon:13.19, st:'mg', cur:'dir', langs:['ar'], known:0,
  prod:{dates:.6, gold:.9, leather:.85}, dem:{cloth:1.4, grain:1.4, glass:1.3, olive:1.2},
  yd:null, interp:['it'],
  greet:'대상이 막 닿았소. 운이 좋구려.',
  desc:'하프스 왕국 동쪽의 항구. 사하라를 건너온 대상이 닿는 곳이다.', shock:''},
 {id:'bejaia', cul:'mg', size:.6, n:'부지', lat:36.75, lon:5.08, st:'mg', cur:'dir', langs:['ar'], known:1,
  prod:{wax:.6, leather:.7}, dem:{cloth:1.4, saffron:1.3, glass:1.3, copper:1.2},
  yd:null, interp:['it'], jptown:1,
  greet:'우리 밀랍으로 만든 초가 당신네 교회를 밝히지.',
  desc:'베자이아라고도 부르는 하프스 왕국의 항구. 밀랍으로 이름나, 유럽 사람들은 이 도시 이름을 따서 양초를 "부지"라 부른다.', shock:''},
 {id:'oran', cul:'mg', size:.6, n:'오랑', lat:35.70, lon:-0.64, st:'mg', cur:'dir', langs:['ar'], known:0,
  prod:{gold:.9, leather:.75, wool:.8}, dem:{cloth:1.4, glass:1.3, paper:1.3, coral:1.3},
  yd:null, interp:['ib'],
  greet:'틀렘센의 금은 이 항구로 나오오.',
  desc:'틀렘센 왕국의 바다 관문. 사하라의 금과 마그레브의 양모가 이곳에서 배에 실린다.', shock:''},
 {id:'ceuta', cul:'ib', size:.5, n:'세우타', lat:35.89, lon:-5.32, st:'pt', cur:'sol', langs:['ib'], known:1,
  prod:{}, dem:{grain:1.6, olive:1.3, wine:1.3, cloth:1.2, arms:1.3},
  yd:null, interp:['ar'],
  greet:'포르투갈 왕의 요새요. 군량이라면 얼마든지 사겠소.',
  desc:'1415년 포르투갈이 정복한 아프리카 북쪽 끝의 요새 도시. 주앙 왕의 아들 엔리케 왕자가 이곳에서 아프리카 너머를 꿈꾸었다.', shock:''},
 {id:'malaga', cul:'mg', size:.8, n:'말라가', lat:36.72, lon:-4.42, st:'mg', cur:'dir', langs:['ar'], known:1,
  prod:{silk:.75, currant:.7, sugar:.85}, dem:{cloth:1.3, grain:1.4, pepper:1.2, glass:1.2, copper:1.2, iron:1.2},
  yd:null, interp:['it','ib'], jptown:1,
  greet:'그라나다의 비단은 제노바 사람들이 다 사 간다오.',
  desc:'그라나다 나스르 왕국의 항구. 제노바 상인들이 그라나다의 비단과 말린 과일, 설탕을 사들인다.', shock:''},
 {id:'valencia', cul:'ib', size:1.0, n:'발렌시아', lat:39.45, lon:-0.32, st:'ib', cur:'sol', langs:['ib'], known:1,
  prod:{sugar:.8, paper:.75, grana:.7, saffron:.85}, dem:{cloth:1.2, pepper:1.3, alum:1.4, rsilk:1.3, glass:1.2, copper:1.2},
  yd:{c:['ib'],lv:1,mx:3}, interp:['it'],
  greet:'발렌시아의 설탕과 종이를 실어 가시오.',
  desc:'아라곤 연합 왕국에서 가장 활기찬 항구. 설탕과 사프란, 그라나 염료, 하티바의 종이가 난다.', shock:''},
 {id:'barcelona', cul:'ib', size:1.2, n:'바르셀로나', lat:41.38, lon:2.18, st:'ib', cur:'sol', langs:['ib'], known:1,
  prod:{cloth:.9, saffron:.85, coral:.85}, dem:{pepper:1.3, ginger:1.3, cotton:1.3, alum:1.4, wool:1.2, grain:1.5, rsilk:1.3, sugar:1.2, dates:1.3, gold:1.25, clove:1.3, incense:1.2},
  yd:{c:['ib'],lv:3,mx:5}, interp:['it','ar'], guild:1, lender:1,
  greet:'카탈루냐 배는 알렉산드리아까지 간다오. 요즘은 예전만 못하지만.',
  desc:'아라곤 연합 왕국의 바다 수도. 카탈루냐 상인들은 알렉산드리아와 시칠리아까지 누비지만, 근래 들어 기세가 예전 같지 않다.', shock:''},
 {id:'palma', cul:'ib', size:.8, n:'마요르카', lat:39.57, lon:2.65, st:'ib', cur:'sol', langs:['ib'], known:1,
  prod:{olive:.65, wool:.85}, dem:{cloth:1.2, grain:1.4, pepper:1.2, paper:1.2},
  yd:null, interp:['it','ar'],
  greet:'바다 한가운데 섬이라 소식은 빠르오.',
  desc:'발레아레스 제도의 중심 항구 팔마. 이름난 포르톨라노 해도 제작자들이 있던 곳이다.', shock:''},
 {id:'marseille', cul:'pr', size:.9, n:'마르세유', lat:43.30, lon:5.37, st:'pr', cur:'sol', langs:['pr'], known:1,
  prod:{coral:.85, salt:.8, soap:.9, woad:0.85}, dem:{pepper:1.3, wool:1.2, sugar:1.3, grain:1.3, leather:1.2, dates:1.3, cloth:1.2, paper:1.2},
  yd:{c:['it'],lv:1,mx:2}, interp:['it','ib'],
  greet:'카탈루냐 놈들만 아니면 여긴 좋은 항구요.',
  desc:'앙주 가문의 프로방스 항구. 레반트와 북아프리카로 배를 보내지만, 카탈루냐 해적과 늘 다툰다.', shock:''},
 {id:'seville', cul:'ib', size:1.1, n:'세비야', lat:37.38, lon:-5.99, st:'ib', cur:'sol', langs:['ib'], known:1, river:1,
  prod:{olive:.6, soap:.65, leather:.7, wine:.8, wool:.85}, dem:{cloth:1.3, pepper:1.3, paper:1.3, arms:1.2, glass:1.3, alum:1.3, silk:1.2},
  yd:{c:['ib'],lv:2,mx:3}, interp:['it'], guild:1,
  greet:'과달키비르를 거슬러 오느라 고생했소.',
  desc:'과달키비르강을 거슬러 올라간 카스티야의 큰 항구. 제노바 상인 거리가 있고, 올리브기름과 비누, 코르도바 가죽이 쏟아져 나온다.', shock:''},
 {id:'lisbon', cul:'ib', size:1.0, n:'리스본', lat:38.70, lon:-9.14, st:'pt', cur:'sol', langs:['ib'], known:1,
  prod:{salt:.6, wine:.8}, dem:{grain:1.5, cloth:1.3, pepper:1.3, arms:1.3, copper:1.3, glass:1.2, silk:1.3, currant:1.2},
  yd:{c:['ib'],lv:2,mx:4}, interp:['it'], guild:1,
  greet:'왕자님 배가 또 남쪽으로 갔다더군.',
  desc:'포르투갈 왕국의 수도. 대서양으로 나간 배들의 소식이 가장 먼저 닿는다. 제노바와 피렌체 상인들도 이곳에 자리를 잡았다.', shock:''},
 // ---- 작은 항구 (보급·주점·정박) ----
 {id:'portovenere', cul:'it', size:.3, n:'포르토베네레', lat:44.05, lon:9.84, st:'it', cur:'sol', langs:['it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'바위 위의 성당에 촛불 하나 켜고 가시오.', desc:'제노바 땅의 바위 항구. 리구리아 바다로 들어가는 배들이 쉬어 간다.'},
 {id:'savona', cul:'it', size:.3, n:'사보나', lat:44.31, lon:8.48, st:'it', cur:'sol', langs:['it'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'제노바보다 술값은 싸오.', desc:'제노바 서쪽의 작은 항구 도시.'},
 {id:'piombino', cul:'it', size:.3, n:'피옴비노', lat:42.92, lon:10.50, st:'it', cur:'sol', langs:['it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'엘바섬 쇠를 실으러 왔소?', desc:'엘바섬을 마주 보는 작은 영주국의 항구.'},
 {id:'civitavecchia', cul:'it', size:.3, n:'치비타베키아', lat:42.09, lon:11.79, st:'it', cur:'sol', langs:['it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'로마로 가는 순례자들이 내리는 곳이오.', desc:'교황령 로마의 바다 관문.'},
 {id:'gaeta', cul:'it', size:.3, n:'가에타', lat:41.21, lon:13.57, st:'it', cur:'sol', langs:['it'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'요새 항구요. 누가 주인이 될지 늘 시끄럽지.', desc:'나폴리 왕국 북쪽의 요새 항구.'},
 {id:'trapani', cul:'it', size:.3, n:'트라파니', lat:38.02, lon:12.50, st:'ib', cur:'sol', langs:['it','ib'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:['ar'], greet:'소금밭과 산호잡이 배가 많은 곳이오.', desc:'시칠리아 서쪽 끝의 항구. 튀니스가 바다 건너 가깝다.'},
 {id:'syracuse', cul:'it', size:.3, n:'시라쿠사', lat:37.06, lon:15.29, st:'ib', cur:'sol', langs:['it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'옛 그리스 도시요. 물은 넉넉하오.', desc:'시칠리아 동남쪽의 옛 항구.'},
 {id:'alghero', cul:'ib', size:.3, n:'알게로', lat:40.56, lon:8.31, st:'ib', cur:'sol', langs:['ib'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'여기 사람들은 카탈루냐 말을 쓰오.', desc:'카탈루냐 사람들이 사는 사르데냐 서쪽 항구. 산호잡이가 많다.'},
 {id:'bonifacio', cul:'it', size:.3, n:'보니파치오', lat:41.39, lon:9.16, st:'it', cur:'sol', langs:['it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'벼랑 위의 제노바 요새요.', desc:'코르시카 남쪽 끝, 해협을 내려다보는 제노바의 요새 항구.'},
 {id:'corfu', cul:'gr', size:.3, n:'코르푸', lat:39.62, lon:19.92, st:'gr', cur:'duc', langs:['gr','it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'아드리아의 문을 지키는 섬이오.', desc:'베네치아가 지키는 이오니아해의 섬 항구.'},
 {id:'negroponte', cul:'gr', size:.3, n:'네그로폰테', lat:38.46, lon:23.60, st:'gr', cur:'duc', langs:['gr','it'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'해협 물살이 하루에도 몇 번씩 바뀐다오.', desc:'에우보이아섬의 베네치아 항구.'},
 {id:'gallipoli', cul:'tr', size:.3, n:'겔리볼루', lat:40.41, lon:26.67, st:'tr', cur:'asp', langs:['tr'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:['gr'], greet:'술탄의 함대가 쉬는 곳이오. 조용히 머물다 가시오.', desc:'다르다넬스 해협의 오스만 수군 기지.'},
 {id:'sinope', cul:'tr', size:.3, n:'시노프', lat:42.03, lon:35.15, st:'tr', cur:'asp', langs:['tr'], known:0, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:['gr'], greet:'흑해 남쪽에서 가장 좋은 항구요.', desc:'흑해 남쪽 기슭의 튀르크 항구.'},
 {id:'varna', cul:'tr', size:.3, n:'바르나', lat:43.20, lon:27.92, st:'tr', cur:'asp', langs:['tr','gr'], known:0, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'밀 배가 많이 오가는 곳이오.', desc:'흑해 서쪽 기슭의 항구. 오스만 땅이 되었다.'},
 {id:'damietta', cul:'mm', size:.3, n:'다미에타', lat:31.42, lon:31.81, st:'mm', cur:'dir', langs:['ar'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'나일강 동쪽 하구요.', desc:'나일강 하구의 항구.'},
 {id:'jaffa', cul:'mm', size:.3, n:'야파', lat:32.05, lon:34.75, st:'mm', cur:'dir', langs:['ar'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'예루살렘 순례자라면 여기서 내리시오.', desc:'예루살렘으로 가는 순례자들이 내리는 항구.'},
 {id:'algiers', cul:'mg', size:.3, n:'알제', lat:36.78, lon:3.06, st:'mg', cur:'dir', langs:['ar'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'작은 항구지만 바다 사람은 많소.', desc:'북아프리카 해안의 작은 항구.'},
 {id:'almeria', cul:'mg', size:.3, n:'알메리아', lat:36.84, lon:-2.47, st:'mg', cur:'dir', langs:['ar'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'그라나다 왕국의 항구요.', desc:'그라나다 왕국 동쪽의 항구.'},
 {id:'ibiza', cul:'ib', size:.3, n:'이비사', lat:38.91, lon:1.44, st:'ib', cur:'sol', langs:['ib'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'소금 말고는 별것 없는 섬이오.', desc:'소금밭으로 이름난 발레아레스의 섬.'},
 {id:'aiguesmortes', cul:'pr', size:.3, n:'에그모르트', lat:43.53, lon:4.19, st:'pr', cur:'sol', langs:['pr'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'프랑스 왕의 항구요. 늪 냄새는 참으시오.', desc:'프랑스 왕국이 지중해로 나오는 늪지 항구.'},
 {id:'nice', cul:'pr', size:.3, n:'니스', lat:43.70, lon:7.27, st:'pr', cur:'sol', langs:['pr','it'], known:1, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'사보이아 백작의 항구요.', desc:'사보이아가 다스리는 작은 항구.'},
 {id:'cadiz', cul:'ib', size:.3, n:'카디스', lat:36.53, lon:-6.30, st:'ib', cur:'sol', langs:['ib'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'대서양 바람이 여기서부터 다르오.', desc:'대서양에 면한 카스티야의 오래된 항구.'},
 {id:'lagos', cul:'ib', size:.3, n:'라구스', lat:37.10, lon:-8.67, st:'pt', cur:'sol', langs:['ib'], known:1, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:[], greet:'왕자님 배들이 여기서 남쪽으로 떠나오.', desc:'알가르브의 항구. 엔리케 왕자가 아프리카 해안으로 보내는 배들이 이곳에서 떠난다.'},
 {id:'madeira', cul:'ib', size:.3, n:'마데이라', lat:32.65, lon:-16.91, st:'pt', cur:'sol', langs:['ib'], known:0, minor:'sup',
  prod:{}, dem:{}, yd:null, interp:[], greet:'숲밖에 없는 섬이었소. 이제 막 밭을 일구는 중이오.', desc:'포르투갈 사람들이 막 자리 잡기 시작한 대서양의 숲 섬.'},
 {id:'lanzarote', cul:'ib', size:.3, n:'란사로테', lat:28.96, lon:-13.55, st:'ib', cur:'sol', langs:['ib'], known:0, minor:'tav',
  prod:{}, dem:{}, yd:null, interp:['gu'], greet:'카스티야 왕의 이름으로 다스리는 섬이오.', desc:'카나리아 제도 동쪽의 섬. 노르망디 사람 베탕쿠르가 카스티야 왕의 이름으로 정복했다.'},
 {id:'grancanaria', cul:'gu', size:.3, n:'그란카나리아', lat:28.10, lon:-15.42, st:'gu', cur:'sol', langs:['gu'], known:0, minor:'ban',
  prod:{}, dem:{}, yd:null, interp:[], greet:'', desc:'원주민이 사는 카나리아의 큰 섬. 바닷가에 사람들이 모여 돌을 던지며 배를 쫓아낸다.'}
];
for(const p of PORTS){if(p.shock==null)p.shock=''}
const PD = Object.fromEntries(PORTS.map(p=>[p.id,p]));
// 내륙 도시: 바다 지도에는 없고, 리보르노에서 아르노강을 따라 다녀온다
const INLAND={florence:{id:'florence', cul:'it', size:1.3, n:'피렌체', lat:43.55, lon:10.30, st:'it', cur:'sol', langs:['it'], known:1, inland:1, home:'livorno', days:4,
  prod:{cloth:.72, silk:.78, paper:.9}, dem:{wool:1.8, grana:1.9, alum:1.8, woad:1.7, rsilk:1.7, pepper:1.35, saffron:1.4, gold:1.3, ginger:1.3, sugar:1.3, cotton:1.2, carpet:1.4, furs:1.3, incense:1.2},
  yd:null, interp:[], guild:1, lender:1, greet:'꽃의 도시에 잘 왔소. 대성당 둥근 지붕 공사가 한창이라 시끄러울 거요.',
  desc:'아르노강 위의 공화국. 양모 조합과 비단 조합의 공방이 가득하고, 메디치 은행이 유럽 곳곳에 지점을 두고 있다. 브루넬레스키가 대성당의 거대한 둥근 지붕을 올리고 있다.', shock:''}};
for(const k in INLAND)PD[k]=INLAND[k];

// 배: cap 적재(관) hull 내구 guns 대포 cmin/cmax 선원 spd 속도 prov 물통(단위) price 값
//  up 역풍 성능(0~1) turn 선회력 acc 항해 정확도(낮을수록 정확) ocean 대양 적합도(0~1) view 시야(화면 폭 km)
//  c 만드는 문화권, lv 필요한 조선소 등급
const SHIPS = {
  barca:  {n:'바르카',     tier:1, cap:500,  hull:40,  guns:0, cmin:8,  cmax:16,  spd:.78, prov:24,  price:1500,   up:.55, turn:1.25,acc:1.5, ocean:.2,  view:36, c:'it',lv:1, tr:'coastal', d:'돛 하나짜리 작은 짐배. 해안을 따라 이웃 항구를 오간다.'},
  kaiki:  {n:'카이키',     tier:1, cap:450,  hull:38,  guns:0, cmin:8,  cmax:16,  spd:.82, prov:24,  price:1800,   up:.6,  turn:1.3, acc:1.5, ocean:.2,  view:36, c:'gr',lv:1, d:'에게해 섬사람들의 작은 배.'},
  saettia:{n:'사에티아',   tier:2, cap:650,  hull:45,  guns:1, cmin:14, cmax:30,  spd:1.05,prov:36,  price:9000,   up:.78, turn:1.3, acc:1.3, ocean:.4,  view:44, c:'it',lv:1, tr:'lateen', d:'삼각돛을 단 빠른 연락선. 짐은 적지만 바람을 잘 탄다.'},
  galiot: {n:'갈리오트',   tier:2, cap:450,  hull:40,  guns:2, cmin:30, cmax:60,  spd:1.12,prov:40,  price:14000,  up:.82, turn:1.35,acc:1.4, ocean:.3,  view:44, c:'mg',lv:1, tr:'swift', d:'노와 삼각돛을 함께 쓰는 날렵한 배. 바르바리 해적이 즐겨 탄다.'},
  cog:    {n:'코그',       tier:2, cap:1300, hull:65,  guns:1, cmin:12, cmax:24,  spd:.76, prov:50,  price:18000,  up:.4,  turn:.9,  acc:1.4, ocean:.55, view:44, c:'it',lv:1, tr:'lean', d:'북쪽 바다에서 건너온 네모돛 짐배. 선원이 적게 들고 많이 싣지만 역풍에 약하다.'},
  coca:   {n:'카탈루냐 코카',tier:3,cap:1700,hull:80,  guns:2, cmin:18, cmax:36,  spd:.8,  prov:70,  price:35000,  up:.45, turn:.85, acc:1.3, ocean:.65, view:48, c:'ib',lv:2, tr:'teak', d:'참나무로 튼튼하게 지은 카탈루냐의 둥근 배. 알렉산드리아까지 오간다.'},
  caravel:{n:'카라벨',     tier:3, cap:800,  hull:55,  guns:2, cmin:16, cmax:30,  spd:1.0, prov:70,  price:38000,  up:.87, turn:1.1, acc:.95, ocean:.85, view:56, c:'ib',lv:2, tr:'lateen', d:'포르투갈 사람들이 아프리카 해안 탐사에 쓰기 시작한 가벼운 배. 삼각돛으로 역풍에도 나아간다.'},
  lgalley:{n:'경갤리',     tier:3, cap:450,  hull:55,  guns:3, cmin:100,cmax:160, spd:1.2, prov:60,  price:40000,  up:.92, turn:1.3, acc:1.2, ocean:.2,  view:48, c:'it',lv:2, tr:'swift', d:'노꾼 백여 명이 젓는 전투 갤리. 바람이 없어도 달리지만 짐칸이 작고 먹을 입이 많다.'},
  kadirga:{n:'카드르가',   tier:3, cap:450,  hull:55,  guns:3, cmin:100,cmax:170, spd:1.15,prov:60,  price:36000,  up:.9,  turn:1.25,acc:1.25,ocean:.2,  view:46, c:'tr',lv:2, tr:'swift', d:'오스만 수군의 갤리. 갈리폴리 조선소에서 만든다.'},
  nave:   {n:'나베',       tier:4, cap:2300, hull:95,  guns:3, cmin:25, cmax:50,  spd:.8,  prov:90,  price:70000,  up:.48, turn:.8,  acc:1.2, ocean:.7,  view:52, c:'it',lv:3, tr:'mixed', d:'이탈리아의 큰 둥근 배. 명반·소금·곡물 같은 무거운 짐을 나른다.'},
  galley: {n:'상선 갤리',  tier:4, cap:1400, hull:85,  guns:4, cmin:150,cmax:220, spd:1.0, prov:120, price:110000, up:.9,  turn:.95, acc:1.1, ocean:.4,  view:52, c:'it',lv:3, tr:'gundeck', d:'베네치아와 피렌체 국영 선단의 큰 갤리. 노와 돛을 함께 써 늦지 않고, 석궁수가 타서 해적이 덤비지 못한다. 대신 노꾼 급료와 식량이 엄청나다.'},
  nau:    {n:'나우',       tier:5, cap:3000, hull:130, guns:6, cmin:50, cmax:100, spd:.82, prov:160, price:170000, up:.5,  turn:.7,  acc:1.0, ocean:.85, view:64, c:'ib',lv:3, tr:'castle', d:'이베리아의 큰 범선. 높은 선루로 적이 오르기 어렵다.'},
  carrack:{n:'카라크',     tier:6, cap:4200, hull:170, guns:8, cmin:70, cmax:140, spd:.84, prov:220, price:260000, up:.52, turn:.6,  acc:.95, ocean:.9,  view:68, c:'it',lv:4, tr:'bulkhead', d:'제노바가 자랑하는 거대한 둥근 배. 명반과 곡물을 산더미처럼 싣고 대서양 건너 브뤼허까지 간다.'}
};
// 배의 고유 특성. own: 그 배에만 / flag: 기함일 때 함대 전체
const STRAITS={
  coastal:{n:'연안 짐배',k:'flag',d:'기함이면 섬·해안 따라 항해할 때 1할 빠르다'},
  mixed:{n:'익숙한 큰 배',k:'flag',d:'기함이면 선원의 사기가 덜 떨어진다'},
  teak:{n:'참나무 선체',k:'own',d:'이 배는 수리비가 반값이고 낡는 속도가 느리다'},
  lateen:{n:'삼각돛',k:'own',d:'역풍에 가장 강하다'},
  bulkhead:{n:'튼튼한 늑재',k:'own',d:'이 배가 받는 폭풍·좌초·포격 피해가 3할 적다'},
  swift:{n:'쾌속',k:'flag',d:'기함이면 해적에게서 도망칠 확률이 크게 오른다'},
  lean:{n:'적은 선원',k:'own',d:'크기에 비해 선원이 적게 들어 급료가 싸다'},
  castle:{n:'높은 선루',k:'flag',d:'기함이면 해전에서 받는 피해가 2할 5푼 줄고 백병전에 강하다'},
  gundeck:{n:'석궁수 갑판',k:'flag',d:'기함이면 공격이 2할 5푼 세고 해적이 덜 덤빈다'}
};
// 개량 (배마다) · 장비 (함대 전체)
const UPGRADES={
  hull:{n:'선체 보강',lv:2,cost:.3,d:'내구 +25%'},
  sail:{n:'삼각 보조돛',lv:2,cost:.25,d:'역풍 성능 +0.15',c:['it','ib']},
  hold:{n:'선창 확장',lv:2,cost:.25,d:'적재 +20%'},
  guns:{n:'포 증설',lv:3,cost:.3,d:'대포 +50%'}
};
const EQUIP={
  astro:{n:'사분의',price:4000,lv:2,c:['ib'],from:[1430,1,1],d:'북극성 높이를 재어 위도를 가늠하는 기구. 대서양에 나가는 포르투갈 뱃사람들이 쓰기 시작했다. 위치 오차가 덜 쌓인다.'},
  chartroom:{n:'포르톨라노 해도첩',price:2500,lv:1,d:'항구와 곶을 잇는 방위선이 그려진 해도첩. 위치 오차가 덜 쌓인다.'},
  cask:{n:'물통 추가',price:2500,lv:1,d:'물통을 더 실어 물을 1.5배까지 실을 수 있다. 먼 바다를 건널 때 든든하다.'},
  vent:{n:'통풍 짐칸·방수',price:3500,lv:1,d:'짐칸에 바람길을 내고 틈을 메워, 짐이 상하는 속도가 3할쯤 줄고 폭풍에 젖는 피해도 줄어든다.'}
};
// 조선소 투자 비용 (등급 n → n+1)
const YARDCOST=[0,50000,150000,400000,1000000];

// 역사 사건: d = [년, 월, 일]
const EVENTS = [
 {id:'e1422cp', d:[1422,6,10], t:'오스만 군대, 콘스탄티노플 포위', x:'술탄 무라트 2세가 콘스탄티노플을 에워쌌다. 성 안의 곡물과 무기 값이 치솟는다.',
  fx:G=>{const p=PD.constantinople;p.dem.grain=1.9;p.dem.arms=1.8}},
 {id:'e1422fg', d:[1422,7,15], t:'피렌체의 첫 공영 갤리선', x:'피렌체 공화국의 갤리선이 처음으로 알렉산드리아를 향해 떠났다. 펠리체 브란카치와 카를로 페데리기가 술탄에게 가는 사절로 타고 있다. 피렌체의 바다 시대가 열렸다.'},
 {id:'e1422cp2', d:[1422,9,6], t:'콘스탄티노플 포위 풀림', x:'오스만 군대가 물러갔다. 제국은 겨우 숨을 돌렸지만, 술탄에게 공물을 바쳐야 한다.',
  fx:G=>{const p=PD.constantinople;p.dem.grain=1.3;p.dem.arms=1.4}},
 {id:'e1423ven', d:[1423,4,15], t:'베네치아의 새 도제', x:'토마소 모체니고 도제가 세상을 떠나고 프란체스코 포스카리가 새 도제로 뽑혔다. 바다보다 이탈리아 본토에 관심이 많은 사람이라는 소문이다.'},
 {id:'e1423th', d:[1423,9,15], t:'베네치아, 테살로니카를 넘겨받다', x:'튀르크에게 포위된 테살로니카를 비잔티움 황제의 아들이 베네치아에 넘겼다. 베네치아와 오스만 사이에 전운이 감돈다.'},
 {id:'e1423mar', d:[1423,11,20], t:'아라곤 함대, 마르세유 약탈', x:'아라곤 왕 알폰소의 함대가 밤중에 마르세유를 덮쳐 불을 지르고 약탈했다. 항구가 크게 쇠락했다. (마르세유 규모 축소)',
  fx:G=>{PD.marseille.size=.55}},
 {id:'e1424zg', d:[1424,7,28], t:'자고나라 전투', x:'피렌체 군대가 자고나라에서 밀라노 공작 비스콘티의 군대에 크게 졌다. 밀라노 아래 있는 제노바와 피렌체 사이가 험악해진다.'},
 {id:'e1425mad', d:[1425,6,1], t:'마데이라에 사람들이 자리 잡다', x:'엔리케 왕자의 명으로 포르투갈 사람들이 대서양의 마데이라섬에 자리를 잡고 숲을 태워 밭을 일구고 있다고 한다.'},
 {id:'e1426cy', d:[1426,7,7], t:'키프로스 왕, 맘루크에 사로잡히다', x:'맘루크 군대가 히로키티아에서 키프로스 군대를 무찌르고 야누스 왕을 사로잡아 카이로로 끌고 갔다. 키프로스는 이제 술탄에게 공물을 바친다. (파마구스타 설탕 값 상승)',
  fx:G=>{PD.famagusta.prod.sugar=.85}},
 {id:'e1427cat', d:[1427,5,25], t:'피렌체 카타스토', x:'피렌체가 시민들의 재산을 낱낱이 장부에 적는 카타스토를 시작했다. 상인들의 배와 짐, 빚까지 모두 적어 내야 한다.'},
 {id:'e1429gio', d:[1429,2,20], t:'조반니 디 비치 데 메디치 세상을 떠나다', x:'메디치 은행을 키운 조반니 디 비치 데 메디치가 세상을 떠났다. 은행은 아들 코시모가 이끈다.'},
 {id:'e1429pep', d:[1429,6,1], t:'맘루크 술탄, 후추를 독점', x:'술탄 바르스바이가 후추 거래를 손에 쥐고 값을 정해 팔기 시작했다. 알렉산드리아와 베이루트의 후추 값이 크게 올랐다.',
  fx:G=>{PD.alexandria.prod.pepper=.95;PD.beirut.prod.pepper=1.0}},
 {id:'e1430th', d:[1430,3,29], t:'테살로니카 함락', x:'술탄 무라트 2세가 베네치아가 지키던 테살로니카를 점령했다. 에게해의 베네치아 상인들이 불안에 떤다.'},
 {id:'e1431ven', d:[1431,8,27], t:'베네치아 함대, 제노바를 무찌르다', x:'피에트로 로레단이 이끄는 베네치아 함대가 라팔로 앞바다에서 밀라노 편의 제노바 함대를 무찔렀다. 리구리아 바다가 한동안 어수선하다.'},
 {id:'e1432dj', d:[1432,8,15], t:'아라곤 함대, 제르바섬 공격', x:'알폰소 왕의 함대가 하프스 왕국의 제르바섬을 쳤다. 튀니스 사람들이 그리스도교 상인을 대하는 눈빛이 냉랭하다. (튀니스 판매가 하락)',
  fx:G=>{PD.tunis.cold=1}},
 {id:'e1433cos', d:[1433,9,7], t:'코시모 데 메디치 체포', x:'알비치 가문이 코시모 데 메디치를 체포했다. 곧 피렌체에서 쫓겨난다는 소식이다. 피렌체 상인들의 돈줄이 흔들린다.'},
 {id:'e1434boj', d:[1434,9,1], t:'보자도르곶 너머', x:'포르투갈의 질 이아느스가 엔리케 왕자의 후원으로, 뱃사람들이 세상 끝이라 두려워하던 보자도르곶 너머까지 갔다가 돌아왔다고 한다.'},
 {id:'e1434cos', d:[1434,10,6], t:'코시모의 귀환', x:'코시모 데 메디치가 추방 1년 만에 피렌체로 돌아왔다. 메디치 가문의 시대가 열린다.'},
 {id:'e1434end', fxr:{}, d:[1434,12,31], t:'서쪽 바다에서 온 편지', x:'한 해가 저문다. 보자도르곶 너머의 바다가 열렸다는 편지가 지중해의 항구들을 돌고 있다. 그대의 열두 해 항해도 여기서 한 매듭을 짓는다.', end:1}
];

// 지도 위 지명
const LABELS = [
 ['티레니아해',40.0,12.2,'sea'],['리구리아해',43.6,8.6,'sea'],['아드리아해',42.6,16.0,'sea'],['이오니아해',37.4,18.6,'sea'],['에게해',38.6,25.2,'sea'],['흑해',43.4,34.0,'sea'],
 ['마르마라해',40.75,28.2,'sea'],['레반트해',33.8,31.5,'sea'],['시르트만',31.8,18.5,'sea'],['발레아레스해',40.2,3.0,'sea'],['알보란해',36.0,-3.6,'sea'],['리옹만',42.7,4.3,'sea'],['대서양',36.0,-14.0,'sea'],
 ['토스카나',43.3,11.3,'land'],['롬바르디아',45.4,9.5,'land'],['나폴리 왕국',41.0,15.6,'land'],['시칠리아',37.55,14.2,'land'],['사르데냐',40.1,9.0,'land'],['코르시카',42.1,9.1,'land'],['프로방스',43.85,6.0,'land'],
 ['카스티야',39.5,-4.0,'land'],['아라곤',41.6,-0.6,'land'],['포르투갈',39.6,-8.0,'land'],['그라나다',37.1,-3.5,'land'],['마린 왕조',33.6,-6.0,'land'],['틀렘센',34.6,-1.3,'land'],['하프스 왕국',35.0,9.3,'land'],
 ['이집트',29.6,30.6,'land'],['시리아',34.8,37.2,'land'],['아나톨리아',39.0,32.5,'land'],['루멜리아',41.8,24.8,'land'],['모레아',37.5,22.2,'land'],['크레타',35.2,24.8,'land'],['키프로스',35.05,33.2,'land'],['크림',45.3,34.2,'land'],['달마티아',43.9,16.2,'land']
];

const SHIPNAMES=['산타 마리아호','산 조르조호','안눈치아타호','산 니콜로호','라 스페란차호','라 포르투나호','산 크리스토포로호','라 피에타호'];
const LANGMARK=['✖','△','✔'];

// ===== 항해 데이터: 랜드마크 · 암초 · 해류 · 안내인 해역 · 해도 지식 수준 =====
// 랜드마크: 보이면 위치를 확정할 수 있는 이름 있는 지형
const LANDMARKS=[
 ['엘바섬',42.78,10.26],['몬테 아르젠타리오',42.40,11.15],['코르소곶',43.0,9.42],['보니파치오 해협',41.33,9.25],['스파르티벤토곶(사르데냐)',38.88,8.85],
 ['스트롬볼리 화산',38.79,15.21],['에트나 화산',37.75,15.0],['파세로곶',36.69,15.13],['본곶',37.08,11.05],['몰타',35.9,14.45],['판텔레리아',36.78,11.98],
 ['산타 마리아 디 레우카곶',39.80,18.36],['칼라브리아 스파르티벤토곶',37.92,16.06],['마타판곶',36.38,22.48],['말레아곶',36.44,23.20],['키티라',36.25,23.0],
 ['시데로스곶',35.3,26.31],['아토스산',40.16,24.33],['테네도스',39.82,26.03],['로도스 해협',36.3,28.0],['안드레아스곶(키프로스)',35.69,34.59],['카르멜산',32.83,34.97],
 ['나일 하구 등대 터',31.21,29.88],['크레우스곶',42.32,3.32],['포르멘토르곶',39.96,3.21],['카보 데 가타',36.72,-2.19],['지브롤터 바위',36.14,-5.35],['스파르텔곶',35.79,-5.93],
 ['상비센트곶',37.02,-8.99],['호카곶',38.78,-9.5],['테이데산(테네리페)',28.27,-16.64],['보자도르곶',26.13,-14.50],['메르케르 등대섬',43.04,9.85]
];
// 암초 해역: 해도에 제대로 없고, 가까이 가야 보인다 (밀도 0~1)
const REEFS=[
 {n:'스케르키 여울',lat0:37.7,lat1:37.95,lon0:10.85,lon1:11.25,d:.35},
 {n:'케르케나 여울',lat0:34.4,lat1:35.0,lon0:10.9,lon1:11.6,d:.2},
 {n:'가베스만 여울',lat0:33.4,lat1:34.3,lon0:10.2,lon1:11.0,d:.1},
 {n:'큰 시르트 여울',lat0:30.3,lat1:31.2,lon0:16.0,lon1:20.0,d:.05},
 {n:'나일 하구 여울',lat0:31.3,lat1:31.6,lon0:30.0,lon1:32.2,d:.08},
 {n:'보자도르 앞 여울',lat0:25.9,lat1:26.5,lon0:-15.2,lon1:-14.4,d:.3}
];
// 해류 (경도·위도 상자, 하루에 밀리는 거리: 칸 단위, x=동쪽 y=남쪽)
const CURRENTS=[
 {n:'지브롤터 해협 해류',lat0:35.7,lat1:36.3,lon0:-6.5,lon1:-4.6,v:[.9,0]},
 {n:'알제리 해류',lat0:35.4,lat1:37.3,lon0:-1.5,lon1:8.5,v:[.35,0]},
 {n:'카나리아 해류',lat0:25,lat1:35,lon0:-19,lon1:-9.5,v:[-.15,.55]},
 {n:'포르투갈 해류',lat0:37,lat1:44,lon0:-13,lon1:-9.6,v:[0,.3]},
 {n:'다르다넬스 해류',lat0:39.9,lat1:40.5,lon0:26.0,lon1:26.8,v:[-.12,.12]},
 {n:'보스포루스 해류',lat0:40.95,lat1:41.3,lon0:28.9,lon1:29.2,v:[0,.2]},
 {n:'리구리아 해류',lat0:43.3,lat1:44.4,lon0:7.3,lon1:10.0,v:[-.25,0]},
 {n:'레반트 해류',lat0:31.0,lat1:32.4,lon0:26.0,lon1:34.0,v:[.3,0]},
 {n:'레반트 해류',lat0:32.4,lat1:36.6,lon0:34.2,lon1:36.2,v:[0,-.3]}
];
// 수로 안내인 해역 (앞에 있는 것이 먼저 잡힌다. bx는 여러 상자로 된 해역)
const PILOTZ=[
 {id:'mar',n:'마르마라해·해협',lat0:39.9,lat1:41.3,lon0:26.0,lon1:30.0},
 {id:'bsw',n:'흑해 서부',lat0:41.0,lat1:47.0,lon0:27.3,lon1:33.5},
 {id:'bse',n:'흑해 동부',lat0:40.6,lat1:47.0,lon0:33.5,lon1:42.0},
 {id:'adn',n:'베네치아만',lat0:43.4,lat1:46.0,lon0:12.0,lon1:15.5},
 {id:'ads',n:'아드리아해 남부',lat0:40.0,lat1:43.4,lon0:12.5,lon1:20.0,bx:[[41.9,43.4,13.0,20.0],[40.0,41.9,16.0,20.0]]}, // 티레니아 쪽(나폴리·가에타)을 빼려고 두 상자로
 {id:'lig',n:'리구리아해',lat0:43.2,lat1:44.6,lon0:6.6,lon1:10.2},
 {id:'tos',n:'토스카나 앞바다·엘바',lat0:41.8,lat1:43.6,lon0:9.6,lon1:12.6},
 {id:'cor',n:'코르시카·보니파치오',lat0:40.9,lat1:43.2,lon0:8.0,lon1:9.6},
 {id:'lyo',n:'리옹만',lat0:41.8,lat1:43.7,lon0:2.8,lon1:6.6},
 {id:'cat',n:'카탈루냐·발렌시아 연안',lat0:38.6,lat1:42.5,lon0:-1.0,lon1:2.8},
 {id:'bal',n:'발레아레스해',lat0:38.0,lat1:41.8,lon0:1.0,lon1:4.8},
 {id:'wmed',n:'서지중해 한가운데',lat0:37.5,lat1:41.8,lon0:4.8,lon1:8.0},
 {id:'sar',n:'사르데냐 바다',lat0:38.3,lat1:40.9,lon0:7.5,lon1:9.9},
 {id:'tyn',n:'티레니아해',lat0:38.0,lat1:41.8,lon0:9.9,lon1:16.5},
 {id:'sic',n:'시칠리아 해협·몰타',lat0:35.3,lat1:38.3,lon0:10.4,lon1:15.6},
 {id:'tun',n:'튀니스·본곶',lat0:36.0,lat1:38.3,lon0:7.0,lon1:10.4},
 {id:'mor',n:'모레아·키티라',lat0:35.8,lat1:38.5,lon0:20.5,lon1:23.5},
 {id:'ion',n:'이오니아해',lat0:35.3,lat1:40.5,lon0:15.6,lon1:20.5},
 {id:'aeg',n:'에게해',lat0:35.8,lat1:41.0,lon0:22.5,lon1:27.5},
 {id:'cre',n:'크레타 바다',lat0:34.0,lat1:35.8,lon0:22.5,lon1:27.5},
 {id:'dod',n:'로도스·소아시아 남안',lat0:35.8,lat1:37.6,lon0:27.5,lon1:32.0},
 {id:'cyp',n:'키프로스 바다',lat0:34.0,lat1:36.8,lon0:32.0,lon1:34.5},
 {id:'lev',n:'레반트 연안',lat0:31.0,lat1:37.0,lon0:34.5,lon1:36.6},
 {id:'egy',n:'이집트 앞바다',lat0:30.5,lat1:34.0,lon0:25.0,lon1:34.5},
 {id:'lib',n:'리비아해',lat0:30.0,lat1:35.3,lon0:15.0,lon1:25.0},
 {id:'syr',n:'가베스·트리폴리 바다',lat0:30.0,lat1:35.3,lon0:10.0,lon1:15.0},
 {id:'gib',n:'지브롤터 해협',lat0:35.6,lat1:36.3,lon0:-6.2,lon1:-5.2},
 {id:'alb',n:'알보란해',lat0:35.0,lat1:37.0,lon0:-5.2,lon1:-1.0},
 {id:'alg',n:'알제 바다',lat0:35.0,lat1:38.0,lon0:-1.0,lon1:7.0},
 {id:'cdz',n:'카디스만',lat0:35.8,lat1:37.5,lon0:-9.2,lon1:-6.2},
 {id:'por',n:'포르투갈 앞바다',lat0:37.5,lat1:44.0,lon0:-12.0,lon1:-8.5},
 {id:'mad',n:'마데이라 바다',lat0:31.0,lat1:34.5,lon0:-19.0,lon1:-14.5},
 {id:'mca',n:'모로코 대서양 연안',lat0:29.0,lat1:35.8,lon0:-14.5,lon1:-5.5},
 {id:'can',n:'카나리아 바다',lat0:27.2,lat1:29.8,lon0:-19.0,lon1:-12.0},
 {id:'boj',n:'보자도르 너머',lat0:25.0,lat1:27.2,lon0:-19.0,lon1:-12.0},
 {id:'atl',n:'대서양 먼바다',lat0:25.0,lat1:47.0,lon0:-19.0,lon1:-6.0}
];
// 그 항구 주점 사람들이 아는 바다 (앞쪽일수록 흔하다)
const PORT_PILOTS={livorno:['tos','lig','tyn','cor'],genoa:['lig','cor','lyo','tyn','wmed'],venice:['adn','ads','ion','aeg','cre'],naples:['tyn','sic'],palermo:['sic','tyn','tun'],messina:['ion','sic','tyn'],
  cagliari:['sar','wmed','tun'],ancona:['adn','ads'],ragusa:['ads','adn','ion'],bari:['ads','ion'],candia:['cre','aeg','lib','egy'],modon:['mor','ion','cre'],chios:['aeg','mar','dod'],
  constantinople:['mar','bsw','aeg'],caffa:['bsw','bse'],trebizond:['bse','bsw'],rhodes:['dod','cyp','egy','cre'],famagusta:['cyp','lev','egy'],beirut:['lev','cyp'],alexandria:['egy','lev','lib'],
  tunis:['tun','sic','syr'],tripoli:['syr','lib'],bejaia:['alg','tun'],oran:['alg','alb'],ceuta:['gib','alb','mca'],malaga:['alb','gib'],valencia:['cat','bal'],barcelona:['cat','lyo','bal'],
  palma:['bal','cat','wmed','alg'],marseille:['lyo','lig'],seville:['cdz','gib','mca'],lisbon:['por','cdz','mad'],lagos:['cdz','mca','mad','can'],lanzarote:['can','boj','mca'],
  savona:['lig'],gaeta:['tyn'],trapani:['sic','tun'],alghero:['sar','wmed'],negroponte:['aeg'],gallipoli:['mar','aeg'],sinope:['bse','bsw'],varna:['bsw'],damietta:['egy'],jaffa:['lev'],
  algiers:['alg','bal'],almeria:['alb'],ibiza:['bal'],aiguesmortes:['lyo'],cadiz:['cdz','gib']};
// 노련한 뱃사람이 아는 큰 항로
const SEA_ROUTES=[['tos','tyn','sic','ion','cre','egy'],['adn','ads','ion','mor','cre','egy'],['adn','ads','ion','mor','aeg','mar','bsw'],['lig','cor','sar','tun'],['lig','lyo','cat','bal','alb','gib','cdz'],
  ['lev','cyp','dod','aeg'],['bsw','bse'],['cdz','por'],['cdz','mca','can'],['tyn','sic','syr','lib','egy']];
// 시작할 때 해도의 정확도 (0=모름 1=정확). 위에서부터 먼저 맞는 칸을 쓴다
const CHARTQ=[
 {lat0:42.3,lat1:44.6,lon0:7.5,lon1:11.5,q:.66},   // 토스카나·리구리아
 {lat0:40.5,lat1:43.5,lon0:7.8,lon1:12.8,q:.6},    // 코르시카·사르데냐 북부·라치오
 {lat0:42.3,lat1:44.0,lon0:2.8,lon1:7.8,q:.56},    // 프로방스·리옹만
 {lat0:36.4,lat1:42.5,lon0:7.5,lon1:16.5,q:.52},   // 티레니아·시칠리아
 {lat0:37.5,lat1:42.5,lon0:-1.2,lon1:4.8,q:.48},   // 카탈루냐·발레아레스
 {lat0:39.0,lat1:46.0,lon0:12.0,lon1:20.0,q:.48},  // 아드리아
 {lat0:34.0,lat1:41.3,lon0:16.5,lon1:30.0,q:.44},  // 이오니아·에게·크레타
 {lat0:30.5,lat1:37.5,lon0:29.5,lon1:37.0,q:.38},  // 레반트·이집트·키프로스
 {lat0:34.5,lat1:37.5,lon0:-6.2,lon1:11.5,q:.38},  // 북아프리카·알보란
 {lat0:40.5,lat1:47.0,lon0:27.0,lon1:42.0,q:.42},  // 흑해 (제노바 해도가 꽤 정확하다)
 {lat0:30.0,lat1:35.0,lon0:10.0,lon1:30.0,q:.26},  // 리비아 해안·시르트
 {lat0:35.8,lat1:44.0,lon0:-12.0,lon1:-6.0,q:.32}, // 이베리아 대서양 연안
 {lat0:29.5,lat1:35.8,lon0:-12.0,lon1:-5.5,q:.14}, // 모로코 대서양 연안
 {lat0:31.5,lat1:34.0,lon0:-18.5,lon1:-15.0,q:.08},// 마데이라
 {lat0:27.2,lat1:29.8,lon0:-18.5,lon1:-12.5,q:.06},// 카나리아
 {lat0:25.0,lat1:27.2,lon0:-19.0,lon1:-12.0,q:0},  // 보자도르 너머
 {lat0:25.0,lat1:47.0,lon0:-19.0,lon1:-12.0,q:0},  // 대서양 먼바다
 {lat0:25.0,lat1:47.0,lon0:-19.0,lon1:42.0,q:.3}
];
// 처음부터 잘 아는 뱃길: 리보르노 → 제노바 → 마르세유 → 바르셀로나 (스승을 따라 다니던 길)
const FATHER_ROUTE=[[43.55,10.3],[43.9,9.9],[44.3,8.9],[43.95,8.1],[43.6,7.2],[43.2,5.4],[42.7,3.5],[41.4,2.3]];
