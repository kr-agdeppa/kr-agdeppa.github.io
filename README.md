# Kristian Roger Agdeppa · Portfolio

The site ships rendered HTML, one stylesheet and a small script for the original waves and entrance effects. Python 3.10+ builds the site with its standard library. No package install is needed for production.

New to this structure? Start with [Editing the portfolio if you know HTML, CSS and JavaScript](docs/EDITING.md).

## Local development

Run from the repository root.

```sh
python3 -m unittest discover -s tests -v
python3 build.py
python3 -m http.server 8000 --directory dist
```

Open [the local homepage](http://localhost:8000/) and rebuild after edits. Use HTTP because asset paths start at the site root. The build replaces the entire generated `dist/` directory. Never edit or store other files there.

- `content/` holds the profile and ordered collections. See the [authoring guide](docs/CONTENT_GUIDE.md).
- `layouts/` contains the page shell, homepage and original wave graphic. `build.py` validates records, escapes text, creates routes and metadata, and copies only public assets.
- `css/`, `js/`, `images/` and `resume/` contain source assets. The existing PDF is copied verbatim.
- `tests/test_build.py` checks rendering, links, dates, identity, SEO, draft exclusion and invalid inputs. Update the exact competency and experience expectations alongside intentional changes to the approved wording.
- `tests/browser.py` runs the browser checks below. Its custom server mimics the Pages 404 response. Python's basic preview server uses its own error text.

Use a feature branch and a reviewed PR into `dev`. The existing Pages workflow runs on pushes to `main` or manual dispatch. It runs unit tests and the production build before uploading only `dist/`. There is no separate hosting service or client-side router. Keep the root-domain URL in `build.py` aligned with Pages. The repository itself is public, including committed drafts and history.

## Additional QA

For a reproducible local check, use a disposable virtual environment and Node 24. These tools are separate from production. Run the following after the build on a POSIX shell.

```sh
python3 -m pip install playwright==1.62.0
python3 -m playwright install chromium
QA=$(mktemp -d)
npm install --prefix "$QA" axe-core@4.14.1 html-validate@11.30.0 postcss@8.5.35 lighthouse@13.9.1
export AXE_PATH="$QA/node_modules/axe-core/axe.min.js"
python3 tests/browser.py
python3 tests/browser.py --fixtures
node --check js/portfolio.js
NODE_PATH="$QA/node_modules" node -e "require('postcss').parse(require('fs').readFileSync('css/portfolio.css'))"
"$QA/node_modules/.bin/html-validate" 'dist/**/*.html'
"$QA/node_modules/.bin/lighthouse" http://127.0.0.1:8000/ --chrome-flags="--headless" --output=json --output-path="$QA/home.json"
```

Set CHROME_PATH when using a system Chromium binary. With the local server running, repeat Lighthouse on /projects/ and each project path using separate output files. Use default mobile simulation, cold loads, sequential runs and compare medians on repeated measurements. Check LCP, CLS and blocking time alongside category scores. A local audit cannot establish real-user INP or production caching.

The browser suite checks widths 320, 375, 390, 768, 1024, 1440 and 1920 with and without JS. It checks axe at 320 and 1440, keyboard activation, navigation history and the 404 response. The fixture run generates extra pages in a temporary directory. Also tab through the header, verify focus visibility, inspect the timeline and check external links manually before release.

## Validation notes for this change

The original single page used static HTML, a responsive stylesheet and a script for section reveals, SVG waves and a duplicated scrolling skills list. The original Pages upload included the repository root. The shared shell and explicit asset list avoid duplicating navigation and publishing source content. The CV remains unchanged. Its older AIBI Ltd. wording differs from the owner-confirmed AIBI Global on the site.

Local Chromium 158, Lighthouse 13.9.1, mobile defaults on loopback. The original homepage scored 100 in each requested category with 1.1 s LCP and zero CLS. The first directory build measured 2.6 s LCP. Converting the covers to WebP and prioritizing the first cover reduced it to 1.2–1.6 s. One repeat measured 880 ms of blocking time and scored 80 for performance. Most main-thread time on that run was uncategorized, with 36 ms in script evaluation. Subsequent directory runs scored 100, 99 and 96. Final homepage performance was 91, with 1.1 s LCP. Detail pages scored 97–100. Accessibility, Best Practices and SEO were 100 on all six indexable pages. These results vary with host load.

The LinkedIn profile returned HTTP 999 to automated access. The original link is retained. Production deployment, field metrics, assistive technology testing and non-Chromium engines remain outside these local checks.
