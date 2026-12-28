# dsh-role-models

DeepSeek Harness (DSH) 插件：在左侧栏提供「角色模型」配置页，并在输入栏提供会话级「编码 / 日常」模式切换。

A DeepSeek Harness plugin that adds a **Role models** settings page and a per-session **Coding / Daily** mode switch.

## Features

- **Role model configuration** — configure four routes independently:
  - **主控 (Main)** — coding-mode main model, stored in `role-coding-model.json`.
  - **日常模型 (Daily)** — model used by daily mode, stored in `role-daily-model.json`.
  - **执行 (Executor)** — the `subagent` execution route in the `adaptive` and `glm-orchestrator` presets.
  - **复核 (Reviewer)** — the `subagent_reviewer` read-only review route in those presets.
- **Per-session mode switch** — switch the current session between daily and coding without opening a new session:
  - Daily applies the configured daily model to the current session and enables Agent Teams collaboration when it is off.
  - Coding applies the configured main model to the current session.
  - Mode switches only append a `model/selection` event to the current session; they do not modify DSH's `agent-default-model` or Magpie's selected agent model.
- **Agent presets** — declares `adaptive` (default), `glm-orchestrator`, `kimi-worker`, and `deepseek-reviewer`.
- **Team collaboration** — overrides `agent-team` with `defaultEnabled: true`, so new root sessions start with Agent Teams enabled.

## Configuration storage

Both role selections are stored under the DSH home directory (`$DSH_HOME`, normally `~/.dsh`):

- `role-coding-model.json` — coding main model (default `magpie-anthropic / group/glm-5.4 / max`).
- `role-daily-model.json` — daily model (default `magpie / auto/deepseek-v4.1-flash / max`).
- `role-mode.json` — session modes (only sessions switched to coding are listed; absence means daily).

The defaults reference model routes available on the author's machine. If your DSH profile uses different provider or model IDs, open **角色模型** in the sidebar and choose from the locally configured providers/models; the choices are validated against the live LLM catalog.

## Requirements

- DSH `0.3.0-rc.5` through `0.4.0-rc.1` (declared in `engines.dsh`).
- At least one LLM provider configured in DSH.
- For the coding multi-role workflow, a model route for each configured executor/reviewer role.

## Install

Install from the DSH plugin market (after listing), or add this package with the DSH plugin manager / `dsh plugin add` using this repository or a release tarball.

After installation, open **插件 → 角色模型** to configure routes; use the **编码 / 日常** control in the composer to switch the current session.

## Notes

- A live session keeps the preset revision it joined. Changing executor or reviewer settings affects newly bound sessions. The coding prompt uses the routes captured when the session was created or its preset was selected. If the plugin loads after that point, it refers to the session's tools without guessing their models.
- When `@local/dsh-glm-orchestrator` already declares a role preset, the plugin uses that declaration. The public preset IDs stay the same. Use one copy of the role settings plugin at a time.
- On a standalone upgrade, use **Load previous settings** if offered. Review the executor and reviewer selections, then save. This leaves the old configuration entries intact.
- A failed model switch keeps the previous session mode. Only root sessions receive mode instructions.
- Changing the daily or coding model updates live root sessions in that mode only if their provider, model, and reasoning effort still match the previous setting. Saving executor or reviewer changes alone leaves session models untouched.
- Uninstalling the bundle removes the page and mode switch; it does not delete the saved JSON files under `$DSH_HOME`.

## 中文说明

- **主控**：编码模式使用，单独保存在 `role-coding-model.json`，不读写 `agent-default-model`，不会被 Magpie 的 DSH agent 模型设置覆盖。
- **日常模型**：日常模式使用，单独保存在 `role-daily-model.json`。
- **执行 / 复核**：写入 `preset-adaptive` 与 `preset-glm-orchestrator` 内 `tool-subagent`、`tool-subagent-reviewer` 的 `agentOptions`，只对新建会话生效。
- **默认值**：主控默认 `magpie-anthropic / group/glm-5.4 / max`，日常默认 `magpie / auto/deepseek-v4.1-flash / max`；若本机没有对应供应商/模型，请在角色模型页改选。
- 通过 `agent.model.select` 选中模型后才切换当前会话模式。选择失败时保留原模式，全局默认模型不变。切回日常时会自动开启团队协作。
- 修改主控或日常模型时，仅同步当前处于对应模式且供应商、模型、推理强度仍与旧配置一致的活跃根会话。只改执行或复核模型时，保留各会话当前的模型选择。
- 日常和编码的协作提示仅适用于根会话，执行器和复核器按各自的角色指令工作。
- 活跃会话沿用绑定时的执行和复核模型。插件中途加载、无法确认当前会话绑定的模型时，提示词仅说明各工具的职责。

### 旧版兼容

- 与 `@local/dsh-glm-orchestrator` 同时启用时，复用旧编排包已提供的角色预设。配置页读取和更新实际启用的预设。请只启用一份角色模型配置插件，避免与 `@local/dsh-role-models` 重复注册页面和服务。
- 单独安装时，插件配置项使用 `dsh-role-models:preset-` 前缀。会话使用的 `adaptive`、`glm-orchestrator`、`kimi-worker`、`deepseek-reviewer` 四个预设 ID 不变。
- 单独升级后，如果配置页检测到旧版保存的执行和复核模型，会显示「载入旧版设置」。点击后核对供应商、模型和推理强度，再点击「保存配置」。载入时不会写入，保存时保留旧配置项。

## License

MIT
