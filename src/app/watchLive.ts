export type WatchChannel = {
  id: string;
  name: string;
  logo?: string | null;
  country: 'Portugal' | 'Brasil';
  bucket: string;
};

export type WatchMatch = {
  id?: string;
  home: string;
  away: string;
  league?: string;
  country?: string;
  kickoff?: string;
};

export type WatchSuggestion = {
  channel: WatchChannel;
  confidence: 'possivel' | 'canal';
  reason: string;
};

type Manifest = { channels?: WatchChannel[] };

let cache: WatchChannel[] | null = null;
let inflight: Promise<WatchChannel[]> | null = null;

export async function loadTvChannels(): Promise<WatchChannel[]> {
  if (cache) return cache;
  if (inflight) return inflight;
  inflight = fetch(`./data/tv-playlist.json?ts=${Date.now()}`, { cache: 'no-store' })
    .then(async (r) => {
      if (!r.ok) throw new Error('Lista de canais indisponível.');
      const data = (await r.json()) as Manifest;
      cache = Array.isArray(data.channels) ? data.channels.filter((c) => c && c.id && c.name && (c.country === 'Portugal' || c.country === 'Brasil')) : [];
      return cache;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

function norm(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

const PT_COMPETITIONS = ['primeira liga', 'liga portugal', 'taca de portugal', 'taça de portugal', 'allianz cup', 'liga portugal 2'];
const BR_COMPETITIONS = ['brasileirao', 'brasileirão', 'serie a brazil', 'serie b brazil', 'copa do brasil', 'carioca', 'paulista', 'gaucho', 'mineiro', 'libertadores', 'sul-americana', 'sul americana'];

export function matchChannels(channels: WatchChannel[], match: WatchMatch): WatchSuggestion[] {
  const home = norm(match.home);
  const away = norm(match.away);
  const league = norm(match.league || '');
  const country = norm(match.country || '');
  const out: WatchSuggestion[] = [];
  const seen = new Set<string>();

  const add = (channel: WatchChannel, confidence: WatchSuggestion['confidence'], reason: string) => {
    if (seen.has(channel.id)) return;
    seen.add(channel.id);
    out.push({ channel, confidence, reason });
  };

  const isBenfica = home.includes('benfica') || away.includes('benfica');
  const isSporting = home.includes('sporting');
  const isPorto = home.includes('porto') || away.includes('porto');
  const isPortugalTeam = isBenfica || isSporting || isPorto || country.includes('portug') || PT_COMPETITIONS.some((c) => league.includes(norm(c)));
  const isBrazilTeam = country.includes('brasil') || country.includes('brazil') || BR_COMPETITIONS.some((c) => league.includes(norm(c))) || league.includes('brasileir');

  for (const c of channels) {
    const name = norm(c.name);
    const bucket = norm(c.bucket);

    if (c.country === 'Portugal') {
      if (isBenfica && (bucket.includes('benfica') || name.includes('benfica tv') || name.includes('btv'))) {
        add(c, 'canal', 'Canal do clube (pode transmitir jogos do Benfica, conforme calendário).');
        continue;
      }
      if (isSporting && bucket.includes('sporting')) {
        add(c, 'canal', 'Canal do clube (pode transmitir conteúdos/jogos do Sporting, conforme calendário).');
        continue;
      }
      if (isPorto && bucket.includes('porto canal')) {
        add(c, 'canal', 'Canal com ligação ao FC Porto (conteúdo/futebol variável).');
        continue;
      }
      if (isPortugalTeam && (bucket.includes('sport tv') || name.includes('sport tv') || name.includes('sporttv'))) {
        add(c, 'possivel', 'Sport TV costuma transmitir futebol relevante em Portugal; confirmação depende da programação.');
        continue;
      }
      if (isPortugalTeam && (bucket.includes('canal 11') || name.includes('canal 11'))) {
        add(c, 'possivel', 'Canal 11 transmite futebol português selecionado; confirmação depende da programação.');
        continue;
      }
      if (isPortugalTeam && (bucket.includes('eleven') || name.includes('eleven'))) {
        add(c, 'possivel', 'Eleven pode transmitir algumas competições; confirmação depende da programação.');
        continue;
      }
      if (isPortugalTeam && bucket.includes('a bola')) {
        add(c, 'canal', 'Canal de futebol/notícias; pode não transmitir o jogo em direto.');
        continue;
      }
    }

    if (c.country === 'Brasil') {
      if (isBrazilTeam && bucket.includes('premiere')) { add(c, 'possivel', 'Premiere transmite jogos do futebol brasileiro selecionados; confirmação depende da programação.'); continue; }
      if (isBrazilTeam && bucket.includes('sportv')) { add(c, 'possivel', 'SporTV transmite jogos selecionados; confirmação depende da programação.'); continue; }
      if (isBrazilTeam && bucket.includes('espn')) { add(c, 'possivel', 'ESPN Brasil pode transmitir competições selecionadas; confirmação depende da programação.'); continue; }
      if (isBrazilTeam && bucket.includes('tnt')) { add(c, 'possivel', 'TNT Sports pode transmitir competições selecionadas; confirmação depende da programação.'); continue; }
      if (isBrazilTeam && bucket.includes('bandsports')) { add(c, 'possivel', 'BandSports transmite futebol selecionado; confirmação depende da programação.'); continue; }
    }
  }

  // For non-PT/BR specific matches, don't guess. Return empty.
  return out;
}

export function confidenceLabel(c: WatchSuggestion['confidence']) {
  if (c === 'possivel') return 'Possível transmissão';
  return 'Canal sugerido';
}
