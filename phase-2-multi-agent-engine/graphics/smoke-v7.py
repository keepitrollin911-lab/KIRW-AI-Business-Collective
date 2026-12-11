from pathlib import Path
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:8765/matrix-quantum-v7/'
OUT=Path('/tmp/quantum-v7');OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    for name,width,height in [('galaxy-s20-landscape',915,412),('compact-landscape',740,360),('desktop',1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1,is_mobile=name!='desktop',has_touch=name!='desktop')
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        response=page.goto(BASE,wait_until='networkidle')
        assert response and response.status==200,(name,response.status if response else None)
        assert page.locator('.bubble.stream').count()==18
        assert page.locator('.bubble.ai').count()==9
        assert page.locator('#platformGrid button').count()==24
        assert page.locator('#go').is_disabled()
        assert not page.locator('.rotate').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),name+' horizontal overflow'
        assert page.evaluate('document.documentElement.scrollHeight <= innerHeight + 1'),name+' vertical overflow'
        page.locator('.bubble.ai').first.click(force=True)
        assert page.locator('#detail').is_visible()
        page.locator('#closeDetail').click()
        assert page.locator('#detail').is_hidden()
        page.screenshot(path=str(OUT/(name+'.png')),full_page=True)
        assert not errors,(name,errors)
        page.close()
    page=browser.new_page(viewport={'width':412,'height':915},is_mobile=True,has_touch=True)
    page.goto(BASE,wait_until='networkidle')
    assert page.locator('.rotate').is_visible()
    page.screenshot(path=str(OUT/'portrait-rotate-prompt.png'))
    browser.close()
print('Quantum V7 browser smoke passed: 3 landscape sizes, portrait fallback, click details, no overflow, no page errors')
