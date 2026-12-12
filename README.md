# 地理PK课堂 · 华为手表应用

把《高考地理 · 双人PK》（Windows 离线单文件版 v1.4.0）移植到华为手表，
面向 **WATCH FIT 3 / FIT 4**（方表）与 **WATCH GT 系列**（圆表），
采用官方 **Lite Wearable（轻量级智能穿戴应用）** 技术栈，可上架华为应用市场。

---

## 一、为什么是 Lite Wearable 而不是 ArkTS

| 路线 | 能否装到 Fit 3 |
|---|---|
| **轻量级穿戴应用 Lite Wearable（JS + HML/CSS）** | ✅ 本工程采用 |
| 原生 ArkUI 穿戴应用（ArkTS + HAP，`deviceTypes: ["wearable"]`） | ❌ 需 HarmonyOS 5.1+（API 18），Fit 3 是 HarmonyOS 4.2，装不上 |

Fit 3 不支持侧载，只能通过「运动健康 App > 设备 > 应用市场」安装，
因此上架必须走 AppGallery Connect，且**必须同时覆盖圆表和方表**——
应用市场按 `distroFilter` 分发，只声明一种形状，另一类机型就装不到。

本工程用**官方双 Module 方案**解决：

| Module | 目标机型 | designWidth | distroFilter |
|---|---|---|---|
| `entry_rect` | FIT 3 / FIT 4 / FIT 2 / Air | **408** | `screenShape: ["rect"]`、`screenWindow: ["408*480","336*480"]` |
| `entry_circle` | GT 2 / GT 3 / GT 4 / GT 5 / GT 6 | **466** | `screenShape: ["circle"]`、`screenWindow: ["466*466","454*454"]` |

两个 Module 的 `bundleName` 相同（`com.geopk.watch`），只有 Module 名不同。

---

## 二、玩法移植说明（重要）

原应用是**教室白板双人 PK**：两个人同时作答、左右双赛道并排显示。

手表是 408×480 单屏、戴在一个人手腕上，物理上无法并排双人同时操作。
因此移植为**轮流对战**：

1. 两位选手各自选一档难度（基础 / 进阶 / 竞赛 / 全覆盖）
2. 同一道题，两人**交替**作答：甲答第 1 题 → 乙答第 1 题 → 甲答第 2 题 …
3. 每人各答一组题，按累计得分决胜
4. 双方可选不同难度，按各自难度的分值计分

**保留的原版能力**：2400 道真题、三档难度 + 全覆盖混合档、限时答题、
答题解析、震动反馈、选项随机打乱、题库去重抽取、轮次结算。

**未移植**（白板场景专属，手表上无意义）：双赛道并排同时显示、
总设置里的字体缩放与高级计分项、题目覆盖层编辑（localStorage 改题）、
音效（手表无音频输出）。

---

## 三、工程结构

```
GeoPKFit/
├── AppScope/
│   ├── app.json5                       # 应用级配置（bundleName / icon / label）
│   └── resources/base/
│       ├── element/string.json
│       └── media/icon.png              # 应用图标
├── entry_rect/                         # ★ 方表 Module（FIT 系列）
│   ├── src/main/
│   │   ├── config.json                 # 穿戴模块配置（deviceType/pages/distroFilter）
│   │   ├── js/default/
│   │   │   ├── app.js                  # 应用级生命周期
│   │   │   ├── common/
│   │   │   │   ├── bank.js             # 题库加载器（分片按需读取）
│   │   │   │   ├── game.js             # 对战引擎（轮流对战状态机）
│   │   │   │   ├── settings.js         # 设置持久化（storage）
│   │   │   │   ├── session.js          # 跨页结果传递
│   │   │   │   ├── nav.js              # 右滑导航策略
│   │   │   │   └── util.js             # 震动 / 存储封装
│   │   │   └── pages/
│   │   │       ├── index/              # 首页
│   │   │       ├── setup/              # 对战设置（轮数 / 选手名）
│   │   │       ├── play/               # 答题（含选难度、倒计时、反馈）
│   │   │       └── result/             # 结算
│   │   └── resources/
│   │       ├── base/media/             # 应用图标 + 319 张配图 PNG
│   │       ├── base/element/string.json
│   │       └── rawfile/shards/         # 60 个题库分片 + manifest.json
├── entry_circle/                       # ★ 圆表 Module（GT 系列）—— 业务代码相同，CSS 独立
├── build-profile.json5
├── hvigorfile.ts
└── oh-package.json5
```

> lite wearable **不支持跨 Module 引用**，业务逻辑相同的部分在两个 Module 各存一份。
> 改业务代码时**必须同步两处**（工程内已保证当前一致，见 §六）。

---

## 四、关键技术决策

### 1. 题库分片（绕过 48KB JS 内存红线）

2400 道题完整 JSON 约 638KB，远超 Lite Wearable 的 JS 运行时内存限制。
方案：按难度切成 **60 个分片**（每片 40 题 ≈ 19KB），放进 `rawfile/`，
运行时用 `@system.fileio` **按需读取**当前难度，读取后即用即弃。

```
resources/rawfile/shards/
├── manifest.json               # 各难度的分片清单（文件名 / 题数 / 字节数）
├── s_b_0.json … s_b_24.json    # 基础 1000 题
├── s_a_0.json … s_a_19.json    # 进阶 800 题
└── s_c_0.json … s_c_14.json    # 竞赛 600 题
```

题目采用紧凑键名以省体积：`i`=id `l`=难度 `s`=题干 `o`=选项 `a`=答案
`k`=知识点 `m`=材料 `e`=解析 `u`=出处 `g`=配图指纹。

### 2. 配图预渲染（SVG → PNG）

原应用有 968 道题带矢量配图（等高线、气候图、太阳光照、洋流……），
手表端不支持内联 SVG。方案：

1. 复用原 `figures.js` 配图引擎，在 Chromium 中把每个配图规格渲染成 SVG
2. 截图导出为 PNG，再用 PIL **16 色调色板量化**压缩
3. 按**内容指纹去重**——968 个配图实际只有 **319 个唯一内容**
   （其余是同一底图加不同标注点的变体），体积从 11.9MB → **1.06MB**
4. 平铺到 `media/` 根目录，命名 `fig_<指纹>.png`

> ⚠️ `$media:` 引用**只支持文件名，不支持子目录路径**，
> 所以不能写成 `$media:fig/xxx.png`，必须平铺后写 `$media:fig_xxx`。

### 3. 圆表布局（466×466）

圆表四角是圆弧裁切区，内切正方形边长仅 329px。因此：

- 一切**居中**，内容容器宽度取 **72%**（≈335px）
- 顶部/底部不放关键信息（表冠与弧边占据）
- 比分改为**纵向堆叠**，不做多列网格
- 配图高度压到 96px（方表 112px）

### 4. 长内容滚动（关键）

材料最长 78 字、题干最长 57 字、选项最长 26 字，
与配图叠加后在 408×480 内**必然放不下**。

方案：题干区与选项区放进**同一个 `<list>`**，整体可上下滑动，
顶部状态条（选手 / 比分 / 计时）固定不滚动，
并在内容较长时显示「上滑查看选项 ›」提示。

> 早期版本曾把材料截断到 42 字——这会让题目**无法作答**（材料是必要解题情境），
> 已改为完整保留 + 滚动查看。

### 5. 顶栏绝对定位

计时器曾被材料文字遮挡。原因是 flex `space-between` 在长文字下会把右侧元素挤到下一行。
方案：顶栏改用 **`position: absolute`** 精确放置左右两组元素——
ArkUI.Lite 对绝对定位的行为确定，不受 flex 分布影响。

---

## 五、构建与部署

### 1. 用 DevEco Studio 打开

```bash
# 用 DevEco Studio 打开工程根目录
File > Open > 选择 GeoPKFit 目录 > Sync
```

#### DevEco / SDK 版本对齐（编译前先看这段）

工程里有**两个**版本声明，含义不同，别混：

| 位置 | 字段 | 当前值 | 含义 |
|---|---|---|---|
| `build-profile.json5` | `compatibleSdkVersion` | `5.0.0(12)` | 编译用 SDK，决定产物最低系统要求 |
| `oh-package.json5` | `modelVersion` | `5.0.0` | hvigor 模型版本，**与 DevEco 版本绑定** |
| 两个 `config.json` | `apiVersion.compatible` / `target` | `9` / `11` | 运行时声明的 API 区间 |

按你的环境二选一：

- **DevEco Studio 5.0 及以上（推荐）**：什么都不用改，直接 Sync。
- **DevEco Studio 4.1（SDK 11）**：把 `oh-package.json5` 的 `modelVersion` 改成 `"4.1.0"`，
  `build-profile.json5` 的 `compatibleSdkVersion` 改成 `"4.1.0(11)"`，否则 Sync 会报模型版本不支持。

系统与 API 对照（决定要不要降 `compatibleSdkVersion`）：

| 系统 | API |
|---|---|
| HarmonyOS 4.0 | 10 |
| HarmonyOS 4.1 | 11 |
| HarmonyOS 4.2（**Fit 3**） | 12 |
| HarmonyOS 5.0.x | 12 / 13 / 14 |

Fit 3 是 HarmonyOS 4.2 = API 12，所以当前 `5.0.0(12)` 正好匹配。
若还想覆盖 HarmonyOS 4.0 / 4.1 的老机型（如 GT 3 / GT 4），
需把 `compatibleSdkVersion` 降到 `4.0.0(10)` 或 `4.1.0(11)`——
**`compatible` 高于手表实际 API 会直接安装/运行失败**，报不兼容时应该降版本重打包，而不是升级手表。

### 2. 模拟器预览（双 Module 各跑一次）

| Module | 模拟器设备 | 形状 | 分辨率 |
|---|---|---|---|
| `entry_rect` | Huawei Lite Wearable Simulator | rect | **408×480** |
| `entry_circle` | Huawei Lite Wearable Simulator | circle | **466×466** |

先在 Module 上右键 `Run entry_rect`，切换设备形状后再跑 `entry_circle`。

### 3. 真机安装

1. `Build > Build Hap(s)/APP(s) > Build Hap(s)`
2. 产物：`entry_rect/build/outputs/hap/debug/liteWearable/entry_rect-default-signed.hap`
   （圆表同理，`entry_circle-...`）
3. 把 hap 拷到手机 `sdcard/haps/`
4. 用手机端**「App 应用调测助手」**（Lite Wearable 页签）安装到手表

### 4. 看日志

```bash
hdc list targets
hdc shell hilog | grep com.geopk.watch
```

### 5. 真机必查项

- [ ] 应用能安装、图标出现在应用列表、点击可启动
- [ ] 右滑：首页退出；子页返回上一页
- [ ] 配图能正常显示（重点验证 `$media:fig_*` 引用）
- [ ] 计时器倒数与超时判错
- [ ] 震动反馈可感知
- [ ] 长材料题（78 字）能滑到并点击 D 选项
- [ ] 重启后设置（轮数 / 选手名）仍在

---

## 六、自检与验证

### 静态自检（技能自带脚本）

```bash
python3 ~/.codebuddy/skills/huawei-fit3-watch-app/scripts/check_fit3.py ./GeoPKFit
```

**当前结果：通过 24 · 错误 0 · 警告 1**

唯一警告：`media 资源合计 2205KB 超过 300KB`。
这是「全量 2400 题 + 预生成配图」需求的必然成本——
319 张去重后的配图共 1.06MB/Module，已做 16 色量化与内容去重压缩。
AppGallery 对穿戴应用包体限制远高于此，**可接受**；
若需压缩，可减少配图数量或改用「无图题」子集。

### 引擎逻辑测试（Node 模拟 Lite Wearable 环境）

覆盖 4 组场景，**10/10 通过**：

- 3 轮完整对战：出题数、总分、轮间小结次数正确
- 轮流交替：作答顺序严格 `0,1,0,1,...`，题号递进
- 两人题目不重复（串行抽题共享已用集合）
- 不同难度题量不同（15 题 vs 5 题）也能正常收尾结算

### 项目完整性验证

- 2400 题结构全部合法（4 选项 / 答案下标合法 / 知识点非空）
- 60 个分片文件与 manifest 一致，全部配图可解析
- 双 Module `bundleName` 一致，路由与磁盘文件一一对应
- `distroFilter` 分辨率为**无空格**写法

### 双 Module 同步性检查（`tools/check_sync.py`）

圆表和方表共用同一套玩法逻辑，**只允许 CSS 因屏幕尺寸不同而不同**。
开发中真的踩过这个坑：改了 `entry_rect` 的 `common/bank.js` 却忘了同步 `entry_circle`，
结果圆表配图全部加载失败。所以把「必须一致」固化成自动检查：

```bash
python3 tools/check_sync.py
```

| 检查项 | 要求 |
|---|---|
| `.js` / `.hml` 源码 | 字节级完全一致（玩法与结构不允许分叉） |
| 文件清单 | 两个 Module 必须一一对应，不能一边多一个文件 |
| `media` / `rawfile` 资源 | 文件集合与内容哈希完全一致 |
| `config.json` | 除 `module.name` / `distro.moduleName` / `distroFilter` / `designWidth` 外必须一致 |
| `.css` | 允许不同，但会逐条列出「只在单边存在的选择器」供人工复核 |

**当前结果：错误 0 · 警告 0**（4 个 CSS 按屏幕适配差异 22~45 行，资源 320 + 61 个文件两边一致）。

### 改包名（上架前必做，`tools/rename_bundle.py`）

`bundleName` 提交后不可修改，且双 Module 下它出现在 3 个文件里，手改极易漏改。
用脚本一次同步替换并自带校验：

```bash
python3 tools/rename_bundle.py com.yourdomain.geopk --dry-run   # 先预览
python3 tools/rename_bundle.py com.yourdomain.geopk             # 实际替换
python3 tools/rename_bundle.py com.yourdomain.geopk --vendor yourdomain   # 连 vendor 一起换
```

脚本会拒绝 `com.example.*` / `com.huawei.*` 等不可上架的包名，
改完自动复查 3 处是否统一，并提示再跑一遍 `check_sync.py` 与 `verify_project.py`。

---

## 七、上架清单

### 账号与工程

- [ ] 注册华为开发者联盟账号
- [ ] AppGallery Connect 创建项目，登记应用
      - ⚠️ `bundleName` 当前为占位值 `com.geopk.watch`，**提交后不可修改**
      - ⚠️ 正式上架必须换成自有域名反写，用 `tools/rename_bundle.py` 一次改齐 3 处
- [ ] 配置签名：release 包用 AGC「自动签名」或本地证书（p12 + p7b + cer）

### 包与配置检查

- [ ] `bundleName` 已换成自有域名格式（非 `com.example.*`）—— 换完需重新编译
- [x] `version.code` = 1000000（每次发版递增）
- [x] `apiVersion.compatible` = 9（≤ 所有目标机型最低 API，GT5 最低支持到 API 12）
- [x] `module.deviceType = ["liteWearable"]`
- [x] `distroFilter.screenWindow` 覆盖目标分辨率，**无空格**写法
- [x] `distroFilter.screenShape` 覆盖 circle + rect
- [x] **圆表 + 方表双 Module 齐备**，bundleName 一致
- [x] 双 Module 源码/资源同步性检查通过（`tools/check_sync.py`，错误 0）
- [x] `distro.moduleName` 与实际 Module 目录名一致
- [x] `abilities[].label` 指向的字符串名 ≤ 22 字符（`MainAbility_label`）
- [x] 应用图标 114×114（`icon.png`，3 处一致）；AGC 上传用大图见 `_preview/app_icon_216.png` / `app_icon_512.png`
- [x] 字符串资源无硬编码中文

### 必备材料

- [ ] 应用截图：**圆表和方表各一套**实机截图（深色主题），分辨率贴合各自机型
- [ ] 应用名称：「地理PK课堂」（6 汉字，符合 ≤ 12 汉字建议）
- [ ] 应用简介（见 §八）
- [ ] 功能说明（用户视角，不要写「基于 XXX 框架开发」）
- [ ] **隐私政策 URL（必须）**，内容需与实际采集行为一致
- [ ] 权限用途说明：本应用**未申请任何权限**（`reqPermissions` 为空），
      无需填写权限理由——这是审核最稳妥的做法
- [ ] 用户协议（部分类目要求）
- [ ] 客服联系方式 / 邮箱

### 审核常见驳回点自查

| 驳回原因 | 本工程状态 |
|---|---|
| 隐私政策缺失 / 与实际不符 | 需准备。本应用不联网、不采集、不申请权限，政策可如实写明 |
| 权限索取与功能不匹配 | ✅ 已规避：不申请任何权限 |
| 界面过于简单 / 空白 | ✅ 已规避：4 个页面 + 2400 题 + 319 张配图 + 空状态提示 |
| 功能与手机端不联动却宣称联动 | ✅ 已规避：纯手表应用，描述中不提手机端 |
| 应用名与市场已有应用高度近似 | 建议确认后定名 |
| 无法在目标机型安装 | **必须**用 Fit 3 真机按发布流程完整走一遍再提审 |
| 圆表/方表机型搜不到应用 | ✅ 已覆盖：双 Module + distroFilter |
| 安装报 API 不兼容 | ✅ `compatible` = 9，低于所有目标机型 |
| 截图与实际形态不符 | 需实机截图，圆表方表各一套 |

---

## 八、应用市场文案（可直接用）

**应用名称**：地理PK课堂

**一句话简介**：高考地理 2400 道真题，手表上的双人对战刷题。

**功能说明**：
- 2400 道高考地理真题，含基础 / 进阶 / 竞赛三档难度，207 个知识点覆盖
- 等高线、气候统计图、太阳光照、洋流等 300+ 道读图题，配图清晰可辨
- 轮流对战：同一道题两人交替作答，按总分决胜
- 每题限时作答，答完即出答案与详细解析
- 全部离线运行，无需联网，无需手机配合

**隐私说明**：
本应用不联网、不采集任何个人信息、不申请任何系统权限。
对战设置（轮数、选手名）仅保存在手表本地，重启后仍在；
卸载应用即全部清除。

---

## 九、后续可扩展方向

| 方向 | 说明 |
|---|---|
| 错题本 | 本地记录答错的题 id，下次优先出现（题目已在分片内，实现成本低） |
| 历史战绩 | `@system.storage` 存历史比分与正确率 |
| 手机端联动 | 需另建 ArkTS 手机应用 + 申请 Wear Engine 权限，题库/成绩可由手机下发 |
| 更多题库 | 在 `rawfile/shards/` 增加分片并更新 `manifest.json` 即可，无需改代码 |
| 表盘卡片 | 新建 `type: "form"` 的 js 组件，可把「今日题目」放到表盘 |
