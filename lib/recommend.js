// 추천 로직 + iTunes 조회 (api/ 폴더 밖에 두어 Vercel이 별도 API로 만들지 않게 함)
// fs.readFileSync 대신 require로 읽음 → Vercel이 빌드할 때 이 JSON을 함수에 함께 묶어 넣음
// (vercel.json의 includeFiles로도 data/ 폴더를 한 번 더 포함시킴)
const songs = require('../data/songs.json');

const SITUATIONS = {
  snow:   { subtitle: '눈송이 속도에 맞춰 걷고 싶은 날',            target: { brightness: 0.5,  energy: 0.3 },  scene: '눈길을 천천히 걷는 날과' },
  coffee: { subtitle: '커피가 식는 줄도 모르고 창밖을 보는 오후',    target: { brightness: 0.7,  energy: 0.2 },  scene: '창가에 앉아 있는 오후와' },
  tree:   { subtitle: '불빛 사이로, 누군가를 만나러 가는 길',        target: { brightness: 0.85, energy: 0.75 }, scene: '불빛 가득한 저녁 거리와' },
  moon:   { subtitle: '가로등이 하나씩 배웅해 주는 새벽',            target: { brightness: 0.3,  energy: 0.3 },  scene: '가로등 아래 돌아가는 새벽길과' },
};

// ---------- 추천 ----------
function distance(song, target) {
  return Math.hypot(song.brightness - target.brightness, song.energy - target.energy);
}

function pickSong(situation) {
  const { target } = SITUATIONS[situation];
  const ranked = songs
    .map((song) => ({ song, d: Math.round(distance(song, target) * 1e6) / 1e6, tie: Math.random() }))
    .sort((a, b) => a.d - b.d || a.tie - b.tie); // 거리가 같으면 무작위로 순서를 정함
  const top3 = ranked.slice(0, 3);
  return top3[Math.floor(Math.random() * top3.length)].song;
}

// 숫자 끝 발음에 맞는 조사: 0(영)·3(삼)·6(육) → "으로", 나머지 → "로"
function ro(num) {
  const last = String(num).slice(-1);
  return '036'.includes(last) ? '으로' : '로';
}

function makeReason(song, situation) {
  const { target, scene } = SITUATIONS[situation];
  const dB = Math.abs(song.brightness - target.brightness);
  const dE = Math.abs(song.energy - target.energy);
  if (dB < dE) {
    const v = song.brightness;
    const word = v <= 0.35 ? '차분해서' : v <= 0.65 ? '은은해서' : '밝아서';
    return `밝기가 ${v}${ro(v)} ${word} ${scene} 가까워요`;
  }
  const v = song.energy;
  const word = v <= 0.3 ? '낮아서' : v <= 0.6 ? '적당해서' : '높아서';
  return `에너지가 ${v}${ro(v)} ${word} ${scene} 가까워요`;
}

// ---------- iTunes ----------
const cache = new Map(); // 같은 서버 인스턴스가 살아 있는 동안 재사용

const BAD = /instrumental|karaoke|sped up|slowed|remix|naughty|\binst\b|\bmr\b/i;
const stripParen = (s) => s.replace(/\s*[([].*?[)\]]\s*/g, ' ').trim();
const norm = (s) =>
  String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC') // é → e (한글은 그대로)
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]/g, '');

async function findOnItunes(song) {
  const key = `${song.title}|${song.artist}`;
  if (cache.has(key)) return cache.get(key);

  const title = song.itunesTitle || stripParen(song.title);
  const artist = song.itunesArtist || song.artist;
  const params = new URLSearchParams({
    term: `${title} ${artist}`,
    media: 'music',
    entity: 'song',
    limit: '10',
    country: 'US', // 한국(KR) 스토어는 음악을 팔지 않아 검색 결과가 0건
  });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  let found = { artwork: null, previewUrl: null, trackViewUrl: null };
  try {
    const r = await fetch(`https://itunes.apple.com/search?${params}`, { signal: ctrl.signal });
    if (r.ok) {
      const { results = [] } = await r.json();
      const t = norm(title);
      const a = norm(artist);
      const best = results
        .filter((x) => norm(x.artistName).includes(a) && norm(x.trackName).startsWith(t))
        .sort((x, y) =>
          ((norm(y.artistName) === a) - (norm(x.artistName) === a)) || // 가수 이름이 정확히 같은 것 먼저
          (BAD.test(x.trackName) - BAD.test(y.trackName)) ||
          ((norm(y.trackName) === t) - (norm(x.trackName) === t)))[0];
      if (best) {
        found = {
          artwork: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '600x600bb') : null,
          previewUrl: best.previewUrl || null,
          trackViewUrl: best.trackViewUrl || null, // Apple Music 곡 페이지
        };
        cache.set(key, found); // 찾은 경우만 저장 (실패는 다음에 다시 시도)
      }
    }
  } catch (e) {
    // 시간 초과·네트워크 오류 → null로 두고 계속 진행
  } finally {
    clearTimeout(timer);
  }
  return found;
}

async function recommend(situation) {
  const song = pickSong(situation);
  const { artwork, previewUrl, trackViewUrl } = await findOnItunes(song);
  return {
    situation,
    subtitle: SITUATIONS[situation].subtitle,
    title: song.title,
    artist: song.artist,
    brightness: song.brightness,
    energy: song.energy,
    reason: makeReason(song, situation),
    artwork,
    previewUrl,
    trackViewUrl,
  };
}

module.exports = { SITUATIONS, songs, recommend, findOnItunes };
