from playwright.sync_api import sync_playwright
import json
import os
PREVIEW=os.environ.get('KIRW_MATRIX_TEST_PATH','/matrix-next/')
from urllib.parse import urlparse

# Test-only fixtures; never connect to production or provide real credentials.
def test():
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for width,height in [(360,800),(412,915),(768,1024),(1366,768),(1920,1080)]:
            page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce",has_touch=width<=600)
            errors=[]
            writes=[]
            page.on("pageerror",lambda error:errors.append(str(error)))
            def route(r):
                u=urlparse(r.request.url)
                if r.request.method not in ("GET","HEAD"): writes.append(r.request.method+" "+u.path)
                if u.hostname!="127.0.0.1":
                    return r.abort()
                if u.path=="/api/status":
                    return r.fulfill(json={"ok":True,"agents":6,"externalAiCallsAllowed":False,"dailyAiBudgetUsd":0})
                if u.path.startswith("/api/automation/"):
                    return r.fulfill(status=401,json={"error":"test owner locked"})
                return r.continue_()
            page.route("**/*",route)
            page.goto("http://127.0.0.1:8765"+PREVIEW,wait_until="domcontentloaded")
            page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
            if PREVIEW=="/matrix-quantum/":
                assert page.locator(".quantum-console .quantum-globe").count()==1
                assert page.locator(".console-flow span").count()==5
                assert page.locator(".core-instrument i").count()==3
                assert page.locator("#matrixRain .rain-column").count()==16
                assert page.locator("#matrixRain").is_hidden()
                assert page.locator(".circuit-substrate").count()==1
                assert page.locator(".motherboard-layer").count()==1
                page.locator("#boardMapOpen").click()
                assert page.locator("#mapDivisions .map-chip").count()==15
                assert page.locator("#mapRoles .map-chip").count()==0
                page.locator("#boardMapClose").click()
                page.locator("#workspaceOpen").click()
                page.locator("#workspaceRows").get_by_role("button",name="Move ▥ REVENUE SIGNALS left",exact=True).click()
                assert page.locator("#quantumLeft #revenue").count()==1
                page.locator("#profileSave").click()
                assert page.locator("#profileLoad").is_enabled()
                page.locator("#workspaceSlot").select_option("2")
                assert page.locator("#profileLoad").is_disabled()
                page.locator("#workspaceReset").click()
                page.locator("#mobileCommandFirst").uncheck()
                page.locator("#profileSave").click()
                page.locator("#workspaceSlot").select_option("3")
                assert page.locator("#profileLoad").is_disabled()
                page.locator("#workspaceRows").get_by_role("button",name="Move ▥ REVENUE SIGNALS left",exact=True).click()
                page.locator("#profileSave").click()
                page.locator("#workspaceSlot").select_option("1")
                page.locator("#profileLoad").click()
                assert page.locator("#mobileCommandFirst").is_checked()
                page.locator("#workspaceClose").click()
                page.locator("#revenue .expand-instrument").click()
                assert page.locator("#windowDialog #revenue").is_visible()
                page.locator("#windowClose").click()
                page.wait_for_function("!!document.querySelector('#quantumLeft #revenue')")
                page.locator("#boardStyle").click()
                assert page.locator("#boardStyle").get_attribute("aria-pressed")=="false"
                assert page.locator(".motherboard-layer").is_hidden()
                assert page.locator(".dock a").first.get_attribute("href")=="/matrix-quantum/"
                page.locator("#atmosphereToggle").click()
                assert page.locator("body").get_attribute("data-atmosphere")=="off"
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
                assert page.locator("#atmosphereToggle").get_attribute("aria-pressed")=="false"
                assert page.locator("#boardStyle").get_attribute("aria-pressed")=="false"
                assert page.locator("#quantumLeft #revenue").count()==1
                page.locator("#workspaceOpen").click()
                page.locator("#workspaceReset").click()
                page.locator("#workspaceSlot").select_option("1")
                page.locator("#profileLoad").click()
                assert page.locator("#quantumLeft #revenue").count()==1
                assert page.locator("#mobileCommandFirst").is_checked()
                page.locator("#workspaceSlot").select_option("2")
                page.locator("#profileLoad").click()
                assert page.locator("#quantumRight #revenue").count()==1
                assert not page.locator("#mobileCommandFirst").is_checked()
                page.locator("#workspaceSlot").select_option("3")
                page.locator("#profileLoad").click()
                assert page.locator("#quantumLeft #revenue").count()==1
                assert not page.locator("#mobileCommandFirst").is_checked()
                page.locator("#workspaceReset").click()
                # Fail only the profile write, keeping the previous slot intact.
                page.evaluate("""() => {
                    window.originalProfileSetItem=Storage.prototype.setItem;
                    Storage.prototype.setItem=function(k,v){
                        if(k==='kirw-quantum-profiles-v1')throw new DOMException('fixture quota','QuotaExceededError');
                        return window.originalProfileSetItem.call(this,k,v);
                    };
                }""")
                page.locator("#profileSave").click()
                assert "Not saved" in page.locator("#profileStatus").inner_text()
                page.locator("#profileLoad").click()
                assert page.locator("#quantumLeft #revenue").count()==1
                assert not page.locator("#mobileCommandFirst").is_checked()
                page.evaluate("() => {Storage.prototype.setItem=window.originalProfileSetItem; delete window.originalProfileSetItem;}")
                page.locator("#workspaceReset").click()
                page.locator("#workspaceClose").click()
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
                page.locator("#workspaceOpen").click()
                page.locator("#workspaceSlot").select_option("3")
                page.locator("#profileLoad").click()
                assert page.locator("#quantumLeft #revenue").count()==1
                assert not page.locator("#mobileCommandFirst").is_checked()
                # Corrupt saved data must not crash or load an invalid layout.
                page.evaluate("localStorage.setItem('kirw-quantum-profiles-v1','{invalid')")
                page.locator("#workspaceReset").click()
                page.locator("#workspaceClose").click()
                page.reload(wait_until="domcontentloaded")
                page.wait_for_function("document.querySelector('#connection').textContent.includes('rejected')")
                page.locator("#workspaceOpen").click()
                for slot in ("1","2","3"):
                    page.locator("#workspaceSlot").select_option(slot)
                    assert page.locator("#profileLoad").is_disabled()
                page.locator("#profileSave").click()
                assert page.locator("#profileLoad").is_enabled()
                page.locator("#workspaceClose").click()
                print(f"PASS {width}x{height}: three independent slots, reload, storage failure and corrupt-storage recovery")
                if width<=600:
                    page.locator("#flowOpen").tap()
                else:
                    page.locator("#flowOpen").click()
                assert page.locator("#flowDivision option").count()==15
                assert page.locator("#flowSteps li").count()==3
                page.locator("#flowStage").select_option("SEO preparation")
                page.locator("#flowAdd").click()
                page.locator("#flowAdd").click()
                assert page.locator("#flowSteps li").count()==4
                page.locator("#flowStage").select_option("Promotion plan")
                page.locator("#flowAdd").click()
                page.locator("#flowSteps li").nth(2).get_by_role("button",name="Earlier").click()
                assert page.locator("#flowSteps li strong").all_text_contents()==["Market evidence review","Promotion plan","SEO preparation","Quality and rights review","Owner authorization check"]
                page.locator("#flowSteps li").nth(1).get_by_role("button",name="Later").click()
                assert page.locator("#flowSteps li strong").all_text_contents()==["Market evidence review","SEO preparation","Promotion plan","Quality and rights review","Owner authorization check"]
                assert page.locator("#flowSteps").get_by_role("button",name="Remove").count()==2
                page.locator("#flowSteps li").nth(2).get_by_role("button",name="Remove").click()
                assert page.locator("#flowSteps li").count()==4
                with page.expect_download() as download:
                    page.locator("#flowExport").click()
                with open(download.value.path()) as exported:
                    plan=json.load(exported)
                assert plan["kind"]=="planning_only"
                assert plan["executionAuthorized"] is False
                assert plan["externalActions"] is False
                assert plan["stages"]==["Market evidence review","SEO preparation","Quality and rights review","Owner authorization check"]
                page.locator("#flowSteps").get_by_role("button",name="Remove").click()
                assert page.locator("#flowSteps li").count()==3
                page.locator("#flowReset").click()
                assert page.locator("#flowSteps li strong").all_text_contents()==["Market evidence review","Quality and rights review","Owner authorization check"]
                assert page.locator("#flowSteps button").count()==0
                page.locator("#flowClose").click()
                print(f"PASS {width}x{height}: planner ordering, fixed gates and non-executable export")
                page.locator("#integrationsOpen").click()
                assert "Owner access required" in page.locator("#integrationMap").inner_text()
                page.locator("#integrationsClose").click()
                assert page.locator("#quantumRight #revenue").count()==1
                assert page.locator(".console-key span").count()==3
                assert page.locator(".core-instrument").evaluate("(el)=>getComputedStyle(el).animationName")=="none"
                if width<=600:
                    assert page.locator("#go").bounding_box()["height"]>=60
                    assert page.locator(".node").first.bounding_box()["height"]>=84
                    assert page.locator(".mobile-dock a").first.bounding_box()["height"]>=52
                assert page.locator(".console-banner a").get_attribute("href")=="/"
            assert page.locator("#missionToggle").is_disabled()
            assert page.locator("#moduleCards a").count()==21
            assert page.locator("#go").is_disabled()
            assert page.locator("#stop").is_disabled()
            assert page.locator("#networkOpen").is_disabled()
            assert page.locator("#reactorOwner").inner_text()=="Locked"
            assert page.locator(".node").count()==15
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"),f"horizontal overflow {width}"
            if width<=600:
                assert page.locator(".mobile-dock").is_visible()
                page.locator("#mobileMore").click()
                assert page.locator("#paletteDialog").is_visible()
                page.locator("#paletteDialog [data-close]").click()
                assert page.locator(".node").first.bounding_box()["height"]>=44
                assert page.evaluate("""() => {const a=[...document.querySelectorAll('.node')].map(x=>x.getBoundingClientRect());return a.every((r,i)=>a.slice(i+1).every(s=>r.right<=s.left+1||s.right<=r.left+1||r.bottom<=s.top+1||s.bottom<=r.top+1))}"""),f"overlap {width}"
            page.locator("#settingsOpen").click()
            for mode in ["matrix","quantum","cyber","gold","stealth","performance"]:
                page.locator("#theme").select_option(mode)
                assert page.locator("body").get_attribute("data-theme")==mode
            page.locator("#reduceMotion").check()
            assert page.locator(".core").evaluate("(el)=>getComputedStyle(el,'::before').animationName")=="none"
            page.locator("#settingsDialog [data-close]").click()
            page.locator("#paletteOpen").click()
            page.locator("#commandSearch").fill("factory")
            assert page.locator("#commandResults a").first.is_visible()
            page.locator("#paletteDialog [data-close]").click()
            page.locator(".node").first.click()
            assert page.locator("#detailDialog").is_visible()
            assert page.locator("#divisionRun").is_hidden()
            page.locator("#detailDialog [data-close]").click()
            assert not writes,writes
            assert not errors,errors
            print(f"PASS {width}x{height}: no overflow, locked controls, themes, reduced motion, search, division dialog")
            page.close()
        # Authenticated fixture tests exact outgoing requests, not real execution.
        page=browser.new_page(viewport={"width":412,"height":915},reduced_motion="reduce")
        state={"paused":True,"writes":[],"improvement":False,"owner_locked":False,"integration_state":"configured_unverified","all_mutations":[]}
        def owner_route(r):
            u=urlparse(r.request.url)
            if r.request.method not in ("GET","HEAD"): state["all_mutations"].append((r.request.method,u.path))
            if u.hostname!="127.0.0.1": return r.abort()
            if u.path=="/api/status": return r.fulfill(json={"ok":True,"agents":6,"externalAiCallsAllowed":False,"dailyAiBudgetUsd":0})
            if u.path=="/api/automation/status":
                if state["owner_locked"]: return r.fulfill(status=401,json={"error":"fixture owner locked"})
                return r.fulfill(json={"workforce":{"totalRoles":30,"specialistCount":24,"legacyAgentCount":6,"specialists":[{"id":"test-specialist","name":"Fixture Specialist","divisionIds":["digital"],"dependsOn":["fixture-upstream"]},{"id":"fixture-upstream","name":"Upstream Fixture","divisionIds":["digital"],"dependsOn":[]}]+[{"id":f"extra-{i}","name":f"Fixture role {i}","divisionIds":["digital"],"dependsOn":[]} for i in range(22)]},"runs":[{"id":"fixture-run"}],"integrationCommand":{"master":{"enabledCount":1,"canRunLocal":True,"spendingEnabled":False},"divisions":[{"id":"digital","name":"Digital products","enabled":True,"channels":[]}],"integrations":[{"name":"Fixture provider","state":state["integration_state"]}]},"taskScheduler":{"durable":True,"queued":{},"state":"enabled"},"paused":state["paused"],"externalActionsEnabled":False,"dailyAiBudgetCents":0,"improvement":{"enabled":state["improvement"],"spendingEnabled":False,"externalPublishing":False},"profit":{"targetDailyCents":10000,"groups":[]},"revenue":{"currencies":[{"currency":"USD","resolvedSubtotalMinor":1500,"paidOrders":2,"unresolvedOrders":0},{"currency":"EUR","resolvedSubtotalMinor":700,"paidOrders":1,"unresolvedOrders":0}],"dailyPurchaseCohorts":[{"currency":"USD","date":"2026-12-01","resolvedSubtotalMinor":500,"reportedGrossMinor":600,"reportedFullRefundMinor":100},{"currency":"USD","date":"2026-12-02","resolvedSubtotalMinor":1000,"reportedGrossMinor":1000,"reportedFullRefundMinor":0},{"currency":"EUR","date":"2026-12-02","resolvedSubtotalMinor":700,"reportedGrossMinor":700,"reportedFullRefundMinor":0}]}})
            if u.path=="/api/automation/runs/fixture-run":
                return r.fulfill(json={"at":1760000000000,"outputs":[{"id":"digital","specialists":[{"id":"test-specialist","state":"draft_ready","detail":"Isolated fixture result"}]}]})
            if u.path=="/api/automation/improvement/configure":
                assert r.request.method=="POST"
                assert r.request.headers.get("x-kirw-session")=="1"
                body=r.request.post_data_json
                assert body["confirmLocal"] is True
                state["improvement"]=body["enabled"]
                state["writes"].append((u.path,body))
                return r.fulfill(json={"enabled":state["improvement"]})
            if u.path in ["/api/automation/master-go","/api/automation/pause"]:
                assert r.request.method=="POST"
                assert r.request.headers.get("x-kirw-session")=="1"
                body=r.request.post_data_json
                state["writes"].append((u.path,body))
                state["paused"]=u.path.endswith("/pause")
                return r.fulfill(json={"ok":True})
            return r.continue_()
        page.route("**/*",owner_route)
        page.on("dialog",lambda d:d.accept())
        page.goto("http://127.0.0.1:8765"+PREVIEW,wait_until="domcontentloaded")
        page.wait_for_function("!document.querySelector('#go').disabled")
        assert page.locator("#reactorOwner").inner_text()=="Verified"
        assert page.locator("#reactorReady").inner_text()=="Paused"
        page.locator("#networkOpen").click()
        page.locator("#networkRole").select_option("test-specialist")
        assert page.locator(".dependency-wire").count()==1
        assert page.locator("#dependencyList").get_by_role("button",name="1. Upstream Fixture").is_visible()
        page.locator("#dependencyList").get_by_role("button",name="1. Upstream Fixture").click()
        assert page.locator("#networkRole").input_value()=="fixture-upstream"
        page.locator("#agentNetworkDialog [data-close]").click()
        assert not state["writes"]
        print("PASS declared dependency network, navigation and reactor readiness")
        if PREVIEW=="/matrix-quantum/":
            page.locator("#integrationsOpen").click()
            assert "Fixture provider" in page.locator("#integrationMap").inner_text()
            assert "unverified" in page.locator("#integrationMap").inner_text().lower()
            # Use the existing refresh handler while the modal is open, simulating
            # changed server reports and expired owner access without a real provider.
            state["integration_state"]="not_configured"
            page.evaluate("document.querySelector('#refresh').click()")
            page.wait_for_function("document.querySelector(\'#integrationMap\').textContent.toLowerCase().includes(\'not configured\')")
            state["owner_locked"]=True
            page.evaluate("document.querySelector('#refresh').click()")
            page.locator("#integrationMap").get_by_text("Owner access required",exact=True).wait_for()
            assert "Fixture provider" not in page.locator("#integrationMap").inner_text()
            assert page.locator("#go").is_disabled()
            state["owner_locked"]=False
            state["integration_state"]="configured_unverified"
            page.evaluate("document.querySelector('#refresh').click()")
            page.locator("#integrationMap").get_by_text("Fixture provider",exact=True).wait_for()
            page.wait_for_function("!document.querySelector('#go').disabled")
            page.locator("#integrationsClose").click()
            assert not state["writes"]
            assert not state["all_mutations"],state["all_mutations"]
            print("PASS integration refresh, owner lock and read-only network boundary")
            assert page.locator("#signals .processor-portrait").count()==30
            page.locator("#boardMapOpen").click()
            assert page.locator("#mapRoles .map-chip").count()==30
            page.locator("#boardMapSearch").fill("Fixture Specialist")
            assert page.locator("#mapRoles .map-chip").count()==1
            page.locator("#mapRoles .map-chip").click()
            assert page.locator("#detailDialog").is_visible()
            assert page.locator("#detailTitle").inner_text()=="Fixture Specialist"
            page.locator("#detailBody").get_by_text("test-specialist",exact=True).wait_for()
            page.locator("#detailDialog [data-close]").click()
            assert not state["writes"]
            assert len(set(page.locator("#signals .processor-portrait").evaluate_all("(els)=>els.map(e=>e.getAttribute('data-design'))")))==30
            if page.locator("#fullscreenToggle").is_enabled():
                page.locator("#fullscreenToggle").click()
                page.wait_for_function("!!document.fullscreenElement")
                page.locator("#fullscreenToggle").click()
                page.wait_for_function("!document.fullscreenElement")
        page.locator("#revenueCurrency").select_option("USD")
        assert page.locator("#revenueChart .revenue-total").inner_text()=="$15.00"
        assert page.locator("#revenueChart .revenue-bar").count()==2
        if PREVIEW=="/matrix-quantum/":
            assert page.locator(".quantum-bar-side").count()==2
            assert page.locator(".dial-label").text_content()=="67%"
            assert page.locator(".finance-readout strong").first.inner_text()=="$10.00"
            page.locator("#chartDepth").click()
            assert page.locator("#chartDepth").get_attribute("aria-pressed")=="false"
            assert page.locator(".quantum-facets").evaluate("(el)=>getComputedStyle(el).display")=="none"
            assert page.locator("#revenueChart .revenue-total").inner_text()=="$15.00"
            page.locator("#chartDepth").click()
            assert page.locator("#chartDepth").get_attribute("aria-pressed")=="true"
            assert page.locator(".quantum-facets").evaluate("(el)=>getComputedStyle(el).display")!="none"
        page.locator("#revenueMeasure").select_option("reportedGrossMinor")
        assert page.locator("#revenueChart .revenue-total").inner_text()=="$16.00"
        page.locator("#revenueCurrency").select_option("EUR")
        assert page.locator("#revenueChart .revenue-bar").count()==1
        if PREVIEW=="/matrix-quantum/":
            assert page.locator(".quantum-bar-side").count()==1
            assert page.locator(".dial-label").text_content()=="100%"
        assert "7.00" in page.locator("#revenueChart .revenue-total").inner_text()
        page.locator("#revenueChart summary").click()
        assert page.locator("#revenueChart tbody tr").count()==1
        page.locator("#settingsOpen").click()
        page.locator("#layoutMode").select_option("revenue")
        page.locator("#density").select_option("compact")
        page.locator('[data-panel="activity"]').uncheck()
        page.locator("#settingsDialog [data-close]").click()
        assert page.locator("#activity").is_hidden()
        assert page.locator("#security").is_visible()
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("!document.querySelector('#go').disabled")
        assert page.locator("body").get_attribute("data-layout")=="revenue"
        assert page.locator("body").get_attribute("data-density")=="compact"
        assert page.locator("#activity").is_hidden()
        page.locator("#settingsOpen").click()
        page.locator("#resetVisual").click()
        page.locator("#settingsDialog [data-close]").click()
        assert page.locator("#activity").is_visible()
        assert page.locator("body").get_attribute("data-layout")=="balanced"
        assert not state["writes"]
        print("PASS currency isolation, revenue measure selection, visual preferences and reset")
        page.locator("#agentSearch").fill("Fixture Specialist")
        assert page.locator("#signals button").count()==1
        page.locator("#signals button").click()
        page.get_by_role("button",name="Load recent recorded results").click()
        page.get_by_text("Isolated fixture result",exact=True).wait_for()
        page.locator("#detailDialog [data-close]").click()
        page.locator("#agentSearch").fill("no matching fixture")
        assert page.locator("#signals").get_by_text("No matching roles.").is_visible()
        page.locator("#agentSearch").fill("")
        print("PASS searchable agent cards and read-only retained history")
        assert not state["all_mutations"],state["all_mutations"]
        page.locator("#go").click()
        assert page.locator("#goDialog").is_visible()
        assert not state["writes"]
        page.locator("#confirmGo").check()
        page.locator("#goForm button[type=submit]").click()
        page.wait_for_function("!document.querySelector('#stop').disabled")
        assert state["writes"][0][0].endswith("/master-go")
        assert state["writes"][0][1]["confirmLocal"] is True
        assert state["writes"][0][1]["enableImprovement"] is True
        page.locator("#stop").click()
        page.wait_for_function("document.querySelector('#executionState').textContent.startsWith('Paused')")
        assert state["writes"][1]==("/api/automation/pause",{"paused":True})
        print("PASS owner fixture: confirmed Master GO, session header, emergency pause")
        page.locator("#moduleSearch").fill("factory")
        assert page.locator("#moduleCards a").count()==1
        assert page.locator("#moduleCards a").first.get_attribute("href")=="/factory/"
        page.locator("#moduleSearch").fill("")
        assert page.locator("#moduleCards a").count()==21
        page.locator("#missionToggle").click()
        page.wait_for_function("document.querySelector('#missionState').textContent.startsWith('Paused')")
        assert state["writes"][-1]==("/api/automation/improvement/configure",{"enabled":True,"confirmLocal":True})
        page.locator("#missionToggle").click()
        page.wait_for_function("document.querySelector('#missionState').textContent=='Disabled'")
        assert state["writes"][-1]==("/api/automation/improvement/configure",{"enabled":False,"confirmLocal":True})
        assert state["all_mutations"]==[("POST","/api/automation/master-go"),("POST","/api/automation/pause"),("POST","/api/automation/improvement/configure"),("POST","/api/automation/improvement/configure")],state["all_mutations"]
        print("PASS unified module search and improvement controls; only explicitly confirmed fixture writes")
        page.close()
        browser.close()
if __name__=="__main__": test()
