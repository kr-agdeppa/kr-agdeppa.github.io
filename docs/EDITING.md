# Editing the portfolio

## Make a visible change in one minute

1. Open the repository folder in VS Code. Find [index.html](../index.html) beside the css and js folders.
2. Double-click that file in File Explorer to preview it in Brave. You can also use **Open with Live Server** from VS Code. Start Live Server from this repository's root so directory links resolve correctly.
3. In index.html, search for `View CV`. Replace just those words with `Download résumé` or your preferred label. Keep the link destination intact.
4. Save and refresh. To adjust the button color, edit the `.button` rule in [portfolio.css](../css/portfolio.css). To change the wave animation, open [portfolio.js](../js/portfolio.js). CSS and JS edits apply across all pages. Use Ctrl+Shift+R if an old stylesheet is still cached.
5. Review `git diff` before committing. If you only tried the example, undo the label change.

The previous version required a separate build before every preview. The full pages now live in the repository. You can inspect, edit and serve them directly. Ignore any old dist folder left from a previous checkout.

## Find an element

| What you want to change | Start here |
| --- | --- |
| Hero layout, About, résumé sections and Selected Work | [index.html](../index.html) |
| Project directory and individual pages | [projects/](../projects/) and each project's index.html |
| Color palette, typography and spacing | [css/portfolio.css](../css/portfolio.css) |
| Large experience numbers and their labels | Search CSS for `.metrics dt` and `.metrics dd` |
| Timeline, competency matrix and qualifications | Search CSS for `.timeline`, `.matrix` and `.entry` |
| Section reveals and waves | [js/portfolio.js](../js/portfolio.js) and the inline SVG in the homepage |
| Repeated records, publishing status, profile links | [content/](../content/) |
| How repeated HTML is created from records | [scripts/render.mjs](../scripts/render.mjs) |
| Publication checks, navigation, metadata and sitemap | [scripts/content.mjs](../scripts/content.mjs) and [scripts/sync.mjs](../scripts/sync.mjs) |

In Brave, right-click an element and choose **Inspect**. Find its class under Elements, then use Ctrl+Shift+F in VS Code to find that class. Exclude dist and node_modules when searching.

## When to use the content files

For a shared change, such as a new employer, a new certificate or an article, update the matching JSON file once. See the [content guide](CONTENT_GUIDE.md) for examples. With Node.js 22 or newer, run these commands in the repository folder.

```powershell
node scripts/sync.mjs
node --test tests/site.test.mjs
git status
```

Refresh the homepage. Check the project directory, the article directory if present, and the sitemap. Include updated pages in your commit. When you withdraw content, the sync tool removes its managed HTML page. Save unrelated edits in Git before syncing.

The first two profile links appear in the hero. All profile links appear in the footer. GitHub, LinkedIn and Kaggle use embedded SVGs from [images/](../images/). The GitHub and LinkedIn icons are Bootstrap Icons 1.11.3 under the [MIT license](../images/bootstrap-icons-license.txt).

## What the HTML comments mean

A comment starting with `sync:` and a matching `end` mark a section linked to structured content. Leave those comments and their short codes in place. They do not appear on the website.

- Ordinary HTML outside the comments stays editable. Change the HTML in each existing page where you want the change. Newly published pages inherit the current homepage shell.
- A manual edit inside a marked section stays in that page as long as the corresponding generated section stays the same. Prefer JSON for shared facts so all occurrences stay consistent.
- If you change both, the tool stops and names the conflicting file and section. Save a copy of the manual edit. Put shared wording in JSON, restore just that section's original HTML from Git, then sync again. For changes that should apply to every record, edit the relevant rendering function.
- If you change the approved competency list, experience numbers or lead project, update the corresponding expectations in [the tests](../tests/site.test.mjs).

## Local preview and public release

Direct file preview supports normal browsing with JavaScript enabled. Use an HTTP preview for clean directory URLs, JavaScript-disabled checks and site-root links. The host handles missing URLs. The project's 404 page is designed for GitHub Pages.

The release workflow stages an explicit set of public files. When adding a new standalone asset directly in HTML, include its path in the assets set in scripts/sync.mjs. Published project covers and social images are included automatically. Use [the README](../README.md) for deployment and browser checks.
