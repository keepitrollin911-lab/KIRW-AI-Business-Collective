"""Run with Playwright installed against a local test server, never production."""
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
BASE='http://127.0.0.1:8765'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for width,height in [(412,915),(1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
        errors=[];writes=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            u=urlparse(r.request.url)
            if r.request.method not in ('GET','HEAD'): writes.append(u.path)
            if u.hostname!='127.0.0.1': return r.abort()
            if u.path=='/api/status': return r.fulfill(json={'ok':True,'externalAiCallsAllowed':False,'dailyAiBudgetUsd':0})
            if u.path.startswith('/api/automation/'): return r.fulfill(status=401,json={'error':'fixture owner locked'})
            return r.continue_()
        page.route('**/*',route)
        page.goto(BASE+'/matrix-quantum-v3/',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
        for f in ('three.module.js','three.core.js','gsap.min.js','echarts.min.js'):
            assert page.request.get(BASE+'/quantum-assets/'+f).ok
        assert page.request.get(BASE+'/quantum-assets/package.json').status==404
        page.locator('#graphicsStart').click()
        page.wait_for_function("document.querySelector('#graphicsStatus').textContent.includes('3D active')",timeout=30000)
        assert page.locator('#graphicsViewport canvas').count()==1
        page.wait_for_function("document.querySelector('#graphicsAssetStatus').textContent.includes('Blender mesh loaded')",timeout=15000)
        page.locator('#graphicsLab').screenshot(path=f'/tmp/quantum-model/preview-{width}x{height}.png',animations='disabled')
        assert page.locator('#holoOwner').inner_text()==page.locator('#reactorOwner').inner_text()
        assert page.locator('#holoExternal').inner_text()==page.locator('#reactorExternal').inner_text()
        page.locator('#graphicsLight').select_option('blue')
        page.locator('#graphicsZoomIn').click()
        assert page.locator('#graphicsZoom').input_value()=='21'
        page.locator('.graphics-profiles summary').click()
        page.locator('#graphicsProfileSave').click()
        assert 'saved on this device' in page.locator('#graphicsProfileStatus').inner_text()
        page.locator('#graphicsLight').select_option('amber')
        page.locator('#graphicsProfileLoad').click()
        assert page.locator('#graphicsLight').input_value()=='blue'
        page.locator('#graphicsProfileReset').click()
        assert page.locator('#graphicsZoom').input_value()=='23'
        page.evaluate("() => { window.originalSetItem=Storage.prototype.setItem; Storage.prototype.setItem=function(){throw new Error('fixture quota')}; }")
        page.locator('#graphicsProfileSave').click()
        assert 'Not saved' in page.locator('#graphicsProfileStatus').inner_text()
        page.evaluate("() => { Storage.prototype.setItem=window.originalSetItem; delete window.originalSetItem; }")
        page.locator('#graphicsProfileLoad').click()
        assert page.locator('#graphicsZoom').input_value()=='21'
        page.locator('#graphicsProfileReset').click()
        page.locator('.graphics-profiles summary').click()
        page.locator('#graphicsFocus').click()
        assert page.locator('#graphicsFocus').get_attribute('aria-pressed')=='true'
        page.locator('#graphicsFocus').click()
        assert page.locator('#graphicsFocus').get_attribute('aria-pressed')=='false'
        assert page.locator('#graphicsInspect option').count()>1
        page.locator('#graphicsInspect').select_option(index=1)
        page.locator('#graphicsInspectOpen').click()
        assert page.locator('#detailDialog').is_visible()
        assert page.locator('#divisionRun').is_hidden()
        page.locator('#detailDialog [data-close="detailDialog"]').click()
        canvas=page.locator('#graphicsViewport canvas')
        canvas.scroll_into_view_if_needed()
        bounds=canvas.bounding_box()
        page.mouse.move(bounds['x']+bounds['width']*.3,bounds['y']+bounds['height']*.5)
        page.mouse.down()
        page.mouse.move(bounds['x']+bounds['width']*.6,bounds['y']+bounds['height']*.5,steps=6)
        page.mouse.up()
        assert page.locator('#graphicsRotate').input_value()!='0'
        page.locator('#graphicsRotate').fill('45')
        page.locator('#graphicsReset').click()
        assert page.locator('#graphicsRotate').input_value()=='0'
        assert page.locator('#go').is_disabled()
        page.locator('#graphicsStart').click()
        assert page.locator('#graphicsViewport canvas').count()==0
        page.route('**/models/master-processor.json',lambda route:route.fulfill(status=404,body='not found'))
        page.locator('#graphicsBattery').check()
        page.locator('#graphicsStart').click()
        page.wait_for_function("document.querySelector('#graphicsStatus').textContent.includes('3D active') && document.querySelector('#graphicsAssetStatus').textContent.includes('procedural fallback')")
        assert 'Mobile' in page.locator('#graphicsStatus').inner_text()
        assert page.locator('#graphicsViewport canvas').count()==1
        page.locator('#graphicsStart').click()
        assert page.locator('#graphicsViewport canvas').count()==0
        page.locator('#graphicsChartToggle').click()
        page.wait_for_function("document.querySelector('#graphicsChartStatus').textContent.includes('No retained')")
        assert page.locator('#graphicsChart').is_hidden()
        page.evaluate('''() => {document.querySelector('#revenueChart').innerHTML='<svg class="revenue-plot" data-currency="USD"><rect class="revenue-bar" data-date="2026-12-01" data-minor="1200"/></svg>'}''')
        page.wait_for_function("document.querySelector('#graphicsChartStatus').textContent.startsWith('USD')")
        assert page.locator('#graphicsChart canvas').count()>=1
        page.locator('#graphicsChartStyle').select_option('line')
        assert page.evaluate("echarts.getInstanceByDom(document.querySelector('#graphicsChart')).getOption().series[0].type")=='line'
        assert page.evaluate("echarts.getInstanceByDom(document.querySelector('#graphicsChart')).getOption().series[0].data[0]")==1200
        page.evaluate("document.querySelector('#revenueChart').replaceChildren()")
        page.wait_for_function("document.querySelector('#graphicsChartStatus').textContent.includes('No retained')")
        assert page.locator('#graphicsChart').is_hidden()
        page.locator('#graphicsChartToggle').click()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not writes,writes
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
        page.locator('.graphics-profiles summary').click()
        page.locator('#graphicsProfileLoad').click()
        assert page.locator('#graphicsLight').input_value()=='blue'
        assert page.locator('#graphicsZoom').input_value()=='21'
        assert page.locator('#graphicsViewport canvas').count()==0
        assert page.locator('#go').is_disabled()
        assert not writes,writes
        assert not errors,errors
        print(f'PASS {width}x{height} Blender mesh, fallback, WebGL, camera, visual profiles, battery mode, chart and locked controls')
        page.close()
    browser.close()
