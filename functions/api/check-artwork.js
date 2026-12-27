// GET /api/check-artwork : 20곡 전체를 iTunes에서 찾아보고 표지·미리듣기 누락 여부를 보여 줌 (점검용)
import { songs, findOnItunes } from '../_lib/recommend.js';

export async function onRequestGet() {
  const rows = [];
  // iTunes 요청이 몰리지 않게 4곡씩 나눠서 조회
  for (let i = 0; i < songs.length; i += 4) {
    const chunk = songs.slice(i, i + 4);
    const found = await Promise.all(chunk.map(findOnItunes));
    chunk.forEach((s, j) => {
      rows.push({
        title: s.title,
        artist: s.artist,
        artwork: found[j].artwork ? '✅' : '❌ 없음',
        preview: found[j].previewUrl ? '✅' : '❌ 없음',
      });
    });
  }
  const missing = rows.filter((r) => r.artwork !== '✅').map((r) => `${r.title} / ${r.artist}`);

  return new Response(
    JSON.stringify({ total: rows.length, missingArtwork: missing.length, missing, songs: rows }, null, 2),
    { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
}
