import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
const MODULE_ID = "@kittensleepwalk/dsh-image-generation";
const API = "/dsh-image-generation-ks/api";

function loadClient(initialState = []) {
  let loaded = null;
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(definition) {
          loaded = definition;
        },
      },
      localStorage: {
        getItem() {
          return null;
        },
        setItem() {},
        removeItem() {},
      },
      location: { origin: "http://127.0.0.1:1444" },
      addEventListener() {},
      removeEventListener() {},
      confirm() {
        return false;
      },
      open() {},
    },
    document: {
      head: { appendChild() {}, removeChild() {} },
      body: { appendChild() {}, removeChild() {} },
      getElementById() {
        return null;
      },
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      createElement() {
        return { style: {}, setAttribute() {}, appendChild() {}, removeChild() {} };
      },
      addEventListener() {},
      removeEventListener() {},
    },
    console,
    setTimeout() {
      return 1;
    },
    clearTimeout() {},
    setInterval() {
      return 1;
    },
    clearInterval() {},
    fetch: () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) }),
  };
  vm.runInNewContext(SOURCE, sandbox, { filename: "lib/client.js" });
  assert.ok(loaded);
  let hookIndex = 0;
  let currentInitial = initialState;
  const react = {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children };
    },
    useState(initialValue) {
      const index = hookIndex;
      hookIndex += 1;
      const value = index < currentInitial.length ? currentInitial[index] : initialValue;
      return [value, () => {}];
    },
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: (initial) => ({ current: initial }),
    Fragment: "Fragment",
  };
  const mod = loaded.factory((id) => {
    assert.equal(id, "react");
    return react;
  });
  return {
    loaded,
    mod,
    resetHooks() {
      hookIndex = 0;
    },
    setInitialState(values) {
      currentInitial = Array.isArray(values) ? values : [];
      hookIndex = 0;
    },
  };
}

function register(ctx = {}) {
  const registrations = [];
  const injections = [];
  const localeNamespaces = [];
  const { loaded, mod, resetHooks, setInitialState } = loadClient();
  const effect = () => {};
  mod.apply({
    effect(fn) {
      fn();
    },
    locale: {
      register(namespace) {
        localeNamespaces.push(namespace);
        return () => {};
      },
    },
    slots: {
      inject(name, factory) {
        injections.push(name);
        return factory();
      },
      register(meta, component) {
        registrations.push({ meta, component });
        return () => {};
      },
    },
    ...ctx,
  });
  return { loaded, mod, registrations, injections, localeNamespaces, resetHooks, setInitialState };
}

function flattenText(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(flattenText).join(" ");
  if (typeof node === "object" && Array.isArray(node.children)) return node.children.map(flattenText).join(" ");
  return "";
}

function findNodes(node, predicate, acc = []) {
  if (!node || typeof node !== "object") return acc;
  if (Array.isArray(node)) {
    for (const item of node) findNodes(item, predicate, acc);
    return acc;
  }
  if (predicate(node)) acc.push(node);
  if (Array.isArray(node.children)) findNodes(node.children, predicate, acc);
  return acc;
}

function buttonLabels(tree) {
  return findNodes(tree, (node) => node.type === "button").map((node) => flattenText(node).trim());
}

function renderSettings(values = [], subject = { kind: "bundle", pkg: { name: MODULE_ID } }) {
  const { registrations, setInitialState } = register();
  const bundle = registrations.find((entry) => entry.meta.name === "plugins.bundle.settings");
  assert.ok(bundle);
  setInitialState(values);
  const tree = bundle.component(subject ? { subject } : {});
  return tree;
}

const compiledState = {
  engines: [
    {
      id: "comfyui-main",
      name: "ComfyUI",
      adapter: "comfyui",
      adapterReady: true,
      root: "D:/ComfyUI",
      models: [
        {
          id: "model-a",
          name: "Flux Dev",
          family: "flux",
          minVramGb: 12,
          status: "ready",
          workflows: [
            { id: "wf-t2i", name: "文生图", task: "t2i" },
            { id: "wf-edit", name: "图生图", task: "i2i" },
          ],
        },
        {
          id: "model-b",
          name: "SDXL Base",
          family: "sdxl",
          minVramGb: 8,
          status: "ready",
          workflows: [],
        },
      ],
    },
  ],
  active: { engineId: "comfyui-main", modelId: "model-a", workflowId: "wf-edit" },
  hardware: { gpus: [{ name: "RTX 4090", vramTotalMb: 24576 }], ramGb: 64, diskFreeGb: 200 },
};

const onlineService = {
  state: "online",
  online: true,
  owned: true,
  url: "http://127.0.0.1:8188",
  source: "owned",
  pid: 1234,
  logPath: "D:/logs/comfy.log",
  error: null,
  supported: true,
  engineId: "comfyui-main",
  engineName: "ComfyUI",
  adapter: "comfyui",
};

const builtinCatalog = {
  frameworks: [{ id: "comfyui", name: "ComfyUI", adapterReady: true }],
  models: [{ id: "model-a", name: "Flux Dev", family: "flux", minVramGb: 12 }],
};

test("image-generation exposes its settings in both settings and plugin detail pages", () => {
  const { loaded, mod, registrations, injections, localeNamespaces } = register();
  assert.equal(loaded.id, MODULE_ID);
  assert.ok(injections.includes("settings.section"));
  assert.ok(injections.includes("plugins.bundle.settings"));
  const section = registrations.find((entry) => entry.meta.name === "settings.section");
  const bundle = registrations.find((entry) => entry.meta.name === "plugins.bundle.settings");
  assert.ok(section);
  assert.ok(bundle);
  assert.equal(section.meta.id, "dsh-image-generation-ks-settings");
  assert.equal(section.meta.locale, "dsh-image-generation-ks");
  assert.deepEqual(localeNamespaces, ["dsh-image-generation-ks"]);
  assert.equal(bundle.meta.id, "image-generation-bundle-settings");
  assert.equal(bundle.meta.order, 120);
  assert.equal(section.component, bundle.component);
  assert.equal(
    bundle.component({ subject: { kind: "bundle", pkg: { name: "@other/plugin" } } }),
    null,
    "other plugin detail pages must not render the image-generation settings",
  );
  assert.equal(
    bundle.component({ subject: { kind: "row", pkg: { name: MODULE_ID }, row: { id: "x" } } }),
    null,
    "component rows must not render the full settings page",
  );
  assert.equal(mod.inject.length, 2);
});

test("settings page renders the emblem, service controls and selectable model list", () => {
  const tree = renderSettings([
    compiledState,
    onlineService,
    "comfyui-main",
    "",
    "",
    "",
    "",
    builtinCatalog,
    "comfyui",
    "model-a",
  ]);

  assert.equal(tree.type, "section");
  assert.match(tree.props.className, /isg-frame/);
  assert.match(tree.props.className, /isg-bundle-frame/);
  const text = flattenText(tree);
  assert.match(text, /图像生成 \(KS\)/);
  assert.match(text, /COMFYUI 服务/);
  assert.match(text, /ComfyUI 运行中/);
  assert.match(text, /Flux Dev/);
  assert.match(text, /SDXL Base/);
  assert.match(text, /RTX 4090/);

  const images = findNodes(tree, (node) => node.type === "img");
  const emblem = images.find((img) => img.props.src === `${API}/asset/emblem`);
  assert.ok(emblem, "header emblem uses the plugin asset route");
  const fallbackTarget = { src: emblem.props.src, dataset: {}, style: {} };
  emblem.props.onError({ currentTarget: fallbackTarget });
  assert.match(fallbackTarget.src, /^data:image\/png;base64,/);
  assert.equal(fallbackTarget.dataset.emblemFallback, "1");

  const labels = buttonLabels(tree);
  for (const label of ["启动服务", "关闭服务", "打开 ComfyUI 网页", "刷新", "设为当前模型"]) {
    assert.ok(labels.includes(label), `missing button: ${label}`);
  }
  assert.ok(findNodes(tree, (node) => node.props && node.props["aria-label"] === "ComfyUI 服务开关").length > 0);

  const workflowSelect = findNodes(tree, (node) => node.type === "select" && node.props["aria-label"] === "当前工作流");
  assert.equal(workflowSelect.length, 1);
  assert.equal(workflowSelect[0].props.value, "wf-edit");
  const options = findNodes(workflowSelect[0], (node) => node.type === "option");
  assert.deepEqual(options.map((option) => option.props.value), ["wf-t2i", "wf-edit"]);

  assert.equal(findNodes(tree, (node) => node.props && node.props["data-current"] === "true").length, 1);
  assert.equal(findNodes(tree, (node) => node.props && node.props["data-current"] === "true")[0].props.className, "isg-model");
});

test("offline service disables close/open and the bundled page uses no outer padding", () => {
  const offline = { ...onlineService, state: "offline", online: false, owned: false, url: null };
  const tree = renderSettings([
    compiledState,
    offline,
    "comfyui-main",
    "",
    "",
    "",
    "",
    builtinCatalog,
    "comfyui",
    "model-a",
  ]);
  const text = flattenText(tree);
  assert.match(text, /ComfyUI 未运行/);
  const buttons = findNodes(tree, (node) => node.type === "button");
  const byLabel = (label) => buttons.find((node) => flattenText(node).trim() === label);
  assert.equal(byLabel("启动服务").props.disabled, false);
  assert.equal(byLabel("关闭服务").props.disabled, true);
  assert.equal(byLabel("打开 ComfyUI 网页").props.disabled, true);

  const standalone = renderSettings([
    compiledState,
    offline,
    "comfyui-main",
    "",
    "",
    "",
    "",
    builtinCatalog,
    "comfyui",
    "model-a",
  ], null);
  assert.ok(standalone.props.className.includes("isg-frame"));
  assert.ok(!standalone.props.className.includes("isg-bundle-frame"));
});
