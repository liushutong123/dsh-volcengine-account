/**
 * 火山引擎账户管理 —— Host 半。
 *
 * 数据来源优先级：
 *   1. 本机 arkcli（@volcengine/ark-cli），走 `--format json` 解析；
 *   2. 未安装时用 AK/SK 直连 open.volcengineapi.com（V4 签名，只覆盖余额与按产品账单）。
 *
 * 与 Client 半的通道是同源 HTTP 路由 `/dsh-volcengine/*`，路由注册在 webServer 上，
 * 由 Cordis 上下文持有，插件卸载即摘除。
 *
 * @author liushutong123
 */

import { exec } from 'node:child_process'
import { createHash, createHmac } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

const ROUTE_PREFIX = '/dsh-volcengine'
const STATE_FILE = 'state.json'
const ARKCLI_TIMEOUT_MS = 120_000
const MAX_BODY_BYTES = 256 * 1024

const DEFAULT_STATE = {
  v: 1,
  account: { accessKey: '', secretKey: '', region: 'cn-north-1', provider: 'auto' },
  budgets: { daily: 20, weekly: 100, monthly: 400 },
  models: {},
  appearance: { showComposer: true, showSidebar: true, density: 'comfortable' },
  refreshMinutes: 30,
  snapshot: null,
}

/** 方舟在售模型兜底目录：arkcli 不可用时「模型」页仍有可看的清单。单价单位 元/百万 tokens。 */
const MODEL_CATALOG = [
  { id: 'doubao-seed-1-6-250615', name: 'Doubao-Seed-1.6', ctx: 262144, maxOut: 32768, modalities: ['text', 'image'], priceIn: 0.8, priceOut: 2, tag: '推荐', note: '深度思考与多模态合一，方舟主力模型' },
  { id: 'doubao-seed-1-6-flash-250615', name: 'Doubao-Seed-1.6-Flash', ctx: 262144, maxOut: 32768, modalities: ['text', 'image'], priceIn: 0.15, priceOut: 0.3, tag: '新', note: '低延迟高性价比，批量任务首选' },
  { id: 'doubao-1-5-pro-32k-250115', name: 'Doubao-1.5-Pro-32k', ctx: 32768, maxOut: 12288, modalities: ['text'], priceIn: 0.8, priceOut: 2 },
  { id: 'doubao-1-5-lite-32k-250115', name: 'Doubao-1.5-Lite-32k', ctx: 32768, maxOut: 12288, modalities: ['text'], priceIn: 0.3, priceOut: 0.6 },
  { id: 'doubao-1-5-vision-pro-32k-250115', name: 'Doubao-1.5-Vision-Pro', ctx: 32768, maxOut: 12288, modalities: ['text', 'image'], priceIn: 3, priceOut: 9, note: '图文理解与 OCR' },
  { id: 'doubao-pro-32k-241215', name: 'Doubao-Pro-32k', ctx: 32768, maxOut: 4096, modalities: ['text'], priceIn: 0.8, priceOut: 2 },
  { id: 'doubao-pro-128k-241215', name: 'Doubao-Pro-128k', ctx: 131072, maxOut: 4096, modalities: ['text'], priceIn: 5, priceOut: 9 },
  { id: 'doubao-lite-128k-240828', name: 'Doubao-Lite-128k', ctx: 131072, maxOut: 4096, modalities: ['text'], priceIn: 0.8, priceOut: 2 },
  { id: 'deepseek-v3-250324', name: 'DeepSeek-V3', ctx: 65536, maxOut: 8192, modalities: ['text'], priceIn: 2, priceOut: 8, tag: '新' },
  { id: 'deepseek-r1-250528', name: 'DeepSeek-R1', ctx: 65536, maxOut: 16384, modalities: ['text'], priceIn: 4, priceOut: 16, note: '长思维链推理' },
  { id: 'kimi-k2-250711', name: 'Kimi-K2', ctx: 131072, maxOut: 8192, modalities: ['text'], priceIn: 4, priceOut: 16 },
  { id: 'doubao-embedding-large-240915', name: 'Doubao-Embedding-Large', ctx: 4096, maxOut: 0, modalities: ['text'], priceIn: 0.5, priceOut: 0, note: '向量化，按输入计费' },
  { id: 'doubao-seedream-3-0-t2i-250415', name: 'Doubao-Seedream-3.0', ctx: 0, maxOut: 0, modalities: ['text'], priceIn: 0.2, priceOut: 0, priceUnit: '元/张', tag: '免费额度' },
  { id: 'doubao-seedance-1-0-pro-250528', name: 'Doubao-Seedance-1.0-Pro', ctx: 0, maxOut: 0, modalities: ['text', 'image'], priceIn: 0.015, priceOut: 0, priceUnit: '元/秒', tag: '新' },
]

/* ── 小工具 ───────────────────────────────────────────────────────────── */

function round2(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100) / 100
}

function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value !== 'string') return undefined
  const n = Number(value.replace(/,/g, ''))
  return Number.isFinite(n) ? n : undefined
}

function pick(source, keys) {
  if (source === null || typeof source !== 'object') return undefined
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return undefined
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function localDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function localMonthKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
}

/** 本周起点（周一 00:00），用于「本周消费」。 */
function weekStart(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const offset = (copy.getDay() + 6) % 7
  copy.setDate(copy.getDate() - offset)
  return copy
}

function maskKey(value) {
  const text = String(value || '')
  if (text.length <= 8) return text ? '••••' : ''
  return `${text.slice(0, 4)}••••${text.slice(-4)}`
}

function dataDir(config) {
  if (config && typeof config.dataPath === 'string' && config.dataPath.trim()) return path.resolve(config.dataPath.trim())
  const home = process.env.DSH_HOME && process.env.DSH_HOME.trim() ? process.env.DSH_HOME.trim() : path.join(homedir(), '.dsh')
  return path.join(home, 'dsh-volcengine-account')
}

async function readState(dir) {
  try {
    const raw = await readFile(path.join(dir, STATE_FILE), 'utf8')
    const parsed = JSON.parse(raw)
    return normalizeState(parsed)
  } catch {
    return normalizeState(DEFAULT_STATE)
  }
}

function normalizeState(input) {
  const source = input && typeof input === 'object' ? input : {}
  const account = source.account && typeof source.account === 'object' ? source.account : {}
  const budgets = source.budgets && typeof source.budgets === 'object' ? source.budgets : {}
  const appearance = source.appearance && typeof source.appearance === 'object' ? source.appearance : {}
  return {
    v: 1,
    account: {
      accessKey: String(account.accessKey || ''),
      secretKey: String(account.secretKey || ''),
      region: String(account.region || 'cn-north-1'),
      provider: ['auto', 'arkcli', 'openapi'].includes(account.provider) ? account.provider : 'auto',
    },
    budgets: {
      daily: toNumber(budgets.daily) ?? DEFAULT_STATE.budgets.daily,
      weekly: toNumber(budgets.weekly) ?? DEFAULT_STATE.budgets.weekly,
      monthly: toNumber(budgets.monthly) ?? DEFAULT_STATE.budgets.monthly,
    },
    models: source.models && typeof source.models === 'object' ? { ...source.models } : {},
    /** 本地覆盖的容量口径：Ark 上报值只读，这里有值就以本地为准并标注。 */
    modelOverrides: source.modelOverrides && typeof source.modelOverrides === 'object' ? { ...source.modelOverrides } : {},
    appearance: {
      showComposer: appearance.showComposer !== false,
      showSidebar: appearance.showSidebar !== false,
      /** ark：只在当前会话用的是方舟模型时才挂胶囊；always：一直挂；never：不挂。 */
      composerMode: ['ark', 'always', 'never'].includes(appearance.composerMode) ? appearance.composerMode : 'ark',
      density: appearance.density === 'compact' ? 'compact' : 'comfortable',
    },
    refreshMinutes: Math.min(720, Math.max(5, toNumber(source.refreshMinutes) ?? 30)),
    snapshot: source.snapshot && typeof source.snapshot === 'object' ? source.snapshot : null,
  }
}

async function writeState(dir, state) {
  await mkdir(dir, { recursive: true })
  const target = path.join(dir, STATE_FILE)
  const temp = `${target}.tmp`
  await writeFile(temp, JSON.stringify(state, null, 2), 'utf8')
  await rename(temp, target)
}

/* ── arkcli 通道 ──────────────────────────────────────────────────────── */

function shellQuote(value) {
  const text = String(value)
  return /[\s"'&|<>^]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text
}

/** arkcli 可执行文件；apply 里按 config.arkcliPath 覆盖，便于非 PATH 安装。 */
let arkcliBin = 'arkcli'

/**
 * 宿主进程的 PATH 未必含 npm 全局目录，探测时按这些候选逐个试。
 * 除 PATH 上的命令名，再试 npm 全局前缀下的常见入口（Windows 用 .cmd/.exe，其余用裸名）。
 */
const ARKCLI_CANDIDATES = ['arkcli', 'arkcli.cmd', 'arkcli.exe']

/** `npm prefix -g` 的结果，首次解析时问一次并记住；问不到就留空。 */
let npmGlobalPrefix = ''

/** 从 npm 全局前缀推导候选路径；取不到前缀时返回空数组。 */
function npmPrefixCandidates() {
  const prefixes = []
  if (npmGlobalPrefix) prefixes.push(npmGlobalPrefix)
  if (process.env.NPM_CONFIG_PREFIX) prefixes.push(process.env.NPM_CONFIG_PREFIX)
  if (process.env.APPDATA) prefixes.push(path.join(process.env.APPDATA, 'npm'))

  const out = []
  for (const prefix of prefixes) {
    if (!prefix) continue
    for (const name of ['arkcli.cmd', 'arkcli.exe', 'arkcli']) {
      out.push(path.join(prefix, name))
    }
  }
  return out
}

function queryNpmPrefix() {
  return new Promise((resolve) => {
    exec('npm prefix -g', { timeout: 30_000, windowsHide: true }, (error, stdout) => {
      if (error) return resolve('')
      resolve(String(stdout || '').trim())
    })
  })
}

/** 命中且能跑通的候选缓存下来，避免每次刷新都重试一遍失败路径。 */
let arkcliResolved = ''
let arkcliResolvedAt = 0

function runArkcli(args) {
  const command = [arkcliBin, ...args].map(shellQuote).join(' ')
  return new Promise((resolve) => {
    exec(command, { timeout: ARKCLI_TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        const detail = `${stderr || ''} ${error.message || ''}`.trim()
        const missing = /not recognized|not found|ENOENT|不是内部或外部命令|无法将/.test(detail)
        resolve({ ok: false, missing, error: detail.slice(0, 600), stdout: stdout || '', stderr: stderr || '' })
        return
      }
      resolve({ ok: true, missing: false, stdout: stdout || '', stderr: stderr || '' })
    })
  })
}

/**
 * 解析可用的 arkcli：先试 PATH 上的命令名，再试 npm 全局前缀推导出的入口。
 * 成功结果缓存 10 分钟，失败不缓存，装上之后下一次刷新就能用。
 */
async function resolveArkcli() {
  if (arkcliResolved && Date.now() - arkcliResolvedAt < 10 * 60 * 1000) return { ok: true, bin: arkcliResolved, version: '' }
  if (!npmGlobalPrefix) npmGlobalPrefix = await queryNpmPrefix()
  const candidates = [...ARKCLI_CANDIDATES, ...npmPrefixCandidates()]
  for (const bin of candidates) {
    const saved = arkcliBin
    arkcliBin = bin
    const probe = await runArkcli(['--version'])
    if (probe.ok) {
      arkcliResolved = bin
      arkcliResolvedAt = Date.now()
      return { ok: true, bin, version: String(probe.stdout || '').trim().slice(0, 40) }
    }
    arkcliBin = saved
  }
  return { ok: false, bin: '', version: '' }
}

/** arkcli 多数命令默认输出 JSON；仍显式带 `--format json`，被老版本拒绝时退回裸调用。 */
async function runArkcliJson(args) {
  const withFormat = await runArkcli([...args, '--format', 'json'])
  const parse = (text) => {
    const trimmed = String(text || '').trim()
    if (!trimmed) return undefined
    const start = trimmed.search(/[[{]/)
    if (start < 0) return undefined
    try {
      return JSON.parse(trimmed.slice(start))
    } catch {
      return undefined
    }
  }
  if (withFormat.ok) {
    const data = parse(withFormat.stdout)
    if (data !== undefined) return { ok: true, data }
    return { ok: false, error: 'arkcli 返回内容不是 JSON' }
  }
  if (/format/i.test(withFormat.error) && /unknown|invalid|unexpected/i.test(withFormat.error)) {
    const plain = await runArkcli(args)
    if (!plain.ok) return { ok: false, error: plain.error }
    const data = parse(plain.stdout)
    if (data !== undefined) return { ok: true, data }
    return { ok: false, error: 'arkcli 返回内容不是 JSON' }
  }
  return { ok: false, error: withFormat.error, missing: withFormat.missing }
}

function mapPlans(payload) {
  const items = Array.isArray(payload?.items) ? payload.items : []
  return items
    .filter((item) => item && item.subscribed !== false)
    .map((item) => ({
      product: String(item.product || ''),
      edition: String(item.edition || ''),
      tier: String(item.tier || ''),
      seatId: item.seat_id ? String(item.seat_id) : '',
      error: item.error ? String(item.error) : '',
      periods: (Array.isArray(item.periods) ? item.periods : []).map((period) => ({
        label: String(period.label || ''),
        used: toNumber(period.used),
        total: toNumber(period.total),
        percent: toNumber(period.percent) ?? 0,
        resetAt: period.reset_at ? String(period.reset_at) : '',
      })),
    }))
}

function mapBilling(payload, now) {
  const items = Array.isArray(payload?.items) ? payload.items : []
  const todayKey = localDateKey(now)
  const weekKey = localDateKey(weekStart(now))
  const monthly = new Map()
  const daily = new Map()
  let monthTotal = 0
  let today = 0
  let week = 0
  for (const item of items) {
    const amount = toNumber(pick(item, ['PayableAmount', 'OriginalBillAmount', 'Amount'])) ?? 0
    const code = String(pick(item, ['Product', 'ProductCode']) ?? '')
    const name = String(pick(item, ['ProductZh', 'ProductName', 'Product']) ?? code ?? '未分类')
    monthTotal += amount
    monthly.set(code || name, { code: code || name, name: monthly.get(code || name)?.name || name, amount: (monthly.get(code || name)?.amount || 0) + amount })
    const dateKey = String(pick(item, ['BillingDate', 'BillDate', 'ExpenseDate']) || '').slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      daily.set(dateKey, (daily.get(dateKey) || 0) + amount)
      if (dateKey === todayKey) today += amount
      if (dateKey >= weekKey) week += amount
    }
  }
  const byProduct = [...monthly.values()]
    .map((entry) => ({ ...entry, amount: round2(entry.amount) }))
    .filter((entry) => entry.amount > 0)
    .sort((left, right) => right.amount - left.amount)
  const dailySeries = [...daily.entries()]
    .map(([date, amount]) => ({ date, amount: round2(amount) }))
    .sort((left, right) => left.date.localeCompare(right.date))
  return {
    period: localMonthKey(now),
    monthTotal: round2(monthTotal),
    today: round2(today),
    week: round2(week),
    byProduct,
    daily: dailySeries,
    rows: items.length,
    totalRecords: toNumber(payload?.total_records) ?? items.length,
    truncated: payload?.is_truncated === true,
  }
}

function mapBalance(payload) {
  const result = payload?.Result && typeof payload.Result === 'object' ? payload.Result : payload?.result ?? payload
  if (!result || typeof result !== 'object') return null
  return {
    available: toNumber(pick(result, ['AvailableBalance', 'availableBalance', 'Balance'])),
    cash: toNumber(pick(result, ['CashBalance', 'cashBalance'])),
    credit: toNumber(pick(result, ['CreditLimit', 'creditLimit'])),
    freeze: toNumber(pick(result, ['FreezeAmount', 'freezeAmount'])),
    arrears: toNumber(pick(result, ['ArrearsBalance', 'arrearsBalance'])),
    accountId: String(pick(result, ['AccountID', 'AccountId', 'accountId']) ?? ''),
    currency: 'CNY',
  }
}

function mapFreeQuota(payload) {
  const list = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload?.quota) ? payload.quota : []
  return list
    .map((item) => {
      const usage = item && typeof item.free_usage === 'object' && item.free_usage !== null ? item.free_usage : {}
      const total = toNumber(pick(usage, ['total'])) ?? toNumber(pick(item, ['total', 'Total']))
      const consumed = toNumber(pick(usage, ['consumed', 'used'])) ?? toNumber(pick(item, ['used']))
      const remaining =
        toNumber(pick(usage, ['remaining'])) ??
        (total !== undefined && consumed !== undefined ? Math.max(0, total - consumed) : undefined)
      return {
        id: String(pick(item, ['model', 'name', 'Model']) ?? '—'),
        name: String(pick(item, ['display_name', 'displayName', 'model', 'name']) ?? '—'),
        vendor: String(pick(item, ['vendor']) ?? ''),
        state: String(pick(item, ['state']) ?? ''),
        total,
        consumed,
        remaining,
        percent: total ? ((consumed || 0) / total) * 100 : undefined,
      }
    })
    .filter((entry) => entry.id !== '—')
}

/** `usage stats` 的记录随账号口径变化，只取能确定的合计。 */
function mapUsage(payload) {
  const records = Array.isArray(payload?.records) ? payload.records : []
  const totals = payload?.totals && typeof payload.totals === 'object' ? payload.totals : {}
  const sumOf = (keys) => records.reduce((acc, record) => acc + (toNumber(pick(record, keys)) || 0), 0)
  const tokens = toNumber(pick(totals, ['TotalTokens', 'totalTokens', 'tokens'])) ?? sumOf(['TotalTokens', 'total_tokens'])
  const requests = toNumber(pick(totals, ['ReqCnt', 'requests', 'Requests'])) ?? sumOf(['ReqCnt', 'requests'])
  return {
    records: records.length,
    dataCount: toNumber(payload?.data_count) ?? records.length,
    tokens,
    requests,
  }
}

/** 账单接口的账号级限制压成一句能处置的话，其余错误原样保留。 */
function explainBillingError(message) {
  const text = String(message || '')
  if (/Split billing is not enabled/i.test(text)) {
    return '账号未开通拆账，账单接口不可用（火山控制台 → 费用中心 → 账单详情 → 分账，开通后需等初始化）'
  }
  if (/permission|AccessDenied|Forbidden/i.test(text)) return `账单查询无权限：${text.slice(0, 160)}`
  return text.slice(0, 240) || '账单查询失败'
}

/** 套餐模型目录：`plans model-list` 的原始能力字段，只做命名归一。 */
function mapPlanModels(payload) {
  const models = Array.isArray(payload?.models) ? payload.models : []
  return {
    plan: String(payload?.plan || ''),
    edition: String(payload?.edition || ''),
    tier: String(payload?.tier || ''),
    selected: String(payload?.selected_model_id || ''),
    list: models
      .map((model) => ({
        id: String(model.model_id || ''),
        name: String(model.model_name || model.model_id || ''),
        outputName: String(model.output_name || ''),
        description: String(model.description || ''),
        ctx: toNumber(pick(model, ['context_window'])),
        maxInput: toNumber(pick(model, ['max_input_tokens'])),
        maxOut: toNumber(pick(model, ['max_completion_tokens'])),
        inputModalities: Array.isArray(model.input_modalities) ? model.input_modalities.map(String) : [],
        outputModalities: Array.isArray(model.output_modalities) ? model.output_modalities.map(String) : [],
        thinking: model.enabled_thinking === true,
        load: model.load && typeof model.load === 'object' ? { level: toNumber(model.load.level), score: toNumber(model.load.score) } : null,
      }))
      .filter((model) => model.id),
  }
}

/** `profile models list` 给的是 arkcli 自己的默认资源，按模态取。 */
function mapProfileModels(payload) {
  const resources = payload?.resources && typeof payload.resources === 'object' ? payload.resources : {}
  const defaults = {}
  for (const [modality, value] of Object.entries(resources)) {
    defaults[modality] = String(value?.default || '')
  }
  return { tier: String(payload?.plan_tier || ''), defaults }
}

async function collectViaArkcli(configState, now) {
  const snapshot = { provider: 'arkcli', plans: [], errors: [] }
  const who = await runArkcliJson(['auth', 'whoami'])
  if (who.ok && who.data) {
    snapshot.viewer = {
      userName: String(pick(who.data, ['user_name', 'userName', 'name']) ?? ''),
      accountId: String(pick(who.data, ['account_id', 'accountId']) ?? ''),
      authMethod: String(pick(who.data, ['auth_method', 'authMethod']) ?? ''),
      region: String(pick(who.data, ['region']) ?? ''),
      project: String(pick(who.data, ['project_name', 'projectName']) ?? ''),
    }
  } else {
    snapshot.errors.push({ step: 'auth', message: who.missing ? '未找到 arkcli 命令' : who.error || '身份查询失败' })
  }

  const plan = await runArkcliJson(['usage', 'plan'])
  if (plan.ok && plan.data) {
    snapshot.plans = mapPlans(plan.data)
    if (plan.data.viewer && !snapshot.viewer) {
      snapshot.viewer = {
        userName: String(pick(plan.data.viewer, ['user_name']) ?? ''),
        accountId: String(pick(plan.data.viewer, ['account_id']) ?? ''),
        authMethod: String(pick(plan.data.viewer, ['auth_method']) ?? ''),
        region: String(pick(plan.data.viewer, ['region']) ?? ''),
        project: String(pick(plan.data.viewer, ['project_name']) ?? ''),
      }
    }
  } else {
    snapshot.errors.push({ step: 'plan', message: plan.error || '套餐额度查询失败' })
  }

  const month = localMonthKey(now)
  const billing = await runArkcliJson(['billing', 'list', '--start', month, '--interval', 'day'])
  if (billing.ok && billing.data) {
    snapshot.billing = mapBilling(billing.data, now)
  } else {
    snapshot.errors.push({ step: 'billing', message: explainBillingError(billing.error) })
  }

  const freeQuota = await runArkcliJson(['usage', 'balance', '--type', 'free-quota', '--page-all', '--page-limit', '5'])
  if (freeQuota.ok && freeQuota.data) {
    snapshot.freeQuota = mapFreeQuota(freeQuota.data)
  } else if (!freeQuota.missing) {
    snapshot.errors.push({ step: 'free-quota', message: String(freeQuota.error || '免费额度查询失败').slice(0, 200) })
  }

  const stats = await runArkcliJson(['usage', 'stats', '--start', `${month}-01`])
  if (stats.ok && stats.data) snapshot.usage = mapUsage(stats.data)

  const planName = snapshot.plans[0]?.product || 'coding-plan'
  const planModels = await runArkcliJson(['plans', 'model-list', '--plan', planName])
  if (planModels.ok && planModels.data) {
    snapshot.models = mapPlanModels(planModels.data)
  } else {
    snapshot.errors.push({ step: 'models', message: String(planModels.error || '套餐模型目录查询失败').slice(0, 200) })
  }

  const profileModels = await runArkcliJson(['profile', 'models', 'list'])
  if (profileModels.ok && profileModels.data) {
    snapshot.profileModels = mapProfileModels(profileModels.data)
  }

  return snapshot
}

/* ── openapi 通道（AK/SK V4）───────────────────────────────────────────── */

function uriEncode(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`)
}

function hmac(key, data) {
  return createHmac('sha256', key).update(data, 'utf8').digest()
}

function sha256Hex(data) {
  return createHash('sha256').update(data, 'utf8').digest('hex')
}

/** 火山引擎 Signature V4：服务 billing，路径 `/`，签名头 host / x-content-sha256 / x-date。 */
async function volcSignedRequest({ accessKey, secretKey, region, service, action, version, body, host = 'open.volcengineapi.com' }) {
  const payload = body === undefined ? '' : JSON.stringify(body)
  const xDate = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const shortDate = xDate.slice(0, 8)
  const payloadHash = sha256Hex(payload)
  const query = { Action: action, Version: version }
  const canonicalQuery = Object.keys(query).sort().map((key) => `${uriEncode(key)}=${uriEncode(query[key])}`).join('&')
  const headers = { host, 'x-content-sha256': payloadHash, 'x-date': xDate }
  const signedHeaders = Object.keys(headers).sort().join(';')
  const canonicalHeaders = `${signedHeaders.split(';').map((key) => `${key}:${headers[key]}`).join('\n')}\n`
  const canonicalRequest = ['POST', '/', canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n')
  const scope = `${shortDate}/${region}/${service}/request`
  const stringToSign = ['HMAC-SHA256', xDate, scope, sha256Hex(canonicalRequest)].join('\n')
  const kSigning = hmac(hmac(hmac(hmac(secretKey, shortDate), region), service), 'request')
  const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex')
  const authorization = `HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  const response = await fetch(`https://${host}/?${canonicalQuery}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Host: host,
      'X-Content-Sha256': payloadHash,
      'X-Date': xDate,
      Authorization: authorization,
    },
    body: payload || '{}',
  })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = { raw: text.slice(0, 800) }
  }
  const metaError = data?.ResponseMetadata?.Error
  if (!response.ok || metaError) {
    throw new Error(`HTTP ${response.status} ${action}: ${metaError?.Message || metaError?.Code || data.raw || ''}`.trim())
  }
  return data
}

async function collectViaOpenapi(state, now) {
  const { accessKey, secretKey, region } = state.account
  const snapshot = { provider: 'openapi', plans: [], errors: [] }
  const common = { accessKey, secretKey, region: region || 'cn-north-1', service: 'billing', version: '2022-01-01' }
  let any = false

  try {
    const data = await volcSignedRequest({ ...common, action: 'QueryBalanceAcct', body: {} })
    snapshot.balance = mapBalance(data)
    any = true
  } catch (error) {
    snapshot.errors.push({ step: 'balance', message: error.message })
  }

  try {
    const data = await volcSignedRequest({
      ...common,
      action: 'ListBillOverviewByProd',
      body: { BillPeriod: localMonthKey(now), Limit: 100, Offset: 0 },
    })
    const list = Array.isArray(data?.Result?.List) ? data.Result.List : Array.isArray(data?.Result?.Items) ? data.Result.Items : []
    snapshot.billing = mapBilling({ items: list }, now)
    any = true
  } catch (error) {
    snapshot.errors.push({ step: 'billing', message: error.message })
  }

  if (!any && snapshot.errors.length > 0) snapshot.failed = true
  return snapshot
}

/* ── 汇总 ─────────────────────────────────────────────────────────────── */

async function buildSnapshot(state) {
  const now = new Date()
  const snapshot = {
    at: new Date().toISOString(),
    currency: 'CNY',
    provider: 'none',
    plans: [],
    balance: null,
    freeQuota: [],
    usage: null,
    billing: null,
    viewer: null,
    models: null,
    profileModels: null,
    errors: [],
  }

  const probe = await resolveArkcli()
  const hasArkcli = probe.ok
  /** 空凭据的 openapi 等同于未配置，不能因为 provider 字面量就放弃 arkcli。 */
  const canOpenapi = Boolean(state.account.accessKey && state.account.secretKey)
  const prefer = state.account.provider === 'openapi' && !canOpenapi ? 'auto' : state.account.provider

  let collected = null
  if (prefer !== 'openapi' && hasArkcli) collected = await collectViaArkcli(state, now)
  else if (prefer !== 'arkcli' && canOpenapi) collected = await collectViaOpenapi(state, now)
  else if (prefer === 'arkcli' && !hasArkcli) collected = { provider: 'arkcli', plans: [], errors: [{ step: 'probe', message: '未找到 arkcli 命令' }] }
  else if (prefer === 'openapi' && !canOpenapi) collected = { provider: 'openapi', plans: [], errors: [{ step: 'probe', message: '未配置 AK/SK' }] }
  else {
    collected = {
      provider: 'none',
      plans: [],
      errors: [
        { step: 'probe', message: hasArkcli ? '未配置 AK/SK' : '未找到 arkcli 命令，且未配置 AK/SK' },
      ],
    }
  }

  Object.assign(snapshot, {
    provider: collected.provider,
    plans: collected.plans || [],
    balance: collected.balance ?? null,
    freeQuota: collected.freeQuota || [],
    usage: collected.usage ?? null,
    billing: collected.billing ?? null,
    viewer: collected.viewer ?? null,
    models: collected.models ?? null,
    profileModels: collected.profileModels ?? null,
    errors: collected.errors || [],
  })
  snapshot.ok = snapshot.plans.length > 0 || snapshot.billing !== null || snapshot.balance !== null
  snapshot.arkcli = { available: hasArkcli, version: hasArkcli ? probe.version : '', bin: hasArkcli ? probe.bin : '' }
  snapshot.hasCredentials = canOpenapi
  snapshot.effectiveProvider = prefer
  return snapshot
}

function publicState(state) {
  return {
    account: {
      provider: state.account.provider,
      region: state.account.region,
      accessKeyMasked: maskKey(state.account.accessKey),
      hasSecret: Boolean(state.account.secretKey),
    },
    budgets: state.budgets,
    models: state.models,
    modelOverrides: state.modelOverrides,
    appearance: state.appearance,
    refreshMinutes: state.refreshMinutes,
    snapshot: state.snapshot,
    catalog: MODEL_CATALOG.map((model) => ({ ...model, enabled: state.models[model.id] !== false })),
  }
}

/* ── 路由 ─────────────────────────────────────────────────────────────── */

function reply(status, data) {
  return { status, body: data }
}

function parseBody(text) {
  if (!text || !text.trim()) return {}
  return JSON.parse(text)
}

/** 自建路由用 handler 形态，因为 resource 形态只接受 GET / HEAD。 */
function collectBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function applyAccountPatch(account, patch) {
  if (!patch || typeof patch !== 'object') return account
  const next = { ...account }
  if (typeof patch.accessKey === 'string' && patch.accessKey.trim()) next.accessKey = patch.accessKey.trim()
  if (typeof patch.secretKey === 'string' && patch.secretKey.trim()) next.secretKey = patch.secretKey.trim()
  if (patch.clear === true) {
    next.accessKey = ''
    next.secretKey = ''
  }
  if (typeof patch.region === 'string' && patch.region.trim()) next.region = patch.region.trim()
  if (['auto', 'arkcli', 'openapi'].includes(patch.provider)) next.provider = patch.provider
  return next
}

export function apply(ctx, config) {
  if (config && typeof config.arkcliPath === 'string' && config.arkcliPath.trim()) arkcliBin = config.arkcliPath.trim()
  const dir = dataDir(config)
  let queue = Promise.resolve()

  const serialize = (operation) => {
    const run = queue.then(operation, operation)
    queue = run.catch(() => {})
    return run
  }

  const load = () => readState(dir)

  const withRefresh = (state) =>
    serialize(async () => {
      const snapshot = await buildSnapshot(state)
      const next = { ...state, snapshot }
      await writeState(dir, next)
      return next
    })

  const handle = async ({ method, pathname, search, bodyText }) => {
    const route = pathname.slice(ROUTE_PREFIX.length).replace(/\/+$/, '') || '/state'

    if (route === '/state' && method === 'GET') {
      const state = await load()
      return reply(200, { ok: true, state: publicState(state), dataDir: dir })
    }

    if (route === '/state' && method === 'POST') {
      const patch = parseBody(bodyText)
      const state = await load()
      const next = {
        ...state,
        account: applyAccountPatch(state.account, patch.account),
        budgets: { ...state.budgets, ...(patch.budgets && typeof patch.budgets === 'object' ? patch.budgets : {}) },
        models: patch.models && typeof patch.models === 'object' ? { ...state.models, ...patch.models } : state.models,
        modelOverrides:
          patch.modelOverrides && typeof patch.modelOverrides === 'object'
            ? { ...state.modelOverrides, ...patch.modelOverrides }
            : state.modelOverrides,
        appearance: { ...state.appearance, ...(patch.appearance && typeof patch.appearance === 'object' ? patch.appearance : {}) },
        refreshMinutes: patch.refreshMinutes === undefined ? state.refreshMinutes : patch.refreshMinutes,
      }
      const normalized = normalizeState(next)
      await writeState(dir, normalized)
      return reply(200, { ok: true, state: publicState(normalized), dataDir: dir })
    }

    if (route === '/refresh' && method === 'POST') {
      const state = await load()
      const next = await withRefresh(state)
      return reply(200, { ok: true, state: publicState(next), dataDir: dir })
    }

    if (route === '/probe' && method === 'POST') {
      const trial = parseBody(bodyText)
      const state = await load()
      const candidate = normalizeState({
        ...state,
        account: applyAccountPatch(state.account, trial),
        snapshot: state.snapshot,
      })
      const snapshot = await buildSnapshot(candidate)
      const save = trial.save === true
      if (save) await writeState(dir, { ...candidate, snapshot })
      return reply(200, { ok: snapshot.ok, state: publicState(save ? { ...candidate, snapshot } : state), probe: snapshot })
    }

    if (route === '/trace') {
      const tag = new URLSearchParams(search || '').get('tag') || 'ping'
      await trace(tag)
      return reply(200, { ok: true })
    }

    if (route === '/llm-providers' && method === 'GET') {
      const llm = ctx.get('llm')
      if (!llm || typeof llm.listProviders !== 'function') return reply(200, { ok: false, error: 'llm 服务未挂载' })
      const providers = await llm.listProviders()
      return reply(200, { ok: true, providers })
    }

    if (route === '/llm-probe' && method === 'POST') {
      const llm = ctx.get('llm')
      if (!llm) return reply(200, { ok: false, error: 'llm 服务未挂载' })
      const body = parseBody(bodyText)
      const provider = String(body.provider || 'arkcli-coding-plan')
      const model = String(body.model || 'deepseek-v4.1-flash')
      const started = Date.now()
      try {
        const prepared = await llm.prepareCall({
          provider,
          model,
          messages: [{ role: 'user', content: [{ type: 'text', text: 'reply with the single word: ok' }] }],
          maxTokens: 64,
        })
        let chunks = 0
        let text = ''
        for await (const chunk of prepared.stream({ provider, model, messages: [{ role: 'user', content: [{ type: 'text', text: 'reply with the single word: ok' }] }], maxTokens: 64 })) {
          chunks += 1
          if (chunk.type === 'text-delta') text += chunk.text
          if (chunk.type === 'finish') {
            const reason = chunk.reason?.kind || 'unknown'
            if (reason === 'error' || reason === 'aborted') {
              return reply(200, {
                ok: false,
                provider,
                model,
                elapsedMs: Date.now() - started,
                chunks,
                finish: reason,
                failure: chunk.reason?.failure || null,
              })
            }
            return reply(200, { ok: true, provider, model, elapsedMs: Date.now() - started, chunks, finish: reason, text: text.slice(0, 200) })
          }
        }
        return reply(200, { ok: false, provider, model, elapsedMs: Date.now() - started, chunks, finish: 'no-finish-chunk', text: text.slice(0, 200) })
      } catch (error) {
        return reply(200, {
          ok: false,
          provider,
          model,
          elapsedMs: Date.now() - started,
          error: { message: error?.message || String(error), code: error?.code, status: error?.status },
        })
      }
    }

    if (route === '/llm-models' && method === 'GET') {
      const llm = ctx.get('llm')
      const provider = new URLSearchParams(search || '').get('provider') || 'arkcli-coding-plan'
      if (!llm || typeof llm.listModels !== 'function') return reply(200, { ok: false, error: 'llm 服务未挂载' })
      try {
        const models = await llm.listModels(provider)
        return reply(200, { ok: true, provider, count: models.length, models })
      } catch (error) {
        return reply(200, { ok: false, error: error?.message || String(error) })
      }
    }

    if (route === '/model' && method === 'POST') {
      const body = parseBody(bodyText)
      const modelId = String(body.modelId || '').trim()
      if (!modelId) return reply(400, { ok: false, error: '缺少 modelId' })
      const state = await load()
      const scope = body.scope === 'profile' ? 'profile' : 'plan'
      const planName = state.snapshot?.models?.plan || state.snapshot?.plans?.[0]?.product || 'coding-plan'
      const args =
        scope === 'plan'
          ? ['plans', 'model-apply', '--plan', planName, '--model', modelId]
          : ['profile', 'set-default', modelId, '--modality', 'text']
      const run = await runArkcli(args)
      if (!run.ok) {
        return reply(200, { ok: false, error: String(run.error || '切换失败').slice(0, 400), state: publicState(state), dataDir: dir })
      }
      const next = await withRefresh(state)
      return reply(200, { ok: true, scope, modelId, state: publicState(next), dataDir: dir })
    }

    return reply(404, { ok: false, error: `未知路由 ${method} ${route}` })
  }

  const trace = async (tag) => {
    try {
      await mkdir(dir, { recursive: true })
      const { appendFile, stat } = await import('node:fs/promises')
      const target = path.join(dir, 'trace.log')
      const info = await stat(target).catch(() => null)
      if (info && info.size > 64 * 1024) return
      await appendFile(target, `${new Date().toISOString()} ${tag}\n`, 'utf8')
    } catch {
      /* 追踪本身不参与业务流程 */
    }
  }

  /** 冷启动时 webServer 可能还没挂上，用 inject 等它就绪再注册；热重载时立即生效。 */
  const mount = (scoped) => {
    const webServer = scoped.webServer || scoped.get('webServer')
    if (!webServer) return
    scoped.effect(() =>
      webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        auth: 'anonymous',
        handler: async (req, res) => {
          const method = String(req.method || 'GET').toUpperCase()
          try {
            const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1')
            const bodyText = method === 'GET' || method === 'HEAD' ? '' : await collectBody(req)
            const result = await handle({ method, pathname: parsedUrl.pathname, search: parsedUrl.search, bodyText })
            res.statusCode = result.status
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify(result.body))
          } catch (error) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(JSON.stringify({ ok: false, error: error?.message || String(error) }))
          }
        },
      }),
    )
  }

  if (typeof ctx.inject === 'function') ctx.inject(['webServer'], mount)
  else mount(ctx)
}
