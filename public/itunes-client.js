// 브라우저에서 iTunes를 직접 조회해 표지·미리듣기·Apple Music 링크를 찾는 공용 코드
// (서버=Cloudflare의 iTunes 요청은 대부분 막혀서 화면이 대신 함)
// 순서: fetch → (CORS·네트워크 오류 등으로 실패하면) JSONP(callback 파라미터)
(function () {
  const BAD = /instrumental|karaoke|sped up|slowed|remix|naughty|\binst\b|\bmr\b/i;
  const norm = (s) => String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC') // é → e (한글은 그대로)
    .toLowerCase().replace(/[^a-z0-9가-힣]/g, '');

  const memory = new Map();
  const STORE = 'winterSong.itunes.v1';

  function readStore() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  function saveStore(key, found) {
    try {
      const all = readStore();
      all[key] = found;
      localStorage.setItem(STORE, JSON.stringify(all));
    } catch (e) { /* 저장 못 해도 괜찮음 */ }
  }

  function viaFetch(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    return fetch(url, { signal: ctrl.signal })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(() => clearTimeout(timer));
  }

  function viaJsonp(url, ms) {
    return new Promise((resolve, reject) => {
      const cb = 'itunesCb_' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
      const script = document.createElement('script');
      let done = false;
      const finish = (fn, value) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window[cb] = () => {}; // 늦게 도착한 응답이 와도 오류가 나지 않게 빈 함수로 둠
        script.remove();
        fn(value);
      };
      const timer = setTimeout(() => finish(reject, new Error('JSONP 시간 초과')), ms);
      window[cb] = (data) => finish(resolve, data);
      script.onerror = () => finish(reject, new Error('JSONP 불러오기 실패'));
      script.src = url + '&callback=' + cb;
      document.head.appendChild(script);
    });
  }

  async function search(params) {
    const url = 'https://itunes.apple.com/search?' + params;
    try {
      return await viaFetch(url, 4000);
    } catch (e) {
      return await viaJsonp(url, 4000);
    }
  }

  // song: { title, artist, itunesTitle?, itunesArtist? }
  // 반환: { artwork, previewUrl, trackViewUrl } 또는 못 찾으면 null
  // opts.fresh = true 이면 저장된 결과를 쓰지 않고 새로 조회 (점검 화면용)
  async function find(song, opts) {
    const key = song.title + '|' + song.artist;
    if (!(opts && opts.fresh)) {
      if (memory.has(key)) return memory.get(key);
      const saved = readStore()[key];
      if (saved) { memory.set(key, saved); return saved; }
    }

    const title = song.itunesTitle || song.title;
    const artist = song.itunesArtist || song.artist;
    const params = new URLSearchParams({
      term: title + ' ' + artist, media: 'music', entity: 'song', limit: '10',
      country: 'US', // 한국(KR) 스토어는 음악을 팔지 않아 검색 결과가 0건
    });

    let data;
    try { data = await search(params); } catch (e) { return null; }
    const results = (data && data.results) || [];
    const t = norm(title), a = norm(artist);
    const best = results
      .filter((x) => norm(x.artistName).includes(a) && norm(x.trackName).startsWith(t))
      .sort((x, y) =>
        ((norm(y.artistName) === a) - (norm(x.artistName) === a)) || // 가수 이름이 정확히 같은 것 먼저
        (BAD.test(x.trackName) - BAD.test(y.trackName)) ||
        ((norm(y.trackName) === t) - (norm(x.trackName) === t)))[0];
    if (!best) return null; // 못 찾은 경우는 저장하지 않음 (다음에 다시 시도)

    const found = {
      artwork: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '600x600bb') : null,
      previewUrl: best.previewUrl || null,
      trackViewUrl: best.trackViewUrl || null, // Apple Music 곡 페이지
    };
    memory.set(key, found);
    saveStore(key, found);
    return found;
  }

  window.ItunesClient = { find };
})();
