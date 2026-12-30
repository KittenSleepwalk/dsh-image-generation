/**
 * 宿主侧 HTTP 接口（仅 Web 宿主有 webServer 时注册）。
 *
 * 设置页用：
 *   GET  /state                 注册表 + 硬件 + 引擎/模型/工作流
 *   GET  /service/state         ComfyUI 服务状态（offline/starting/online/stopping/error）
 *   POST /service/start         在后台启动或复用 ComfyUI，立即返回
 *   POST /service/stop          只关闭本插件启动的 ComfyUI；外部实例返回 409
 *   GET  /asset/emblem          设置页徽记（同 local-llm 的徽记）
 *   POST /engines/...           复用 image_engine 工具的动作
 *   POST /workflows/...         复用 workflow 工具的动作
 *   POST /catalog/search        联网检索框架/模型
 *   POST /generate              走预检 + 当前工作流出图
 *   POST /generate-batch        多方案批量
 *   GET  /image?file=           取回产物（白名单目录）
 *
 * 路由前缀仍由 config.apiPath 决定，默认 /dsh-image-generation-ks/api。
 */

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { resolveConfig } from './config.js'
import { createEngineTool } from './tools/engine.js'
import { createWorkflowTool } from './tools/workflow.js'
import { evaluatePreflight, summarizePreflight } from './preflight.js'
import { runWorkflowGeneration } from './runner.js'
import { runVariants } from './batch.js'
import { searchCatalog } from './catalog.js'
import { getActive, ensureRegistry } from './registry.js'
import { createAdapter } from './engines/index.js'
import { configForEngine } from './engines/comfyui.js'
import { healthAt, getServiceState, startService, stopService } from './server.js'
import { ImagePluginError } from './errors.js'
import { renderFailureText, formatResult } from './result.js'
import { logDebug } from './log.js'

const MAX_BODY_BYTES = 2 * 1024 * 1024
const EMBLEM_FILE = new URL('../assets/emblem.png', import.meta.url)

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  })
  res.end(body)
}

async function readJsonBody(req) {
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Error('请求体不是合法 JSON')
  }
}

/** 在宿主操作系统上用默认浏览器打开 URL（Windows / macOS / Linux）。 */
export function openInDefaultBrowser(url) {
  try {
    if (process.platform === 'win32') {
      const child = spawn('cmd', ['/c', 'start', '""', url], {
        windowsHide: true,
        detached: true,
        stdio: 'ignore'
      })
      child.unref()
      return true
    }
    const command = process.platform === 'darwin' ? 'open' : 'xdg-open'
    const child = spawn(command, [url], { detached: true, stdio: 'ignore' })
    child.unref()
    return true
  } catch (error) {
    logDebug('openInDefaultBrowser failed', error.message)
    return false
  }
}

function toolExecCwd(config) {
  return config.outputDir || process.cwd()
}

async function callEngineTool(pluginConfig, args) {
  const tool = createEngineTool(pluginConfig)
  return tool.execute(args, { agent: { cwd: toolExecCwd(resolveConfig(pluginConfig)) } })
}

async function callWorkflowTool(pluginConfig, args) {
  const tool = createWorkflowTool(pluginConfig)
  return tool.execute(args, { agent: { cwd: toolExecCwd(resolveConfig(pluginConfig)) } })
}

function resolveImageFile(config, url) {
  const explicit = url.searchParams.get('file')
  const name = url.searchParams.get('name')
  const allowedDirs = [config.outputDir, path.join(process.cwd(), 'gen')].filter(Boolean).map((dir) => path.resolve(dir))
  if (explicit) {
    const file = path.resolve(explicit)
    if (!allowedDirs.some((dir) => file === dir || file.startsWith(dir + path.sep))) return null
    return file
  }
  if (!name) return null
  for (const dir of allowedDirs) {
    const candidate = path.resolve(dir, path.basename(name))
    if (fs.existsSync(candidate)) return candidate
  }
  return null
}

function serviceContext(cfg) {
  const registry = ensureRegistry({ legacyConfig: cfg }).registry
  const active = getActive(registry)
  const engine = active.engine || null
  const supported = Boolean(engine && engine.adapter === 'comfyui')
  const serviceConfig = supported ? configForEngine(engine, cfg) : null
  return { engine, supported, serviceConfig }
}

function serviceMeta(engine, supported) {
  return {
    supported,
    engineId: engine ? engine.id : null,
    engineName: engine ? engine.name : null,
    adapter: engine ? engine.adapter : null
  }
}

async function readService(cfg) {
  const context = serviceContext(cfg)
  const meta = serviceMeta(context.engine, context.supported)
  if (!context.engine) {
    return {
      service: {
        ...meta,
        state: 'no-engine',
        online: false,
        owned: false,
        url: null,
        source: null,
        pid: null,
        logPath: null,
        error: null
      }
    }
  }
  if (!context.supported) {
    return {
      service: {
        ...meta,
        state: 'unsupported',
        online: false,
        owned: false,
        url: context.engine.endpoint || null,
        source: null,
        pid: null,
        logPath: null,
        error: null
      }
    }
  }
  const service = await getServiceState(context.serviceConfig, 1500)
  return { service: { ...service, ...meta } }
}

/**
 * 注册 HTTP 路由。返回 disposer（cordis effect 里用）。
 * @param {object} ctx 宿主上下文（需有 webServer）
 * @param {unknown} pluginConfig
 */
export function registerApi(ctx, pluginConfig) {
  const config = resolveConfig(pluginConfig)
  const prefix = config.apiPath

  const handler = async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const route = url.pathname.slice(prefix.length).replace(/\/+$/, '') || '/'
    const method = (req.method || 'GET').toUpperCase()
    const cfg = resolveConfig(pluginConfig)
    try {
      if (method === 'GET' && (route === '/' || route === '/state')) {
        const engine = await callEngineTool(pluginConfig, { action: 'status', includeIr: true })
        const registry = ensureRegistry({ legacyConfig: cfg }).registry
        const active = getActive(registry)
        let online = null
        if (active.engine) {
          const reachable = active.engine.endpoint
            ? await healthAt(active.engine.endpoint, 1200)
            : null
          online = {
            ready: Boolean(reachable),
            checked: Boolean(active.engine.endpoint),
            adapter: active.engine.adapter,
            endpoint: active.engine.endpoint || ''
          }
        }
        return sendJson(res, 200, {
          ok: true,
          registry: engine.registrySummary || null,
          hardware: engine.hardware || null,
          engines: engine.engines || [],
          active: engine.active || null,
          online,
          plugin: { name: 'dsh-image-generation', version: '0.4.0', apiPath: prefix }
        })
      }

      if (method === 'GET' && route === '/service/state') {
        return sendJson(res, 200, { ok: true, ...(await readService(cfg)) })
      }

      if (method === 'POST' && route === '/service/start') {
        const context = serviceContext(cfg)
        if (!context.engine) {
          return sendJson(res, 400, { ok: false, error: '还没有登记引擎，先在会话里让助手安装并登记 ComfyUI' })
        }
        if (!context.supported) {
          return sendJson(res, 400, { ok: false, error: '当前引擎不是 ComfyUI，暂不支持本地服务管理' })
        }
        const meta = serviceMeta(context.engine, true)
        const current = { ...(await getServiceState(context.serviceConfig, 1200)), ...meta }
        if (current.state === 'stopping') {
          return sendJson(res, 409, { ok: false, error: 'ComfyUI 正在关闭，请稍后再启动', service: current })
        }
        if (current.online) {
          return sendJson(res, 200, { ok: true, alreadyRunning: true, service: current })
        }
        if (current.state === 'starting') {
          return sendJson(res, 202, { ok: true, alreadyStarting: true, service: current })
        }
        startService(context.serviceConfig, { log: (msg) => logDebug('service', msg) }).catch(() => {})
        return sendJson(res, 202, {
          ok: true,
          service: { ...current, state: 'starting', error: null }
        })
      }

      if (method === 'POST' && route === '/service/stop') {
        const context = serviceContext(cfg)
        if (!context.engine || !context.supported) {
          const current = await readService(cfg)
          return sendJson(res, 409, { ok: false, error: '当前引擎不是 ComfyUI，无法管理本地服务', service: current.service })
        }
        try {
          const stopped = await stopService(context.serviceConfig)
          const current = await readService(cfg)
          return sendJson(res, 200, { ok: true, stopped, service: current.service })
        } catch (error) {
          if (error && error.name === 'ImagePluginError') {
            const current = await readService(cfg)
            return sendJson(res, 409, {
              ok: false,
              error: renderFailureText(error),
              service: current.service
            })
          }
          throw error
        }
      }

      if (method === 'POST' && route.startsWith('/engines/')) {
        const body = await readJsonBody(req)
        const action = route.slice('/engines/'.length)
        const args = { ...body, action }
        if (action === 'install') args.confirm = body.confirm === true
        return sendJson(res, 200, { ok: true, result: await callEngineTool(pluginConfig, args) })
      }

      if (method === 'POST' && route === '/catalog/search') {
        const body = await readJsonBody(req)
        const result = await searchCatalog({
          query: body.query || '',
          family: body.family || '',
          kind: body.kind || 'all',
          online: body.online !== false,
          limit: body.limit || 12
        })
        return sendJson(res, 200, { ok: true, ...result })
      }

      if (method === 'POST' && route.startsWith('/workflows/')) {
        const body = await readJsonBody(req)
        const action = route.slice('/workflows/'.length)
        return sendJson(res, 200, { ok: true, result: await callWorkflowTool(pluginConfig, { ...body, action }) })
      }

      if (method === 'POST' && route === '/open') {
        const registry = ensureRegistry({ legacyConfig: cfg }).registry
        const active = getActive(registry)
        if (!active.engine) return sendJson(res, 200, { ok: false, state: 'empty', message: '还没有引擎' })
        const adapter = createAdapter(active.engine, { config: cfg, log: (msg) => logDebug('api', msg) })
        const server = await adapter.ensureOnline()
        const opened = cfg.comfy.openInBrowser === false ? false : openInDefaultBrowser(`${server.baseUrl}/`)
        return sendJson(res, 200, { ok: true, url: `${server.baseUrl}/`, opened, startedByUs: server.startedByUs })
      }

      if (method === 'POST' && route === '/start') {
        const registry = ensureRegistry({ legacyConfig: cfg }).registry
        const active = getActive(registry)
        if (!active.engine) return sendJson(res, 200, { ok: false, state: 'empty', message: '还没有引擎' })
        const adapter = createAdapter(active.engine, { config: cfg, log: (msg) => logDebug('api', msg) })
        const server = await adapter.ensureOnline()
        return sendJson(res, 200, { ok: true, baseUrl: server.baseUrl, startedByUs: server.startedByUs })
      }

      if (method === 'POST' && route === '/generate') {
        const body = await readJsonBody(req)
        const preflight = await evaluatePreflight({ config: cfg })
        if (preflight.state !== 'ready') {
          return sendJson(res, 200, {
            ok: false,
            state: preflight.state,
            text: summarizePreflight(preflight),
            options: preflight.options || [],
            scaffold: preflight.scaffold || null,
            catalog: preflight.catalog || null,
            hardware: preflight.hardware || null
          })
        }
        const run = await runWorkflowGeneration({
          args: body,
          cwd: toolExecCwd(cfg),
          config: cfg,
          log: (msg) => logDebug('api', msg)
        })
        const formatted = formatResult(run)
        return sendJson(res, 200, {
          ok: true,
          name: path.basename(run.file),
          file: run.file,
          url: `${prefix}/image?file=${encodeURIComponent(run.file)}`,
          ...formatted
        })
      }

      if (method === 'POST' && route === '/generate-batch') {
        const body = await readJsonBody(req)
        const run = await runVariants({
          variants: body.variants || [],
          cwd: toolExecCwd(cfg),
          config: cfg,
          log: (msg) => logDebug('api', msg)
        })
        const results = run.results.map((item) => ({
          index: item.index,
          label: item.label,
          name: path.basename(item.file),
          file: item.file,
          url: `${prefix}/image?file=${encodeURIComponent(item.file)}`,
          seed: item.seed,
          width: item.width,
          height: item.height,
          durationMs: item.durationMs,
          gate: item.gate
        }))
        return sendJson(res, 200, { ok: true, totalMs: run.totalMs, results })
      }

      if (method === 'GET' && route === '/image') {
        const file = resolveImageFile(cfg, url)
        if (!file || !/\.(png|webp)$/i.test(file) || !fs.existsSync(file)) {
          return sendJson(res, 404, { ok: false, error: '图片不存在或路径不合法' })
        }
        const data = fs.readFileSync(file)
        res.writeHead(200, {
          'Content-Type': file.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/png',
          'Content-Length': data.length,
          'Cache-Control': 'no-store'
        })
        res.end(data)
        return
      }

      if (method === 'GET' && route === '/asset/emblem') {
        let data
        try {
          data = fs.readFileSync(EMBLEM_FILE)
        } catch {
          return sendJson(res, 404, { ok: false, error: '资源不存在' })
        }
        res.writeHead(200, {
          'Content-Type': 'image/png',
          'Content-Length': data.length,
          'Cache-Control': 'public, max-age=86400'
        })
        res.end(data)
        return
      }

      return sendJson(res, 404, { ok: false, error: `未知接口 ${method} ${route}` })
    } catch (error) {
      logDebug('api error', error.message)
      return sendJson(res, 500, { ok: false, error: renderFailureText(error) })
    }
  }

  return ctx.webServer.register({ kind: 'prefix', path: prefix, auth: 'required', handler })
}
