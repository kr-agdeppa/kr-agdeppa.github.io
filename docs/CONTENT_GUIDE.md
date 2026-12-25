# Editing the portfolio

Edit UTF-8 JSON in `content/`. The examples below live only in this guide. Append objects inside the relevant array, separating records with commas. Use double quotes, no comments or trailing commas. Run the tests and rebuild as described in the [README](../README.md). Review the generated pages over HTTP.

## Profile and résumé

`profile.json` is a single object. Edit the name, role, introduction, homepage description, About paragraphs, independent study, public email and HTTPS profile links there. Keep the first two social links in the desired hero order. The name splits before the surname. Keep the third-person About copy and distinguish independent study from awarded credentials.

Every record except competencies needs a unique lowercase hyphenated ID. Use month precision YYYY-MM for résumé dates. Keep URLs absolute and HTTPS. Omit unknown optional fields. Array order controls education, credentials and competencies.

**Experience** goes in `experience.json`. All fields below are required except end and order. Omit end or use null for Present. Jobs sort newest first. An optional integer order takes precedence, with lower numbers first and a default of zero.

```json
{"id":"example-role","position":"Example position","employer":"Example organization","start":"2020-03","end":"2022-04","description":"Describe a verified result and its scope.","order":1}
```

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

Supply the referenced cover file or remove cover, alt and caption before building. Only published projects appear under /projects/. Featured projects also appear on the homepage, with the first in a wider layout. An optional integer order sorts ascending, default zero, with ties retaining file order.

**Articles** go in `articles.json`. The required fields are id, slug, title, summary, date, category, content and published. Optional fields include modified, tags, order, the same cover and SEO fields, sections and blocks. Use YYYY-MM-DD. Reorder in the array or use order.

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

**Publishing** requires the boolean true for published. The first published article creates /articles/, its navigation link and /articles/your-slug/. Set published to false to remove a page at the next build. Drafts still need valid fields. Rebuild and check sitemap.xml, the directory and the direct URL before deployment. Removing a published route breaks inbound links. Keep confidential drafts and assets outside this public repository.

**Images and SEO** use local paths under images/ without a leading slash. Prefer optimized 3:2 WebP covers around 1000 pixels wide with accurate alt text. JPG and PNG are also supported. Use an approximately 1200 × 630 social image or leave social out for images/share.jpg. The build creates canonical links, social tags, structured data, robots.txt and the sitemap. Give every page a distinct title and description. Check the homepage title and share graphic when changing the profile.

**Troubleshooting** Check JSON punctuation, duplicate IDs or slugs, calendar dates, filename case and image paths on build failure. For a missing page, check the publication flag, rebuild and serve dist at the domain root. If an upload fails, inspect the Pages workflow test and build logs before retrying. Never switch the upload path to the repository root.
