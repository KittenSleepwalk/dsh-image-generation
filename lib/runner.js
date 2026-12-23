/**
 * 运行时编排：取注册表当前引擎/模型/工作流 → 编译 → 调引擎 → 门禁 → 落盘。
 *
 * 与旧版的区别：不再假设 Qwen + ComfyUI 节点；引擎差异由 adapter 吸收，
 * 模型差异由 workflow IR + profile 吸收。
 */

import { resolveConfig } from './config.js'
import { ensureRegistry, getActive, findWorkflow } from './registry.js'
import { createAdapter } from './engines/index.js'
import { profileForModel } from './workflow/profiles.js'
import { DEFAULT_PARAMS } from './workflow/ir.js'
import { PRESETS, presetFor, sizeFor, align32 } from './presets.js'
import { planOutput, writeSidecar, timestamp } from './files.js'
import { gateImage } from './gate.js'
import { scheduleIdleShutdown } from './server.js'
import { logDebug } from './log.js'
import { CODES, ImagePluginError } from './errors.js'

function randomSeed() {
  return Math.floor(Math.random() * 1_000_000_000_000)
}

function resolveSize(args, defaults, presetName) {
  if (args.width || args.height) {
    const width = align32(args.width || args.height || defaults.width)
    const height = align32(args.height || args.width || defaults.height)
    return { width, height, aspectRatio: args.aspect_ratio || null }
  }
  if (presetName && PRESETS[presetName]) {
    return sizeFor(PRESETS[presetName], args.aspect_ratio || '1:1')
  }
  if (args.aspect_ratio && args.aspect_ratio !== '1:1') {
    return sizeFor({ megapixels: 1 }, args.aspect_ratio)
  }
  return { width: defaults.width, height: defaults.height, aspectRatio: args.aspect_ratio || '1:1' }
}

/**
 * @param {object} options
 * @param {object} options.args generate_image 参数
 * @param {string} options.cwd
 * @param {object} [options.config]
 * @param {AbortSignal} [options.signal]
 * @param {(msg:string)=>void} [options.log]
 */
export async function runWorkflowGeneration(options = {}) {
  const args = options.args || {}
  const cwd = options.cwd || process.cwd()
  const config = options.config || resolveConfig()
  const log = options.log || logDebug
  const prompt = String(args.prompt || '').trim()
  if (!prompt) throw new ImagePluginError(CODES.BAD_ARGS, '缺少 prompt', '写清楚主体/风格/构图/光线')
  if (options.signal && options.signal.aborted) throw new ImagePluginError(CODES.ABORTED, '已取消', '')

  const registry = ensureRegistry({ legacyConfig: config }).registry
  const active = getActive(registry)
  if (!active.engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有绘图引擎', '先调用 image_engine 安装/登记引擎')
  if (!active.model) throw new ImagePluginError(CODES.BAD_ARGS, '引擎下没有模型', '先安装/登记模型')
  const workflow = args.workflowId ? findWorkflow(active.model, args.workflowId) : active.workflow
  if (!workflow) throw new ImagePluginError(CODES.WORKFLOW_INVALID, '当前模型没有工作流', '用 workflow({action:"scaffold"}) 设计并保存')

  const adapter = createAdapter(active.engine, { config, log })
  const profile = profileForModel(active.model, workflow.family)
  const defaults = { ...DEFAULT_PARAMS, ...(profile.defaults || {}) }
  const presetName = args.preset ? presetFor(args.preset).name : null
  const size = resolveSize(args, defaults, presetName)
  const seed = Number.isFinite(Number(args.seed)) ? Number(args.seed) : randomSeed()
  const steps = Number.isFinite(Number(args.steps))
    ? Math.max(1, Math.min(150, Number(args.steps)))
    : presetName && PRESETS[presetName]
      ? PRESETS[presetName].steps
      : defaults.steps

  const params = {
    ...defaults,
    prompt,
    negative_prompt: String(args.negative_prompt || defaults.negative_prompt || ''),
    width: size.width,
    height: size.height,
    steps,
    cfg: Number.isFinite(Number(args.cfg_scale)) ? Number(args.cfg_scale) : defaults.cfg,
    sampler: args.sampler || defaults.sampler,
    scheduler: args.scheduler || defaults.scheduler,
    seed,
    denoise: Number.isFinite(Number(args.denoise)) ? Number(args.denoise) : defaults.denoise,
    batch: 1,
    prefix: `ks-${timestamp()}`,
    timeoutMs: Number.isFinite(Number(args.timeout_ms)) ? Number(args.timeout_ms) : 900000,
    transparent: args.transparent === true || presetName === 'transparent'
  }

  const plan = planOutput({
    outputPath: args.output_path,
    cwd,
    defaultDir: config.outputDir,
    seed
  })

  const startedAt = Date.now()
  const result = await adapter.generate({
    ir: workflow.ir,
    model: active.model,
    params,
    outputFile: plan.file,
    keepComfyOutput: config.keepComfyOutput === true,
    signal: options.signal
  })

  const gate = gateImage(plan.file, {
    width: params.width,
    height: params.height,
    expectAlpha: params.transparent === true
  })
  const durationMs = Date.now() - startedAt
  const sidecarPayload = {
    plugin: 'dsh-image-generation',
    mode: 'workflow',
    engine: { id: active.engine.id, name: active.engine.name, adapter: active.engine.adapter, version: active.engine.version },
    model: { id: active.model.id, name: active.model.name, family: active.model.family, files: active.model.files },
    workflow: { id: workflow.id, name: workflow.name, task: workflow.task, ir: workflow.ir, source: workflow.source },
    prompt: params.prompt,
    negative_prompt: params.negative_prompt,
    params,
    promptId: result.promptId,
    workflowNative: result.workflow,
    validation: result.validation,
    gate,
    durationMs,
    server: result.server
  }
  const sidecar = writeSidecar(plan.file, sidecarPayload)

  scheduleIdleShutdown(adapter.config, { log })

  return {
    request: {
      prompt: params.prompt,
      negative_prompt: params.negative_prompt,
      preset: { name: presetName || 'custom' },
      width: params.width,
      height: params.height,
      steps: params.steps,
      seed: params.seed,
      transparent: params.transparent === true,
      notes: []
    },
    file: plan.file,
    files: [plan.file, sidecar],
    sidecar,
    gate,
    promptId: result.promptId,
    timing: {
      queueMs: result.timing ? result.timing.queueMs || 0 : 0,
      sampleMs: result.timing ? result.timing.sampleMs || 0 : 0,
      totalMs: durationMs
    },
    models: result.models || active.model.files,
    server: result.server,
    workflow: result.workflow,
    validation: result.validation,
    engine: { id: active.engine.id, name: active.engine.name, adapter: active.engine.adapter },
    model: { id: active.model.id, name: active.model.name, family: active.model.family },
    workflowMeta: { id: workflow.id, name: workflow.name, task: workflow.task }
  }
}

/** 兼容旧导出：旧调用方拿到的是同一个工作流运行器。 */
export const runGeneration = runWorkflowGeneration

/**
 * 兼容旧 edit/batch 的导入。新架构不再用这套模型名检查；
 * 保留函数是为了避免旧模块 import 直接失败。
 */
export async function assertComfyReady(client) {
  const info = await client.getJson('/object_info').catch(() => null)
  if (!info) throw new ImagePluginError(CODES.ENGINE_NOT_READY, '引擎未就绪', '先调用 image_engine({action:"start"})')
  return { ok: true, classCount: Object.keys(info).length }
}
