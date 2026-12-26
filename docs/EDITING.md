# Editing the portfolio if you know HTML, CSS and JavaScript

The browser still receives ordinary HTML, CSS and JavaScript. The one new step is **building**. Previously you edited one `index.html`. Now Python assembles several pages from the same header, footer and content. Running `python build.py` creates the HTML you used to write by hand.

**Edit the source files below.** You can inspect `dist/index.html` to see the result. Each build replaces the whole `dist/` folder, so changes saved there disappear.

## 1. Find the right file

Open the repository folder in VS Code. You should see `build.py` at the top level.

| What you used to edit | Where to edit now | Example |
| --- | --- | --- |
| Homepage markup in index.html | [layouts/home.html](../layouts/home.html) | Change the View CV label or move the matrix |
| Shared markup in index.html | [layouts/page.html](../layouts/page.html) | Change the footer on every page |
| Text inside headings and paragraphs | [content/profile.json](../content/profile.json) | Edit the introduction or profile URLs |
| Repeated lists and entries | [content/](../content/) | Edit competencies.json, education.json, credentials.json or experience.json |
| Project and article content | [projects.json](../content/projects.json) and [articles.json](../content/articles.json) | Add an entry or change its publication flag |
| CSS rules | [css/portfolio.css](../css/portfolio.css) | Change colors, spacing, borders and mobile layout |
| Browser effects | [js/portfolio.js](../js/portfolio.js) | Change the waves or section reveals |
| HTML repeated for each record | [build.py](../build.py) | Change how every credential, project or profile link is rendered |

For routine text, list and style changes you can leave Python alone. See the [content guide](CONTENT_GUIDE.md) for copyable JSON examples and the article walkthrough.

## 2. Follow one element from source to browser

Open [layouts/home.html](../layouts/home.html) and find this line.

```html
<div class="matrix">$matrix</div>
```

The dollar sign marks a placeholder. In [build.py](../build.py), search for `def home(`. The loop over `data["competencies"]` reads each category and its items from [competencies.json](../content/competencies.json). It creates an HTML heading and list for each group. Python puts those groups where `$matrix` was. A shortened version of one finished group looks like this.

```html
<div>
  <h3>Programming Languages</h3>
  <ul><li>Python</li><li>SQL</li></ul>
</div>
```

Change an item in JSON to change the words. Edit `.matrix h3` in CSS to change the heading appearance. Move the entire matrix div in the homepage template to change its position. Preserve the placeholder when moving it.

The same pattern applies to `$education`, `$credentials` and `$profiles`. The shared page template places the finished page content at `$body`.

## 3. How the latest changes were made

### Remove the competency lines

In `css/portfolio.css`, the standalone `.matrix h3` rule drew a bottom border and added padding. Removing that rule kept the plum uppercase headings from the shared `.label,.date,.matrix h3` rule. The bulleted lists keep their own spacing.

### Remove lines for every qualification

In `build.py`, search for `def qualification(`. Both education and credentials use this function. Each becomes a div with the class `entry`. The shared CSS now uses spacing alone.

```css
.entry { margin-top: 1.2rem; }
```

A new record in either JSON file automatically uses the same style. There is no need to add a new CSS rule per record. The separators between major page sections are independent.

### Remove arrows while keeping the links

| Label | Where it comes from |
| --- | --- |
| View CV | layouts/home.html |
| Back to top | layouts/page.html |
| Selected work and All projects | build.py, inside home() |
| Back to Projects and Back to Research & Articles | build.py, inside detail() |

Only the link contents changed. For example, the CV button now reads as follows.

```html
<a class="button" href="$cv">View CV</a>
```

Keep `href` intact when renaming a link. The old arrow span was removed along with its unused CSS margin.

### Replace GitHub, LinkedIn and Kaggle text with icons

In `build.py`, find the loop over `profile["profiles"].items()`. It reads the existing HTTPS URLs, inserts [github.svg](../layouts/github.svg), [linkedin.svg](../layouts/linkedin.svg) and [kaggle.svg](../layouts/kaggle.svg) inside the corresponding links and preserves each platform name as an accessible label. The SVGs inherit the text color, so the same icons work on the light homepage and dark footer.

- Change a destination in `content/profile.json`. Keep the keys GitHub, LinkedIn and Kaggle. The first two profiles appear in the hero and all profiles appear in the footer.
- Change the icon size using width and height in the SVG files. Adjust spacing with `.social-icon svg` in CSS.
- Other profiles keep their text labels. Adding a new icon requires a trusted SVG and an explicit entry in the icon selection in `build.py`.

The GitHub and LinkedIn icons come from Bootstrap Icons 1.11.3 under the [MIT license](../images/bootstrap-icons-license.txt). The site loads no icon library or external font.

## 4. Preview changes on Windows

Open PowerShell in the repository folder. Run each command separately.

```powershell
git status
python --version
python build.py
python -m http.server 8000 --directory dist
```

Use Python 3.10 or newer. If Windows recognizes `py` instead of `python`, use `py -3` in its place. Visit [localhost:8000](http://localhost:8000/). Keep that terminal running.

1. Save an edit to a source file. For practice, change the View CV wording in `layouts/home.html`.
2. Open a second terminal in the same folder and run `python build.py` again. Do this after CSS and JavaScript edits too, because the build copies them into `dist/`.
3. Refresh the browser. If it still shows the previous style, press Ctrl+Shift+R.
4. In Brave, right-click an element and choose Inspect. Look at its class in Elements and the matching rule in Styles. Use Ctrl+Shift+F in VS Code to search that class or visible label. Exclude `dist/**` from the search.
5. Undo any practice edit, save and rebuild. Press Ctrl+C in the first terminal to stop the server.

## 5. Check and publish

```powershell
python -m unittest discover -s tests -v
git diff
git status
```

Review both desktop and mobile layouts. Tab to each icon and verify its destination. For intentional changes to the approved competency list or tested labels, update the corresponding expectation in [tests/test_build.py](../tests/test_build.py). The [README](../README.md) covers optional browser tests.

Commit the changed source files and push your working branch. A push to the branch of an open pull request updates that pull request. The integration branch is `dev`. On release to `main`, GitHub Actions builds the site and uploads `dist/` to GitHub Pages. Local edits and local builds never publish by themselves.
