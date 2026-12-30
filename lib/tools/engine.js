/**
 * 引擎与注册表工具：联网检索、安装、选择、启动、探测。
 *
 * 工具本身不判断“该不该画”，只回答“有什么/装什么/选什么”。
 * 真正的前置判断在 generate_image → preflight。
 */

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'

import { resolveConfig } from '../config.js'
import { logDebug } from '../log.js'
import { CODES, ImagePluginError } from '../errors.js'
import {
  ensureRegistry,
  getActive,
  findEngine,
  findModel,
  mutateRegistry,
  normalizeEngine,
  normalizeModel,
  setActive,
  clearRegistry,
  removeEngine,
  registrySummary
} from '../registry.js'
import { FRAMEWORKS, MODELS, searchCatalog, searchModels, searchFrameworks } from '../catalog.js'
import { installComfyUI, installModelFiles, defaultEngineRoot } from '../installer.js'
import { createAdapter, probeEngine, adapterReady } from '../engines/index.js'
import { resolveComfyLayout } from '../engines/comfyui.js'
import { probeHardware } from '../hardware.js'

export const ENGINE_TOOL_NAME = 'image_engine'

export const ENGINE_TOOL_DESCRIPTION = [
  '管理绘图引擎（框架）与模型：查看注册表、联网检索最新框架/模型、下载安装、切换当前引擎/模型/工作流、启动引擎。',
  '',
  '典型调用：',
  '  1. 用户第一次使用或注册表为空：image_engine({ action: "search" }) 看候选；',
  '  2. 向用户确认后：image_engine({ action: "install", frameworkId: "comfyui", modelId: "qwen-image-2.1-int8", confirm: true })；',
  '  3. 安装完成只登记引擎/模型；工作流由本机模型用 workflow 工具按 scaffold 设计、校验后保存；',
  '  4. 切换：image_engine({ action: "select", engineId, modelId, workflowId })。',
  '',
  '注意：install 会下载数 GB 文件，必须先得到用户明确同意（confirm: true）。',
  '当前只有 ComfyUI 适配器完整可用；InvokeAI/SwarmUI/Forge 只是目录条目，选中会明确提示未实现。'
].join('\n')

export const ENGINE_PARAMETERS_SCHEMA = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['status', 'search', 'install', 'install_model', 'select', 'probe', 'start', 'open', 'clear', 'remove'],
      description: 'status=看当前注册表；search=联网检索；install=下载框架+模型；install_model=只装模型；select=切换；probe=探测引擎；start=启动；open=打开引擎界面；clear=清空注册表；remove=移除引擎'
    },
    query: { type: 'string', description: 'search 的关键词；空则列出内置候选' },
    family: { type: 'string', description: 'search 的模型家族过滤，如 qwen-image / sdxl / sd15 / flux' },
    limit: { type: 'integer', description: 'search 返回条数，默认 10' },
    frameworkId: { type: 'string', description: 'install 的框架 id；默认 comfyui' },
    modelId: { type: 'string', description: 'install/select 的模型 id' },
    engineId: { type: 'string', description: 'select/probe/start/open/remove 的引擎 id；默认当前引擎' },
    workflowId: { type: 'string', description: 'select 的工作流 id；默认该模型第一个' },
    root: { type: 'string', description: 'install 的引擎根目录；默认 ~/.dsh-image-generation-ks/engines/comfyui' },
    force: { type: 'boolean', description: 'install 时强制覆盖已有目录/重新下载' },
    skipDownload: { type: 'boolean', description: 'install 只登记已有文件，不下载（用于手工装好的引擎）' },
    confirm: { type: 'boolean', description: '下载安装必须为 true，表示用户已明确同意' },
    online: { type: 'boolean', description: '是否联网检索，默认 true' },
    includeIr: { type: 'boolean', description: 'status 时是否返回完整工作流 IR，默认 false' }
  },
  required: ['action'],
  additionalProperties: false
}

function findFramework(frameworkId) {
  const id = String(frameworkId || 'comfyui').trim()
  return FRAMEWORKS.find((item) => item.id === id) || FRAMEWORKS.find((item) => item.adapter === id) || null
}

function findModelEntry(modelId) {
  const id = String(modelId || '').trim()
  if (!id) return null
  return MODELS.find((item) => item.id === id) || null
}

function engineView(engine, includeIr) {
  return {
    id: engine.id,
    name: engine.name,
    adapter: engine.adapter,
    adapterReady: adapterReady(engine),
    root: engine.root,
    endpoint: engine.endpoint,
    version: engine.version,
    status: engine.status,
    models: (engine.models || []).map((model) => ({
      id: model.id,
      name: model.name,
      family: model.family,
      files: model.files,
      minVramGb: model.minVramGb,
      status: model.status,
      workflows: (model.workflows || []).map((workflow) => {
        const view = {
          id: workflow.id,
          name: workflow.name,
          task: workflow.task,
          status: workflow.status
        }
        // DSH 0.3 validates tool output as lossless JSON; `undefined` is not JSON.
        if (includeIr) view.ir = workflow.ir
        return view
      })
    }))
  }
}

async function statusOf(args, config) {
  const registry = ensureRegistry({ legacyConfig: config }).registry
  const active = getActive(registry)
  const hardware = await probeHardware({ registry })
  return {
    success: true,
    registrySummary: registrySummary(registry),
    hardware,
    engines: (registry.engines || []).map((engine) => engineView(engine, args.includeIr === true)),
    active: active.engine
      ? {
          engineId: active.engine.id,
          modelId: active.model ? active.model.id : null,
          workflowId: active.workflow ? active.workflow.id : null
        }
      : null,
    note: (registry.engines || []).length ? '' : '注册表为空：还没有安装/登记任何引擎。'
  }
}

function requireConfirm(args) {
  if (args.confirm === true) return null
  return {
    success: false,
    state: 'confirm_required',
    message: '下载安装需要用户明确同意；请先向用户说明将下载的框架/模型与占用，再带 confirm: true 重试。',
    hint: '用户拒绝时不要下载；改用其他绘图途径。'
  }
}

function progressLogger() {
  const lines = []
  let last = 0
  return {
    log: (event) => {
      const message = event && (event.message || `${event.phase || ''} ${event.percent != null ? `${event.percent}%` : ''}`.trim())
      if (!message) return
      if (event.percent != null && event.percent < 100 && event.percent - last < 5 && event.phase !== 'download-7z') return
      if (event.percent != null) last = event.percent
      if (lines[lines.length - 1] !== message) lines.push(message)
      logDebug('installer', event)
    },
    lines: () => lines.slice(-20)
  }
}

async function installAction(args, config) {
  const confirmError = requireConfirm(args)
  if (confirmError) return confirmError
  const framework = findFramework(args.frameworkId)
  if (!framework) throw new ImagePluginError(CODES.BAD_ARGS, `未知框架：${args.frameworkId}`, '先 action=search 查看候选')
  if (!framework.adapterReady || framework.adapter !== 'comfyui') {
    throw new ImagePluginError(
      CODES.ADAPTER_NOT_IMPLEMENTED,
      `框架 ${framework.name} 的适配器尚未实现`,
      '当前只能自动安装 ComfyUI；其他框架可保留记录，但生成会失败'
    )
  }
  if (!framework.install || !framework.install.url) {
    throw new ImagePluginError(CODES.BAD_ARGS, `框架 ${framework.name} 没有可下载的安装包`, '先联网刷新，或手动指定 root')
  }

  let model = findModelEntry(args.modelId)
  if (!model) {
    const result = await searchModels({ query: args.modelId || '', family: args.family, online: args.online !== false, limit: 1, hardware: null })
    model = result.models && result.models[0] ? result.models[0] : null
  }
  if (!model) throw new ImagePluginError(CODES.BAD_ARGS, `未知模型：${args.modelId || '(空)'}`, '先 action=search 查看候选')
  if (!model.files || Object.keys(model.files).length === 0) {
    throw new ImagePluginError(CODES.BAD_ARGS, `模型 ${model.name} 没有文件映射`, '先用 workflow/模型工具补齐 files，再安装')
  }

  const root = path.resolve(args.root || defaultEngineRoot())
  const progress = progressLogger()
  const layout = resolveComfyLayout(root)
  const needFramework = args.force === true || !layout.main || !fs.existsSync(layout.main)
  const frameworkResult = needFramework
    ? await installComfyUI({ framework, root, force: args.force === true, onProgress: progress.log })
    : { installed: false, skipped: true, root }

  const engine = normalizeEngine({
    id: args.engineId || 'comfyui-local',
    name: 'ComfyUI（本地）',
    adapter: 'comfyui',
    root,
    endpoint: '',
    version: framework.latest,
    status: 'ready',
    source: 'installer',
    models: []
  })

  const modelResult = args.skipDownload === true
    ? { installed: false, skipped: true, note: '按 skipDownload 只登记，不下载' }
    : await installModelFiles({ engine, model, onProgress: progress.log })

  // 不在安装时写死默认工作流：工作流应由本机模型按 scaffold 设计、校验后保存。
  // 预检会在“引擎+模型就绪但没有工作流”时返回 workflow_required + scaffold。
  const registeredModel = normalizeModel({
    ...model,
    status: 'ready',
    installedAt: new Date().toISOString(),
    workflows: []
  })

  mutateRegistry((registry) => {
    let target = findEngine(registry, engine.id)
    if (!target) {
      target = normalizeEngine(engine)
      registry.engines.push(target)
    }
    target.root = root
    target.adapter = 'comfyui'
    target.version = framework.latest
    target.status = 'ready'
    target.updatedAt = new Date().toISOString()
    const existing = findModel(target, registeredModel.id)
    if (existing) Object.assign(existing, registeredModel, { workflows: registeredModel.workflows })
    else target.models.push(registeredModel)
    registry.active = {
      engineId: target.id,
      modelId: registeredModel.id,
      workflowId: null
    }
  })

  return {
    success: true,
    state: 'installed',
    message: `已安装 ${framework.name} + ${model.name}`,
    framework: { id: framework.id, name: framework.name, root, version: framework.latest, install: frameworkResult },
    model: { id: model.id, name: model.name, repo: model.repo, files: model.files, install: modelResult },
    workflow: null,
    log: progress.lines(),
    hint: '下一步调用 workflow({ action: "scaffold" }) 拿起点，设计/校验后 save；第一次 generate_image 会检查工作流。'
  }
}

async function installModelAction(args, config) {
  const confirmError = requireConfirm(args)
  if (confirmError) return confirmError
  const registry = ensureRegistry({ legacyConfig: config }).registry
  const engine = findEngine(registry, args.engineId) || getActive(registry).engine
  if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有引擎，无法单独装模型', '先安装框架')
  let model = findModelEntry(args.modelId)
  if (!model) {
    const result = await searchModels({ query: args.modelId || '', family: args.family, online: args.online !== false, limit: 1, hardware: null })
    model = result.models && result.models[0] ? result.models[0] : null
  }
  if (!model) throw new ImagePluginError(CODES.BAD_ARGS, `未知模型：${args.modelId || '(空)'}`, '先 action=search')
  const progress = progressLogger()
  const result = args.skipDownload === true
    ? { installed: false, skipped: true }
    : await installModelFiles({ engine, model, onProgress: progress.log })
  const registeredModel = normalizeModel({
    ...model,
    status: 'ready',
    installedAt: new Date().toISOString(),
    workflows: []
  })
  mutateRegistry((draft) => {
    const target = findEngine(draft, engine.id)
    if (!target) throw new Error(`引擎已不存在：${engine.id}`)
    const existing = findModel(target, registeredModel.id)
    if (existing) Object.assign(existing, registeredModel, { workflows: registeredModel.workflows })
    else target.models.push(registeredModel)
    draft.active = { engineId: target.id, modelId: registeredModel.id, workflowId: null }
  })
  return {
    success: true,
    state: 'installed',
    message: `已安装模型 ${model.name}`,
    engine: { id: engine.id, root: engine.root },
    model: { id: model.id, name: model.name, install: result },
    log: progress.lines()
  }
}

export function createEngineTool(pluginConfig) {
  return {
    name: ENGINE_TOOL_NAME,
    description: ENGINE_TOOL_DESCRIPTION,
    parameters: ENGINE_PARAMETERS_SCHEMA,
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          state: { type: 'string' },
          message: { type: 'string' },
          text: { type: 'string' },
          hardware: { type: 'object' },
          engines: { type: 'array' },
          active: { type: 'object' },
          catalog: { type: 'object' },
          options: { type: 'array' }
        },
        required: ['success'],
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: String((value && (value.text || value.message)) || '') }]
    },
    async execute(args) {
      const raw = args || {}
      const config = resolveConfig(pluginConfig)
      try {
        switch (raw.action) {
          case 'status':
            return await statusOf(raw, config)
          case 'search': {
            const hardware = await probeHardware({})
            const catalog = await searchCatalog({
              query: raw.query,
              family: raw.family,
              online: raw.online !== false,
              limit: raw.limit,
              hardware
            })
            const fitting = (catalog.models || []).filter((model) => model.fits !== false).slice(0, 5)
            return {
              success: true,
              state: 'search',
              hardware,
              catalog,
              recommended: fitting[0] || (catalog.models && catalog.models[0]) || null,
              text: [
                `候选框架：${(catalog.frameworks || []).map((item) => `${item.name}${item.adapterReady ? '' : '(未适配)'}`).join('、')}`,
                `候选模型：${(catalog.models || []).slice(0, 5).map((item) => `${item.name}${item.minVramGb ? ` (${item.minVramGb}GB+)` : ''}`).join('、')}`
              ].join('\n')
            }
          }
          case 'install':
            return await installAction(raw, config)
          case 'install_model':
            return await installModelAction(raw, config)
          case 'select': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const engine = findEngine(registry, raw.engineId) || getActive(registry).engine
            if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有引擎', '先安装')
            const model = findModel(engine, raw.modelId) || (engine.models || [])[0]
            if (!model) throw new ImagePluginError(CODES.BAD_ARGS, '引擎下没有模型', '先安装模型')
            const updated = mutateRegistry((draft) => {
              setActive(draft, {
                engineId: engine.id,
                modelId: model.id,
                workflowId: raw.workflowId || (model.workflows[0] ? model.workflows[0].id : null)
              })
            })
            return { success: true, state: 'selected', message: `已切换到 ${engine.name} / ${model.name}`, active: updated.active }
          }
          case 'probe': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const engine = findEngine(registry, raw.engineId) || getActive(registry).engine
            if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有引擎', '先安装')
            const result = await probeEngine(engine, { config })
            return { success: true, state: 'probe', engine: engineView(engine, false), probe: result }
          }
          case 'start': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const engine = findEngine(registry, raw.engineId) || getActive(registry).engine
            if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有引擎', '先安装')
            const adapter = createAdapter(engine, { config, log: logDebug })
            const result = await adapter.ensureOnline({ log: logDebug })
            return { success: true, state: 'started', engineId: engine.id, baseUrl: result && result.baseUrl, server: result && result.server }
          }
          case 'open': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const engine = findEngine(registry, raw.engineId) || getActive(registry).engine
            if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有引擎', '先安装')
            const adapter = createAdapter(engine, { config, log: logDebug })
            const result = await adapter.ensureOnline({ log: logDebug })
            const baseUrl = (result && result.baseUrl) || engine.endpoint
            if (!baseUrl) throw new ImagePluginError(CODES.ENGINE_NOT_READY, '引擎没有可用地址', '先 action=start')
            if (process.platform === 'win32') {
              spawn('cmd', ['/c', 'start', '', baseUrl], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
            }
            return { success: true, state: 'opened', baseUrl }
          }
          case 'clear': {
            clearRegistry('user-request')
            return { success: true, state: 'cleared', message: '注册表已清空；模型文件仍在磁盘上。' }
          }
          case 'remove': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const engine = findEngine(registry, raw.engineId) || getActive(registry).engine
            if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '还没有引擎', '无操作')
            removeEngine(engine.id)
            return { success: true, state: 'removed', message: `已移除引擎记录：${engine.name}（文件未删除）` }
          }
          default:
            throw new ImagePluginError(CODES.BAD_ARGS, `未知 action：${raw.action}`, '可用：status/search/install/install_model/select/probe/start/open/clear/remove')
        }
      } catch (error) {
        return {
          success: false,
          state: error && error.code ? error.code : 'error',
          message: error && error.message ? error.message : String(error),
          hint: error && error.hint ? error.hint : ''
        }
      }
    }
  }
}
