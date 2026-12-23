/**
 * 导入冒烟：确认所有模块能被 ESM 正确解析、导出名对得上、全部工具都能注册。
 * 不联网、不启动 ComfyUI。运行：node scripts/import-smoke.mjs
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const libDir = path.join(here, '..', 'lib')

const modules = [
  'index.js',
  'tool.js',
  'models-tool.js',
  'models.js',
  'runner.js',
  'result.js',
  'files.js',
  'workflow.js',
  'params.js',
  'presets.js',
  'config.js',
  'comfy.js',
  'server.js',
  'gate.js',
  'errors.js',
  'log.js',
  'api.js'
]

for (const file of modules) {
  const mod = await import(pathToFileURL(path.join(libDir, file)).href)
  assert.ok(Object.keys(mod).length > 0, `模块没有导出：${file}`)
}

const index = await import(pathToFileURL(path.join(libDir, 'index.js')).href)
assert.equal(index.name, '@kittensleepwalk/dsh-image-generation')
assert.deepEqual(index.inject, ['tools'])
assert.equal(typeof index.apply, 'function')
assert.equal(path.basename(index.CONFIG_DIR), '.dsh-image-generation')
assert.equal(index.CONFIG_DIR, path.join(os.homedir(), '.dsh-image-generation'))
assert.equal(index.DEFAULT_CONFIG.apiPath, '/dsh-image-generation/api')

const registered = []
const fakeCtx = {
  reflect: {
    get: (key) => {
      if (key !== 'tools') return undefined
      return { register: (tool) => { registered.push(tool) } }
    }
  }
}
index.apply(fakeCtx, {})
assert.deepEqual(
  registered.map((tool) => tool.name),
  [
    'generate_image',
    'image_engine',
    'workflow',
    'generate_variants',
    'compose_prompts',
    'generate_from_brief',
    'assemble_captions',
    'export_ppt',
    'read_prompt_skill',
    'plan_prompts'
  ],
  'apply 注册的工具列表不符合预期'
)
for (const tool of registered) {
  assert.equal(typeof tool.execute, 'function', tool.name + ' 缺少 execute')
  assert.equal(typeof tool.parameters, 'object', tool.name + ' 缺少 parameters')
  assert.equal(typeof tool.output.render, 'function', tool.name + ' 缺少 output.render')
}

// image_engine 的动作枚举必须齐全
const engineEnums = registered[1].parameters.properties.action.enum
for (const action of ['status', 'search', 'install', 'install_model', 'select', 'probe', 'start', 'open', 'clear', 'remove']) {
  assert.ok(engineEnums.includes(action), `image_engine 缺少 action=${action}`)
}

// 客户端 bundle 是 hand-written 的 ModuleLoader 格式，不能在 Node 里 import，只做静态检查
const clientSource = fs.readFileSync(path.join(libDir, 'client.js'), 'utf8')
assert.match(clientSource, /window\.__ModuleLoader__\.load/)
assert.match(clientSource, /settings\.section/)
assert.match(clientSource, /exports\.apply = apply/)
assert.match(clientSource, /\/dsh-image-generation\/api/)

console.log(`import smoke ok: tools=${registered.map((tool) => tool.name).join('+')}, client bundle ok`)
