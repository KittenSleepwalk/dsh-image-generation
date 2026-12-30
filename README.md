# dsh-image-generation (KS)

> Version: `0.4.0`


Image generation for DSH. Requires DSH ≥ 0.4.0-rc.1 (`engines.dsh` and `dsh.engines.dsh` both `>=0.4.0-rc.1`);
the settings page uses the 0.4 `--dsw-alias-bg-base` / `--dsw-alias-label-primary` theme tokens.
Starting with 0.3.0 the plugin is engine-agnostic and separates four concerns:

```
generate_image → preflight → engine adapter → workflow IR → engine node graph
                    │            │                 │
                 registry      ComfyUI etc.   designed by the local model
```

- **Engine**: the drawing framework installed by the user. ComfyUI is fully supported; InvokeAI / SwarmUI / Forge are reserved adapter slots.
- **Model**: weights attached to an engine, with `minVramGb` and a role→file map.
- **Workflow**: an engine-neutral IR compiled into the engine's node graph. New models normally mean editing the IR or re-running the scaffold, not rewriting the plugin.

## Install

```powershell
# from the DSH profile: pnpm add link:<this repo>
# or:
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -ProfileDir <profile dir>
```

Requires Node 20+. The plugin never imports `@deepseek-ai/*` host packages, so link installs do not fail on host module resolution.

## First run

`generate_image` always runs `preflight` first. It returns a structured `state` + `options`; the agent asks the user in natural language.

| state | meaning | options |
| --- | --- | --- |
| `empty` | registry is empty | install recommended engine+model / search online / skip |
| `missing` | recorded engine/model/files not found | reinstall current / search latest / skip |
| `hardware_unsupported` | recorded model exceeds VRAM | **registry is cleared**, then install/search/skip |
| `hardware_unknown` | VRAM not readable | try anyway / smaller model / skip |
| `workflow_required` | engine+model exist, no workflow | let the local model design one / skip |
| `invalid_workflow` | IR compile failed | redesign/fix / skip |
| `registry_corrupt` | registry JSON unreadable | rebuild (workflows lost, weights kept) / skip |
| `ready` | generation may proceed | — |

The registry lives at `~/.dsh-image-generation-ks/registry.json` (schema `dsh-image-registry/2`) and is organized as engine → model → workflow. Installation never fabricates a default workflow, so the first generation after install normally returns `workflow_required`.

## Settings page

The plugin registers the same settings view under **Settings → 图像生成 (KS)** and under the plugin detail page's **设置** tab. The page shows the plugin emblem, detected hardware, and a **COMFYUI 服务** panel. The panel starts and stops a plugin-owned ComfyUI process, opens the ComfyUI web UI, and refreshes the service state every two seconds. An externally started ComfyUI is detected and can be opened, but its stop control is disabled because the plugin never terminates an external process.

The **引擎与模型** panel lists registered engines and their models. Selecting a model writes the active engine, model and workflow to the registry; the current model exposes a workflow selector when it has workflows. The fold-out **安装与管理** section searches the catalog and installs a framework and model after explicit confirmation.

- `POST /service/start` returns immediately; the page follows progress through `GET /service/state`.
- `POST /service/stop` shuts down only a process started by the plugin; an external instance returns `409` with a readable explanation.
- Without a registered engine, or with a non-ComfyUI engine, service controls are disabled and the page names the missing step.
- When enabled alongside `vision-generation`, duplicate tool names (such as `generate_image` and `image_engine`) keep the first registration; this plugin skips the duplicates and still registers its settings API. If `vision-generation` already provides all ten tools, the tool set is served by that plugin while this plugin's settings page remains usable. Settings requests report explicit HTTP errors, and the header emblem has an embedded fallback that does not depend on the API route.

## Tools

| tool | purpose |
| --- | --- |
| `generate_image` | preflight + one image through the active engine/model/workflow |
| `image_engine` | install/register/start/status engine & model; `install` requires `confirm:true` |
| `workflow` | `guide / scaffold / validate / save / list / select / delete / nodes` |
| `generate_variants` | batch variants through the same runner |
| `generate_from_brief` | SKILL-driven prompt expansion + generation |
| `compose_prompts` | expand prompts only |
| `read_prompt_skill` | read the bundled illustration-prompt SKILL |
| `plan_prompts` | four style-family prompt groups for subagents |
| `assemble_captions` / `export_ppt` | caption boxes / editable PPTX |

`edit_image` and `image_models` are intentionally not registered in 0.3.0: they are bound to the old ComfyUI node graph and `config.models`.

## Recommended model (2026-12)

For 16 GB VRAM, start with **Z-Image Turbo INT8**: a 6B distilled model, 8 steps, ~5.9 GB UNet + ~5.4 GB text encoder + 0.3 GB VAE. On the test machine (RTX 4070 Ti SUPER 16 GB) a 512×512 image took 6.1 s after the first load. Qwen-Image 2512 is stronger but needs 24 GB+ VRAM, so it is not the 16 GB default.

```powershell
image_engine({ action: "install", frameworkId: "comfyui", modelId: "z-image-turbo-int8", confirm: true })
```

## Workflow IR

Recommended loop for the local model:

1. `workflow({ action: "guide" })` — IR schema, ops, bindings, Z-Image/Qwen/SDXL examples.
2. `workflow({ action: "scaffold" })` — a starting point for the current model (10 nodes for Z-Image, 8 for Qwen, 7 for SDXL).
3. Edit only the necessary parts.
4. `workflow({ action: "validate", ir, online: true })` — offline compile plus `/object_info` checks.
5. `workflow({ action: "save", ir, name })` — write to the registry and make it active.

`model.files` may contain subdirectories (`diffusion_models/x.safetensors`). The compiler passes only the basename to loaders, because engine loaders resolve relative to the models root.

## Configuration

`~/.dsh-image-generation-ks/`:

- `config.json` — engine root, port candidates, defaults, output dir (legacy config is migrated into the registry).
- `registry.json` — engines/models/workflows.
- `runtime.json` — port of the engine process started by the plugin.
- `logs/` — startup logs.

## Limitations

- Only the ComfyUI adapter is complete. Other frameworks are catalog/adapter placeholders (`adapterReady:false`).
- Installation downloads the ComfyUI portable package (~2 GB) plus weights (multi-GB); user confirmation is mandatory.
- Real ComfyUI startup/generation has not been fully regression-tested on this machine; mock e2e and API tests pass. Start with a small 512×512 image after the first real install.
- The floating "Draw" header button was removed; settings is the single UI entry so preflight cannot be bypassed.
- The old edit/layer studio source is not migrated yet.

## License

MIT.
