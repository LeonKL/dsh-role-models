import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const host = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
const name = 'dsh-role-models'

if (manifest.name !== name || manifest.dsh.bundle.patch !== './cordis.patch.yml') throw new Error('Invalid package identity')
if (!patch.includes(`id: '${name}:role-model-config'`) || !patch.includes(`name: '${name}'`)) throw new Error('Invalid bundle patch')
if (!patch.includes('defaultEnabled: true')) throw new Error('agent-team defaultEnabled is missing')
for (const file of ['locale/zh.json', 'locale/en.json']) {
  const locale = JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'))
  if (!locale.meta?.title || !locale.meta?.description) throw new Error(`Incomplete metadata: ${file}`)
}
for (const value of ['group/glm-5.4', 'auto/kimi-k3.2-flash', 'auto/deepseek-v4.1-flash', 'reasoningEffort: \'max\'']) {
  if (!client.includes(value)) throw new Error(`Missing initial role content: ${value}`)
}
if (!host.includes('webServer.register') || !host.includes("ROUTE_PREFIX = '/role-model-config'")) throw new Error('Host HTTP route entry point is incomplete')
for (const preset of ['adaptive', 'glm-orchestrator', 'kimi-worker', 'deepseek-reviewer']) {
  const entryId = `dsh-role-models:preset-${preset}`
  if (patch.split(`- id: '${entryId}'`).length !== 2 || patch.includes(`- id: preset-${preset}`)) {
    throw new Error(`Missing or conflicting preset entry: ${entryId}`)
  }
}
if (!host.includes("const PRESET_IDS = ['adaptive', 'glm-orchestrator']")) throw new Error('Preset list is incomplete')
if (!host.includes("const DAILY_MODEL = { provider: 'magpie', model: 'auto/deepseek-v4.1-flash', reasoningEffort: 'max' }")) throw new Error('Daily model is incomplete')
if (!host.includes('agent.model.select(selection)') || !host.includes('ctx.agents.get(sessionId)')) throw new Error('Mode switch does not select the session model')
if (!host.includes("ctx.on('agent/created'")) throw new Error('New-session model bootstrap is missing')
if (!host.includes('role-daily-model.json') || !host.includes('loadDailyModel') || !host.includes('saveDailyModel')) throw new Error('Daily model selection store is missing')
if (!host.includes('role-coding-model.json') || !host.includes('loadCodingModel') || !host.includes('saveCodingModel')) throw new Error('Coding model selection store is missing')
if (host.includes('agentDefaultModel')) throw new Error('Host still depends on agentDefaultModel')
if (!client.includes('dailyScope') || !client.includes("ROLE_ORDER = ['daily', 'main', 'executor', 'reviewer']")) throw new Error('Daily model selection UI is missing')
if (!client.includes('/role-model-config/${method}') || client.includes('ctx.remote.roleModels') || client.includes('ctx.remote.session.selectModel')) throw new Error('Client HTTP entry point is incomplete')
console.log('Package manifest, patch, metadata, role content, and mode/model entry points validated.')
