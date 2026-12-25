import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export const name = 'role-model-config'
export const inject = ['llm', 'configEditor', 'webServer', 'systemPrompt', 'agentPresets', 'agents']

const ROLE_IDS = ['main', 'daily', 'executor', 'reviewer']
const PRESET_IDS = ['preset-adaptive', 'preset-glm-orchestrator']
const CANONICAL_PRESET_ID = 'preset-adaptive'
const ROUTE_PREFIX = '/role-model-config'
const MAX_BODY_BYTES = 64 * 1024
const FIXED_ROLE_PRESETS = new Set(['adaptive', 'glm-orchestrator'])
const MODE_FILE = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'role-mode.json')
const DAILY_MODEL_FILE = join(dirname(MODE_FILE), 'role-daily-model.json')
const CODING_MODEL_FILE = join(dirname(MODE_FILE), 'role-coding-model.json')
const DAILY_MODEL = { provider: 'magpie', model: 'auto/deepseek-v4.1-flash', reasoningEffort: 'max' }
const CODING_MODEL = { provider: 'magpie-anthropic', model: 'group/glm-5.4', reasoningEffort: 'max' }
const FALLBACK_EXECUTOR = { provider: 'magpie', model: 'auto/kimi-k3.2-flash', reasoningEffort: 'max' }
const FALLBACK_REVIEWER = { provider: 'magpie', model: 'auto/deepseek-v4.1-flash', reasoningEffort: 'max' }
const MODE_GUIDANCE = {
  daily: [
    '[协作模式：日常（团队协作）]',
    '当前会话处于日常模式：由你直接回答用户；任务需要并行分工时，可使用团队协作（Agent Teams）把相互独立的子任务委派给 subagent，并在团队任务板登记。',
    '委派给子智能体的 prompt 必须自足，写清工作目录、改动范围、验收命令和禁止事项，因为子智能体看不到本会话历史。',
    '需要固定的 GLM 主控 · Kimi 执行 · DeepSeek 复核分工时，提醒用户点击输入栏的「编码」切换模式。',
  ].join('\n'),
}

function loadModes() {
  try {
    const data = JSON.parse(readFileSync(MODE_FILE, 'utf8'))
    if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
      return new Map(Object.entries(data).filter(([, value]) => value === 'coding' || value === 'daily'))
    }
  } catch {}
  return new Map()
}

const sessionModes = loadModes()

function reloadModes() {
  const persisted = loadModes()
  sessionModes.clear()
  for (const [sessionId, mode] of persisted) sessionModes.set(sessionId, mode)
}

function saveModes() {
  try {
    mkdirSync(dirname(MODE_FILE), { recursive: true })
    writeFileSync(MODE_FILE, JSON.stringify(Object.fromEntries(sessionModes), null, 2))
    return undefined
  } catch (error) {
    return errorMessage(error)
  }
}

function modeOf(sessionId) {
  return sessionModes.get(sessionId) === 'coding' ? 'coding' : 'daily'
}

function loadDailyModel() {
  try {
    const selection = routeOf(JSON.parse(readFileSync(DAILY_MODEL_FILE, 'utf8')))
    if (selection !== undefined) return selection
  } catch {}
  return { ...DAILY_MODEL }
}

function saveDailyModel(selection) {
  try {
    mkdirSync(dirname(DAILY_MODEL_FILE), { recursive: true })
    writeFileSync(DAILY_MODEL_FILE, JSON.stringify(toSelection(selection), null, 2))
    return undefined
  } catch (error) {
    return errorMessage(error)
  }
}

function loadCodingModel() {
  try {
    const selection = routeOf(JSON.parse(readFileSync(CODING_MODEL_FILE, 'utf8')))
    if (selection !== undefined) return selection
  } catch {}
  return { ...CODING_MODEL }
}

function saveCodingModel(selection) {
  try {
    mkdirSync(dirname(CODING_MODEL_FILE), { recursive: true })
    writeFileSync(CODING_MODEL_FILE, JSON.stringify(toSelection(selection), null, 2))
    return undefined
  } catch (error) {
    return errorMessage(error)
  }
}

function setMode(sessionId, mode) {
  if (mode !== 'coding' && mode !== 'daily') throw new Error('mode 必须是 daily 或 coding')
  if (mode === 'daily') sessionModes.delete(sessionId)
  else sessionModes.set(sessionId, 'coding')
  return { mode: modeOf(sessionId), persistError: saveModes() }
}

function modePreset(ctx, session) {
  try {
    return ctx.agentPresets.presetForSession(session)
  } catch {
    return null
  }
}

function modeEnabled(ctx, session) {
  return modePreset(ctx, session) !== 'glm-orchestrator'
}

function toSelection(route) {
  return {
    provider: route.provider,
    model: route.model,
    ...route.reasoningEffort === '' ? {} : { reasoningEffort: route.reasoningEffort },
  }
}

function selectionForMode(ctx, mode) {
  return toSelection(mode === 'daily' ? loadDailyModel() : loadCodingModel())
}

async function selectSessionModel(ctx, agent, selection) {
  await ctx.llm.resolveCallConfig(selection)
  agent.model.select(selection)
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function routeOf(value) {
  if (typeof value !== 'object' || value === null) return undefined
  const { provider, model, reasoningEffort } = value
  if (typeof provider !== 'string' || provider.length === 0 || typeof model !== 'string' || model.length === 0) return undefined
  return {
    provider,
    model,
    reasoningEffort: typeof reasoningEffort === 'string' ? reasoningEffort : '',
  }
}

function routeText(route) {
  const effort = route.reasoningEffort === '' ? '默认推理强度' : `推理强度 ${route.reasoningEffort}`
  return `${route.provider} / ${route.model}（${effort}）`
}

function findRow(rows, id) {
  if (!Array.isArray(rows)) return undefined
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue
    if (row.id === id) return row
    if (row.group === true) {
      const nested = findRow(row.config, id)
      if (nested !== undefined) return nested
    }
  }
  return undefined
}

function presetRoutes(config) {
  const plugins = typeof config === 'object' && config !== null ? config.plugins : undefined
  const executor = findRow(plugins, 'tool-subagent')
  const reviewer = findRow(plugins, 'tool-subagent-reviewer')
  const executorRoute = routeOf(executor?.config?.agentOptions)
  const reviewerRoute = routeOf(reviewer?.config?.agentOptions)
  if (executor?.name !== '@deepseek-ai/dsh-tool-subagent' || reviewer?.name !== '@deepseek-ai/dsh-tool-subagent'
    || executorRoute === undefined || reviewerRoute === undefined) {
    throw new Error('角色 preset 的执行或复核路由声明不完整')
  }
  return { executor: executorRoute, reviewer: reviewerRoute }
}

function canonicalPreset(presets) {
  return presets.find(row => row.entry.options.id === CANONICAL_PRESET_ID) ?? presets[0]
}

function updatePresetRoutes(config, selections, rolesToUpdate) {
  const plugins = structuredClone(config.plugins)
  for (const [id, role] of [['tool-subagent', 'executor'], ['tool-subagent-reviewer', 'reviewer']]) {
    if (!rolesToUpdate.includes(role)) continue
    const row = findRow(plugins, id)
    if (row === undefined) throw new Error(`Missing delegation row: ${id}`)
    const selection = selections[role]
    row.config = {
      ...row.config,
      agentOptions: {
        ...row.config?.agentOptions,
        provider: selection.provider,
        model: selection.model,
        ...selection.reasoningEffort === '' ? {} : { reasoningEffort: selection.reasoningEffort },
      },
    }
    if (selection.reasoningEffort === '') delete row.config.agentOptions.reasoningEffort
  }
  return { ...config, plugins }
}

function guidanceFor(ctx, session) {
  if (modeOf(session.id) === 'daily') return MODE_GUIDANCE.daily
  let executor = FALLBACK_EXECUTOR
  let reviewer = FALLBACK_REVIEWER
  try {
    const { presets } = entries(ctx)
    const routes = presetRoutes(canonicalPreset(presets).entry.options.config)
    executor = routes.executor
    reviewer = routes.reviewer
  } catch {}
  const preset = modePreset(ctx, session)
  const header = [
    '[协作模式：编码（多角色）]',
    '当前会话处于编码模式：你是主控，负责需求拆解、任务调度与最终汇总。',
  ]
  const footer = [
    '复核不通过时把具体问题交回 subagent 修复并再次复核；全部通过后由主控汇总答复。',
    '纯问答或用户明确要求主控直接操作时可以直接处理。',
  ]
  if (FIXED_ROLE_PRESETS.has(preset)) {
    return [
      ...header,
      `实现、修改、调试、测试等动手工作默认委派给 subagent（执行器：${routeText(executor)}）；prompt 必须自足，写清工作目录、改动范围、验收命令和禁止事项，因为子智能体看不到本会话历史。`,
      `实现完成后调用 subagent_reviewer（只读复核器：${routeText(reviewer)}）复核，prompt 带上任务目标、改动文件、实际执行的命令与结果。`,
      ...footer,
    ].join('\n')
  }
  return [
    ...header,
    `实现、修改、调试、测试等动手工作默认委派给 subagent，并在调用时显式传 provider/model 使用执行器路由（${routeText(executor)}）；prompt 必须自足，写清工作目录、改动范围、验收命令和禁止事项，因为子智能体看不到本会话历史。`,
    `实现完成后，再调用一次 subagent 做独立复核，显式传 provider/model 使用复核器路由（${routeText(reviewer)}）；prompt 里注明只读、不要修改文件，并带上任务目标、改动文件、实际执行的命令与结果。`,
    ...footer,
  ].join('\n')
}

async function buildCatalog(ctx) {
  const providers = ctx.llm.listProviders()
  const resolved = await Promise.all(providers.map(async provider => {
    try {
      const listed = await ctx.llm.listModels(provider.id)
      const models = await Promise.all(listed.map(async model => {
        const info = await ctx.llm.resolveModelInfo(provider.id, model.id)
        return {
          id: model.id,
          name: model.name,
          reasoningEfforts: (info.reasoning?.efforts ?? []).map(effort => ({ id: effort.id, name: effort.name })),
          ...(info.reasoning?.defaultEffort === undefined ? {} : { defaultReasoningEffort: info.reasoning.defaultEffort }),
        }
      }))
      return { kind: 'group', group: { id: provider.id, name: provider.name, models } }
    } catch (error) {
      return { kind: 'failure', failure: { id: provider.id, name: provider.name, message: errorMessage(error) } }
    }
  }))
  return {
    groups: resolved.flatMap(item => item.kind === 'group' && item.group.models.length > 0 ? [item.group] : []),
    failures: resolved.flatMap(item => item.kind === 'failure' ? [item.failure] : []),
  }
}

function validateSelection(role, value, groups) {
  const selection = routeOf(value)
  if (selection === undefined) return { ok: false, message: `角色 ${role} 的供应商或模型为空` }
  const group = groups.find(candidate => candidate.id === selection.provider)
  const model = group?.models.find(candidate => candidate.id === selection.model)
  if (group === undefined || model === undefined) {
    return { ok: false, message: `角色 ${role} 的模型不在本机已配置目录中` }
  }
  if (selection.reasoningEffort !== '' && !model.reasoningEfforts.some(effort => effort.id === selection.reasoningEffort)) {
    return { ok: false, message: `角色 ${role} 的推理强度不受该模型支持` }
  }
  return { ok: true, selection }
}

function entries(ctx) {
  const rows = ctx.configEditor.configuration()
  const presets = rows.filter(row => PRESET_IDS.includes(row.entry.options.id))
  if (presets.length === 0) {
    throw new Error('未找到角色 preset 配置')
  }
  return { presets }
}

async function snapshot(ctx) {
  const { presets } = entries(ctx)
  const preset = canonicalPreset(presets)
  const roles = {
    main: toSelection(loadCodingModel()),
    daily: toSelection(loadDailyModel()),
    ...presetRoutes(preset.entry.options.config),
  }
  const catalog = await buildCatalog(ctx)
  return { roles, ...catalog }
}

function failAll(message) {
  return Object.fromEntries(ROLE_IDS.map(role => [role, { ok: false, message }]))
}

async function writePresets(ctx, normalized, presetRoles, results) {
  let originals
  try {
    const { presets } = entries(ctx)
    originals = new Map(PRESET_IDS.map(id => {
      const config = presets.find(row => row.entry.options.id === id)?.entry.options.config
      return [id, config === undefined ? undefined : structuredClone(config)]
    }))
  } catch (error) {
    for (const role of presetRoles) results[role] = { ok: false, message: errorMessage(error) }
    return
  }
  const missing = PRESET_IDS.filter(id => originals.get(id) === undefined)
  if (missing.length > 0) {
    for (const role of presetRoles) results[role] = { ok: false, message: `未找到 preset 配置：${missing.join('、')}` }
    return
  }
  const written = []
  for (const presetId of PRESET_IDS) {
    try {
      const preset = entries(ctx).presets.find(row => row.entry.options.id === presetId)
      if (preset === undefined) throw new Error(`未找到 preset 配置：${presetId}`)
      await ctx.configEditor.edit(preset.entry, value => updatePresetRoutes(value, normalized, presetRoles))
      written.push(presetId)
    } catch (error) {
      const restoreFailures = []
      for (const done of written) {
        try {
          const restored = entries(ctx).presets.find(row => row.entry.options.id === done)
          if (restored === undefined) throw new Error('配置行已不存在')
          await ctx.configEditor.edit(restored.entry, () => originals.get(done))
        } catch (restoreError) {
          restoreFailures.push(`${done}: ${errorMessage(restoreError)}`)
        }
      }
      const restoredCount = written.length - restoreFailures.length
      const rollback = restoreFailures.length === 0
        ? `已回滚 ${restoredCount} 个 preset`
        : `已回滚 ${restoredCount}/${written.length} 个 preset，回滚失败：${restoreFailures.join('；')}`
      for (const role of presetRoles) {
        results[role] = { ok: false, message: `${errorMessage(error)}；${rollback}` }
      }
      return
    }
  }
  for (const role of presetRoles) results[role] = { ok: true }
}

async function commit(ctx, selections) {
  let groups
  try {
    groups = (await buildCatalog(ctx)).groups
  } catch (error) {
    return { ok: false, results: failAll(errorMessage(error)), snapshot: null }
  }
  const effectiveSelections = { ...selections, ...selections?.daily === undefined ? { daily: loadDailyModel() } : {} }
  const checks = Object.fromEntries(ROLE_IDS.map(role => [role, validateSelection(role, effectiveSelections[role], groups)]))
  const results = Object.fromEntries(ROLE_IDS.flatMap(role => checks[role].ok ? [] : [[role, {
    ok: false, message: checks[role].message,
  }]]))
  if (checks.main.ok) {
    try {
      const persistError = saveCodingModel(checks.main.selection)
      if (persistError !== undefined) throw new Error(persistError)
      results.main = { ok: true }
      for (const agent of ctx.agents.list()) {
        try {
          if (agent.session.header.origin === 'subagent') continue
          if (ctx.agentPresets.presetForSession(agent.session) === 'glm-orchestrator') continue
          if (modeOf(agent.id) !== 'coding') continue
          await selectSessionModel(ctx, agent, toSelection(checks.main.selection))
        } catch (error) {
          ctx.logger?.warn?.(`role-model-config: 无法把编码主控模型应用到会话 ${agent.id}：${errorMessage(error)}`)
        }
      }
    } catch (error) {
      results.main = { ok: false, message: errorMessage(error) }
    }
  }
  if (checks.daily.ok) {
    try {
      const persistError = saveDailyModel(checks.daily.selection)
      if (persistError !== undefined) throw new Error(persistError)
      results.daily = { ok: true }
      for (const agent of ctx.agents.list()) {
        try {
          if (agent.session.header.origin === 'subagent') continue
          if (ctx.agentPresets.presetForSession(agent.session) === 'glm-orchestrator') continue
          if (modeOf(agent.id) !== 'daily') continue
          await selectSessionModel(ctx, agent, toSelection(checks.daily.selection))
        } catch (error) {
          ctx.logger?.warn?.(`role-model-config: 无法把日常模型应用到会话 ${agent.id}：${errorMessage(error)}`)
        }
      }
    } catch (error) {
      results.daily = { ok: false, message: errorMessage(error) }
    }
  }
  const presetRoles = ['executor', 'reviewer'].filter(role => checks[role].ok)
  if (presetRoles.length > 0) {
    const normalized = Object.fromEntries(presetRoles.map(role => [role, checks[role].selection]))
    await writePresets(ctx, normalized, presetRoles, results)
  }
  let readback = null
  let readError
  try { readback = await snapshot(ctx) } catch (error) { readError = errorMessage(error) }
  return {
    ok: ROLE_IDS.every(role => results[role]?.ok === true),
    results,
    snapshot: readback,
    ...readError === undefined ? {} : { readError },
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', chunk => {
      if (size > MAX_BODY_BYTES) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('request body too large'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (text === '') { resolve({}); return }
      try { resolve(JSON.parse(text)) } catch { reject(new Error('invalid JSON body')) }
    })
    req.on('error', reject)
  })
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(value))
}

async function switchMode(ctx, sessionId, mode) {
  const value = { mode, model: null, applied: false, team: null }
  const agent = ctx.agents.get(sessionId)
  try {
    const selection = selectionForMode(ctx, mode)
    value.model = selection
    if (agent === undefined) return value
    await selectSessionModel(ctx, agent, selection)
    value.applied = true
  } catch (error) {
    value.error = errorMessage(error)
    return value
  }
  if (mode === 'daily') {
    try {
      const teams = ctx.get('agentTeams')
      if (teams !== undefined) {
        if (!teams.isEnabled(agent)) await teams.setEnabled(agent, true)
        value.team = 'enabled'
      }
    } catch (error) {
      value.team = `failed: ${errorMessage(error)}`
    }
  }
  return value
}

export function apply(ctx) {
  reloadModes()
  const dispose = ctx.webServer.register({
    kind: 'prefix',
    path: ROUTE_PREFIX,
    handler: async (req, res) => {
      const pathname = new URL(req.url ?? '/', 'http://dsh.internal').pathname
      const method = pathname.startsWith(`${ROUTE_PREFIX}/`) ? pathname.slice(ROUTE_PREFIX.length + 1) : ''
      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: { message: 'method not allowed' } })
        return
      }
      try {
        if (method === 'snapshot') {
          sendJson(res, 200, { ok: true, value: await snapshot(ctx) })
          return
        }
        if (method === 'save') {
          const body = await readJsonBody(req)
          sendJson(res, 200, { ok: true, value: await commit(ctx, body) })
          return
        }
        if (method === 'mode-get') {
          const body = await readJsonBody(req)
          const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : ''
          sendJson(res, 200, { ok: true, value: { mode: modeOf(sessionId) } })
          return
        }
        if (method === 'mode-set') {
          const body = await readJsonBody(req)
          const sessionId = typeof body?.sessionId === 'string' ? body.sessionId : ''
          if (sessionId === '') throw new Error('缺少 sessionId')
          const switched = setMode(sessionId, body?.mode)
          if (switched.persistError !== undefined) {
            ctx.logger?.warn?.(`role-model-config: 模式状态写入失败：${switched.persistError}`)
          }
          sendJson(res, 200, { ok: true, value: await switchMode(ctx, sessionId, switched.mode) })
          return
        }
        sendJson(res, 404, { ok: false, error: { message: `unknown method: ${method}` } })
      } catch (error) {
        sendJson(res, 200, { ok: false, error: { message: errorMessage(error) } })
      }
    },
  })
  ctx.effect(() => dispose)

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'role-model-config:mode',
    order: 100,
    interpolate: false,
    text: context => {
      const session = context.session
      if (session === undefined || !modeEnabled(ctx, session)) return ''
      return guidanceFor(ctx, session)
    },
  }))

  ctx.on('agent/created', async ({ agent, source }) => {
    try {
      if (source !== 'startup') return
      if (agent.session.header.origin === 'subagent') return
      if (modePreset(ctx, agent.session) === 'glm-orchestrator') return
      if (modeOf(agent.id) !== 'daily') return
      await selectSessionModel(ctx, agent, toSelection(loadDailyModel()))
    } catch (error) {
      ctx.logger?.warn?.(`role-model-config: 无法为新会话应用日常模型：${errorMessage(error)}`)
    }
  })
}
