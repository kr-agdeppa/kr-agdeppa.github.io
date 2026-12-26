# Kristian Roger Agdeppa · Portfolio

Open [index.html](index.html) directly in a browser or serve the repository root with VS Code Live Server. Edit HTML, [CSS](css/portfolio.css) or [JavaScript](js/portfolio.js), save and refresh. No installation, server process or compilation is required for a direct preview.

- [Editing the site](docs/EDITING.md) maps the files, page sections and preview steps.
- [Managing content](docs/CONTENT_GUIDE.md) includes examples for jobs, credentials, projects and articles.
- [Projects](projects/index.html) and each project folder contain complete HTML pages. All public pages work over HTTP with JavaScript disabled. When opening files directly, JavaScript translates directory links to local filenames.
- The site includes a custom [404 page](404.html), [sitemap](sitemap.xml), [robots file](robots.txt), social previews, structured data and a downloadable résumé.

## Optional content tools

Node.js 22 or newer can synchronize structured [content](content/) with the static pages. No packages are needed for syncing or unit tests. Run from the repository root after JSON changes.

```sh
node scripts/sync.mjs
node --test tests/site.test.mjs
```

Keep the HTML and sitemap changes in the same commit. The script updates marked sections, creates published pages and removes withdrawn managed pages. Review your diff before committing. The article link appears automatically once the first article is published.

## Deployment

Open a pull request into dev. The existing [Pages workflow](.github/workflows/static.yml) runs on main or manual dispatch. It runs the tests and uses `node scripts/sync.mjs --publish` to stage public files in the disposable dist directory. This step updates stylesheet versions and limits publication to public pages and approved assets. Only dist is uploaded. Keep secrets and private drafts out of this public repository.

## Additional checks

The browser tests are optional development tools. In a clean checkout with Node 24, run the following commands.

```sh
npm install --no-save --package-lock=false playwright-core@1.66.1 axe-core@4.14.1 html-validate@11.30.0
npx playwright-core install chromium
node tests/browser.cjs
node tests/browser.cjs --fixtures
node --check js/portfolio.js
node scripts/sync.mjs --publish
npx html-validate "dist/**/*.html"
```

Set CHROME_PATH to a locally installed Chromium executable to skip browser installation. Tests exercise direct file navigation, HTTP routes, keyboard focus, history, 404 handling, JavaScript on and off, and widths of 320, 375, 390, 768, 1024, 1440 and 1920 pixels. Axe runs at 320 and 1440. The fixture run adds temporary content outside the repository. For mobile Lighthouse comparisons, serve the public directory locally and use default mobile simulation with cold loads. Production caching and real-user interaction latency require field measurements.
