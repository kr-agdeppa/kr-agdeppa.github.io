import json
import re
import tempfile
import unittest
from hashlib import sha256
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree

from build import BASE, CV, build, load, validate


class Site(unittest.TestCase):
    def setUp(self):
        self.data = load()
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.out = Path(temp.name) / "dist"

    def render(self):
        build(self.data, self.out)
        return (self.out / "index.html").read_text(encoding="utf8")

    def test_links_and_metadata(self):
        self.render()
        css_version = sha256((self.out / "css/portfolio.css").read_bytes()).hexdigest()[:12]
        urls = set()
        titles, descriptions = set(), set()
        for page in self.out.rglob("*.html"):
            source = page.read_text(encoding="utf8")
            path = "/" + str(page.relative_to(self.out)).removesuffix("index.html")
            schema = json.loads(re.search(r'ld\+json">(.*?)</script>', source)[1])
            self.assertEqual(schema["url"], BASE + path)
            self.assertIn(f'rel="stylesheet" href="/css/portfolio.css?v={css_version}"', source)
            self.assertEqual(source.count("<h1"), 1)
            self.assertNotRegex(source, '<a class="(?:button|text-link)"[^>]*>[^<]*[←↑→↓]')
            if path == "/404.html":
                self.assertIn("noindex", source)
            else:
                urls.add(BASE + path)
                self.assertIn(f'rel="canonical" href="{BASE}{path}"', source)
                titles.add(re.search("<title>(.*?)</title>", source)[1])
                descriptions.add(re.search('name="description" content="([^"]+)"', source)[1])
            for ref in re.findall('(?:href|src)="([^"]+)"', source):
                target = urlsplit(urljoin(BASE + path, ref))
                if target.netloc != urlsplit(BASE).netloc:
                    continue
                file = self.out / target.path.lstrip("/")
                if file.is_dir():
                    file /= "index.html"
                self.assertTrue(file.is_file(), (path, ref))
                if target.fragment:
                    self.assertIn(f'id="{target.fragment}"', file.read_text(encoding="utf8"))
            image = re.search('property="og:image" content="([^"]+)"', source)[1]
            self.assertTrue(image.startswith(BASE + "/"))
            self.assertTrue((self.out / image[len(BASE)+1:]).is_file())
        self.assertEqual(len(titles), len(urls))
        self.assertEqual(len(descriptions), len(urls))
        self.assertEqual(urls, {loc.text for loc in ElementTree.parse(self.out / "sitemap.xml").iterfind(".//{*}loc")})
        self.assertIn(BASE + "/sitemap.xml", (self.out / "robots.txt").read_text(encoding="utf8"))
        self.assertEqual((self.out / CV[1:]).read_bytes(), Path(CV[1:]).read_bytes())

    def test_profile(self):
        html = self.render()
        for row in self.data["credentials"]:
            self.assertIn(row["verification"], html)
        self.assertEqual([r["category"] for r in self.data["competencies"]],
                         ["Mathematics", "Programming Languages", "Business Intelligence", "Development"])
        self.assertEqual([r["items"] for r in self.data["competencies"]], [
            ["Statistical Analysis", "Probability", "Exploratory Data Analysis", "Machine Learning"],
            ["Python", "SQL"], ["Power BI", "Metabase", "Tableau", "Google Sheets"],
            ["Git", "VS Code", "Codex", "Claude"]])
        self.assertNotIn("Independent academic development", html)
        self.assertIn("<h2>Résumé</h2>", html)
        self.assertIn("Back to top</a>", html)
        for label in ("GitHub", "LinkedIn", "Kaggle"):
            url = self.data["profile"]["profiles"][label]
            self.assertEqual(html.count(f'href="{url}" aria-label="{label}"><svg'), 1 if label == "Kaggle" else 2)
        self.assertNotIn("skills-track", html)
        self.assertNotIn("scrollSkills", (self.out / "js/portfolio.js").read_text(encoding="utf8"))
        self.assertEqual(html.count("15+"), 1)
        for value, label in (("15+", "Business intelligence dashboards"),
                             ("6", "ISO-related procedures automated"),
                             ("20%", "Faster completion of deliverables")):
            self.assertIn(f"<dt>{value}</dt><dd>{label}</dd>", html)
        for job in self.data["experience"]:
            if job.get("metrics"):
                self.assertLess(html.index(f'<dt>{job["metrics"][0]["value"]}</dt>'),
                                html.index(job["description"]))
        reit = next(row for row in self.data["projects"] if row["id"] == "reit")
        self.assertIn('<article class="feature" id="reit">', html)
        self.assertIn(f'href="{reit["demo"]}"', html)
        self.assertIn("October 2025", html)
        self.assertIn("July 2024", html)
        self.assertIn("July 2025", html)
        self.assertLess(html.index("AIBI Global"), html.index("Greenergy Development Corp."))

    def test_experience_text_is_escaped(self):
        job = self.data["experience"][0]
        job["description"] = "<script>alert(1)</script>"
        job["metrics"] = [{"value": "<5", "label": "QA & <review>"}]
        html = self.render()
        self.assertIn("<dt>&lt;5</dt><dd>QA &amp; &lt;review&gt;</dd>", html)
        self.assertNotIn("<script>alert", html)

    def test_growth(self):
        self.data["experience"].append(dict(id="later", start="2030-03", position="Later role",
                                            employer="Example", description="Details"))
        self.data["education"].append(dict(id="new", qualification="Another degree", institution="University"))
        html = self.render()
        self.assertIn("March 2030</time> – Present", html)
        self.assertLess(html.index("Later role"), html.index("AIBI Global"))
        self.assertIn("Another degree", html)
        self.assertNotIn("metrics", html.split("Later role")[1].split("</li>")[0])

    def test_publication(self):
        project = dict(id="new", slug="minimal", title="Minimal", category="Personal",
                       discipline="Statistics", summary="Example", description="Overview",
                       featured=True, published=True, sections={"Results and Evaluation": "", "Methodology": "Details"})
        article = dict(id="note", slug="first", title="First", category="Math", date="2024-02-29",
                       summary="</script><script>alert(1)</script>", content="Body", published=True)
        self.data["articles"] = [article]
        self.data["projects"].append(project)
        html = self.render()
        self.assertIn("/articles/", html)
        self.assertIn("/projects/minimal/", (self.out / "projects/index.html").read_text(encoding="utf8"))
        detail = (self.out / "projects/minimal/index.html").read_text(encoding="utf8")
        self.assertIn("Methodology", detail)
        for item in ("<img", "View repository", "Explore dashboard", "Results and Evaluation"):
            self.assertNotIn(item, detail)
        self.assertNotIn("<script>alert", (self.out / "articles/first/index.html").read_text(encoding="utf8"))
        article["published"] = project["published"] = False
        self.render()
        self.assertFalse((self.out / "articles").exists())
        self.assertFalse((self.out / "projects/minimal").exists())
        for file in [*self.out.rglob("*.html"), self.out / "sitemap.xml"]:
            self.assertNotIn("/articles/", file.read_text(encoding="utf8"))
            self.assertNotIn("/projects/minimal/", file.read_text(encoding="utf8"))

    def test_draft_assets_and_empty_directory(self):
        self.data["projects"] = [dict(self.data["projects"][0], published=False)]
        home = self.render()
        self.assertNotIn("#portfolio", home)
        self.assertNotIn("/projects/", home)
        self.assertFalse((self.out / self.data["projects"][0]["cover"]).exists())

    def test_invalid_content(self):
        for group, key, value in [
            ("experience", "metrics", [{"value": "6"}]), ("experience", "metrics", "6"),
            ("experience", "end", "2010-01"), ("experience", "start", "2024-13"),
            ("education", "id", "aibi"), ("projects", "title", " "),
            ("projects", "slug", "philippine-reit-dashboard"), ("projects", "slug", "../escape"),
            ("projects", "cover", "images/../secret.jpg"), ("projects", "social", "images/missing.png"),
            ("projects", "published", "false"), ("credentials", "verification", "javascript:alert(1)"),
        ]:
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                data = load()
                data[group][0][key] = value
                validate(data)
