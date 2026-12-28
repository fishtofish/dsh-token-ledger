/**
 * DSH Host half of Token 账本。
 *
 * 注册仅本机所有者可用的同源 JSON 接口：读取统计、保存界面偏好、删除插件历史记录。
 * 所有计算都在本机完成，不调用外部网络、不读取凭据、不修改 DSH 会话日志。
 */
import { homedir } from 'node:os'
import path from 'node:path'
import { TokenLedger } from './lib/ledger.js'
import { Preferences, PreferencesError } from './lib/preferences.js'
import { getPricingInfo } from './lib/pricing.js'

export { TokenLedger, Preferences }

export const name = 'dsh-token-ledger'
export const inject = ['webServer']

const API_PREFIX = '/token-ledger/api'
const MAX_BODY_BYTES = 4096

function sendJson(res, status, payload) {
  if (res.writableEnded) return
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(JSON.stringify(payload))
}

function errorPayload(code, message) {
  return { ok: false, error: { code, message } }
}

class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function readJsonObject(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const bytes = Buffer.from(chunk)
    size += bytes.length
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'BODY_TOO_LARGE', '请求体过大。')
    chunks.push(bytes)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(400, 'BAD_JSON', '请求体必须是 JSON 对象。')
    }
    return parsed
  } catch (error) {
    if (error instanceof HttpError) throw error
    throw new HttpError(400, 'BAD_JSON', '请求体不是合法 JSON。')
  }
}

function routePath(requestUrl) {
  const url = new URL(requestUrl ?? '/', 'http://localhost')
  if (url.pathname === API_PREFIX || url.pathname.startsWith(API_PREFIX + '/')) {
    return { url, pathname: url.pathname.slice(API_PREFIX.length) || '/' }
  }
  return { url, pathname: url.pathname.startsWith('/') ? url.pathname : '/' + url.pathname }
}

export function apply(ctx) {
  const home = ctx.profileContext?.home ?? process.env.DSH_HOME ?? path.join(homedir(), '.dsh')
  const ledger = new TokenLedger({ home })
  const preferences = new Preferences({ home })

  ctx.effect(
    () => ctx.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      auth: 'required',
      handler: async (req, res, ...hostPeer) => {
        try {
          // 与微信桥相同：缺少 peer 的旧传输保持兼容，明确为非所有者的 peer 拒绝读取。
          const peer = hostPeer[0]
          if (peer?.principal && peer.principal.kind !== 'owner') {
            return sendJson(res, 403, errorPayload('FORBIDDEN', '只有本机所有者可以查看 Token 账本。'))
          }
          const method = req.method ?? 'GET'
          const { url, pathname } = routePath(req.url)
          if (method === 'GET' || method === 'HEAD') {
            if (pathname === '/' || pathname === '/usage' || pathname === '/snapshot') {
              const range = url.searchParams.get('range') || 'all'
              const snapshot = ledger.snapshot({ range })
              return sendJson(res, 200, { ok: true, data: snapshot })
            }
            if (pathname === '/preferences') {
              return sendJson(res, 200, { ok: true, data: preferences.read() })
            }
            if (pathname === '/pricing') {
              return sendJson(res, 200, { ok: true, data: getPricingInfo() })
            }
            return sendJson(res, 404, errorPayload('NOT_FOUND', '接口不存在。'))
          }
          if (method === 'POST' && pathname === '/preferences') {
            const body = await readJsonObject(req)
            if (typeof body.sessionPanel !== 'boolean') {
              return sendJson(res, 400, errorPayload('BAD_PREFERENCES', 'sessionPanel 必须是布尔值。'))
            }
            const next = preferences.update({ sessionPanel: body.sessionPanel })
            return sendJson(res, 200, { ok: true, data: next })
          }
          if (method === 'POST' && pathname === '/history/delete') {
            const body = await readJsonObject(req)
            if (typeof body.sessionId !== 'string' || !body.sessionId.trim() || body.sessionId.length > 256) {
              return sendJson(res, 400, errorPayload('BAD_SESSION_ID', 'sessionId 必须是非空字符串。'))
            }
            let removed
            try {
              removed = ledger.deleteHistoryRecord(body.sessionId)
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error)
              ctx.logger?.warn?.('[dsh-token-ledger] history delete failed:', message)
              return sendJson(res, 500, errorPayload('HISTORY_WRITE_FAILED', '删除历史记录失败：' + message))
            }
            if (!removed) return sendJson(res, 404, errorPayload('HISTORY_NOT_FOUND', '历史记录不存在。'))
            return sendJson(res, 200, { ok: true, data: { removed: true, sessionId: body.sessionId } })
          }
          return sendJson(res, 405, errorPayload('METHOD_NOT_ALLOWED', 'Token 账本只允许读取统计、保存界面偏好和删除历史记录。'))
        } catch (error) {
          if (error instanceof HttpError) {
            return sendJson(res, error.status, errorPayload(error.code, error.message))
          }
          if (error instanceof PreferencesError) {
            return sendJson(res, 400, errorPayload(error.code, error.message))
          }
          const message = error instanceof Error ? error.message : String(error)
          ctx.logger?.warn?.('[dsh-token-ledger] usage snapshot failed:', message)
          return sendJson(res, 500, errorPayload('SNAPSHOT_FAILED', '读取会话用量失败：' + message))
        }
      },
    }),
    'dsh-token-ledger: local usage API',
  )
}
