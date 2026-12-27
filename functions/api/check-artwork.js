// GET /api/check-artwork : 20곡의 검색어 목록만 돌려 줌
// iTunes 조회는 서버가 막혀서 화면(/check-artwork.html)이 브라우저에서 직접 하고 결과를 보여 줌
import { songs, searchTerms } from '../_lib/recommend.js';

export async function onRequestGet() {
  const list = songs.map((s) => ({ title: s.title, artist: s.artist, ...searchTerms(s) }));
  return new Response(JSON.stringify({ total: list.length, songs: list }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
