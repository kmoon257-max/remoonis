// 지중해 판 지도 자료 생성: 위도 38도 기준으로 경도 칸 폭을 넓혀 칸이 대략 정사각형(약 27.75km)이 되게 한다
import fs from 'fs';
import {feature} from 'topojson-client';
const NM = process.argv[2]; // node_modules 경로
const OUT = process.argv[3];
const topo = JSON.parse(fs.readFileSync(NM + '/world-atlas/land-10m.json'));
const land = feature(topo, topo.objects.land);
const LAT0 = 25, LAT1 = 47, LON0 = -19, R = 0.25, PHI = 38;
const RX = +(R / Math.cos(PHI * Math.PI / 180)).toFixed(5);
const W = Math.round((42 - LON0) / RX / 5) * 5, H = Math.round((LAT1 - LAT0) / R);
const LON1 = LON0 + W * RX;
const FR = R / 5, FRX = RX / 5, FW = W * 5, FH = H * 5;
const polys = [];
for (const f of land.features) { const g = f.geometry; for (const p of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)) polys.push(p); }
const grid = new Uint8Array(FW * FH);
for (const poly of polys) {
  let mnx = 999, mxx = -999, mny = 999, mxy = -999;
  for (const [x, y] of poly[0]) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
  if (mxx < LON0 || mnx > LON1 || mxy < LAT0 || mny > LAT1) continue;
  const r0 = Math.max(0, Math.floor((LAT1 - mxy) / FR)), r1 = Math.min(FH - 1, Math.ceil((LAT1 - mny) / FR));
  for (let r = r0; r <= r1; r++) {
    const lat = LAT1 - (r + 0.5) * FR; const xs = [];
    for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > lat) !== (yj > lat)) xs.push(xi + (lat - yi) / (yj - yi) * (xj - xi));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - LON0) / FRX - 0.5)), c1 = Math.min(FW - 1, Math.floor((xs[k + 1] - LON0) / FRX - 0.5));
      for (let c = c0; c <= c1; c++) grid[r * FW + c] ^= 1;
    }
  }
}
const rle = a => { const r = []; let cur = 0, n = 0; for (const v of a) { if (v === cur) n++; else { r.push(n); cur = v; n = 1; } } r.push(n); return r.map(x => x.toString(36)).join(','); };
const coarse = new Uint8Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0; for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < 5; dx++) n += grid[(y * 5 + dy) * FW + x * 5 + dx]; coarse[y * W + x] = n >= 13 ? 1 : 0; }
fs.writeFileSync(OUT + '/land.json', JSON.stringify({W, H, LON0, LAT1, R, RX, rle: rle(coarse)}));
fs.writeFileSync(OUT + '/fine.json', JSON.stringify({FW, FH, FR, rle: rle(grid)}));
// 해안선 벡터
const Q = 0.003, QX = +(Q / Math.cos(PHI * Math.PI / 180)).toFixed(6), TOL = 0.0035;
function dp(pts, tol) { if (pts.length < 4) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b]; const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } } return pts.filter((_, i) => keep[i]); }
const rings = [];
for (const poly of polys) for (const ring of poly) {
  let mnx = 999, mxx = -999, mny = 999, mxy = -999;
  for (const [x, y] of ring) { mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
  if (mxx < LON0 - .5 || mnx > LON1 + .5 || mxy < LAT0 - .5 || mny > LAT1 + .5) continue;
  if ((mxx - mnx) < 0.012 && (mxy - mny) < 0.012) continue;
  const r = dp(ring.slice(0, -1), TOL); if (r.length < 3) continue;
  const q = r.map(([x, y]) => [Math.round((x - LON0) / QX), Math.round((LAT1 - y) / Q)]);
  const qq = q.filter((p, i) => i === 0 || p[0] !== q[i - 1][0] || p[1] !== q[i - 1][1]);
  if (qq.length >= 3) rings.push(qq);
}
const out = rings.map(r => { let s = r[0][0].toString(36) + ',' + r[0][1].toString(36); for (let i = 1; i < r.length; i++) s += ',' + (r[i][0] - r[i - 1][0]).toString(36) + ',' + (r[i][1] - r[i - 1][1]).toString(36); return s; }).join(';');
fs.writeFileSync(OUT + '/coast.json', JSON.stringify({Q, QX, LON0, LAT1, d: out}));
let pv = ''; for (let y = 0; y < H; y += 2) { for (let x = 0; x < W; x++) pv += coarse[y * W + x] ? '#' : '.'; pv += '\n'; }
fs.writeFileSync(OUT + '/preview.txt', pv);
console.log({W, H, RX, LON1, FW, FH, rings: rings.length, coast: fs.statSync(OUT + '/coast.json').size, fine: fs.statSync(OUT + '/fine.json').size});
