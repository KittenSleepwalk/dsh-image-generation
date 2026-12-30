import test from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

function createCtx() {
  // vision-generation registers the same core tool names first when both plugins are enabled.
  const toolNames = [
    'generate_image', 'generate_video', 'image_engine', 'workflow', 'generate_variants',
    'compose_prompts', 'generate_from_brief', 'assemble_captions', 'export_ppt',
    'read_prompt_skill', 'plan_prompts', 'compose_video_prompts', 'plan_video_prompts',
    'compose_edit_prompts', 'evaluate_prompts', 'director_project'
  ]
  const tools = {
    register(tool) {
      if (toolNames.includes(tool.name)) throw new Error(`tool "${tool.name}" is already registered`)
      toolNames.push(tool.name)
    }
  }
  let handler = null
  const ctx = {
    reflect: { get(name) { return name === 'tools' ? tools : undefined } },
    inject(deps, callback) {
      assert.deepEqual(deps, ['webServer'])
      callback({
        effect(fn) { fn() },
        webServer: {
          register(meta) {
            assert.equal(meta.path, '/dsh-image-generation-ks/api')
            assert.equal(meta.auth, 'required')
            handler = meta.handler
            return () => {}
          }
        }
      })
    }
  }
  return { ctx, toolNames, handler: () => handler }
}

test('apply survives duplicate tools from vision-generation and still serves the settings API', async () => {
  const { ctx, toolNames, handler } = createCtx()
  const before = [...toolNames]
  assert.doesNotThrow(() => apply(ctx, {}))
  assert.deepEqual(toolNames, before, 'vision-generation tools are kept and no duplicates are added')

  const api = handler()
  assert.equal(typeof api, 'function')
  let status = 0
  let headers = {}
  let body = null
  const res = {
    writeHead(code, values) { status = code; headers = values },
    end(data) { body = data }
  }
  await api({ url: '/dsh-image-generation-ks/api/asset/emblem', method: 'GET' }, res)
  assert.equal(status, 200)
  assert.equal(headers['Content-Type'], 'image/png')
  assert.ok(body.length > 1000)
  assert.equal(body.subarray(1, 4).toString(), 'PNG')
})
