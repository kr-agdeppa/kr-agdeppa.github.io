"""Generate the GitHub Pages artifact from plain text and trusted layouts."""
import json
import re
import shutil
from datetime import date
from hashlib import sha256
from html import escape as esc
from pathlib import Path
from string import Template
from urllib.parse import urlsplit

BASE = "https://kr-agdeppa.github.io"
CV = "/resume/Agdeppa_KristianRoger_CV.pdf"
FIELDS = {
    "experience": "id position employer start description",
    "education": "id qualification institution",
    "credentials": "id name issuer",
    "competencies": "category",
    "projects": "id slug title category discipline summary description",
    "articles": "id slug title category summary date content",
}
SECTIONS = ("Executive Overview", "Problem Statement", "Data Sources and Assumptions",
            "Research Objectives", "Methodology", "Mathematical or Statistical Framework",
            "System Architecture", "Implementation", "Results and Evaluation",
            "Individual Contributions", "Limitations", "Future Improvements",
            "References", "Supporting Resources")


def load():
    return {key: json.loads(Path(f"content/{key}.json").read_text(encoding="utf8"))
            for key in ("profile", *FIELDS)}


def require(row, fields):
    for key in fields.split():
        if not isinstance(row.get(key), str) or not row[key].strip():
            raise ValueError(f"Missing or invalid {key} in {row.get('id', 'record')}")


def external(url):
    parts = urlsplit(url)
    if (parts.scheme != "https" or not parts.hostname or parts.username is not None
            or re.search(r"[\s\\\x00-\x1f]", url) or parts.port == 0):
        raise ValueError(f"Invalid HTTPS URL: {url}")
    return esc(url)


def validate(data):
    profile = data["profile"]
    require(profile, "name role intro description email")
    if not isinstance(profile.get("about"), list) or not profile["about"] or not all(
            isinstance(p, str) and p.strip() for p in profile["about"]):
        raise ValueError("Missing about paragraphs")
    if not re.fullmatch(r"[\w.+-]+@[\w.-]+", profile["email"]):
        raise ValueError("Invalid email")
    require(profile["profiles"], "GitHub LinkedIn")
    for url in profile["profiles"].values():
        external(url)
    ids = set("top main hero name about about-title ink gold services portfolio contact".split())
    slugs = set()
    for group, fields in FIELDS.items():
        for row in data[group]:
            require(row, fields)
            for key, used in (("id", ids), ("slug", slugs)):
                if key in row:
                    value = row[key]
                    if not re.fullmatch("[a-z0-9]+(-[a-z0-9]+)*", value) or value in used:
                        raise ValueError(f"Invalid or duplicate {key}: {value}")
                    used.add(value)
            if group == "experience" and "metrics" in row:
                if not isinstance(row["metrics"], list):
                    raise ValueError("Expected a list of experience metrics")
                for metric in row["metrics"]:
                    if not isinstance(metric, dict):
                        raise ValueError("Expected an experience metric with a value and label")
                    require(metric, "value label")
            if group == "competencies" and (not isinstance(row.get("items"), list)
                    or not row["items"] or not all(isinstance(x, str) and x.strip() for x in row["items"])):
                raise ValueError("Empty competency category")
            if type(row.get("order", 0)) is not int:
                raise ValueError("Expected integer order")
            for key in ("verification", "repository", "demo"):
                if key in row:
                    external(row[key])
            for start, end in (("start", "end"), ("issued", "expires"), ("date", "modified")):
                for key in (start, end):
                    if key in row and row[key] is not None:
                        value = row[key]
                        fmt = r"\d{4}-\d\d-\d\d" if start == "date" else r"\d{4}-\d\d"
                        if not re.fullmatch(fmt, value):
                            raise ValueError(f"Invalid {key}: {value}")
                        date.fromisoformat(value if start == "date" else value + "-01")
                if row.get(end) and row[end] < row.get(start, ""):
                    raise ValueError(f"{end} before {start}")
            if group not in ("articles", "projects"):
                continue
            if "tags" in row and (not isinstance(row["tags"], list) or
                                  not all(isinstance(tag, str) and tag.strip() for tag in row["tags"])):
                raise ValueError("Invalid tags")
            if type(row.get("published")) is not bool:
                raise ValueError("Expected boolean published")
            if group == "projects":
                if row["category"] not in ("Academic", "Personal") or type(row.get("featured")) is not bool:
                    raise ValueError("Invalid category or featured flag")
            for heading, body in row.get("sections", {}).items():
                if heading not in SECTIONS or not isinstance(body, str):
                    raise ValueError(f"Invalid case study section: {heading}")
            for key in ("cover", "social"):
                if key in row:
                    path = row[key]
                    if not re.fullmatch(r"images/(?:[\w-]+/)*[\w@-]+\.(?:jpg|png|webp)", path) or not Path(path).is_file():
                        raise ValueError(f"Invalid image: {path}")
                    if key == "cover":
                        require(row, "alt")
            for key in ("seoTitle", "seoDescription"):
                if key in row:
                    require(row, key)


def paragraphs(text):
    return "".join(f"<p>{esc(p)}</p>" for p in text.split("\n\n") if p.strip())


def stamp(value):
    label = date.fromisoformat(value + "-01").strftime("%B %Y") if len(value) == 7 else value
    return f'<time datetime="{value}">{label}</time>'


def job(row):
    current = "" if row.get("end") else ' class="current"'
    end = stamp(row["end"]) if not current else "Present"
    metrics = "".join(f'<div><dt>{esc(m["value"])}</dt><dd>{esc(m["label"])}</dd></div>'
                      for m in row.get("metrics", []))
    if metrics:
        metrics = f'<dl class="metrics">{metrics}</dl>'
    return (f'<li{current}><p class="date">{stamp(row["start"])} – {end}</p>'
            f'<h4>{esc(row["position"])}</h4><p>{esc(row["employer"])}</p>'
            f'{metrics}{paragraphs(row["description"])}</li>')


def qualification(row):
    title = esc(row.get("name") or row["qualification"])
    if "verification" in row:
        title = f'<a href="{external(row["verification"])}">{title}</a>'
    details = [esc(row.get("issuer") or row["institution"])]
    if row.get("distinction"):
        details.append(esc(row["distinction"]))
    for key in ("start", "end", "issued", "expires"):
        if row.get(key):
            details.append(f"{key.title()} {stamp(row[key])}")
    return f'<div class="entry"><h4>{title}</h4><p>{" · ".join(details)}</p></div>'


def cover(row, lazy=True):
    if "cover" not in row:
        return ""
    loading = ' loading="lazy"' if lazy else ' fetchpriority="high"'
    return f'<img{loading} src="/{row["cover"]}" width="1000" height="666" alt="{esc(row["alt"])}">'


def label(row):
    items = [row["category"], row.get("discipline"), *row.get("tags", [])]
    return '<p class="label">' + " · ".join(esc(x) for x in items if x) + "</p>"


def card(row, group="projects", feature=False, lazy=True):
    kind = "feature" if feature and row.get("cover") else "project"
    heading = "h3" if group == "projects" else "h2"
    demo = ""
    if feature and row.get("demo"):
        demo = f'<a class="text-link" href="{external(row["demo"])}">Open live demo</a>'
    return (f'<article class="{kind}" id="{row["id"]}">{cover(row, lazy)}<div>{label(row)}'
            f'<{heading}><a href="/{group}/{row["slug"]}/">{esc(row["title"])}</a></{heading}>'
            f'{paragraphs(row["summary"])}{demo}</div></article>')


def blocks(row):
    html = ""
    for block in row.get("blocks", []):
        require(block, "caption")
        caption = esc(block["caption"])
        if "code" in block:
            require(block, "code")
            body = f'<pre tabindex="0"><code>{esc(block["code"])}</code></pre>'
        elif "formula" in block:
            require(block, "formula")
            body = f'<p>{esc(block["formula"])}</p>'
        elif "table" in block:
            rows = block["table"]
            if not isinstance(rows, list) or len(rows) < 2 or not all(
                    isinstance(r, list) and r and len(r) == len(rows[0]) for r in rows):
                raise ValueError("Expected table headers and matching rows")
            headers = "".join(f'<th scope="col">{esc(cell)}</th>' for cell in rows[0])
            cells = "".join("<tr>" + "".join(f"<td>{esc(cell)}</td>" for cell in r) + "</tr>" for r in rows[1:])
            body = f'<table tabindex="0"><caption>{caption}</caption><thead><tr>{headers}</tr></thead><tbody>{cells}</tbody></table>'
            html += body
            continue
        else:
            raise ValueError("Expected code, formula or table")
        html += f'<figure>{body}<figcaption>{caption}</figcaption></figure>'
    return html


def detail(row, group, heading):
    links = "".join(f'<p><a href="{external(row[k])}">{name}</a></p>'
                    for k, name in (("repository", "View repository"), ("demo", "Explore dashboard")) if k in row)
    dates = " · ".join(f'{name} {stamp(row[k])}' for k, name in
                       (("date", "Published"), ("modified", "Updated")) if row.get(k))
    sections = "".join(f'<h2>{esc(k)}</h2>{paragraphs(v)}'
                       for k, v in row.get("sections", {}).items() if v.strip())
    image = cover(row, False)
    if image and row.get("caption"):
        image = f'<figure>{image}<figcaption>{esc(row["caption"])}</figcaption></figure>'
    return (f'<article class="wrap reading"><a class="text-link" href="/{group}/">Back to {esc(heading)}</a>'
            f'<h1>{esc(row["title"])}</h1>{label(row)}{dates}<p class="intro">{esc(row["summary"])}</p>'
            f'{image}{paragraphs(row["content" if group == "articles" else "description"])}'
            f'{sections}{blocks(row)}{links}</article>')


def home(data, featured, profiles):
    profile = data["profile"]
    first, last = esc(profile["name"]).rsplit(" ", 1)
    matrix = ""
    for row in data["competencies"]:
        items = "".join(f"<li>{esc(x)}</li>" for x in row["items"])
        matrix += f'<div><h3>{esc(row["category"])}</h3><ul>{items}</ul></div>'
    work = ""
    if featured:
        rest = "".join(card(row) for row in featured[1:])
        grid = f'<div class="projects">{rest}</div>' if rest else ""
        work = ('<section id="portfolio" class="work"><div class="wrap"><h2>Selected work</h2>'
                '<a class="text-link" href="/projects/">All projects</a>'
                f'{card(featured[0], feature=True)}{grid}</div></section>')
    jobs = sorted(data["experience"], key=lambda x: x["start"], reverse=True)
    selected = '<a class="text-link" href="#portfolio">Selected work</a>' if featured else ""
    return Template(Path("layouts/home.html").read_text(encoding="utf8")).substitute(
        selected=selected,
        first=first, last=last, name=esc(profile["name"]), role=esc(profile["role"]),
        intro=esc(profile["intro"]), cv=CV, profiles=profiles,
        about="".join(map(paragraphs, profile["about"])), waves=Path("layouts/waves.svg").read_text(encoding="utf8"),
        matrix=matrix, experience="".join(map(job, sorted(jobs, key=lambda x: x.get("order", 0)))),
        education="".join(map(qualification, data["education"])),
        credentials="".join(map(qualification, data["credentials"])), work=work)


def build(data, out=Path("dist")):
    validate(data)
    profile = data["profile"]
    name = profile["name"]
    person = {"@type": "Person", "name": name, "sameAs": list(profile["profiles"].values())}
    profiles = []
    for label, url in profile["profiles"].items():
        if label in ("GitHub", "LinkedIn", "Kaggle"):
            icon = Path(f"layouts/{label.lower()}.svg").read_text(encoding="utf8")
            profiles.append(f'<a class="social-icon" href="{external(url)}" aria-label="{label}">{icon}</a>')
        else:
            profiles.append(f'<a href="{external(url)}">{esc(label)}</a>')
    layout = Template(Path("layouts/page.html").read_text(encoding="utf8"))
    css_version = sha256(Path("css/portfolio.css").read_bytes()).hexdigest()[:12]
    files = {"images/bootstrap-icons-license.txt", "images/xing.png", "apple-touch-icon.png", "images/share.jpg", "images/kristian-agdeppa.webp",
             "css/portfolio.css", "js/portfolio.js", CV[1:]}
    pages = {}
    nav = {"/": "Home", "/#about": "About"}
    groups = {}
    for group, heading in (("projects", "Projects"), ("articles", "Research & Articles")):
        rows = [row for row in data[group] if row["published"]]
        if rows:
            groups[group] = sorted(rows, key=lambda row: row.get("order", 0))
            nav[f"/{group}/"] = heading
    nav.update({CV: "Résumé", "#contact": "Contact"})

    def page(path, title, description, body, schema, social="images/share.jpg"):
        url = BASE + path
        canonical = (f'<link rel="canonical" href="{url}">' if path != "/404.html"
                     else '<meta name="robots" content="noindex">')
        links = []
        for href, text in nav.items():
            attr = ' class="contact-link"' if href == "#contact" else ""
            if path == href:
                attr = ' aria-current="page"'
            elif href in ("/articles/", "/projects/") and path.startswith(href):
                attr = ' aria-current="location"'
            links.append(f'<a href="{href}"{attr}>{esc(text)}</a>')
        structured = {"@context": "https://schema.org", "url": url, "name": title,
                      "description": description, **schema}
        pages[path] = layout.substitute(
            css_version=css_version, nav="".join(links), title=esc(title), description=esc(description), url=url,
            canonical=canonical, image=BASE + "/" + social, body=body, name=esc(name),
            kind="article" if schema["@type"] == "Article" else "website",
            schema=json.dumps(structured).replace("<", "\\u003c"),
            email=esc(profile["email"]), profiles="".join(profiles))

    featured = [r for r in groups.get("projects", []) if r["featured"]]
    page("/", "KRA | " + profile["role"], profile["description"],
         home(data, featured, "".join(profiles[:2])), {"@type": "ProfilePage", "mainEntity": person})
    for group, rows in groups.items():
        path = f"/{group}/"
        heading = nav[path]
        body = f'<div class="wrap directory"><h1>{esc(heading)}</h1>'
        if group == "projects":
            description = f"Explore {name}’s projects, methods and supporting resources."
            first = True
            for category in ("Academic", "Personal"):
                matches = [r for r in rows if r["category"] == category]
                cards = "".join(card(r, lazy=not first or i > 0) for i, r in enumerate(matches))
                if cards:
                    first = False
                    body += f'<h2>{category} Projects</h2><div class="projects">{cards}</div>'
        else:
            description = f"Research notes and articles by {name}."
            body += "".join(card(r, group) for r in rows)
        page(path, heading + " | " + name, description, body + "</div>", {"@type": "CollectionPage"})
        for row in rows:
            files.update(row[k] for k in ("cover", "social") if k in row)
            schema = {"@type": "CreativeWork", "name": row["title"]}
            if group == "articles":
                schema.update({"@type": "Article", "headline": row["title"],
                               "author": person, "datePublished": row["date"]})
                if row.get("modified"):
                    schema["dateModified"] = row["modified"]
            page(path + row["slug"] + "/", row.get("seoTitle", row["title"] + " | " + name),
                 row.get("seoDescription", row["summary"]), detail(row, group, heading),
                 schema, row.get("social", "images/share.jpg"))

    urls = "".join(f"<url><loc>{BASE}{path}</loc></url>\n" for path in pages)
    page("/404.html", "Page not found | " + name, "This page could not be found.",
         '<div class="wrap reading"><h1>Page not found</h1><a href="/">Return home</a></div>',
         {"@type": "WebPage"})
    if out.exists():
        shutil.rmtree(out)
    for asset in files:
        (out / asset).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(asset, out / asset)
    for path, html in pages.items():
        target = out / (path[1:] + "index.html" if path.endswith("/") else "404.html")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(html, encoding="utf8")
    (out / "sitemap.xml").write_text(f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n', encoding="utf8")
    (out / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n", encoding="utf8")


if __name__ == "__main__":
    build(load())
