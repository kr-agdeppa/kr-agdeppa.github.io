// Only used by the publishing tools. Public pages require no runtime data fetch.
import { existsSync, readFileSync } from 'node:fs';

const fields = {
  experience: 'id position employer start description',
  education: 'id qualification institution',
  credentials: 'id name issuer',
  competencies: 'category',
  projects: 'id slug title category discipline summary description',
  articles: 'id slug title category summary date content',
};
const sections = [
  'Executive Overview', 'Problem Statement', 'Data Sources and Assumptions',
  'Research Objectives', 'Methodology', 'Mathematical or Statistical Framework',
  'System Architecture', 'Implementation', 'Results and Evaluation',
  'Individual Contributions', 'Limitations', 'Future Improvements', 'References', 'Supporting Resources',
];

export function load() {
  return Object.fromEntries(['profile', ...Object.keys(fields)].map(key =>
    [key, JSON.parse(readFileSync('content/' + key + '.json', 'utf8'))]));
}

function check(ok, message) {
  if (!ok) throw new Error(message);
}

const text = value => typeof value === 'string' && value.trim().length > 0;
function requireFields(row, names) {
  for (const key of names.split(' ')) {
    check(text(row?.[key]), 'Missing or invalid ' + key + ' in ' + (row?.id || 'record'));
  }
}

function external(value) {
  const url = new URL(value);
  check(/^https:\/\//i.test(value) && url.protocol === 'https:' && !url.username && !url.password &&
    url.port !== '0' && !/[\s\\\x00-\x1f]/.test(value), 'Expected a valid HTTPS URL');
}

function dates(row, start, end, daily = false) {
  for (const key of [start, end]) {
    if (row[key] == null) continue;
    const value = daily ? row[key] : row[key] + '-01';
    check(text(row[key]) && /^\d{4}-\d\d-\d\d$/.test(value) && !value.startsWith('0000') &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value),
      'Invalid ' + key + ' in ' + row.id);
  }
  check(!row[start] || !row[end] || row[end] >= row[start], end + ' before ' + start);
}

export function validate(data) {
  const { profile } = data;
  requireFields(profile, 'name role intro description email');
  check(Array.isArray(profile.about) && profile.about.length && profile.about.every(text), 'Missing About paragraphs');
  check(/^[\w.+-]+@[\w.-]+$/.test(profile.email), 'Invalid email');
  requireFields(profile.profiles, 'GitHub LinkedIn');
  Object.values(profile.profiles).forEach(external);
  const ids = new Set('top main hero name about about-title ink gold services portfolio contact'.split(' '));
  const slugs = new Set();
  for (const [group, names] of Object.entries(fields)) {
    check(Array.isArray(data[group]), 'Expected an array in ' + group);
    for (const row of data[group]) {
      requireFields(row, names);
      for (const [key, used] of [['id', ids], ['slug', slugs]]) {
        if (!(key in row)) continue;
        check(text(row[key]) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(row[key]) && !used.has(row[key]),
          'Invalid or duplicate ' + key + ': ' + row[key]);
        used.add(row[key]);
      }
      if (group === 'experience' && 'metrics' in row) {
        check(Array.isArray(row.metrics), 'Expected a list of experience metrics');
        for (const metric of row.metrics) requireFields(metric, 'value label');
      }
      if (group === 'competencies') {
        check(Array.isArray(row.items) && row.items.length && row.items.every(text), 'Empty competency group');
      }
      if ('order' in row) check(Number.isInteger(row.order), 'Expected an integer order');
      for (const key of ['verification', 'repository', 'demo']) if (key in row) external(row[key]);
      dates(row, 'start', 'end');
      dates(row, 'issued', 'expires');
      dates(row, 'date', 'modified', true);
      if (group !== 'projects' && group !== 'articles') continue;
      if ('tags' in row) check(Array.isArray(row.tags) && row.tags.every(text), 'Invalid tags');
      check(typeof row.published === 'boolean', 'Expected boolean published');
      if (group === 'projects') {
        check(['Academic', 'Personal'].includes(row.category) && typeof row.featured === 'boolean',
          'Invalid category or featured flag');
      }
      for (const [heading, body] of Object.entries(row.sections ?? {})) {
        check(sections.includes(heading) && typeof body === 'string', 'Invalid case study section: ' + heading);
      }
      for (const key of ['cover', 'social']) {
        if (!(key in row)) continue;
        check(text(row[key]) && /^images\/(?:[\w-]+\/)*[\w@-]+\.(jpg|png|webp)$/.test(row[key])
          && existsSync(row[key]), 'Invalid image: ' + row[key]);
        if (key === 'cover') requireFields(row, 'alt');
      }
      for (const key of ['seoTitle', 'seoDescription']) if (key in row) requireFields(row, key);
      for (const block of row.blocks ?? []) {
        requireFields(block, 'caption');
        if ('code' in block) requireFields(block, 'code');
        else if ('formula' in block) requireFields(block, 'formula');
        else {
          const table = block.table;
          check(Array.isArray(table) && table.length >= 2 && table.every(r => Array.isArray(r) &&
            r.length && r.length === table[0].length && r.every(cell => typeof cell === 'string')),
          'Expected table headers and matching rows');
        }
      }
    }
  }
}
