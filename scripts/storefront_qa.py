"""Browser checks for the www build, isolated from the portal and all outside hosts."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]


def check_storefront(browser, check, artifacts):
    subprocess.run(["node", "www/build.mjs"], cwd=ROOT, check=True)

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *_):
            pass

    handler = partial(Quiet, directory=str(ROOT / "www" / "dist"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        base = f"http://127.0.0.1:{server.server_port}"
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            for width in (320, 375, 768, 1440):
                context = browser.new_context(viewport={"width": width, "height": 850},
                                              reduced_motion="reduce", locale="fr-CA", service_workers="block")
                try:
                    blocked = []

                    def local_only(route):
                        req = route.request
                        if req.url.startswith(base + "/") and req.method in ("HEAD", "GET"):
                            route.continue_()
                        else:
                            blocked.append((req.method, req.resource_type))
                            route.abort()

                    context.route("**/*", local_only)
                    page = context.new_page()
                    page.set_default_timeout(10000)
                    page.goto(base + "/", wait_until="load")
                    banner = page.locator(".cookieadmin_law_container")
                    check(banner.is_visible(), f"www {width} px, initial choice")
                    action = "reject" if width in (320, 768) else "accept"
                    page.locator("#cookieadmin_" + action + "_button").click()
                    check(not banner.is_visible(), f"www {width} px, {action}")
                    page.reload(wait_until="load")
                    check(not banner.is_visible() and page.locator(".cookieadmin_re_consent").is_visible(),
                          f"www {width} px, preference restored and editable")
                    check(page.locator("h1").count() == 1 and page.locator("html").get_attribute("lang") == "fr-CA",
                          f"www {width} px, title and language")
                    check(page.locator('a[href="https://portail.besoinavocat.ca/demande"]').count() > 0,
                          f"www {width} px, client destination")
                    check(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),
                          f"www {width} px, no horizontal overflow")
                    check(page.get_by_role("button", name="Modifier mes choix de témoins").count() == 1,
                          f"www {width} px, accessible preference button")
                    if width <= 760:
                        check(page.locator(".cookieadmin_re_consent").evaluate(
                            "el => getComputedStyle(el).position === 'static'"), f"www {width} px, no floating overlay")
                    check(page.locator(".ba-hero-card .ba-mini-row small").first.evaluate(
                        "el => parseFloat(getComputedStyle(el).fontSize) >= 12"), f"www {width} px, readable card")
                    check(page.locator("#som_lost_password_style-css, #cute-alert-css, #text-editor-style-css").count() == 0,
                          f"www {width} px, inactive widget styles omitted")
                    page.screenshot(path=str(artifacts / f"vitrine-{width}.png"))
                    if action == "accept":
                        page.add_init_script("Object.defineProperty(navigator, 'globalPrivacyControl', {value:true})")
                    page.goto(base + "/logement/", wait_until="domcontentloaded")
                    check(page.locator('a[href="https://portail.besoinavocat.ca/demande?domaine=housing"]').count() > 0,
                          f"www {width} px, housing preselection")
                    check(not banner.is_visible(), f"www {width} px, cross-page preference")
                    if action == "accept":
                        check(page.locator("#cookieadmin-analytics").is_disabled() and
                              not page.locator("#cookieadmin-analytics").is_checked(), f"www {width} px, GPC")
                    page.goto(base + "/professionnels/", wait_until="domcontentloaded")
                    check(page.locator('[data-ba-migration-notice] a[href$="?role=professional"]').first.is_visible()
                          and not page.locator(".mf-form-wrapper").first.is_visible(), f"www {width} px, professional handoff")
                    check(not blocked, f"www {width} px, no submission or external resource {blocked}")
                finally:
                    context.close()
        finally:
            server.shutdown()
            worker.join(timeout=5)
