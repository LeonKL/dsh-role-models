window.__ModuleLoader__.load({
  id: 'dsh-role-models',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useState } = React
    const PACKAGE = 'dsh-role-models'
    const PANEL_ID = `${PACKAGE}:role-models`
    const NS = 'role-model-config'
    const ROLE_ORDER = ['daily', 'main', 'executor', 'reviewer']
    const initialRoles = {
      main: { provider: 'magpie-anthropic', model: 'group/glm-5.4', reasoningEffort: 'max' },
      daily: { provider: 'magpie', model: 'auto/deepseek-v4.1-flash', reasoningEffort: 'max' },
      executor: { provider: 'magpie', model: 'auto/kimi-k3.2-flash', reasoningEffort: 'max' },
      reviewer: { provider: 'magpie', model: 'auto/deepseek-v4.1-flash', reasoningEffort: 'max' },
    }
    const dictionaries = {
      zh: {
        panel: '角色模型', title: '角色模型配置',
        intro: '管理主控、执行、复核与日常模型。主控与日常模型各自独立存储，不写 DSH 的 agent-default-model。选项仅来自本机已配置的供应商和模型。',
        back: '返回会话', reload: '重新读取', save: '保存配置', saving: '正在保存…', loading: '正在读取 DSH 配置…',
        main: '主控', daily: '日常模型', executor: '执行', reviewer: '复核',
        mainScope: '编码模式的主控模型；独立存储，切换编码时当前会话立即应用，不会被 Magpie 的 agent 模型设置覆盖。',
        dailyScope: '日常模式下切换当前会话时使用的模型；独立于编码主控，不会修改编码主控模型。',
        executorScope: 'adaptive 与 glm-orchestrator 新会话中的 subagent 执行路由；已有会话不变。',
        reviewerScope: 'adaptive 与 glm-orchestrator 新会话中的 subagent_reviewer 只读复核路由；已有会话不变。',
        provider: '供应商', model: '模型', effort: '推理强度', defaultEffort: '模型默认',
        saved: '配置已保存。主控与日常模型各自独立存储，用于模式切换；执行与复核写入 adaptive 与 glm-orchestrator，对新会话生效。',
        partial: '部分配置未保存。以下为各角色的实际写入结果，可修正后重试。',
        savedRow: '已保存', failedRow: '未保存', failure: '读取失败', saveFailed: '保存请求失败',
        noModels: '该供应商没有可用模型', providerFailure: '部分供应商读取失败',
        unsaved: '有未保存的修改',
        legacyNotice: '发现旧版的执行和复核模型设置。载入后请核对，点击「保存配置」后生效。',
        loadLegacy: '载入旧版设置',
        discardConfirm: '有未保存的修改，确定丢弃吗？',
        readbackFailed: '配置写入后重新读取失败',
        modeCoding: '编码',
        modeDaily: '日常',
        modeCodingHint: '切换到编码主控，由执行器实现，复核器独立检查',
        modeDailyHint: '日常：当前会话切到日常模型，并开启团体协作',
        modeSwitchFailed: '模式切换失败',
        teamEnableFailed: '模型已切换，但开启团体协作失败：',
      },
      en: {
        panel: 'Role models', title: 'Role model configuration',
        intro: 'Manage main, executor, reviewer, and daily models. The main and daily models are stored separately and do not write DSH agent-default-model. Only locally configured providers and models are listed.',
        back: 'Back to conversation', reload: 'Reload', save: 'Save configuration', saving: 'Saving…', loading: 'Reading DSH configuration…',
        main: 'Main', daily: 'Daily model', executor: 'Executor', reviewer: 'Reviewer',
        mainScope: 'The coding-mode main model; stored separately, applied to the current session when switching to coding, and not overwritten by Magpie agent model settings.',
        dailyScope: 'Model used when switching this session to daily mode; independent of the coding main model.',
        executorScope: 'The subagent execution route in new adaptive and glm-orchestrator sessions; existing sessions are unchanged.',
        reviewerScope: 'The read-only subagent_reviewer route in new adaptive and glm-orchestrator sessions; existing sessions are unchanged.',
        provider: 'Provider', model: 'Model', effort: 'Reasoning effort', defaultEffort: 'Model default',
        saved: 'Saved. Main and daily models are stored separately and drive mode switching; executor and reviewer are written to adaptive and glm-orchestrator for new sessions.',
        partial: 'Some settings were not saved. Review each role’s write result, adjust, and retry.',
        savedRow: 'Saved', failedRow: 'Not saved', failure: 'Load failed', saveFailed: 'Save request failed',
        noModels: 'No models are available for this provider', providerFailure: 'Some providers could not be read',
        unsaved: 'You have unsaved changes',
        legacyNotice: 'Previous executor and reviewer settings are available. Load and check them, then save to apply.',
        loadLegacy: 'Load previous settings',
        discardConfirm: 'Discard your unsaved changes?',
        readbackFailed: 'The configuration was written, but reading it back failed',
        modeCoding: 'Code',
        modeDaily: 'Daily',
        modeCodingHint: 'Switch to the coding lead with an executor and an independent reviewer',
        modeDailyHint: 'Daily: switch this session to the daily model and enable team collaboration',
        modeSwitchFailed: 'Mode switch failed',
        teamEnableFailed: 'The model was switched, but enabling team collaboration failed: ',
      },
    }

    function PanelIcon({ size = 20 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M8 7.5 16 7.5M8 7.5l5 9M16 7.5l-5 9', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }),
        h('circle', { cx: 6, cy: 6, r: 3, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('circle', { cx: 18, cy: 6, r: 3, stroke: 'currentColor', strokeWidth: 1.5 }),
        h('circle', { cx: 12, cy: 18, r: 3, stroke: 'currentColor', strokeWidth: 1.5 }))
    }

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    async function rpc(method, payload) {
      let response
      try {
        response = await fetch(`/role-model-config/${method}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload ?? {}),
        })
      } catch (error) {
        throw new Error(`无法连接角色模型服务：${messageOf(error)}`)
      }
      if (!response.ok) throw new Error(`角色模型服务返回 HTTP ${response.status}`)
      const data = await response.json()
      if (!data || data.ok !== true) throw new Error(data?.error?.message ?? '角色模型服务返回了无法识别的响应')
      return data.value
    }

    function RoleCard({ role, value, groups, disabled, onChange, t }) {
      const currentGroup = groups.find(group => group.id === value.provider)
      const providerGroups = currentGroup === undefined && value.provider !== ''
        ? [...groups, { id: value.provider, name: value.provider, models: [{ id: value.model, name: value.model, reasoningEfforts: [] }] }]
        : groups
      const models = currentGroup?.models ?? [{ id: value.model, name: value.model, reasoningEfforts: [] }]
      const currentModel = models.find(model => model.id === value.model)
      const efforts = currentModel?.reasoningEfforts ?? []
      const effortOptions = efforts.length === 0 && value.reasoningEffort !== ''
        ? [{ id: value.reasoningEffort, name: value.reasoningEffort }]
        : efforts
      const selectProvider = event => {
        const group = groups.find(candidate => candidate.id === event.target.value)
        const model = group?.models[0]
        if (group === undefined || model === undefined) return
        onChange(role, {
          provider: group.id,
          model: model.id,
          reasoningEffort: model.defaultReasoningEffort ?? model.reasoningEfforts[0]?.id ?? '',
        })
      }
      const selectModel = event => {
        const model = models.find(candidate => candidate.id === event.target.value)
        if (model === undefined) return
        onChange(role, {
          ...value,
          model: model.id,
          reasoningEffort: model.defaultReasoningEffort ?? model.reasoningEfforts[0]?.id ?? '',
        })
      }
      return h('section', { className: 'dsh-role-card', 'aria-labelledby': `dsh-role-${role}` },
        h('div', { className: 'dsh-role-heading' },
          h('span', { className: `dsh-role-mark dsh-role-mark-${role}`, 'aria-hidden': true }),
          h('div', null,
            h('h2', { id: `dsh-role-${role}` }, t(role)),
            h('p', null, t(`${role}Scope`)))),
        h('div', { className: 'dsh-role-fields' },
          h('label', null,
            h('span', null, t('provider')),
            h('select', { value: value.provider, disabled, onChange: selectProvider, 'aria-label': `${t(role)} ${t('provider')}` },
              providerGroups.map(group => h('option', { key: group.id, value: group.id }, group.name)))),
          h('label', null,
            h('span', null, t('model')),
            h('select', { value: value.model, disabled: disabled || models.length === 0, onChange: selectModel, 'aria-label': `${t(role)} ${t('model')}` },
              models.length === 0
                ? h('option', { value: value.model }, t('noModels'))
                : models.map(model => h('option', { key: model.id, value: model.id }, `${model.name} (${model.id})`)))),
          h('label', null,
            h('span', null, t('effort')),
            h('select', {
              value: value.reasoningEffort, disabled: disabled || effortOptions.length === 0,
              onChange: event => onChange(role, { ...value, reasoningEffort: event.target.value }),
              'aria-label': `${t(role)} ${t('effort')}`,
            }, h('option', { value: '' }, t('defaultEffort')),
            effortOptions.map(effort => h('option', { key: effort.id, value: effort.id }, effort.name))))))
    }

    const styles = `
      .dsh-role-model-config { box-sizing: border-box; height: 100%; overflow: auto; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 22px; }
      .dsh-role-model-config * { box-sizing: border-box; }
      .dsh-role-content { width: min(920px, 100%); margin: 0 auto; padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) 32px 48px; }
      .dsh-role-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 24px; }
      .dsh-role-header h1 { margin: 0; font-size: 20px; font-weight: 500; line-height: 28px; }
      .dsh-role-header p { max-width: 640px; margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
      .dsh-role-actions { display: flex; flex: none; gap: 8px; }
      .dsh-role-button { min-height: 32px; padding: 4px 12px; border: 0; border-radius: var(--dsw-radius-md); background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer; font: inherit; font-size: 13px; }
      .dsh-role-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-role-button:disabled { cursor: not-allowed; opacity: 0.4; }
      .dsh-role-button-primary { background: var(--dsw-alias-button-primary-fill); color: var(--dsw-alias-label-primary-foreground); }
      .dsh-role-button-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
      .dsh-role-list { display: flex; flex-direction: column; gap: 12px; }
      .dsh-role-card { padding: 18px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-module-platform); }
      .dsh-role-heading { display: flex; align-items: flex-start; gap: 10px; }
      .dsh-role-heading h2 { margin: 0; font-size: 15px; font-weight: 500; line-height: 22px; }
      .dsh-role-heading p { margin: 3px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
      .dsh-role-mark { flex: none; width: 9px; height: 9px; margin-top: 7px; border-radius: 50%; background: var(--dsw-alias-label-caption); }
      .dsh-role-mark-main { background: var(--dsw-alias-state-success-primary); }
      .dsh-role-fields { display: grid; grid-template-columns: minmax(150px, 0.8fr) minmax(240px, 1.6fr) minmax(130px, 0.6fr); gap: 12px; margin-top: 16px; }
      .dsh-role-fields label { display: flex; min-width: 0; flex-direction: column; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
      .dsh-role-fields select { width: 100%; min-width: 0; height: 34px; padding: 0 30px 0 10px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); outline: none; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; text-overflow: ellipsis; }
      .dsh-role-fields select:focus-visible { border-color: var(--dsw-alias-button-primary-fill); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-button-primary-fill) 18%, transparent); }
      .dsh-role-fields select:disabled { color: var(--dsw-alias-label-tertiary); cursor: not-allowed; }
      .dsh-role-notice { margin: 0 0 16px; padding: 11px 13px; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; overflow-wrap: anywhere; }
      .dsh-role-notice[data-kind='success'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); color: var(--dsw-alias-label-primary); }
      .dsh-role-notice[data-kind='error'] { background: var(--dsw-alias-interactive-bg-hover-danger); color: var(--dsw-alias-label-primary); }
      .dsh-role-notice p { margin: 0; }
      .dsh-role-result { margin: 8px 0 0; padding: 0; list-style: none; }
      .dsh-role-result li { display: flex; gap: 8px; margin-top: 4px; }
      .dsh-role-result strong { flex: none; color: var(--dsw-alias-label-primary); font-weight: 500; }
      .dsh-role-result span { min-width: 0; }
      .dsh-role-footer { display: flex; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 20px; }
      .dsh-role-dirty { margin-right: auto; color: var(--dsw-alias-label-tertiary); font-size: 12px; }
      @media (max-width: 760px) {
        .dsh-role-content { padding-inline: 20px; }
        .dsh-role-header { flex-direction: column; }
        .dsh-role-fields { grid-template-columns: 1fr; }
        .dsh-role-actions { width: 100%; }
      }
    `

    function RoleModelPage() {
      const [roles, setRoles] = useState(initialRoles)
      const [baselineRoles, setBaselineRoles] = useState(initialRoles)
      const [legacyRoles, setLegacyRoles] = useState(null)
      const [groups, setGroups] = useState([])
      const [failures, setFailures] = useState([])
      const [status, setStatus] = useState('loading')
      const [error, setError] = useState('')
      const [errorKind, setErrorKind] = useState('load')
      const [dirty, setDirty] = useState(false)
      const [result, setResult] = useState(null)
      const [revision, setRevision] = useState(0)
      const locale = React.useContext(LocaleContext)
      const translate = useCallback((key) => locale(key), [locale])

      useEffect(() => {
        let active = true
        setStatus('loading')
        setError('')
        setErrorKind('load')
        rpc('snapshot', {}).then(snapshot => {
          if (!active) return
          setRoles(snapshot.roles)
          setBaselineRoles(snapshot.roles)
          setLegacyRoles(snapshot.legacyRoles ?? null)
          setGroups(snapshot.groups)
          setFailures(snapshot.failures)
          setDirty(false)
          setResult(null)
          setStatus('ready')
        }).catch(reason => {
          if (!active) return
          setError(messageOf(reason))
          setStatus('error')
        })
        return () => { active = false }
      }, [revision])

      const changeRoles = changes => {
        const updated = { ...roles, ...changes }
        setRoles(updated)
        setDirty(JSON.stringify(updated) !== JSON.stringify(baselineRoles))
        setResult(null)
      }
      const save = async () => {
        setStatus('saving')
        setError('')
        setErrorKind('save')
        try {
          const next = await rpc('save', roles)
          setResult(next)
          if (next.snapshot !== null) {
            setGroups(next.snapshot.groups)
            setFailures(next.snapshot.failures)
            setBaselineRoles(next.snapshot.roles)
            setLegacyRoles(next.snapshot.legacyRoles ?? null)
          }
          if (next.ok) {
            if (next.snapshot !== null) setRoles(next.snapshot.roles)
            else setBaselineRoles(roles)
            setDirty(false)
          } else if (next.snapshot !== null) {
            setDirty(JSON.stringify(roles) !== JSON.stringify(next.snapshot.roles))
          }
          setStatus('ready')
        } catch (reason) {
          setError(messageOf(reason))
          setStatus('error')
        }
      }
      const busy = status === 'loading' || status === 'saving'
      const confirmDiscard = () => !dirty || window.confirm(translate('discardConfirm'))
      return h('main', { className: 'dsh-role-model-config' },
        h('style', null, styles),
        h('div', { className: 'dsh-role-content' },
          h('header', { className: 'dsh-role-header' },
            h('div', null, h('h1', null, translate('title')), h('p', null, translate('intro'))),
            h('div', { className: 'dsh-role-actions' },
              h('button', { type: 'button', className: 'dsh-role-button', onClick: () => { if (confirmDiscard()) ctx.layout.selectPanel(null) } }, translate('back')),
              h('button', { type: 'button', className: 'dsh-role-button', disabled: busy, onClick: () => { if (confirmDiscard()) setRevision(value => value + 1) } }, translate('reload')))),
          error !== '' && h('div', { className: 'dsh-role-notice', 'data-kind': 'error', role: 'alert' },
            h('strong', null, errorKind === 'load' ? translate('failure') : translate('saveFailed')), ` ${error}`),
          legacyRoles && !dirty && status === 'ready' && h('div', { className: 'dsh-role-notice' },
            translate('legacyNotice'), ' ',
            h('button', { type: 'button', className: 'dsh-role-button', onClick: () => changeRoles(legacyRoles) }, translate('loadLegacy'))),
          failures.length > 0 && h('div', { className: 'dsh-role-notice', 'data-kind': 'error' },
            h('p', null, translate('providerFailure')),
            h('ul', { className: 'dsh-role-result' }, failures.map(failure => h('li', { key: failure.id }, h('strong', null, failure.name), h('span', null, failure.message))))),
          result !== null && h('div', { className: 'dsh-role-notice', 'data-kind': result.ok ? 'success' : 'error', 'aria-live': 'polite' },
            h('p', null, result.ok ? translate('saved') : translate('partial')),
            result.readError !== undefined && h('p', null, `${translate('readbackFailed')}：${result.readError}`),
            !result.ok && h('ul', { className: 'dsh-role-result' }, ROLE_ORDER.map(role => {
              const row = result.results[role]
              return h('li', { key: role }, h('strong', null, translate(role)), h('span', null, row.ok ? translate('savedRow') : `${translate('failedRow')}：${row.message}`))
            }))),
          status === 'loading' && h('p', { className: 'dsh-role-notice' }, translate('loading')),
          (groups.length > 0 || status === 'loading') && h('div', { className: 'dsh-role-list' }, ROLE_ORDER.map(role => h(RoleCard, {
            key: role, role, value: roles[role], groups, disabled: busy || groups.length === 0,
            onChange: (key, value) => changeRoles({ [key]: value }), t: translate,
          }))),
          h('footer', { className: 'dsh-role-footer' },
            dirty && h('span', { className: 'dsh-role-dirty' }, translate('unsaved')),
            h('button', { type: 'button', className: 'dsh-role-button dsh-role-button-primary', disabled: busy || !dirty || groups.length === 0, onClick: () => { void save() } },
              status === 'saving' ? translate('saving') : translate('save')))))
    }

    const modeStyles = `
      .dsh-role-mode { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.25)); border-radius: 8px; }
      .dsh-role-mode-button { border: 0; background: transparent; color: var(--dsw-alias-label-secondary, #8b8b8b); font: inherit; font-size: 12px; line-height: 18px; padding: 2px 8px; border-radius: 6px; cursor: pointer; white-space: nowrap; }
      .dsh-role-mode-button.is-active { background: var(--dsw-alias-interactive-bg-active, rgba(127,127,127,.16)); color: var(--dsw-alias-label-primary, #e6e6e6); font-weight: 500; }
      .dsh-role-mode-button:disabled { opacity: .6; cursor: default; }
      .dsh-role-mode-notice { color: var(--dsw-alias-label-secondary, #8b8b8b); font-size: 12px; line-height: 18px; margin-left: 4px; }
    `

    function ModeSwitch({ sessionId, useSessions, t }) {
      const preset = useSessions(sessions => sessions.byId[sessionId]?.projectionValues?.agentPreset ?? '')
      const enabled = preset !== 'glm-orchestrator'
      const [mode, setModeState] = useState('daily')
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState('')

      useEffect(() => {
        if (!enabled) return undefined
        let active = true
        rpc('mode-get', { sessionId }).then(result => {
          if (active) setModeState(result?.mode === 'coding' ? 'coding' : 'daily')
        }).catch(error => {
          if (active) setNotice(messageOf(error))
        })
        return () => { active = false }
      }, [sessionId, enabled])

      const choose = async (target) => {
        if (busy) return
        setBusy(true)
        setNotice('')
        try {
          const result = await rpc('mode-set', { sessionId, mode: target })
          setModeState(result?.mode === 'coding' ? 'coding' : 'daily')
          if (result?.applied === false) setNotice(result.error ?? t('modeSwitchFailed'))
          else if (typeof result?.team === 'string' && result.team.startsWith('failed')) {
            setNotice(`${t('teamEnableFailed')}${result.team.slice('failed: '.length)}`)
          }
        } catch (error) {
          setNotice(messageOf(error))
        } finally {
          setBusy(false)
        }
      }

      if (!enabled) return null
      const coding = mode === 'coding'
      const daily = !coding
      return h('div', { className: 'dsh-role-mode' },
        h('style', null, modeStyles),
        h('button', { type: 'button', className: 'dsh-role-mode-button' + (coding ? ' is-active' : ''), 'aria-pressed': coding, disabled: busy, title: t('modeCodingHint'), onClick: () => { void choose('coding') } }, t('modeCoding')),
        h('button', { type: 'button', className: 'dsh-role-mode-button' + (daily ? ' is-active' : ''), 'aria-pressed': daily, disabled: busy, title: t('modeDailyHint'), onClick: () => { void choose('daily') } }, t('modeDaily')),
        notice !== '' && h('span', { className: 'dsh-role-mode-notice', role: 'alert' }, notice))
    }

    let ctx
    const LocaleContext = React.createContext(key => dictionaries.zh[key] ?? key)

    return {
      inject: ['slots', 'layout', 'locale'],
      apply(context) {
        ctx = context
        ctx.effect(() => ctx.locale.register(NS, dictionaries), `${PACKAGE}: dictionaries`)
        const translate = ctx.locale.bind(NS)
        function LocalizedPage() {
          const [, setLocaleRevision] = useState(0)
          useEffect(() => ctx.locale.subscribe(() => setLocaleRevision(value => value + 1)), [])
          return h(LocaleContext.Provider, { value: translate }, h(RoleModelPage))
        }
        ctx.slots.inject('main', function* () {
          yield ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, LocalizedPage)
          yield () => {
            if (ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) ctx.layout.selectPanel(null)
          }
        })
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 20, label: () => translate('panel'), locale: NS,
        }, PanelIcon))
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'role-mode-switch', order: 5, locale: NS,
        }, ModeSwitch))
      },
    }
  },
})
