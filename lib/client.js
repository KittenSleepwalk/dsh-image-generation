/**
 * Web 客户端半：在设置页注册一个「图像生成」分区。
 *
 * 功能（全部是静态逻辑，不调用 LLM）：
 *   - 显示 ComfyUI 运行状态与显存
 *   - 「打开 ComfyUI 前端」：新标签页打开
 *   - 「启动并打开」：让宿主确保 ComfyUI 在跑，再用系统默认浏览器打开（desktop 场景）
 *   - 本地模型清单：切换档位使用的模型、删除不用的模型
 *   - 关键词搜索仓库 → 查看文件 → 下载
 *
 * 这个文件是 DSH 的客户端 bundle 格式（window.__ModuleLoader__.load + factory），
 * 不经过打包器；只 require 平台内置的 react。
 */
window.__ModuleLoader__.load({
  id: '@kittensleepwalk/dsh-image-generation',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect

    // ─── settings-page-ui v1.1.4 · 唯一样式源（templates/kit 原样粘贴，勿手改） ───
/*!
 * settings-page-ui · 单文件组件库（v1.1.4）
 * 由 scripts/build-kit.mjs 生成；请改 templates/components/*.js 或 templates/styles/settings-page-ui.css 后重新生成。
 *
 * DSH 插件内用法（无需构建器，整段粘贴到 client.js 的 factory 模块作用域）：
 *   var spu = createSettingsPageUI(React);
 *   var PageFrame = spu.PageFrame;
 *   var PageHeader = spu.PageHeader;
 *   var unmountCss = mountSettingsPageUIStyle(document, 'my-plugin-settings-style');
 *   // 渲染：React.createElement(PageFrame, null, React.createElement(PageHeader, { title: '…' }))
 *   // 卸载插件时调用 unmountCss() 移除样式。
 *
 * 独立页面/其他宿主：在 .spu-frame 上提供 --dsw-alias-*（或 --dsh-*）主题令牌，或使用
 * preview/preview.html 里的示例令牌。样式类名统一以 spu- 开头。
 */
var SETTINGS_PAGE_UI_VERSION = "1.1.4";
var SETTINGS_PAGE_UI_CSS = "/*\n * 设置页 UI 标准 · 唯一样式源\n * 约定：所有选择器都位于 .spu-frame 作用域；颜色一律引用 --spu-* 令牌。\n * 组件不得自行添加同义词类名；修改后运行 node scripts/build-kit.mjs 重新生成 kit。\n */\n.spu-frame{--spu-line:var(--dsw-alias-border-l2,rgba(127,127,127,.24));--spu-fill:var(--dsw-alias-fill-subtle,rgba(127,127,127,.055));--spu-hover:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.11));--spu-text:var(--dsw-alias-label-primary,var(--dsh-text-primary,inherit));--spu-muted:var(--dsw-alias-label-secondary,var(--dsh-text-secondary,#6b7280));--spu-ok:var(--dsw-alias-state-success-primary,#16a34a);--spu-danger:var(--dsw-alias-danger,#dc2626);--spu-menu:var(--dsw-alias-bg-elevated,var(--dsh-bg-elevated,Canvas));--spu-shadow-soft:0 2px 6px rgba(0,0,0,.2);--spu-shadow-menu:0 10px 28px rgba(0,0,0,.16);position:relative;box-sizing:border-box;width:100%;max-width:960px;margin:0 auto;padding:0 24px 48px;color:var(--spu-text);font-size:13px;line-height:1.55;text-align:left;font-variant-numeric:tabular-nums}\n.spu-frame *,.spu-frame *::before,.spu-frame *::after{box-sizing:border-box}\n.spu-frame .spu-header{display:flex;align-items:flex-start;justify-content:space-between;gap:24px;padding:8px 0 18px;border-bottom:1px solid var(--spu-line)}\n.spu-frame .spu-title{margin:0 0 6px;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:.01em}\n.spu-frame .spu-lede{margin:0;max-width:60ch;color:var(--spu-muted);font-size:13px}\n.spu-frame .spu-mark-slot{flex:0 0 auto;display:block;width:66px;height:66px;border-radius:50%;overflow:hidden;filter:drop-shadow(var(--spu-shadow-soft));user-select:none}\n.spu-frame .spu-mark-slot>*{display:block;width:100%;height:100%;object-fit:cover}\n.spu-frame .spu-section-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px;margin:26px 0 10px}\n.spu-frame .spu-section-title{margin:0;font-size:14px;font-weight:600;letter-spacing:.02em}\n.spu-frame .spu-section-aside{color:var(--spu-muted);font-size:12px;white-space:nowrap}\n.spu-frame .spu-panel{border:1px solid var(--spu-line);border-radius:14px;background:var(--spu-fill)}\n.spu-frame .spu-panel-pad{padding:16px 18px}\n.spu-frame .spu-row{display:grid;grid-template-columns:minmax(180px,1fr) minmax(220px,1.1fr);gap:10px 24px;align-items:center;padding:14px 18px;border-bottom:1px solid var(--spu-line)}\n.spu-frame .spu-row:last-child{border-bottom:0}\n.spu-frame .spu-row-main{display:flex;align-items:flex-start;gap:10px;min-width:0}\n.spu-frame .spu-row-name{font-size:13px;font-weight:600;line-height:1.4}\n.spu-frame .spu-row-desc{color:var(--spu-muted);font-size:12px;line-height:1.5;margin-top:2px;overflow-wrap:anywhere}\n.spu-frame .spu-row-control{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0}\n.spu-frame .spu-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}\n.spu-frame .spu-status-dot{width:8px;height:8px;border-radius:50%;margin-top:6px;background:var(--spu-muted);flex:0 0 auto}\n.spu-frame .spu-status-dot[data-tone=ok]{background:var(--spu-ok);box-shadow:0 0 0 3px color-mix(in srgb,var(--spu-ok) 13%,transparent)}\n.spu-frame .spu-status-dot[data-tone=error]{background:var(--spu-danger)}\n.spu-frame .spu-segmented{display:inline-flex;align-items:center;gap:2px;max-width:100%;padding:3px;border:1px solid var(--spu-line);border-radius:999px;background:var(--spu-fill)}\n.spu-frame .spu-segmented-btn{appearance:none;-webkit-appearance:none;border:0;border-radius:999px;background:transparent;color:var(--spu-muted);font:inherit;font-size:12px;line-height:1;padding:8px 12px;cursor:pointer;white-space:nowrap;transition:background 140ms ease,color 140ms ease}\n.spu-frame .spu-segmented-btn:hover:not(:disabled){color:var(--spu-text);background:var(--spu-hover)}\n.spu-frame .spu-segmented-btn[data-active=true]{background:color-mix(in srgb,var(--spu-ok) 12%,transparent);color:var(--spu-ok);font-weight:600}\n.spu-frame .spu-segmented-btn:disabled{opacity:.52;cursor:default}\n.spu-frame .spu-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:0 13px;border:1px solid var(--spu-line);border-radius:8px;background:transparent;color:var(--spu-text);font:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;white-space:nowrap;transition:background 140ms ease,border-color 140ms ease}\n.spu-frame .spu-btn:hover:not(:disabled){background:var(--spu-hover)}\n.spu-frame .spu-btn[data-primary=true]{border-color:color-mix(in srgb,var(--spu-ok) 40%,var(--spu-line));background:color-mix(in srgb,var(--spu-ok) 8%,transparent);color:var(--spu-ok)}\n.spu-frame .spu-btn[data-primary=true]:hover:not(:disabled){background:color-mix(in srgb,var(--spu-ok) 14%,transparent)}\n.spu-frame .spu-btn:disabled{opacity:.48;cursor:default}\n.spu-frame .spu-btn:focus-visible,.spu-frame .spu-segmented-btn:focus-visible,.spu-frame .spu-select:focus-visible,.spu-frame .spu-fold-head:focus-visible{outline:2px solid color-mix(in srgb,var(--spu-ok) 65%,var(--spu-text));outline-offset:2px}\n.spu-frame .spu-select-wrap{position:relative;min-width:0;width:100%}\n.spu-frame .spu-select{appearance:none;-webkit-appearance:none;display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;height:36px;padding:0 11px;border:1px solid var(--spu-line);border-radius:9px;background:var(--spu-menu);color:var(--spu-text);font:inherit;font-size:12px;line-height:1;cursor:pointer;text-align:left;transition:background 140ms ease,border-color 140ms ease}\n.spu-frame .spu-select:hover:not(:disabled){background:var(--spu-hover)}\n.spu-frame .spu-select[aria-expanded=true]{border-color:color-mix(in srgb,var(--spu-ok) 48%,var(--spu-line));background:var(--spu-hover)}\n.spu-frame .spu-select:disabled{opacity:.48;cursor:default}\n.spu-frame .spu-select-value{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.spu-frame .spu-select-value[data-placeholder=true]{color:var(--spu-muted)}\n.spu-frame .spu-chevron{flex:0 0 auto;width:6px;height:6px;margin:0 2px 3px 0;border-right:1.5px solid var(--spu-muted);border-bottom:1.5px solid var(--spu-muted);transform:rotate(45deg);transition:transform 120ms ease,margin 120ms ease}\n.spu-frame .spu-select[aria-expanded=true] .spu-chevron,.spu-frame .spu-fold[data-open=true] .spu-chevron{transform:rotate(225deg);margin-bottom:-2px}\n.spu-frame .spu-select-menu{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:30;padding:4px;border:1px solid var(--spu-line);border-radius:11px;background:var(--spu-menu);box-shadow:var(--spu-shadow-menu);max-height:240px;overflow:auto}\n.spu-frame .spu-select-option{appearance:none;-webkit-appearance:none;display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;padding:8px 9px;border:0;border-radius:8px;background:transparent;color:var(--spu-text);font:inherit;font-size:12px;line-height:1.3;text-align:left;cursor:pointer}\n.spu-frame .spu-select-option:hover,.spu-frame .spu-select-option:focus-visible{background:var(--spu-hover);outline:2px solid color-mix(in srgb,var(--spu-ok) 55%,transparent);outline-offset:-2px}\n.spu-frame .spu-select-option:disabled{opacity:.45;cursor:default;background:transparent}\n.spu-frame .spu-select-option[data-selected=true]{color:var(--spu-ok)}\n.spu-frame .spu-option-main{display:flex;flex-direction:column;gap:2px;min-width:0}\n.spu-frame .spu-option-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}\n.spu-frame .spu-select-option[data-selected=true] .spu-option-name{font-weight:600}\n.spu-frame .spu-option-meta{font-size:11px;color:var(--spu-muted);font-weight:400}\n.spu-frame .spu-option-check{flex:0 0 auto;font-size:11px}\n.spu-frame .spu-hint{font-size:11px;line-height:1.45;color:var(--spu-muted);overflow-wrap:anywhere}\n.spu-frame .spu-hint[data-tone=error]{color:var(--spu-danger)}\n.spu-frame .spu-hint[data-tone=success]{color:var(--spu-ok)}\n.spu-frame .spu-notice{margin-top:12px;padding:10px 12px;border:1px solid var(--spu-line);border-radius:10px;color:var(--spu-muted);background:var(--spu-fill);font-size:12px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}\n.spu-frame .spu-notice[data-tone=error]{border-color:color-mix(in srgb,var(--spu-danger) 35%,var(--spu-line));color:var(--spu-danger);background:color-mix(in srgb,var(--spu-danger) 7%,transparent)}\n.spu-frame .spu-notice[data-tone=success]{border-color:color-mix(in srgb,var(--spu-ok) 35%,var(--spu-line));color:var(--spu-ok);background:color-mix(in srgb,var(--spu-ok) 7%,transparent)}\n.spu-frame .spu-empty{display:flex;align-items:flex-start;gap:10px;padding:18px;color:var(--spu-muted);font-size:12px}\n.spu-frame .spu-empty-mark{flex:0 0 auto;display:block;width:22px;height:22px;opacity:.85}\n.spu-frame .spu-empty-mark>*{display:block;width:100%;height:100%;object-fit:contain}\n.spu-frame .spu-empty-main{min-width:0}\n.spu-frame .spu-empty-title{color:var(--spu-text);font-size:12px;font-weight:600;line-height:1.5;overflow-wrap:anywhere}\n.spu-frame .spu-empty-desc{margin-top:2px;color:var(--spu-muted);font-size:12px;line-height:1.55;overflow-wrap:anywhere}\n.spu-frame .spu-empty-action{margin-top:10px}\n.spu-frame .spu-fold{margin-top:16px;border:1px solid var(--spu-line);border-radius:14px;background:var(--spu-fill)}\n.spu-frame .spu-fold-head{appearance:none;-webkit-appearance:none;display:flex;align-items:center;gap:10px;width:100%;padding:12px 16px;border:0;border-radius:14px;background:transparent;color:var(--spu-text);font:inherit;text-align:left;cursor:pointer}\n.spu-frame .spu-fold-head:hover{background:var(--spu-hover)}\n.spu-frame .spu-fold-title{font-size:12px;font-weight:600}\n.spu-frame .spu-fold-meta{display:inline-flex;align-items:center;gap:12px;margin-left:auto}\n.spu-frame .spu-fold-summary{color:var(--spu-muted);font-size:11px;white-space:nowrap}\n.spu-frame .spu-fold-body{padding:0 16px 14px 48px;color:var(--spu-muted);font-size:12px;line-height:1.65}\n.spu-frame .spu-fold-body p{margin:0;max-width:74ch}\n@media (max-width:720px){\n.spu-frame{padding:0 16px 40px}\n.spu-frame .spu-header{gap:16px}\n.spu-frame .spu-title{font-size:20px}\n.spu-frame .spu-mark-slot{width:54px;height:54px}\n.spu-frame .spu-row{grid-template-columns:1fr;gap:8px;padding:13px 16px}\n.spu-frame .spu-panel-pad{padding:14px 16px}\n.spu-frame .spu-fold-body{padding-left:16px}\n}\n@media (prefers-reduced-motion:reduce){\n.spu-frame .spu-segmented-btn,.spu-frame .spu-btn,.spu-frame .spu-select,.spu-frame .spu-chevron{transition:none}\n}";

/*
 * PageFrame（页框）
 * 作用：设置页的根容器，提供 .spu-frame 样式作用域与版心（最大 960px）。
 * 用法：把整页内容放进 PageFrame；框架外不要再写任何 .spu-* 类名。
 * 参数：
 *   children  页面内容（通常是 PageHeader、SectionHead、Panel、Fold 等）。
 */
function createPageFrame(React) {
  return function PageFrame(props) {
    return React.createElement(
      'section',
      { className: 'spu-frame' },
      props.children
    );
  };
}

/*
 * PageHeader（页头）
 * 作用：页面标题、引导语与徽记位。一个页面只出现一次。
 * 参数：
 *   title      页面标题（必填，字符串，建议 6–14 字）
 *   lede       标题下的一句引导语（可选，建议 10–40 字）
 *   mark       徽记节点（可选；原尺寸 PNG 或 SVG；由插件提供）
 *   markLabel  徽记的无障碍名称（可选；没有名称时视为装饰）
 * 约束：徽记只在这里出现一次；不要在别处重复放品牌图。
 */
function createPageHeader(React) {
  return function PageHeader(props) {
    var mark = props.mark
      ? React.createElement(
          'span',
          {
            className: 'spu-mark-slot',
            role: props.markLabel ? 'img' : undefined,
            'aria-label': props.markLabel || undefined,
            'aria-hidden': props.markLabel ? undefined : 'true',
          },
          props.mark
        )
      : null;

    return React.createElement(
      'header',
      { className: 'spu-header' },
      React.createElement(
        'div',
        null,
        React.createElement('h2', { className: 'spu-title' }, props.title),
        props.lede
          ? React.createElement('p', { className: 'spu-lede' }, props.lede)
          : null
      ),
      mark
    );
  };
}

/*
 * BrandMarkSlot（徽记位）
 * 作用：在任意位置放一个 66px 的圆形徽记（移动端 54px）。
 * 参数：
 *   children  徽记节点（必填；<img>、<svg> 等）
 *   label     无障碍名称（可选；缺省视为装饰，加 aria-hidden）
 * 约定：品牌徽记只应出现在 PageHeader 中；本组件供确实需要独立徽记位的场景使用。
 */
function createBrandMarkSlot(React) {
  return function BrandMarkSlot(props) {
    return React.createElement(
      'span',
      {
        className: 'spu-mark-slot',
        role: props.label ? 'img' : undefined,
        'aria-label': props.label || undefined,
        'aria-hidden': props.label ? undefined : 'true',
      },
      props.children
    );
  };
}

/*
 * NavigationMark（导航徽）
 * 作用：设置菜单栏（设置导航）里的图标。用 CSS mask 承接颜色：
 *       线稿层随宿主导航文字 currentColor（浅色/深色自动适配），
 *       可选的强调层（如橙色火焰）用固定 accentColor 叠在上方。
 * 参数：
 *   src          基础层图标 URL（必填；透明底 alpha 蒙版 PNG 或 SVG，任意宽高比）
 *   size         像素尺寸（可选，默认 16；仅正数生效）
 *   accentSrc    可选：强调层蒙版 URL；不传则只渲染单色 src 层（向后兼容）
 *   accentColor  可选：强调层颜色；默认 '#F47910'（默认 logo 的橙焰色），自己换图时传自己的颜色
 * 约定：
 *   - 图标是装饰性的，总是 aria-hidden；读屏名称由宿主设置导航的文字提供。
 *   - 所有样式内联，因为该组件渲染在 .spu-frame 之外的宿主 chrome；
 *     不依赖外部 CSS，也不在组件里写死资源路径（默认强调色除外）。
 *   - 蒙版由 mask-size:contain 居中显示；请先裁掉多余的透明边（可留 0–3% 安全边），
 *     否则 16px 槽位里图形会显小。非方形蒙版会在槽位内自然留出上下或左右空隙。
 *   - 只用于菜单栏/导航图标；页面里的完整彩色徽记用 PageHeader.mark。
 */
function createNavigationMark(React) {
  function maskUrl(src) {
    // \u0022 = 双引号，\u005c = 反斜杠；避免正则字面量里的引号干扰静态审计的注释剥离。
    return 'url("' + String(src).replace(/[\u0022\u005c]/g, '\\$&') + '")';
  }

  function layerStyle(mask, backgroundColor) {
    return {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      backgroundColor: backgroundColor,
      WebkitMaskImage: mask,
      maskImage: mask,
      WebkitMaskRepeat: 'no-repeat',
      maskRepeat: 'no-repeat',
      WebkitMaskPosition: 'center',
      maskPosition: 'center',
      WebkitMaskSize: 'contain',
      maskSize: 'contain',
    };
  }

  return function NavigationMark(props) {
    var src = props && props.src;
    if (!src) {
      if (typeof console !== 'undefined') console.warn('[spu] NavigationMark 需要 src。');
      return null;
    }
    var size = props && Number(props.size) > 0 ? Number(props.size) : 16;
    var mask = maskUrl(src);
    var accentSrc = props && props.accentSrc;

    // 单层（原有用法）：外层直接带 mask + currentColor。
    if (!accentSrc) {
      return React.createElement('span', {
        className: 'spu-nav-mark',
        'aria-hidden': 'true',
        style: {
          display: 'inline-block',
          width: size,
          height: size,
          flex: '0 0 auto',
          verticalAlign: 'middle',
          backgroundColor: 'currentColor',
          WebkitMaskImage: mask,
          maskImage: mask,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskPosition: 'center',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
        },
      });
    }

    // 双层（线稿 + 强调色）：外层定尺寸，内层各用一张 alpha 蒙版。
    var accentColor = props && props.accentColor ? String(props.accentColor) : '#F47910';
    var accentMask = maskUrl(accentSrc);
    return React.createElement('span', {
      className: 'spu-nav-mark',
      'aria-hidden': 'true',
      style: {
        position: 'relative',
        display: 'inline-block',
        width: size,
        height: size,
        flex: '0 0 auto',
        verticalAlign: 'middle',
      },
    },
      React.createElement('span', {
        className: 'spu-nav-mark-line',
        'aria-hidden': 'true',
        style: layerStyle(mask, 'currentColor'),
      }),
      React.createElement('span', {
        className: 'spu-nav-mark-flame',
        'aria-hidden': 'true',
        style: layerStyle(accentMask, accentColor),
      })
    );
  };
}

/*
 * SectionHead（章节签）
 * 作用：给一组面板/行一个章节标题，右侧可放数量或补充说明。
 * 参数：
 *   title  章节标题（必填）
 *   aside  右侧补充说明（可选，字符串或节点；与 count 二选一）
 *   count  右侧数量（可选，数字；等价于 aside）
 */
function createSectionHead(React) {
  return function SectionHead(props) {
    var meta =
      props.aside !== undefined && props.aside !== null
        ? props.aside
        : props.count;
    return React.createElement(
      'div',
      { className: 'spu-section-head' },
      React.createElement('h3', { className: 'spu-section-title' }, props.title),
      meta !== undefined && meta !== null
        ? React.createElement('span', { className: 'spu-section-aside' }, meta)
        : null
    );
  };
}

/*
 * Panel（面板）
 * 作用：承载一组 Row、空态或一段说明的容器；用边框分组，不再嵌套卡片。
 * 参数：
 *   children  面板内容（必填）
 *   padded    为 true 时给面板加统一内边距；里面放 Row 时保持 false（默认）
 *   label     面板的无障碍名称（可选；作为 group 的 aria-label）
 */
function createPanel(React) {
  return function Panel(props) {
    return React.createElement(
      'div',
      {
        className: 'spu-panel' + (props.padded ? ' spu-panel-pad' : ''),
        role: props.label ? 'group' : undefined,
        'aria-label': props.label || undefined,
      },
      props.children
    );
  };
}

/*
 * Row（行）
 * 作用：一行「名称 + 说明 + 控件 + 提示」。左侧是身份与解释，右侧是操作。
 * 参数：
 *   leading     名称前的前导节点（可选；通常是 StatusDot）
 *   name        行名称（必填，字符串或节点）
 *   description 名称下的说明（可选）
 *   control     右侧控件（可选；通常是 SegmentedActions / SelectMenu / Button）
 *   hint        控件下的提示（可选；字符串或节点）
 *   hintTone    提示语气：muted（默认）| error | success
 */
function createRow(React) {
  return function Row(props) {
    var hintTone = props.hintTone || 'muted';
    return React.createElement(
      'div',
      { className: 'spu-row' },
      React.createElement(
        'div',
        { className: 'spu-row-main' },
        props.leading || null,
        React.createElement(
          'div',
          null,
          React.createElement('div', { className: 'spu-row-name' }, props.name),
          props.description
            ? React.createElement(
                'div',
                { className: 'spu-row-desc' },
                props.description
              )
            : null
        )
      ),
      React.createElement(
        'div',
        { className: 'spu-row-control' },
        props.control || null,
        props.hint
          ? React.createElement(
              'span',
              { className: 'spu-hint', 'data-tone': hintTone },
              props.hint
            )
          : null
      )
    );
  };
}

/*
 * StatusDot（状态点）
 * 作用：用颜色表达运行状态；颜色之外必须有文字（名称、提示或状态文案）。
 * 参数：
 *   tone   muted（默认）| ok | error
 *   label  无障碍名称（可选；提供时朗读，缺省视为装饰）
 */
function createStatusDot(React) {
  return function StatusDot(props) {
    return React.createElement('span', {
      className: 'spu-status-dot',
      'data-tone': props.tone || 'muted',
      role: props.label ? 'img' : undefined,
      'aria-label': props.label || undefined,
      'aria-hidden': props.label ? undefined : 'true',
    });
  };
}

/*
 * Button（线钮）
 * 作用：设置页里的文字按钮；主操作全页只出现一次（variant="primary"）。
 * 参数：
 *   children  按钮文案（必填）
 *   variant   default（默认）| primary
 *   disabled  是否禁用（默认 false）
 *   onClick   点击回调
 *   title     悬停说明（可选）
 *   type      原生 type，默认 "button"
 */
function createButton(React) {
  return function Button(props) {
    return React.createElement(
      'button',
      {
        type: props.type || 'button',
        className: 'spu-btn',
        'data-primary': props.variant === 'primary' ? 'true' : 'false',
        disabled: !!props.disabled,
        title: props.title,
        onClick: props.onClick,
      },
      props.children
    );
  };
}

/*
 * SegmentedActions（分流键）
 * 作用：互斥二选一的动作开关（不是复选框，也不是模式切换）。共用一个胶囊外框。
 * 参数：
 *   label    无障碍名称（必填；供读屏说明这一组在切换什么）
 *   options  恰好两个选项：[{ id, label, disabled?, title? }, { id, label, disabled?, title? }]
 *            左右顺序固定；不要传入第三个选项，也不要传空数组。
 *   value    当前选项的 id（可选；id 不匹配时不选中任何一侧）
 *   onChange 点击可用选项时回调 (id)
 * 约束：只有正在生效的一侧使用绿色；禁用时仍保留当前激活状态。
 */
function createSegmentedActions(React) {
  return function SegmentedActions(props) {
    var options = Array.isArray(props.options) ? props.options : [];
    if (
      options.length !== 2 ||
      !options[0] ||
      !options[1] ||
      options[0].id === options[1].id
    ) {
      if (typeof console !== 'undefined' && console.error) {
        console.error('[spu] SegmentedActions 需要恰好 2 个 id 不同的选项。');
      }
      return null;
    }
    var value = props.value;
    var valid =
      value === options[0].id || value === options[1].id ? value : null;
    return React.createElement(
      'span',
      {
        className: 'spu-segmented',
        role: 'group',
        'aria-label': props.label,
      },
      options.map(function (option) {
        var active = valid !== null && value === option.id;
        return React.createElement(
          'button',
          {
            key: option.id,
            type: 'button',
            className: 'spu-segmented-btn',
            'data-active': active ? 'true' : 'false',
            'aria-pressed': active,
            disabled: !!option.disabled,
            title: option.title,
            onClick: function () {
              if (!option.disabled && props.onChange) {
                props.onChange(option.id);
              }
            },
          },
          option.label
        );
      })
    );
  };
}

/*
 * SelectMenu（溪选）
 * 作用：下拉单选控件，替代原生 <select>；选项可带一行补充信息。
 * 参数：
 *   label       无障碍名称（必填；也是展开后 listbox 的名称）
 *   value       已选选项 id（可选）
 *   options     选项数组 [{ id, name, meta?, title?, disabled? }]；空数组时控件禁用
 *   placeholder 没有选中项或没有可选项时展示的文案（建议始终传入）
 *   disabled    是否禁用（默认 false）
 *   onChange    选中变化时回调 (id)；重复选中不会触发
 * 键盘：Enter/Space 展开；↑/↓ 移动并循环；Home/End 到首尾；Esc 关闭并把焦点还给触发器。
 * 其它：点击菜单外部关闭；关闭后焦点回到触发器；不使用原生 <select>。
 */
function createSelectMenu(React) {
  return function SelectMenu(props) {
    var options = Array.isArray(props.options) ? props.options : [];
    var disabled = !!props.disabled || options.length === 0;
    var state = React.useState(false);
    var openState = state[0];
    var setOpen = state[1];
    var rootRef = React.useRef(null);
    var triggerRef = React.useRef(null);
    var optionRefs = React.useRef([]);
    var isOpen = openState && !disabled;
    var selected = null;
    var i;
    for (i = 0; i < options.length; i++) {
      if (options[i].id === props.value) {
        selected = options[i];
        break;
      }
    }

    React.useEffect(
      function () {
        if (!isOpen) return;
        var doc =
          (rootRef.current && rootRef.current.ownerDocument) || document;
        function onPointerDown(event) {
          if (rootRef.current && !rootRef.current.contains(event.target)) {
            setOpen(false);
          }
        }
        function onDocumentKeyDown(event) {
          if (event.key === 'Escape') {
            setOpen(false);
            if (triggerRef.current && triggerRef.current.focus) {
              triggerRef.current.focus();
            }
          }
        }
        doc.addEventListener('mousedown', onPointerDown);
        doc.addEventListener('keydown', onDocumentKeyDown);

        var nodes = optionRefs.current;
        var target = null;
        for (var j = 0; j < options.length; j++) {
          if (
            nodes[j] &&
            !nodes[j].disabled &&
            selected &&
            options[j].id === selected.id
          ) {
            target = nodes[j];
            break;
          }
        }
        if (!target) {
          for (var k = 0; k < options.length; k++) {
            if (nodes[k] && !nodes[k].disabled) {
              target = nodes[k];
              break;
            }
          }
        }
        if (target && target.focus) target.focus();

        return function () {
          doc.removeEventListener('mousedown', onPointerDown);
          doc.removeEventListener('keydown', onDocumentKeyDown);
        };
      },
      [isOpen]
    );

    function selectOption(option) {
      setOpen(false);
      if (option.id !== props.value && props.onChange) {
        props.onChange(option.id);
      }
      if (triggerRef.current && triggerRef.current.focus) {
        triggerRef.current.focus();
      }
    }

    function onMenuKeyDown(event) {
      var key = event.key;
      if (key === 'Escape') {
        setOpen(false);
        if (triggerRef.current && triggerRef.current.focus) {
          triggerRef.current.focus();
        }
        return;
      }
      if (
        key !== 'ArrowDown' &&
        key !== 'ArrowUp' &&
        key !== 'Home' &&
        key !== 'End'
      ) {
        return;
      }
      var nodes = [];
      for (var k = 0; k < options.length; k++) {
        var node = optionRefs.current[k];
        if (node && !node.disabled) nodes.push(node);
      }
      if (!nodes.length) return;
      event.preventDefault();
      var index = nodes.indexOf(event.target);
      if (index < 0) index = 0;
      var next = index;
      if (key === 'ArrowDown') next = (index + 1) % nodes.length;
      else if (key === 'ArrowUp') {
        next = (index - 1 + nodes.length) % nodes.length;
      } else if (key === 'Home') next = 0;
      else if (key === 'End') next = nodes.length - 1;
      if (nodes[next] && nodes[next].focus) nodes[next].focus();
    }

    var display = selected
      ? selected.name
      : props.placeholder || '';
    var triggerTitle = selected
      ? selected.title || selected.name
      : props.placeholder || undefined;

    return React.createElement(
      'div',
      { className: 'spu-select-wrap', ref: rootRef },
      React.createElement(
        'button',
        {
          type: 'button',
          ref: triggerRef,
          className: 'spu-select',
          disabled: disabled,
          'aria-haspopup': 'listbox',
          'aria-expanded': isOpen,
          'aria-label': props.label,
          title: triggerTitle,
          onClick: function () {
            if (!disabled) setOpen(!openState);
          },
        },
        React.createElement(
          'span',
          {
            className: 'spu-select-value',
            'data-placeholder': selected ? 'false' : 'true',
          },
          display
        ),
        React.createElement('span', {
          className: 'spu-chevron',
          'aria-hidden': 'true',
        })
      ),
      isOpen
        ? React.createElement(
            'div',
            {
              className: 'spu-select-menu',
              role: 'listbox',
              'aria-label': props.label,
              onKeyDown: onMenuKeyDown,
            },
            options.map(function (option, index) {
              var active = !!selected && selected.id === option.id;
              var optionTitle =
                option.title ||
                (option.meta ? option.name + ' · ' + option.meta : option.name);
              return React.createElement(
                'button',
                {
                  key: option.id,
                  ref: function (node) {
                    optionRefs.current[index] = node;
                  },
                  type: 'button',
                  role: 'option',
                  className: 'spu-select-option',
                  'aria-selected': active,
                  'data-selected': active ? 'true' : 'false',
                  disabled: !!option.disabled,
                  title: optionTitle,
                  onClick: function () {
                    selectOption(option);
                  },
                },
                React.createElement(
                  'span',
                  { className: 'spu-option-main' },
                  React.createElement(
                    'span',
                    { className: 'spu-option-name' },
                    option.name
                  ),
                  option.meta
                    ? React.createElement(
                        'span',
                        { className: 'spu-option-meta' },
                        option.meta
                      )
                    : null
                ),
                active
                  ? React.createElement(
                      'span',
                      {
                        className: 'spu-option-check',
                        'aria-hidden': 'true',
                      },
                      '✓'
                    )
                  : null
              );
            })
          )
        : null
    );
  };
}

/*
 * Notice（提示条）
 * 作用：显示一条结果/错误/说明；不承载操作按钮。
 * 参数：
 *   children  提示内容（必填；空内容不渲染）
 *   tone      error | info（默认）| success
 *   role      覆盖默认的无障碍角色；error 默认 alert，其余默认 status
 */
function createNotice(React) {
  return function Notice(props) {
    var tone = props.tone || 'info';
    var content = props.children;
    if (content === undefined || content === null || content === '' || content === false) {
      return null;
    }
    return React.createElement(
      'div',
      {
        className: 'spu-notice',
        'data-tone': tone,
        role: props.role || (tone === 'error' ? 'alert' : 'status'),
      },
      content
    );
  };
}

/*
 * EmptyState（空态）
 * 作用：说明「为什么没有内容」并给出下一步；没有内容可渲染时使用。
 * 参数：
 *   mark         空态图形（可选；小号 SVG / 图标，装饰用）
 *   title        空态标题（必填）
 *   description  原因或下一步说明（可选）
 *   action       操作节点（可选；通常是 Button）
 * 约束：mark 只是装饰，不得单独承载信息；title/description 必须写清状态。
 */
function createEmptyState(React) {
  return function EmptyState(props) {
    return React.createElement(
      'div',
      { className: 'spu-empty' },
      props.mark
        ? React.createElement(
            'span',
            { className: 'spu-empty-mark', 'aria-hidden': 'true' },
            props.mark
          )
        : null,
      React.createElement(
        'div',
        { className: 'spu-empty-main' },
        React.createElement(
          'div',
          { className: 'spu-empty-title' },
          props.title
        ),
        props.description
          ? React.createElement(
              'div',
              { className: 'spu-empty-desc' },
              props.description
            )
          : null,
        props.action
          ? React.createElement(
              'div',
              { className: 'spu-empty-action' },
              props.action
            )
          : null
      )
    );
  };
}

/*
 * Fold（折页）
 * 作用：把次要说明、补充操作收进可展开区域；页面默认折叠。
 * 参数：
 *   title       标题（必填）
 *   count       右侧摘要（可选；数量或一句说明）
 *   defaultOpen 初始是否展开（默认 false）
 *   children    展开后的内容（建议用 <p>）
 * 约束：只放说明和次要动作；关键状态、主操作不要藏进折页。
 */
function createFold(React) {
  return function Fold(props) {
    var state = React.useState(!!props.defaultOpen);
    var open = state[0];
    var setOpen = state[1];
    return React.createElement(
      'section',
      { className: 'spu-fold', 'data-open': open ? 'true' : 'false' },
      React.createElement(
        'button',
        {
          type: 'button',
          className: 'spu-fold-head',
          'aria-expanded': open,
          onClick: function () {
            setOpen(!open);
          },
        },
        React.createElement('span', { className: 'spu-fold-title' }, props.title),
        React.createElement(
          'span',
          { className: 'spu-fold-meta' },
          props.count !== undefined && props.count !== null
            ? React.createElement(
                'span',
                { className: 'spu-fold-summary' },
                props.count
              )
            : null,
          React.createElement('span', {
            className: 'spu-chevron',
            'aria-hidden': 'true',
          })
        )
      ),
      open
        ? React.createElement(
            'div',
            { className: 'spu-fold-body' },
            props.children
          )
        : null
    );
  };
}

/*
 * mountSettingsPageUIStyle（样式挂载）
 * 作用：把标准 CSS 注入当前文档一次；重复调用不会重复插入。
 * 参数：
 *   doc      目标文档（传入 document 即可）
 *   styleId  <style> 的 id，每个集成点必须唯一（如 "my-plugin-settings-style"）
 * 返回：卸载函数。只有本次真正插入的样式，卸载时才会被移除。
 * 约束：样式 id 必须唯一，避免与其他插件/页面互相覆盖；不要全局覆盖宿主样式。
 */
function mountSettingsPageUIStyle(doc, styleId) {
  if (!styleId) {
    throw new Error('[spu] mountSettingsPageUIStyle 需要唯一的 styleId。');
  }
  if (!doc) {
    return function () {};
  }
  if (
    typeof doc.getElementById !== 'function' ||
    typeof doc.createElement !== 'function'
  ) {
    throw new Error('[spu] mountSettingsPageUIStyle 需要可用的 document。');
  }
  if (doc.getElementById(styleId)) {
    return function () {};
  }
  var parent = doc.head || doc.documentElement;
  if (!parent) {
    return function () {};
  }
  var style = doc.createElement('style');
  style.id = styleId;
  style.textContent = SETTINGS_PAGE_UI_CSS;
  parent.appendChild(style);
  return function () {
    var node = doc.getElementById(styleId);
    if (node && node.parentNode) node.parentNode.removeChild(node);
  };
}

function createSettingsPageUI(React) {
  if (!React || typeof React.createElement !== 'function') {
    throw new Error('[spu] createSettingsPageUI 需要 React。');
  }
  return {
    PageFrame: createPageFrame(React),
    PageHeader: createPageHeader(React),
    BrandMarkSlot: createBrandMarkSlot(React),
    NavigationMark: createNavigationMark(React),
    SectionHead: createSectionHead(React),
    Panel: createPanel(React),
    Row: createRow(React),
    StatusDot: createStatusDot(React),
    Button: createButton(React),
    SegmentedActions: createSegmentedActions(React),
    SelectMenu: createSelectMenu(React),
    Notice: createNotice(React),
    EmptyState: createEmptyState(React),
    Fold: createFold(React),
  };
}

    var spu = createSettingsPageUI(React)
    var PageFrame = spu.PageFrame, PageHeader = spu.PageHeader, BrandMarkSlot = spu.BrandMarkSlot, NavigationMark = spu.NavigationMark
    var SectionHead = spu.SectionHead, Panel = spu.Panel, Row = spu.Row, StatusDot = spu.StatusDot, Button = spu.Button
    var SegmentedActions = spu.SegmentedActions, SelectMenu = spu.SelectMenu, Notice = spu.Notice, EmptyState = spu.EmptyState, Fold = spu.Fold
    var API = '/dsh-image-generation/api'
    var UI_ASSET = API + '/ui-asset?name='
    var UI_CSS_ID = 'dsh-image-generation-settings-ui'
    var DEFAULT_BASE = 'http://127.0.0.1:8188'

    var ROLE_ORDER = ['unet', 'unetTurbo', 'clip', 'clipLean', 'vae']
    var ROLE_LABELS = {
      unet: '主 DiT',
      unetTurbo: 'turbo DiT',
      clip: '编码器 int8',
      clipLean: '编码器 w4a8',
      vae: 'VAE'
    }
    var FOLDER_OF_ROLE = {
      unet: 'diffusion_models',
      unetTurbo: 'diffusion_models',
      clip: 'text_encoders',
      clipLean: 'text_encoders',
      vae: 'vae'
    }

    var styles = {
      root: { padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '980px' },
      card: { border: '1px solid rgba(127,127,127,0.25)', borderRadius: '10px', padding: '14px 16px' },
      row: { display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' },
      title: { fontSize: '15px', fontWeight: 600, marginBottom: '8px' },
      sub: { fontSize: '12px', opacity: 0.7, lineHeight: 1.6 },
      button: {
        border: '1px solid rgba(127,127,127,0.35)',
        borderRadius: '8px',
        padding: '6px 12px',
        cursor: 'pointer',
        background: 'transparent',
        color: 'inherit',
        fontSize: '13px'
      },
      primary: {
        border: '1px solid rgba(90,140,255,0.7)',
        background: 'rgba(90,140,255,0.15)',
        borderRadius: '8px',
        padding: '6px 12px',
        cursor: 'pointer',
        color: 'inherit',
        fontSize: '13px'
      },
      input: {
        border: '1px solid rgba(127,127,127,0.35)',
        borderRadius: '8px',
        padding: '6px 10px',
        background: 'transparent',
        color: 'inherit',
        fontSize: '13px',
        minWidth: '220px'
      },
      badge: {
        fontSize: '11px',
        padding: '1px 6px',
        borderRadius: '999px',
        border: '1px solid rgba(127,127,127,0.35)'
      },
      mono: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '12px' },
      msg: { fontSize: '12px', color: '#8ab4ff' },
      err: { fontSize: '12px', color: '#ff8a8a' },
      table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
      td: { padding: '5px 8px', borderBottom: '1px solid rgba(127,127,127,0.15)', verticalAlign: 'middle' }
    }

    function call(path, body) {
      var options = { headers: { Accept: 'application/json' } }
      if (body !== undefined) {
        options.method = 'POST'
        options.headers['Content-Type'] = 'application/json'
        options.body = JSON.stringify(body)
      }
      return fetch(API + path, options).then(function (response) {
        return response.json().then(function (json) {
          if (!json || json.ok === false) throw new Error((json && json.error) || 'HTTP ' + response.status)
          return json
        })
      })
    }

    function Section(props) {
      var stateHook = useState(null)
      var state = stateHook[0]
      var setState = stateHook[1]
      var busyHook = useState('')
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var msgHook = useState('')
      var message = msgHook[0]
      var setMessage = msgHook[1]
      var errHook = useState('')
      var error = errHook[0]
      var setError = errHook[1]
      var keywordHook = useState('qwen-image')
      var keyword = keywordHook[0]
      var setKeyword = keywordHook[1]
      var resultsHook = useState([])
      var results = resultsHook[0]
      var setResults = resultsHook[1]
      var filesHook = useState(null)
      var files = filesHook[0]
      var setFiles = filesHook[1]
      var folderHook = useState('diffusion_models')
      var folder = folderHook[0]
      var setFolder = folderHook[1]

      function refresh() {
        setError('')
        return call('/state')
          .then(function (json) {
            setState(json)
          })
          .catch(function (e) {
            setError('连不上 DSH 后端：' + e.message)
          })
      }

      useEffect(function () {
        refresh()
      }, [])

      function withBusy(label, task) {
        setBusy(label)
        setError('')
        setMessage('')
        return task()
          .then(function (text) {
            if (text) setMessage(text)
            return refresh()
          })
          .catch(function (e) {
            setError(e.message)
          })
          .then(function () {
            setBusy('')
          })
      }

      function openComfyUI() {
        var base = (state && state.baseUrl) || DEFAULT_BASE
        window.open(base, '_blank', 'noopener')
      }

      function startAndOpen() {
        return withBusy('启动中…', function () {
          return call('/open', {}).then(function (json) {
            if (!json.opened) {
              window.open(json.url, '_blank', 'noopener')
              return 'ComfyUI 已在 ' + json.url + ' 运行；浏览器拦截了自动打开，已改为新标签页打开。'
            }
            return 'ComfyUI 已在 ' + json.url + ' 运行，已用默认浏览器打开。'
          })
        })
      }

      function selectModel(role, name) {
        return withBusy('切换中…', function () {
          return call('/models/select', { role: role, name: name }).then(function (json) {
            return '已切换 ' + role + ' → ' + json.name
          })
        })
      }

      function deleteModelFile(role, name) {
        if (!window.confirm('确定删除这个模型文件？\n' + name)) return Promise.resolve()
        return withBusy('删除中…', function () {
          return call('/models/delete', { role: role, name: name }).then(function (json) {
            return '已删除，释放 ' + json.freedGb + ' GB'
          })
        })
      }

      function search() {
        return withBusy('搜索中…', function () {
          return call('/models/search', { keyword: keyword, limit: 12 }).then(function (json) {
            setResults(json.results || [])
            var notes = (json.errors || []).join('；')
            return '找到 ' + (json.results || []).length + ' 个仓库' + (notes ? '（' + notes + '）' : '')
          })
        })
      }

      function listFiles(repo) {
        return withBusy('读取文件…', function () {
          return call('/models/files', { repo: repo, folder: folder }).then(function (json) {
            setFiles(json)
            return repo + ' / ' + folder + '：' + (json.files || []).length + ' 项'
          })
        })
      }

      function download(file) {
        return withBusy('下载中…（大文件可能要几分钟到几十分钟）', function () {
          return call('/models/download', { url: file.url, folder: folder }).then(function (json) {
            return '已下载 ' + (json.filename || file.name) + '（' + (json.sizeGb || 0) + ' GB），重启 ComfyUI 后可见'
          })
        })
      }

      var running = state && state.running
      var comfy = (state && state.comfy) || null
      var models = (state && state.models) || []

      var statusRow = h(
        'div',
        { style: styles.row },
        h('span', { style: Object.assign({}, styles.badge, { color: running ? '#7ee08a' : '#ffb86b' }) }, running ? '运行中' : '未运行'),
        h('span', { style: styles.mono }, (state && state.baseUrl) || DEFAULT_BASE),
        comfy
          ? h(
              'span',
              { style: styles.sub },
              'ComfyUI ' + comfy.comfyuiVersion + ' · torch ' + comfy.torchVersion + ' · 显存 ' + comfy.vramTotalMb + 'MB（空闲 ' + comfy.vramFreeMb + 'MB）'
            )
          : null
      )

      var buttons = h(
        'div',
        { style: styles.row },
        h('button', { style: styles.primary, onClick: openComfyUI, title: '在新标签页打开 ComfyUI 前端' }, '打开 ComfyUI 前端'),
        h('button', { style: styles.button, onClick: startAndOpen, disabled: Boolean(busy) }, '启动并用默认浏览器打开'),
        h('button', { style: styles.button, onClick: refresh, disabled: Boolean(busy) }, '刷新状态'),
        busy ? h('span', { style: styles.sub }, busy) : null
      )

      var selectedRows = ROLE_ORDER.map(function (role) {
        var folderName = FOLDER_OF_ROLE[role]
        var candidates = models.filter(function (item) {
          return item.folder === folderName
        })
        var current = state && state.selected ? state.selected[role] : null
        var roleOptions = [{ id: '', name: '（未设置）' }].concat(
          candidates.map(function (item) {
            return { id: item.name, name: item.name + '  ' + item.sizeGb + 'GB' }
          })
        )
        return h(
          'tr',
          { key: role },
          h('td', { style: Object.assign({}, styles.td, styles.mono) }, role),
          h('td', { style: styles.td }, ROLE_LABELS[role] || role),
          h(
            'td',
            { style: styles.td },
            h(SelectMenu, {
              label: role,
              value: current || '',
              options: roleOptions,
              onChange: function (name) {
                if (name) selectModel(role, name)
              }
            })
          )
        )
      })

      var modelRows = models.map(function (item, index) {
        return h(
          'tr',
          { key: item.folder + '/' + item.name + '/' + index },
          h('td', { style: Object.assign({}, styles.td, styles.mono) }, item.folder),
          h('td', { style: styles.td }, item.name),
          h('td', { style: styles.td }, item.sizeGb + ' GB'),
          h(
            'td',
            { style: styles.td },
            item.selected
              ? h('span', { style: Object.assign({}, styles.badge, { color: '#7ee08a' }) }, '使用中：' + item.selectedFor.join(','))
              : h('span', { style: styles.badge }, '未使用')
          ),
          h(
            'td',
            { style: styles.td },
            h(
              'button',
              {
                style: styles.button,
                disabled: Boolean(busy) || item.selected,
                title: item.selected ? '正在使用中，先切换再删' : '删除这个文件',
                onClick: function () {
                  deleteModelFile(item.roles[0], item.name)
                }
              },
              '删除'
            )
          )
        )
      })

      var resultRows = results.map(function (entry) {
        return h(
          'tr',
          { key: entry.provider + '/' + entry.id },
          h('td', { style: Object.assign({}, styles.td, styles.mono) }, entry.id),
          h('td', { style: styles.td }, entry.provider),
          h('td', { style: styles.td }, '↓' + entry.downloads),
          h(
            'td',
            { style: styles.td },
            h(
              'button',
              { style: styles.button, onClick: function () { listFiles(entry.id) }, disabled: Boolean(busy) },
              '查看文件'
            ),
            h(
              'a',
              { style: Object.assign({}, styles.button, { marginLeft: '6px', textDecoration: 'none' }), href: entry.url, target: '_blank', rel: 'noreferrer' },
              '仓库页'
            )
          )
        )
      })

      var fileRows = files && files.files
        ? files.files.map(function (file, index) {
            return h(
              'tr',
              { key: file.name + '/' + index },
              h('td', { style: Object.assign({}, styles.td, styles.mono) }, file.name),
              h('td', { style: styles.td }, file.type === 'dir' ? '目录' : (file.sizeGb || 0) + ' GB'),
              h(
                'td',
                { style: styles.td },
                file.type === 'dir'
                  ? h('span', { style: styles.sub }, '点上面的目录名切换 folder 后重查')
                  : h('button', { style: styles.primary, disabled: Boolean(busy), onClick: function () { download(file) } }, '下载到 ' + folder)
              )
            )
          })
        : []

      return h(
        'div',
        { style: styles.root },
        h('div', { style: styles.card }, h('div', { style: styles.title }, 'ComfyUI 服务'), statusRow, h('div', { style: { height: '10px' } }), buttons),
        message ? h('div', { style: styles.msg }, message) : null,
        error ? h('div', { style: styles.err }, error) : null,
        h(
          'div',
          { style: styles.card },
          h('div', { style: styles.title }, '档位使用的模型'),
          h('table', { style: styles.table }, h('tbody', null, selectedRows)),
          h('div', { style: Object.assign({}, styles.sub, { marginTop: '8px' }) }, '切换后立即写配置，下次出图生效；ComfyUI 需要重启才会扫描到新下载的文件。')
        ),
        h(
          'div',
          { style: styles.card },
          h('div', { style: styles.title }, '本地模型（' + models.length + '）'),
          models.length
            ? h('table', { style: styles.table }, h('tbody', null, modelRows))
            : h('div', { style: styles.sub }, '还没有权重文件。用下面的搜索框找模型。')
        ),
        h(
          'div',
          { style: styles.card },
          h('div', { style: styles.title }, '搜索并下载模型'),
          h(
            'div',
            { style: styles.row },
            h('input', {
              style: styles.input,
              value: keyword,
              placeholder: '关键词，例如 qwen-image',
              onChange: function (event) { setKeyword(event.target.value) },
              onKeyDown: function (event) { if (event.key === 'Enter') search() }
            }),
            h('input', {
              style: styles.input,
              value: folder,
              placeholder: '目标目录 diffusion_models / text_encoders / vae',
              onChange: function (event) { setFolder(event.target.value) }
            }),
            h('button', { style: styles.primary, onClick: search, disabled: Boolean(busy) }, '搜索'),
            h('button', { style: styles.button, onClick: function () { listFiles(keyword) }, disabled: Boolean(busy) }, '按当前关键词查文件')
          ),
          resultRows.length ? h('table', { style: styles.table }, h('tbody', null, resultRows)) : null,
          fileRows.length ? h('div', { style: { marginTop: '10px' } }, h('table', { style: styles.table }, h('tbody', null, fileRows))) : null,
          h('div', { style: Object.assign({}, styles.sub, { marginTop: '8px' }) }, '下载走 DSH 宿主（不受浏览器跨域限制），写入 ComfyUI 的 models 目录；大文件建议用 Agent 的 image_models 工具在后台跑。')
        )
      )
    }

    var inject = ['slots', 'locale']

    function loadImage(url) {
      return new Promise(function (resolve, reject) {
        var image = new Image()
        image.onload = function () { resolve(image) }
        image.onerror = function () { reject(new Error('图层加载失败')) }
        image.src = url
      })
    }

    /**
     * 图层工作室：把已经画好的一张图拆成 RGBA 层，然后在画布上直接拖。
     *
     * 为什么拆完能拖：每层都是原图尺寸的透明 PNG，层内像素没动过，
     * 移动只是改显示偏移——所以零随机、可撤销，"合回去"也还能对得上原图。
     */
    function LayerStudio(props) {
      var file = props.file
      var capsHook = useState(null)
      var caps = capsHook[0]
      var setCaps = capsHook[1]
      var jobHook = useState(null)
      var job = jobHook[0]
      var setJob = jobHook[1]
      var layerHook = useState([])
      var layers = layerHook[0]
      var setLayers = layerHook[1]
      var selHook = useState(0)
      var selected = selHook[0]
      var setSelected = selHook[1]
      var countHook = useState(4)
      var count = countHook[0]
      var setCount = countHook[1]
      var descHook = useState('')
      var desc = descHook[0]
      var setDesc = descHook[1]
      var noteHook = useState('')
      var note = noteHook[0]
      var setNote = noteHook[1]
      var errHook = useState('')
      var error = errHook[0]
      var setError = errHook[1]

      function api(pathname, body) {
        var options = { headers: { Accept: 'application/json' } }
        if (body !== undefined) {
          options.method = 'POST'
          options.headers['Content-Type'] = 'application/json'
          options.body = JSON.stringify(body)
        }
        return fetch(API + pathname, options).then(function (response) {
          return response.json().then(function (json) {
            if (!json || json.ok === false) throw new Error((json && json.error) || 'HTTP ' + response.status)
            return json
          })
        })
      }

      useEffect(function () {
        api('/layered/capabilities').then(setCaps).catch(function (e) { setError(e.message) })
      }, [])

      useEffect(function () {
        if (!job || job.state !== 'running') return undefined
        var timer = setInterval(function () {
          api('/layered/status?job=' + encodeURIComponent(job.id))
            .then(function (json) {
              if (json.state === 'running') {
                setJob(function (prev) { return Object.assign({}, prev, { elapsedMs: json.elapsedMs }) })
                return
              }
              // 状态接口回的是 jobId（拆层提交时用的是 jobId），这里统一补一个 id：
              // 否则 PSD 导出会拿 undefined 去查任务，服务端只会回 404。
              setJob(Object.assign({}, json, { id: json.jobId }))
              if (json.state === 'done') {
                setLayers(json.bounds.map(function (box, index) {
                  return { index: index, url: json.urls.layerList[index], x: 0, y: 0, scale: 1, visible: true, box: box.box }
                }))
                setNote('拆好了：' + json.metrics.count + ' 层 · ' + (json.metrics.elapsedMs / 1000).toFixed(0) + 's · 合回原图 PSNR '
                  + json.metrics.psnr.toFixed(1) + ' dB / SSIM ' + json.metrics.ssim.toFixed(3))
              } else {
                setError(json.error || '拆层失败')
              }
            })
            .catch(function (e) { setError(e.message) })
        }, 2000)
        return function () { clearInterval(timer) }
      }, [job && job.id, job && job.state])

      function decompose() {
        if (!file) return
        setError('')
        setNote('')
        setLayers([])
        api('/layered/decompose', { file: file, layers: count, prompt: desc })
          .then(function (json) { setJob({ id: json.jobId, state: 'running', elapsedMs: 0 }) })
          .catch(function (e) { setError(e.message) })
      }

      var width = job && job.metrics ? job.metrics.width : 0
      var height = job && job.metrics ? job.metrics.height : 0
      var zoom = width ? Math.min(1, 720 / width) : 1
      var stageW = Math.round(width * zoom)
      var stageH = Math.round(height * zoom)

      function drag(index, event) {
        event.preventDefault()
        var startX = event.clientX
        var startY = event.clientY
        var base = layers[index]
        function move(e) {
          var dx = (e.clientX - startX) / zoom
          var dy = (e.clientY - startY) / zoom
          setLayers(function (prev) {
            return prev.map(function (layer, i) {
              return i === index ? Object.assign({}, base, { x: base.x + dx, y: base.y + dy }) : layer
            })
          })
        }
        function up() {
          window.removeEventListener('mousemove', move)
          window.removeEventListener('mouseup', up)
        }
        window.addEventListener('mousemove', move)
        window.addEventListener('mouseup', up)
      }

      function update(index, patch) {
        setLayers(function (prev) {
          return prev.map(function (layer, i) { return i === index ? Object.assign({}, layer, patch) : layer })
        })
      }

      function move(index, delta) {
        var target = index + delta
        if (target < 0 || target >= layers.length) return
        setLayers(function (prev) {
          var next = prev.slice()
          var tmp = next[index]
          next[index] = next[target]
          next[target] = tmp
          return next
        })
        setSelected(target)
      }

      function exportPng() {
        if (!width) return
        var canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        var ctx = canvas.getContext('2d')
        Promise.all(layers.map(function (layer) { return loadImage(layer.url) }))
          .then(function (images) {
            layers.forEach(function (layer, i) {
              if (!layer.visible) return
              ctx.save()
              ctx.translate(layer.x + width / 2, layer.y + height / 2)
              ctx.scale(layer.scale, layer.scale)
              ctx.drawImage(images[i], -width / 2, -height / 2, width, height)
              ctx.restore()
            })
            var link = document.createElement('a')
            link.href = canvas.toDataURL('image/png')
            link.download = 'layered-' + Date.now() + '.png'
            link.click()
          })
          .catch(function (e) { setError(e.message) })
      }

      /** 导出 PSD：把当前摆放（位移/缩放/显隐/层序）交给服务端重新栅格化，每层可单独拖。 */
      function exportPsd() {
        if (!job || !width) return
        var jobId = job.id || job.jobId
        if (!jobId) { setError('任务状态还没同步好，稍等一秒再导出'); return }
        fetch(API + '/layered/psd', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            job: jobId,
            layers: layers.map(function (layer) {
              return {
                index: layer.index,
                x: layer.x,
                y: layer.y,
                scale: layer.scale,
                visible: layer.visible,
                name: '图层 ' + (layer.index + 1)
              }
            })
          })
        })
          .then(function (response) {
            if (response.ok) return response.blob()
            return response.json().then(function (json) { throw new Error((json && json.error) || 'HTTP ' + response.status) })
          })
          .then(function (blob) {
            var url = URL.createObjectURL(blob)
            var link = document.createElement('a')
            link.href = url
            link.download = 'layered-' + Date.now() + '.psd'
            link.click()
            setTimeout(function () { URL.revokeObjectURL(url) }, 4000)
          })
          .catch(function (e) { setError(e.message) })
      }

      var missing = caps ? ['unet', 'clip', 'vae'].filter(function (role) { return !caps[role].present }) : []
      var current = layers[selected]

      var list = layers.map(function (layer, index) {
        var active = index === selected
        return h(
          'div',
          {
            key: layer.index,
            onClick: function () { setSelected(index) },
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '5px 8px',
              borderRadius: '7px',
              cursor: 'pointer',
              background: active ? 'rgba(90,140,255,0.16)' : 'transparent',
              border: '1px solid ' + (active ? 'rgba(90,140,255,0.55)' : 'transparent')
            }
          },
          h('img', {
            src: layer.url,
            style: { width: '38px', height: '38px', objectFit: 'contain', background: 'rgba(127,127,127,0.12)', borderRadius: '5px' }
          }),
          h('span', { style: { fontSize: '12px', flex: 1 } }, '图层 ' + (index + 1)),
          h('button', {
            title: '显示/隐藏',
            style: Object.assign({}, styles.button, { padding: '1px 6px', fontSize: '11px' }),
            onClick: function (event) { event.stopPropagation(); update(index, { visible: !layer.visible }) }
          }, layer.visible ? '隐' : '显'),
          h('button', {
            title: '上移一层',
            style: Object.assign({}, styles.button, { padding: '1px 6px', fontSize: '11px' }),
            onClick: function (event) { event.stopPropagation(); move(index, 1) }
          }, '↑'),
          h('button', {
            title: '下移一层',
            style: Object.assign({}, styles.button, { padding: '1px 6px', fontSize: '11px' }),
            onClick: function (event) { event.stopPropagation(); move(index, -1) }
          }, '↓')
        )
      })

      return h(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        h(
          'div',
          { style: Object.assign({}, styles.row, { gap: '8px' }) },
          h('span', { style: styles.sub }, '拆几张'),
          h('div', { style: { width: '96px' } },
            h(SelectMenu, {
              label: '拆几张',
              value: String(count),
              options: [3, 4, 5, 6, 8].map(function (n) { return { id: String(n), name: n + ' 层' } }),
              onChange: function (value) { setCount(Number(value)) }
            })
          ),
          h('input', {
            value: desc,
            onChange: function (event) { setDesc(event.target.value) },
            placeholder: '这张图画的是什么（可不填，填了更准）',
            style: Object.assign({}, styles.input, { flex: 1, minWidth: '180px' })
          }),
          h('button', {
            style: styles.primary,
            disabled: !file || !caps || missing.length > 0 || Boolean(job && job.state === 'running'),
            onClick: decompose
          }, job && job.state === 'running' ? '拆层中…' : '拆成图层')
        ),
        !file
          ? h('div', { style: styles.sub }, '先在「画图」页生成一张，再回来拆层。')
          : null,
        missing.length
          ? h('div', { style: styles.err }, '还缺权重：' + missing.join(' / ') + ' —— 下载完再试（首张要装进显存，约 1–3 分钟）')
          : null,
        job && job.state === 'running'
          ? h('div', { style: styles.msg }, '正在拆：' + Math.round((job.elapsedMs || 0) / 1000) + ' 秒（本机 16GB 显存，640px 大约 2–6 分钟）')
          : null,
        note ? h('div', { style: styles.msg }, note) : null,
        error ? h('div', { style: styles.err }, error) : null,
        layers.length
          ? h(
              'div',
              { style: { display: 'flex', gap: '12px', alignItems: 'flex-start' } },
              h(
                'div',
                {
                  style: {
                    position: 'relative',
                    width: stageW + 'px',
                    height: stageH + 'px',
                    flex: 'none',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    backgroundImage:
                      'linear-gradient(45deg, rgba(127,127,127,0.18) 25%, transparent 25%, transparent 75%, rgba(127,127,127,0.18) 75%),'
                      + 'linear-gradient(45deg, rgba(127,127,127,0.18) 25%, transparent 25%, transparent 75%, rgba(127,127,127,0.18) 75%)',
                    backgroundSize: '16px 16px',
                    backgroundPosition: '0 0, 8px 8px'
                  }
                },
                layers.map(function (layer, index) {
                  var hidden = !layer.visible
                  return h('img', {
                    key: layer.index,
                    src: layer.url,
                    draggable: false,
                    onMouseDown: hidden ? undefined : function (event) { setSelected(index); drag(index, event) },
                    style: {
                      position: 'absolute',
                      left: 0,
                      top: 0,
                      width: stageW + 'px',
                      height: stageH + 'px',
                      zIndex: index + 1,
                      opacity: hidden ? 0 : 1,
                      cursor: hidden ? 'default' : 'grab',
                      transform: 'translate(' + layer.x * zoom + 'px,' + layer.y * zoom + 'px)'
                    }
                  })
                })
              ),
              h(
                'div',
                { style: { flex: 1, minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '8px' } },
                h('div', { style: Object.assign({}, styles.sub) }, '拖动画布里的对象换位置；上面「↑ ↓」改前后遮挡。'),
                h('div', { style: { maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' } }, list),
                current
                  ? h(
                      'div',
                      { style: Object.assign({}, styles.row, { gap: '8px' }) },
                      h('span', { style: styles.sub }, '大小'),
                      h('input', {
                        type: 'range',
                        min: '0.3',
                        max: '2.2',
                        step: '0.02',
                        value: String(current.scale),
                        onChange: function (event) { update(selected, { scale: Number(event.target.value) }) },
                        style: { flex: 1 }
                      }),
                      h('button', {
                        style: styles.button,
                        onClick: function () { update(selected, { x: 0, y: 0, scale: 1 }) }
                      }, '复位')
                    )
                  : null,
                h(
                  'div',
                  { style: Object.assign({}, styles.row, { gap: '8px' }) },
                  h('button', { style: styles.primary, onClick: exportPng }, '导出这一版 PNG'),
                  h('button', { style: styles.button, onClick: exportPsd }, '导出 PSD（分层）')
                )
              )
            )
          : null
      )
    }

    /**
     * 画图面板：提示词输入 + 生成 + 结果展示 + 模型列表/下载。
     * 点顶部「画图」按钮打开；系统级操作（启动 ComfyUI / 调默认浏览器）走宿主接口。
     */
    function DrawPanel(props) {
      var onClose = props.onClose
      var stateHook = useState(null)
      var state = stateHook[0]
      var setState = stateHook[1]
      var promptHook = useState('')
      var prompt = promptHook[0]
      var setPrompt = promptHook[1]
      var presetHook = useState('fast')
      var preset = presetHook[0]
      var setPreset = presetHook[1]
      var busyHook = useState('')
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var msgHook = useState('')
      var message = msgHook[0]
      var setMessage = msgHook[1]
      var errHook = useState('')
      var error = errHook[0]
      var setError = errHook[1]
      var resultHook = useState(null)
      var result = resultHook[0]
      var setResult = resultHook[1]
      var modelsHook = useState(null)
      var models = modelsHook[0]
      var setModels = modelsHook[1]
      var tabHook = useState('draw')
      var tab = tabHook[0]
      var setTab = tabHook[1]
      var keywordHook = useState('qwen-image')
      var keyword = keywordHook[0]
      var setKeyword = keywordHook[1]
      var hitsHook = useState([])
      var hits = hitsHook[0]
      var setHits = hitsHook[1]
      var filesHook = useState(null)
      var files = filesHook[0]
      var setFiles = filesHook[1]
      var folderHook = useState('diffusion_models')
      var folder = folderHook[0]
      var setFolder = folderHook[1]

      function callJson(pathname, body) {
        var options = { headers: { Accept: 'application/json' } }
        if (body !== undefined) {
          options.method = 'POST'
          options.headers['Content-Type'] = 'application/json'
          options.body = JSON.stringify(body)
        }
        return fetch(API + pathname, options).then(function (response) {
          return response.json().then(function (json) {
            if (!json || json.ok === false) throw new Error((json && json.error) || 'HTTP ' + response.status)
            return json
          })
        })
      }

      function refresh() {
        return callJson('/state')
          .then(function (json) {
            setState(json)
          })
          .catch(function (e) {
            setError('连不上宿主接口：' + e.message)
          })
          .then(function () { return callJson('/models') })
          .then(function (json) { setModels(json) })
          .catch(function () {})
      }

      useEffect(function () {
        refresh()
      }, [])

      function run(label, task) {
        setBusy(label)
        setError('')
        setMessage('')
        return task()
          .catch(function (e) { setError(e.message) })
          .then(function () { setBusy('') })
      }

      function generate() {
        if (!prompt.trim()) { setError('先输入画面描述'); return }
        return run('生成中…（首次要装权重，约 30–90 秒）', function () {
          return callJson('/generate', { prompt: prompt.trim(), preset: preset }).then(function (json) {
            setResult(json)
            setMessage('生成完成：' + json.width + '×' + json.height + ' / ' + (json.durationMs / 1000).toFixed(1) + 's')
          })
        })
      }

      function openComfyUI() {
        return run('启动中…', function () {
          return callJson('/open', {}).then(function (json) {
            if (!json.opened) window.open(json.url, '_blank', 'noopener')
            setMessage('ComfyUI 前端：' + json.url)
          })
        })
      }

      function selectModel(role, name) {
        return run('切换中…', function () {
          return callJson('/models/select', { role: role, name: name }).then(function (json) {
            setMessage('已切换 ' + role + ' → ' + json.name)
            return refresh()
          })
        })
      }

      function removeModel(role, name) {
        if (!window.confirm('确定删除模型文件？\n' + name)) return Promise.resolve()
        return run('删除中…', function () {
          return callJson('/models/delete', { role: role, name: name }).then(function (json) {
            setMessage('已删除，释放 ' + json.freedGb + ' GB')
            return refresh()
          })
        })
      }

      function search() {
        return run('搜索中…', function () {
          return callJson('/models/search', { keyword: keyword, limit: 10 }).then(function (json) {
            setHits(json.results || [])
            var notes = (json.errors || []).join('；')
            setMessage('找到 ' + (json.results || []).length + ' 个仓库' + (notes ? '（' + notes + '）' : ''))
          })
        })
      }

      function listFiles(repo) {
        return run('读取文件…', function () {
          return callJson('/models/files', { repo: repo, folder: folder }).then(function (json) {
            setFiles(json)
            setMessage(repo + ' / ' + folder + '：' + (json.files || []).length + ' 项')
          })
        })
      }

      function download(file) {
        return run('下载中…（大文件要几分钟）', function () {
          return callJson('/models/download', { url: file.url, folder: folder }).then(function (json) {
            setMessage('已下载 ' + (json.filename || file.name) + '（' + (json.sizeGb || 0) + ' GB），重启 ComfyUI 后可见')
          })
        })
      }

      var panelStyle = {
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }
      var cardStyle = {
        width: 'min(920px, 94vw)',
        maxHeight: '88vh',
        overflow: 'auto',
        background: 'var(--dsh-background, #fff)',
        color: 'var(--dsh-foreground, #111)',
        borderRadius: '12px',
        boxShadow: '0 18px 50px rgba(0,0,0,0.35)',
        padding: '16px 18px',
        fontFamily: 'inherit'
      }
      var tabBtn = function (active) {
        return {
          border: 'none',
          borderBottom: active ? '2px solid #5a8cff' : '2px solid transparent',
          background: 'transparent',
          color: 'inherit',
          padding: '6px 10px',
          cursor: 'pointer',
          fontWeight: active ? 600 : 400
        }
      }
      var actionBtn = {
        border: '1px solid rgba(127,127,127,0.35)',
        borderRadius: '8px',
        padding: '6px 12px',
        background: 'transparent',
        color: 'inherit',
        cursor: 'pointer',
        fontSize: '13px'
      }
      var primaryBtn = {
        border: '1px solid rgba(90,140,255,0.75)',
        background: 'rgba(90,140,255,0.16)',
        borderRadius: '8px',
        padding: '8px 18px',
        color: 'inherit',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: 600
      }
      var inputStyle = {
        border: '1px solid rgba(127,127,127,0.35)',
        borderRadius: '8px',
        padding: '6px 10px',
        background: 'transparent',
        color: 'inherit',
        fontSize: '13px'
      }
      var tdStyle = { padding: '4px 8px', borderBottom: '1px solid rgba(127,127,127,0.15)', verticalAlign: 'middle' }

      var selectedRows = models && models.items
        ? models.items.map(function (item, index) {
            var roleCandidates = item.folder === 'vae' ? ['vae'] : item.folder === 'text_encoders' ? ['clip', 'clipLean'] : ['unet', 'unetTurbo']
            return h(
              'tr',
              { key: item.folder + item.name + index },
              h('td', { style: Object.assign({}, tdStyle, styles.mono) }, item.folder),
              h('td', { style: tdStyle }, item.name),
              h('td', { style: tdStyle }, item.sizeGb + ' GB'),
              h(
                'td',
                { style: tdStyle },
                item.selected
                  ? h('span', { style: Object.assign({}, styles.badge, { color: '#2f9e44' }) }, '使用中：' + item.selectedFor.join(','))
                  : roleCandidates.map(function (role) {
                      return h(
                        'button',
                        { key: role, style: Object.assign({}, actionBtn, { marginRight: '6px', padding: '2px 8px' }), disabled: Boolean(busy), onClick: function () { selectModel(role, item.name) } },
                        '设为 ' + role
                      )
                    })
              ),
              h(
                'td',
                { style: tdStyle },
                h('button', { style: Object.assign({}, actionBtn, { padding: '2px 8px' }), disabled: Boolean(busy) || item.selected, onClick: function () { removeModel(roleCandidates[0], item.name) } }, '删除')
              )
            )
          })
        : []

      var hitRows = hits.map(function (entry) {
        return h(
          'tr',
          { key: entry.provider + entry.id },
          h('td', { style: Object.assign({}, tdStyle, styles.mono) }, entry.id),
          h('td', { style: tdStyle }, '↓' + entry.downloads),
          h(
            'td',
            { style: tdStyle },
            h('button', { style: Object.assign({}, actionBtn, { padding: '2px 8px' }), disabled: Boolean(busy), onClick: function () { listFiles(entry.id) } }, '查看文件')
          )
        )
      })

      var fileRows = files && files.files
        ? files.files
            .filter(function (file) { return file.type === 'file' })
            .map(function (file, index) {
              return h(
                'tr',
                { key: file.name + index },
                h('td', { style: Object.assign({}, tdStyle, styles.mono) }, file.name),
                h('td', { style: tdStyle }, (file.sizeGb || 0) + ' GB'),
                h(
                  'td',
                  { style: tdStyle },
                  h('button', { style: Object.assign({}, primaryBtn, { padding: '3px 10px', fontSize: '12px' }), disabled: Boolean(busy), onClick: function () { download(file) } }, '下载')
                )
              )
            })
        : []

      var drawView = h(
        'div',
        null,
        h('div', { style: styles.sub }, '画面描述（中文/英文都行）'),
        h('textarea', {
          value: prompt,
          rows: 4,
          placeholder: '例如：赛璐璐风格插画，一只戴着头盔的柯基宇航员，纯色背景，粗黑描边',
          onChange: function (event) { setPrompt(event.target.value) },
          style: Object.assign({}, inputStyle, { width: '100%', marginTop: '6px', resize: 'vertical', fontFamily: 'inherit' })
        }),
        h(
          'div',
          { style: Object.assign({}, styles.row, { marginTop: '10px' }) },
          h('span', { style: styles.sub }, '档位'),
          h('div', { style: { width: '150px' } },
            h(SelectMenu, {
              label: '档位',
              value: preset,
              options: ['fast', 'standard', 'turbo', 'quality', 'transparent'].map(function (name) {
                return { id: name, name: name }
              }),
              onChange: function (name) { setPreset(name) }
            })
          ),
          h('button', { style: primaryBtn, disabled: Boolean(busy), onClick: generate }, busy ? busy : '生成图片'),
          h('button', { style: Object.assign({}, actionBtn, { marginLeft: 'auto' }), disabled: Boolean(busy), onClick: openComfyUI }, '打开 ComfyUI 前端')
        ),
        result
          ? h(
              'div',
              { style: { marginTop: '14px' } },
              h('img', {
                src: result.url,
                alt: '生成结果',
                style: { maxWidth: '100%', borderRadius: '10px', border: '1px solid rgba(127,127,127,0.25)' }
              }),
              h(
                'div',
                { style: Object.assign({}, styles.sub, { marginTop: '6px' }) },
                'seed=' + result.seed + ' · ' + result.preset + ' · ' + result.steps + ' 步 · ' + (result.durationMs / 1000).toFixed(1) + 's · ' + result.width + '×' + result.height
              )
            )
          : h('div', { style: Object.assign({}, styles.sub, { marginTop: '14px' }) }, '生成的图片会显示在这里')
      )

      var modelsView = h(
        'div',
        null,
        h('div', { style: styles.sub }, '当前选中：' + (state && state.selected ? Object.keys(state.selected).map(function (role) { return role + '=' + (state.selected[role] || '未设置') }).join('  ') : '') ),
        h(
          'table',
          { style: Object.assign({}, styles.table, { marginTop: '8px' }) },
          h('tbody', null, selectedRows.length ? selectedRows : h('tr', null, h('td', { style: styles.sub }, '本地还没有模型，先下载')))
        ),
        h('div', { style: { marginTop: '16px', borderTop: '1px solid rgba(127,127,127,0.2)', paddingTop: '12px' } },
          h('div', { style: { fontWeight: 600, marginBottom: '6px' } }, '下载模型'),
          h(
            'div',
            { style: styles.row },
            h('input', { value: keyword, onChange: function (event) { setKeyword(event.target.value) }, placeholder: '关键词，例如 qwen-image', style: Object.assign({}, inputStyle, { minWidth: '220px' }) }),
            h('span', { style: styles.sub }, '目标目录'),
            h('div', { style: { width: '190px' } },
              h(SelectMenu, {
                label: '目标目录',
                value: folder,
                options: ['diffusion_models', 'text_encoders', 'vae'].map(function (name) {
                  return { id: name, name: name }
                }),
                onChange: function (name) { setFolder(name) }
              })
            ),
            h('button', { style: primaryBtn, disabled: Boolean(busy), onClick: search }, '搜索仓库')
          ),
          h('table', { style: Object.assign({}, styles.table, { marginTop: '8px' }) }, h('tbody', null, hitRows)),
          fileRows.length ? h('table', { style: Object.assign({}, styles.table, { marginTop: '8px' }) }, h('tbody', null, fileRows)) : null
        )
      )

      return h(
        'div',
        { style: panelStyle, onClick: function (event) { if (event.target === event.currentTarget) onClose() } },
        h(
          'div',
          { style: cardStyle },
          h(
            'div',
            { style: Object.assign({}, styles.row, { justifyContent: 'space-between' }) },
            h('div', { style: { fontSize: '16px', fontWeight: 700 } }, 'Qwen-Image 画图'),
            h('button', { style: actionBtn, onClick: onClose }, '关闭')
          ),
          h(
            'div',
            { style: { margin: '8px 0 12px 0', borderBottom: '1px solid rgba(127,127,127,0.2)' } },
            h('button', { style: tabBtn(tab === 'draw'), onClick: function () { setTab('draw') } }, '画图'),
            h('button', { style: tabBtn(tab === 'layers'), onClick: function () { setTab('layers') } }, '图层'),
            h('button', { style: tabBtn(tab === 'models'), onClick: function () { setTab('models') } }, '模型')
          ),
          message ? h('div', { style: styles.msg }, message) : null,
          error ? h('div', { style: styles.err }, error) : null,
          tab === 'draw'
            ? drawView
            : tab === 'layers'
              ? h(LayerStudio, { file: result && result.file })
              : modelsView
        )
      )
    }

    /**
     * 设置页：引擎菜单。
     * 一个引擎一张卡，点进去看该引擎下的模型与已保存工作流；安装/检索也在这里。
     */
    function EngineSection() {
      var statusHook = useState(null)
      var status = statusHook[0]
      var setStatus = statusHook[1]
      var selectedHook = useState('')
      var selectedId = selectedHook[0]
      var setSelectedId = selectedHook[1]
      var busyHook = useState('')
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var msgHook = useState('')
      var message = msgHook[0]
      var setMessage = msgHook[1]
      var errHook = useState('')
      var error = errHook[0]
      var setError = errHook[1]
      var queryHook = useState('qwen-image')
      var query = queryHook[0]
      var setQuery = queryHook[1]
      var catalogHook = useState(null)
      var catalog = catalogHook[0]
      var setCatalog = catalogHook[1]
      var frameworkHook = useState('comfyui')
      var frameworkId = frameworkHook[0]
      var setFrameworkId = frameworkHook[1]
      var modelHook = useState('qwen-image-2.1-int8')
      var modelId = modelHook[0]
      var setModelId = modelHook[1]
      var expandedHook = useState('')
      var expanded = expandedHook[0]
      var setExpanded = expandedHook[1]

      function refresh() {
        setError('')
        return call('/state')
          .then(function (json) { setStatus(json) })
          .catch(function (e) { setError('连不上 DSH 后端：' + e.message) })
      }

      useEffect(function () { refresh() }, [])

      useEffect(function () {
        if (!status) return
        var ids = (status.engines || []).map(function (item) { return item.id })
        if (!selectedId || ids.indexOf(selectedId) < 0) {
          setSelectedId((status.active && status.active.engineId) || ids[0] || '')
        }
      }, [status])

      function withBusy(label, task) {
        setBusy(label)
        setError('')
        setMessage('')
        return task()
          .then(function (text) { if (text) setMessage(text); return refresh() })
          .catch(function (e) { setError(e.message) })
          .then(function () { setBusy('') })
      }

      function search() {
        return withBusy('联网检索中…', function () {
          return call('/catalog/search', { query: query, limit: 16, kind: 'all' }).then(function (json) {
            setCatalog(json)
            var models = json.models || []
            if (models.length) setModelId(models[0].id)
            var frameworks = json.frameworks || []
            if (frameworks.length) setFrameworkId(frameworks[0].id)
            return '检索到 ' + frameworks.length + ' 个框架、' + models.length + ' 个模型候选'
          })
        })
      }

      function install() {
        if (!window.confirm('将下载安装框架 + 模型（数 GB，可能需要几十分钟）。确认继续？')) return Promise.resolve()
        return withBusy('下载安装中…（大文件耗时较长）', function () {
          return call('/engines/install', { frameworkId: frameworkId, modelId: modelId, confirm: true }).then(function (json) {
            var result = json.result || {}
            return result.message || '安装完成'
          })
        })
      }

      function select(engineId, modelIdValue, workflowId) {
        return withBusy('切换中…', function () {
          return call('/engines/select', { engineId: engineId, modelId: modelIdValue, workflowId: workflowId }).then(function (json) {
            return '已切换当前引擎/模型：' + ((json.result && json.result.message) || engineId)
          })
        })
      }

      function startEngine() {
        return withBusy('启动引擎…', function () {
          return call('/engines/start', {}).then(function (json) {
            var result = json.result || {}
            return result.message || '引擎已启动'
          })
        })
      }

      function openEngine() {
        return withBusy('启动并打开…', function () {
          return call('/open', {}).then(function (json) {
            if (!json.opened) {
              window.open(json.url, '_blank', 'noopener')
              return '引擎已在 ' + json.url + ' 运行；浏览器拦截自动打开，已改为新标签页。'
            }
            return '引擎已在 ' + json.url + ' 运行，已用默认浏览器打开。'
          })
        })
      }

      var engines = (status && status.engines) || []
      var hardware = (status && status.hardware) || null
      var active = (status && status.active) || null
      var selected = null
      for (var i = 0; i < engines.length; i += 1) if (engines[i].id === selectedId) selected = engines[i]

      var hardwareText = hardware
        ? ((hardware.gpus || []).map(function (gpu) { return gpu.name + '（' + (gpu.vramTotalMb || '?') + 'MB）' }).join(' / ') || '未探测到独显') +
          (hardware.ramGb ? ' · 内存 ' + hardware.ramGb + 'GB' : '') +
          (hardware.diskFreeGb != null ? ' · 空闲磁盘 ' + hardware.diskFreeGb + 'GB' : '')
        : '检测中…'

      var engineOptions = engines.map(function (engine) {
        return {
          id: engine.id,
          name: engine.name + (engine.adapterReady === false ? '（适配器未实现）' : '')
        }
      })

      var modelRowNodes = []
      if (selected) {
        (selected.models || []).forEach(function (model) {
          var isCurrent = active && active.engineId === selected.id && active.modelId === model.id
          var workflows = model.workflows || []
          modelRowNodes.push(h(Row, {
            key: 'model:' + model.id,
            name: model.name,
            description: (model.family || 'generic') + ' · ' + (model.minVramGb ? model.minVramGb + 'GB 显存起' : '显存未标注'),
            control: h('div', { className: 'spu-actions' },
              h(Button, {
                disabled: Boolean(busy) || isCurrent,
                onClick: function () {
                  var first = workflows[0] ? workflows[0].id : undefined
                  select(selected.id, model.id, first)
                }
              }, isCurrent ? '当前模型' : '设为当前'),
              workflows.length
                ? h(Button, {
                    onClick: function () { setExpanded(expanded === model.id ? '' : model.id) }
                  }, expanded === model.id ? '收起工作流' : '工作流 ' + workflows.length)
                : null
            ),
            hint: workflows.length ? undefined : '无工作流（先用 workflow 工具设计）',
            hintTone: workflows.length ? undefined : 'error'
          }))
          if (expanded === model.id && workflows.length) {
            workflows.forEach(function (workflow) {
              var isCurrentWorkflow = active && active.workflowId === workflow.id
              modelRowNodes.push(h(Row, {
                key: 'workflow:' + model.id + ':' + workflow.id,
                name: '↳ ' + workflow.name,
                description: workflow.id + ' · ' + (workflow.task || 't2i'),
                control: h('div', { className: 'spu-actions' },
                  h(Button, {
                    disabled: Boolean(busy) || isCurrentWorkflow,
                    onClick: function () { select(selected.id, model.id, workflow.id) }
                  }, isCurrentWorkflow ? '当前工作流' : '设为当前工作流'),
                  h(Button, {
                    onClick: function () {
                      setMessage(JSON.stringify(workflow.ir || {}, null, 2))
                    }
                  }, '查看 IR')
                )
              }))
            })
          }
        })
      }

      var enginePanel = engines.length
        ? h(Panel, null,
            h(Row, {
              name: '引擎',
              control: h(SelectMenu, {
                label: '引擎',
                value: selectedId,
                options: engineOptions,
                onChange: function (id) { setSelectedId(id) }
              })
            }),
            modelRowNodes.length ? modelRowNodes : null
          )
        : h(Panel, null, h(EmptyState, {
            title: '还没有引擎',
            description: '先点「检索最新框架/模型」，或安装 ComfyUI。'
          }))

      var frameworkOptions = (catalog && catalog.frameworks ? catalog.frameworks : [{ id: 'comfyui', name: 'ComfyUI' }]).map(function (framework) {
        return {
          id: framework.id,
          name: framework.name + (framework.adapterReady === false ? '（未实现）' : '')
        }
      })
      var modelOptions = (catalog && catalog.models ? catalog.models : [{ id: 'qwen-image-2.1-int8', name: 'Qwen-Image 2.1 INT8' }]).map(function (model) {
        return {
          id: model.id,
          name: model.name + ' · ' + (model.minVramGb || '?') + 'GB'
        }
      })

      var catalogNodes = []
      if (catalog) {
        (catalog.frameworks || []).forEach(function (framework) {
          catalogNodes.push(h(Row, {
            key: 'framework:' + framework.id,
            name: '框架 · ' + framework.name + (framework.latest ? ' ' + framework.latest : ''),
            description: (framework.adapterReady ? '适配器可用' : '适配器未实现') +
              (framework.strengths && framework.strengths.length ? ' · ' + framework.strengths.join('；') : '')
          }))
        })
        ;(catalog.models || []).forEach(function (model) {
          catalogNodes.push(h(Row, {
            key: 'catalog-model:' + model.id,
            name: '模型 · ' + model.name,
            description: (model.family || 'generic') + ' · 需要 ' + (model.minVramGb || '?') + 'GB 显存 · ' + (model.notes || '')
          }))
        })
      }

      return h(
        PageFrame,
        null,
        h(PageHeader, {
          title: '图像生成引擎',
          lede: '引擎是模型框架（默认 ComfyUI），模型与工作流都挂在引擎下。第一次使用请先检索并安装；没装模型时本插件无法出图，可改用其他途径。',
          mark: h('img', { src: UI_ASSET + 'logo-emblem', alt: '' }),
          markLabel: '图像生成'
        }),

        h(SectionHead, {
          title: '引擎与硬件',
          aside: active
            ? '当前：' + active.engineId + (active.modelId ? ' / ' + active.modelId : '')
            : undefined
        }),
        h(
          Panel,
          null,
          h(Row, { name: '硬件', description: hardwareText }),
          h(Row, {
            name: '引擎操作',
            control: h('div', { className: 'spu-actions' },
              h(Button, { onClick: refresh, disabled: Boolean(busy) }, '刷新'),
              h(Button, { onClick: startEngine, disabled: Boolean(busy) }, '启动引擎'),
              h(Button, { onClick: openEngine, disabled: Boolean(busy) }, '启动并打开引擎界面')
            ),
            hint: busy || undefined
          })
        ),

        h(SectionHead, { title: '引擎菜单' }),
        enginePanel,

        h(SectionHead, { title: '检索与安装' }),
        h(
          Panel,
          null,
          h(Row, {
            name: '关键词',
            control: h('div', { className: 'spu-actions' },
              h('input', {
                style: styles.input,
                value: query,
                onChange: function (e) { setQuery(e.target.value) },
                placeholder: '关键词，例如 qwen-image / sdxl'
              }),
              h(Button, { onClick: search, disabled: Boolean(busy) }, '检索最新框架/模型'),
              h(Button, { onClick: refresh, disabled: Boolean(busy) }, '刷新注册表')
            )
          }),
          h(Row, {
            name: '框架',
            control: h(SelectMenu, {
              label: '框架',
              value: frameworkId,
              options: frameworkOptions,
              onChange: function (id) { setFrameworkId(id) }
            })
          }),
          h(Row, {
            name: '模型',
            control: h(SelectMenu, {
              label: '模型',
              value: modelId,
              options: modelOptions,
              onChange: function (id) { setModelId(id) }
            })
          }),
          h(Row, {
            name: '安装',
            description: '安装会先下载框架（约 2GB）再下载模型权重（数 GB 到数十 GB）；确认后才会开始。',
            control: h(Button, {
              variant: 'primary',
              onClick: install,
              disabled: Boolean(busy)
            }, '下载并安装')
          })
        ),

        catalog
          ? [
              h(SectionHead, {
                key: 'catalog-head',
                title: '检索结果',
                aside: (catalog.frameworks || []).length + ' 个框架 · ' + (catalog.models || []).length + ' 个模型'
              }),
              h(Panel, { key: 'catalog-panel' },
                catalogNodes.length
                  ? catalogNodes
                  : h(EmptyState, { title: '没有检索结果', description: '换个关键词再试。' })
              )
            ]
          : h(Notice, { tone: 'info' }, '内置候选离线可用；联网失败时保留内置版本。'),

        busy ? h(Notice, { tone: 'info' }, busy) : null,
        message ? h(Notice, { tone: 'info' }, message) : null,
        error ? h(Notice, { tone: 'error' }, error) : null
      )
    }

    function NavigationIcon() {
      return h(NavigationMark, {
        src: UI_ASSET + 'logo-sigil-line',
        accentSrc: UI_ASSET + 'logo-sigil-flame',
        accentColor: '#F47910',
        size: 16
      })
    }

    function apply(ctx) {
      var unmountSettingsUiStyle = mountSettingsPageUIStyle(
        typeof document !== 'undefined' ? document : null,
        UI_CSS_ID
      )
      if (unmountSettingsUiStyle && typeof ctx.effect === 'function') {
        ctx.effect(function () { return unmountSettingsUiStyle })
      }

      // 字典（和 @nanmicoder/dsh-agent-teams 一样：slot 注册时带 locale 命名空间）
      try {
        ctx.effect(function () {
          return ctx.locale.register('image-generation', {
            zh: { open: '画图', settings: '图像生成', busy: '启动中…' },
            en: { open: 'Draw', settings: 'Image Generation', busy: 'Starting…' }
          })
        }, 'image-generation: dictionaries')
      } catch (error) {
        if (typeof console !== 'undefined') console.warn('[image-generation] 注册字典失败', error)
      }

      ctx.slots.inject('settings.section', function () {
        try {
          return ctx.slots.register(
            {
              name: 'settings.section',
              id: 'ks-image-generation',
              order: 120,
              locale: 'image-generation',
              label: function () {
                return '图像生成'
              }
            },
            EngineSection
          )
        } catch (error) {
          if (typeof console !== 'undefined') console.warn('[image-generation] 注册设置页失败', error)
          return function () {}
        }
      })

      ctx.slots.inject('settings.section.icon', function () {
        try {
          return ctx.slots.register(
            {
              name: 'settings.section.icon',
              id: 'ks-image-generation',
              order: 120,
              label: function () {
                return '图像生成'
              }
            },
            NavigationIcon
          )
        } catch (error) {
          if (typeof console !== 'undefined') console.warn('[image-generation] 注册设置图标失败', error)
          return function () {}
        }
      })
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  }
})
