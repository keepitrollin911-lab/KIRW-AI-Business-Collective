"""Quantum V6 fixture-only browser smoke. No external connections or account actions."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE='http://127.0.0.1:8765'
OUT=Path('/tmp/quantum-v6')
OUT.mkdir(parents=True,exist_ok=True)

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for width,height in [(412,915),(1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
        errors=[]
        writes=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        def guard(route):
            u=urlparse(route.request.url)
            if route.request.method not in ('GET','HEAD'):
                writes.append((route.request.method,u.path))
                return route.abort()
            if u.hostname!='127.0.0.1':
                return route.abort()
            return route.continue_()
        page.route('**/*',guard)
        page.goto(BASE+'/matrix-quantum-v6/',wait_until='networkidle')
        page.locator('#nodes .node.revenue').first.wait_for()
        assert page.locator('#nodes .node.revenue').count()==18
        assert page.locator('#nodes .node.platform').count()==54
        assert page.locator('#go').is_disabled()
        assert 'DEMO / READ-ONLY PREVIEW' in page.locator('.banner').inner_text()
        assert page.locator('#status').inner_text().startswith('18 / 18')
        page.screenshot(path=str(OUT/f'revenue-{width}x{height}.png'),animations='disabled',full_page=True)
        page.locator('#nodes .node.revenue').first.click()
        assert page.locator('#selection h2').count()==1
        assert page.locator('#selection li').count()==3
        before=page.locator('#zoomReadout').input_value()
        page.locator('#zoomIn').click()
        after=page.locator('#zoomReadout').input_value()
        assert before!=after
        page.locator('#search').fill('Payhip')
        assert page.locator('#nodes .revenue:visible').count()==1
        page.locator('#group').select_option('Recurring')
        assert page.locator('#nodes .revenue:visible').count()==0
        page.locator('#center').click()
        assert page.locator('#nodes .revenue:visible').count()==18
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not writes,writes
        assert not errors,errors
        print(f'PASS V6 {width}x{height}: {18} revenue bubbles, {54} platforms, filtering, read-only, mobile layout')
        page.close()
    browser.close()
