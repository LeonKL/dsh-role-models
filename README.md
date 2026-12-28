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

- Existing sessions keep the agent-preset revision they were created with. Changing executor/reviewer routes affects new sessions; the main and daily models can be switched immediately in the current session.
- Saving a daily or coding model applies it to live root sessions currently in that mode.
- Uninstalling the bundle removes the page and mode switch; it does not delete the saved JSON files under `$DSH_HOME`.

## 中文说明

- **主控**：编码模式使用，单独保存在 `role-coding-model.json`，不读写 `agent-default-model`，不会被 Magpie 的 DSH agent 模型设置覆盖。
- **日常模型**：日常模式使用，单独保存在 `role-daily-model.json`。
- **执行 / 复核**：写入 `preset-adaptive` 与 `preset-glm-orchestrator` 内 `tool-subagent`、`tool-subagent-reviewer` 的 `agentOptions`，只对新建会话生效。
- **默认值**：主控默认 `magpie-anthropic / group/glm-5.4 / max`，日常默认 `magpie / auto/deepseek-v4.1-flash / max`；若本机没有对应供应商/模型，请在角色模型页改选。
- 切换模式时使用 `agent.model.select` 写入当前会话，不会改动全局默认模型；切换日常时如团队协作关闭会自动开启。

## License

MIT
