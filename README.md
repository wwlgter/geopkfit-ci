# 地理刷题 · 华为手表应用

> **装不上？把这个链接整段丢给你的 AI 助手，它照着就能给你装好** → [安装指南.md](安装指南.md)
> 指南里写死了下载直链、包名、每一步的成功判据和所有报错的对应处理，AI 不用猜。
> 一句话原理：仓库里的 `.hap` 是作者这块表专用的签名（证书里只有作者的设备 UDID），
> 别人要用 `dist-unsigned/*.app` 自己签一次名（小白调试助手 / HOKIT）再装。

把地理刷题搬到手表上：**随机出题、单机离线、不限时**。
面向 **HUAWEI WATCH GT / FIT / WATCH D 系列**（Lite Wearable 轻量级穿戴应用，
JS + HML + CSS），**一个安装包同时适配圆屏和方屏**。

- 安装包 **1 个**（未签名 `.app` **540,821 B**，约 **528 KB**）——不用再分方形表/圆形表
- 题库 **3500 题**：**中考 1500 题**（自然 745 + 人文 755，初中课标）+ **高考 2000 题**（自然 1038 + 人文 962，高中课标），全部纯文字、无读图题，每题带解析
- 设置页可切换 **中考 / 高考**（默认高考，选择持久化）
- 5 个界面（首页/答题/结算/错题回顾/设置）在同一个页面里切换，无页面跳转、无定时器
- 界面覆盖 **8 种 Lite Wearable 分辨率**：280×456 / 336×480 / 408×480 / 410×502 / 390×390 / 396×396 / 454×454 / 466×466

---

## 下载与安装（先看这个）

| 文件 | 谁能装 | 下载 |
|---|---|---|
| **未签名包（一个包，圆屏方屏通用）** | ✅ 任何人（自己签一次名就能装，推荐） | [geopkfit_unsigned.app](https://github.com/wwlgter/geopkfit-ci/blob/main/dist-unsigned/geopkfit_unsigned.app) |
| 已签名 `.hap` | ❌ 只有作者的这块表（签名绑定了设备 UDID） | 仓库 `dist-unsigned/`（未签名包）或仓库 Releases |

完整步骤（手机 5 分钟，含常见报错排查）见 **[安装指南.md](安装指南.md)**：
装「应用调测助手」+「小白调试助手」→ 读手表 UDID → 签一次名 → 装进表里。

> 为什么不能直接装？因为 `.hap` 是调试证书签的，证书里只有作者的设备 UDID。
> 详见下面「别人能不能装」一节。

---

## 支持哪些手表

本包用官方 **Lite Wearable** 技术栈，`compatibleSdkVersion = 4.0.0(10)`，
即**最低 API 10**（当前官方 CLT 6.1.1.280 最低只支持到 API 10）。

**可安装的机型：API 10 及以上的 Lite Wearable**，例如
**GT 4 / GT 5 / GT 6 / GT 7 及 Pro、FIT 3 / FIT 4 / FIT 5 及 Pro、WATCH D2 / D3 等**。

以下机型**当前包装不上**（系统 API 低于 10，需要用旧版 SDK 另编一份）：
GT 2（API 5）、GT 2 Pro（API 6）、GT 3（API 6）、FIT 2（API 6）、WATCH D（API 6）。

> 换句话说：表是近几代买的（GT 4 以后 / FIT 3 以后）基本都能装；
> 老款 GT 2 / GT 3 / FIT 2 / WATCH D 这块包用不了。

---

## 功能

| 界面 | 内容 |
|---|---|
| 首页 | 标题 + 当前难度/题量 + 「开始刷题」+ 「设置」 |
| 答题 | 第 N/M 题、进度条、材料/题干、A~D 四选项、答对答错即时变色 + 震动 |
| 解析 | 选完立刻出判据（为什么对、关键知识点），不用等结算 |
| 结算 | 正确率大字 + 进度条 + 及格评价 + 错题数 + 「错题回顾」/「返回首页」 |
| 错题回顾 | 逐题回看：题干、你选的、正确答案、解析 |
| 设置 | 考试类型 中考 / 高考（默认高考，持久化）+ 每局题数 10 / 15 / 20（持久化）+ 题库信息 + 作者 |

操作方式：

- **触摸**：点选项作答，点「下一题」继续，点「退出」回首页
- **表冠**：答题时旋转表冠在 A/B/C/D 之间移动高亮（每 5 个刻度走 4 步）

---

## 为什么是 Lite Wearable，为什么是一个包

| 路线 | 能否装到 FIT 3 |
|---|---|
| **轻量级穿戴应用 Lite Wearable（JS + HML/CSS）** | ✅ 本工程采用 |
| 原生 ArkUI 穿戴应用（ArkTS + HAP，`deviceTypes: ["wearable"]`） | ❌ 需更高系统版本，FIT 3 装不上 |

FIT 3 不支持普通侧载，只接受**签名与设备都匹配**的包；普通用户只能通过「运动健康 App > 设备 > 应用市场」安装，
上架必须走 AppGallery Connect，且要同时覆盖圆表和方表——
应用市场按 `distroFilter` 分发，只声明一种形状，另一类机型就装不到。

所以本工程用**一个 Module（`entry`）、一个包**，在 `distroFilter` 里同时声明：

| 字段 | 值 |
|---|---|
| `screenShape` | `rect` + `circle`（方表和圆表都收） |
| `screenWindow` | `280*456` `336*480` `408*480` `410*502` `390*390` `396*396` `454*454` `466*466` |
| `module.js[0].window.designWidth` | `454`（圆方共用一套布局基准） |

布局上，方屏和圆屏用同一套**百分比** CSS：横向收在圆心安全带内，
纵向每个分区都按百分比分配，8 种分辨率下 5 个界面都不裁切、不溢出。

---

## 目录结构

```
AppScope/                     应用级配置
entry/src/main/
  ├ config.json               模块配置（deviceType / pages / distroFilter / designWidth）
  ├ js/MainAbility/
  │   ├ pages/index/          唯一的页面：hml + css + js
  │   └ common/               bank(题库) / file(文件读取) / store(设置) / util
  └ resources/rawfile/shards/
      ├ zk/                   中考题库分片（50 片，1500 题）+ manifest.json
      └ gk/                   高考题库分片（67 片，2000 题）+ manifest.json
certs/                        AGC 调试 Profile（app.p7b）
tools/sign/                   签名脚本
scripts/                      AGC 包配置清洗
.github/workflows/build.yml   CI：校验 → 编译 → 清洗配置 → 收敛 pack.info → 检查元数据 → 签名
```

---

## 构建

GitHub Actions 全自动，推代码即构建（见 `.github/workflows/build.yml`）：

```
python3 tools/check_sync.py .        # 单 Module 单包结构校验
python3 tools/verify_project.py .    # 资源引用 + 两套题库分片校验
ohpm install --all
hvigorw assembleApp --mode project -p product=default -p buildMode=debug
python3 scripts/clean_config_in_app.py build/outputs/default/*.app
python3 tools/fix_pack_info.py build/outputs/default/*.app fixed/geopkfit_unsigned.app entry
python3 tools/check_app_meta.py fixed/geopkfit_unsigned.app
node tools/sign/sign-app-to-hap.js fixed/geopkfit_unsigned.app certs/app.p7b dist/geopkfit.hap
```

产物：**`geopkfit_unsigned.app`（一个包，圆方通用）**、`geopkfit.hap`（已签名，仅作者设备可装）。

> CI 的 `Setup HarmonyOS Command Line Tools` 会下载约 2GB SDK，缓存没命中时可能卡 20~30 分钟。
> 卡住就取消 → re-run，不是代码问题。

---

## 装到自己的手表

1. 手机装「应用调测助手」+「运动健康」，把手表和手机配对
2. 把 `.hap` 放进手机 `/sdcard/haps/`
3. 调测助手 → Lite Wearable → 连接设备 → 应用管理 → 安装

调测助手有缓存，没看到新包就彻底退出重进一次。

---

## 别人能不能装？——能，但要「自动签名」，所以我们也出未签名包

**把 Release 里的 `geopkfit.hap` 直接发给别人，他装不上。**
这个 hap 是用 AGC **调试证书**（`certs/app.p7b`）签的，证书里写死了作者这块表的 UDID
（`FC67…6161`）。签名校验会把别人的表判定为「设备不在证书中」，调测助手直接报错。

**那腕连社区里「下载完直接就装好了」是怎么做到的？**
不是包不需要签名，而是**每台设备单独签一次**（腕连叫「签名卷 / 自动签名」）：

1. 用户在腕连手表助手绑定自己的表，读出 UDID
2. 平台把这个应用的原始包**按该 UDID 重新签一份**
3. 用户拿到的是「为自己这块表签好的 hap」，所以点一下就装上了

也就是说，卡点不是包，是**签名**。所以本仓库的 CI 除了签好的 hap，
还会额外产出一份**未签名的原始包**（`dist/unsigned/*.app`），供别人自己签：

### 路线 1 · 朋友自己签名（不需要你操作，最省事）

1. 从 Release 下载 `geopkfit_unsigned.app`（或让作者私下发你）
2. 手机上装「腕连手表助手」「小白调试助手」，或电脑上的 HOKIT
3. 工具里绑定自己的表（自动读 UDID）→ 自动签名 → 安装

### 路线 2 · 把 UDID 加进你的调试证书（你能包办，适合少量朋友）

AGC → 证书、APP ID 和设备 → Profile → 编辑设备 → 填对方 UDID
（一个华为账号**每年最多 100 台**调试设备）→ 重新下载 `.p7b` 替换 `certs/app.p7b`
→ 重跑 CI → 新包在这些表上都能装。

### 路线 3 · 投稿给腕连 / HAP Store（面向所有人，最快的民间渠道）

HAP Store 页面写明「欢迎开发者投稿分享」，由他们负责按设备签名分发、收赞赏。
是否合规、要不要收赞赏需自己判断。

### 路线 4 · 上架华为应用市场（官方正路）

上架后在「运动健康 → 设备 → 应用市场」直接搜到安装，用户零门槛、不用任何工具。
门槛见后面「上架」一节。

---

## 题库

- **中考 1500 题**（自然 745 / 人文 755）：按《义务教育地理课程标准（2022 年版）》编写，基础题为主
- **高考 2000 题**（自然 1038 / 人文 962）：按高中课标编写，强调原理、过程、成因与材料分析；222 道题配有一次性情境材料，其余为纯文字题
- 两套题都去重、逐题校对答案与解析，纯文字、无读图题，题干/选项/解析都有长度上限，适合手表小屏
- 情境材料逐题配套、互不复用，不与题目脱节
- 选项长度极差 ≤ 2 字，正确项不会总是唯一最长或唯一最短；干扰项按常见错因设计
- 每个分片 20–30 题（多数为 30 题，自然 / 人文 各约一半；末尾少数分片未完全均衡）；
  一局最多读 1 个分片（约 15–24KB），启动即可出题
- 题目为原创/依据课标命题方式编写，**不是历年真题原文**；答案位置在源文件中均衡，App 运行时还会随机重排

---

## 踩过的坑（都是真机实测结论）

| 现象 | 结论 |
|---|---|
| 页面点了没反应、能系统返回 | `@system.router` 的 push/replace 在这类设备上不生效 → **改单页 `if` 切换** |
| 卡片里的文字不显示 | 容器（div / list-item）不给显式高度会塌成 0 → **每个容器都写死高度**，只有 `<text>` 自适应 |
| 内容右侧被切 | 该引擎是 content-box，`width:100%` 再配 `padding` 会溢出 → **用百分比宽度 + 居中** |
| 页面整片空白、点击无效 | 用了 Promise / 箭头函数 / `const` / 默认参数 → **JerryScript 只认 ES5** |
| `class="x {{var}}"` 编译报错 | HML 的 `class` 不支持数据绑定 → **改用 `style="... {{var}}"`** |
| 表冠无事件 | Lite 没有旋转事件 API → **放一个 1×1 隐藏 `<slider>` 承接 `change`**，`$refs.crown.rotation({focus:true})` 聚焦 |
| 圆屏按钮下角被切 | 圆屏可视区是圆，宽按钮的下角会出圆 → **按钮宽度收到 48%**，横向都收在圆心安全带内 |

---

## 上架（= 让别人能装的正路）

穿戴应用发布需先在 AGC 完成实名，再把开发者信息发 `agconnect@huawei.com` 申请开通穿戴发布权限，
然后配**发布证书 + 发布 Profile**、提升 `versionCode`，才能提交审核。
详见 [GeoPKFit-交接文档.md](GeoPKFit-交接文档.md) 第十四节。
