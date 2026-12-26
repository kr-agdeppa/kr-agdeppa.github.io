// The checked-in HTML works by itself. Only refresh a data block when its inputs change.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { load, validate } from './content.mjs';
import { byOrder, detail, directory, escape, home } from './render.mjs';

export const base = 'https://kr-agdeppa.github.io';
const cv = '/resume/Agdeppa_KristianRoger_CV.pdf';
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 12);
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const block = /<!-- sync:(\w+)(?: ([a-f0-9]+))? -->([\s\S]*?)<!-- end -->/g;

function syncBlocks(html, values, file) {
  const missing = new Set(Object.keys(values));
  const result = html.replace(block, (original, key, previous, current) => {
    if (!missing.delete(key)) throw new Error(file + ': unexpected or duplicate block ' + key);
    const next = '\n' + values[key].trim() + '\n';
    const version = hash(next);
    if (previous === version) return original;
    if (previous && hash(current) !== previous && current !== next) {
      throw new Error(file + ': both HTML and data changed in ' + key + '. Reconcile edits before syncing.');
    }
    return `<!-- sync:${key} ${version} -->${next}<!-- end -->`;
  });
  if (missing.size) throw new Error(file + ': missing blocks ' + [...missing].join(', '));
  return result;
}

function metadata(path, title, description, schema, image = 'images/share.jpg') {
  const url = base + path;
  const json = JSON.stringify({'@context': 'https://schema.org', url, name: title, description, ...schema})
    .replaceAll('<', '\\u003c');
  const canonical = path === '/404.html' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`;
  const kind = schema['@type'] === 'Article' ? 'article' : 'website';
  return `  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  ${canonical}
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${base}/${image}">
  <meta property="og:type" content="${kind}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(title)}">
  <meta name="twitter:description" content="${escape(description)}">
  <meta name="twitter:image" content="${base}/${image}">
  <script type="application/ld+json">${json}</script>`;
}

function shell(html) {
  return html.replace(/<main id="main">[\s\S]*?<\/main>/,
    '<main id="main">\n<!-- sync:body --><!-- end -->\n</main>').replace(block, '<!-- sync:$1 --><!-- end -->');
}

export function site(data = load()) {
  validate(data);
  const { profile } = data;
  const name = profile.name;
  const person = {'@type': 'Person', name, sameAs: Object.values(profile.profiles)};
  const assets = new Set(['images/bootstrap-icons-license.txt', 'images/xing.png', 'apple-touch-icon.png',
    'images/share.jpg', 'images/kristian-agdeppa.webp', 'css/portfolio.css', 'js/portfolio.js', cv.slice(1)]);
  const cssVersion = hash(readFileSync('css/portfolio.css'));
  const groups = {};
  const nav = { '/': 'Home', '/#about': 'About' };
  for (const [key, title] of Object.entries({projects: 'Projects', articles: 'Research & Articles'})) {
    const rows = data[key].filter(row => row.published).sort(byOrder);
    if (rows.length) {
      groups[key] = rows;
      nav['/' + key + '/'] = title;
    }
  }
  nav[cv] = 'Résumé';
  nav['#contact'] = 'Contact';
  const { social, email, ...homepage } = home(data, groups.projects ?? []);
  const brand = `<a class="brand" href="/" aria-label="KRA, ${escape(name)} home">KRA</a>`;
  const portrait = `<img class="portrait" fetchpriority="high" src="/images/kristian-agdeppa.webp" width="720" height="720" alt="${escape(name)}">`;
  const files = new Map();
  const urls = [];
  const secondary = shell(read('index.html'));

  function page(path, title, description, schema, body, image) {
    const file = path === '/404.html' ? '404.html' : path.slice(1) + 'index.html';
    if (path !== '/404.html') urls.push(base + path);
    const links = Object.entries(nav).map(([href, text]) => {
      let attr = href === '#contact' ? ' class="contact-link"' : '';
      if (path === href) attr = ' aria-current="page"';
      else if (['/projects/', '/articles/'].includes(href) && path.startsWith(href)) attr = ' aria-current="location"';
      return `<a href="${href}"${attr}>${escape(text)}</a>`;
    });
    const values = { meta: metadata(path, title, description, schema, image), nav: links.join('\n'),
      email, social, brand, ...(path === '/' ? { ...homepage, portrait } : { body }) };
    // Keep asset URLs usable when opening index.html directly. A 404 can load at any depth.
    const prefix = path === '/404.html' ? '/' : '../'.repeat(file.split('/').length - 1);
    const assetsPattern = /((?:href|src)=")(?:\/|(?:\.\.\/)*)((?:images|css|js|resume)\/|apple-touch-icon.png)/g;
    const local = html => html.replace(assetsPattern, '$1' + prefix + '$2');
    for (const key in values) values[key] = local(values[key]);
    const source = existsSync(file) ? read(file) : local(secondary);
    const html = syncBlocks(source, values, file);
    files.set(file, html.replace(/portfolio\.css\?v=[a-f0-9]+/, 'portfolio.css?v=' + cssVersion));
  }

  page('/', 'KRA | ' + profile.role, profile.description, {'@type': 'ProfilePage', mainEntity: person});
  for (const [group, rows] of Object.entries(groups)) {
    const path = '/' + group + '/';
    const heading = nav[path];
    const summary = group === 'projects' ? `Explore ${name}’s projects, methods and supporting resources.`
      : 'Research notes and articles by ' + name + '.';
    page(path, heading + ' | ' + name, summary, {'@type': 'CollectionPage'}, directory(group, heading, rows));
    for (const row of rows) {
      if (row.cover) assets.add(row.cover);
      if (row.social) assets.add(row.social);
      const schema = group === 'projects' ? {'@type': 'CreativeWork', name: row.title}
        : {'@type': 'Article', name: row.title, headline: row.title, author: person,
          datePublished: row.date, dateModified: row.modified ?? undefined};
      page(path + row.slug + '/', row.seoTitle ?? row.title + ' | ' + name,
        row.seoDescription ?? row.summary, schema, detail(row, group, heading), row.social);
    }
  }
  page('/404.html', 'Page not found | ' + name, 'This page could not be found.', {'@type': 'WebPage'},
    '<div class="wrap reading"><h1>Page not found</h1><a href="/">Return home</a></div>');
  files.set('sitemap.xml', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(url => `<url><loc>${url}</loc></url>\n`).join('') + '</urlset>\n');
  files.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
  return { files, assets };
}

function write(path, contents) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents);
}

export function publish(out, data) {
  const { files, assets } = site(data);
  rmSync(out, { recursive: true, force: true });
  for (const file of assets) {
    mkdirSync(dirname(join(out, file)), { recursive: true });
    copyFileSync(file, join(out, file));
  }
  for (const [file, html] of files) write(join(out, file), html);
}

function sync() {
  const { files } = site();
  const previous = existsSync('sitemap.xml') ? read('sitemap.xml') : '';
  const stale = [];
  const skeleton = html => html.replace(block, '<!-- sync:$1 --><!-- end -->')
    .replaceAll('../', '').replace(/portfolio\.css\?v=[a-f0-9]+/, 'portfolio.css');
  const expected = skeleton(shell(read('index.html')));
  for (const [, url] of previous.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const route = url.slice(base.length);
    if (!url.startsWith(base) || !/^\/(projects|articles)\/([a-z0-9-]+\/)?$/.test(route)) continue;
    const file = route.slice(1) + 'index.html';
    if (files.has(file) || !existsSync(file)) continue;
    const html = read(file);
    if (skeleton(html) !== expected || [...html.matchAll(block)].some(([, , id, body]) => hash(body) !== id)) {
      throw new Error('Check local edits before removing ' + file);
    }
    stale.push(file);
  }
  for (const [file, html] of files) if (!existsSync(file) || read(file) !== html) write(file, html);
  for (const file of stale) rmSync(file);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.includes('--publish')) publish('dist');
  else sync();
}
