import sys, asyncio
from playwright.async_api import async_playwright

MOCK = sys.argv[1]; OUT = sys.argv[2]; FONTS = sys.argv[3]

HIDE = "#bar{display:none!important}#stage{inset:0!important}.note{display:none!important}"
# 화면 글자를 모두 같은 비율로 줄이는 공통 규칙 (상자 크기는 그대로)
def shrink(px, title, family):
    return (f".scr{{font-size:{px}px!important;font-family:{family}!important}}"
            ".scr *{font-size:inherit!important;font-family:inherit!important}"
            f".scr [style*='font-size:24px']{{font-size:{title}px!important}}")

VARIANTS = {
    # 1: 지금 시안 그대로 — 갈무리11 12px, 도트 하나 = 화면 3픽셀
    'font_1_dot3': '',
    # 2: 갈무리11을 도트 하나 = 화면 2픽셀로 (640 모눈에서는 7.33px)
    'font_2_dot2': shrink(22/3, 16, 'G'),
    # 3: 매끈한 바탕체 (고운바탕), 화면 기준 24px
    'font_3_batang': f"@font-face{{font-family:B;src:url({FONTS}/gowun-batang/files/gowun-batang-korean-400-normal.woff2)}}" + shrink(8, 16, 'B'),
    # 4: 매끈한 돋움체 (본고딕), 화면 기준 22px
    'font_4_gothic': f"@font-face{{font-family:N;src:url({FONTS}/noto-sans-kr/files/noto-sans-kr-korean-400-normal.woff2)}}" + shrink(22/3, 16, 'N'),
}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        for name, css in VARIANTS.items():
            await pg.goto('file://' + MOCK + '#a')
            await pg.add_style_tag(content=HIDE + css + ".scr{-webkit-font-smoothing:auto!important}" * (name in ('font_3_batang', 'font_4_gothic')))
            await pg.evaluate("document.fonts.ready")
            await pg.wait_for_timeout(400)
            await pg.evaluate("document.querySelectorAll('.scr').forEach(s=>s.style.transform='scale(3)')")
            await pg.wait_for_timeout(300)
            await pg.screenshot(path=f"{OUT}/{name}.png")
        await b.close()

asyncio.run(main())
