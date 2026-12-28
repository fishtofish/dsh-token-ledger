import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply, inject, name } from '../index.js'

function fakeContext(home) {
  let route
  const disposers = []
  const warnings = []
  const ctx = {
    profileContext: { home },
    webServer: {
      register(value) {
        route = value
        return () => disposers.push('route-disposed')
      },
    },
    logger: { warn: (...args) => warnings.push(args) },
    effect(factory) {
      const dispose = factory()
      disposers.push(dispose)
      return dispose
    },
  }
  return { ctx, getRoute: () => route, disposers, warnings }
}

function fakeResponse() {
  return {
    status: 0,
    headers: null,
    body: '',
    writableEnded: false,
    writeHead(status, headers) { this.status = status; this.headers = headers },
    end(body) { this.body = body; this.writableEnded = true },
  }
}

async function callRoute(route, url, options = {}) {
  const response = fakeResponse()
  const request = {
    method: options.method ?? 'GET',
    url,
    async *[Symbol.asyncIterator]() {
      if (options.body !== undefined) {
        yield Buffer.from(typeof options.body === 'string' ? options.body : JSON.stringify(options.body))
      }
    },
  }
  await route.handler(request, response, options.peer)
  let body = null
  try { body = JSON.parse(response.body) } catch {}
  return { status: response.status, headers: response.headers, body, raw: response.body }
}

test('Host 插件注册只读、所有者可见的 API', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-token-ledger-host-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const { ctx, getRoute, disposers } = fakeContext(home)
  assert.equal(name, 'dsh-token-ledger')
  assert.deepEqual(inject, ['webServer'])
  apply(ctx)

  const route = getRoute()
  assert.ok(route)
  assert.equal(route.kind, 'prefix')
  assert.equal(route.path, '/token-ledger/api')
  assert.equal(route.auth, 'required')

  const owner = { principal: { kind: 'owner' } }
  const today = await callRoute(route, '/token-ledger/api/usage?range=today', { peer: owner })
  assert.equal(today.status, 200)
  assert.equal(today.body.ok, true)
  assert.equal(today.body.data.range, 'today')
  assert.equal(today.body.data.totals.calls, 0)
  assert.equal(today.body.data.pricing.currency, 'CNY')
  assert.equal(today.headers['cache-control'], 'no-store')
  assert.equal(today.headers['content-type'], 'application/json; charset=utf-8')

  // 传输层若已经剥掉 prefix，也应只凭后缀命中同一接口。
  const stripped = await callRoute(route, '/snapshot?range=7d', { peer: owner })
  assert.equal(stripped.status, 200)
  assert.equal(stripped.body.data.range, '7d')

  const root = await callRoute(route, '/', { peer: owner })
  assert.equal(root.status, 200)
  assert.equal(root.body.data.range, 'all')

  const pricing = await callRoute(route, '/pricing', { peer: owner })
  assert.equal(pricing.status, 200)
  assert.equal(pricing.body.data.models.length, 2)

  // 会话侧栏偏好：默认打开，可保存为关闭，并在重新读取时保持。
  const defaults = await callRoute(route, '/preferences', { peer: owner })
  assert.equal(defaults.status, 200)
  assert.equal(defaults.body.data.sessionPanel, true)
  assert.equal(fs.existsSync(path.join(home, 'token-ledger', 'preferences.json')), false)

  const disabled = await callRoute(route, '/preferences', {
    method: 'POST', peer: owner, body: { sessionPanel: false },
  })
  assert.equal(disabled.status, 200)
  assert.equal(disabled.body.data.sessionPanel, false)
  assert.equal(JSON.parse(fs.readFileSync(path.join(home, 'token-ledger', 'preferences.json'), 'utf8')).sessionPanel, false)

  const afterDisable = await callRoute(route, '/preferences', { peer: owner })
  assert.equal(afterDisable.body.data.sessionPanel, false)

  const enabledAgain = await callRoute(route, '/preferences', {
    method: 'POST', peer: owner, body: { sessionPanel: true },
  })
  assert.equal(enabledAgain.status, 200)
  assert.equal(enabledAgain.body.data.sessionPanel, true)

  const badPreference = await callRoute(route, '/preferences', {
    method: 'POST', peer: owner, body: { sessionPanel: 'yes' },
  })
  assert.equal(badPreference.status, 400)
  assert.equal(badPreference.body.error.code, 'BAD_PREFERENCES')
  assert.equal((await callRoute(route, '/preferences', { peer: owner })).body.data.sessionPanel, true)

  const badJson = await callRoute(route, '/preferences', { method: 'POST', peer: owner, body: '{broken' })
  assert.equal(badJson.status, 400)
  assert.equal(badJson.body.error.code, 'BAD_JSON')

  const bigBody = await callRoute(route, '/preferences', {
    method: 'POST', peer: owner, body: JSON.stringify({ sessionPanel: true, padding: 'x'.repeat(5000) }),
  })
  assert.equal(bigBody.status, 413)
  assert.equal(bigBody.body.error.code, 'BODY_TOO_LARGE')

  const forbidden = await callRoute(route, '/usage', { peer: { principal: { kind: 'guest' } } })
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.body.error.code, 'FORBIDDEN')
  assert.equal(JSON.stringify(forbidden.body).includes('total'), false)

  const forbiddenWrite = await callRoute(route, '/preferences', {
    method: 'POST', peer: { principal: { kind: 'guest' } }, body: { sessionPanel: false },
  })
  assert.equal(forbiddenWrite.status, 403)
  assert.equal((await callRoute(route, '/preferences', { peer: owner })).body.data.sessionPanel, true)

  const write = await callRoute(route, '/usage', { method: 'POST', peer: owner })
  assert.equal(write.status, 405)
  assert.equal(write.body.error.code, 'METHOD_NOT_ALLOWED')

  const missing = await callRoute(route, '/nope', { peer: owner })
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, 'NOT_FOUND')

  assert.equal(typeof disposers[0], 'function')
  disposers[0]()
  assert.deepEqual(disposers, [disposers[0], 'route-disposed'])
})

test('Host 历史删除接口仅所有者可用、严格校验并持久扣减总数据', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-token-ledger-host-delete-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  const now = Date.now()
  const directory = path.join(home, 'sessions', '--E-Work-Api--', 'session-host')
  fs.mkdirSync(directory, { recursive: true })
  const lines = [
    { type: 'session', version: 4, id: 'session-host', createdAt: now - 1000, cwd: 'E:\\Work\\Api' },
    {
      type: 'session/title', seq: 1, time: now - 500,
      data: { title: 'Host API 对话', source: { kind: 'user' } },
    },
    {
      type: 'assistant/message', seq: 2, time: now - 500,
      data: {
        turn: 1, step: 2,
        message: {
          role: 'assistant',
          source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' },
        },
        usage: {
          inputTokens: 1000, outputTokens: 100, cacheReadTokens: 0,
          cacheWriteTokens: 0, totalTokens: 1100,
        },
        stream: [],
      },
    },
  ]
  const logFile = path.join(directory, 'session.v4.jsonl')
  fs.writeFileSync(logFile, lines.map(line => JSON.stringify(line)).join('\n') + '\n')

  const { ctx, getRoute } = fakeContext(home)
  apply(ctx)
  const route = getRoute()
  const owner = { principal: { kind: 'owner' } }
  const guest = { principal: { kind: 'guest' } }

  const before = await callRoute(route, '/token-ledger/api/usage?range=all', { peer: owner })
  assert.equal(before.status, 200)
  assert.equal(before.body.data.totals.calls, 1)
  assert.equal(before.body.data.diagnostics.historySessions, 1)
  const historyPath = path.join(home, 'token-ledger', 'history.json')
  const book = JSON.parse(fs.readFileSync(historyPath, 'utf8'))
  assert.equal(book.records['session-host'].title, 'Host API 对话')
  assert.equal(book.records['session-host'].workspaceTitle, 'Api')

  const forbidden = await callRoute(route, '/history/delete', {
    method: 'POST', peer: guest, body: { sessionId: 'session-host' },
  })
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.body.error.code, 'FORBIDDEN')
  assert.equal((await callRoute(route, '/usage?range=all', { peer: owner })).body.data.totals.calls, 1)

  for (const body of [
    {},
    { sessionId: '' },
    { sessionId: '   ' },
    { sessionId: 42 },
    { sessionId: 'x'.repeat(257) },
  ]) {
    const bad = await callRoute(route, '/history/delete', { method: 'POST', peer: owner, body })
    assert.equal(bad.status, 400)
    assert.equal(bad.body.error.code, 'BAD_SESSION_ID')
  }
  const badJson = await callRoute(route, '/history/delete', {
    method: 'POST', peer: owner, body: '{broken',
  })
  assert.equal(badJson.status, 400)
  assert.equal(badJson.body.error.code, 'BAD_JSON')

  // 删除只接受 POST；不存在的会话返回 404，且不会误删其他记录。
  const getAttempt = await callRoute(route, '/history/delete', { peer: owner })
  assert.equal(getAttempt.status, 404)
  assert.equal(getAttempt.body.error.code, 'NOT_FOUND')
  const missing = await callRoute(route, '/history/delete', {
    method: 'POST', peer: owner, body: { sessionId: 'session-missing' },
  })
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, 'HISTORY_NOT_FOUND')
  assert.equal((await callRoute(route, '/usage?range=all', { peer: owner })).body.data.totals.calls, 1)

  const removed = await callRoute(route, '/history/delete', {
    method: 'POST', peer: owner, body: { sessionId: 'session-host' },
  })
  assert.equal(removed.status, 200)
  assert.deepEqual(removed.body, { ok: true, data: { removed: true, sessionId: 'session-host' } })

  const after = await callRoute(route, '/usage?range=all', { peer: owner })
  assert.equal(after.status, 200)
  assert.equal(after.body.data.totals.calls, 0)
  assert.equal(after.body.data.totals.cost.total, 0)
  assert.equal(after.body.data.totals.sessions, 0)
  assert.equal(after.body.data.diagnostics.sessionsOnDisk, 1)
  assert.equal(after.body.data.diagnostics.historySessions, 0)
  assert.equal(after.body.data.diagnostics.sourceDeletedSessions, 0)
  assert.equal(after.body.data.diagnostics.tombstones, 1)
  assert.equal(fs.existsSync(logFile), true, '插件删除历史记录不能改动 DSH 日志')
  const saved = JSON.parse(fs.readFileSync(historyPath, 'utf8'))
  assert.deepEqual(saved.records, {})
  assert.equal(typeof saved.tombstones['session-host'], 'number')

  // 日志仍在，后续同步也不会重新导入；重复删除返回 404。
  const again = await callRoute(route, '/usage?range=all', { peer: owner })
  assert.equal(again.body.data.totals.calls, 0)
  const secondDelete = await callRoute(route, '/history/delete', {
    method: 'POST', peer: owner, body: { sessionId: 'session-host' },
  })
  assert.equal(secondDelete.status, 404)
  assert.equal(secondDelete.body.error.code, 'HISTORY_NOT_FOUND')
})
