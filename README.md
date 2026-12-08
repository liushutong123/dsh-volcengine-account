# dsh-volcengine-account

火山引擎 / 火山方舟的账号面板插件，给 DeepSeek Harness（DSH）用。

套餐额度、余额、账单、模型清单都收在一处：侧栏一个入口、输入框里一颗额度胶囊、点开一张额度卡片、再一套完整面板。

## 它做什么

| 落点 | 内容 |
|---|---|
| 侧栏导航 | 「火山引擎」图标，点开完整面板 |
| 输入框底部那行 | 额度胶囊 `● 5 小时 30% · 周 13%`，**只在当前会话走方舟模型时出现** |
| 点胶囊 | 额度卡片：会话 / 每周 / 每月三条进度条，带重置时刻 |
| 完整面板 | 概览、用量看板、账号、模型、外观、高级设置、关于 |

## 取数方式

按优先级自动选择，也能在「账号」页手动指定：

1. **arkcli（推荐）** —— 调本机 `@volcengine/ark-cli`
   - `usage plan` → 套餐额度（Coding Plan 只返回百分比，面板照实显示）
   - `billing list --start YYYY-MM --interval day` → 结算金额，按产品与按天拆账
   - `usage balance --type free-quota` → 各模型免费额度
   - `usage stats --start YYYY-MM-01` → 本期 token 与请求数
   - `plans model-list` / `plans model-apply` → 套餐模型目录与路由切换
   - `profile models list` / `profile set-default` → arkcli 自身默认模型
2. **AK/SK 直连 OpenAPI** —— arkcli 不可用时兜底，走火山 Signature V4（服务 `billing`）
   - `QueryBalanceAcct` → 余额
   - `ListBillOverviewByProd` → 按产品账单

两种口径不能相加：额度是套餐时间窗快照，账单是 T+1 结算金额。

## 安装 arkcli

```shell
npm i -g @volcengine/ark-cli
arkcli auth login
```

装了之后 DSH 会自动识别；插件也会先试 PATH，再从 `npm prefix -g` 推导全局目录，npm 装在非默认位置同样能用。

## 面板各页

| 页 | 内容 |
|---|---|
| 概览 | 余额、消费、套餐月额度、免费额度模型、数据通道与原始错误 |
| 用量看板 | 当前账期按产品消费、近 30 天按天柱状图、模型免费额度 |
| 账号 | 取数方式、arkcli 检测与安装指引、AK/SK 与 region |
| 模型 | 取自 `plans model-list` 的真实目录（上下文窗口 / 最大输入输出 / 模态 / 描述）；顶部「当前在用」可看可切套餐路由与 CLI 默认；点模型看详情、改容量（本地覆盖） |
| 外观 | 胶囊显示时机、侧栏入口、列表密度 |
| 高级设置 | 自动刷新间隔、状态目录、最近一次原始快照 |
| 关于 | 版本与边界说明 |

## 数据存放

状态文件在 `$DSH_HOME/dsh-volcengine-account/state.json`，存预算、模型开关、外观、AK/SK 与最近一次快照。

凭据只落在这个本地文件，不写 profile 的 `cordis.patch.yml`；接口返回值只有 `AKLT••••1a2b` 形式的掩码，SecretKey 从不回传。

## 边界

- 模型页的容量修改是**本地覆盖**，不改云端模型配置。
- 账单依赖火山计费中心的拆账接口；账号未开通拆账时整块不可用，面板会明说原因。
- 胶囊的显隐读 `modelSelection` 的 provider，模型名跨供应商重名（`deepseek-v4.1-flash` 同属 DeepSeek API 与方舟）不会被误判。
- 不替你做计费操作：不买套餐、不续费、不改云端资源。

## 许可

Apache-2.0
