/* DSH Client half: 一个侧栏入口和一张全局的 Token 账本页面。 */
;(() => {
window.__ModuleLoader__.load({
  id: '@fishtofish/dsh-token-ledger',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useState, useSyncExternalStore } = React
    const PANEL_ID = 'token-ledger'
    const NS = 'dsh-token-ledger'

    const zh = {
      nav: 'Token 账本',
      title: 'Token 账本',
      subtitle: '把每一次对话的 Token 消耗，换算成看得见的人民币。',
      loading: '正在读取本机会话日志…',
      loadError: '暂时读不到 Token 账本',
      loadErrorHint: '本机接口没有返回结果。会话数据仍然安全地留在本机，可以重试读取。',
      retry: '重新读取',
      refresh: '立即刷新',
      refreshing: '正在同步',
      autoSync: '自动同步',
      syncedAt: '同步于 {time}',
      syncPaused: '同步未连接',
      neverSynced: '尚未同步',
      staleData: '本次刷新失败，正在显示上一次同步的数据：{error}',
      rangeLoading: '正在切换统计范围…',
      panelPrefLabel: '会话侧栏显示',
      panelPrefHint: '在会话侧栏中显示本次对话与今日花费；关闭后自动隐藏。',
      panelPrefLoading: '读取设置…',
      panelPrefSaving: '保存中…',
      panelPrefError: '设置保存失败，点此重试',
      panelPrefAria: '在会话侧栏中显示 Token 账本',
      sectionLabel: 'Token 账本',
      sectionCurrent: '本次对话',
      sectionToday: '今日全部',
      sectionAll: '全部累计',
      sectionSummaryMeta: '{workspaces} 个工作区 · {sessions} 个对话',
      estimateShort: '估算',
      metricTokens: '总 Token',
      metricCalls: '模型调用',
      metricHitRate: '缓存命中率',
      metricCacheSaved: '缓存已省',
      metricCallsValue: '{n} 次',
      sectionDetail: '{tokens} tokens · {calls} 次 · 缓存省 ¥{saved}',
      sectionTodayDetail: '{tokens} tokens · {calls} 次',
      sectionDetailEmpty: '尚无模型调用 · 今日已用 ¥{today}',
      sectionOpen: '打开完整账本',
      sectionHide: '不再显示',
      sectionHideTitle: '关闭会话侧栏里的 Token 账本（可在完整账本页面重新开启）',
      sectionLoading: '正在读取用量…',
      sectionError: '用量读取失败，稍后自动重试',
      sectionRetry: '立即重试',
      sectionStale: '暂时无法同步，显示上次数据',
      historyOpen: '历史记录',
      historyOpenHint: '查看独立历史账本并管理记录',
      historyTitle: '历史记录',
      historySubtitle: '插件独立账本 · 删除 DSH 会话不会丢失',
      historyNote: '历史记录保存在本机。删除 DSH 会话不会改变总数据，只有在这里删除记录才会从总数据中扣除。',
      historySummary: '共 {total} 条 · 保留 {deleted} 条已删除会话',
      historyGroupDeleted: 'DSH 会话已删除 · 数据仍保留',
      historyGroupActive: 'DSH 会话仍存在 · 自动同步',
      historyWorkspace: '工作区',
      historyWorkspaceLine: '工作区：{workspace}',
      historyLastActive: '最近活动',
      historyEmptyTitle: '还没有历史记录',
      historyEmptyBody: '同步过 DSH 会话后，这里会保存每个对话的工作区、名称和用量。',
      historyDelete: '删除记录',
      historyDeleting: '正在删除…',
      historyCancel: '取消',
      historyConfirmDelete: '确认删除',
      historyConfirm: '删除「{title}」的账本记录后，它的估算花费 {cost} 和 {tokens} tokens 将从总数据中移除，且不会从 DSH 日志自动恢复。',
      historyBack: '← 返回账本',
      historyLocalNote: '本机独立账本 · 删除 DSH 会话不影响这里',
      historyDeleteError: '删除失败：{error}',
      sourceDeleted: '来源已删除',
      warningHistoryCorrupt: '历史账本文件损坏，已备份为 {file} 并重新建立：{detail}',
      warningHistoryWrite: '历史账本写入失败，当前数据仅保存在内存中，稍后同步会重试：{detail}',
      rangeLabel: '统计范围',
      all: '全部',
      today: '今天',
      '7d': '近 7 天',
      '30d': '近 30 天',
      spendAll: '全部对话估算花费',
      spendToday: '今天估算花费',
      spend7d: '近 7 天估算花费',
      spend30d: '近 30 天估算花费',
      callsLine: '{tokens} tokens · {calls} 次模型调用',
      countsLine: '{workspaces} 个工作区 · {sessions} 个对话',
      unpricedNotice: '另有 {tokens} tokens 未计价',
      cacheHit: '输入 · 缓存命中',
      cacheMiss: '输入 · 缓存未命中',
      output: '输出 tokens',
      inputShare: '占输入 {rate}',
      savingsTitle: '相对基准的节省参考（不抵扣上方花费）',
      savingsCache: '缓存少花 ¥{amount}',
      savingsCacheBasis: '相对全部输入按未命中价',
      savingsOffPeak: '空闲时段少花 ¥{amount}',
      savingsOffPeakBasis: '相对高峰价',
      savingsNote: '两项基准不同，不可相加。',
      partialDataNotice: '读取有提示，汇总可能不完整',
      officialPrice: '官方人民币牌价',
      officialChecked: '2026-12-27 核对',
      trendTitle: '近 14 天花费',
      trendSubtitle: '北京时间自然日 · 含全部工作区',
      trendTotal: '14 天合计 ¥{amount}',
      trendMax: '单日最高 ¥{amount}',
      trendEmpty: '近 14 天暂无花费',
      trendAria: '近 14 天每日估算花费柱状图',
      trendBar: '{date} · ¥{cost} · {tokens} tokens · {calls} 次调用',
      workspacesTitle: '工作区与对话',
      workspacesSubtitle: '按估算花费从高到低',
      expandAll: '全部展开',
      collapseAll: '全部收起',
      historical: '历史日志',
      workspaceMeta: '{sessions} 个对话 · {calls} 次调用 · {tokens} tokens',
      shareOfTotal: '占全部花费 {share}',
      sessionCalls: '{calls} 次调用',
      sessionTokens: '{tokens} tokens',
      sessionEmpty: '尚无模型调用',
      sessionEmptyAt: '创建于 {time}',
      newChat: '新对话',
      untitled: '未命名对话',
      archived: '已归档',
      branch: '分支对话',
      cacheRateShort: '缓存命中 {rate}',
      zeroAllTitle: '还没有可统计的模型用量',
      zeroAllBody: '开始一段 DeepSeek 对话后，这里会自动出现按工作区、对话拆分的 Token 与估算费用。',
      zeroRangeTitle: '这个时间范围内没有模型调用',
      zeroRangeBody: '换个范围看看，全部历史用量仍在账本里。',
      viewAll: '查看全部',
      pricingTitle: '官方价目',
      pricingUnit: '元 / 百万 tokens',
      pricingSubtitle: '按记录时间自动区分空闲与高峰',
      pricingModel: '模型',
      pricingOffPeak: '空闲',
      pricingPeak: '高峰',
      pricingHit: '输入 · 命中',
      pricingMiss: '输入 · 未命中',
      pricingOutput: '输出',
      currentModel: '在用',
      pricingRule: '高峰时段为北京时间周一至周五 09:00–12:00、14:00–18:00，中国法定节假日除外；其余时间（含周末）按空闲价，约为高峰的 5 折。',
      officialLink: '查看 DeepSeek 官方价格页 ↗',
      scopeTitle: '统计口径',
      scope1: '扫描本机所有会话日志，包括已归档对话和历史工作区目录。',
      scope2: '逐条统计助手回复与上下文压缩记录的真实 TokenUsage；分叉会话继承的历史用量不重复计入。',
      scope3: '按每条记录的北京时间、当前官方牌价重算，属于估算；实际扣费以 DeepSeek 平台账单为准。',
      scope4: '标题生成、联网搜索等未在日志中记录用量的独立调用不在模型费用内；非官方或未知模型只计 Token，不猜价格。',
      privacy: '只在本机读取日志与工作区索引，不上传对话内容，也不读取 API 密钥。',
      modelMix: '本轮计价模型',
      unpricedLabel: '未计价',
      footerPrefix: '已扫描 {files} 份日志 · 账本保留 {sessions} 个对话',
      footerPreserved: ' · 其中 {count} 个来源已在 DSH 删除',
      footerSkipped: ' · 已跳过继承的重复用量 {count} 条',
      footerWarnings: ' · {count} 条读取提示',
      warningTitle: '有 {count} 条读取提示，涉及的数据可能不完整：',
      warningFile: '{file}：{detail}',
      warningStale: '{file} 当前无法重读，仍沿用上次成功解析的数据（{detail}）',
      warningLinesSkipped: '{file} 有 {count} 行无法解析，已跳过',
      warningRegistry: '工作区索引读取失败：{detail}；对话仍按日志目录归类',
      warningMore: '另有 {count} 条提示未显示',
      lang: 'zh-CN',
      tokenNumber: '{n} tokens',
      yuan: '¥',
      dash: '—',
      breakdownAria: 'Token 分类花费',
    }

    const en = {
      nav: 'Token ledger',
      title: 'Token ledger',
      subtitle: 'Turn every conversation’s token usage into spending you can actually feel.',
      loading: 'Reading local session logs…',
      loadError: 'Token ledger is unavailable',
      loadErrorHint: 'The local endpoint returned no data. Your sessions are still safely on this machine; try again.',
      retry: 'Try again',
      refresh: 'Refresh now',
      refreshing: 'Syncing',
      autoSync: 'Auto sync',
      syncedAt: 'Synced at {time}',
      syncPaused: 'Sync unavailable',
      neverSynced: 'Not synced yet',
      staleData: 'Refresh failed; showing the last synced data: {error}',
      rangeLoading: 'Switching time range…',
      panelPrefLabel: 'Show in session panel',
      panelPrefHint: 'Show this chat and today’s spend in the session panel; turn off to hide it.',
      panelPrefLoading: 'Loading setting…',
      panelPrefSaving: 'Saving…',
      panelPrefError: 'Could not save, click to retry',
      panelPrefAria: 'Show Token ledger in the session panel',
      sectionLabel: 'Token ledger',
      sectionCurrent: 'This chat',
      sectionToday: 'Today, all chats',
      sectionAll: 'All time',
      sectionSummaryMeta: '{workspaces} workspaces · {sessions} chats',
      estimateShort: 'est.',
      metricTokens: 'Total tokens',
      metricCalls: 'Model calls',
      metricHitRate: 'Cache hit rate',
      metricCacheSaved: 'Cache saved',
      metricCallsValue: '{n} calls',
      sectionDetail: '{tokens} tokens · {calls} calls · saved ¥{saved}',
      sectionTodayDetail: '{tokens} tokens · {calls} calls',
      sectionDetailEmpty: 'No model calls yet · today ¥{today}',
      sectionOpen: 'Open full ledger',
      sectionHide: 'Hide this section',
      sectionHideTitle: 'Hide Token ledger from the session panel (re-enable it on the full ledger page)',
      sectionLoading: 'Reading usage…',
      sectionError: 'Could not load usage; retrying automatically',
      sectionRetry: 'Retry now',
      sectionStale: 'Could not sync; showing the last data',
      historyOpen: 'History',
      historyOpenHint: 'Open the plugin-owned history and manage records',
      historyTitle: 'History',
      historySubtitle: 'Plugin-owned ledger · deleting a DSH chat does not remove it',
      historyNote: 'History stays on this machine. Deleting a DSH chat does not change the totals; only deleting a record here removes it from the totals.',
      historySummary: '{total} records · {deleted} preserved deleted chats',
      historyGroupDeleted: 'Deleted from DSH · usage retained',
      historyGroupActive: 'Still in DSH · syncing automatically',
      historyWorkspace: 'Workspace',
      historyWorkspaceLine: 'Workspace: {workspace}',
      historyLastActive: 'Last active',
      historyEmptyTitle: 'No history yet',
      historyEmptyBody: 'Once DSH chats are synced, each chat’s workspace, name, and usage are kept here.',
      historyDelete: 'Delete record',
      historyDeleting: 'Deleting…',
      historyCancel: 'Cancel',
      historyConfirmDelete: 'Delete record',
      historyConfirm: 'Deleting the ledger record for “{title}” removes its estimated {cost} and {tokens} tokens from the totals. It will not be restored from DSH logs.',
      historyBack: '← Back to ledger',
      historyLocalNote: 'Local ledger · deleting DSH chats does not affect it',
      historyDeleteError: 'Delete failed: {error}',
      sourceDeleted: 'Source deleted',
      warningHistoryCorrupt: 'The history ledger file was corrupt. It was backed up as {file} and recreated: {detail}',
      warningHistoryWrite: 'Could not write the history ledger; current data is kept in memory and will be retried: {detail}',
      rangeLabel: 'Time range',
      all: 'All',
      today: 'Today',
      '7d': '7 days',
      '30d': '30 days',
      spendAll: 'Estimated spend, all chats',
      spendToday: 'Estimated spend today',
      spend7d: 'Estimated spend, last 7 days',
      spend30d: 'Estimated spend, last 30 days',
      callsLine: '{tokens} tokens · {calls} model calls',
      countsLine: '{workspaces} workspaces · {sessions} chats',
      unpricedNotice: '{tokens} more tokens are unpriced',
      cacheHit: 'Input · cache hit',
      cacheMiss: 'Input · cache miss',
      output: 'Output tokens',
      inputShare: '{rate} of input',
      savingsTitle: 'Savings vs. alternative baselines (not deducted from spend above)',
      savingsCache: 'Cache saved ¥{amount}',
      savingsCacheBasis: 'vs. billing all input as cache miss',
      savingsOffPeak: 'Off-peak saved ¥{amount}',
      savingsOffPeakBasis: 'vs. peak rates',
      savingsNote: 'Different baselines; do not add them together.',
      partialDataNotice: 'Read notices: totals may be incomplete',
      officialPrice: 'Official CNY rates',
      officialChecked: 'Checked 2026-12-27',
      trendTitle: 'Spend over 14 days',
      trendSubtitle: 'Beijing calendar days · all workspaces',
      trendTotal: '14-day total ¥{amount}',
      trendMax: 'Highest day ¥{amount}',
      trendEmpty: 'No spend in the last 14 days',
      trendAria: 'Bar chart of estimated daily spend over the last 14 days',
      trendBar: '{date} · ¥{cost} · {tokens} tokens · {calls} calls',
      workspacesTitle: 'Workspaces & chats',
      workspacesSubtitle: 'Highest estimated spend first',
      expandAll: 'Expand all',
      collapseAll: 'Collapse all',
      historical: 'History log',
      workspaceMeta: '{sessions} chats · {calls} calls · {tokens} tokens',
      shareOfTotal: '{share} of total spend',
      sessionCalls: '{calls} calls',
      sessionTokens: '{tokens} tokens',
      sessionEmpty: 'No model calls yet',
      sessionEmptyAt: 'Created {time}',
      newChat: 'New chat',
      untitled: 'Untitled chat',
      archived: 'Archived',
      branch: 'Branch',
      cacheRateShort: 'Cache hit {rate}',
      zeroAllTitle: 'No model usage to count yet',
      zeroAllBody: 'Once a DeepSeek chat starts, tokens and estimated spend will appear here by workspace and conversation.',
      zeroRangeTitle: 'No model calls in this range',
      zeroRangeBody: 'Try another range; your full history is still in the ledger.',
      viewAll: 'View all',
      pricingTitle: 'Official rates',
      pricingUnit: 'CNY / 1M tokens',
      pricingSubtitle: 'Off-peak or peak, chosen from each record’s time',
      pricingModel: 'Model',
      pricingOffPeak: 'Off-peak',
      pricingPeak: 'Peak',
      pricingHit: 'Input · hit',
      pricingMiss: 'Input · miss',
      pricingOutput: 'Output',
      currentModel: 'In use',
      pricingRule: 'Peak hours are 09:00–12:00 and 14:00–18:00 Beijing time, Monday to Friday, excluding Chinese public holidays. All other hours, including weekends, use the off-peak rate at half price.',
      officialLink: 'View DeepSeek official pricing ↗',
      scopeTitle: 'How this is counted',
      scope1: 'Scans every local session log, including archived chats and historical workspace folders.',
      scope2: 'Counts recorded TokenUsage from assistant replies and context compaction. Inherited fork history is not billed twice.',
      scope3: 'Repriced with current official rates and each record’s Beijing time. This is an estimate; DeepSeek’s bill is authoritative.',
      scope4: 'Separate title-generation or web-search calls without logged usage are excluded. Unofficial or unknown models count tokens but keep no guessed cost.',
      privacy: 'Reads logs and workspace indexes locally only. No chat content is uploaded and no API key is read.',
      modelMix: 'Priced models in this view',
      unpricedLabel: 'Unpriced',
      footerPrefix: 'Scanned {files} logs · ledger keeps {sessions} chats',
      footerPreserved: ' · {count} with source deleted from DSH',
      footerSkipped: ' · skipped {count} inherited duplicate records',
      footerWarnings: ' · {count} read notices',
      warningTitle: '{count} read notices; affected data may be incomplete:',
      warningFile: '{file}: {detail}',
      warningStale: '{file} could not be re-read; using its last successful parse ({detail})',
      warningLinesSkipped: '{file}: skipped {count} unreadable lines',
      warningRegistry: 'Workspace index unreadable: {detail}; chats still group by log folder',
      warningMore: '{count} more notices not shown',
      lang: 'en',
      tokenNumber: '{n} tokens',
      yuan: '¥',
      dash: '—',
      breakdownAria: 'Spend by token category',
    }

    const STRINGS = { zh, en }
    const RANGES = ['all', 'today', '7d', '30d']
    const RANGE_LABEL_KEY = { all: 'all', today: 'today', '7d': '7d', '30d': '30d' }
    const SPEND_LABEL_KEY = { all: 'spendAll', today: 'spendToday', '7d': 'spend7d', '30d': 'spend30d' }
    const DAY_MS = 86400000
    const CHINA_OFFSET_MS = 8 * 3600000

    function template(text, values) {
      return String(text).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '')
    }

    function languageOf(locale) {
      try {
        const active = locale?.getSnapshot?.()?.active
        if (typeof active === 'string' && active) return active.toLowerCase().startsWith('zh') ? 'zh' : 'en'
      } catch {}
      try {
        return (navigator?.language || 'zh').toLowerCase().startsWith('zh') ? 'zh' : 'en'
      } catch {
        return 'zh'
      }
    }

    function useActiveLanguage(locale) {
      const [language, setLanguage] = useState(() => languageOf(locale))
      useEffect(() => {
        setLanguage(languageOf(locale))
        if (typeof locale?.subscribe !== 'function') return undefined
        const stop = locale.subscribe(() => setLanguage(languageOf(locale)))
        return typeof stop === 'function' ? stop : undefined
      }, [locale])
      return language
    }

    function apiDirectory() {
      let base = document.baseURI
      try {
        const url = new URL(base)
        if (!url.pathname.endsWith('/')) url.pathname = url.pathname.replace(/[^/]*$/, '')
        url.search = ''
        url.hash = ''
        base = url.href
      } catch {}
      return new URL('token-ledger/api/', base)
    }

    const API = apiDirectory()

    async function fetchSnapshot(range, signal) {
      const endpoint = new URL('usage', API)
      endpoint.searchParams.set('range', range)
      let response
      try {
        response = await fetch(endpoint.href, {
          method: 'GET',
          headers: { accept: 'application/json' },
          cache: 'no-store',
          signal,
        })
      } catch (error) {
        if (error?.name === 'AbortError') throw error
        throw new Error(error instanceof Error ? error.message : String(error))
      }
      let payload = null
      try {
        payload = await response.json()
      } catch {}
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error?.message || `HTTP ${response.status}`)
      }
      return payload.data
    }

    const PREFERENCES_ENDPOINT = new URL('preferences', API)

    async function preferencesRequest(method, body) {
      let response
      try {
        response = await fetch(PREFERENCES_ENDPOINT.href, {
          method,
          headers: body === undefined
            ? { accept: 'application/json' }
            : { accept: 'application/json', 'content-type': 'application/json' },
          cache: 'no-store',
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        })
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : String(error))
      }
      let payload = null
      try { payload = await response.json() } catch {}
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error?.message || `HTTP ${response.status}`)
      }
      return payload.data
    }

    async function deleteHistoryRecord(sessionId) {
      let response
      try {
        response = await fetch(new URL('history/delete', API).href, {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ sessionId }),
        })
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : String(error))
      }
      let payload = null
      try { payload = await response.json() } catch {}
      if (!response.ok || payload?.ok !== true) {
        throw new Error(payload?.error?.message || `HTTP ${response.status}`)
      }
      return payload.data
    }

    /**
     * 会话侧栏显示偏好：由 Host 保存，页面与会话侧栏组件共享同一个客户端快照。
     * enabled 为 null 表示还没有读到服务端偏好；此时侧栏 section 不渲染，避免闪一下再消失。
     */
    function createPreferenceStore() {
      let state = { status: 'idle', enabled: null, error: null }
      const listeners = new Set()
      let loading = null
      const publish = next => {
        state = next
        for (const listener of listeners) listener()
      }
      const load = force => {
        if (loading) return loading
        if (!force && (state.status === 'ready' || state.status === 'saving')) return Promise.resolve()
        publish({ ...state, status: 'loading', error: null })
        loading = preferencesRequest('GET')
          .then(data => publish({ status: 'ready', enabled: data.sessionPanel === true, error: null }))
          .catch(error => publish({
            status: 'error',
            enabled: state.enabled,
            error: error instanceof Error ? error.message : String(error),
          }))
          .finally(() => { loading = null })
        return loading
      }
      const subscribe = listener => {
        listeners.add(listener)
        if (state.status === 'idle') void load(false)
        return () => { listeners.delete(listener) }
      }
      const setEnabled = async next => {
        if (state.status === 'saving' || state.enabled === null) return false
        const previous = state.enabled
        publish({ status: 'saving', enabled: next === true, error: null })
        try {
          const data = await preferencesRequest('POST', { sessionPanel: next === true })
          publish({ status: 'ready', enabled: data.sessionPanel === true, error: null })
          return true
        } catch (error) {
          publish({
            status: 'error',
            enabled: previous,
            error: error instanceof Error ? error.message : String(error),
          })
          return false
        }
      }
      return { getSnapshot: () => state, subscribe, load, setEnabled }
    }

    function usePreferences(store) {
      return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
    }

    function useLedger(range) {
      const [state, setState] = useState({
        requestedRange: null,
        range: null,
        data: null,
        error: null,
        loading: true,
        busy: false,
        syncedAt: null,
      })
      const [reloadKey, setReloadKey] = useState(0)

      useEffect(() => {
        let alive = true
        let timer = null
        let controller = null
        setState(previous => ({
          ...previous,
          requestedRange: range,
          // 保留上一次成功的数据和它的范围；成功后再一起原子替换，切换范围时页头/按钮不卸载。
          error: null,
          loading: true,
          busy: true,
        }))

        const schedule = () => {
          if (!alive) return
          clearTimeout(timer)
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          timer = setTimeout(() => { void tick() }, 4000)
        }

        const tick = async () => {
          if (!alive) return
          controller?.abort()
          controller = new AbortController()
          setState(previous => ({ ...previous, busy: true }))
          try {
            const data = await fetchSnapshot(range, controller.signal)
            if (!alive) return
            setState({
              requestedRange: range,
              range,
              data,
              error: null,
              loading: false,
              busy: false,
              syncedAt: Date.now(),
            })
          } catch (error) {
            if (!alive || error?.name === 'AbortError') return
            const message = error instanceof Error ? error.message : String(error)
            setState(previous => ({
              ...previous,
              requestedRange: range,
              error: message,
              loading: false,
              busy: false,
            }))
          } finally {
            if (alive) schedule()
          }
        }

        const onVisibility = () => {
          if (document.visibilityState === 'visible') {
            clearTimeout(timer)
            void tick()
          } else {
            clearTimeout(timer)
          }
        }

        void tick()
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          alive = false
          clearTimeout(timer)
          controller?.abort()
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [range, reloadKey])

      const refresh = useCallback(() => setReloadKey(value => value + 1), [])
      return { ...state, refresh }
    }

    function formatInt(value) {
      const n = Number.isFinite(value) ? Math.round(value) : 0
      return n.toLocaleString('en-US')
    }

    function formatMoney(value, precise = false) {
      const n = Number.isFinite(value) ? value : 0
      const abs = Math.abs(n)
      const digits = precise && abs > 0 && abs < 0.01 ? 4 : 2
      return n.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    }

    function formatCompact(number, language) {
      const n = Number.isFinite(number) ? number : 0
      const abs = Math.abs(n)
      if (language === 'en') {
        if (abs >= 1e9) return (n / 1e9).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'B'
        if (abs >= 1e6) return (n / 1e6).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + 'M'
        if (abs >= 1e3) return (n / 1e3).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + 'K'
        return formatInt(n)
      }
      if (abs >= 1e8) {
        return (n / 1e8).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' 亿'
      }
      if (abs >= 1e4) {
        return (n / 1e4).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' 万'
      }
      return formatInt(n)
    }

    function percent(part, whole) {
      if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return '—'
      return (part / whole * 100).toFixed(1) + '%'
    }

    function chinaDateKey(timestamp) {
      const date = new Date(timestamp + CHINA_OFFSET_MS)
      return date.toISOString().slice(0, 10)
    }

    function formatDateTime(timestamp, reference, language, withTime = true) {
      if (!Number.isFinite(timestamp)) return '—'
      const time = new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(timestamp)
      const day = chinaDateKey(timestamp)
      if (Number.isFinite(reference) && day === chinaDateKey(reference)) {
        return language === 'zh' ? `今天 ${time}` : `Today ${time}`
      }
      const options = {
        timeZone: 'Asia/Shanghai',
        ...(Number.isFinite(reference) && chinaDateKey(reference).slice(0, 4) === day.slice(0, 4)
          ? { month: '2-digit', day: '2-digit' }
          : { year: 'numeric', month: '2-digit', day: '2-digit' }),
        ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
      }
      return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', options).format(timestamp)
    }

    function formatClock(timestamp) {
      if (!Number.isFinite(timestamp)) return '—'
      return new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(timestamp)
    }

    function chipDate(dateKey) {
      return dateKey?.slice(5) || ''
    }

    function LedgerMark({ size = 18 }) {
      return h('svg', {
        xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 36 36', width: size, height: size,
        'aria-hidden': true, focusable: 'false', style: { display: 'block', flex: 'none' },
      },
      h('rect', { x: 7, y: 4, width: 22, height: 28, rx: 5, fill: '#1D9B88' }),
      h('rect', { x: 11, y: 8.5, width: 8, height: 2.4, rx: 1.2, fill: '#EAFBF6' }),
      h('rect', { x: 11, y: 21, width: 3.4, height: 6.5, rx: 1.7, fill: '#BEEFE5' }),
      h('rect', { x: 16.3, y: 17.5, width: 3.4, height: 10, rx: 1.7, fill: '#EAFBF6' }),
      h('rect', { x: 21.6, y: 13.5, width: 3.4, height: 14, rx: 1.7, fill: '#FFFFFF' }))
    }

    function RefreshIcon() {
      return h('svg', { viewBox: '0 0 20 20', width: 16, height: 16, 'aria-hidden': true, focusable: 'false' },
        h('path', {
          d: 'M15.7 6.2A6.4 6.4 0 1 0 16.3 12M15.7 6.2V2.8M15.7 6.2h-3.4',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function ChevronIcon({ open }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true, focusable: 'false',
        style: { display: 'block', transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 140ms ease' },
      }, h('path', {
        d: 'M3.5 6 8 10.5 12.5 6', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function Skeleton({ width, height = 14, radius = 6 }) {
      return h('span', { className: 'tl-skeleton', 'aria-hidden': true, style: { width, height, borderRadius: radius } })
    }

    function LedgerSkeleton({ d, language }) {
      return h('div', { className: 'tl-host', lang: d.lang },
        h('style', null, CSS),
        h('div', { className: 'tl-shell', role: 'status', 'aria-live': 'polite', 'aria-busy': 'true' },
          h('header', { className: 'tl-header' },
            h('div', { className: 'tl-title-wrap' },
              h('span', { className: 'tl-title-mark' }, h(LedgerMark, { size: 22 })),
              h('div', null,
                h('h1', { className: 'tl-title' }, d.title),
                h('p', { className: 'tl-subtitle' }, d.loading))),
            h('div', { className: 'tl-skeleton-pill' }, h(Skeleton, { width: 110, height: 14 }))),
          h('section', { className: 'tl-hero tl-card' },
            h('div', { className: 'tl-hero-main' },
              h(Skeleton, { width: 150, height: 14 }),
              h('div', { style: { marginTop: 18 } }, h(Skeleton, { width: 240, height: 48, radius: 10 })),
              h('div', { style: { marginTop: 18 } }, h(Skeleton, { width: 300, height: 14 })),
              h('div', { style: { marginTop: 10 } }, h(Skeleton, { width: 190, height: 14 }))),
            h('div', { className: 'tl-breakdown' },
              [0, 1, 2].map(index => h('div', { key: index, className: 'tl-break-tile' },
                h(Skeleton, { width: 84, height: 12 }),
                h('div', { style: { marginTop: 14 } }, h(Skeleton, { width: 110, height: 26, radius: 7 })),
                h('div', { style: { marginTop: 10 } }, h(Skeleton, { width: 130, height: 11 })))))),
          h('section', { className: 'tl-card tl-skeleton-card' },
            h(Skeleton, { width: 130, height: 18 }),
            h('div', { style: { marginTop: 24 } }, h(Skeleton, { width: '100%', height: 112, radius: 8 })))))
    }

    function RangeLoading({ d }) {
      return h('div', { className: 'tl-range-loading', role: 'status', 'aria-live': 'polite', 'aria-busy': 'true' },
        h('div', { className: 'tl-range-loading-label' },
          h('span', { className: 'tl-spinner', 'aria-hidden': true }),
          h('span', null, d.rangeLoading)),
        h('div', { className: 'tl-hero tl-card' },
          h('div', { className: 'tl-hero-main' },
            h(Skeleton, { width: 150, height: 14 }),
            h('div', { style: { marginTop: 18 } }, h(Skeleton, { width: 230, height: 44, radius: 10 })),
            h('div', { style: { marginTop: 16 } }, h(Skeleton, { width: 290, height: 14 }))),
          h('div', { className: 'tl-breakdown' },
            [0, 1, 2].map(index => h('div', { key: index, className: 'tl-break-tile' },
              h(Skeleton, { width: 76, height: 12 }),
              h('div', { style: { marginTop: 13 } }, h(Skeleton, { width: 94, height: 24, radius: 7 })))))),
        h('section', { className: 'tl-card tl-skeleton-card' },
          h(Skeleton, { width: 120, height: 18 }),
          h('div', { style: { marginTop: 22 } }, h(Skeleton, { width: '100%', height: 96, radius: 8 }))))
    }

    function ErrorState({ d, message, onRetry }) {
      return h('div', { className: 'tl-state-card tl-card' },
        h('div', { className: 'tl-state-mark', 'aria-hidden': true }, '!'),
        h('h2', { className: 'tl-state-title' }, d.loadError),
        h('p', { className: 'tl-state-body' }, d.loadErrorHint),
        message && h('p', { className: 'tl-error-detail' }, message),
        h('button', { type: 'button', className: 'tl-btn tl-btn-primary', onClick: onRetry }, d.retry))
    }

    function RangeTabs({ d, range, onChange }) {
      return h('div', { className: 'tl-segmented', role: 'group', 'aria-label': d.rangeLabel },
        RANGES.map(value => h('button', {
          key: value, type: 'button',
          'aria-pressed': range === value,
          className: 'tl-segment' + (range === value ? ' tl-segment-active' : ''),
          onClick: () => onChange(value),
        }, d[RANGE_LABEL_KEY[value]])))
    }

    function TrendCard({ d, data, language }) {
      const trend = data.trend || []
      const maxCost = trend.reduce((max, day) => Math.max(max, day.cost), 0)
      const total = trend.reduce((sum, day) => sum + day.cost, 0)
      const todayKey = chinaDateKey(data.generatedAt)
      const hasAny = maxCost > 0
      const [selectedDate, setSelectedDate] = useState(null)
      const selected = trend.find(day => day.date === selectedDate)
        || trend.find(day => day.date === todayKey && day.cost > 0)
        || trend.reduce((best, day) => (!best || day.cost > best.cost ? day : best), null)
      return h('section', { className: 'tl-card tl-trend-card' },
        h('div', { className: 'tl-card-head' },
          h('div', null,
            h('h2', { className: 'tl-card-title' }, d.trendTitle),
            h('p', { className: 'tl-card-subtitle' }, d.trendSubtitle)),
          h('div', { className: 'tl-trend-stats' },
            h('span', null, template(d.trendTotal, { amount: formatMoney(total, true) })),
            hasAny && h('span', { className: 'tl-trend-max' }, template(d.trendMax, { amount: formatMoney(maxCost, true) })))),
        hasAny
          ? h(React.Fragment, null,
              h('div', { className: 'tl-chart', role: 'group', 'aria-label': d.trendAria },
                trend.map((day, index) => {
                  const height = day.cost > 0 ? Math.max(4, day.cost / maxCost * 100) : 0
                  const barLabel = template(d.trendBar, {
                    date: day.date, cost: formatMoney(day.cost, true), tokens: formatInt(day.tokens), calls: formatInt(day.calls),
                  })
                  const showLabel = index % 2 === 1 || index === trend.length - 1
                  const isToday = day.date === todayKey
                  const isSelected = selected?.date === day.date
                  return h('button', {
                    type: 'button', className: 'tl-bar-col' + (isSelected ? ' tl-bar-col-selected' : ''),
                    key: day.date, title: barLabel, 'aria-label': barLabel, 'aria-pressed': isSelected,
                    onClick: () => setSelectedDate(day.date),
                  },
                    h('span', { className: 'tl-bar-value' + (isSelected ? ' tl-bar-value-selected' : '') },
                      day.cost > 0 ? '¥' + formatMoney(day.cost, true) : ''),
                    h('span', { className: 'tl-bar-track' },
                      day.cost > 0
                        ? h('span', { className: 'tl-bar' + (isToday ? ' tl-bar-today' : ''), style: { height: height + '%' } })
                        : h('span', { className: 'tl-bar tl-bar-zero' })),
                    h('span', { className: 'tl-bar-label' + (isToday ? ' tl-bar-label-today' : '') }, showLabel ? chipDate(day.date) : ''))
                })),
              selected && h('p', { className: 'tl-chart-detail tl-num', role: 'status', 'aria-live': 'polite' },
                template(d.trendBar, {
                  date: selected.date, cost: formatMoney(selected.cost, true),
                  tokens: formatInt(selected.tokens), calls: formatInt(selected.calls),
                })))
          : h('div', { className: 'tl-trend-empty' }, d.trendEmpty))
    }

    function WorkspaceRow({ d, workspace, totalCost, reference, language, open, onToggle }) {
      const share = totalCost > 0 ? workspace.cost.total / totalCost * 100 : 0
      const meta = template(d.workspaceMeta, {
        sessions: formatInt(workspace.sessionCount),
        calls: formatInt(workspace.calls),
        tokens: formatInt(workspace.tokens.total),
      })
      return h('div', { className: 'tl-ws' + (open ? ' tl-ws-open' : '') },
        h('button', {
          type: 'button', className: 'tl-ws-head', 'aria-expanded': open,
          onClick: onToggle,
        },
          h('span', { className: 'tl-ws-chevron' }, h(ChevronIcon, { open })),
          h('span', { className: 'tl-ws-main' },
            h('span', { className: 'tl-ws-title-line' },
              h('span', { className: 'tl-ws-title' }, workspace.title),
              !workspace.registered && h('span', { className: 'tl-tag' }, d.historical)),
            h('span', { className: 'tl-ws-path', title: workspace.path || workspace.title }, workspace.path || '—'),
            h('span', { className: 'tl-ws-meta' }, meta)),
          h('span', { className: 'tl-ws-score' },
            h('span', { className: 'tl-ws-cost tl-num' }, '¥' + formatMoney(workspace.cost.total, true)),
            h('span', { className: 'tl-ws-share' }, totalCost > 0
              ? template(d.shareOfTotal, { share: share.toFixed(1) + '%' })
              : workspace.calls > 0 ? d.unpricedLabel : d.dash))),
        h('div', { className: 'tl-ws-track', 'aria-hidden': true },
          h('span', { className: 'tl-ws-fill', style: { width: Math.max(share, share > 0 ? 1 : 0) + '%' } })),
        open && h('div', { className: 'tl-sessions', role: 'list' },
          workspace.sessions.length === 0
            ? h('div', { className: 'tl-session-empty' }, d.sessionEmpty)
            : workspace.sessions.map(session => {
                const hits = session.tokens.inputHit
                const input = session.tokens.inputHit + session.tokens.inputMiss
                const hasUsage = session.calls > 0
                const titleTags = []
                if (session.sourcePresent === false) titleTags.push(h('span', { key: 'source-deleted', className: 'tl-tag tl-tag-warn' }, d.sourceDeleted))
                if (session.archived) titleTags.push(h('span', { key: 'archived', className: 'tl-tag' }, d.archived))
                if (session.parentSession) titleTags.push(h('span', { key: 'branch', className: 'tl-tag' }, d.branch))
                const sessionTitle = session.title || (hasUsage ? d.untitled : d.newChat)
                return h('div', {
                  className: 'tl-session' + (hasUsage ? '' : ' tl-session-empty-row'),
                  key: session.id, role: 'listitem', title: session.id,
                },
                  h('div', { className: 'tl-session-main' },
                    h('div', { className: 'tl-session-title-line' },
                      h('span', { className: 'tl-session-title' }, sessionTitle),
                      titleTags),
                    h('div', { className: 'tl-session-meta' },
                      h('span', null, formatDateTime(session.updatedAt, reference, language)),
                      hasUsage && h('span', { className: 'tl-dot-sep', 'aria-hidden': true }, '·'),
                      hasUsage && h('span', null, template(d.sessionCalls, { calls: formatInt(session.calls) })),
                      hasUsage && h('span', { className: 'tl-dot-sep', 'aria-hidden': true }, '·'),
                      hasUsage && h('span', { title: template(d.tokenNumber, { n: formatInt(session.tokens.total) }) },
                        template(d.sessionTokens, { tokens: formatCompact(session.tokens.total, language) })),
                      !hasUsage && h('span', { className: 'tl-dot-sep', 'aria-hidden': true }, '·'),
                      !hasUsage && h('span', null, template(d.sessionEmptyAt, { time: formatDateTime(session.createdAt, reference, language, false) })))),
                  h('div', { className: 'tl-session-score' },
                    h('span', { className: 'tl-session-cost tl-num' }, '¥' + formatMoney(session.cost.total, true)),
                    hasUsage && h('span', { className: 'tl-session-cache' }, template(d.cacheRateShort, {
                      rate: percent(hits, input),
                    }))))
              })))
    }

    function WorkspacesCard({ d, data, language }) {
      const [collapsed, setCollapsed] = useState(() => new Set())
      const workspaces = data.workspaces || []
      const allCollapsed = workspaces.length > 0 && workspaces.every(workspace => collapsed.has(workspace.key))
      const toggleAll = () => {
        if (allCollapsed) setCollapsed(new Set())
        else setCollapsed(new Set(workspaces.map(workspace => workspace.key)))
      }
      const toggle = workspace => {
        setCollapsed(previous => {
          const next = new Set(previous)
          if (next.has(workspace.key)) next.delete(workspace.key)
          else next.add(workspace.key)
          return next
        })
      }
      const isEmpty = data.totals.calls === 0
      return h('section', { className: 'tl-card tl-workspaces-card' },
        h('div', { className: 'tl-card-head tl-workspaces-head' },
          h('div', null,
            h('h2', { className: 'tl-card-title' }, d.workspacesTitle),
            h('p', { className: 'tl-card-subtitle' }, d.workspacesSubtitle)),
          workspaces.length > 0 && h('button', { type: 'button', className: 'tl-text-btn', onClick: toggleAll },
            allCollapsed ? d.expandAll : d.collapseAll)),
        isEmpty
          ? h('div', { className: 'tl-zero' },
              h('div', { className: 'tl-zero-art', 'aria-hidden': true },
                h(LedgerMark, { size: 34 })),
              h('h3', { className: 'tl-zero-title' }, data.range === 'all' ? d.zeroAllTitle : d.zeroRangeTitle),
              h('p', { className: 'tl-zero-body' }, data.range === 'all' ? d.zeroAllBody : d.zeroRangeBody))
          : h('div', { className: 'tl-ws-list' },
              workspaces.map(workspace => h(WorkspaceRow, {
                key: workspace.key, d, workspace, language,
                totalCost: data.totals.cost.total,
                reference: data.generatedAt,
                open: !collapsed.has(workspace.key),
                onToggle: () => toggle(workspace),
              }))))
    }

    function PriceBlock({ d, model, inUse }) {
      const row = (label, key) => h('div', { className: 'tl-price-row' },
        h('span', { className: 'tl-price-feature' }, label),
        h('span', { className: 'tl-price-num tl-num' }, model.offPeak[key].toLocaleString('zh-CN')),
        h('span', { className: 'tl-price-num tl-num tl-price-peak' }, model.peak[key].toLocaleString('zh-CN')))
      return h('div', { className: 'tl-price-block' },
        h('div', { className: 'tl-price-model-line' },
          h('strong', { className: 'tl-price-model' }, model.label),
          inUse && h('span', { className: 'tl-tag tl-tag-brand' }, d.currentModel)),
        h('div', { className: 'tl-price-rows' },
          row(d.pricingHit, 'cacheHit'),
          row(d.pricingMiss, 'cacheMiss'),
          row(d.pricingOutput, 'output')))
    }

    function PricingCard({ d, data }) {
      const pricing = data.pricing
      const usedIds = new Set((data.byModel || []).filter(model => model.priced).map(model => model.id))
      return h('section', { className: 'tl-card tl-pricing-card' },
        h('div', { className: 'tl-card-head' },
          h('div', null,
            h('h2', { className: 'tl-card-title' }, d.pricingTitle),
            h('p', { className: 'tl-card-subtitle' }, d.pricingSubtitle)),
          h('span', { className: 'tl-unit-pill' }, d.pricingUnit)),
        h('div', { className: 'tl-price-head' },
          h('span', null, d.pricingModel),
          h('span', null, d.pricingOffPeak),
          h('span', null, d.pricingPeak)),
        pricing.models.map(model => h(PriceBlock, { key: model.id, d, model, inUse: usedIds.has(model.id) })),
        h('p', { className: 'tl-note' }, d.pricingRule),
        h('div', { className: 'tl-price-footer' },
          h('span', { className: 'tl-price-version' }, pricing.models.map(model => model.version).join(' · ')),
          h('a', { className: 'tl-link', href: pricing.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, d.officialLink)))
    }

    function ScopeCard({ d, data, language }) {
      const notes = [d.scope1, d.scope2, d.scope3, d.scope4]
      const models = data.byModel || []
      return h('section', { className: 'tl-card tl-scope-card' },
        h('h2', { className: 'tl-card-title' }, d.scopeTitle),
        models.length > 0 && h('div', { className: 'tl-model-mix' },
          h('div', { className: 'tl-model-mix-label' }, d.modelMix),
          models.map(model => h('div', { className: 'tl-model-mix-row', key: (model.provider || '') + model.id + (model.priced ? '' : ':u') },
            h('span', { className: 'tl-model-mix-name' }, model.priced ? model.label : (model.provider + ' / ' + model.id)),
            h('span', { className: 'tl-model-mix-tokens tl-num' }, formatCompact(model.tokens.total, language) + ' tokens'),
            h('span', { className: 'tl-model-mix-cost tl-num' }, model.priced ? '¥' + formatMoney(model.cost.total, true) : d.unpricedLabel)))),
        h('ul', { className: 'tl-scope-list' },
          notes.map((note, index) => h('li', { key: index },
            h('span', { className: 'tl-scope-dot', 'aria-hidden': true }),
            h('span', null, note)))),
        h('p', { className: 'tl-privacy' }, d.privacy))
    }

    function warningMessage(d, warning) {
      if (warning.code === 'FILE_STALE') {
        return template(d.warningStale, { file: warning.file || '—', detail: warning.detail || '' })
      }
      if (warning.code === 'LINES_SKIPPED') {
        return template(d.warningLinesSkipped, { file: warning.file || '—', count: warning.detail || '?' })
      }
      if (warning.code === 'REGISTRY_UNREADABLE') {
        return template(d.warningRegistry, { detail: warning.detail || '' })
      }
      if (warning.code === 'HISTORY_CORRUPT') {
        return template(d.warningHistoryCorrupt, { file: warning.file || '—', detail: warning.detail || '' })
      }
      if (warning.code === 'HISTORY_WRITE_FAILED') {
        return template(d.warningHistoryWrite, { detail: warning.detail || '' })
      }
      return template(d.warningFile, { file: warning.file || '—', detail: warning.detail || warning.code })
    }

    function WarningsBanner({ d, data }) {
      const warnings = data.diagnostics?.warnings || []
      if (warnings.length === 0) return null
      const shown = warnings.slice(0, 5)
      return h('div', { className: 'tl-warning', role: 'status' },
        h('strong', null, template(d.warningTitle, { count: warnings.length })),
        h('ul', null, shown.map((warning, index) => h('li', { key: index }, warningMessage(d, warning)))),
        warnings.length > shown.length && h('p', { className: 'tl-warning-more' },
          template(d.warningMore, { count: warnings.length - shown.length })))
    }

    function Diagnostics({ d, data }) {
      const info = data.diagnostics
      const warnings = info.warnings || []
      const preserved = info.sourceDeletedSessions || 0
      const footer = template(d.footerPrefix, {
        files: formatInt(info.scannedFiles), sessions: formatInt(info.historySessions ?? info.sessionsOnDisk),
      }) + (preserved > 0
        ? template(d.footerPreserved, { count: formatInt(preserved) }) : '')
        + (info.skippedInheritedRecords > 0
        ? template(d.footerSkipped, { count: formatInt(info.skippedInheritedRecords) }) : '')
        + (warnings.length > 0 ? template(d.footerWarnings, { count: warnings.length }) : '')
      return h('footer', { className: 'tl-footer' },
        h('p', { className: 'tl-footer-line' }, footer))
    }

    function HistoryView({ d, data, language, error, refresh }) {
      const [confirmId, setConfirmId] = useState(null)
      const [pendingId, setPendingId] = useState(null)
      const [actionError, setActionError] = useState(null)
      const all = []
      for (const workspace of data.workspaces || []) {
        for (const session of workspace.sessions || []) {
          all.push({
            session,
            workspaceName: session.workspaceTitle || workspace.title,
            workspacePath: session.workspacePath || workspace.path || '',
          })
        }
      }
      const byRecent = (left, right) => (right.session.updatedAt || 0) - (left.session.updatedAt || 0)
        || (right.session.cost.total - left.session.cost.total)
        || left.session.id.localeCompare(right.session.id)
      const deleted = all.filter(item => item.session.sourcePresent === false).sort(byRecent)
      const active = all.filter(item => item.session.sourcePresent !== false).sort(byRecent)

      const remove = async sessionId => {
        if (pendingId !== null) return
        setPendingId(sessionId)
        setActionError(null)
        try {
          await deleteHistoryRecord(sessionId)
          setConfirmId(null)
          setPendingId(null)
          refresh()
        } catch (failure) {
          setPendingId(null)
          setActionError(template(d.historyDeleteError, {
            error: failure instanceof Error ? failure.message : String(failure),
          }))
        }
      }

      const renderItem = ({ session, workspaceName, workspacePath }) => {
        const title = session.title || d.untitled
        const confirming = confirmId === session.id
        const pending = pendingId === session.id
        const cost = '¥' + formatMoney(session.cost.total, true)
        const tokenLabel = formatCompact(session.tokens.total, language) + ' tokens'
        return h('div', { className: 'tl-history-item', key: session.id },
          h('div', { className: 'tl-history-row' },
            h('div', { className: 'tl-history-main' },
              h('div', { className: 'tl-history-title-line' },
                h('span', { className: 'tl-history-title', title: session.id }, title),
                session.archived && h('span', { className: 'tl-tag' }, d.archived),
                session.sourcePresent === false && h('span', { className: 'tl-tag tl-tag-warn' }, d.sourceDeleted)),
              h('div', { className: 'tl-history-meta' },
                h('span', { className: 'tl-history-workspace', title: workspacePath || workspaceName },
                  template(d.historyWorkspaceLine, { workspace: workspaceName })),
                h('span', { className: 'tl-history-dot', 'aria-hidden': true }, '·'),
                h('span', { className: 'tl-num' }, tokenLabel + ' · ' + template(d.sessionCalls, { calls: formatInt(session.calls) })),
                h('span', { className: 'tl-history-dot', 'aria-hidden': true }, '·'),
                h('span', null, d.historyLastActive + ' ' + formatDateTime(session.updatedAt, data.generatedAt, language, false)))),
            h('div', { className: 'tl-history-side' },
              h('span', { className: 'tl-history-cost tl-num' }, cost),
              h('button', {
                type: 'button', className: 'tl-btn tl-btn-danger-ghost',
                'aria-expanded': confirming,
                onClick: () => {
                  setActionError(null)
                  setConfirmId(confirming ? null : session.id)
                },
              }, d.historyDelete))),
          confirming && h('div', { className: 'tl-history-confirm', role: 'group', 'aria-label': d.historyConfirmDelete },
            h('p', null, template(d.historyConfirm, { title, cost, tokens: tokenLabel })),
            h('div', { className: 'tl-history-confirm-actions' },
              h('button', {
                type: 'button', className: 'tl-btn', disabled: pending,
                onClick: () => { setConfirmId(null); setActionError(null) },
              }, d.historyCancel),
              h('button', {
                type: 'button', className: 'tl-btn tl-btn-danger', disabled: pending,
                onClick: () => { void remove(session.id) },
              }, pending ? d.historyDeleting : d.historyConfirmDelete))))
      }

      const group = (title, key, items) => items.length === 0 ? null : h('section', { className: 'tl-history-group', key },
        h('h3', { className: 'tl-history-group-title' },
          title,
          h('span', { className: 'tl-history-count' }, formatInt(items.length))),
        h('div', { className: 'tl-history-list' }, items.map(renderItem)))

      return h('div', { className: 'tl-history-view' },
        h('section', { className: 'tl-card tl-history-card' },
          h('div', { className: 'tl-card-head' },
            h('div', null,
              h('h2', { className: 'tl-card-title' }, d.historyTitle),
              h('p', { className: 'tl-card-subtitle' }, d.historySubtitle)),
            h('span', { className: 'tl-history-summary' }, template(d.historySummary, {
              total: formatInt(all.length), deleted: formatInt(deleted.length),
            }))),
          h('p', { className: 'tl-history-note' }, d.historyNote),
          error && h('div', { className: 'tl-warning', role: 'status' }, template(d.staleData, { error })),
          actionError && h('div', { className: 'tl-warning', role: 'alert' }, actionError),
          all.length === 0
            ? h('div', { className: 'tl-zero' },
                h('div', { className: 'tl-zero-art', 'aria-hidden': true }, h(LedgerMark, { size: 34 })),
                h('h3', { className: 'tl-zero-title' }, d.historyEmptyTitle),
                h('p', { className: 'tl-zero-body' }, d.historyEmptyBody))
            : h(React.Fragment, null,
                group(d.historyGroupDeleted, 'deleted', deleted),
                group(d.historyGroupActive, 'active', active))))
    }

    function PreferenceSwitch({ d, preferences, pref }) {
      const enabled = pref.enabled === true
      const busy = pref.status === 'loading' || pref.status === 'saving'
      let label = d.panelPrefLabel
      if (pref.status === 'saving') label = d.panelPrefSaving
      else if (pref.enabled === null && pref.status === 'loading') label = d.panelPrefLoading
      else if (pref.status === 'error') label = d.panelPrefError
      const handle = () => {
        if (pref.enabled === null) {
          void preferences.load(true)
          return
        }
        void preferences.setEnabled(!enabled)
      }
      return h('button', {
        type: 'button', role: 'switch',
        'aria-checked': enabled,
        'aria-label': d.panelPrefAria,
        title: pref.error ? d.panelPrefHint + ' (' + pref.error + ')' : d.panelPrefHint,
        className: 'tl-pref' + (enabled ? ' tl-pref-on' : '') + (pref.status === 'error' ? ' tl-pref-error' : ''),
        disabled: busy,
        onClick: handle,
      },
        h('span', { className: 'tl-pref-label' }, label),
        h('span', { className: 'tl-pref-track', 'aria-hidden': true }, h('span', { className: 'tl-pref-thumb' })))
    }

    function LedgerPage({ locale, preferences }) {
      const language = useActiveLanguage(locale)
      const d = STRINGS[language]
      const [range, setRange] = useState('all')
      const [view, setView] = useState('dashboard')
      const pref = usePreferences(preferences)
      const isHistory = view === 'history'
      const targetRange = isHistory ? 'all' : range
      const { data, error, loading, busy, syncedAt, range: loadedRange, requestedRange, refresh } = useLedger(targetRange)
      const hasDataForTarget = data && loadedRange === targetRange
      const requestPending = loading || requestedRange !== targetRange

      // 首次进入才显示整页骨架；切换范围时保留页头与范围按钮，焦点和阅读位置不丢失。
      if (!data && requestPending) return h(LedgerSkeleton, { d, language })

      let content
      if (!hasDataForTarget) {
        content = requestPending
          ? h(RangeLoading, { d })
          : h(ErrorState, { d, message: error, onRetry: refresh })
      } else if (isHistory) {
        content = h(HistoryView, { d, data, language, error, refresh })
      } else {
        content = h(React.Fragment, null,
            error && h('div', { className: 'tl-stale-banner', role: 'status' },
              template(d.staleData, { error })),
            h(WarningsBanner, { d, data }),
            h(HeroCard, { d, data }),
            data.range !== 'all' && data.totals.calls === 0
              ? h('div', { className: 'tl-inline-empty tl-card' },
                  h('div', null,
                    h('h3', { className: 'tl-zero-title' }, d.zeroRangeTitle),
                    h('p', { className: 'tl-zero-body' }, d.zeroRangeBody)),
                  h('button', { type: 'button', className: 'tl-btn', onClick: () => setRange('all') }, d.viewAll))
              : null,
            h('div', { className: 'tl-grid' },
              h('div', { className: 'tl-column' },
                h(TrendCard, { d, data, language }),
                h(WorkspacesCard, { d, data, language })),
              h('aside', { className: 'tl-column' },
                h(PricingCard, { d, data }),
                h(ScopeCard, { d, data, language }))),
            h(Diagnostics, { d, data }))
      }

      const syncLabel = busy ? d.refreshing : (error && !data ? d.syncPaused : d.autoSync)
      const syncTime = syncedAt ? template(d.syncedAt, { time: formatClock(syncedAt) }) : d.neverSynced

      return h('div', { className: 'tl-host', lang: d.lang },
        h('style', null, CSS),
        h('div', { className: 'tl-shell' },
          h('header', { className: 'tl-header' },
            h('div', { className: 'tl-title-wrap' },
              h('span', { className: 'tl-title-mark' }, h(LedgerMark, { size: 22 })),
              h('div', { className: 'tl-title-copy' },
                h('h1', { className: 'tl-title' }, d.title),
                h('p', { className: 'tl-subtitle' }, d.subtitle))),
            h('div', { className: 'tl-header-tools' },
              h(PreferenceSwitch, { d, preferences, pref }),
              !isHistory && h('button', {
                type: 'button', className: 'tl-tool-btn',
                title: d.historyOpenHint, onClick: () => setView('history'),
              }, h(ClockGlyph), h('span', null, d.historyOpen)),
              h('div', { className: 'tl-sync' },
                h('span', { className: 'tl-sync-status' },
                  h('span', { className: 'tl-sync-dot' + (error ? ' tl-sync-dot-error' : ''), 'aria-hidden': true }),
                  h('span', null, syncLabel),
                  h('span', { className: 'tl-sync-sep', 'aria-hidden': true }, '·'),
                  h('span', { className: 'tl-muted' }, syncTime)),
                h('button', {
                  type: 'button', className: 'tl-icon-btn' + (busy ? ' tl-spin' : ''),
                  'aria-label': d.refresh, title: d.refresh, onClick: refresh,
                }, h(RefreshIcon))))),
          data && (isHistory
            ? h('div', { className: 'tl-controls' },
                h('button', {
                  type: 'button', className: 'tl-btn tl-history-back',
                  onClick: () => setView('dashboard'),
                }, d.historyBack),
                h('span', { className: 'tl-history-local-note' },
                  h(ClockGlyph), d.historyLocalNote))
            : h('div', { className: 'tl-controls' },
                h(RangeTabs, { d, range, onChange: setRange }),
                h('div', { className: 'tl-price-pill' },
                  h('span', { className: 'tl-price-dot', 'aria-hidden': true }),
                  h('span', null, d.officialPrice),
                  h('span', { className: 'tl-price-sep', 'aria-hidden': true }, '·'),
                  h('span', { className: 'tl-muted' }, d.officialChecked)))),
          content))
    }

    function HeroCard({ d, data }) {
      const totals = data.totals
      const inputTotal = totals.tokens.inputMiss + totals.tokens.inputHit
      const hitRate = percent(totals.tokens.inputHit, inputTotal)
      const breakdown = [
        {
          key: 'miss', tone: 'warn', label: d.cacheMiss, value: '¥' + formatMoney(totals.cost.inputMiss, true),
          detail: formatInt(totals.tokens.inputMiss) + ' tokens',
        },
        {
          key: 'hit', tone: 'brand', label: d.cacheHit, value: '¥' + formatMoney(totals.cost.inputHit, true),
          detail: formatInt(totals.tokens.inputHit) + ' tokens · ' + template(d.inputShare, { rate: hitRate }),
        },
        {
          key: 'out', tone: 'idle', label: d.output, value: '¥' + formatMoney(totals.cost.output, true),
          detail: formatInt(totals.tokens.output) + ' tokens',
        },
      ]
      const warningCount = data.diagnostics?.warnings?.length || 0
      const hasSavings = totals.cost.cacheSaved > 0 || totals.cost.offPeakSaved > 0
      return h('section', { className: 'tl-hero tl-card' },
        h('div', { className: 'tl-hero-main' },
          h('div', { className: 'tl-hero-label' }, d[SPEND_LABEL_KEY[data.range]]),
          h('div', { className: 'tl-money' },
            h('span', { className: 'tl-money-symbol' }, d.yuan),
            h('span', { className: 'tl-money-value tl-num' }, formatMoney(totals.cost.total))),
          h('div', { className: 'tl-hero-tokens' },
            template(d.callsLine, { tokens: formatInt(totals.tokens.total), calls: formatInt(totals.calls) })),
          h('div', { className: 'tl-hero-counts' },
            template(d.countsLine, { workspaces: formatInt(totals.workspaces), sessions: formatInt(totals.sessions) })),
          h('div', { className: 'tl-hero-chips' },
            warningCount > 0 && h('span', { className: 'tl-chip tl-chip-warn' }, d.partialDataNotice),
            totals.unpriced.tokens > 0 && h('span', { className: 'tl-chip tl-chip-warn' },
              template(d.unpricedNotice, { tokens: formatInt(totals.unpriced.tokens) })),
            (data.byModel || []).filter(model => model.priced).map(model => h('span', { key: model.id, className: 'tl-chip' }, model.label)))),
        h('div', { className: 'tl-breakdown', role: 'group', 'aria-label': d.breakdownAria },
          breakdown.map(item => h('div', { key: item.key, className: 'tl-break-tile tl-tone-' + item.tone },
            h('div', { className: 'tl-break-label' },
              h('span', { className: 'tl-break-dot', 'aria-hidden': true }),
              h('span', null, item.label)),
            h('div', { className: 'tl-break-value tl-num' }, item.value),
            h('div', { className: 'tl-break-detail tl-num', title: item.detail }, item.detail)))),
        hasSavings && h('div', { className: 'tl-hero-savings' },
          h('div', { className: 'tl-savings-title' }, d.savingsTitle),
          h('div', { className: 'tl-savings-items' },
            totals.cost.cacheSaved > 0 && h('div', { className: 'tl-savings-item' },
              h('span', { className: 'tl-savings-value tl-num' }, template(d.savingsCache, { amount: formatMoney(totals.cost.cacheSaved, true) })),
              h('span', { className: 'tl-savings-basis' }, d.savingsCacheBasis)),
            totals.cost.offPeakSaved > 0 && h('div', { className: 'tl-savings-item' },
              h('span', { className: 'tl-savings-value tl-num' }, template(d.savingsOffPeak, { amount: formatMoney(totals.cost.offPeakSaved, true) })),
              h('span', { className: 'tl-savings-basis' }, d.savingsOffPeakBasis))),
          h('p', { className: 'tl-savings-note' }, d.savingsNote)))
    }

    function ClockGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none',
        'aria-hidden': true, focusable: 'false',
      },
        h('circle', { cx: 8, cy: 8, r: 5.5, stroke: 'currentColor', strokeWidth: 1.4 }),
        h('path', {
          d: 'M8 4.8V8l2.1 1.4', stroke: 'currentColor', strokeWidth: 1.4,
          strokeLinecap: 'round', strokeLinejoin: 'round',
        }))
    }

    function SessionPanelRow({ icon, title, detail, value, valueTitle }) {
      return h('div', {
        className: 'tl-sp-row', 'data-session-panel-row': '',
        title: valueTitle || undefined,
      },
        h('span', { 'data-row-part': 'body' },
          h('span', { 'data-row-part': 'icon', 'aria-hidden': 'true' }, icon),
          h('span', { 'data-row-part': 'lines' },
            h('span', { 'data-row-part': 'content' }, title),
            detail ? h('span', { 'data-row-part': 'detail', className: 'tl-sp-detail', title: detail }, detail) : null)),
        value !== undefined && h('span', {
          'data-row-part': 'trailing',
          className: 'tl-sp-value',
        }, value))
    }

    /**
     * 会话侧栏（Session panel）里的常驻小节。只有用户开启偏好后才挂载数据轮询，
     * 关闭时返回 null，宿主面板会连同小节标题一起隐藏。
     */
    function SessionPanelLedger({ sessionId, dismissOverlay, locale, layout, preferences }) {
      const language = useActiveLanguage(locale)
      const d = STRINGS[language]
      const pref = usePreferences(preferences)
      if (pref.enabled !== true) return null
      return h(SessionPanelLedgerContent, {
        sessionId, dismissOverlay, language, d, layout, preferences,
      })
    }

    function SessionPanelLedgerContent({ sessionId, dismissOverlay, language, d, layout, preferences }) {
      const { data, error, loading, refresh } = useLedger('all')
      const openLedger = () => {
        try { dismissOverlay?.() } catch {}
        try { layout.selectPanel(PANEL_ID) } catch {}
      }
      const hide = () => { void preferences.setEnabled(false) }
      const actions = h('div', { className: 'tl-sp-actions' },
        h('button', { type: 'button', className: 'tl-sp-link', onClick: openLedger }, d.sectionOpen + ' →'),
        h('button', {
          type: 'button', className: 'tl-sp-link tl-sp-link-muted',
          title: d.sectionHideTitle, onClick: hide,
        }, d.sectionHide))

      if (!data) {
        return h('div', { className: 'tl-sp-wrap' },
          h('style', null, SP_CSS),
          error && !loading
            ? h('div', { className: 'tl-sp-row', 'data-session-panel-row': '' },
                h('span', { 'data-row-part': 'body' },
                  h('span', { 'data-row-part': 'icon', 'aria-hidden': 'true' }, h(LedgerMark, { size: 16 })),
                  h('span', { 'data-row-part': 'lines' },
                    h('span', { 'data-row-part': 'content' }, d.sectionError))),
                h('span', { 'data-row-part': 'trailing' },
                  h('button', { type: 'button', className: 'tl-sp-retry', onClick: refresh }, d.sectionRetry)))
            : h('div', { className: 'tl-sp-row', 'data-session-panel-row': '' },
                h('span', { 'data-row-part': 'body' },
                  h('span', { 'data-row-part': 'icon', 'aria-hidden': 'true' }, h(LedgerMark, { size: 16 })),
                  h('span', { 'data-row-part': 'lines' },
                    h('span', { 'data-row-part': 'content' }, d.sectionLoading)))),
          actions)
      }

      let current = null
      for (const workspace of data.workspaces || []) {
        const found = workspace.sessions?.find(session => session.id === sessionId)
        if (found) { current = found; break }
      }
      const today = data.trend?.[data.trend.length - 1] || { cost: 0, tokens: 0, calls: 0 }
      const totals = data.totals
      const inputTotal = totals.tokens.inputHit + totals.tokens.inputMiss
      const hitRate = percent(totals.tokens.inputHit, inputTotal)
      const hasCurrent = Boolean(current) && current.calls > 0
      const currentTokens = current?.tokens.total || 0
      const currentCost = current?.cost.total || 0
      const detail = hasCurrent
        ? template(d.sectionDetail, {
            tokens: formatCompact(currentTokens, language),
            calls: formatInt(current.calls),
            saved: formatMoney(current.cost.cacheSaved, true),
          })
        : template(d.sectionDetailEmpty, { today: formatMoney(today.cost, true) })
      const todayDetail = template(d.sectionTodayDetail, {
        tokens: formatCompact(today.tokens, language),
        calls: formatInt(today.calls),
      })
      const metric = (label, value) => h('div', { className: 'tl-sp-metric' },
        h('span', { className: 'tl-sp-metric-label' }, label),
        h('span', { className: 'tl-sp-metric-value', title: value }, value))

      return h('div', { className: 'tl-sp-wrap' },
        h('style', null, SP_CSS),
        h('section', { className: 'tl-sp-hero', 'aria-label': d.sectionAll },
          h('div', { className: 'tl-sp-hero-head' },
            h('span', { className: 'tl-sp-hero-title' }, d.sectionAll),
            h('span', { className: 'tl-sp-hero-scope' }, template(d.sectionSummaryMeta, {
              workspaces: formatInt(totals.workspaces),
              sessions: formatInt(totals.sessions),
            }))),
          h('div', { className: 'tl-sp-hero-cost' },
            h('span', { className: 'tl-sp-hero-yuan' }, '¥'),
            h('span', { className: 'tl-sp-hero-amount' }, formatMoney(totals.cost.total)),
            h('span', { className: 'tl-sp-hero-est' }, d.estimateShort)),
          h('div', { className: 'tl-sp-metrics' },
            metric(d.metricTokens, formatCompact(totals.tokens.total, language)),
            metric(d.metricCalls, template(d.metricCallsValue, { n: formatInt(totals.calls) })),
            metric(d.metricHitRate, hitRate),
            metric(d.metricCacheSaved, '¥' + formatMoney(totals.cost.cacheSaved, true)))),
        h('div', { className: 'tl-sp-list' },
          h(SessionPanelRow, {
            icon: h(ClockGlyph),
            title: d.sectionToday,
            detail: todayDetail,
            value: '¥' + formatMoney(today.cost, true),
            valueTitle: formatInt(today.tokens) + ' tokens · ' + formatInt(today.calls) + (language === 'zh' ? ' 次调用' : ' calls'),
          }),
          h(SessionPanelRow, {
            icon: h(LedgerMark, { size: 16 }),
            title: d.sectionCurrent,
            detail,
            value: '¥' + formatMoney(currentCost, true),
            valueTitle: sessionId + ' · ' + template(d.tokenNumber, { n: formatInt(currentTokens) }),
          })),
        error && h('p', { className: 'tl-sp-stale', role: 'status' }, d.sectionStale),
        actions)
    }

    function SidebarMark({ size = 18 }) {
      return h(LedgerMark, { size })
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        const locale = ctx.locale
        const preferences = createPreferenceStore()
        void preferences.load(false)
        const label = () => STRINGS[languageOf(locale)].nav
        const PageForSlot = props => h(LedgerPage, { ...props, locale, preferences })

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 40,
          label,
          locale: NS,
        }, props => h(SidebarMark, { size: props?.size ?? 18 })))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, PageForSlot))

        ctx.slots.inject('conversation.session.panel.section', () => ctx.slots.register({
          name: 'conversation.session.panel.section',
          id: PANEL_ID,
          order: 50,
          label: () => STRINGS[languageOf(locale)].sectionLabel,
          locale: NS,
        }, props => h(SessionPanelLedger, {
          ...props,
          locale,
          layout: ctx.layout,
          preferences,
        })))
      },
    }
  },
})

const CSS = `
.tl-host {
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) 28px 32px;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
}
.tl-host *, .tl-host *::before, .tl-host *::after { box-sizing: border-box; }
.tl-shell {
  width: 100%;
  max-width: 1160px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.tl-num { font-variant-numeric: tabular-nums; font-feature-settings: "tnum"; }
.tl-muted { color: var(--dsw-alias-label-secondary); }
.tl-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  min-width: 0;
}
.tl-title-wrap { display: flex; align-items: center; gap: 12px; min-width: 0; }
.tl-title-mark {
  width: 38px;
  height: 38px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.tl-title-copy { min-width: 0; }
.tl-title {
  margin: 0;
  font-size: 23px;
  line-height: 30px;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--dsw-alias-label-primary);
}
.tl-subtitle {
  margin: 3px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.tl-header-tools {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  flex: none;
}
.tl-sync { display: flex; align-items: center; gap: 8px; flex: none; }
.tl-pref {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 9px 0 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
}
.tl-pref:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  border-color: var(--dsw-alias-border-l2);
}
.tl-pref-on { color: var(--dsw-alias-label-primary); }
.tl-pref-error { color: var(--dsw-alias-state-warn-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 30%, transparent); }
.tl-pref:disabled { cursor: default; opacity: 0.68; }
.tl-pref-track {
  position: relative;
  width: 28px;
  height: 16px;
  flex: none;
  border-radius: 999px;
  background: var(--dsw-alias-border-l2);
  transition: background-color 140ms ease;
}
.tl-pref-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--dsw-alias-bg-base);
  transition: transform 140ms ease;
}
.tl-pref-on .tl-pref-track { background: var(--dsw-alias-brand-primary); }
.tl-pref-on .tl-pref-thumb { transform: translateX(12px); }
.tl-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
}
.tl-tool-btn:hover {
  color: var(--dsw-alias-label-primary);
  border-color: var(--dsw-alias-border-l2);
}
.tl-tool-btn svg { flex: none; }
.tl-sync-status {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.tl-sync-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-state-success-primary);
  flex: none;
}
.tl-sync-dot-error { background: var(--dsw-alias-state-error-primary); }
.tl-sync-sep { color: var(--dsw-alias-border-l2); }
.tl-icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  font: inherit;
}
.tl-icon-btn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  border-color: var(--dsw-alias-border-l2);
}
.tl-icon-btn:disabled { cursor: default; opacity: 0.75; }
.tl-spin svg { animation: tl-rotate 0.9s linear infinite; }
@keyframes tl-rotate { to { transform: rotate(360deg); } }
.tl-card {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 15px;
  background: var(--dsw-alias-bg-layer-1);
  min-width: 0;
}
.tl-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  flex-wrap: wrap;
}
.tl-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1);
}
.tl-segment {
  height: 28px;
  padding: 0 13px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
}
.tl-segment:hover { color: var(--dsw-alias-label-primary); }
.tl-segment-active {
  color: var(--dsw-alias-brand-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);
  font-weight: 600;
}
.tl-price-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.tl-price-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-brand-primary);
}
.tl-price-sep { color: var(--dsw-alias-border-l2); }
.tl-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
  align-items: center;
  gap: 20px 24px;
  padding: 24px 26px;
  background:
    linear-gradient(132deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 57%);
  position: relative;
  overflow: hidden;
}
.tl-hero::after {
  content: "";
  position: absolute;
  right: -42px;
  top: -62px;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  pointer-events: none;
  background: radial-gradient(circle, color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent) 0%, transparent 68%);
}
.tl-hero-main { min-width: 0; position: relative; z-index: 1; }
.tl-hero-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  letter-spacing: 0.01em;
}
.tl-money {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 4px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.tl-money-symbol { font-size: 25px; font-weight: 600; opacity: 0.72; }
.tl-money-value {
  font-size: clamp(38px, 4.2vw, 52px);
  line-height: 1.14;
  font-weight: 700;
  letter-spacing: -0.04em;
}
.tl-hero-tokens {
  margin-top: 13px;
  font-size: 14px;
  line-height: 21px;
  font-weight: 550;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.tl-hero-counts {
  margin-top: 3px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.tl-hero-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.tl-chip {
  display: inline-flex;
  align-items: center;
  min-height: 23px;
  padding: 2px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 50%, transparent);
  font-variant-numeric: tabular-nums;
}
.tl-chip-warn {
  color: var(--dsw-alias-state-warn-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent);
}
.tl-breakdown {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  position: relative;
  z-index: 1;
}
.tl-break-tile {
  min-width: 0;
  padding: 13px 12px 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 11px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 52%, transparent);
}
.tl-break-label {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  line-height: 17px;
  color: var(--dsw-alias-label-secondary);
}
.tl-break-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-idle-primary); flex: none; margin-top: 6px; }
.tl-tone-brand .tl-break-dot { background: var(--dsw-alias-brand-primary); }
.tl-tone-warn .tl-break-dot { background: var(--dsw-alias-state-warn-primary); }
.tl-break-value {
  margin-top: 8px;
  font-size: 22px;
  line-height: 28px;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.tl-break-detail {
  margin-top: 5px;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.tl-hero-savings {
  grid-column: 1 / -1;
  min-width: 0;
  padding-top: 14px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  display: flex;
  flex-direction: column;
  gap: 7px;
  position: relative;
  z-index: 1;
}
.tl-savings-title {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  font-weight: 550;
  color: var(--dsw-alias-label-secondary);
}
.tl-savings-items {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6px 22px;
}
.tl-savings-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
}
.tl-savings-value {
  font-size: 13px;
  line-height: 19px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.tl-savings-basis {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.tl-savings-note {
  margin: 0;
  font-size: 11px;
  line-height: 17px;
  color: var(--dsw-alias-label-secondary);
}
.tl-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.9fr);
  align-items: start;
  gap: 18px;
}
.tl-column { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.tl-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 20px;
  flex-wrap: wrap;
}
.tl-card-title {
  margin: 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
}
.tl-card-subtitle {
  margin: 3px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.tl-trend-card { padding: 18px 20px 15px; }
.tl-trend-stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 12px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.tl-trend-max { color: var(--dsw-alias-label-primary); }
.tl-chart {
  display: flex;
  align-items: stretch;
  gap: 4px;
  height: 170px;
  margin-top: 17px;
  padding: 0 2px;
}
.tl-bar-col {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  appearance: none;
}
.tl-bar-value {
  display: block;
  height: 16px;
  max-width: 100%;
  font-size: 10px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  opacity: 0;
  font-variant-numeric: tabular-nums;
}
.tl-bar-col:hover .tl-bar-value,
.tl-bar-value-selected { opacity: 1; }
.tl-bar-value-selected { color: var(--dsw-alias-label-primary); font-weight: 600; }
.tl-bar-track {
  width: 100%;
  height: 122px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.tl-bar {
  width: clamp(9px, 68%, 24px);
  min-height: 3px;
  border-radius: 5px 5px 2px 2px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 62%, transparent);
  transition: background-color 120ms ease;
}
.tl-bar-col:hover .tl-bar { background: var(--dsw-alias-brand-primary); }
.tl-bar-today { background: var(--dsw-alias-brand-primary); }
.tl-bar-col-selected .tl-bar {
  background: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
}
.tl-bar-zero { height: 3px; background: var(--dsw-alias-border-l1); }
.tl-bar-label {
  min-height: 16px;
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.tl-bar-label-today { color: var(--dsw-alias-label-primary); font-weight: 600; }
.tl-chart-detail {
  margin: 10px 0 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  overflow-wrap: anywhere;
}
.tl-trend-empty {
  height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.tl-workspaces-card { padding: 18px 20px 8px; }
.tl-workspaces-head { padding-bottom: 12px; }
.tl-text-btn {
  border: 0;
  padding: 3px 2px;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.tl-text-btn:hover { text-decoration: underline; }
.tl-ws-list { display: flex; flex-direction: column; }
.tl-ws { border-top: 1px solid var(--dsw-alias-border-l1); padding: 2px 0 4px; }
.tl-ws-head {
  width: 100%;
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  align-items: start;
  gap: 9px;
  padding: 12px 4px 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.tl-ws-head:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, transparent); }
.tl-ws-chevron { display: inline-flex; color: var(--dsw-alias-label-secondary); padding-top: 3px; }
.tl-ws-main { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tl-ws-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.tl-ws-title {
  font-size: 14px;
  line-height: 20px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.tl-tag {
  display: inline-flex;
  align-items: center;
  height: 19px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
}
.tl-tag-brand {
  color: var(--dsw-alias-brand-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
}
.tl-tag-warn {
  color: var(--dsw-alias-state-warn-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);
}
.tl-ws-path {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 17px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.tl-ws-meta {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.tl-ws-score { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; padding-left: 10px; }
.tl-ws-cost {
  font-size: 16px;
  line-height: 22px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.tl-ws-share {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.tl-ws-track {
  height: 3px;
  margin: 0 4px 4px 29px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-2);
}
.tl-ws-fill {
  display: block;
  height: 100%;
  min-width: 0;
  border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  opacity: 0.8;
}
.tl-sessions { margin: 4px 0 4px 29px; }
.tl-session {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 8px 10px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  min-width: 0;
}
.tl-session:first-child { border-top: 0; }
.tl-session-main { min-width: 0; }
.tl-session-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.tl-session-title {
  font-size: 13px;
  line-height: 19px;
  font-weight: 550;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
}
.tl-session-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 3px;
  margin-top: 3px;
  font-size: 12px;
  line-height: 17px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.tl-dot-sep { opacity: 0.7; }
.tl-session-score { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 1px; }
.tl-session-cost {
  font-size: 13px;
  line-height: 19px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.tl-session-cache {
  font-size: 11px;
  line-height: 16px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.tl-session-empty-row .tl-session-title,
.tl-session-empty-row .tl-session-cost { color: var(--dsw-alias-label-secondary); font-weight: 500; }
.tl-session-empty {
  padding: 12px 8px 14px 12px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-size: 12px;
  color: var(--dsw-alias-label-secondary);
}
.tl-zero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 36px 20px 40px;
  border-top: 1px solid var(--dsw-alias-border-l1);
}
.tl-zero-art {
  width: 58px;
  height: 58px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  opacity: 0.9;
}
.tl-zero-title {
  margin: 14px 0 0;
  font-size: 14px;
  line-height: 20px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary);
}
.tl-zero-body {
  max-width: 380px;
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 19px;
  color: var(--dsw-alias-label-secondary);
}
.tl-inline-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 20px;
  padding: 16px 20px;
}
.tl-inline-empty .tl-zero-title { margin-top: 0; }
.tl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 14px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.tl-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.tl-btn:disabled { cursor: default; opacity: 0.66; }
.tl-btn-primary {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 36%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 13%, transparent);
  color: var(--dsw-alias-brand-primary);
  font-weight: 600;
}
.tl-btn-danger-ghost {
  min-height: 28px;
  padding: 0 10px;
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent);
  background: transparent;
  color: var(--dsw-alias-state-error-primary);
}
.tl-btn-danger-ghost:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 52%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
}
.tl-btn-danger {
  border-color: var(--dsw-alias-state-error-primary);
  background: var(--dsw-alias-state-error-primary);
  color: var(--dsw-alias-bg-base);
  font-weight: 600;
}
.tl-btn-danger:hover {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 88%, var(--dsw-alias-label-primary));
}
.tl-history-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}
.tl-history-card { padding: 18px 20px 20px; }
.tl-history-summary {
  display: inline-flex;
  align-items: center;
  padding: 4px 9px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 17px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tl-history-note {
  margin: 12px 0 0;
  padding: 9px 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 19px;
}
.tl-history-card .tl-warning { margin-top: 10px; }
.tl-history-card .tl-zero {
  margin-top: 16px;
  padding: 28px 20px 24px;
}
.tl-history-group { margin-top: 18px; }
.tl-history-group + .tl-history-group { margin-top: 22px; }
.tl-history-group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 9px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 650;
}
.tl-history-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.tl-history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tl-history-item {
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 11px;
  background: var(--dsw-alias-bg-base);
  min-width: 0;
  overflow: hidden;
}
.tl-history-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 12px 12px 12px 14px;
}
.tl-history-main {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: 1 1 320px;
  min-width: 0;
}
.tl-history-title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.tl-history-title {
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 20px;
  font-weight: 650;
  overflow-wrap: anywhere;
}
.tl-history-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 7px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  min-width: 0;
}
.tl-history-workspace {
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
  overflow-wrap: anywhere;
}
.tl-history-dot { color: var(--dsw-alias-border-l2); }
.tl-history-side {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  margin-left: auto;
}
.tl-history-cost {
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 650;
  white-space: nowrap;
}
.tl-history-confirm {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 11px 14px;
  border-top: 1px dashed color-mix(in srgb, var(--dsw-alias-state-error-primary) 32%, var(--dsw-alias-border-l1));
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, transparent);
}
.tl-history-confirm p {
  flex: 1 1 320px;
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 19px;
  overflow-wrap: anywhere;
}
.tl-history-confirm-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
}
.tl-history-back { min-height: 30px; padding: 0 11px; color: var(--dsw-alias-label-secondary); }
.tl-history-back:hover { color: var(--dsw-alias-label-primary); }
.tl-history-local-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.tl-history-local-note svg { flex: none; }
.tl-pricing-card { padding: 18px 18px 15px; }
.tl-unit-pill {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  white-space: nowrap;
}
.tl-price-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 58px 58px;
  gap: 6px;
  margin-top: 14px;
  padding: 7px 0;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.tl-price-head > span:not(:first-child) { text-align: right; }
.tl-price-block { padding: 12px 0 9px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.tl-price-block:last-of-type { border-bottom: 0; }
.tl-price-model-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.tl-price-model { font-size: 13px; line-height: 19px; font-weight: 650; color: var(--dsw-alias-label-primary); }
.tl-price-rows { display: flex; flex-direction: column; gap: 5px; margin-top: 7px; }
.tl-price-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 58px 58px;
  align-items: baseline;
  gap: 6px;
  font-size: 12px;
  line-height: 18px;
}
.tl-price-feature { color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.tl-price-num { text-align: right; color: var(--dsw-alias-label-primary); font-weight: 550; white-space: nowrap; }
.tl-price-peak { color: var(--dsw-alias-state-warn-primary); }
.tl-note {
  margin: 10px 0 0;
  padding: 10px 11px;
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 19px;
}
.tl-price-footer {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 11px;
  font-size: 11px;
  line-height: 17px;
}
.tl-price-version { color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.tl-link { color: var(--dsw-alias-brand-primary); text-decoration: none; white-space: nowrap; }
.tl-link:hover { text-decoration: underline; }
.tl-scope-card { padding: 18px 18px 16px; }
.tl-model-mix {
  margin-top: 12px;
  padding: 10px 11px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 70%, transparent);
}
.tl-model-mix-label { font-size: 11px; line-height: 17px; color: var(--dsw-alias-label-secondary); margin-bottom: 4px; }
.tl-model-mix-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: baseline;
  gap: 8px;
  padding: 3px 0;
  font-size: 12px;
  line-height: 18px;
}
.tl-model-mix-name { color: var(--dsw-alias-label-primary); font-weight: 550; overflow-wrap: anywhere; }
.tl-model-mix-tokens { color: var(--dsw-alias-label-secondary); font-size: 11px; white-space: nowrap; }
.tl-model-mix-cost { color: var(--dsw-alias-label-primary); font-weight: 600; white-space: nowrap; }
.tl-scope-list { display: flex; flex-direction: column; gap: 9px; margin: 13px 0 0; padding: 0; list-style: none; }
.tl-scope-list li { display: flex; align-items: flex-start; gap: 8px; font-size: 12px; line-height: 19px; color: var(--dsw-alias-label-secondary); }
.tl-scope-dot { width: 4px; height: 4px; border-radius: 50%; flex: none; margin-top: 7px; background: var(--dsw-alias-label-secondary); opacity: 0.7; }
.tl-privacy {
  margin: 14px 0 0;
  padding-top: 11px;
  border-top: 1px solid var(--dsw-alias-border-l1);
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.tl-footer { display: flex; flex-direction: column; gap: 8px; padding: 0 2px 2px; }
.tl-footer-line { margin: 0; font-size: 11px; line-height: 17px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.tl-warning {
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent);
  color: var(--dsw-alias-state-warn-primary);
  font-size: 12px;
  line-height: 19px;
}
.tl-warning ul { margin: 4px 0 0; padding-left: 17px; }
.tl-warning-more { margin: 5px 0 0; font-size: 11px; line-height: 17px; font-weight: 550; }
.tl-stale-banner {
  padding: 9px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 28%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent);
  color: var(--dsw-alias-state-warn-primary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.tl-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
  padding: 44px 28px 46px;
}
.tl-state-mark {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-weight: 700;
  font-size: 19px;
}
.tl-state-title { margin: 8px 0 0; font-size: 16px; line-height: 23px; font-weight: 650; }
.tl-state-body { max-width: 400px; margin: 0; font-size: 12px; line-height: 19px; color: var(--dsw-alias-label-secondary); }
.tl-error-detail { max-width: 520px; margin: 2px 0 8px; font-size: 11px; line-height: 17px; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.tl-skeleton {
  display: block;
  max-width: 100%;
  background: var(--dsw-alias-bg-layer-2);
  animation: tl-pulse 1.5s ease-in-out infinite;
}
.tl-skeleton-pill { display: flex; align-items: center; padding-top: 8px; }
.tl-skeleton-card { padding: 20px; }
.tl-range-loading { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.tl-range-loading-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
}
.tl-spinner {
  width: 13px;
  height: 13px;
  flex: none;
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
  border-top-color: var(--dsw-alias-brand-primary);
  animation: tl-rotate 0.9s linear infinite;
}
@keyframes tl-pulse { 50% { opacity: 0.42; } }
.tl-host button:focus-visible, .tl-host a:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
@media (max-width: 1060px) {
  .tl-hero { grid-template-columns: minmax(0, 1fr); gap: 20px; }
}
@media (max-width: 900px) {
  .tl-grid { grid-template-columns: minmax(0, 1fr); }
  .tl-column { gap: 16px; }
}
@media (max-width: 680px) {
  .tl-host { padding-left: 16px; padding-right: 16px; }
  .tl-header { flex-direction: column; gap: 10px; }
  .tl-header-tools { justify-content: flex-start; gap: 8px; }
  .tl-history-card { padding: 15px 14px 16px; }
  .tl-history-row { padding: 11px 11px 11px 12px; }
  .tl-history-side { width: 100%; justify-content: space-between; padding-left: 0; }
  .tl-history-confirm { padding: 10px 11px; }
  .tl-history-confirm-actions { width: 100%; justify-content: flex-end; }
  .tl-history-local-note { align-items: flex-start; }
  .tl-breakdown { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .tl-break-tile { padding: 10px 8px 9px; }
  .tl-break-label { font-size: 11px; gap: 5px; }
  .tl-break-value { font-size: 19px; line-height: 25px; }
  .tl-break-detail { font-size: 11px; line-height: 16px; }
  .tl-hero { padding: 19px 17px; }
  .tl-trend-card, .tl-workspaces-card, .tl-pricing-card, .tl-scope-card { padding-left: 15px; padding-right: 15px; }
  .tl-bar-value { display: none; }
  .tl-chart {
    height: 166px;
    margin-top: 14px;
    gap: 6px;
    padding: 0 2px 6px;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
  }
  .tl-bar-col { flex: 0 0 30px; min-width: 30px; }
  .tl-bar-track { height: 108px; }
  .tl-chart-detail { margin-top: 8px; padding: 7px 9px; text-align: left; font-size: 11px; line-height: 17px; }
  .tl-savings-items { flex-direction: column; gap: 5px; }
  .tl-ws-head { grid-template-columns: 14px minmax(0, 1fr) auto; gap: 6px; }
  .tl-ws-score { padding-left: 4px; }
  .tl-ws-cost { font-size: 14px; }
  .tl-ws-share { max-width: 96px; white-space: normal; text-align: right; }
  .tl-sessions { margin-left: 20px; }
  .tl-ws-track { margin-left: 24px; }
  .tl-session { gap: 10px; padding-left: 8px; padding-right: 4px; }
  .tl-session-cache { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .tl-spin svg, .tl-skeleton, .tl-spinner { animation: none; }
  .tl-ws-chevron, .tl-bar, .tl-pref-track, .tl-pref-thumb { transition: none; }
}
`

const SP_CSS = `
.tl-sp-wrap { display: flex; flex-direction: column; min-width: 0; width: 100%; }
.tl-sp-wrap *, .tl-sp-wrap *::before, .tl-sp-wrap *::after { box-sizing: border-box; }
.tl-sp-hero {
  margin: 0 0 8px;
  padding: 12px 12px 11px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, var(--dsw-alias-border-l1));
  border-radius: 12px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 70%);
  min-width: 0;
  overflow: hidden;
}
.tl-sp-hero-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 2px 8px;
  min-width: 0;
}
.tl-sp-hero-title {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 17px;
  font-weight: 650;
  white-space: nowrap;
}
.tl-sp-hero-scope {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tl-sp-hero-cost {
  display: flex;
  align-items: baseline;
  gap: 2px;
  margin-top: 2px;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
  min-width: 0;
}
.tl-sp-hero-yuan { font-size: 18px; line-height: 22px; font-weight: 600; opacity: 0.72; }
.tl-sp-hero-amount {
  font-size: 29px;
  line-height: 36px;
  font-weight: 700;
  letter-spacing: -0.035em;
  font-variant-numeric: tabular-nums;
}
.tl-sp-hero-est {
  margin-left: 4px;
  align-self: flex-end;
  padding-bottom: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 14px;
}
.tl-sp-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin-top: 9px;
}
.tl-sp-metric {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 75%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent);
}
.tl-sp-metric-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 15px;
  white-space: nowrap;
}
.tl-sp-metric-value {
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 17px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-sp-list { display: flex; flex-direction: column; min-width: 0; }
.tl-sp-value {
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 19px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.tl-sp-detail { font-variant-numeric: tabular-nums; }
.tl-sp-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 28px;
  padding: 2px 6px 0;
}
.tl-sp-link {
  margin: 0;
  padding: 2px 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
}
.tl-sp-link:hover { text-decoration: underline; }
.tl-sp-link-muted { color: var(--dsw-alias-label-secondary); font-size: 11px; }
.tl-sp-link:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.tl-sp-stale {
  margin: 0;
  padding: 2px 6px 4px;
  color: var(--dsw-alias-state-warn-primary);
  font-size: 11px;
  line-height: 16px;
}
.tl-sp-retry {
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.tl-sp-retry:hover { background: var(--dsw-alias-bg-layer-2); }
.tl-sp-retry:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
`
})()
