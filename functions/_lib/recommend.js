// 추천 로직 (_lib 폴더: 주소(라우트)가 되지 않는 공용 코드)
// import로 불러오면 Cloudflare가 배포할 때 songs.json을 함수에 함께 묶어 넣음
import songs from '../_data/songs.json';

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

// ---------- 화면(브라우저)용 검색어 ----------
// iTunes 조회는 서버(Cloudflare)가 막혀서 화면(public/itunes-client.js)이 직접 함
const stripParen = (s) => s.replace(/\s*[([].*?[)\]]\s*/g, ' ').trim();

function searchTerms(song) {
  return {
    itunesTitle: song.itunesTitle || stripParen(song.title),
    itunesArtist: song.itunesArtist || song.artist,
  };
}

function recommend(situation) {
  const song = pickSong(situation);
  return {
    situation,
    subtitle: SITUATIONS[situation].subtitle,
    title: song.title,
    artist: song.artist,
    brightness: song.brightness,
    energy: song.energy,
    reason: makeReason(song, situation),
    // 표지·미리듣기·Apple Music 링크는 화면이 이 검색어로 iTunes에서 직접 찾음
    ...searchTerms(song),
  };
}

export { SITUATIONS, songs, recommend, searchTerms };
