"""Fixture-only V5 appearance and authorization checks."""
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
from pathlib import Path
BASE='http://127.0.0.1:8765'
Path('/tmp/quantum-v5').mkdir(exist_ok=True)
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
  page.goto(BASE+'/matrix-quantum-v5/',wait_until='domcontentloaded')
  page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
  assert page.locator('#go').count()==1 and page.locator('#go').is_disabled()
  assert page.locator('#networkFallback').get_attribute('open') is not None
  page.locator('#graphicsStart').click()
  page.wait_for_function("document.querySelector('#graphicsStatus').textContent.includes('3D active')",timeout=30000)
  page.wait_for_function("document.querySelector('#graphicsAssetStatus').textContent.includes('Blender mesh loaded')",timeout=15000)
  assert page.locator('#graphicsViewport canvas').count()==1
  assert page.locator('#networkFallback').get_attribute('open') is None
  assert page.locator('#cinemaBoot').is_hidden()
  page.locator('#cinemaFocus').click()
  assert page.locator('body').get_attribute('data-cinema-focus')=='true'
  page.locator('#cinemaFocus').click()
  assert page.locator('body').get_attribute('data-cinema-focus')=='false'
  page.locator('#graphicsViewport').screenshot(path=f'/tmp/quantum-v5/scene-{width}x{height}.png',animations='disabled')
  page.evaluate('window.scrollTo(0,0)')
  page.wait_for_function('window.scrollY===0')
  page.screenshot(path=f'/tmp/quantum-v5/cockpit-{width}x{height}.png',animations='disabled')
  assert page.locator('#graphicsTitle').is_visible()
  page.locator('#cinematicOptics summary').click()
  page.locator('#graphicsLight').select_option('blue')
  page.locator('#graphicsInspect').select_option(index=1)
  page.locator('#graphicsInspectOpen').click()
  assert page.locator('#detailDialog').is_visible() and page.locator('#divisionRun').is_hidden()
  page.locator('#detailDialog [data-close="detailDialog"]').click()
  page.locator('#graphicsZoomIn').click()
  assert page.locator('#graphicsZoom').input_value()=='21'
  page.locator('#graphicsStart').click()
  assert page.locator('#graphicsViewport canvas').count()==0
  assert page.locator('#networkFallback').get_attribute('open') is not None
  assert page.locator('#network .node').count()==15
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert page.locator('#go').is_disabled()
  assert not writes,writes
  assert not errors,errors
  print(f'PASS V5 {width}x{height}: physical scene, original GO, local fallback and read-only inspection')
  page.close()
 browser.close()
