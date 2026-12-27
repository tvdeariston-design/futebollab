#!/usr/bin/env node
/**
 * Manual historical snapshot collector (ESPN public endpoints already used by FutebolLab).
 * Does NOT run in build/CI. No paid APIs. No synthetic data.
 *
 * Usage:
 *   node scripts/fetch-historical-snapshots.mjs --season=2024 --leagues=eng.1,esp.1
 *   node scripts/fetch-historical-snapshots.mjs --season=2023 --all
 *
 * Writes:
 *   data/historical/<season>/<leagueCode>.json
 *   data/historical/manifest.json
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const CODES = ['eng.1', 'esp.1', 'ita.1', 'ger.1', 'por.1', 'fra.1', 'ned.1'];
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer';

function arg(name, def = undefined) {
  const p = process.argv.find(a => a.startsWith(`--${name}=`));
  return p ? p.slice(name.length + 3) : def;
}
const season = Number(arg('season'));
const all = process.argv.includes('--all');
const leaguesArg = arg('leagues', '');
const leagues = all ? CODES : leaguesArg.split(',').map(s=>s.trim()).filter(Boolean);
const monthArg = arg('month', ''); // optional YYYYMM for controlled pilot collection
const force = process.argv.includes('--force');
if (!Number.isFinite(season) || season < 2000 || season > 2100) {
  console.error('Usage: node scripts/fetch-historical-snapshots.mjs --season=2024 --leagues=eng.1,esp.1|--all [--month=YYYYMM] [--force]');
  process.exit(2);
}
if (monthArg && !/^\d{6}$/.test(monthArg)) { console.error('Invalid --month, expected YYYYMM'); process.exit(2); }
if (!leagues.length) { console.error('No leagues selected.'); process.exit(2); }
for (const l of leagues) if (!CODES.includes(l)) { console.error(`Unsupported league: ${l}`); process.exit(2); }

function monthKeysForSeason(startYear) {
  const months = [];
  const push = (y,m)=>months.push(`${y}${String(m).padStart(2,'0')}`);
  for (let m=8;m<=12;m++) push(startYear,m);
  for (let m=1;m<=5;m++) push(startYear+1,m);
  return months;
}
function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { 'user-agent': 'FutebolLab-historical-snapshot/1.0' } });
    if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);
    return await response.json();
  } finally { clearTimeout(timer); }
}
function rec(value) { return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {}; }
function arr(value) { return Array.isArray(value) ? value : []; }
function str(value) { return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined; }
function num(value) { if (typeof value === 'number' && Number.isFinite(value)) return value; if (typeof value === 'string' && value.trim() !== '') { const p = Number(value); if (Number.isFinite(p)) return p; } return undefined; }
function team(raw) {
  const source = rec(rec(raw).team ?? raw);
  const id = str(source.id); const name = str(source.displayName) ?? str(source.name);
  if (!id || !name) return null;
  const logos = arr(source.logos); const color = str(source.color);
  return { id, name, shortName: str(source.shortDisplayName) ?? str(source.abbreviation) ?? name.slice(0,3).toUpperCase(), abbreviation: str(source.abbreviation) ?? name.slice(0,3).toUpperCase(), logo: str(rec(logos[0]).href), color: color ? `#${color.replace(/^#/, '')}` : undefined };
}
function form(raw){ const v=str(raw); if(!v) return undefined; const c=v.toUpperCase().replace(/[^WDL]/g,''); return c.length?c.slice(-5):undefined; }
function recordSummary(raw){ for (const entry of arr(rec(raw).records)) { if (rec(entry).type==='total') return str(rec(entry).summary); } return undefined; }
function parseScoreboard(json, code) {
  const root = rec(json); const league = rec(arr(root.leagues)[0]); const leagueName = str(league.name) ?? code; const seasonDefault = num(rec(league.season).year) ?? season;
  const matches=[]; const seen=new Set();
  for (const rawEvent of arr(root.events)) {
    const event = rec(rawEvent); const id=str(event.id); const date=str(event.date); const competition=rec(arr(event.competitions)[0]);
    const competitors=arr(competition.competitors); const homeRaw=competitors.find(item=>rec(item).homeAway==='home'); const awayRaw=competitors.find(item=>rec(item).homeAway==='away');
    const homeTeam=team(homeRaw); const awayTeam=team(awayRaw); if(!id||!date||!homeTeam||!awayTeam||seen.has(id)) continue; seen.add(id);
    const statusType=rec(rec(event.status).type); const state=str(statusType.state); const status=state==='in'?'in':state==='post'?'post':'pre';
    const home=rec(homeRaw); const away=rec(awayRaw);
    matches.push({ id, leagueCode: code, leagueName, season: num(rec(event.season).year) ?? seasonDefault, date, status, statusDetail: str(statusType.shortDetail) ?? str(statusType.description) ?? '—', clock: str(rec(event.status).displayClock), home: homeTeam, away: awayTeam, homeScore: status==='pre'?undefined:num(home.score), awayScore: status==='pre'?undefined:num(away.score), homeForm: form(home.form), awayForm: form(away.form), homeRecord: recordSummary(home), awayRecord: recordSummary(away), venue: str(rec(competition.venue).fullName) });
  }
  return { matches, season: seasonDefault };
}
function parseStandings(json, code, fetchedAt) {
  const root = rec(json); const children = arr(root.children); const entries = arr(rec(rec(children[0]).standings).entries); const rows=[];
  for (const rawEntry of entries) {
    const entry=rec(rawEntry); const t=team(entry.team); if(!t) continue; const stats={};
    for (const rawStat of arr(entry.stats)) { const st=rec(rawStat); const name=str(st.name); const value=num(st.displayValue); if(name&&value!==undefined) stats[name]=value; }
    if (stats.gamesPlayed===undefined) continue;
    rows.push({ teamId:t.id, teamName:t.name, teamShortName:t.shortName, crest:t.logo, rank: stats.rank ?? rows.length+1, played:stats.gamesPlayed, wins:stats.wins??0, draws:stats.ties??0, losses:stats.losses??0, goalsFor:stats.pointsFor??0, goalsAgainst:stats.pointsAgainst??0, points:stats.points??0 });
  }
  if (!rows.length) return null; rows.sort((a,b)=>a.rank-b.rank); return { leagueCode: code, season: num(rec(root.season).year) ?? season, fetchedAt, rows };
}
function checksumLite(input){ let h=2166136261; for(let i=0;i<input.length;i++){ h^=input.charCodeAt(i); h=Math.imul(h,16777619);} return `fnv1a-${(h>>>0).toString(16).padStart(8,'0')}`; }
function snapshotChecksum(obj){ const minimal=obj.matches.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(m=>`${m.id}|${m.date}|${m.status}|${m.homeScore ?? ''}|${m.awayScore ?? ''}|${m.home.id}|${m.away.id}`); return checksumLite(`${obj.leagueCode}|${obj.season}|${minimal.join('\n')}`); }
function validate(matches, leagueCode, seasonExpected){
  const issues=[]; const seen=new Set();
  for(const m of matches){
    if(!m.id) issues.push(`missing id`);
    if(m.id && seen.has(m.id)) issues.push(`duplicate ${m.id}`); if(m.id) seen.add(m.id);
    if(!m.date || !Number.isFinite(Date.parse(m.date))) issues.push(`invalid date ${m.id}`);
    if(m.leagueCode !== leagueCode) issues.push(`league mismatch ${m.id}`);
    if(m.status==='post'){
      if(m.homeScore==null||m.awayScore==null||m.homeScore<0||m.awayScore<0) issues.push(`invalid score ${m.id}`);
    }
  }
  return issues;
}

const outRoot = resolve(process.cwd(), 'data/historical');
mkdirSync(outRoot, { recursive: true });
const manifestPath = resolve(outRoot, 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { schemaVersion:1, kind:'futebollab-historical-snapshots', generatedAt:null, source:'ESPN public scoreboard/standings APIs (already used by project)', notes:['Collected manually. No synthetic data. Verify source terms before redistribution.'], seasons:[] };
const months = monthArg ? [monthArg] : monthKeysForSeason(season);
const seasonLabel = `${season}/${String(season+1).slice(-2)}`;
let seasonEntry = manifest.seasons.find(s=>s.season===season);
if(!seasonEntry){ seasonEntry={ season, label: seasonLabel, generatedAt: new Date().toISOString(), leagues:{} }; manifest.seasons.push(seasonEntry); }

for (const code of leagues) {
  console.log(`\n[${code}] season ${seasonLabel}`);
  const rawBoards=[];
  const failedMonths = [];
  for (const month of months) {
    try {
      rawBoards.push(await getJson(`${BASE}/${code}/scoreboard?dates=${month}&limit=200`));
      process.stdout.write('.');
    } catch (e) {
      process.stdout.write('!');
      failedMonths.push({ month, error: e.message });
      console.warn(` ${month}: ${e.message}`);
    }
    await sleep(250);
  }
  if (failedMonths.length) {
    console.error(`Abortando ${code}: falhas na recolha (${failedMonths.length}). Snapshot existente não será modificado.`);
    continue;
  }
  console.log('');
  const merged = { leagues: rawBoards[0]?.leagues ?? [], events: rawBoards.flatMap((board) => arr(board.events)) };
  const parsed = parseScoreboard(merged, code);
  const fetchedAt = new Date().toISOString();
  let standings = null;
  try { standings = parseStandings(await getJson(`${STANDINGS}/${code}/standings?season=${season}`), code, fetchedAt); } catch (e) { console.warn(`standings ${code}: ${e.message}`); }
  // enrich form from finished matches in snapshot
  const byTeam = new Map();
  for (const m of parsed.matches.filter(m=>m.status==='post').sort((a,b)=>b.date.localeCompare(a.date))) {
    for (const [tid, gf, ga] of [[m.home.id,m.homeScore,m.awayScore],[m.away.id,m.awayScore,m.homeScore]]) {
      const arrv = byTeam.get(tid) || []; if(arrv.length<5){ arrv.push(gf>ga?'W':gf===ga?'D':'L'); byTeam.set(tid,arrv); }
    }
  }
  for (const m of parsed.matches) { m.homeForm = m.homeForm ?? (byTeam.get(m.home.id)?.slice().reverse().join('') || undefined); m.awayForm = m.awayForm ?? (byTeam.get(m.away.id)?.slice().reverse().join('') || undefined); }
  const finished = parsed.matches.filter(m=>m.status==='post').sort((a,b)=>a.date.localeCompare(b.date));
  const issues = validate(parsed.matches, code, season);
  const snapshot = { leagueCode: code, season, fetchedAt, source: 'espn-scoreboard', months, matches: parsed.matches.sort((a,b)=>a.date.localeCompare(b.date)), standings };
  const checksum = snapshotChecksum(snapshot);
  const dir = resolve(outRoot, String(season));
  mkdirSync(dir, { recursive: true });
  const file = `data/historical/${season}/${code}.json`;
  const abs = resolve(process.cwd(), file);
  if (existsSync(abs) && !force) {
    const existing = JSON.parse(readFileSync(abs, 'utf8'));
    const existingChecksum = existing?.checksum ?? snapshotChecksum(existing);
    if (existingChecksum === checksum) {
      console.log(`${code}: snapshot idêntico já existe (${checksum}); sem alterações.`);
      seasonEntry.leagues[code] = { ...(seasonEntry.leagues[code]||{}), file, fetchedAt, months, totalMatches: snapshot.matches.length, finishedMatches: snapshot.matches.filter(m=>m.status==='post').length, scheduledMatches: snapshot.matches.filter(m=>m.status==='pre').length, firstDate: finished[0]?.date, lastDate: finished[finished.length-1]?.date, checksum, issues: issues.slice(0,20), unchanged: true };
      continue;
    }
    console.error(`${code}: snapshot existente difere (${existingChecksum} != ${checksum}). Não sobrescrito. Use --force para substituir explicitamente.`);
    seasonEntry.leagues[code] = { ...(seasonEntry.leagues[code]||{}), file, fetchedAt: existing?.fetchedAt, months: existing?.months, totalMatches: existing?.matches?.length ?? 0, finishedMatches: (existing?.matches||[]).filter(m=>m.status==='post').length, scheduledMatches: (existing?.matches||[]).filter(m=>m.status==='pre').length, checksum: existingChecksum, conflict: { newChecksum: checksum, newFetchedAt: fetchedAt, newTotalMatches: snapshot.matches.length } };
    continue;
  }
  writeFileSync(abs, JSON.stringify({ ...snapshot, checksum }));
  seasonEntry.leagues[code] = { file, fetchedAt, months, totalMatches: snapshot.matches.length, finishedMatches: snapshot.matches.filter(m=>m.status==='post').length, scheduledMatches: snapshot.matches.filter(m=>m.status==='pre').length, firstDate: finished[0]?.date, lastDate: finished[finished.length-1]?.date, checksum, issues: issues.slice(0,20) };
  console.log(`${code}: ${snapshot.matches.length} jogos (${seasonEntry.leagues[code].finishedMatches} finalizados) checksum=${checksum} issues=${issues.length}`);
  if (issues.length) console.warn('  issues:', issues.slice(0,5));
}
seasonEntry.generatedAt = new Date().toISOString();
manifest.generatedAt = new Date().toISOString();
manifest.seasons.sort((a,b)=>b.season-a.season);
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`\nManifesto atualizado: ${manifestPath}`);
