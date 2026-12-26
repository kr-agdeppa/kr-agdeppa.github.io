"""Run after building, with Playwright, Chromium and a local axe-core script."""
import os
import sys
import tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Pages(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send_error(self, code, *args):
        if code != 404:
            return super().send_error(code, *args)
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(Path(self.directory, "404.html").read_bytes())


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build import build, load

root = Path("dist")
if "--fixtures" in sys.argv:
    temp = tempfile.TemporaryDirectory()
    root = Path(temp.name) / "site"
    data = load()
    long = "Quantitative" * 20
    data["articles"].append(dict(id="browser-note", slug="browser-note", title=long, category="Math",
                                 summary=long, date="2024-01-01", published=True, content=long, blocks=[
                                     {"code": long, "caption": "Sample"},
                                     {"formula": "σ² = E[(X − μ)²]", "caption": "Variance"},
                                     {"table": [["Name", "Value"], [long, "1"]], "caption": "Values"}]))
    data["education"].append(dict(id="browser-degree", qualification=long, institution=long))
    data["projects"].append(dict(id="browser-project", slug="browser-project", title=long, category="Personal",
                                 discipline="Statistics", summary=long, description=long, featured=False, published=True))
    build(data, root)
routes = ["/" + str(p.relative_to(root)).removesuffix("index.html") for p in root.rglob("*.html")]
with ThreadingHTTPServer(("127.0.0.1", 0), partial(Pages, directory=str(root))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
    for js in (True, False):
        page = browser.new_page(java_script_enabled=js, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        for route in routes:
            assert page.goto(base + route).status == 200
            assert page.locator("main h1").count() == 1
            for width in (320, 375, 390, 768, 1024, 1440, 1920):
                page.set_viewport_size({"width": width, "height": 850})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (route, width)
                assert page.locator("header nav a").first.is_visible()
                if route == "/":
                    assert page.locator(".matrix h3,.entry").evaluate_all(
                        "els => els.every(e => getComputedStyle(e).borderBlockWidth === '0px')")
                    assert page.locator(".metrics dt").evaluate_all(
                        """els => els.every(e => {
                            const number = e.getBoundingClientRect()
                            const label = e.nextElementSibling.getBoundingClientRect()
                            return number.bottom <= label.top && number.left === label.left
                                && parseFloat(getComputedStyle(e).fontSize) > parseFloat(getComputedStyle(e.nextElementSibling).fontSize)
                        })""")
                    for metrics in page.locator(".metrics:has(> div:nth-child(2))").all():
                        first, second = metrics.locator("dt").evaluate_all(
                            "els => els.slice(0, 2).map(e => e.getBoundingClientRect())")
                        assert (first["top"] == second["top"]) == (width >= 768)
                        assert abs(first["width"] - second["width"]) < 1
                    cols = page.locator(".matrix").evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")
                    assert cols == (4 if width >= 1024 else 2 if width >= 576 else 1)
                    if js:
                        assert page.locator(".waves path").count() == 66
                if js and width in (320, 1440):
                    if width == 320:
                        page.add_script_tag(path=os.environ["AXE_PATH"])
                    issues = page.evaluate("async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])")
                    assert not issues, (route, width, issues)
        page.set_viewport_size({"width": 320, "height": 800})
        page.goto(base)
        page.keyboard.press("Tab")
        assert page.locator(".skip:focus").count()
        page.keyboard.press("Enter")
        page.wait_for_url(base + "/#main")
        page.goto(base + "/projects/")
        page.locator(".project a").first.focus()
        page.keyboard.press("Enter")
        page.wait_for_url("**/projects/*/")
        page.go_back()
        page.wait_for_url(base + "/projects/")
        page.go_forward()
        page.wait_for_url("**/projects/*/")
        assert page.goto(base + "/missing/path/").status == 404
        assert page.locator("main h1").inner_text() == "Page not found"
        assert not errors, errors
        page.close()
    browser.close()
    server.shutdown()
if "--fixtures" in sys.argv:
    temp.cleanup()
print(f"{len(routes)} pages at seven widths, JS on/off, keyboard, history, 404 and axe passed")
