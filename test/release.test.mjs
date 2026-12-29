import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8')
const exists = relative => fs.existsSync(path.join(root, relative))
const pkg = JSON.parse(read('package.json'))

test('发布元数据完整且允许公开发布', () => {
  assert.equal(pkg.name, '@fishtofish/dsh-token-ledger')
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
  assert.equal(pkg.private, undefined)
  assert.equal(pkg.publishConfig?.access, 'public')
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.author, 'fishtofish')
  assert.deepEqual(pkg.repository, {
    type: 'git',
    url: 'git+https://github.com/fishtofish/dsh-token-ledger.git',
  })
  assert.equal(pkg.homepage, 'https://github.com/fishtofish/dsh-token-ledger#readme')
  assert.deepEqual(pkg.bugs, { url: 'https://github.com/fishtofish/dsh-token-ledger/issues' })
  assert.equal(pkg.type, 'module')
  assert.ok(pkg.keywords.includes('dsh-plugin'))
  assert.ok(pkg.keywords.includes('deepseek-harness'))
  assert.equal(pkg.engines.node, '>=22.19')
  assert.equal(pkg.engines.dsh, '^0.4.0-rc.1')
  assert.equal(pkg.scripts.prepack, 'npm test')
  assert.equal(exists('LICENSE'), true)
  assert.match(read('LICENSE'), /^MIT License/)
})

test('运行时导出和打包清单覆盖所有发布资源', () => {
  for (const [subpath, target] of Object.entries(pkg.exports)) {
    if (subpath.includes('*')) {
      assert.ok(target.includes('*'), `${subpath} should map wildcard exports to wildcard targets`)
      continue
    }
    assert.equal(exists(target), true, `${subpath} -> ${target}`)
  }
  for (const required of [
    'index.js', 'client.js', 'lib/pricing.js', 'lib/ledger.js', 'lib/preferences.js', 'lib/history.js', 'cordis.patch.yml',
    'locale/zh.json', 'locale/en.json', 'icon.svg', 'README.md', 'CHANGELOG.md', 'LICENSE',
    'docs/DETAIL.md', 'docs/DETAIL.zh.md', 'docs/preview.svg',
  ]) {
    assert.equal(exists(required), true, required)
  }
  for (const entry of ['index.js', 'client.js', 'lib', 'cordis.patch.yml', 'locale', 'icon.svg', 'README.md', 'CHANGELOG.md', 'LICENSE', 'docs']) {
    assert.ok(pkg.files.includes(entry), `files should include ${entry}`)
  }
})

test('中英文插件详情都存在，且各自只引用一张本地功能图', () => {
  for (const locale of ['zh', 'en']) {
    const meta = JSON.parse(read(`locale/${locale}.json`)).meta
    assert.ok(meta.title.length > 0)
    assert.ok(meta.description.length > 60)
    assert.equal(typeof meta.detail, 'string')
    assert.equal(meta.detail.startsWith('docs/'), true)
    assert.equal(meta.detail.endsWith('.md'), true)
    assert.equal(exists(meta.detail), true, meta.detail)
    const lines = read(meta.detail).trim().split(/\r?\n/).filter(Boolean)
    assert.equal(lines.length, 1, 'detail document must contain exactly one image line')
    assert.match(lines[0], /^!\[[^\]]+\]\(preview\.svg\)$/)

    const imagePath = path.join(root, path.dirname(meta.detail), 'preview.svg')
    const image = fs.readFileSync(imagePath, 'utf8').trim()
    assert.ok(image.startsWith('<svg'))
    assert.match(image, /width="640" height="300" viewBox="0 0 640 300"/)
    assert.equal(/<(?:script|style|text|image|foreignObject|animate)\b/i.test(image), false)
    assert.equal(/\son[a-z]+\s*=/i.test(image), false)
    assert.equal(/(?:href|src)\s*=\s*["']https?:/i.test(image), false)
    assert.ok(fs.statSync(imagePath).size < 1024 * 1024)
  }
})

test('更新日志首条版本与包版本一致，README 记录当前兼容范围', () => {
  const changelog = read('CHANGELOG.md')
  const firstVersion = changelog.match(/^##\s+(\d+\.\d+\.\d+)\b/m)?.[1]
  assert.equal(firstVersion, pkg.version)
  const readme = read('README.md')
  assert.ok(readme.includes(`^${pkg.engines.dsh.replace(/^\^/, '')}`))
  assert.ok(readme.includes('CHANGELOG.md'))
  assert.ok(readme.includes('npm pack'))
  assert.ok(readme.includes('npm publish'))
})

test('会话侧栏小节、偏好开关与双语文案均已接入客户端', () => {
  const client = read('client.js')
  assert.ok(client.includes("ctx.slots.inject('conversation.session.panel.section'"))
  assert.ok(client.includes("id: PANEL_ID"))
  assert.ok(client.includes("order: 50"))
  assert.ok(client.includes("preferencesRequest('GET')"))
  assert.ok(client.includes("preferencesRequest('POST', { sessionPanel: next === true })"))
  assert.ok(client.includes("role: 'switch'"))
  for (const key of [
    'panelPrefLabel', 'sectionLabel', 'sectionCurrent', 'sectionToday', 'sectionAll',
    'sectionSummaryMeta', 'metricTokens', 'metricCalls', 'metricHitRate', 'metricCacheSaved',
    'sectionTodayDetail', 'sectionOpen', 'sectionHide',
  ]) {
    assert.ok(client.includes(key + ':'), key)
  }
  assert.ok(client.indexOf("title: d.sectionAll") < client.indexOf("title: d.sectionToday"))
  assert.ok(client.indexOf("title: d.sectionToday") < client.indexOf("title: d.sectionCurrent"))
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-session-panel'))
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-layout'))
  const index = read('index.js')
  assert.ok(index.includes("pathname === '/preferences'"))
  assert.ok(index.includes('preferences.update({ sessionPanel: body.sessionPanel })'))
})

test('独立历史账本、历史记录页面与删除接口均已接入', () => {
  const client = read('client.js')
  const index = read('index.js')
  const history = read('lib/history.js')
  assert.ok(history.includes('HISTORY_CORRUPT'))
  assert.ok(history.includes('.corrupt-'))
  assert.ok(history.includes('tombstones'))
  assert.ok(pkg.scripts.check.includes('lib/history.js'))
  assert.ok(index.includes("pathname === '/history/delete'"))
  assert.ok(index.includes('ledger.deleteHistoryRecord(body.sessionId)'))
  assert.ok(index.includes('BAD_SESSION_ID'))
  assert.ok(index.includes('HISTORY_NOT_FOUND'))
  assert.ok(client.includes('function HistoryView'))
  assert.ok(client.includes("new URL('history/delete', API)"))
  assert.ok(client.includes('tl-tool-btn'))
  assert.ok(client.includes("title: d.historyOpen"))
  assert.ok(client.includes('tl-history-confirm'))
  assert.ok(client.includes('tl-tag-warn'))
  for (const key of [
    'historyOpen', 'historyOpenHint', 'historyTitle', 'historySubtitle', 'historyNote',
    'historySummary', 'historyGroupDeleted', 'historyGroupActive', 'historyWorkspaceLine',
    'historyLastActive', 'historyDelete', 'historyDeleting', 'historyCancel',
    'historyConfirmDelete', 'historyConfirm', 'historyBack', 'historyLocalNote',
    'historyDeleteError', 'sourceDeleted', 'warningHistoryCorrupt', 'warningHistoryWrite',
    'footerPreserved',
  ]) {
    assert.ok(client.includes(key + ':'), key)
  }
  const ledger = read('lib/ledger.js')
  assert.ok(ledger.includes('sourcePresent: false'))
  assert.ok(ledger.includes('deleteHistoryRecord(sessionId)'))
  assert.ok(ledger.includes('HISTORY_WRITE_FAILED'))
  const readme = read('README.md')
  assert.ok(readme.includes('独立历史账本'))
  assert.ok(readme.includes('history.json'))
})

test('仓库协作文件、跨平台 CI 与市场投稿材料完整', () => {
  for (const required of [
    '.gitignore', '.github/workflows/ci.yml', 'docs/PUBLISHING.md',
    'docs/awesome-dsh-plugin-entry.yml',
  ]) {
    assert.equal(exists(required), true, required)
  }
  const ignore = read('.gitignore')
  assert.ok(ignore.includes('node_modules/'))
  assert.ok(ignore.includes('*.tgz'))
  assert.ok(ignore.includes('*.zip'))
  const ci = read('.github/workflows/ci.yml')
  assert.match(ci, /windows-latest/)
  assert.match(ci, /ubuntu-latest/)
  assert.match(ci, /macos-latest/)
  assert.match(ci, /workflow_dispatch/)
  assert.match(ci, /npm test/)
  assert.match(ci, /npm run check/)
  assert.match(ci, /npm pack --dry-run/)

  const entry = read('docs/awesome-dsh-plugin-entry.yml')
  assert.match(entry, /^name: fishtofish\/dsh-token-ledger$/m)
  assert.match(entry, /^url: https:\/\/github\.com\/fishtofish\/dsh-token-ledger$/m)
  assert.match(entry, /^category: usage$/m)
  assert.match(entry, /^\s+en: \S/m)
  assert.match(entry, /^\s+zh: \S/m)

  const publishing = read('docs/PUBLISHING.md')
  assert.ok(publishing.includes('data/plugins/fishtofish__dsh-token-ledger.yml'))
  assert.ok(publishing.includes('npm publish --access public'))
  assert.ok(publishing.includes('git tag -a "v<version>"'))
  assert.ok(publishing.includes(pkg.version))
  assert.ok(read('README.md').includes('docs/PUBLISHING.md'))
})

test('包名、Cordis 模块名与客户端注册 id 保持一致', () => {
  assert.ok(read('cordis.patch.yml').includes(`name: '${pkg.name}'`), 'cordis.patch.yml name must equal package name')
  assert.ok(read('client.js').includes(`  id: '${pkg.name}',`), 'client registration id must equal package name')
  assert.ok(read('index.js').includes("export const name = 'dsh-token-ledger'"), 'host runtime identity stays unscoped')
  assert.ok(read('README.md').includes(`@fishtofish/dsh-token-ledger`))
  assert.ok(read('docs/PUBLISHING.md').includes(`@fishtofish/dsh-token-ledger`))
  assert.ok(read('docs/awesome-dsh-plugin-entry.yml').includes('name: fishtofish/dsh-token-ledger'))
})
