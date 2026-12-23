/**
 * ComfyUI 适配器：把“引擎”抽象落到 ComfyUI 的 HTTP API。
 *
 * 这是新架构的第一个适配器；其他引擎实现同样的方法即可接入，不需要改工具层。
 */

import fs from 'node:fs'
import path from 'node:path'

import { ComfyClient, systemSummary } from '../comfy.js'
import { resolveConfig } from '../config.js'
import { ensureServer, shutdownOwnedServer } from '../server.js'
import { CODES, ImagePluginError } from '../errors.js'
import { compileWorkflow } from '../workflow/compiler.js'
import { validateWorkflow } from '../workflow/validator.js'
import { profileForModel } from '../workflow/profiles.js'

const MODEL_DIRS = {
  unet: 'diffusion_models',
  clip: 'text_encoders',
  vae: 'vae',
  checkpoint: 'checkpoints'
}

function firstExisting(candidates) {
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate
    } catch {
      // 忽略
    }
  }
  return null
}

/**
 * 兼容两种目录：
 * - 便携包根目录（含 python_embeded/ 和 ComfyUI/main.py）
 * - 直接指向 ComfyUI/（含 main.py）
 */
export function resolveComfyLayout(root) {
  const raw = String(root || '').trim()
  if (!raw) {
    return { root: '', appRoot: '', main: '', python: 'python', modelsRoot: '' }
  }
  const candidates = [
    raw,
    path.join(raw, 'ComfyUI'),
    path.join(raw, 'ComfyUI_windows_portable'),
    path.join(raw, 'ComfyUI_windows_portable', 'ComfyUI')
  ]
  for (const appRoot of candidates) {
    const main = path.join(appRoot, 'main.py')
    if (!fs.existsSync(main)) continue
    const python = firstExisting([
      path.join(raw, 'python_embeded', 'python.exe'),
      path.join(raw, 'python_embeded', 'python'),
      path.join(raw, 'ComfyUI_windows_portable', 'python_embeded', 'python.exe'),
      path.join(raw, 'ComfyUI_windows_portable', 'python_embeded', 'python'),
      path.join(appRoot, 'python_embeded', 'python.exe'),
      path.join(appRoot, '..', 'python_embeded', 'python.exe'),
      path.join(appRoot, '.venv', 'Scripts', 'python.exe'),
      path.join(appRoot, 'venv', 'Scripts', 'python.exe')
    ]) || 'python'
    return {
      root: raw,
      appRoot,
      main,
      python,
      modelsRoot: path.join(appRoot, 'models')
    }
  }
  return {
    root: raw,
    appRoot: raw,
    main: path.join(raw, 'main.py'),
    python: firstExisting([
      path.join(raw, 'python_embeded', 'python.exe'),
      path.join(raw, '.venv', 'Scripts', 'python.exe')
    ]) || 'python',
    modelsRoot: path.join(raw, 'models')
  }
}

/**
 * 把注册表里的引擎翻译成旧 server.js 认识的 config。
 * 旧代码只认 config.comfy.*，这里不改 server.js，先适配。
 */
export function configForEngine(engine, baseConfig) {
  const config = baseConfig || resolveConfig()
  const layout = resolveComfyLayout(engine && engine.root)
  const comfy = {
    ...config.comfy,
    cwd: layout.appRoot || config.comfy.cwd,
    root: (engine && engine.root) || config.comfy.root,
    main: layout.main || config.comfy.main,
    python: layout.python || config.comfy.python
  }
  const endpoint = engine && engine.endpoint ? String(engine.endpoint).replace(/\/+$/, '') : ''
  return {
    ...config,
    baseUrl: endpoint || (layout.main ? '' : config.baseUrl || ''),
    comfy: {
      ...comfy,
      mode: layout.main ? (config.comfy.mode === 'off' ? 'off' : 'auto') : 'external'
    }
  }
}

function readModelDir(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .filter((name) => /\.(safetensors|ckpt|pt|pth|bin)$/i.test(name))
      .sort()
  } catch {
    return []
  }
}

export class ComfyUIAdapter {
  constructor(engine, ctx) {
    this.engine = engine
    this.ctx = ctx || {}
    this.adapter = 'comfyui'
    this.lastServer = null
  }

  get layout() {
    return resolveComfyLayout(this.engine && this.engine.root)
  }

  get config() {
    return configForEngine(this.engine, this.ctx.config)
  }

  async ensureOnline() {
    const config = this.config
    const server = await ensureServer(config, { log: this.ctx.log || (() => {}) })
    this.lastServer = server
    return server
  }

  client() {
    const baseUrl = this.lastServer ? this.lastServer.baseUrl : (this.engine && this.engine.endpoint) || ''
    return new ComfyClient(baseUrl)
  }

  async probe() {
    const startedAt = Date.now()
    try {
      const server = await this.ensureOnline()
      const client = new ComfyClient(server.baseUrl)
      const stats = await client.health(5000)
      if (!stats) {
        return { online: false, baseUrl: server.baseUrl, error: '引擎端口无响应' }
      }
      const objectInfo = await client.getJson('/object_info', 30000).catch(() => null)
      const classes = objectInfo && typeof objectInfo === 'object' ? Object.keys(objectInfo) : []
      return {
        online: true,
        baseUrl: server.baseUrl,
        startedByUs: server.startedByUs === true,
        stats,
        versions: systemSummary(stats),
        classes,
        classCount: classes.length,
        models: await this.modelFiles(),
        latencyMs: Date.now() - startedAt
      }
    } catch (err) {
      return {
        online: false,
        baseUrl: (this.engine && this.engine.endpoint) || '',
        error: err && err.message ? err.message : String(err),
        hint: err && err.hint ? err.hint : ''
      }
    }
  }

  async modelFiles() {
    const layout = this.layout
    const root = layout.modelsRoot
    const result = {
      unet: readModelDir(path.join(root, MODEL_DIRS.unet)),
      clip: readModelDir(path.join(root, MODEL_DIRS.clip)),
      vae: readModelDir(path.join(root, MODEL_DIRS.vae)),
      checkpoint: readModelDir(path.join(root, MODEL_DIRS.checkpoint))
    }
    result.all = [...new Set([...result.unet, ...result.clip, ...result.vae, ...result.checkpoint])]
    result.modelsRoot = root
    return result
  }

  async objectInfo(nodeClass) {
    await this.ensureOnline()
    const client = this.client()
    const raw = await client.objectInfo(nodeClass)
    return raw && raw[nodeClass] ? raw[nodeClass] : raw
  }

  async validate({ ir, model, params, keepComfyOutput }) {
    await this.ensureOnline()
    const comfy = this.client()
    const runtimeModels = await this.modelFiles()
    return validateWorkflow({
      ir,
      model,
      params,
      keepComfyOutput,
      comfy,
      runtimeModels
    })
  }

  /**
   * @param {object} options
   * @param {object} options.ir
   * @param {object} options.model
   * @param {object} [options.params]
   * @param {string} options.outputFile
   * @param {boolean} [options.keepComfyOutput]
   * @param {AbortSignal} [options.signal]
   */
  async generate(options) {
    const startedAt = Date.now()
    const server = await this.ensureOnline()
    const client = new ComfyClient(server.baseUrl)
    const profile = profileForModel(options.model)

    const compiled = compileWorkflow(options.ir, {
      model: options.model,
      profile,
      params: options.params,
      keepComfyOutput: options.keepComfyOutput
    })

    const runtimeModels = await this.modelFiles()
    const validation = await validateWorkflow({
      ir: options.ir,
      model: options.model,
      profile,
      params: options.params,
      keepComfyOutput: options.keepComfyOutput,
      comfy: client,
      runtimeModels
    })
    if (!validation.ok) {
      const error = new ImagePluginError(
        CODES.WORKFLOW_INVALID,
        `工作流校验失败：${validation.errors.map((item) => item.message).join('；')}`,
        '用 workflow.validate 查看完整错误，按错误修 IR 后重试'
      )
      error.validation = validation
      throw error
    }

    const submitAt = Date.now()
    const promptId = await client.submit(compiled.workflow)
    const { images } = await client.waitFor(promptId, {
      timeoutMs: (options.params && options.params.timeoutMs) || 900000,
      signal: options.signal
    })
    const sampledAt = Date.now()
    if (!images || !images.length) {
      throw new ImagePluginError(CODES.NO_IMAGE, '引擎没有返回图片', '检查 save 节点是否接到了 VAEDecode 的输出')
    }
    const image = images.find((item) => item.type === 'output') || images[0]
    const saved = await client.download(image, options.outputFile)
    const downloadedAt = Date.now()

    return {
      adapter: this.adapter,
      file: options.outputFile,
      bytes: saved.bytes,
      images,
      promptId,
      server: { baseUrl: server.baseUrl, startedByUs: server.startedByUs },
      workflow: compiled.workflow,
      outputNodeId: compiled.outputNodeId,
      outputClass: compiled.outputClass,
      models: compiled.resolvedModels,
      profile: compiled.profile,
      validation,
      timing: {
        queueMs: submitAt - startedAt,
        sampleMs: sampledAt - submitAt,
        downloadMs: downloadedAt - sampledAt,
        totalMs: downloadedAt - startedAt
      }
    }
  }

  async shutdown(options = {}) {
    return shutdownOwnedServer(this.config, options)
  }
}
