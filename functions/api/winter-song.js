// GET /api/winter-song?situation=snow | coffee | tree | moon
// Cloudflare Pages Functions: functions/api/winter-song.js → /api/winter-song
import { SITUATIONS, recommend } from '../_lib/recommend.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8', // 한글 깨짐 방지
      'Cache-Control': 'no-store', // 매번 새로 랜덤 추천
    },
  });
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const situation = (url.searchParams.get('situation') || '').trim().toLowerCase();

  if (!Object.hasOwn(SITUATIONS, situation)) {
    return json({
      error: 'situation 값을 확인해 주세요.',
      allowed: Object.keys(SITUATIONS),
      example: '/api/winter-song?situation=snow',
    }, 400);
  }

  try {
    return json(await recommend(situation));
  } catch (e) {
    return json({ error: '추천 중 오류가 났어요.', detail: String(e && e.message) }, 500);
  }
}
