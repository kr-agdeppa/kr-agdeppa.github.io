import { readFileSync } from 'node:fs';

export const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

const paragraphs = value => value.split('\n\n').filter(p => p.trim()).map(p => '<p>' + escape(p) + '</p>').join('\n');
const month = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function stamp(date) {
  const label = date.length === 7 ? month.format(new Date(date + '-01')) : date;
  return `<time datetime="${date}">${label}</time>`;
}

function job(row) {
  const metrics = (row.metrics ?? []).map(m =>
    `<div><dt>${escape(m.value)}</dt><dd>${escape(m.label)}</dd></div>`).join('\n');
  return `<li${row.end ? '' : ' class="current"'}>
  <p class="date">${stamp(row.start)} – ${row.end ? stamp(row.end) : 'Present'}</p>
  <h4>${escape(row.position)}</h4>
  <p>${escape(row.employer)}</p>
${metrics ? '<dl class="metrics">' + metrics + '</dl>' : ''}
  ${paragraphs(row.description)}
</li>`;
}

function qualification(row) {
  const title = escape(row.name ?? row.qualification);
  const link = row.verification ? `<a href="${escape(row.verification)}">${title}</a>` : title;
  const details = [row.issuer ?? row.institution, row.distinction].filter(Boolean).map(escape);
  for (const key of ['start', 'end', 'issued', 'expires']) {
    if (row[key]) details.push(key[0].toUpperCase() + key.slice(1) + ' ' + stamp(row[key]));
  }
  return `<div class="entry"><h4>${link}</h4><p>${details.join(' · ')}</p></div>`;
}

function cover(row, lazy) {
  if (!row.cover) return '';
  const loading = lazy ? 'loading="lazy"' : 'fetchpriority="high"';
  return `<img ${loading} src="/${row.cover}" width="1000" height="666" alt="${escape(row.alt)}">`;
}

function label(row) {
  const parts = [row.category, row.discipline, ...(row.tags ?? [])].filter(Boolean);
  return `<p class="label">${parts.map(escape).join(' · ')}</p>`;
}

function card(row, group, featured = false, lazy = true) {
  const kind = featured && row.cover ? 'feature' : 'project';
  const h = group === 'projects' ? 'h3' : 'h2';
  const demo = featured && row.demo ? `<a class="text-link" href="${escape(row.demo)}">Open live demo</a>` : '';
  return `<article class="${kind}" id="${row.id}">
${cover(row, lazy)}
  <div>
    ${label(row)}
    <${h}><a href="/${group}/${row.slug}/">${escape(row.title)}</a></${h}>
    ${paragraphs(row.summary)}${demo}
  </div>
</article>`;
}

export function directory(group, heading, rows) {
  let cards = '';
  if (group === 'projects') {
    for (const category of ['Academic', 'Personal']) {
      const matches = rows.filter(r => r.category === category);
      if (!matches.length) continue;
      const items = matches.map((r, i) => card(r, group, false, Boolean(cards || i)));
      cards += `<h2>${category} Projects</h2>\n<div class="projects">\n${items.join('\n')}\n</div>\n`;
    }
  } else {
    cards = rows.map(r => card(r, group)).join('\n');
  }
  return `<div class="wrap directory">\n<h1>${escape(heading)}</h1>\n${cards}</div>`;
}

function block(item) {
  const caption = escape(item.caption);
  if (item.table) {
    const [head, ...rows] = item.table;
    const keys = head.map(c => `<th scope="col">${escape(c)}</th>`).join('');
    const body = rows.map(r => '<tr>' + r.map(c => `<td>${escape(c)}</td>`).join('') + '</tr>').join('');
    return `<table tabindex="0"><caption>${caption}</caption><thead><tr>${keys}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const body = item.code ? `<pre tabindex="0"><code>${escape(item.code)}</code></pre>` : `<p>${escape(item.formula)}</p>`;
  return `<figure>${body}<figcaption>${caption}</figcaption></figure>`;
}

export function detail(row, group, heading) {
  const links = [['repository', 'View repository'], ['demo', 'Explore dashboard']]
    .filter(([key]) => row[key]).map(([key, text]) => `<p><a href="${escape(row[key])}">${text}</a></p>`);
  const dates = [['date', 'Published'], ['modified', 'Updated']]
    .filter(([key]) => row[key]).map(([key, text]) => text + ' ' + stamp(row[key]));
  const sections = Object.entries(row.sections ?? {}).filter(([, body]) => body.trim())
    .map(([key, body]) => `<h2>${escape(key)}</h2>${paragraphs(body)}`);
  let image = cover(row, false);
  if (image && row.caption) image = `<figure>${image}<figcaption>${escape(row.caption)}</figcaption></figure>`;
  return `<article class="wrap reading">
  <a class="text-link" href="/${group}/">Back to ${escape(heading)}</a>
  <h1>${escape(row.title)}</h1>
  ${label(row)}${dates.join(' · ')}
  <p class="intro">${escape(row.summary)}</p>
${image}
  ${paragraphs(group === 'articles' ? row.content : row.description)}
${sections.join('\n')}
${(row.blocks ?? []).map(block).join('\n')}
${links.join('\n')}
</article>`;
}

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

export function home(data, projects) {
  const { profile } = data;
  const profiles = Object.entries(profile.profiles).map(([key, url]) => {
    if (!['GitHub', 'LinkedIn', 'Kaggle'].includes(key)) return `<a href="${escape(url)}">${escape(key)}</a>`;
    const icon = readFileSync('images/' + key.toLowerCase() + '.svg', 'utf8').trim();
    return `<a class="social-icon" href="${escape(url)}" aria-label="${key}">${icon}</a>`;
  });
  const [lead, ...others] = projects.filter(r => r.featured);
  const cards = others.map(r => card(r, 'projects')).join('\n');
  const jobs = [...data.experience].sort((a, b) => byOrder(a, b) || b.start.localeCompare(a.start));
  const matrix = data.competencies.map(row =>
    `<div><h3>${escape(row.category)}</h3><ul>${row.items.map(x => '<li>' + escape(x) + '</li>').join('')}</ul></div>`);
  const parts = escape(profile.name).split(' ');
  const surname = parts.pop();
  return {
    identity: `<p class="label role">${escape(profile.role)}</p>
    <h1 id="name">${parts.join(' ')}<br><em>${surname}</em></h1>
    <p class="intro">${escape(profile.intro)}</p>`,
    selected: lead ? '<a class="text-link" href="#portfolio">Selected work</a>' : '',
    profiles: profiles.slice(0, 2).join('\n'),
    social: profiles.join('\n'),
    email: `<a class="email" href="mailto:${profile.email}">${profile.email}</a>`,
    about: profile.about.map(paragraphs).join('\n'),
    matrix: matrix.join('\n'),
    experience: jobs.map(job).join('\n'),
    education: data.education.map(qualification).join('\n'),
    credentials: data.credentials.map(qualification).join('\n'),
    work: lead ? `<section id="portfolio" class="work"><div class="wrap">
  <h2>Selected work</h2>
  <a class="text-link" href="/projects/">All projects</a>
  ${card(lead, 'projects', true)}
${cards ? '<div class="projects">\n' + cards + '\n</div>' : ''}
</div></section>` : '',
  };
}
