import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { load, validate } from '../scripts/content.mjs';
import { base, site, publish } from '../scripts/sync.mjs';

function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'portfolio-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  return dir;
}

test('public pages have unique metadata, valid links and an exact sitemap', () => {
  const {files, assets} = site();
  const titles = new Set(), descriptions = new Set(), urls = new Set();
  const css = createHash('sha256').update(readFileSync('css/portfolio.css')).digest('hex').slice(0, 12);
  for (const [file, html] of files) {
    if (!file.endsWith('.html')) continue;
    const url = base + '/' + file.replace(/index\.html$/, '');
    const schema = JSON.parse(html.match(/ld\+json">(.+?)<\/script>/s)[1]);
    assert.equal(schema.url, url);
    assert(html.includes('portfolio.css?v=' + css));
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    assert.doesNotMatch(html, /<a class="(?:button|text-link)"[^>]*>[^<]*[←↑→↓]/);
    if (file === '404.html') assert.match(html, /content="noindex"/);
    else {
      urls.add(url);
      assert(html.includes('rel="canonical" href="' + url + '"'));
      titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
      descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
    }
    const image = html.match(/property="og:image" content="([^"]+)"/)[1];
    assert(image.startsWith(base + '/') && assets.has(image.slice(base.length + 1)));
    for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const target = new URL(ref, url);
      if (target.origin !== base) continue;
      const path = target.pathname.slice(1) + (target.pathname.endsWith('/') ? 'index.html' : '');
      assert(files.has(path) || (assets.has(path) && existsSync(path)), file + ' links to ' + ref);
      if (target.hash) assert(files.get(path).includes('id="' + target.hash.slice(1) + '"'), ref);
    }
  }
  assert.equal(titles.size, urls.size);
  assert.equal(descriptions.size, urls.size);
  assert.deepEqual([...files.get('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), [...urls]);
  assert(files.get('robots.txt').includes(base + '/sitemap.xml'));
});

test('profile, credentials, competencies, metrics, icons and selected work', () => {
  const data = load();
  const html = site(data).files.get('index.html');
  assert.deepEqual(data.competencies.map(r => [r.category, ...r.items]), [
    ['Mathematics', 'Statistical Analysis', 'Probability', 'Exploratory Data Analysis', 'Machine Learning'],
    ['Programming Languages', 'Python', 'SQL'],
    ['Business Intelligence', 'Power BI', 'Metabase', 'Tableau', 'Google Sheets'],
    ['Development', 'Git', 'VS Code', 'Codex', 'Claude'],
  ]);
  for (const r of data.credentials) if (r.verification) assert(html.includes(r.verification));
  for (const label of ['GitHub', 'LinkedIn', 'Kaggle']) {
    const link = 'href="' + data.profile.profiles[label] + '" aria-label="' + label + '"><svg';
    assert.equal(html.split(link).length - 1, label === 'Kaggle' ? 1 : 2);
  }
  assert.doesNotMatch(html, /skills-track|Independent academic development/);
  assert.doesNotMatch(readFileSync('js/portfolio.js', 'utf8'), /scrollSkills/);
  for (const text of ['<h2>Résumé</h2>', 'Back to top</a>', 'October 2025', 'July 2024', 'July 2025',
    'AIBI Global', 'Greenergy Development Corp.', '<article class="feature" id="reit">',
    data.projects.find(row => row.id === 'reit').demo]) assert(html.includes(text), text);
  assert(html.indexOf('AIBI Global') < html.indexOf('Greenergy Development Corp.'));
  assert.equal(html.split('15+').length, 2);
  for (const [value, label] of [['15+', 'Business intelligence dashboards'],
    ['6', 'ISO-related procedures automated'], ['20%', 'Faster completion of deliverables']]) {
    assert(html.includes('<dt>' + value + '</dt><dd>' + label + '</dd>'));
  }
});

test('new positions sort first, optional metrics are escaped and qualifications expand', () => {
  const data = load();
  data.experience.push({id: 'later', start: '2030-03', position: 'Later role', employer: 'Example', description: 'Details'});
  data.education.push({id: 'new', qualification: 'Another degree', institution: 'University'});
  data.experience[0].metrics = [{value: '<5', label: 'QA & <review>'}];
  data.experience[0].description = '<script>alert(1)</script>';
  const html = site(data).files.get('index.html');
  assert(html.includes('March 2030</time> – Present'));
  assert(html.indexOf('Later role') < html.indexOf('AIBI Global'));
  assert(!html.split('Later role')[1].split('</li>')[0].includes('metrics'));
  assert(html.includes('Another degree'));
  assert(html.includes('<dt>&lt;5</dt><dd>QA &amp; &lt;review&gt;</dd>'));
  assert(html.indexOf('<dt>&lt;5') < html.indexOf('&lt;script&gt;alert'));
  assert(!html.includes('<script>alert'));
});

test('publishing adds routes, rich content and navigation, withdrawing removes them', t => {
  const out = join(temporary(t), 'dist');
  const data = load();
  const project = {id: 'new', slug: 'minimal', title: 'Minimal', category: 'Personal', discipline: 'Statistics',
    summary: 'Example', description: 'Overview', featured: true, published: true,
    sections: {'Results and Evaluation': '', Methodology: 'Details'}};
  data.projects.push(project);
  data.articles = [{id: 'note', slug: 'first', title: 'First', category: 'Math', date: '2024-02-29',
    modified: '2024-03-01', summary: '</script><script>alert(1)</script>', content: 'Body', published: true,
    blocks: [{code: '<example>', caption: 'Code'}, {formula: 'x²', caption: 'Square'},
      {table: [['Name'], ['Alice']], caption: 'Names'}]}];
  publish(out, data);
  const read = path => readFileSync(join(out, path), 'utf8');
  assert(read('index.html').includes('/articles/'));
  assert(read('projects/index.html').includes('/projects/minimal/'));
  const detail = read('projects/minimal/index.html');
  assert(detail.includes('Methodology'));
  assert.doesNotMatch(detail, /<img|View repository|Explore dashboard|Results and Evaluation/);
  const note = read('articles/first/index.html');
  assert(!note.includes('<script>alert'));
  for (const text of ['&lt;example&gt;', 'x²', '<td>Alice</td>', '2024-03-01']) assert(note.includes(text));
  project.published = data.articles[0].published = false;
  publish(out, data);
  for (const path of ['articles', 'projects/minimal', 'content', 'tests', 'docs', 'scripts']) {
    assert(!existsSync(join(out, path)), path);
  }
  for (const html of site(data).files.values()) assert.doesNotMatch(html, /\/articles\/|\/projects\/minimal\//);
  const cv = 'resume/Agdeppa_KristianRoger_CV.pdf';
  assert.deepEqual(readFileSync(join(out, cv)), readFileSync(cv));
});

test('last project removed hides homepage links and excludes draft assets', () => {
  const data = load();
  data.projects = [{...data.projects[0], published: false}];
  const {files, assets} = site(data);
  assert.doesNotMatch(files.get('index.html'), /#portfolio|\/projects\//);
  assert(!assets.has(data.projects[0].cover));
});

test('malformed records, dates, unsafe paths and duplicate URLs fail', () => {
  for (const [collection, field, value] of [
    ['experience', 'metrics', [{value: '6'}]], ['experience', 'metrics', '6'],
    ['experience', 'end', '2010-01'], ['experience', 'start', '2024-13'],
    ['education', 'id', 'aibi'], ['projects', 'title', ' '],
    ['projects', 'slug', 'philippine-reit-dashboard'], ['projects', 'slug', '../escape'],
    ['projects', 'cover', 'images/../secret.jpg'], ['projects', 'social', 'images/missing.png'],
    ['projects', 'published', 'false'], ['credentials', 'verification', 'javascript:alert(1)'],
    ['projects', 'blocks', [{caption: 'Sample', table: [['a'], ['b', 'c']]}]],
  ]) {
    const data = load();
    data[collection][0][field] = value;
    assert.throws(() => validate(data), field);
  }
});

test('sync retains manual HTML, handles new articles, refreshes CSS and rejects conflicting edits', t => {
  const cwd = temporary(t);
  for (const path of ['scripts', 'index.html', 'content', 'css', 'images', 'projects', 'articles', '404.html', 'sitemap.xml']) {
    if (existsSync(path)) cpSync(path, join(cwd, path), {recursive: true});
  }
  const sync = () => execFileSync(process.execPath, ['scripts/sync.mjs'], {cwd, stdio: 'pipe'});
  const read = name => readFileSync(join(cwd, name), 'utf8');
  const write = (name, text) => writeFileSync(join(cwd, name), text);
  sync();
  const original = read('index.html');
  const edit = original.replace('View CV', 'Read CV').replace('About me', 'Biography');
  write('index.html', edit);
  sync();
  assert.equal(read('index.html'), edit);
  write('css/portfolio.css', read('css/portfolio.css') + '\n/* update */');
  write('content/articles.json', JSON.stringify([{id:'a-note', slug:'a-note', title:'My note', category:'Math',
    summary:'Overview', date:'2024-02-29', content:'Body', published:true}]));
  sync();
  assert(read('index.html').includes('Biography'));
  assert.notEqual(read('index.html').match(/css\?v=\w+/)[0], original.match(/css\?v=\w+/)[0]);
  assert(read('articles/a-note/index.html').includes('My note'));
  write('content/articles.json', '[]');
  const article = read('articles/a-note/index.html');
  write('articles/a-note/index.html', article.replace('Get in touch', 'Local edit'));
  assert.throws(sync, /Check local edits/);
  assert(read('articles/a-note/index.html').includes('Local edit'));
  write('articles/a-note/index.html', article);
  sync();
  assert(!existsSync(join(cwd, 'articles/a-note/index.html')));
  write('index.html', read('index.html').replace('class="intro"', 'class="intro updated"'));
  sync();
  const profile = JSON.parse(read('content/profile.json'));
  profile.intro = 'Conflicting update';
  write('content/profile.json', JSON.stringify(profile));
  assert.throws(sync, /both HTML and data changed/);
  assert(read('index.html').includes('class="intro updated"'));
});
