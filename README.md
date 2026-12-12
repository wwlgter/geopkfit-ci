# 地理刷题 · 华为手表应用

把地理刷题搬到手表上：**随机出题、单机离线、不限时**。
面向 **HUAWEI WATCH FIT 3 / FIT 4**（方表）与 **WATCH GT 系列**（圆表），
采用官方 **Lite Wearable（轻量级智能穿戴应用）** 技术栈。

- 安装包 **640 KB**
- 题库 **1500 题**（自然地理 750 + 人文地理 750，全部纯文字、无读图题，每题带解析）
- 5 个界面（首页/答题/结算/错题回顾/设置）在同一个页面里切换，无页面跳转、无定时器

---

## 功能

| 界面 | 内容 |
|---|---|
| 首页 | 标题 + 「开始刷题」+ 「设置」 |
| 答题 | 第 N/M 题、进度条、材料/题干、A~D 四选项、答对答错即时变色 + 震动 |
| 结算 | 正确率大字 + 进度条 + 及格评价 + 错题考点 + 再来一局 |
| 设置 | 每局题数 10 / 15 / 20（持久化） |

操作方式：

- **触摸**：点选项作答，点「下一题」继续，点「退出」回首页
- **表冠**：答题时旋转表冠在 A/B/C/D 之间移动高亮（每 5 个刻度走 4 步）

---

## 为什么是 Lite Wearable，为什么是两个 Module

| 路线 | 能否装到 FIT 3 |
|---|---|
| **轻量级穿戴应用 Lite Wearable（JS + HML/CSS）** | ✅ 本工程采用 |
| 原生 ArkUI 穿戴应用（ArkTS + HAP，`deviceTypes: ["wearable"]`） | ❌ 需更高系统版本，FIT 3 装不上 |

FIT 3 不支持普通侧载，只接受**签名与设备都匹配**的包；普通用户只能通过「运动健康 App > 设备 > 应用市场」安装，
上架必须走 AppGallery Connect，且要同时覆盖圆表和方表——
应用市场按 `distroFilter` 分发，只声明一种形状，另一类机型就装不到。

| Module | 目标机型 | screenShape |
|---|---|---|
| `entry_rect` | FIT 3 / FIT 4 / FIT 2 / Air | `rect` |
| `entry_circle` | GT 2 ~ GT 6 | `circle` |

两个 Module 的 `bundleName` 相同（`com.geopk.watch`），业务代码完全一致，只有下发配置不同。

---

## 目录结构

```
AppScope/                     应用级配置
entry_rect/src/main/
  ├ config.json               模块配置（deviceType / pages / distroFilter）
  ├ js/MainAbility/
  │   ├ pages/index/          唯一的页面：hml + css + js
  │   └ common/               bank(题库) / file(文件读取) / store(设置) / util
  └ resources/rawfile/shards/ 题库分片（19 个，各约 10KB）+ manifest.json
entry_circle/                 与 entry_rect 同构
certs/                        AGC 调试 Profile（app.p7b）
tools/sign/                   签名脚本
scripts/                      AGC 包配置清洗
.github/workflows/build.yml   CI：编译 → 清洗配置 → 拆包 → 签名
```

---

## 构建

GitHub Actions 全自动，推代码即构建（见 `.github/workflows/build.yml`）：

```
ohpm install --all
hvigorw assembleApp --mode project -p product=default -p buildMode=debug
python3 scripts/clean_config_in_app.py build/outputs/default/*.app
python3 tools/split_app.py build/outputs/default/*.app split
FORCE_P7B_BUNDLE=1 node tools/sign/sign-app-to-hap.js split/<m>.app certs/app.p7b dist/<m>.hap
```

产物：`geopkfit_rect.hap`、`geopkfit_circle.hap`。

> CI 的 `Setup HarmonyOS Command Line Tools` 会下载约 2GB SDK，缓存没命中时可能卡 20~30 分钟。
> 卡住就取消 → re-run，不是代码问题。

---

## 装到自己的手表

1. 手机装「应用调测助手」+「运动健康」，把手表和手机配对
2. 把 `.hap` 放进手机 `/sdcard/haps/`
3. 调测助手 → Lite Wearable → 连接设备 → 应用管理 → 安装

调测助手有缓存，没看到新包就彻底退出重进一次。

---

## 别人能不能装？——不能直接装，只有三条路

**结论：把 Release 里的 `geopkfit_rect.hap` 发给别人，他装不上。**

原因：这个 hap 是用 **AGC 调试证书**（`certs/app.p7b`）签的，证书里写死了调试设备的 UDID
（`FC67…6161`，即作者这块表）。签名校验会把别人的表判定为「设备不在证书中」，调测助手直接报错。
这是鸿蒙穿戴调试签名的机制，不是包做坏了。

想让别人用，只有三条路：

### A. 他自己编译（不用上架，但要一台电脑 + 华为账号实名）

1. fork / 下载本仓库
2. AGC 里创建应用（或用同样的 `bundleName: com.geopk.watch`）
3. AGC → 证书、APP ID 和设备 → **新增调试设备**，填他手表的 UDID
   （调测助手连上表后能看到；或手表「设置 → 关于」里的设备标识）
4. 用他自己的调试证书替换 `certs/app.p7b`，并把 `tools/sign/sign-app-to-hap.js` 里的私钥换成他自己的
5. push 触发 GitHub Actions，从 artifact 里下载 `geopkfit_rect.hap`，用调测助手安装

> 现在的 CI 是**全自动**的：换掉证书 + 私钥，什么都不用改就能出他自己能装的包。

### B. 上架应用市场（唯一能让陌生人安装的方式）★ 推荐

上架后用户不需要证书、不需要电脑，在「运动健康 → 设备 → 应用市场」里搜到就能装。
门槛：AGC 实名 → 邮件 `agconnect@huawei.com` 申请**穿戴设备发布权限** → 发布证书 + 发布 Profile
→ `versionCode` 提升 → 软著/资质。详见 [GeoPKFit-交接文档.md](GeoPKFit-交接文档.md)。

### C. 同一个证书下加设备（多设备调试）

AGC 的调试证书可以**追加多个设备 UDID**（有数量上限）。把对方的 UDID 加进去、重新下载 `app.p7b`
替换 `certs/app.p7b` 后重新跑一次 CI，出来的包这些表都能装。
适合「就几个朋友的表」，不适合公开发布。

---

## 题库

- 按高考考纲与命题方式编写，去重后入库 **1500 题**（自然 750 / 人文 750），切成 50 个分片按需读取
- 剔除全部依赖图片的题（有图和无图混排会让题面读不通）
- 每 40 题一个分片，一局最多读 1 个分片（约 10KB），启动即可出题
- 题目依据高考考纲与真题命题方式编写，**不是历年真题原文**；题面风格与考点分布对齐高考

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

---

## 上架（= 让别人能装的正路）

穿戴应用发布需先在 AGC 完成实名，再把开发者信息发 `agconnect@huawei.com` 申请开通穿戴发布权限，
然后配**发布证书 + 发布 Profile**、提升 `versionCode`，才能提交审核。
详见 [GeoPKFit-交接文档.md](GeoPKFit-交接文档.md) 第十四节。
