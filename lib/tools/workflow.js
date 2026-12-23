/**
 * 工作流工具：本机模型设计/校验/保存工作流的唯一入口。
 *
 * 设计约束：
 * - 工具只暴露 IR（引擎无关），不鼓励模型直接写 ComfyUI 节点图；
 * - scaffold 给出可改的起点，guide 给出可用算子与参数；
 * - validate 先离线编译，再（可选）用引擎 /object_info 校验节点/枚举/连线；
 * - save 写进注册表，按 引擎→模型→工作流 组织。
 */

import { resolveConfig } from '../config.js'
import { logDebug } from '../log.js'
import { CODES, ImagePluginError } from '../errors.js'
import {
  ensureRegistry,
  getActive,
  findEngine,
  findModel,
  mutateRegistry,
  normalizeWorkflow,
  setActive,
  upsertWorkflow
} from '../registry.js'
import { IR_SCHEMA, opGuide, BINDINGS } from '../workflow/ir.js'
import { listProfiles } from '../workflow/profiles.js'
import { buildScaffold, buildT2iIr, buildImg2ImgIr } from '../workflow/templates.js'
import { validateWorkflow } from '../workflow/validator.js'
import { createAdapter } from '../engines/index.js'

export const WORKFLOW_TOOL_NAME = 'workflow'

export const WORKFLOW_TOOL_DESCRIPTION = [
  '设计/校验/保存绘图工作流。工作流用引擎无关的 IR 描述，由插件编译成引擎节点图；不要直接写死 ComfyUI 节点 JSON。',
  '',
  '推荐流程：',
  '  1. workflow({ action: "guide" }) 看 IR 结构、算子、参数绑定；',
  '  2. workflow({ action: "scaffold" }) 拿一个针对当前模型的可用起点；',
  '  3. 本机模型只改必要部分（params、节点连线、增删算子）；',
  '  4. workflow({ action: "validate", ir }) 校验；',
  '  5. workflow({ action: "save", ir, name }) 保存到注册表；之后 generate_image 会用它。',
  '',
  '换模型/换引擎时优先改 IR 或重新 scaffold，而不是重写整张原生节点图。',
  'validate 默认离线编译；传 online:true 才启动引擎做 /object_info 校验（较慢）。'
].join('\n')

export const WORKFLOW_PARAMETERS_SCHEMA = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['guide', 'scaffold', 'validate', 'save', 'list', 'select', 'delete', 'nodes'],
      description: 'guide=看 IR/算子；scaffold=拿起点；validate=校验；save=保存；list=列工作流；select=切换；delete=删除；nodes=查引擎节点'
    },
    ir: { type: 'object', description: '工作流 IR；validate/save 必填' },
    name: { type: 'string', description: '工作流显示名' },
    task: { type: 'string', description: 'scaffold 的任务：t2i 或 img2img，默认 t2i' },
    engineId: { type: 'string', description: '指定引擎；默认当前' },
    modelId: { type: 'string', description: '指定模型；默认当前' },
    workflowId: { type: 'string', description: 'save 覆盖/select/delete 的工作流 id' },
    online: { type: 'boolean', description: 'validate 是否启动引擎做运行时校验，默认 false' },
    classType: { type: 'string', description: 'nodes 时只看某个节点类' },
    query: { type: 'string', description: 'nodes 时按类名过滤' },
    limit: { type: 'integer', description: 'nodes 返回上限，默认 300' }
  },
  required: ['action'],
  additionalProperties: false
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function parseIr(raw) {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch (err) {
      throw new ImagePluginError(CODES.BAD_ARGS, `IR 不是合法 JSON：${err.message}`, '传对象，或传合法 JSON 字符串')
    }
  }
  if (!isPlainObject(raw)) throw new ImagePluginError(CODES.BAD_ARGS, '缺少 ir 对象', '先 action=scaffold 拿起点')
  return raw
}

function resolveTarget(registry, args) {
  const active = getActive(registry)
  const engine = args.engineId ? findEngine(registry, args.engineId) : active.engine
  if (!engine) throw new ImagePluginError(CODES.REGISTRY_EMPTY, '注册表里没有引擎', '先 image_engine({action:"install"})')
  const model = args.modelId ? findModel(engine, args.modelId) : (active.model && active.model.id && findModel(engine, active.model.id)) || (engine.models || [])[0]
  if (!model) throw new ImagePluginError(CODES.BAD_ARGS, '引擎下没有模型', '先安装/登记模型')
  return { engine, model }
}

function listWorkflows(model) {
  return (model.workflows || []).map((workflow) => ({
    id: workflow.id,
    name: workflow.name,
    task: workflow.task,
    family: workflow.family,
    status: workflow.status,
    source: workflow.source,
    updatedAt: workflow.updatedAt
  }))
}

async function validateWith(args, config) {
  const registry = ensureRegistry({ legacyConfig: config }).registry
  const { engine, model } = resolveTarget(registry, args)
  const ir = parseIr(args.ir)
  let comfy = null
  if (args.online === true) {
    const adapter = createAdapter(engine, { config, log: logDebug })
    await adapter.ensureOnline({ log: logDebug })
    comfy = adapter
  }
  const result = await validateWorkflow({ ir, model, comfy, parentCtx: null })
  return { result, engine, model, ir }
}

export function createWorkflowTool(pluginConfig) {
  return {
    name: WORKFLOW_TOOL_NAME,
    description: WORKFLOW_TOOL_DESCRIPTION,
    parameters: WORKFLOW_PARAMETERS_SCHEMA,
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          action: { type: 'string' },
          ok: { type: 'boolean' },
          errors: { type: 'array' },
          warnings: { type: 'array' },
          workflow: { type: 'object' },
          workflows: { type: 'array' },
          ir: { type: 'object' },
          text: { type: 'string' }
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
          case 'guide': {
            const demoModel = {
              id: 'demo',
              name: 'Demo',
              family: 'qwen-image',
              files: { unet: 'u.safetensors', clip: 'c.safetensors', vae: 'v.safetensors' }
            }
            return {
              success: true,
              action: 'guide',
              schema: IR_SCHEMA,
              ops: opGuide(),
              profiles: listProfiles(),
              bindings: BINDINGS,
              examples: [
                buildT2iIr({ model: demoModel, name: '文生图示例' }),
                buildImg2ImgIr({ model: demoModel, name: '图生图示例' })
              ],
              text: [
                `IR schema：${IR_SCHEMA}`,
                `算子：${opGuide().map((item) => item.op).join(' / ')}`,
                '先用 scaffold 拿当前模型的起点；只改必要部分，validate 后再 save。'
              ].join('\n')
            }
          }
          case 'scaffold': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const { engine, model } = resolveTarget(registry, raw)
            const scaffold = buildScaffold({ model, task: raw.task || 't2i', name: raw.name })
            return {
              success: true,
              action: 'scaffold',
              engineId: engine.id,
              modelId: model.id,
              workflow: scaffold,
              ir: scaffold.ir,
              text: `已生成 ${model.name} 的 ${scaffold.task} 脚手架（${scaffold.workflowId}）。${scaffold.hint}`
            }
          }
          case 'validate': {
            const { result, engine, model } = await validateWith(raw, config)
            return {
              success: result.ok === true,
              action: 'validate',
              ok: result.ok === true,
              engineId: engine.id,
              modelId: model.id,
              errors: result.errors || [],
              warnings: result.warnings || [],
              stats: result.stats || null,
              text: result.ok
                ? `工作流校验通过（${result.stats && result.stats.nodeCount ? `${result.stats.nodeCount} 节点` : '已编译'}）。`
                : `工作流校验失败：\n${(result.errors || []).map((item) => `- ${item.code}: ${item.message}${item.hint ? `（${item.hint}）` : ''}`).join('\n')}`
            }
          }
          case 'save': {
            const ir = parseIr(raw.ir)
            const { result, engine, model } = await validateWith({ ...raw, ir }, config)
            if (!result.ok) {
              return {
                success: false,
                action: 'save',
                ok: false,
                errors: result.errors || [],
                warnings: result.warnings || [],
                text: `未保存：工作流校验失败。\n${(result.errors || []).map((item) => `- ${item.code}: ${item.message}`).join('\n')}`
              }
            }
            const existing = raw.workflowId ? (model.workflows || []).find((item) => item.id === raw.workflowId) : null
            const workflow = normalizeWorkflow({
              id: raw.workflowId || undefined,
              name: raw.name || (existing && existing.name) || `${model.name} 工作流`,
              task: ir.task || 't2i',
              family: ir.family || model.family,
              ir,
              status: 'validated',
              source: 'session',
              errors: []
            })
            const updated = mutateRegistry((draft) => {
              const targetEngine = findEngine(draft, engine.id)
              const targetModel = findModel(targetEngine, model.id)
              if (!targetEngine || !targetModel) throw new Error('引擎/模型已不存在')
              upsertWorkflow(targetModel, workflow)
              setActive(draft, {
                engineId: targetEngine.id,
                modelId: targetModel.id,
                workflowId: workflow.id
              })
            })
            return {
              success: true,
              action: 'save',
              ok: true,
              workflow: { id: workflow.id, name: workflow.name, task: workflow.task, status: workflow.status },
              active: updated.active,
              text: `已保存并切换到工作流 ${workflow.name}（${workflow.id}）。现在可以用 generate_image 出图。`
            }
          }
          case 'list': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const active = getActive(registry)
            return {
              success: true,
              action: 'list',
              engines: (registry.engines || []).map((engine) => ({
                id: engine.id,
                name: engine.name,
                adapter: engine.adapter,
                models: (engine.models || []).map((model) => ({
                  id: model.id,
                  name: model.name,
                  family: model.family,
                  workflows: listWorkflows(model)
                }))
              })),
              active: active.engine ? { engineId: active.engine.id, modelId: active.model && active.model.id, workflowId: active.workflow && active.workflow.id } : null
            }
          }
          case 'select': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const { engine, model } = resolveTarget(registry, raw)
            const workflow = raw.workflowId
              ? (model.workflows || []).find((item) => item.id === raw.workflowId)
              : (model.workflows || [])[0]
            if (!workflow) throw new ImagePluginError(CODES.BAD_ARGS, '找不到工作流', '先 action=list')
            const updated = mutateRegistry((draft) => {
              setActive(draft, { engineId: engine.id, modelId: model.id, workflowId: workflow.id })
            })
            return { success: true, action: 'select', active: updated.active, text: `已切换到工作流 ${workflow.name}。` }
          }
          case 'delete': {
            if (!raw.workflowId) throw new ImagePluginError(CODES.BAD_ARGS, 'delete 需要 workflowId', '先 action=list')
            const updated = mutateRegistry((draft) => {
              const engine = findEngine(draft, raw.engineId) || getActive(draft).engine
              const model = findModel(engine, raw.modelId) || (engine && engine.models && engine.models[0])
              if (!model) throw new Error('找不到模型')
              model.workflows = (model.workflows || []).filter((item) => item.id !== raw.workflowId)
              if (draft.active.workflowId === raw.workflowId) {
                draft.active.workflowId = model.workflows[0] ? model.workflows[0].id : null
              }
            })
            return { success: true, action: 'delete', active: updated.active, text: `已删除工作流 ${raw.workflowId}。` }
          }
          case 'nodes': {
            const registry = ensureRegistry({ legacyConfig: config }).registry
            const { engine } = resolveTarget(registry, raw)
            const adapter = createAdapter(engine, { config, log: logDebug })
            await adapter.ensureOnline({ log: logDebug })
            const data = await adapter.client().getJson('/object_info')
            const info = data && data.object_info ? data.object_info : data
            if (!isPlainObject(info)) throw new Error('引擎没有返回 object_info')
            if (raw.classType) {
              const spec = info[raw.classType]
              if (!spec) throw new ImagePluginError(CODES.BAD_ARGS, `没有节点类 ${raw.classType}`, '用 query 搜索类名')
              return { success: true, action: 'nodes', classType: raw.classType, spec }
            }
            const names = Object.keys(info).filter((name) => !raw.query || name.toLowerCase().includes(String(raw.query).toLowerCase()))
            return {
              success: true,
              action: 'nodes',
              count: names.length,
              classes: names.slice(0, Math.max(1, Number(raw.limit) || 300)),
              note: `共 ${names.length} 个节点类；传 classType 看某个类的输入。`
            }
          }
          default:
            throw new ImagePluginError(CODES.BAD_ARGS, `未知 action：${raw.action}`, '可用：guide/scaffold/validate/save/list/select/delete/nodes')
        }
      } catch (error) {
        return {
          success: false,
          action: raw.action,
          state: error && error.code ? error.code : 'error',
          message: error && error.message ? error.message : String(error),
          hint: error && error.hint ? error.hint : ''
        }
      }
    }
  }
}
