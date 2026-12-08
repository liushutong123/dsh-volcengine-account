/**
 * 火山引擎账户管理 —— Client 半。
 *
 * 四个落点：
 *   main（键 volcengine）   完整账户面板：概览 / 用量看板 / 账号 / 模型 / 外观 / 高级设置 / 关于
 *   sidebar.footer.action   侧栏脚入口，点开同一个面板
 *   conversation.input.right 输入框旁的额度胶囊，点开悬浮额度卡片
 *   shell.overlay            悬浮额度卡片本体（避开输入框的 overflow 裁切）
 *
 * 数据经同源路由 /dsh-volcengine/* 取，Host 卸载即失效。
 *
 * @author liushutong123
 */

window.__ModuleLoader__.load({
  id: 'dsh-volcengine-account',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const API = '/dsh-volcengine'
    const PANEL_KEY = 'volcengine'
    const VERSION = '0.1.0'

    const TABS = [
      { id: 'overview', label: '概览' },
      { id: 'usage', label: '用量看板' },
      { id: 'account', label: '账号' },
      { id: 'models', label: '模型' },
      { id: 'appearance', label: '外观' },
      { id: 'advanced', label: '高级设置' },
      { id: 'about', label: '关于' },
    ]

    const CSS = `
.dve-root{--dve-gap:12px;height:100%;display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.dve-scroll{flex:1;min-height:0;overflow:auto;padding:0 28px 28px}
.dve-head{display:flex;align-items:flex-start;gap:16px;padding:26px 28px 14px}
.dve-logo{width:52px;height:52px;border-radius:14px;flex:none;display:flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
.dve-logo svg{width:30px;height:30px;display:block}
.dve-titles{flex:1;min-width:0}
.dve-title{font-size:26px;font-weight:650;letter-spacing:-.2px;margin:0;line-height:1.2}
.dve-sub{margin-top:5px;color:var(--dsw-alias-label-secondary);font-size:12.5px}
.dve-pill{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:8px;font-size:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);white-space:nowrap}
.dve-pill .dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}
.dve-pill.ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 35%,transparent)}
.dve-pill.ok .dot{background:var(--dsw-alias-state-success-primary)}
.dve-pill.warn{color:var(--dsw-alias-state-warn-primary)}
.dve-pill.warn .dot{background:var(--dsw-alias-state-warn-primary)}
.dve-pill.err{color:var(--dsw-alias-state-error-primary)}
.dve-pill.err .dot{background:var(--dsw-alias-state-error-primary)}
.dve-tabs{display:flex;gap:22px;padding:0 28px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.dve-tab{position:relative;padding:9px 0 11px;font-size:13px;color:var(--dsw-alias-label-secondary);background:none;border:0;cursor:pointer}
.dve-tab:hover{color:var(--dsw-alias-label-primary)}
.dve-tab.on{color:var(--dsw-alias-label-primary);font-weight:600}
.dve-tab.on:after{content:'';position:absolute;left:0;right:0;bottom:-1px;height:2px;border-radius:2px;background:var(--dsw-alias-label-primary)}
.dve-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:18px 20px}
.dve-card+.dve-card{margin-top:14px}
.dve-card-head{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.dve-card-title{font-size:13px;font-weight:600}
.dve-card-hint{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dve-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.dve-stat{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px}
.dve-stat-k{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dve-stat-v{font-size:24px;font-weight:640;margin-top:6px;letter-spacing:-.3px;font-variant-numeric:tabular-nums}
.dve-stat-v small{font-size:12px;font-weight:400;color:var(--dsw-alias-label-secondary);margin-left:4px}
.dve-bar{position:relative;height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:visible;margin-top:8px}
.dve-bar-fill{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:var(--dsw-alias-brand-primary);transition:width .18s ease}
.dve-bar-knob{position:absolute;top:50%;width:10px;height:10px;border-radius:50%;background:var(--dsw-alias-bg-layer-1);border:2px solid var(--dsw-alias-brand-primary);transform:translate(-50%,-50%);transition:left .18s ease}
.dve-bar.warn .dve-bar-fill{background:var(--dsw-alias-state-warn-primary)}
.dve-bar.warn .dve-bar-knob{border-color:var(--dsw-alias-state-warn-primary)}
.dve-bar.err .dve-bar-fill{background:var(--dsw-alias-state-error-primary)}
.dve-bar.err .dve-bar-knob{border-color:var(--dsw-alias-state-error-primary)}
.dve-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid var(--dsw-alias-border-l1)}
.dve-row:first-child{border-top:0}
.dve-row-k{color:var(--dsw-alias-label-primary)}
.dve-row-v{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dve-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12.5px;cursor:pointer;white-space:nowrap}
.dve-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.dve-btn:disabled{opacity:.5;cursor:default}
.dve-btn.primary{background:var(--dsw-alias-brand-primary);border-color:transparent;color:#fff}
.dve-btn.primary:hover{filter:brightness(1.06)}
.dve-btn.ghost{border-color:transparent;background:transparent}
.dve-btn.danger{color:var(--dsw-alias-state-error-primary)}
.dve-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dve-input,.dve-select{height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12.5px;outline:none;min-width:0}
.dve-input:focus,.dve-select:focus{border-color:var(--dsw-alias-brand-primary)}
.dve-field{display:flex;flex-direction:column;gap:6px}
.dve-field>span{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dve-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.dve-seg{display:inline-flex;padding:2px;border-radius:9px;background:var(--dsw-alias-bg-layer-2);gap:2px}
.dve-seg button{height:26px;padding:0 10px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer;white-space:nowrap}
.dve-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.dve-switch{position:relative;width:38px;height:22px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);cursor:pointer;padding:0;flex:none;transition:background .15s ease,border-color .15s ease}
.dve-switch.is-on{background:var(--dsw-alias-brand-primary);border-color:transparent}
.dve-switch:disabled{opacity:.45;cursor:default}
.dve-switch-knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:left .15s ease}
.dve-switch.is-on .dve-switch-knob{left:18px}
.dve-list{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;overflow:auto;background:var(--dsw-alias-bg-layer-1)}
.dve-item{display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;border-left:2px solid transparent}
.dve-item:hover{background:var(--dsw-alias-bg-layer-2)}
.dve-item.on{background:var(--dsw-alias-bg-layer-2);border-left-color:var(--dsw-alias-brand-primary)}
.dve-item-main{flex:1;min-width:0}
.dve-item-name{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dve-item-sub{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:1px;display:flex;align-items:center;gap:6px}
.dve-tag{display:inline-flex;align-items:center;height:16px;padding:0 5px;border-radius:4px;font-size:10.5px;line-height:1;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}
.dve-tag.green{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 40%,transparent)}
.dve-tag.brand{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.dve-kv{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.9}
.dve-kv b{color:var(--dsw-alias-label-primary);font-weight:600}
.dve-note{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dve-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:9px 11px;white-space:pre-wrap;word-break:break-all;color:var(--dsw-alias-label-primary)}
.dve-empty{padding:26px 8px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12.5px}
.dve-alert{border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent);color:var(--dsw-alias-label-primary);border-radius:10px;padding:10px 12px;font-size:12px;display:flex;gap:8px;align-items:flex-start}
.dve-alert+.dve-alert{margin-top:8px}
.dve-model{display:flex;gap:14px;min-height:0}
.dve-model-list{width:270px;flex:none;max-height:430px}
.dve-model-detail{flex:1;min-width:0;padding:2px 0 0 4px}
.dve-detail-title{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600}
.dve-detail-id{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:2px;font-family:ui-monospace,Menlo,Consolas,monospace}
.dve-detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 18px;margin-top:16px}
.dve-detail-cell .k{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dve-detail-cell .v{margin-top:6px;height:32px;display:flex;align-items:center;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);font-variant-numeric:tabular-nums;font-size:12.5px}
.dve-detail-cell .t{margin-top:5px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dve-mods{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.dve-mod{display:inline-flex;height:24px;align-items:center;padding:0 9px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1);font-size:12px;color:var(--dsw-alias-label-secondary)}
.dve-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 4px 0;font-size:11.5px;color:var(--dsw-alias-label-secondary);border-top:1px solid var(--dsw-alias-border-l1);margin-top:14px}
/* 输入框额度胶囊 */
.dve-quota-pill{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 10px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1;cursor:pointer;white-space:nowrap;font-variant-numeric:tabular-nums}
.dve-quota-pill:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dve-quota-dot{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary);flex:none}
.dve-quota-pill.warn .dve-quota-dot{background:var(--dsw-alias-state-warn-primary)}
.dve-quota-pill.err .dve-quota-dot{background:var(--dsw-alias-state-error-primary)}
/* 悬浮额度卡片 */
.dve-pop{position:fixed;z-index:2300;width:344px;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);box-shadow:0 18px 44px rgba(0,0,0,.20);padding:14px 16px 10px;color:var(--dsw-alias-label-primary)}
.dve-pop-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
.dve-pop-title{font-size:13px;font-weight:600}
.dve-pop-quota{margin-bottom:11px}
.dve-pop-quota-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dve-pop-quota-top b{color:var(--dsw-alias-label-primary);font-weight:600;font-variant-numeric:tabular-nums}
.dve-pop-quota-top .pct{font-variant-numeric:tabular-nums}
.dve-pop-quota .dve-bar{height:4px;margin-top:6px}
.dve-pop-quota .dve-bar-knob{width:8px;height:8px;border-width:2px}
.dve-pop-note{margin-top:10px;padding-top:10px;border-top:1px solid var(--dsw-alias-border-l1);font-size:11.5px;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;justify-content:space-between;gap:8px}
.dve-pop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dve-link{background:none;border:0;padding:0;font-size:11.5px;color:var(--dsw-alias-brand-primary);cursor:pointer}
.dve-link:hover{text-decoration:underline}
.dve-modal{position:fixed;inset:0;z-index:2400;background:rgba(0,0,0,.34);display:flex;align-items:center;justify-content:center;padding:24px}
.dve-modal-card{width:min(560px,100%);max-height:80vh;overflow:auto;border-radius:14px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);box-shadow:0 24px 60px rgba(0,0,0,.28);padding:20px 22px}
.dve-modal-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:14px}
.dve-modal-title{font-size:15px;font-weight:600}
.dve-modal-close{margin-left:auto;width:26px;height:26px;border-radius:7px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:16px;line-height:1}
.dve-modal-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.dve-current{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.dve-current-cell{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:12px}
.dve-current-k{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.dve-current-v{margin-top:5px;font-size:13px;font-weight:600;word-break:break-all;font-family:ui-monospace,Menlo,Consolas,monospace}
.dve-rowline{display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap}
`

    /* ── 数据层 ─────────────────────────────────────────────────────────── */

    const traced = new Set()
    function trace(tag) {
      if (traced.has(tag)) return
      traced.add(tag)
      try {
        fetch(`${API}/trace?tag=${encodeURIComponent(tag)}`).catch(() => {})
      } catch (error) {
        /* 追踪失败不影响界面 */
      }
    }

    trace('module')

    const store = {
      snapshot: { loading: true, error: '', view: null, dataDir: '', refreshing: false },
      subs: new Set(),
      listeners: new Set(),
      set(patch) {
        this.snapshot = { ...this.snapshot, ...patch }
        for (const fn of this.listeners) {
          try {
            fn()
          } catch (error) {
            console.error('[volcengine] subscriber failed', error)
          }
        }
      },
      subscribe(fn) {
        this.listeners.add(fn)
        return () => this.listeners.delete(fn)
      },
    }

    /** 悬浮卡片与胶囊共享的界面状态，不参与持久化。 */
    const ui = {
      snapshot: { tab: 'overview', cardOpen: false, anchor: null, modelQuery: '', modelDialog: null },
      set(patch) {
        this.snapshot = { ...this.snapshot, ...patch }
        for (const fn of this.uiListeners) {
          try {
            fn()
          } catch (error) {
            console.error('[volcengine] ui subscriber failed', error)
          }
        }
      },
      uiListeners: new Set(),
      subscribe(fn) {
        this.uiListeners.add(fn)
        return () => this.uiListeners.delete(fn)
      },
    }

    function useStore(source) {
      const [value, setValue] = React.useState(source.snapshot)
      React.useEffect(() => source.subscribe(() => setValue(source.snapshot)), [source])
      return value
    }

    /** 路由没挂上时拿到的可能是空响应或 SPA 首页，这里给出能看懂的原因。 */
    async function readJson(response) {
      const text = await response.text()
      if (!text || !text.trim()) throw new Error(`接口返回空响应（HTTP ${response.status}），插件路由可能还没注册`)
      try {
        return JSON.parse(text)
      } catch (error) {
        throw new Error(`接口返回的不是 JSON（HTTP ${response.status}），多半走到了页面兜底路由`)
      }
    }

    async function loadState() {
      try {
        const response = await fetch(`${API}/state`, { headers: { Accept: 'application/json' } })
        const data = await readJson(response)
        if (!data.ok) throw new Error(data.error || '读取失败')
        store.set({ loading: false, error: '', view: data.state, dataDir: data.dataDir || '' })
      } catch (error) {
        store.set({ loading: false, error: error.message || String(error) })
      }
    }

    async function saveState(patch) {
      const response = await fetch(`${API}/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const data = await readJson(response)
      if (!data.ok) throw new Error(data.error || '保存失败')
      store.set({ view: data.state, dataDir: data.dataDir || '', error: '' })
      return data.state
    }

    async function refreshSnapshot() {
      store.set({ refreshing: true })
      try {
        const response = await fetch(`${API}/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        const data = await readJson(response)
        if (!data.ok) throw new Error(data.error || '刷新失败')
        store.set({ view: data.state, refreshing: false, error: '' })
      } catch (error) {
        store.set({ refreshing: false, error: error.message || String(error) })
      }
    }

    /* ── 展示工具 ───────────────────────────────────────────────────────── */

    function money(value, digits) {
      const n = Number(value)
      if (!Number.isFinite(n)) return '—'
      return `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: digits ?? 2, maximumFractionDigits: digits ?? 2 })}`
    }

    function num(value) {
      const n = Number(value)
      if (!Number.isFinite(n)) return '—'
      return n.toLocaleString('zh-CN')
    }

    function clampPercent(value) {
      const n = Number(value)
      if (!Number.isFinite(n)) return 0
      return Math.max(0, Math.min(100, n))
    }

    function toneOf(percent) {
      if (percent >= 90) return 'err'
      if (percent >= 70) return 'warn'
      return ''
    }

    function formatMoment(iso) {
      if (!iso) return '—'
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return String(iso).slice(0, 16)
      return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    }

    function shortTime(iso) {
      if (!iso) return '—'
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return '—'
      return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    }

    const PERIOD_LABEL = { '5h': '5 小时', weekly: '每周', monthly: '每月', session: '会话', daily: '今日' }

    function periodLabel(label) {
      return PERIOD_LABEL[label] || label || '周期'
    }

    /** 面板展示用：优先「5h → weekly → monthly」，其余按原顺序补齐。 */
    function sortedPeriods(periods) {
      const order = ['5h', 'session', 'weekly', 'monthly', 'daily']
      return [...(periods || [])].sort((left, right) => {
        const a = order.indexOf(left.label)
        const b = order.indexOf(right.label)
        return (a < 0 ? 99 : a) - (b < 0 ? 99 : b)
      })
    }

    /** 额度胶囊取一个代表周期：5h 优先，其次第一个。 */
    function leadPeriod(snapshot) {
      const plan = (snapshot?.plans || []).find((item) => (item.periods || []).length > 0)
      if (!plan) return null
      const periods = sortedPeriods(plan.periods)
      return periods.find((period) => period.label === '5h') || periods[0] || null
    }

    function useStyleOnce() {
      React.useEffect(() => {
        if (document.querySelector('style[data-dve-style]')) return
        const node = document.createElement('style')
        node.dataset.dveStyle = '1'
        node.textContent = CSS
        document.head.appendChild(node)
      }, [])
    }

    /* ── 基础控件 ───────────────────────────────────────────────────────── */

    function Bar({ percent, tone }) {
      const width = clampPercent(percent)
      return h(
        'div',
        { className: `dve-bar ${tone || ''}` },
        h('div', { className: 'dve-bar-fill', style: { width: `${width}%` } }),
        h('div', { className: 'dve-bar-knob', style: { left: `${width}%` } }),
      )
    }

    function Toggle({ checked, onChange, disabled }) {
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': checked ? 'true' : 'false',
          disabled: Boolean(disabled),
          className: `dve-switch${checked ? ' is-on' : ''}`,
          onClick: (event) => {
            event.stopPropagation()
            if (!disabled) onChange(!checked)
          },
        },
        h('span', { className: 'dve-switch-knob' }),
      )
    }

    function Segmented({ value, options, onChange }) {
      return h(
        'div',
        { className: 'dve-seg' },
        options.map((option) =>
          h(
            'button',
            {
              key: option.value,
              type: 'button',
              className: value === option.value ? 'on' : '',
              onClick: () => onChange(option.value),
            },
            option.label,
          ),
        ),
      )
    }

    function StatusPill({ view, error }) {
      if (!view) {
        return error
          ? h('span', { className: 'dve-pill err' }, h('span', { className: 'dot' }), '接口未就绪')
          : h('span', { className: 'dve-pill' }, h('span', { className: 'dot' }), '读取中')
      }
      const snapshot = view.snapshot
      if (!snapshot) return h('span', { className: 'dve-pill warn' }, h('span', { className: 'dot' }), '尚未取数')
      if (snapshot.ok) return h('span', { className: 'dve-pill ok' }, h('span', { className: 'dot' }), '服务已就绪')
      const provider = snapshot.provider === 'arkcli' ? 'arkcli 未就绪' : snapshot.provider === 'openapi' ? 'AK/SK 未生效' : '待配置'
      return h('span', { className: 'dve-pill warn' }, h('span', { className: 'dot' }), provider)
    }

    function Errors({ errors }) {
      if (!errors || errors.length === 0) return null
      return h(
        'div',
        { style: { marginTop: 12 } },
        errors.slice(0, 4).map((error, index) =>
          h(
            'div',
            { className: 'dve-alert', key: `${error.step}-${index}` },
            h('span', { style: { flex: 'none' } }, '⚠'),
            h('span', null, `${error.step}：${error.message}`),
          ),
        ),
      )
    }

    /* ── 概览 ───────────────────────────────────────────────────────────── */

    function OverviewTab({ view, onRefresh, refreshing }) {
      const snapshot = view?.snapshot
      const budgets = view?.budgets || { daily: 0, weekly: 0, monthly: 0 }
      const billing = snapshot?.billing
      const monthPercent = budgets.monthly > 0 && billing ? (billing.monthTotal / budgets.monthly) * 100 : 0
      const dayPercent = budgets.daily > 0 && billing ? (billing.today / budgets.daily) * 100 : 0
      const plan = (snapshot?.plans || [])[0]
      const periods = sortedPeriods(plan?.periods || [])
      const monthly = periods.find((period) => period.label === 'monthly')
      const balance = snapshot?.balance
      const freeModels = snapshot?.freeQuota || []
      const freeRemaining = freeModels.reduce((acc, model) => acc + (model.remaining || 0), 0)
      const billingError = (snapshot?.errors || []).find((error) => error.step === 'billing')

      const session = periods.find((period) => period.label === '5h' || period.label === 'session')
      const weekly = periods.find((period) => period.label === 'weekly')

      return h(
        'div',
        null,
        h(
          'div',
          { className: 'dve-grid' },
          billing
            ? [
                h('div', { className: 'dve-stat', key: 'balance' }, h('div', { className: 'dve-stat-k' }, '可用余额'), h('div', { className: 'dve-stat-v' }, balance?.available !== undefined ? money(balance.available) : '—')),
                h('div', { className: 'dve-stat', key: 'month' }, h('div', { className: 'dve-stat-k' }, '本月消费'), h('div', { className: 'dve-stat-v' }, money(billing.monthTotal))),
                h('div', { className: 'dve-stat', key: 'day' }, h('div', { className: 'dve-stat-k' }, '今日消费'), h('div', { className: 'dve-stat-v' }, money(billing.today))),
              ]
            : [
                h(
                  'div',
                  { className: 'dve-stat', key: 'session' },
                  h('div', { className: 'dve-stat-k' }, session ? `${periodLabel(session.label)}窗口已用` : '会话窗口已用'),
                  h('div', { className: 'dve-stat-v' }, session ? `${clampPercent(session.percent).toFixed(0)}%` : '—', session ? h('small', null, `重置 ${formatMoment(session.resetAt)}`) : null),
                ),
                h(
                  'div',
                  { className: 'dve-stat', key: 'weekly' },
                  h('div', { className: 'dve-stat-k' }, '本周已用'),
                  h('div', { className: 'dve-stat-v' }, weekly ? `${clampPercent(weekly.percent).toFixed(0)}%` : '—', weekly ? h('small', null, `重置 ${formatMoment(weekly.resetAt)}`) : null),
                ),
              ],
          h(
            'div',
            { className: 'dve-stat' },
            h('div', { className: 'dve-stat-k' }, '套餐月额度已用'),
            h('div', { className: 'dve-stat-v' }, monthly ? `${clampPercent(monthly.percent).toFixed(0)}%` : '—', monthly ? h('small', null, `重置 ${formatMoment(monthly.resetAt)}`) : null),
          ),
          h(
            'div',
            { className: 'dve-stat' },
            h('div', { className: 'dve-stat-k' }, '免费额度模型'),
            h('div', { className: 'dve-stat-v' }, freeModels.length ? `${freeModels.length} 个` : '—', freeModels.length ? h('small', null, `${num(freeRemaining)} tokens 剩余`) : null),
          ),
        ),
        billing
          ? h(
              'div',
              { className: 'dve-card', style: { marginTop: 14 } },
              h(
                'div',
                { className: 'dve-card-head' },
                h('div', { className: 'dve-card-title' }, '预算执行'),
                h('div', { className: 'dve-card-hint' }, `月预算 ${money(budgets.monthly, 0)} · 日预算 ${money(budgets.daily, 0)}`),
                h('div', { style: { flex: 1 } }),
                h('button', { className: 'dve-btn', onClick: onRefresh, disabled: refreshing }, refreshing ? '刷新中…' : '刷新'),
              ),
              h(
                'div',
                null,
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'space-between', fontSize: 12 } },
                  h('span', null, '本月'),
                  h('span', { className: 'dve-row-v' }, `${money(billing.monthTotal)} / ${money(budgets.monthly, 0)} · ${clampPercent(monthPercent).toFixed(1)}%`),
                ),
                h(Bar, { percent: monthPercent, tone: toneOf(monthPercent) }),
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 14 } },
                  h('span', null, '今日'),
                  h('span', { className: 'dve-row-v' }, `${money(billing.today)} / ${money(budgets.daily, 0)} · ${clampPercent(dayPercent).toFixed(1)}%`),
                ),
                h(Bar, { percent: dayPercent, tone: toneOf(dayPercent) }),
              ),
            )
          : h(
              'div',
              { className: 'dve-card', style: { marginTop: 14 } },
              h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '预算执行'), h('div', { className: 'dve-card-hint' }, '没有账单数据时只显示套餐额度')),
              h('div', { className: 'dve-note' }, billingError ? billingError.message : '还没有账单数据，点右上角刷新重试。'),
            ),
        plan
          ? h(
              'div',
              { className: 'dve-card' },
              h(
                'div',
                { className: 'dve-card-head' },
                h('div', { className: 'dve-card-title' }, `套餐额度 · ${plan.product}${plan.tier ? ` · ${plan.tier}` : ''}`),
                h('div', { className: 'dve-card-hint' }, plan.edition === 'team' ? '团队版' : '个人版'),
              ),
              periods.map((period) =>
                h(
                  'div',
                  { key: period.label, style: { marginBottom: 12 } },
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'space-between', fontSize: 12 } },
                    h('span', null, periodLabel(period.label)),
                    h(
                      'span',
                      { className: 'dve-row-v' },
                      period.used !== undefined && period.total !== undefined
                        ? `${num(period.used)} / ${num(period.total)} · ${clampPercent(period.percent).toFixed(1)}% · 重置 ${formatMoment(period.resetAt)}`
                        : `${clampPercent(period.percent).toFixed(1)}% · 重置 ${formatMoment(period.resetAt)}`,
                    ),
                  ),
                  h(Bar, { percent: period.percent, tone: toneOf(period.percent) }),
                ),
              ),
              plan.error ? h('div', { className: 'dve-note' }, plan.error) : null,
            )
          : null,
        h(
          'div',
          { className: 'dve-card' },
          h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '数据通道')),
          h(
            'div',
            { className: 'dve-kv' },
            h('div', null, '取数方式 ', h('b', null, snapshot?.provider === 'arkcli' ? 'arkcli' : snapshot?.provider === 'openapi' ? 'OpenAPI (AK/SK)' : '未就绪')),
            h('div', null, 'arkcli ', h('b', null, snapshot?.arkcli?.available ? snapshot.arkcli.version || '已安装' : '未安装')),
            h(
              'div',
              null,
              '身份 ',
              h('b', null, snapshot?.viewer?.userName ? `${snapshot.viewer.userName}${snapshot.viewer.accountId ? ` · ${snapshot.viewer.accountId}` : ''}` : '未知'),
              snapshot?.viewer?.authMethod ? ` · ${snapshot.viewer.authMethod}` : '',
              snapshot?.viewer?.region ? ` · ${snapshot.viewer.region}` : '',
            ),
            h('div', null, '本期 token ', h('b', null, snapshot?.usage ? num(snapshot.usage.tokens) : '—'), ' · 更新于 ', h('b', null, shortTime(snapshot?.at))),
          ),
          h(Errors, { errors: snapshot?.errors }),
        ),
      )
    }

    /* ── 用量看板 ───────────────────────────────────────────────────────── */

    function UsageTab({ view }) {
      const snapshot = view?.snapshot
      const billing = snapshot?.billing
      const freeModels = snapshot?.freeQuota || []
      const billingError = (snapshot?.errors || []).find((error) => error.step === 'billing')

      const freeBlock =
        freeModels.length > 0
          ? h(
              'div',
              { className: 'dve-card' },
              h(
                'div',
                { className: 'dve-card-head' },
                h('div', { className: 'dve-card-title' }, `模型免费额度 ${freeModels.length}`),
                h('div', { className: 'dve-card-hint' }, '按剩余 tokens 排序，只列前 10 个'),
                h('div', { style: { flex: 1 } }),
                h('span', { className: 'dve-tag' }, '取自 arkcli usage balance'),
              ),
              [...freeModels]
                .sort((left, right) => (right.remaining || 0) - (left.remaining || 0))
                .slice(0, 10)
                .map((model) =>
                  h(
                    'div',
                    { key: model.id, style: { marginBottom: 10 } },
                    h(
                      'div',
                      { style: { display: 'flex', justifyContent: 'space-between', fontSize: 12 } },
                      h('span', null, `${model.name}${model.state ? ` · ${model.state}` : ''}`),
                      h('span', { className: 'dve-row-v' }, `${num(model.remaining)} / ${num(model.total)} tokens`),
                    ),
                    h(Bar, { percent: model.percent, tone: toneOf(model.percent) }),
                  ),
                ),
            )
          : null

      if (!billing) {
        return h(
          'div',
          null,
          h(
            'div',
            { className: 'dve-card' },
            h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '账单')),
            h('div', { className: 'dve-note' }, billingError ? billingError.message : '还没有账单数据，点右上角刷新重试。'),
            h('div', { className: 'dve-note', style: { marginTop: 8 } }, '账单依赖火山计费中心的拆账接口；未开通拆账时这一页只有免费额度可用。'),
          ),
          freeBlock,
        )
      }
      const maxProduct = billing.byProduct.reduce((acc, item) => Math.max(acc, item.amount), 0) || 1
      const maxDay = billing.daily.reduce((acc, item) => Math.max(acc, item.amount), 0) || 1
      return h(
        'div',
        null,
        h(
          'div',
          { className: 'dve-card' },
          h(
            'div',
            { className: 'dve-card-head' },
            h('div', { className: 'dve-card-title' }, `账期 ${billing.period}`),
            h('div', { className: 'dve-card-hint' }, `${num(billing.rows)} 行 · 合计 ${money(billing.monthTotal)}`),
            h('div', { style: { flex: 1 } }),
            billing.truncated ? h('span', { className: 'dve-tag brand' }, '已截断') : null,
          ),
          billing.byProduct.length === 0
            ? h('div', { className: 'dve-empty' }, '该账期还没有按产品拆分的应付金额。')
            : billing.byProduct.map((item) =>
                h(
                  'div',
                  { key: item.code, style: { marginBottom: 10 } },
                  h(
                    'div',
                    { style: { display: 'flex', justifyContent: 'space-between', fontSize: 12 } },
                    h('span', null, item.name),
                    h('span', { className: 'dve-row-v' }, money(item.amount)),
                  ),
                  h(Bar, { percent: (item.amount / maxProduct) * 100 }),
                ),
              ),
        ),
        h(
          'div',
          { className: 'dve-card' },
          h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '按天消费'), h('div', { className: 'dve-card-hint' }, 'T+1 出账，当天可能不全')),
          billing.daily.length === 0
            ? h('div', { className: 'dve-empty' }, '没有带日期的账单行。')
            : h(
                'div',
                { style: { display: 'flex', alignItems: 'flex-end', gap: 4, height: 120 } },
                billing.daily.slice(-30).map((item) =>
                  h(
                    'div',
                    { key: item.date, title: `${item.date} ${money(item.amount)}`, style: { flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' } },
                    h('div', { style: { height: `${Math.max(2, (item.amount / maxDay) * 100)}%`, background: 'var(--dsw-alias-brand-primary)', borderRadius: 3, opacity: 0.85 } }),
                  ),
                ),
              ),
        ),
        freeBlock,
      )
    }

    /* ── 账号 ───────────────────────────────────────────────────────────── */

    function AccountTab({ view }) {
      const [accessKey, setAccessKey] = React.useState('')
      const [secretKey, setSecretKey] = React.useState('')
      const [region, setRegion] = React.useState(view?.account?.region || 'cn-north-1')
      const [provider, setProvider] = React.useState(view?.account?.provider || 'auto')
      const [busy, setBusy] = React.useState('')
      const [message, setMessage] = React.useState('')

      React.useEffect(() => {
        setRegion(view?.account?.region || 'cn-north-1')
        setProvider(view?.account?.provider || 'auto')
      }, [view?.account?.region, view?.account?.provider])

      const run = async (nextProvider) => {
        setBusy('save')
        setMessage('')
        try {
          const patch = { account: { provider: nextProvider || provider, region } }
          if (accessKey.trim()) patch.account.accessKey = accessKey.trim()
          if (secretKey.trim()) patch.account.secretKey = secretKey.trim()
          await saveState(patch)
          setAccessKey('')
          setSecretKey('')
          setMessage('已保存')
        } catch (error) {
          setMessage(error.message || String(error))
        } finally {
          setBusy('')
        }
      }

      const test = async () => {
        setBusy('probe')
        setMessage('')
        try {
          const response = await fetch(`${API}/probe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accessKey: accessKey.trim() || undefined, secretKey: secretKey.trim() || undefined, region, provider, save: true }),
          })
          const data = await readJson(response)
          if (data.state) store.set({ view: data.state })
          const probe = data.probe
          setMessage(probe?.ok ? '连通性正常' : `未能取数：${(probe?.errors || []).map((item) => item.message).join('；') || '未知原因'}`)
          if (data.state) {
            setAccessKey('')
            setSecretKey('')
          }
        } catch (error) {
          setMessage(error.message || String(error))
        } finally {
          setBusy('')
        }
      }

      const clear = async () => {
        setBusy('clear')
        try {
          await saveState({ account: { clear: true } })
          setMessage('凭据已清除')
        } catch (error) {
          setMessage(error.message || String(error))
        } finally {
          setBusy('')
        }
      }

      const snapshot = view?.snapshot
      return h(
        'div',
        null,
        h(
          'div',
          { className: 'dve-card' },
          h(
            'div',
            { className: 'dve-card-head' },
            h('div', { className: 'dve-card-title' }, '取数方式'),
            h('div', { className: 'dve-card-hint' }, 'arkcli 能拿到套餐额度；AK/SK 只能拿到余额与按产品账单'),
          ),
          h(Segmented, {
            value: provider,
            options: [
              { value: 'auto', label: '自动' },
              { value: 'arkcli', label: 'arkcli' },
              { value: 'openapi', label: 'AK/SK' },
            ],
            onChange: (value) => {
              setProvider(value)
              run(value)
            },
          }),
          h(
            'div',
            { className: 'dve-kv', style: { marginTop: 12 } },
            h('div', null, 'arkcli ', h('b', null, snapshot?.arkcli?.available ? snapshot.arkcli.version || '已安装' : '未检测到')),
            h('div', null, '凭据 ', h('b', null, view?.account?.accessKeyMasked || '未配置'), view?.account?.hasSecret ? ' · SecretKey 已保存' : ''),
            h('div', null, '身份 ', h('b', null, snapshot?.viewer?.userName || '未知'), snapshot?.viewer?.authMethod ? ` · ${snapshot.viewer.authMethod}` : ''),
          ),
          snapshot?.arkcli?.available
            ? null
            : h(
                'div',
                { className: 'dve-code', style: { marginTop: 12 } },
                'PowerShell 安装：\n$env:ARKCLI_INSTALL_NPM = \'@volcengine/ark-cli@latest\'; irm https://lf3-static.bytednsdoc.com/obj/eden-cn/psjryh/ljhwZthlaukjlkulzlp/prod/install.ps1 | iex\n\n装完登录（会拉起浏览器 SSO）：\narkcli auth login volc-sso\narkcli auth status',
              ),
        ),
        h(
          'div',
          { className: 'dve-card' },
          h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, 'AccessKey / SecretKey')),
          h(
            'div',
            { className: 'dve-fields' },
            h('label', { className: 'dve-field' }, h('span', null, 'AccessKey'), h('input', { className: 'dve-input', value: accessKey, placeholder: view?.account?.accessKeyMasked || 'AKLT…', onChange: (event) => setAccessKey(event.target.value) })),
            h('label', { className: 'dve-field' }, h('span', null, 'SecretKey'), h('input', { className: 'dve-input', type: 'password', value: secretKey, placeholder: view?.account?.hasSecret ? '已保存，留空即不修改' : '粘贴 SecretKey', onChange: (event) => setSecretKey(event.target.value) })),
            h('label', { className: 'dve-field' }, h('span', null, 'Region'), h('input', { className: 'dve-input', value: region, onChange: (event) => setRegion(event.target.value) })),
          ),
          h(
            'div',
            { className: 'dve-actions', style: { marginTop: 14 } },
            h('button', { className: 'dve-btn primary', onClick: () => run(), disabled: busy !== '' }, busy === 'save' ? '保存中…' : '保存'),
            h('button', { className: 'dve-btn', onClick: test, disabled: busy !== '' }, busy === 'probe' ? '测试中…' : '保存并测试'),
            h('button', { className: 'dve-btn danger', onClick: clear, disabled: busy !== '' }, '清除凭据'),
            message ? h('span', { className: 'dve-note' }, message) : null,
          ),
          h(
            'div',
            { className: 'dve-note', style: { marginTop: 10 } },
            `凭据只写在 ${view ? '本地状态文件' : '本地'} 里，不进 profile 的 cordis.patch.yml，也不会出现在任何返回值中。`,
          ),
        ),
      )
    }

    function ModelsTab({ view }) {
      const uiState = useStore(ui)
      const snapshot = view?.snapshot
      const modelSet = snapshot?.models
      const overrides = view?.modelOverrides || {}
      const [busy, setBusy] = React.useState('')
      const [message, setMessage] = React.useState('')
      const [draft, setDraft] = React.useState({ ctx: '', maxInput: '', maxOut: '' })
      const [planPick, setPlanPick] = React.useState('')
      const [profilePick, setProfilePick] = React.useState('')

      const list = (modelSet?.list || []).map((model) => {
        const override = overrides[model.id] || {}
        return {
          ...model,
          ctx: override.ctx !== undefined ? override.ctx : model.ctx,
          maxInput: override.maxInput !== undefined ? override.maxInput : model.maxInput,
          maxOut: override.maxOut !== undefined ? override.maxOut : model.maxOut,
          overridden: Object.keys(override).length > 0,
        }
      })
      const selectedId = modelSet?.selected || ''
      const profileText = snapshot?.profileModels?.defaults?.text || ''
      const dialogId = uiState.modelDialog
      const dialogModel = list.find((model) => model.id === dialogId) || null
      const query = uiState.modelQuery.trim().toLowerCase()
      const filtered = list.filter((model) => !query || model.id.toLowerCase().includes(query) || model.name.toLowerCase().includes(query))

      React.useEffect(() => {
        setPlanPick(selectedId)
      }, [selectedId])
      React.useEffect(() => {
        setProfilePick(profileText)
      }, [profileText])
      React.useEffect(() => {
        if (!dialogModel) return
        setDraft({ ctx: dialogModel.ctx ?? '', maxInput: dialogModel.maxInput ?? '', maxOut: dialogModel.maxOut ?? '' })
      }, [dialogId])

      const switchModel = async (scope, modelId) => {
        if (!modelId) return
        setBusy(scope)
        setMessage('')
        try {
          const response = await fetch(`${API}/model`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scope, modelId }),
          })
          const data = await readJson(response)
          if (data.state) store.set({ view: data.state })
          setMessage(data.ok ? `${scope === 'plan' ? '套餐' : 'CLI 默认'} 已切到 ${modelId}` : `切换失败：${data.error || '未知原因'}`)
        } catch (error) {
          setMessage(error.message || String(error))
        } finally {
          setBusy('')
        }
      }

      const saveOverride = async () => {
        if (!dialogModel) return
        try {
          await saveState({
            modelOverrides: {
              [dialogModel.id]: {
                ctx: draft.ctx === '' ? undefined : Number(draft.ctx),
                maxInput: draft.maxInput === '' ? undefined : Number(draft.maxInput),
                maxOut: draft.maxOut === '' ? undefined : Number(draft.maxOut),
              },
            },
          })
          setMessage('已保存本地覆盖')
        } catch (error) {
          setMessage(error.message || String(error))
        }
      }

      const clearOverride = async () => {
        if (!dialogModel) return
        try {
          await saveState({ modelOverrides: { [dialogModel.id]: {} } })
          setMessage('已恢复服务端上报值')
        } catch (error) {
          setMessage(error.message || String(error))
        }
      }

      const modal =
        dialogModel === null
          ? null
          : h(
              'div',
              {
                className: 'dve-modal',
                onMouseDown: (event) => {
                  if (event.target === event.currentTarget) ui.set({ modelDialog: null })
                },
              },
              h(
                'div',
                { className: 'dve-modal-card', role: 'dialog', 'aria-label': '模型信息' },
                h(
                  'div',
                  { className: 'dve-modal-head' },
                  h(
                    'div',
                    null,
                    h('div', { className: 'dve-modal-title' }, dialogModel.name),
                    h('div', { className: 'dve-detail-id' }, dialogModel.id),
                  ),
                  h('button', { className: 'dve-modal-close', onClick: () => ui.set({ modelDialog: null }), 'aria-label': '关闭' }, '×'),
                ),
                h(
                  'div',
                  { className: 'dve-detail-grid', style: { marginTop: 0 } },
                  h(
                    'div',
                    { className: 'dve-detail-cell' },
                    h('div', { className: 'k' }, '上下文窗口'),
                    h('input', { className: 'dve-input', value: draft.ctx, onChange: (event) => setDraft({ ...draft, ctx: event.target.value }), placeholder: 'tokens' }),
                    h('div', { className: 't' }, dialogModel.ctx ? `服务端：${num(dialogModel.ctx)}` : '服务端未上报'),
                  ),
                  h(
                    'div',
                    { className: 'dve-detail-cell' },
                    h('div', { className: 'k' }, '最大输入'),
                    h('input', { className: 'dve-input', value: draft.maxInput, onChange: (event) => setDraft({ ...draft, maxInput: event.target.value }), placeholder: 'tokens' }),
                    h('div', { className: 't' }, dialogModel.maxInput ? `服务端：${num(dialogModel.maxInput)}` : '服务端未上报'),
                  ),
                  h(
                    'div',
                    { className: 'dve-detail-cell' },
                    h('div', { className: 'k' }, '最大输出'),
                    h('input', { className: 'dve-input', value: draft.maxOut, onChange: (event) => setDraft({ ...draft, maxOut: event.target.value }), placeholder: 'tokens' }),
                    h('div', { className: 't' }, dialogModel.maxOut ? `服务端：${num(dialogModel.maxOut)}` : '服务端未上报'),
                  ),
                  h(
                    'div',
                    { className: 'dve-detail-cell' },
                    h('div', { className: 'k' }, '模态'),
                    h(
                      'div',
                      { className: 'dve-mods', style: { marginTop: 6 } },
                      (dialogModel.inputModalities || []).map((item) => h('span', { className: 'dve-mod', key: `in-${item}` }, `入 ${item}`)),
                      (dialogModel.outputModalities || []).map((item) => h('span', { className: 'dve-mod', key: `out-${item}` }, `出 ${item}`)),
                      dialogModel.thinking ? h('span', { className: 'dve-mod' }, '思考') : null,
                    ),
                    h('div', { className: 't' }, dialogModel.overridden ? '容量为本地覆盖' : '容量取自 Ark 上报'),
                  ),
                ),
                dialogModel.description ? h('div', { className: 'dve-note', style: { marginTop: 14 } }, dialogModel.description) : null,
                h(
                  'div',
                  { className: 'dve-rowline' },
                  h('button', { className: 'dve-btn primary', onClick: saveOverride }, '保存容量'),
                  h('button', { className: 'dve-btn', onClick: clearOverride }, '恢复服务端值'),
                  h('button', { className: 'dve-btn', onClick: () => switchModel('plan', dialogModel.id), disabled: busy !== '' }, '设为套餐当前'),
                  h('button', { className: 'dve-btn', onClick: () => switchModel('profile', dialogModel.id), disabled: busy !== '' }, '设为 CLI 默认'),
                ),
                message ? h('div', { className: 'dve-note', style: { marginTop: 8 } }, message) : null,
              ),
            )

      if (!modelSet) {
        const error = (snapshot?.errors || []).find((item) => item.step === 'models')
        return h(
          'div',
          { className: 'dve-card' },
          h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '模型'), h('div', { className: 'dve-card-hint' }, '取自 arkcli plans model-list')),
          h('div', { className: 'dve-note' }, error ? error.message : '还没有取到模型目录，点右上角刷新重试。'),
          h('div', { className: 'dve-actions', style: { marginTop: 12 } }, h('button', { className: 'dve-btn', onClick: () => refreshSnapshot() }, '刷新')),
        )
      }

      return h(
        'div',
        null,
        h(
          'div',
          { className: 'dve-card', style: { marginBottom: 14 } },
          h(
            'div',
            { className: 'dve-card-head' },
            h('div', { className: 'dve-card-title' }, '当前在用的模型'),
            h('div', { className: 'dve-card-hint' }, `套餐 ${modelSet.plan || '—'} · ${modelSet.tier || '—'} · ${modelSet.list.length} 个可选`),
            h('div', { style: { flex: 1 } }),
            h('button', { className: 'dve-btn', onClick: () => refreshSnapshot() }, '刷新'),
          ),
          h(
            'div',
            { className: 'dve-current' },
            h(
              'div',
              { className: 'dve-current-cell' },
              h('div', { className: 'dve-current-k' }, '套餐路由目标（ark-code-latest）'),
              h('div', { className: 'dve-current-v' }, selectedId || '未上报'),
              h(
                'div',
                { className: 'dve-rowline' },
                h(
                  'select',
                  { className: 'dve-select', value: planPick, onChange: (event) => setPlanPick(event.target.value) },
                  list.map((model) => h('option', { key: model.id, value: model.id }, `${model.id}${model.outputName ? ` · ${model.outputName}` : ''}`)),
                ),
                h('button', { className: 'dve-btn', onClick: () => switchModel('plan', planPick), disabled: busy !== '' || !planPick }, busy === 'plan' ? '切换中…' : '应用'),
              ),
            ),
            h(
              'div',
              { className: 'dve-current-cell' },
              h('div', { className: 'dve-current-k' }, 'arkcli 默认（text 模态）'),
              h('div', { className: 'dve-current-v' }, profileText || '未上报'),
              h(
                'div',
                { className: 'dve-rowline' },
                h(
                  'select',
                  { className: 'dve-select', value: profilePick, onChange: (event) => setProfilePick(event.target.value) },
                  list.map((model) => h('option', { key: model.id, value: model.id }, model.id)),
                ),
                h('button', { className: 'dve-btn', onClick: () => switchModel('profile', profilePick), disabled: busy !== '' || !profilePick }, busy === 'profile' ? '切换中…' : '应用'),
              ),
            ),
          ),
          message ? h('div', { className: 'dve-note', style: { marginTop: 10 } }, message) : null,
        ),
        h(
          'div',
          { style: { display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap' } },
          h('input', {
            className: 'dve-input',
            style: { flex: 1, minWidth: 200 },
            placeholder: '按模型名称或 ID 搜索…',
            value: uiState.modelQuery,
            onChange: (event) => ui.set({ modelQuery: event.target.value }),
          }),
          h('span', { className: 'dve-note', style: { alignSelf: 'center' } }, `全部 ${list.length} · 匹配 ${filtered.length}`),
        ),
        h(
          'div',
          { className: 'dve-list', style: { maxHeight: 420 } },
          filtered.length === 0
            ? h('div', { className: 'dve-empty' }, '没有匹配的模型')
            : filtered.map((model) =>
                h(
                  'div',
                  {
                    key: model.id,
                    className: `dve-item${model.id === selectedId || model.id === profileText ? ' on' : ''}`,
                    onClick: () => ui.set({ modelDialog: model.id }),
                  },
                  h(
                    'div',
                    { className: 'dve-item-main' },
                    h('div', { className: 'dve-item-name' }, model.name),
                    h(
                      'div',
                      { className: 'dve-item-sub' },
                      h('span', null, model.id),
                      model.id === selectedId ? h('span', { className: 'dve-tag green' }, '套餐当前') : null,
                      model.id === profileText ? h('span', { className: 'dve-tag brand' }, 'CLI 默认') : null,
                      model.overridden ? h('span', { className: 'dve-tag' }, '本地容量') : null,
                    ),
                  ),
                  h('span', { className: 'dve-note' }, model.ctx ? `${num(model.ctx)} ctx` : '—'),
                ),
              ),
        ),
        h(
          'div',
          { className: 'dve-foot' },
          h('span', null, `当前：${selectedId || '—'}`),
          h('span', null, '点任意模型查看信息、改容量、切换'),
        ),
        modal,
      )
    }

    /* ── 外观 / 高级 / 关于 ─────────────────────────────────────────────── */

    function AppearanceTab({ view }) {
      const appearance = view?.appearance || {}
      const patch = (next) => saveState({ appearance: next }).catch((error) => console.error(error))
      return h(
        'div',
        { className: 'dve-card' },
        h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '显示位置')),
        h(
          'div',
          { className: 'dve-row' },
          h(
            'div',
            null,
            h('div', { className: 'dve-row-k' }, '输入框额度胶囊'),
            h('div', { className: 'dve-note' }, '浮在输入框右上方；没有方舟数据时不占位'),
          ),
          h(Segmented, {
            value: appearance.composerMode || 'ark',
            options: [
              { value: 'ark', label: '有数据时' },
              { value: 'always', label: '始终显示' },
              { value: 'never', label: '不显示' },
            ],
            onChange: (value) => patch({ ...appearance, composerMode: value }),
          }),
        ),
        h(
          'div',
          { className: 'dve-row' },
          h('div', null, h('div', { className: 'dve-row-k' }, '侧栏脚入口'), h('div', { className: 'dve-note' }, '设置按钮旁加一个火山引擎入口')),
          h(Toggle, { checked: appearance.showSidebar !== false, onChange: (next) => patch({ ...appearance, showSidebar: next }) }),
        ),
        h(
          'div',
          { className: 'dve-row' },
          h('div', null, h('div', { className: 'dve-row-k' }, '列表密度'), h('div', { className: 'dve-note' }, '影响模型列表的行高')),
          h(Segmented, {
            value: appearance.density || 'comfortable',
            options: [
              { value: 'comfortable', label: '舒适' },
              { value: 'compact', label: '紧凑' },
            ],
            onChange: (value) => patch({ ...appearance, density: value }),
          }),
        ),
      )
    }

    function AdvancedTab({ view }) {
      const [minutes, setMinutes] = React.useState(view?.refreshMinutes || 30)
      const [message, setMessage] = React.useState('')
      const store2 = useStore(store)
      React.useEffect(() => setMinutes(view?.refreshMinutes || 30), [view?.refreshMinutes])
      const snapshot = view?.snapshot
      return h(
        'div',
        null,
        h(
          'div',
          { className: 'dve-card' },
          h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '刷新与存储')),
          h(
            'div',
            { className: 'dve-fields' },
            h('label', { className: 'dve-field' }, h('span', null, '自动刷新间隔（分钟）'), h('input', { className: 'dve-input', type: 'number', min: 5, max: 720, value: minutes, onChange: (event) => setMinutes(Number(event.target.value)) })),
            h('label', { className: 'dve-field' }, h('span', null, '状态目录'), h('input', { className: 'dve-input', value: store2.dataDir || '', readOnly: true })),
          ),
          h(
            'div',
            { className: 'dve-actions', style: { marginTop: 14 } },
            h(
              'button',
              {
                className: 'dve-btn primary',
                onClick: async () => {
                  try {
                    await saveState({ refreshMinutes: minutes })
                    setMessage('已保存')
                  } catch (error) {
                    setMessage(error.message || String(error))
                  }
                },
              },
              '保存间隔',
            ),
            h('button', { className: 'dve-btn', onClick: () => refreshSnapshot() }, '立即刷新'),
            message ? h('span', { className: 'dve-note' }, message) : null,
          ),
        ),
        h(
          'div',
          { className: 'dve-card' },
          h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, '最近一次原始快照'), h('div', { className: 'dve-card-hint' }, '排错用')),
          h(
            'div',
            { className: 'dve-code', style: { maxHeight: 320, overflow: 'auto' } },
            JSON.stringify(
              {
                at: snapshot?.at,
                provider: snapshot?.provider,
                ok: snapshot?.ok,
                viewer: snapshot?.viewer,
                balance: snapshot?.balance,
                plans: snapshot?.plans,
                billing: snapshot?.billing,
                errors: snapshot?.errors,
              },
              null,
              2,
            ),
          ),
        ),
      )
    }

    function AboutTab() {
      return h(
        'div',
        { className: 'dve-card' },
        h('div', { className: 'dve-card-head' }, h('div', { className: 'dve-card-title' }, `火山引擎账户管理 v${VERSION}`)),
        h(
          'div',
          { className: 'dve-kv' },
          h('div', null, '面板：概览、用量看板、账号、模型、外观、高级设置，以及输入框旁的额度胶囊与悬浮卡片。'),
          h('div', null, '取数：优先调用本机 ', h('b', null, 'arkcli'), '（@volcengine/ark-cli），拿 ', h('b', null, 'usage plan'), ' 的套餐额度与 ', h('b', null, 'billing list'), ' 的结算金额；未安装 arkcli 时用 AK/SK 直连 OpenAPI（Signature V4，服务 billing）只取余额与按产品账单。'),
          h('div', null, '口径：额度是套餐时间窗快照（5h / 每周 / 每月），账单是 T+1 结算金额，两者不可相加。'),
          h('div', null, '模型页的清单是方舟在售模型的本地目录，开关只做标记，不改云端资源。'),
          h('div', null, '凭据只落在本地状态文件，不写 profile 配置，接口返回值里只有掩码。'),
        ),
      )
    }

    /* ── 主面板 ─────────────────────────────────────────────────────────── */

    function Panel() {
      trace('render:panel')
      useStyleOnce()
      const viewState = useStore(store)
      const uiState = useStore(ui)
      const [ready, setReady] = React.useState(false)

      React.useEffect(() => {
        if (ready) return
        setReady(true)
        loadState()
        refreshSnapshot()
      }, [ready])

      // 接口没挂上时（例如刚重启还没注册路由）自动重试，恢复后由按钮或定时器继续。
      React.useEffect(() => {
        if (!viewState.error) return
        const timer = setTimeout(() => {
          loadState()
        }, 4000)
        return () => clearTimeout(timer)
      }, [viewState.error])

      const view = viewState.view
      const snapshot = view?.snapshot
      const tab = uiState.tab

      return h(
        'div',
        { className: 'dve-root' },
        h(
          'div',
          { className: 'dve-head' },
          h(
            'div',
            { className: 'dve-logo' },
            h(
              'svg',
              { viewBox: '0 0 32 32', 'aria-hidden': true },
              h('path', { d: 'M6 22.5 13 9l4.2 8.1L21.5 9 26 22.5h-4.6l-1.7-6.2-2.6 5.1h-3.4l-2.6-5.1-1.7 6.2H6Z', fill: 'currentColor', opacity: 0.9 }),
            ),
          ),
          h(
            'div',
            { className: 'dve-titles' },
            h('h1', { className: 'dve-title' }, '火山引擎'),
            h('div', { className: 'dve-sub' }, '火山引擎 · 账号、套餐额度与账单用量'),
          ),
          h('button', { className: 'dve-btn', onClick: () => refreshSnapshot(), disabled: viewState.refreshing, style: { marginRight: 8 } }, viewState.refreshing ? '刷新中…' : '刷新'),
          h(StatusPill, { view, error: viewState.error }),
        ),
        h(
          'div',
          { className: 'dve-tabs' },
          TABS.map((item) =>
            h(
              'button',
              { key: item.id, type: 'button', className: `dve-tab${tab === item.id ? ' on' : ''}`, onClick: () => ui.set({ tab: item.id }) },
              item.label,
            ),
          ),
        ),
        h(
          'div',
          { className: 'dve-scroll' },
          h('div', { style: { height: 20 } }),
          viewState.error ? h('div', { className: 'dve-alert' }, h('span', null, '⚠'), h('span', null, viewState.error)) : null,
          viewState.loading ? h('div', { className: 'dve-empty' }, '读取中…') : null,
          !viewState.loading && tab === 'overview' ? h(OverviewTab, { view, onRefresh: refreshSnapshot, refreshing: viewState.refreshing }) : null,
          !viewState.loading && tab === 'usage' ? h(UsageTab, { view }) : null,
          !viewState.loading && tab === 'account' ? h(AccountTab, { view }) : null,
          !viewState.loading && tab === 'models' ? h(ModelsTab, { view }) : null,
          !viewState.loading && tab === 'appearance' ? h(AppearanceTab, { view }) : null,
          !viewState.loading && tab === 'advanced' ? h(AdvancedTab, { view }) : null,
          tab === 'about' ? h(AboutTab, null) : null,
          snapshot && snapshot.ok === false && tab !== 'account' ? h(Errors, { errors: snapshot.errors }) : null,
        ),
      )
    }

    /* ── 输入框额度胶囊 ─────────────────────────────────────────────────── */



    /** 方舟侧 provider 路由名，arkcli helper 写进来的是 arkcli-coding-plan。 */
    const ARK_PROVIDER = /^arkcli-|^ark$|volces|volcengine/i

    /**
     * 从 modelSelection 投影取当前路由；next 优先，其次 lastUsed。
     * 投影不存在时返回 null，调用方据此决定是否占位。
     */
    function readSelection(projection) {
      if (!projection || typeof projection !== 'object') return null
      const selection = projection.next || projection.lastUsed
      if (!selection || typeof selection !== 'object') return null
      const provider = typeof selection.provider === 'string' ? selection.provider : ''
      if (!provider) return null
      return { provider, model: typeof selection.model === 'string' ? selection.model : '' }
    }

    /**
     * 兜底：任何渲染异常只让本条目消失，不波及输入框那一行里的其它控件。
     * 之前一次异常把整个 conversation.input.right 列表打空过。
     */
    class PillBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
      }
      static getDerivedStateFromError() {
        return { failed: true }
      }
      componentDidCatch(error) {
        console.error('[volcengine] pill crashed', error)
      }
      render() {
        return this.state.failed ? null : this.props.children
      }
    }

    let laneProbed = false

    function ComposerPillLane(props) {
      return h(PillBoundary, null, h(ComposerPill, props))
    }

    function ComposerPill(props) {
      trace('render:pill')
      useStyleOnce()
      const viewState = useStore(store)
      const uiState = useStore(ui)
      const [ready, setReady] = React.useState(false)

      React.useEffect(() => {
        if (ready) return
        setReady(true)
        loadState()
      }, [ready])

      const view = viewState.view
      const appearance = view?.appearance || {}
      const mode = appearance.composerMode || 'ark'
      if (mode === 'never' || appearance.showComposer === false) return null

      // 动态显隐：只有当前会话真的在走方舟才占位，和 OpenCode Go 的行为一致。
      if (mode === 'ark') {
        let projection
        try {
          projection = props && typeof props.useProjection === 'function' ? props.useProjection('modelSelection') : undefined
        } catch (error) {
          console.error('[volcengine] modelSelection unavailable', error)
          return null
        }
        const selection = readSelection(projection)
        if (!laneProbed) { laneProbed = true; trace('pill:sel=' + JSON.stringify(selection)) }
        if (!selection || !ARK_PROVIDER.test(selection.provider)) return null
      }

      const snapshot = view?.snapshot
      const periods = sortedPeriods((snapshot?.plans || [])[0]?.periods || [])
      const session = periods.find((item) => item.label === '5h' || item.label === 'session')
      const weekly = periods.find((item) => item.label === 'weekly')

      // 没有方舟数据就不占位，避免普通会话里多一个空壳。
      if (!session && !weekly) return null
      if (!snapshot?.ok) return null

      const tone = snapshot?.ok ? toneOf(session ? clampPercent(session.percent) : 0) : 'warn'
      const parts = []
      if (session) parts.push(`${periodLabel(session.label)} ${clampPercent(session.percent).toFixed(0)}%`)
      if (weekly) parts.push(`周 ${clampPercent(weekly.percent).toFixed(0)}%`)

      return h(
        'button',
        {
          type: 'button',
          className: `dve-quota-pill ${tone}`,
          title: '火山引擎额度',
          onClick: (event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            ui.set({ cardOpen: !uiState.cardOpen, anchor: { x: rect.left, y: rect.top, w: rect.width } })
          },
        },
        h('span', { className: 'dve-quota-dot' }),
        h('span', null, parts.join(' · ')),
      )
    }

    /* ── 悬浮额度卡片 ───────────────────────────────────────────────────── */

    function QuotaCard() {
      useStyleOnce()
      const viewState = useStore(store)
      const uiState = useStore(ui)

      React.useEffect(() => {
        if (!uiState.cardOpen) return
        const onKey = (event) => {
          if (event.key === 'Escape') ui.set({ cardOpen: false })
        }
        const onDown = (event) => {
          if (event.target && event.target.closest && event.target.closest('.dve-pop')) return
          if (event.target && event.target.closest && event.target.closest('.dve-quota-pill')) return
          ui.set({ cardOpen: false })
        }
        window.addEventListener('keydown', onKey)
        window.addEventListener('mousedown', onDown, true)
        return () => {
          window.removeEventListener('keydown', onKey)
          window.removeEventListener('mousedown', onDown, true)
        }
      }, [uiState.cardOpen])

      if (!uiState.cardOpen) return null

      const view = viewState.view
      const snapshot = view?.snapshot
      const plan = (snapshot?.plans || [])[0]
      const periods = sortedPeriods(plan?.periods || [])
      const anchor = uiState.anchor
      const width = 344
      const viewportWidth = typeof window === 'undefined' ? 1280 : window.innerWidth
      const viewportHeight = typeof window === 'undefined' ? 800 : window.innerHeight
      const left = anchor ? Math.min(Math.max(8, anchor.x + anchor.w - width), viewportWidth - width - 8) : viewportWidth - width - 24
      const bottom = anchor ? Math.max(12, viewportHeight - anchor.y + 10) : 120

      let navigate = () => {}
      if (typeof window !== 'undefined' && window.__dveSelectPanel) navigate = window.__dveSelectPanel

      return h(
        'div',
        { className: 'dve-pop', style: { left: `${left}px`, bottom: `${bottom}px` }, role: 'dialog', 'aria-label': '火山引擎额度' },
        h(
          'div',
          { className: 'dve-pop-head' },
          h('div', { className: 'dve-pop-title' }, '火山引擎 额度'),
          h(
            'span',
            { className: `dve-pill ${snapshot?.ok ? 'ok' : snapshot ? 'warn' : ''}`, style: { height: 22, fontSize: 11 } },
            h('span', { className: 'dot' }),
            snapshot?.provider === 'arkcli' ? 'arkcli' : snapshot?.provider === 'openapi' ? 'AK/SK' : '未就绪',
          ),
        ),
        periods.length > 0
          ? periods.slice(0, 3).map((period) =>
              h(
                'div',
                { className: 'dve-pop-quota', key: period.label },
                h(
                  'div',
                  { className: 'dve-pop-quota-top' },
                  h('span', null, periodLabel(period.label)),
                  h('b', null, clampPercent(period.percent).toFixed(0) + '%'),
                ),
                h(
                  'div',
                  { className: 'dve-pop-quota-top', style: { marginTop: 2, fontSize: 11 } },
                  h('span', null, period.used !== undefined && period.total !== undefined ? `${num(period.used)} / ${num(period.total)}` : '仅返回百分比'),
                  h('span', { className: 'pct' }, `重置于 ${formatMoment(period.resetAt)}`),
                ),
                h(Bar, { percent: period.percent, tone: toneOf(period.percent) }),
              ),
            )
          : h(
              'div',
              { className: 'dve-note', style: { padding: '6px 0 10px' } },
              snapshot?.errors?.[0]?.message || '没有可展示的套餐额度，装好 arkcli 并登录后刷新即可。',
            ),
        h(
          'div',
          { className: 'dve-pop-note' },
          h('span', null, snapshot?.balance?.available !== undefined ? `可用余额 ${money(snapshot.balance.available)}` : '作者：火山引擎'),
          h('span', null, snapshot?.billing ? `今日 ${money(snapshot.billing.today)} · 本月 ${money(snapshot.billing.monthTotal)}` : ''),
        ),
        h(
          'div',
          { className: 'dve-pop-foot' },
          h('button', { className: 'dve-link', onClick: () => { ui.set({ cardOpen: false }); navigate('usage') } }, '用量历史'),
          h(
            'span',
            { style: { display: 'inline-flex', alignItems: 'center', gap: 8 } },
            h('span', null, `更新于 ${formatMoment(snapshot?.at)}`),
            h('button', { className: 'dve-link', onClick: () => refreshSnapshot() }, viewState.refreshing ? '刷新中…' : '刷新额度'),
          ),
        ),
      )
    }

    /* ── 侧栏图标 ───────────────────────────────────────────────────────── */

    function PanelIcon({ size, active }) {
      trace('render:icon')
      useStyleOnce()
      const viewState = useStore(store)
      React.useEffect(() => {
        loadState()
      }, [])
      const view = viewState.view
      if (view && view.appearance && view.appearance.showSidebar === false) return null
      const edge = Number(size) > 0 ? Number(size) : 22
      return h(
        'span',
        {
          title: '火山引擎账户',
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: edge,
            height: edge,
            opacity: active ? 1 : 0.72,
            color: active ? 'var(--dsw-alias-brand-primary)' : 'currentColor',
          },
        },
        h(
          'svg',
          { viewBox: '0 0 24 24', width: edge, height: edge, 'aria-hidden': true },
          h('path', { d: 'M4 17 9.5 6l3.2 6.2L16 6l4 11h-3.6l-1.3-4.8-2 4h-2.6l-2-4-1.3 4.8H4Z', fill: 'currentColor' }),
        ),
      )
    }

    /* ── 注册 ───────────────────────────────────────────────────────────── */

    return {
      inject: ['slots'],
      apply(ctx) {
        trace('apply')
        const layout = ctx.get('layout')

        const openPanel = (tab) => {
          if (tab) ui.set({ tab, cardOpen: false })
          try {
            layout?.selectPanel?.(PANEL_KEY)
          } catch (error) {
            console.error('[volcengine] selectPanel failed', error)
          }
        }

        if (typeof window !== 'undefined') window.__dveSelectPanel = openPanel

        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: PANEL_KEY }, Panel),
        )

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            { name: 'sidebar.panellist', id: PANEL_KEY, order: 45, label: () => '火山引擎' },
            PanelIcon,
          ),
        )

        // conversation.input.right 是 session 作用域，没有激活会话时不渲染；
        // 改挂 root 作用域的 overlay，用固定定位贴到输入框上方，保证任何页面都可见。
        // 和 OpenCode Go 的额度一样，插在输入框底部那行，与「5 小时 · 周」并排。
        ctx.slots.inject('conversation.input.right', () =>
          ctx.slots.register({ name: 'conversation.input.right', id: 'volcengine-usage', order: 890 }, ComposerPillLane),
        )



        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register({ name: 'shell.overlay', id: 'volcengine-quota-card', order: 900 }, QuotaCard),
        )

        loadState()

        const timer = ctx.get('timer')
        if (timer && typeof timer.interval === 'function') {
          ctx.effect(() => timer.interval(() => refreshSnapshot(), 30 * 60 * 1000))
        }

        ctx.on('dispose', () => {
          if (typeof window !== 'undefined' && window.__dveSelectPanel === openPanel) delete window.__dveSelectPanel
        })
      },
    }
  },
})
