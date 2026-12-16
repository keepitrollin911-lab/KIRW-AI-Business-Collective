from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ORIGIN='https://127.0.0.1:8766'
BASE=ORIGIN+'/matrix-quantum-v7/'
OUT=Path('/tmp/quantum-v7');OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    for name,width,height in [('galaxy-s20-landscape',915,412),('compact-landscape',740,360),('desktop',1440,900)]:
        page=browser.new_page(ignore_https_errors=True,viewport={'width':width,'height':height},device_scale_factor=1,is_mobile=name!='desktop',has_touch=name!='desktop')
        page.add_init_script("""(() => {
            const request = window.requestAnimationFrame.bind(window);
            const cancel = window.cancelAnimationFrame.bind(window);
            const pending = new Set();
            let draws = 0, peak = 0;
            window.requestAnimationFrame = callback => {
                if (callback.name !== 'frame') return request(callback);
                const id = request(time => { pending.delete(id); callback(time); });
                pending.add(id);
                peak = Math.max(peak, pending.size);
                return id;
            };
            window.cancelAnimationFrame = id => { pending.delete(id); cancel(id); };
            const fill = CanvasRenderingContext2D.prototype.fillText;
            CanvasRenderingContext2D.prototype.fillText = function(...args) {
                if (this.canvas.id === 'matrixRain') draws++;
                return fill.apply(this, args);
            };
            // Native media emulation is checked at startup below. Inject a change
            // event for the live lifecycle path because old headless Chromium
            // does not consistently notify existing MediaQueryList listeners.
            const nativeMatchMedia = window.matchMedia.bind(window);
            const motionQueries = new Set();
            const nativeMatches = Object.getOwnPropertyDescriptor(MediaQueryList.prototype, 'matches').get;
            let reducedMotion;
            window.matchMedia = query => {
                const list = nativeMatchMedia(query);
                if (query === '(prefers-reduced-motion: reduce)') {
                    Object.defineProperty(list, 'matches', {
                        get: () => reducedMotion ?? nativeMatches.call(list)
                    });
                    motionQueries.add(list);
                }
                return list;
            };
            window.testReducedMotion = enabled => {
                reducedMotion = enabled;
                for (const list of motionQueries) {
                    list.dispatchEvent(new MediaQueryListEvent('change', {
                        matches: enabled, media: list.media
                    }));
                }
            };
            window.rainProbe = () => ({pending: pending.size, draws, peak});
            window.testVisibility = hidden => {
                Object.defineProperty(document, 'hidden', {configurable: true, get: () => hidden});
                document.dispatchEvent(new Event('visibilitychange'));
            };
        })();""")
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        response=page.goto(BASE,wait_until='networkidle')
        assert response and response.status==200,(name,response.status if response else None)
        overview=page.request.get(ORIGIN+'/api/cockpit/overview')
        assert overview.ok and overview.json()['freeOnly'] is True,name+' backend overview'
        assert overview.json()['externalAiCallsAllowed'] is False
        page.wait_for_function("document.getElementById('liveEngineState')?.textContent==='ONLINE · LOCAL'",timeout=10000)
        assert page.locator('#registeredAgents').inner_text().isdigit()
        assert page.locator('.bubble').count()==24,(name,page.locator('.bubble').count())
        assert page.locator(".bubble .name").evaluate_all("els => els.every(e => e.scrollWidth <= e.clientWidth+1)"), name+" label overflow"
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
        mode='Automatic'
        assert page.get_by_role('button',name=mode,exact=True).get_attribute('aria-pressed')=='true'
        for profile in ['Performance','High','Ultra']:
            page.get_by_role('button',name=profile,exact=True).click()
            expect(page.locator('html')).to_have_attribute('data-quality',profile)
        for name_fx in ['Particles','Lighting','Animation','Reflections','3D depth']:
            option=page.get_by_role('button',name=name_fx,exact=True)
            option.click()
            expect(option).to_have_attribute('aria-pressed','false')
            if name_fx in ('Particles','Animation'):
                expect(page.locator('.sparks i')).to_have_count(0)
            option.click()
            expect(option).to_have_attribute('aria-pressed','true')
        expect(page.locator('.sparks i')).to_have_count(38)
        page.locator('#closeDetail').click()
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT/(name+'-ultra.png')))
        page.locator('#settingsTop').click()
        page.get_by_role('button',name='Balanced',exact=True).click()
        page.reload(wait_until='networkidle')
        page.locator('#settingsTop').click()
        assert page.get_by_role('button',name='Balanced',exact=True).get_attribute('aria-pressed')=='true'
        page.locator('#closeDetail').click()
        page.emulate_media(reduced_motion='reduce')
        page.reload(wait_until='networkidle')
        expect(page.locator('#fxToggle')).to_have_text('FX: OFF')
        page.emulate_media(reduced_motion='no-preference')
        page.reload(wait_until='networkidle')
        expect(page.locator('#fxToggle')).to_have_text('FX: ON')
        # Verify actual canvas work and frame scheduling, not just the FX label.
        assert page.evaluate("typeof window.rainProbe") == "function", name + " rain probe did not initialize"
        page.wait_for_function("rainProbe().draws > 0 && rainProbe().pending === 1")
        def stopped():
            page.wait_for_function("rainProbe().pending === 0")
            draws=page.evaluate("rainProbe().draws")
            page.wait_for_timeout(250)
            assert page.evaluate("rainProbe().draws")==draws,name+' rain drew while stopped'
        def running():
            draws=page.evaluate("rainProbe().draws")
            page.wait_for_function("previous => rainProbe().draws > previous && rainProbe().pending === 1",arg=draws)
            assert page.evaluate("rainProbe().peak")==1,name+' duplicate rain loops'
        for _ in range(3):
            page.locator('#fxToggle').click()
            expect(page.locator('#fxToggle')).to_have_text('FX: OFF')
            stopped()
            page.locator('#fxToggle').click()
            running()
        page.evaluate("testVisibility(true)")
        stopped()
        page.evaluate("testVisibility(false)")
        running()
        page.evaluate("testReducedMotion(true)")
        expect(page.locator('#fxToggle')).to_have_text('FX: OFF')
        stopped()
        page.evaluate("testReducedMotion(false)")
        expect(page.locator('#fxToggle')).to_have_text('FX: ON')
        running()
        page.locator('#fxToggle').click()
        page.evaluate("testVisibility(true)")
        page.evaluate("testVisibility(false)")
        stopped()
        page.locator('#fxToggle').click()
        running()
        page.evaluate("delete document.hidden")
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
        assert all(method == 'GET' and url in (ORIGIN+'/api/automation/status',ORIGIN+'/api/cockpit/overview') for method,url in requests),(name,requests)
        assert page.evaluate("JSON.stringify(localStorage)")==before
        page.screenshot(path=str(OUT/(name+'.png')),full_page=True,animations='disabled')
        # Real owner controls against isolated local fixture, never production.
        page.locator('#go').click(force=True)
        expect(page.locator('#ownerLogin')).to_be_enabled()
        expect(page.locator('#ownerGo')).to_be_disabled()
        expect(page.locator('#ownerPause')).to_be_disabled()
        # Verify the real Secure __Host cookie over the isolated HTTPS fixture.
        fixture=page.request.get(ORIGIN+'/api/automation/status',headers={'Authorization':'Bearer fixture-only'})
        assert fixture.ok,(name,'fixture status HTTP',fixture.status)
        assert fixture.json().get('workforce',{}).get('totalRoles')==30
        assert page.request.get(ORIGIN+'/api/automation/status').status==401
        page.locator('#ownerTokenInput').fill('fixture-only')
        responses=[]
        def watch_owner(response):
            if '/api/automation/' in response.url:
                responses.append((response.request.method,response.url.split('/api/automation/')[-1],response.status))
        page.on('response',watch_owner)
        page.locator('#ownerLogin').click()
        try:
            expect(page.locator('#ownerState')).to_contain_text('OWNER VERIFIED',timeout=10000)
        except AssertionError as exc:
            # Never print token or cookie values.
            raise AssertionError((name,'owner sign-in',page.locator('#ownerFeedback').inner_text(),responses,[c['name'] for c in page.context.cookies()],errors)) from exc
        finally:
            page.remove_listener('response',watch_owner)
        assert any(c['name']=='__Host-kirw_owner' and c['secure'] and c['httpOnly'] and c['sameSite']=='Strict' for c in page.context.cookies())
        page.reload(wait_until='networkidle')
        page.locator('#go').click(force=True)
        expect(page.locator('#ownerState')).to_contain_text('OWNER VERIFIED',timeout=10000)
        expect(page.locator('#ownerGo')).to_be_disabled()
        page.locator('#ownerTopic').fill('Browser smoke fixture '+name)
        page.locator('#ownerConfirm').check()
        expect(page.locator('#ownerGo')).to_be_enabled()
        page.locator('#ownerGo').click()
        expect(page.locator('#ownerFeedback')).to_contain_text('Server recorded local run',timeout=15000)
        expect(page.locator('#ownerState')).to_contain_text('RESUMED')
        expect(page.locator('#opMode')).to_have_text('RESUMED')
        expect(page.locator('#opStorage')).to_have_text('TEMPORARY')
        page.locator('#goDismiss').click()
        page.get_by_role('button',name='Digital Products revenue stream details').click(force=True)
        expect(page.locator('#detailWorkspace')).to_have_attribute('href','/factory/')
        page.locator('#detailWorkspace').click()
        expect(page.locator('#message')).to_contain_text('Local factory ready.')
        expect(page.locator('#message')).to_contain_text('Temporary storage: download a backup')
        expect(page.locator('#signIn')).to_be_hidden()
        expect(page.locator('#catalog')).to_contain_text('Browser smoke fixture '+name)

        # A session can create and review local product files, and the write guard still applies.
        assert page.request.post(ORIGIN+'/api/automation/factory/create',data={
            'scope':'digital','topic':'Missing session header','key':'missing-session-header',
            'confirmLocal':True
        }).status==401
        topic='Factory handoff '+name
        page.locator('#topic').fill(topic)
        page.locator('#create').click()
        expect(page.locator('#title')).to_have_text(topic)
        expect(page.locator('#buyer')).to_be_disabled()
        page.locator('#review').check()
        page.locator('#approve').click()
        expect(page.locator('#buyer')).to_be_enabled()
        with page.expect_download() as download:
            page.locator('#buyer').click()
        assert download.value.suggested_filename=='KIRW-buyer.zip'
        page.locator('#edit').click()
        field=page.locator('#fields textarea').first
        original=field.input_value()
        field.fill('')
        page.locator('#saveCopy').click()
        expect(page.locator('#editStatus')).to_contain_text('Invalid files')
        field.fill(original+'\nReviewed on '+name)
        page.locator('#saveCopy').click()
        expect(page.locator('#message')).to_contain_text('Saved a separate draft')
        expect(page.locator('#buyer')).to_be_disabled()
        expect(page.locator('#catalog')).to_contain_text('copy ')
        expect(page.locator('#files')).to_contain_text('Reviewed on '+name)
        page.reload(wait_until='networkidle')
        page.locator('#catalog button').first.click()
        expect(page.locator('#files')).to_contain_text('Reviewed on '+name)
        expect(page.locator('#buyer')).to_be_disabled()

        page.get_by_role('link',name='Crown Command Center').click()
        page.locator('#go').click(force=True)
        expect(page.locator('#ownerState')).to_contain_text('OWNER VERIFIED')
        page.locator('#ownerPause').click()
        expect(page.locator('#ownerFeedback')).to_contain_text('Automation paused',timeout=10000)
        expect(page.locator('#ownerState')).to_contain_text('PAUSED')
        page.locator('#ownerLogout').click()
        expect(page.locator('#ownerFeedback')).to_contain_text('Signed out',timeout=10000)
        expect(page.locator('#ownerGo')).to_be_disabled()
        expect(page.locator('#ownerPause')).to_be_disabled()
        page.locator('#goDismiss').click()
        page.goto(ORIGIN+'/factory/')
        expect(page.locator('#signIn')).to_be_visible()
        expect(page.locator('#catalog')).to_be_empty()
        expect(page.locator('#create')).to_be_disabled()
        page.locator('#token').fill('fixture-only')
        page.locator('#connect').click()
        expect(page.locator('#message')).to_contain_text('Master paused.')
        expect(page.locator('#catalog')).to_contain_text(topic)
        expect(page.locator('#create')).to_be_disabled()
        page.locator('#disconnect').click()
        expect(page.locator('#message')).to_have_text('Signed out on this browser.')
        expect(page.locator('#catalog')).to_be_empty()
        assert page.request.get(ORIGIN+'/api/automation/factory').status==401
        assert page.evaluate("JSON.stringify(localStorage)")==before
        assert not errors,(name,errors)
        page.close()
    ops=browser.new_page(ignore_https_errors=True,viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    ops.on('dialog',lambda dialog:dialog.accept())
    ops.goto(BASE,wait_until='networkidle')
    ops.get_by_role('link',name='Owner operations').click()
    expect(ops.locator('#login')).to_be_visible()
    ops.locator('#token').fill('fixture-only')
    ops.get_by_role('button',name='Sign in',exact=True).click()
    expect(ops.locator('#mode')).to_have_text('Automation paused')
    expect(ops.locator('#storage')).to_contain_text('Temporary memory')
    ops.locator('#pause').click()
    expect(ops.locator('#mode')).to_have_text('Automation resumed')
    ops.locator('#scope').select_option('digital')
    ops.locator('#topic').fill('Fixture garden planner')
    ops.locator('#run').click()
    expect(ops.locator('#runs')).to_contain_text('Fixture garden planner')
    ops.locator('#topic').fill('Daily garden ideas')
    ops.locator('#save').click()
    expect(ops.locator('#list')).to_contain_text('Daily garden ideas')
    ops.locator('#list').get_by_text('Edit',exact=True).click()
    ops.locator('#topic').fill('Weekly garden guide')
    ops.locator('#save').click()
    expect(ops.locator('#list')).to_contain_text('Weekly garden guide')
    desktop=browser.new_page(ignore_https_errors=True,viewport={'width':1440,'height':900})
    desktop.on('dialog',lambda dialog:dialog.accept())
    desktop.goto(ORIGIN+'/factory/')
    expect(desktop.locator('#signIn')).to_be_visible()
    desktop.locator('#token').fill('fixture-only')
    desktop.locator('#connect').click()
    expect(desktop.locator('#catalog')).to_contain_text('Fixture garden planner')
    desktop.goto(BASE,wait_until='networkidle')
    desktop.locator('#revenueChip').click()
    expect(desktop.locator('#detailWorkspace')).to_have_attribute('href','/operations/#reports')
    desktop.locator('#detailWorkspace').click()
    expect(desktop.locator('#list')).to_contain_text('Weekly garden guide')
    desktop.locator('#list').get_by_text('Edit',exact=True).click()
    desktop.locator('#topic').fill('Outdated edit')
    ops.locator('#list').get_by_text('Disable',exact=True).click()
    expect(ops.locator('#list')).to_contain_text('Disabled')
    desktop.locator('#save').click()
    expect(desktop.locator('#feedback')).to_contain_text('stale schedule')
    desktop.locator('#refresh').click()
    expect(desktop.locator('#list')).to_contain_text('Disabled')
    expect(desktop.locator('#list')).to_contain_text('Weekly garden guide')
    desktop.close()
    ops.reload(wait_until='networkidle')
    expect(ops.locator('#list')).to_contain_text('Weekly garden guide')
    assert ops.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    ops.screenshot(path=str(OUT/'owner-operations.png'),full_page=True)
    ops.locator('#list').get_by_text('Remove',exact=True).click()
    expect(ops.locator('#list')).to_contain_text('No saved daily plans')
    ops.locator('#pause').click()
    expect(ops.locator('#mode')).to_have_text('Automation paused')
    ops.locator('#logout').click()
    expect(ops.locator('#notice')).to_contain_text('Signed out')
    expect(ops.locator('#runs')).to_be_empty()
    ops.close()
    # Exercise the full-capacity owner workflow without changing production.
    capacity=browser.new_page(ignore_https_errors=True)
    fixture_headers={'Authorization':'Bearer fixture-only'}
    automation=ORIGIN+'/api/automation'
    assert capacity.request.post(automation+'/pause',headers=fixture_headers,data={'paused':False}).ok
    catalog=capacity.request.get(automation+'/factory',headers=fixture_headers).json()
    protected=catalog['retention']['protectedRuns']
    for index in range(protected,catalog['retention']['limit']):
        assert capacity.request.post(automation+'/factory/create',headers=fixture_headers,data={
            'scope':'digital','topic':'Synthetic full capacity '+str(index),
            'key':'fixture-capacity:'+str(index),'confirmLocal':True
        }).ok
    capacity.goto(ORIGIN+'/factory/')
    capacity.locator('#token').fill('fixture-only')
    capacity.locator('#connect').click()
    expect(capacity.locator('#message')).to_contain_text('Protected draft capacity reached')
    expect(capacity.locator('#create')).to_be_disabled()
    expect(capacity.locator('#catalog')).to_contain_text('Browser smoke fixture galaxy-s20-landscape')
    capacity.close()
    page=browser.new_page(ignore_https_errors=True,viewport={'width':412,'height':915},is_mobile=True,has_touch=True)
    page.goto(BASE,wait_until='networkidle')
    assert page.locator('.rotate').is_visible()
    expect(page.locator('#app')).to_be_hidden()
    factory_link=page.get_by_role('link',name='Open Product Factory in portrait')
    expect(factory_link).to_have_attribute('href','/factory/')
    assert factory_link.bounding_box()['height']>=44
    page.screenshot(path=str(OUT/'portrait-rotate-prompt.png'))
    page.keyboard.press('Tab')
    expect(factory_link).to_be_focused()
    page.keyboard.press('Enter')
    expect(page).to_have_url(ORIGIN+'/factory/')
    expect(page.locator('#signIn')).to_be_visible()
    expect(page.locator('#catalog')).to_be_empty()
    page.locator('#token').fill('fixture-only')
    page.locator('#connect').click()
    expect(page.locator('#catalog')).to_contain_text('Factory handoff desktop')
    page.go_back()
    expect(factory_link).to_be_visible()
    factory_link.tap()
    expect(page.locator('#signIn')).to_be_hidden()
    expect(page.locator('#catalog')).to_contain_text('Factory handoff desktop')
    page.locator('#disconnect').click()
    expect(page.locator('#signIn')).to_be_visible()
    expect(page.locator('#catalog')).to_be_empty()
    large=browser.new_page(ignore_https_errors=True,viewport={'width':3840,'height':2160})
    large.goto(BASE,wait_until='networkidle')
    large.locator('#settingsTop').click()
    large.get_by_role('button',name='Ultra',exact=True).click()
    large.locator('#closeDetail').click()
    expect(large.locator('.crown-svg')).to_be_visible()
    assert large.evaluate('matrixRain.width*matrixRain.height<=8294400')
    large.screenshot(path=str(OUT/'ultra-4k.png'))
    # Only synthetic fixture records are used in this browser process.
    check=browser.new_page(ignore_https_errors=True,viewport={'width':390,'height':844})
    assert check.request.get(automation+'/backup').status==401
    check.goto(ORIGIN+'/backup/')
    check.locator('#token').fill('fixture-only')
    with check.expect_download() as saved:
        check.locator('#download').click()
    expect(check.locator('#status')).to_contain_text('Temporary memory')
    expect(check.locator('#token')).to_have_value('')
    payload=saved.value.path().read_bytes()
    check.goto(ORIGIN+'/backup/Crown-Backup-Check.html')
    outgoing=[]
    check.on('request',lambda r:outgoing.append(r.url))
    def select(data):
        check.locator('#file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':data})
    select(payload)
    expect(check.locator('#status')).to_contain_text('Checksum and basic structure match')
    check.locator('#reset').click()
    expect(check.locator('#status')).to_have_text('Waiting for a file.')
    import json
    bad=json.loads(payload)
    bad['payload']+=' '
    select(json.dumps(bad).encode())
    expect(check.locator('#status')).to_contain_text('Checksum mismatch')
    select(b'not JSON')
    expect(check.locator('#status')).to_contain_text('Unable to read')
    assert not outgoing
    local_file=Path(__file__).resolve().parents[1]/'public'/'backup'/'Crown-Backup-Check.html'
    check.goto(local_file.as_uri())
    select(payload)
    expect(check.locator('#status')).to_contain_text('Checksum and basic structure match')
    browser.close()
print('KIRW V7 cinematic smoke: crown, 24 revenue orbs, 45 paginated accounts, GO safety, all screen sizes PASSED')
