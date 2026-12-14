// Supabase 免费项目保活 Worker
// 每隔几小时请求一次 REST 接口，制造「数据库活动」，避免免费项目因 7 天无活动被暂停。
// 部署：在 services/keepalive 目录执行 npx wrangler deploy

const SUPABASE_URL = 'https://propqdppvxjxorwdowrw.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_l9FY-0TsEN2ijTbgtwjtMQ_KUbU8zs5'

// 轻量查询：只取 1 条分类，走 PostgREST，属于真实数据库读取
async function ping() {
  const startedAt = Date.now()
  const res = await fetch(`${SUPABASE_URL}/rest/v1/categories?select=id&limit=1`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  })
  const body = await res.text()
  return {
    ok: res.ok,
    status: res.status,
    ms: Date.now() - startedAt,
    body: body.slice(0, 200),
    at: new Date().toISOString(),
  }
}

export default {
  // Cron 触发（见 wrangler.toml 的 crons）
  async scheduled(event, env, ctx) {
    const result = await ping()
    console.log('[keepalive]', JSON.stringify(result))
    if (!result.ok) {
      // 项目被暂停时会返回 5xx/526，这里只记录，等下次定时重试
      console.error('[keepalive] 唤醒失败，可能项目已暂停，需要去 Supabase Dashboard 手动 Restore')
    }
  },

  // 手动访问 Worker 地址也能触发一次，方便自查
  async fetch(request, env, ctx) {
    const result = await ping()
    return new Response(JSON.stringify(result, null, 2), {
      status: result.ok ? 200 : 502,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    })
  },
}
