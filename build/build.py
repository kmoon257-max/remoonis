# 사용법: 저장소 맨 위 폴더에서  python3 build/build.py
# 결과: 저장소 맨 위의 index.html (글꼴·지형 자료·코드를 모두 넣은 한 파일). 그림은 pics/ 폴더에서 따로 불러온다
import base64, os
B = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(B)
S = os.path.join(ROOT, 'src')
rd = lambda p: open(p, encoding='utf-8').read()
font = base64.b64encode(open(os.path.join(B, 'Galmuri11.woff2'), 'rb').read()).decode()
js = '\n'.join(rd(os.path.join(S, f)) for f in ['data.js', 'art.js', 'game.js'])
h = (rd(os.path.join(S, 'shell.html'))
     .replace('%%FONT%%', font)
     .replace('%%LAND%%', rd(os.path.join(B, 'land.json')))
     .replace('%%FINE%%', rd(os.path.join(B, 'fine.json')))
     .replace('%%COAST%%', rd(os.path.join(B, 'coast.json')))
     .replace('%%JS%%', js))
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(h)
print('index.html', len(h), 'bytes')
