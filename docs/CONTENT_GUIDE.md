# Editing the portfolio

Edit UTF-8 JSON in `content/`. The examples below live only in this guide. Append objects inside the relevant array, separating records with commas. Use double quotes, no comments or trailing commas. Run the tests and rebuild as described in the [README](../README.md). Review the generated pages over HTTP.

## Profile and résumé

`profile.json` is a single object. Edit the name, role, introduction, homepage description, About paragraphs, public email and HTTPS profile links there. Keep the first two social links in the desired hero order. The name splits before the surname. Keep the About copy in third person.

Every record except competencies needs a unique lowercase hyphenated ID. Use month precision YYYY-MM for résumé dates. Keep URLs absolute and HTTPS. Omit unknown optional fields. Array order controls education, credentials and competencies.

**Experience** goes in `experience.json`. All fields below are required except end and order. Omit end or use null for Present. Jobs sort newest first. An optional integer order takes precedence, with lower numbers first and a default of zero.

```json
{"id":"example-role","position":"Example position","employer":"Example organization","start":"2020-03","end":"2022-04","description":"Describe a verified result and its scope.","order":1}
```

To show results above the description, add an optional `metrics` array to the role. Each value appears on its own line with the label directly below. Use strings for both fields so units and symbols like `15+` or `20%` stay intact. Omit the array for roles without figures.

For example, add `"metrics": [{"value": "15+", "label": "business intelligence dashboards"}],` immediately before `"description"` in the same object. Keep the description in plain text and explain what contributed to each result.

**Education** goes in `education.json`. Only id, qualification and institution are required. Distinction, dates and verification are optional.

```json
{"id":"example-degree","qualification":"Example degree","institution":"Example university","distinction":"Example distinction","start":"2016-06","end":"2020-03","verification":"https://example.org/degree"}
```

**Credentials** go in `credentials.json`. Only id, name and issuer are required. Include issued, expires and verification only when verified.

```json
{"id":"example-credential","name":"Example certificate","issuer":"Example institute","issued":"2024-01","expires":"2027-01","verification":"https://example.org/credential"}
```

**Competencies** go in `competencies.json`. Both fields are required. Use the desired reading order and keep items nonempty. Update the corresponding approved-content test when changing the matrix.

```json
{"category":"Example category","items":["First competency","Second competency"]}
```

## Projects and research

Use `projects.json` for both categories. The academic example shows all required fields. The personal example includes optional fields. Use stable unique lowercase slugs separated by hyphens. The slug controls the URL, while the ID also provides the card anchor. Preserve existing slugs and the reit ID for inbound links.

```json
[
  {
    "id":"sample-study","slug":"sample-study","title":"Sample Study",
    "category":"Academic","discipline":"Statistics","summary":"A research question.",
    "description":"Explain the objective and approach.","published":false,"featured":false
  },
  {
    "id":"sample-tool","slug":"sample-tool","title":"Sample Tool",
    "category":"Personal","discipline":"Data visualization","summary":"What the tool shows.",
    "description":"Explain the data and design.","published":false,"featured":true,"order":2,
    "cover":"images/portfolio/sample.webp","alt":"Describe the chart and its axes","caption":"Source and period",
    "repository":"https://example.org/source","demo":"https://example.org/demo",
    "sections":{"Methodology":"Describe the method.","Limitations":"Describe the limits."},
    "seoTitle":"Sample Tool | KRA","seoDescription":"A unique page description.","social":"images/share.jpg"
  }
]
```

Supply the referenced cover file or remove cover, alt and caption before building. Only published projects appear under /projects/. Featured projects also appear on the homepage, with the first in a wider layout. An optional integer order sorts ascending, default zero, with ties retaining file order. The Philippine REIT Dashboard leads Selected Work because it has `"order": -1`. A demo URL on the lead project adds a direct link from the homepage. Update the lead project test if you change this choice.

## How to publish your first article

**Research & Articles** appears automatically when at least one article has `"published": true` at build time. It links to the article directory. You author articles in [content/articles.json](../content/articles.json). There is no web editor or separate navigation setting.

### 1. Open the repository

Open the folder containing `build.py` in VS Code. In its PowerShell terminal, run `git status` and check the branch. While PR #12 is open, use `feature/portfolio-content-architecture` to preview this version. Once the feature is in `dev`, start new article branches from an updated `dev`. Use Python 3.10 or newer. If Windows uses the Python launcher, substitute `py -3` for `python` below.

### 2. Write a draft

Open `content/articles.json`. If it contains only `[]`, replace those two characters with the entire example below. If it already contains articles, keep the outer brackets and append just the new object between braces, separated from the previous object by a comma.

```json
[
  {
    "id": "note-weighted-means",
    "slug": "weighted-means",
    "title": "When should you weight an average?",
    "summary": "How group size changes the average across two teams.",
    "date": "2026-12-26",
    "category": "Statistics",
    "content": "Two teams average 10 and 20 minutes per task. Their simple average is 15 minutes.\n\nIf the first team completed nine tasks and the second completed one, the average across all ten tasks is (9 × 10 + 1 × 20) / 10 = 11 minutes.",
    "published": false
  }
]
```

Replace all eight fields with your own values. Use a unique ID and a stable slug made from lowercase letters, numbers and hyphens. The slug becomes part of the link. The summary appears in the directory and above the article body. Write plain text, use `\n\n` between paragraphs and escape quotation marks inside text as `\"`. Use a real date in YYYY-MM-DD format. A future date does not schedule publication.

Save as UTF-8. Keep private drafts outside Git. **This repository is public** and anyone can read committed drafts even when the website omits them.

### 3. Preview locally

Temporarily set `"published": true` on the article and save. Use the boolean without quotation marks. Run each command from the repository root and stop if any check fails.

```powershell
python -m json.tool content/articles.json
python -m unittest discover -s tests -v
python build.py
python -m http.server 8000 --directory dist
```

Open [the homepage](http://localhost:8000/) and select **Research & Articles**. Check [the directory](http://localhost:8000/articles/) and open the title. The example leads to [the article](http://localhost:8000/articles/weighted-means/). Substitute your slug for `weighted-means`. Check both URLs in [the sitemap](http://localhost:8000/sitemap.xml). After edits, rerun `python build.py` in a second terminal and refresh the page. Press Ctrl+C in the server terminal to stop it.

### 4. Publish or keep drafting

For a draft, restore `"published": false`, save and rebuild. For publication, leave it true, remove any sample content and rerun the checks above. Review the diff and commit only the intended source files. For a text-only article on your working branch, run the following.

```powershell
git diff -- content/articles.json
git add content/articles.json
git commit -m "Publish weighted means article"
git push -u origin HEAD
```

Use a commit message matching your article. Include any new image files if needed. Pushing to an existing PR branch updates that PR. Otherwise open a pull request into `dev`. The normal release goes from `dev` to `main`. After the **Deploy static content to Pages** workflow succeeds on `main`, visit the [live homepage](https://kr-agdeppa.github.io/) and follow the new link. Do not commit `dist/`.

### 5. Update or unpublish

Edit the same record to preserve its URL. Optionally add `modified` on or after the publication date. To withdraw it, set `published` to false and repeat the build and release steps. With zero published articles, the directory and navigation link disappear. If the tab is missing locally, check the flag, branch and build output, then confirm the server is serving `dist/`.

## Optional article fields

Add `modified`, `tags`, `order`, cover and SEO fields, sections or blocks to the same object as needed. Reorder articles in the array or use a lower integer order to list an article earlier. This example shows a single object inside the array.

```json
{
  "id":"sample-note","slug":"sample-note","title":"Sample Note","summary":"Describe the question.",
  "date":"2026-01-12","modified":"2026-01-18","category":"Probability","tags":["Variance"],
  "content":"Opening paragraph.\n\nSecond paragraph.","published":false,
  "blocks":[
    {"formula":"Var(X) = E[X²] − E[X]²","caption":"Variance identity"},
    {"code":"print(sum(values))","caption":"Summing the sample"},
    {"table":[["Group","Count"],["A","3"]],"caption":"Illustrative counts"}
  ]
}
```

**Case studies** use the optional sections object in reading order. Supported headings are Executive Overview, Problem Statement, Data Sources and Assumptions, Research Objectives, Methodology, Mathematical or Statistical Framework, System Architecture, Implementation, Results and Evaluation, Individual Contributions, Limitations, Future Improvements, References and Supporting Resources. Blank sections disappear. Use plain text with double newlines between paragraphs. Markup is escaped. Optional blocks follow the sections. Each needs a caption and one of code, Unicode formula or a rectangular table of strings with a header row. Use a cover with a caption for a figure.

**Images and SEO** use local paths under images/ without a leading slash. Prefer optimized 3:2 WebP covers around 1000 pixels wide with accurate alt text. JPG and PNG are also supported. Use an approximately 1200 × 630 social image or leave social out for images/share.jpg. The build creates canonical links, social tags, structured data, robots.txt and the sitemap. Give every page a distinct title and description. Check the homepage title and share graphic when changing the profile.

**Troubleshooting** Check JSON punctuation, duplicate IDs or slugs, calendar dates, filename case and image paths on build failure. For a missing page, check the publication flag, rebuild and serve dist at the domain root. If an upload fails, inspect the Pages workflow test and build logs before retrying. Never switch the upload path to the repository root.
