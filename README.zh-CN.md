# dsh-image-generation（KS）

> 版本： `0.4.0`


DSH 的图像生成插件。要求 DSH ≥ 0.4.0-rc.1（`engines.dsh` 与 `dsh.engines.dsh` 均为 `>=0.4.0-rc.1`）；
设置页使用 0.4 的 `--dsw-alias-bg-base` / `--dsw-alias-label-primary` 主题变量。
0.3.0 起，插件不再把“ComfyUI + Qwen 节点图”写死在调用链里，而是拆成四层：

```
generate_image  →  预检  →  引擎适配器  →  workflow IR  →  引擎节点图
                     │            │              │
                 注册表/硬件    ComfyUI 等      由本机模型设计/校验/保存
```

- **引擎**：用户安装的绘图框架（当前完整支持 ComfyUI；InvokeAI / SwarmUI / Forge 已预留适配器入口）。
- **模型**：挂在某个引擎下的权重文件，带 `minVramGb` 和 `files` 映射。
- **工作流**：用引擎无关的 IR 描述，插件编译成该引擎的节点图。换模型时优先改 IR 或重新 scaffold，不需要重写插件。

## 安装

仓库根就是包根：

```powershell
# 方式一：直接按路径安装（开发时最直接）
# 在 DSH 的 profile 里执行：pnpm add link:<本目录>

# 方式二：脚本（会在 profile 里建 junction、写依赖、插 cordis entry）
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -ProfileDir <profile目录>
```

安装后重启 DSH。插件只依赖 Node 20+，不 import `@deepseek-ai/*` 宿主包；link 安装不会因为找不到宿主 node_modules 而崩。

## 第一次出图会发生什么

`generate_image` 不是“直接开画”，而是先跑 `preflight`。所有分支都会返回结构化 `state` 和 `options`，由 Agent 用自然语言问用户：

| state | 含义 | 给用户的选项 |
| --- | --- | --- |
| `empty` | 注册表为空 | 安装推荐框架+模型；重新联网检索；跳过本插件 |
| `missing` | 注册表有记录，但按地址找不到引擎/模型/文件 | 按原记录重装；联网换新；跳过 |
| `hardware_unsupported` | 已登记模型超过显存 | **先清空注册表**，再给安装/检索/跳过选项 |
| `hardware_unknown` | 读不到显存 | 仍然尝试；换小模型；跳过 |
| `workflow_required` | 引擎和模型都在，但没有工作流 | 让本机模型设计工作流；跳过 |
| `invalid_workflow` | IR 编译失败 | 重新设计/修复；跳过 |
| `registry_corrupt` | 注册表 JSON 损坏 | 重建（会丢工作流记录，权重仍在）；跳过 |
| `ready` | 可以出图 | 直接生成 |

### 注册表

默认位置：`~/.dsh-image-generation-ks/registry.json`。

```jsonc
{
  "schema": "dsh-image-registry/2",
  "active": { "engineId": "comfyui-local", "modelId": "z-image-turbo-int8", "workflowId": "wf-..." },
  "engines": [
    {
      "id": "comfyui-local",
      "name": "ComfyUI（本地）",
      "adapter": "comfyui",
      "root": "~/.dsh-image-generation-ks/engines/comfyui",
      "endpoint": "http://127.0.0.1:8188",
      "models": [
        {
          "id": "z-image-turbo-int8",
          "name": "Z-Image Turbo INT8",
          "family": "z-image",
          "minVramGb": 12,
          "files": {
            "unet": "split_files/diffusion_models/z_image_turbo_int8_convrot.safetensors",
            "clip": "split_files/text_encoders/qwen_3_4b_fp8_mixed.safetensors",
            "vae": "split_files/vae/ae.safetensors"
          },
          "workflows": [
            { "id": "wf-...", "name": "默认文生图", "task": "t2i", "ir": { ... } }
          ]
        }
      ]
    }
  ]
}
```

安装/登记由 `image_engine` 工具完成；**安装不会伪造默认工作流**，所以装完第一次出图会先得到 `workflow_required`。

## 设置页

插件在 **设置 → 图像生成 (KS)** 和插件详情页的 **设置** 标签下注册同一个设置视图。页面显示插件徽记、检测到的硬件，以及 **COMFYUI 服务** 面板：启动或关闭由本插件拉起的 ComfyUI 进程，打开 ComfyUI 网页界面，并每两秒刷新服务状态。外部启动的 ComfyUI 会被识别并允许打开网页，但关闭按钮保持禁用，插件不会终止外部进程。

**引擎与模型** 面板列出已登记的引擎及其模型。选择模型会把当前引擎、模型和工作流写回注册表；当前模型存在工作流时会显示工作流选择器。折叠的 **安装与管理** 区域负责检索目录，并在用户确认后安装框架和模型。

- `POST /service/start` 立即返回，页面通过 `GET /service/state` 跟踪启动进度。
- `POST /service/stop` 只关闭本插件启动的进程；外部实例返回 `409` 与可读的说明。
- 尚未登记引擎，或当前引擎不是 ComfyUI 时，服务控制禁用，页面说明缺少的步骤。
- 与 `vision-generation` 同时启用时，同名工具（如 `generate_image`、`image_engine`）保留先注册者；本插件跳过重复项，并继续注册设置页接口。如果 `vision-generation` 已经提供全部十个工具，工具集由它提供，本插件的设置页仍可正常使用。设置页的系统请求失败时显示明确的 HTTP 错误，个人徽记另有内嵌兜底图，不依赖接口加载是否成功。

## 工具

| 工具 | 作用 |
| --- | --- |
| `generate_image` | 出单张图；先预检，再走当前引擎/模型/工作流 |
| `image_engine` | 引擎/模型的安装、登记、启停、状态；`action=install` 需要 `confirm:true` |
| `workflow` | 工作流 IR 的 `guide / scaffold / validate / save / list / select / delete / nodes` |
| `generate_variants` | 多方案批量出图（同一条运行链，串行） |
| `generate_from_brief` | 按内置配图 SKILL 一步生成多组提示词并出图 |
| `compose_prompts` | 只展开提示词，不出图 |
| `read_prompt_skill` | 读内置《配图提示词生成 SKILL》全文与摘要 |
| `plan_prompts` | 按 SKILL 生成 4 组不同分类的提示词，交给子智能体并行出图 |
| `assemble_captions` / `export_ppt` | 给底案图加文字框，导出可编辑 PPTX |

`edit_image`、`image_models` 在 0.3.0 暂时不注册：它们绑定旧 ComfyUI 节点和旧 config.models，保留源码只为迁移参考。

## 当前推荐模型（2026-12）

16GB 显存优先 **Z-Image Turbo INT8**：6B 蒸馏模型、8 步出图，权重约 5.9GB，文本编码器约 5.4GB，VAE 约 0.3GB。本机 RTX 4070 Ti SUPER 实测 512×512 单张 6.1 秒（含模型首次加载后的热启动）。Qwen-Image 2512 质量更高但 24GB 起，16GB 卡不建议默认装。

```powershell
# 安装 ComfyUI + 推荐模型（需要用户确认下载）
image_engine({ action: "install", frameworkId: "comfyui", modelId: "z-image-turbo-int8", confirm: true })
```

## 工作流 IR（本机模型怎么设计）

推荐让模型按这个顺序做：

1. `workflow({ action: "guide" })`：看 IR schema、算子、参数绑定、Qwen/SDXL 示例。
2. `workflow({ action: "scaffold" })`：拿当前模型的起点（Z-Image 出 10 节点，SDXL 出 7 节点）。
3. 只改必要部分：`params`、节点 `inputs`、增删算子。
4. `workflow({ action: "validate", ir, online: true })`：离线编译 + 引擎侧 `/object_info` 校验。
5. `workflow({ action: "save", ir, name })`：写入注册表并设为当前工作流。

最小 IR 结构：

```jsonc
{
  "schema": "dsh-workflow-ir/1",
  "task": "t2i",
  "family": "qwen-image",
  "params": { "width": 1024, "height": 1024, "steps": 40, "cfg": 1, "sampler": "euler", "scheduler": "simple", "seed": 0 },
  "nodes": [
    { "id": "model", "op": "model.load", "inputs": { "unet": "$model.files.unet", "clip": "$model.files.clip", "vae": "$model.files.vae" } },
    { "id": "positive", "op": "text.encode", "inputs": { "clip": "$ref:model.clip", "text": "$params.prompt" } },
    { "id": "negative", "op": "text.encode", "inputs": { "clip": "$ref:model.clip", "text": "$params.negative_prompt" } },
    { "id": "latent", "op": "latent.empty", "inputs": { "width": "$params.width", "height": "$params.height", "batch": 1 } },
    { "id": "sample", "op": "sample", "inputs": { "model": "$ref:model.unet", "positive": "$ref:positive", "negative": "$ref:negative", "latent": "$ref:latent", "steps": "$params.steps", "cfg": "$params.cfg", "sampler": "$params.sampler", "scheduler": "$params.scheduler", "seed": "$params.seed", "denoise": 1 } },
    { "id": "decode", "op": "vae.decode", "inputs": { "vae": "$ref:model.vae", "samples": "$ref:sample" } },
    { "id": "save", "op": "save", "inputs": { "images": "$ref:decode", "prefix": "$params.prefix" } }
  ]
}
```

插件负责：按 `op` 选节点类、把 `$model` / `$params` / `$ref` 解析成实际值、把 `model.files` 的目录部分剥掉（引擎的 loader 只认 models 根下的文件名）。

## 配置

默认目录 `~/.dsh-image-generation-ks/`：

- `config.json`：引擎目录、端口候选、默认档位、输出目录等（旧版 config 仍可读，会迁移进注册表）。
- `registry.json`：引擎/模型/工作流注册表。
- `runtime.json`：插件自己拉起的引擎端口，用于下次复用。
- `logs/`：启动日志。

关键配置：

```jsonc
{
  "comfy": {
    "root": "~/.dsh-image-generation-ks/engines/comfyui",
    "portCandidates": [8188, 8189, 8190, 8191, 8288, 8388],
    "idleShutdownMs": 900000
  },
  "defaults": { "preset": "standard", "steps": 40, "cfgScale": 1, "aspectRatio": "1:1" },
  "outputDir": ""
}
```

## 限制与已知问题

- **只有 ComfyUI 适配器完整可用**；InvokeAI / SwarmUI / Forge 的适配器是占位，`adapterReady:false`，安装前会提示。
- 安装需要下载 ComfyUI 便携包（约 2 GB）和模型权重（数 GB 到数十 GB），必须由用户确认；工具不会静默下载。
- 真实 ComfyUI 启动/出图尚未在本机做完整回归（离线 mock 与 API 已通过）；首次真实安装后建议先跑一张 512×512 小图。
- 设置页只保留“图像生成 (KS)”分区；顶部“画图”浮动按钮已移除，避免绕过预检直接开画。
- 旧 `edit_image` / `image_models` / 分层编辑器源码尚未迁移到新引擎层。

## 许可

MIT。
