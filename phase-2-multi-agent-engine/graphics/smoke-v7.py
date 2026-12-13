from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE='http://127.0.0.1:8765/matrix-quantum-v7/'
OUT=Path('/tmp/quantum-v7');OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    for name,width,height in [('galaxy-s20-landscape',915,412),('compact-landscape',740,360),('desktop',1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1,is_mobile=name!='desktop',has_touch=name!='desktop')
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        response=page.goto(BASE,wait_until='networkidle')
        assert response and response.status==200,(name,response.status if response else None)
        overview=page.request.get('http://127.0.0.1:8765/api/cockpit/overview')
        assert overview.ok and overview.json()['freeOnly'] is True,name+' backend overview'
        assert overview.json()['externalAiCallsAllowed'] is False
        page.wait_for_function("document.getElementById('liveEngineState')?.textContent==='ONLINE · LOCAL'",timeout=10000)
        assert page.locator('#registeredAgents').inner_text().isdigit()
        assert page.locator('.bubble').count()==24,(name,page.locator('.bubble').count())
        assert page.locator('#platformGrid button').count()==30
        assert page.locator('#go').is_enabled()
        assert page.locator('.crown-svg').is_visible()
        assert not page.locator('.rotate').is_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),name+' horizontal overflow'
        assert page.evaluate('document.documentElement.scrollHeight <= innerHeight + 1'),name+' vertical overflow'
        page.locator('.bubble').first.click(force=True)
        assert page.locator('#detail').is_visible()
        assert page.locator('#detailWorkspace').is_visible()
        assert page.locator('#detailWorkspace').get_attribute('href')=='/automation/'
        page.locator('#closeDetail').click()
        assert page.locator('#detail').is_hidden()
        page.locator('#platformNext').click()
        assert page.locator('#platformGrid button').count()==15
        page.locator('#platformPrev').click()
        assert page.locator('#platformGrid button').count()==30
        page.locator('#settingsTop').click()
        mode='Performance' if name!='desktop' else 'Balanced'
        assert page.get_by_role('button',name=mode,exact=True).get_attribute('aria-pressed')=='true'
        page.get_by_role('button',name='Ultra',exact=True).click()
        page.reload(wait_until='networkidle')
        page.locator('#settingsTop').click()
        assert page.get_by_role('button',name='Ultra',exact=True).get_attribute('aria-pressed')=='true'
        page.locator('#closeDetail').click()
        page.emulate_media(reduced_motion='reduce')
        page.reload(wait_until='networkidle')
        expect(page.locator('#fxToggle')).to_have_text('FX: OFF')
        page.emulate_media(reduced_motion='no-preference')
        page.reload(wait_until='networkidle')
        expect(page.locator('#fxToggle')).to_have_text('FX: ON')
        requests=[]
        watch=lambda request: requests.append((request.method, request.url))
        page.on('request',watch)
        before=page.evaluate("JSON.stringify(localStorage)")
        page.locator('#go').click(force=True)
        assert page.locator('#goModal').is_visible()
        page.locator('#goDryRun').click()
        assert 'No jobs started' in page.locator('#goResult').inner_text()
        page.locator('#goDismiss').click()
        assert page.locator('#goModal').is_hidden()
        page.remove_listener('request',watch)
        assert not requests,(name,requests)
        assert page.evaluate("JSON.stringify(localStorage)")==before
        page.screenshot(path=str(OUT/(name+'.png')),full_page=True,animations='disabled')
        assert not errors,(name,errors)
        page.close()
    page=browser.new_page(viewport={'width':412,'height':915},is_mobile=True,has_touch=True)
    page.goto(BASE,wait_until='networkidle')
    assert page.locator('.rotate').is_visible()
    page.screenshot(path=str(OUT/'portrait-rotate-prompt.png'))
    browser.close()
print('KIRW V7 cinematic smoke: crown, 24 revenue orbs, 45 paginated accounts, GO safety, all screen sizes PASSED')
