// Cloudflare Worker 진입점 (wrangler.jsonc의 main)
// /api/... 는 아래 표대로 functions/api 의 코드가 처리하고, 나머지 주소는 public 의 화면 파일을 보여 줌
import * as winterSong from './functions/api/winter-song.js';
import * as checkArtwork from './functions/api/check-artwork.js';
// 눈사람 DJ를 추가할 때: functions/api/chat.js 를 만들고 아래 두 곳에 한 줄씩만 더하면 돼요.
// import * as chat from './functions/api/chat.js';

// 주소 → 처리 파일 (각 파일은 onRequestGet / onRequestPost 처럼 메서드별 함수를 내보냄)
const ROUTES = {
  '/api/winter-song': winterSong,
  '/api/check-artwork': checkArtwork,
  // '/api/chat': chat,
};

const METHOD_HANDLER = { GET: 'onRequestGet', POST: 'onRequestPost' };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const route = ROUTES[url.pathname.replace(/\/+$/, '')];

    if (route) {
      const handler = route[METHOD_HANDLER[request.method]];
      if (!handler) {
        return new Response(JSON.stringify({ error: '지원하지 않는 요청 방식이에요.' }), {
          status: 405,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
      // Pages Functions와 같은 모양의 context를 넘겨서 기존 코드를 그대로 씀
      // API 키는 env.키이름 으로 읽음 (Variables and Secrets)
      return handler({ request, env, waitUntil: ctx.waitUntil.bind(ctx) });
    }

    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: '없는 주소예요.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    return env.ASSETS.fetch(request); // 화면 파일(public)
  },
};
