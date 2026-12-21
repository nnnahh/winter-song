// GET /api/winter-song?situation=snow | coffee | tree | moon
const { SITUATIONS, recommend } = require('../lib/recommend');

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); // 브라우저에서 한글이 깨지지 않게
  res.setHeader('Cache-Control', 'no-store'); // 매번 새로 랜덤 추천
  res.end(JSON.stringify(body, null, 2)); // 들여쓰기로 보기 좋게
}

module.exports = async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const situation = (url.searchParams.get('situation') || '').trim().toLowerCase();

  if (!SITUATIONS[situation]) {
    return send(res, 400, {
      error: 'situation 값을 확인해 주세요.',
      allowed: Object.keys(SITUATIONS),
      example: '/api/winter-song?situation=snow',
    });
  }

  try {
    send(res, 200, await recommend(situation));
  } catch (e) {
    send(res, 500, { error: '추천 중 오류가 났어요.', detail: String(e && e.message) });
  }
};
