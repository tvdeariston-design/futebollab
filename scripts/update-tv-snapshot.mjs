import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const PLAYLIST_URL = process.env.M3U_PLAYLIST_URL;
if (!PLAYLIST_URL) throw new Error('M3U_PLAYLIST_URL missing');

const res = await fetch(PLAYLIST_URL, { headers: { Accept: 'application/vnd.apple.mpegurl, application/x-mpegURL, text/plain, */*' } });
if (!res.ok) throw new Error(`Playlist fetch failed: ${res.status}`);
const raw = await res.text();
if (!raw.includes('#EXTM3U')) throw new Error('Invalid playlist');

function parseM3U(content) {
  const lines = content.split(/\r?\n/);
  const streams = [];
  let cur = null;
  for (const line0 of lines) {
    const line = line0.trim();
    if (!line || line === '#EXTM3U') continue;
    if (line.startsWith('#EXTINF:')) {
      const ext = line.replace('#EXTINF:', '').trim();
      const attrs = {};
      const re = /(\w[\w-]*)=(?:"([^"]*)"|'([^']*)'|(\S+))/g;
      let m;
      while ((m = re.exec(ext))) attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
      const comma = ext.lastIndexOf(',');
      const name = comma !== -1 ? ext.slice(comma + 1).trim() : (attrs['tvg-name'] || 'Canal sem nome');
      cur = { name, logo: attrs['tvg-logo'] || undefined, group: attrs['group-title'] || '', tvgId: attrs['tvg-id'] || undefined };
    } else if (line.startsWith('http') && cur) {
      streams.push({ ...cur, url: line });
      cur = null;
    }
  }
  return streams;
}

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const has = (n, p) => p.test(n);

function classify(it) {
  const n = norm(it.name);
  const g = norm(it.group);

  // Portugal football (explicit)
  if (has(n, /\bsport\s*tv\b/) || has(n, /\bsporttv\b/)) return { country: 'Portugal', bucket: 'Sport TV' };
  if (has(n, /\bbtv\b/) || n.includes('benfica tv')) return { country: 'Portugal', bucket: 'Benfica TV' };
  if (n.includes('sporting tv')) return { country: 'Portugal', bucket: 'Sporting TV' };
  if (n.includes('porto canal')) return { country: 'Portugal', bucket: 'Porto Canal' };
  if (n.includes('canal 11')) return { country: 'Portugal', bucket: 'Canal 11' };
  if (n.includes('a bola tv') || n.includes('a bola')) return { country: 'Portugal', bucket: 'A Bola TV' };
  if (n.includes('eleven') && (has(n, /\bpt\b/) || n.includes('portug') || g.includes('portug'))) return { country: 'Portugal', bucket: 'Eleven Sports' };
  if (n.includes('dazn') && (has(n, /\bpt\b/) || n.includes('portug') || g.includes('portug'))) return { country: 'Portugal', bucket: 'DAZN Portugal' };

  // Brazil football (explicit)
  if (has(n, /\bsportv\b/)) return { country: 'Brasil', bucket: 'SporTV' };
  if (has(n, /\bpremiere\b/) || has(n, /\bpfc\b/)) return { country: 'Brasil', bucket: 'Premiere' };
  if (n.includes('espn') && (has(n, /\bbr\b/) || n.includes('brasil') || g.includes('brasil') || g.includes('brazil'))) return { country: 'Brasil', bucket: 'ESPN Brasil' };
  if (has(n, /\btnt\s*sports?\b/) && (has(n, /\bbr\b/) || n.includes('brasil') || g.includes('brasil') || g.includes('brazil'))) return { country: 'Brasil', bucket: 'TNT Sports Brasil' };
  if (has(n, /\bbandsports?\b/) || has(n, /\bband\s*sports?\b/)) return { country: 'Brasil', bucket: 'BandSports' };
  if ((g.includes('brasil') || g.includes('brazil')) && (n.includes('nosso futebol') || n.includes('conmebol'))) return { country: 'Brasil', bucket: 'Futebol Brasil' };

  return null;
}

const all = parseM3U(raw);
const selected = [];
const excluded = [];
for (const it of all) {
  const c = classify(it);
  if (!c) { excluded.push({ name: it.name, group: it.group }); continue; }
  selected.push({
    id: (it.tvgId || `${c.country}-${it.name}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name: it.name,
    logo: it.logo || null,
    url: it.url,
    group: it.group || c.bucket,
    country: c.country,
    bucket: c.bucket,
  });
}

// dedupe by url+name
const seen = new Set();
const deduped = [];
for (const s of selected) {
  const k = `${s.name}__${s.url}`;
  if (seen.has(k)) continue;
  seen.add(k); deduped.push(s);
}

const portugal = deduped.filter(s => s.country === 'Portugal');
const brazil = deduped.filter(s => s.country === 'Brasil');
const isFootballCandidateName = (name) => /sportv|premiere|espn|bandsports|tnt sports|futebol|football|benfica tv|sporting tv|dazn|eleven|a bola|canal 11|porto canal|sport tv|pfc/i.test(name);
const manifest = {
  generatedAt: new Date().toISOString(),
  source: 'm3u-private-filtered',
  policy: 'Only Portugal/Brazil football channels. Original M3U URL is not exposed.',
  totals: { all: all.length, selected: deduped.length, portugal: portugal.length, brazil: brazil.length, excluded: all.length - deduped.length },
  channels: deduped,
  excludedFootballRelated: excluded.filter(e => isFootballCandidateName(e.name)).map(e => ({ name: e.name, group: e.group })),
};

const out = path.resolve('public/data/tv-playlist.json');
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(manifest));
console.log(JSON.stringify(manifest.totals));
console.log('PT=' + portugal.map(c=>c.name).join(' || '));
console.log('BR=' + brazil.map(c=>c.name).join(' || '));
console.log('EXC_FOOTBALL_RELATED=' + manifest.excludedFootballRelated.map(c=>c.name).join(' || '));
