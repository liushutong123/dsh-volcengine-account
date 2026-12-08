# 火山引擎账户

把火山引擎 / 火山方舟的账号信息放进 DSH：侧栏一个入口、输入框旁一个额度胶囊、点开一张额度卡片、再有一套完整面板。

## 它解决什么

平时要确认「套餐还剩多少、这个月花了多少钱、哪些模型在跑」，得切到火山控制台翻三四个页面。这个插件把这三件事收进 DSH：

- **额度胶囊**：输入框右侧常驻一个小胶囊，显示 5 小时窗口的已用百分比；点开是额度卡片。
- **额度卡片**：5 小时 / 每周 / 每月三个时间窗的进度条，带重置时刻；下面是可用余额、今日与本月消费。
- **完整面板**：概览、用量看板、账号、模型、外观、高级设置、关于。

## 取数方式

按优先级自动选择，也可以在「账号」页手动指定：

1. **arkcli（推荐）**：调用本机 `@volcengine/ark-cli`。
   - `arkcli usage plan` → 套餐额度（`items[].periods[].used/total/percent/reset_at`）；Coding Plan 只返回百分比，卡片照实显示
   - `arkcli billing list --start YYYY-MM --interval day` → 结算金额，按产品与按天拆账
   - `arkcli usage balance --type free-quota` → 各模型免费额度（`free_usage.total/consumed/remaining`）
   - `arkcli usage stats --start YYYY-MM-01` → 本期 token 与请求数
   - `arkcli auth whoami` / `usage plan` 的 `viewer` → 当前身份

   插件先试 PATH 上的 `arkcli`，找不到再从 `npm prefix -g` 推导全局安装目录下的入口，因此 npm 全局装在非默认位置也能用。
2. **AK/SK 直连 OpenAPI**：arkcli 不在时使用。走火山 Signature V4（服务 `billing`，版本 `2022-01-01`），只覆盖：
   - `QueryBalanceAcct` → 可用余额、现金余额、信用额度、冻结、欠费
   - `ListBillOverviewByProd` → 按产品账单

选 arkcli 是因为只有它给得出套餐额度；AK/SK 走不到方舟的套餐接口。两种方式的口径不能相加：额度是套餐时间窗快照，账单是 T+1 结算金额。

账单还依赖火山计费中心的**拆账**接口。账号没开通拆账时，`billing list` 会直接报 `Split billing is not enabled`，面板会把这句话翻成可处置的提示，并把这一页降级为免费额度视图。

## 安装 arkcli

PowerShell：

```powershell
$env:ARKCLI_INSTALL_NPM = '@volcengine/ark-cli@latest'
Invoke-Expression ((Invoke-WebRequest -UseBasicParsing 'https://lf3-static.bytednsdoc.com/obj/eden-cn/psjryh/ljhwZthlaukjlkulzlp/prod/install.ps1').Content)
```

装完登录（会拉起浏览器 SSO）：

```shell
arkcli auth login volc-sso
arkcli auth status
```

装好之后回到面板点「刷新」，胶囊和卡片就会有数。

## 页面

| 页 | 内容 |
|---|---|
| 概览 | 可用余额、今日/本周/本月消费、月预算与日预算执行条、套餐额度、数据通道与原始错误 |
| 用量看板 | 当前账期按产品消费（带比例条）、近 30 天按天柱状图；截断会标出来 |
| 账号 | 取数方式切换、arkcli 检测与安装指引、AK/SK 与 region、保存 / 保存并测试 / 清除凭据 |
| 模型 | **取自 `arkcli plans model-list`**：每个模型的 `context_window` / `max_input_tokens` / `max_completion_tokens` / 输入输出模态 / 描述。顶部两块是「当前在用」：套餐路由目标（`ark-code-latest`，即 `plans model-list` 的 `selected_model_id`）与 arkcli 默认（`profile models list` 的 text 默认）。两块各带下拉 + 应用，分别调 `plans model-apply --model` 与 `profile set-default --modality text`。点任意模型弹出信息浮层，容量可改（写成本地覆盖，标注「本地容量」），也可一键恢复服务端值，或在浮层里直接设为当前 |
| 外观 | 胶囊显示时机（仅方舟会话 / 始终 / 不显示）、侧栏入口显隐、列表密度 |
| 高级设置 | 自动刷新间隔、状态目录、最近一次原始快照 JSON |
| 关于 | 版本、取数口径、边界说明 |

## 胶囊什么时候出现

默认 `composerMode: ark`：只有当前会话的模型标识命中方舟命名（`doubao*`、`seed*`、`ep-*`、`kimi`、`glm`、`deepseek-v*`、`ark`）才挂胶囊；读不到会话模型标识也按「不在用方舟」处理，直接不占位。这样普通会话的输入框不会多出一个跟方舟无关的东西。要常驻就在「外观」里切成「始终显示」，要彻底关掉就选「不显示」。

## 数据存在哪

状态文件在 `$DSH_HOME/dsh-volcengine-account/state.json`，存预算、模型开关、外观、AK/SK 与最近一次快照。

凭据只落在这个本地文件里，不写 profile 的 `cordis.patch.yml`；接口返回值只有 `AKLT••••1a2b` 形式的掩码，SecretKey 从不回传。

## 边界

- 模型页的「当前在用」是真的：套餐路由目标来自 `plans model-list` 的 `selected_model_id`，arkcli 默认来自 `profile models list`；两个「应用」按钮分别真调 `plans model-apply` 与 `profile set-default`，会改云端/本地 profile。
- 容量（上下文窗口 / 最大输入 / 最大输出）由 Ark 上报，面板里的修改只写本地覆盖，不会改云端模型配置；「恢复服务端值」清掉覆盖。
- 账单是 T+1 出账，当天数字可能不全；账号未开通拆账时账单接口整块不可用（面板会明说原因）。
- 额度是套餐时间窗快照（Coding Plan 的 session / weekly / monthly 只给百分比），不是实时预算监控的数据源。
- `usage stats` 只统计按 endpoint 走的推理流量；只走 Coding Plan 的账号这里会是 0，面板不编造。
- 语音模型（TTS / ASR）的用量 arkcli 本身不支持查询，面板也不编造。
- 面板不替你做计费操作：不会买套餐、不会续费、不会改任何云端配置。
