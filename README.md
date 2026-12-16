# 劈里啪啦-pen

把哔哩哔哩搬上有道词典笔。

这是一个面向有道词典笔 X5 / X7 的 Falcon / QuickJS 小程序：界面用 Vue 2 单文件组件编写，视频播放与网络请求由随包分发的原生 C 模块完成。当前版本 **1.1.1**。

## 界面

真机 有道 X7 实拍（v1.0.3，深色主题；X7 为 480×960 竖屏，Falcon 画布 800×254 旋转显示）。截图内容统一为 BV1teH16AEJh（UP 主 Cui_mc）：

| 首页（深色） | 我的 |
| --- | --- |
| ![首页](docs/screenshots/1.0.3/01-首页-深色.png) | ![我的](docs/screenshots/1.0.3/02-我的-深色.png) |

| 关注动态 | UP 主页 |
| --- | --- |
| ![关注动态](docs/screenshots/1.0.3/03-动态-深色.png) | ![UP 主页](docs/screenshots/1.0.3/06-UP空间-深色.png) |

| 播放 | |
| --- | --- |
| ![播放](docs/screenshots/1.0.3/04-播放-深色.png) | |

v1.0.1 旧版实拍（视觉更新前的浅色主题等）：

| 首页（深色） | 我的 |
| --- | --- |
| ![首页](docs/screenshots/1.0.1/01-首页-深色.png) | ![我的](docs/screenshots/1.0.1/02-我的-深色.png) |

| 账号管理 | 添加账号 |
| --- | --- |
| ![账号管理](docs/screenshots/1.0.1/03-账号管理.png) | ![添加账号](docs/screenshots/1.0.1/04-添加账号.png) |

| 关注动态 | 搜索 |
| --- | --- |
| ![关注动态](docs/screenshots/1.0.1/05-关注动态.png) | ![搜索](docs/screenshots/1.0.1/06-搜索-深色.png) |

| 播放 | 首页（浅色） |
| --- | --- |
| ![播放](docs/screenshots/1.0.1/07-播放.png) | ![首页浅色](docs/screenshots/1.0.1/08-首页-浅色.png) |

## 功能

- **发现**：推荐流与热门榜；卡片可直接进入播放，也可加入稍后再看。
- **搜索**：视频 / 图文 / 直播三类分别缓存、分页；支持排序与按身份隔离的最近搜索。
- **播放**：DASH 音视频分离取流，优先 H.264 360p；进度条定位、暂停/继续、播完策略、音量与画面缩放；以 30 fps 为目标输出。
- **直播**：通过 `server/` 中的自建转码服务以 HLS 分片回放，适配设备的解码能力。
- **图文**：专栏正文以文字与图片混排阅读。
- **互动**：TV 扫码 / 网页扫码 / 密码 / 短信 / 导入 Cookie 登录；点赞、投币、收藏；评论与楼中楼回复；相关推荐、视频简介、标签与在线人数。
- **动态与头像**：关注动态列表、UP 头像与账号头像。
- **UP 主页**：点视频卡片上的 UP 名（或播放页的 UP 名）进入；展示头像、昵称、签名、粉丝/关注/投稿数与投稿列表（分页加载），返回回到原列表。该接口风控较严：未登录（访客模式）时 B 站可能返回 `-352`，账号模式下正常。
- **外观**：亮色 / 暗色主题切换。
- **账号**：独立账号管理页，多账号切换、登录态检查与恢复。
- **资料库**：播放历史、稍后再看、收藏夹，支持与账号同步（只增不删）。
- **三种模式**：账号模式、访客模式（不携带登录态、不上报历史）、离线模式（禁止联网，只播放已缓存内容）。
- **离线下载**：视频可缓存到本地，带进度与空间管理，删除/取消均需确认。
- **更新与镜像源**：检查更新时并发请求 GitHub 与 4 个镜像（ghproxy.net / ghfast.top / gh-proxy.com / ghproxy.cc），取最先成功的源；成功过的源自动记住，也可在「我的 → 更新镜像源」手动指定。发现新版本后再次点击「检查更新」即可**应用内一键下载并安装**（原生 `downloadFile` 落盘，原生 `installAmr` 调 `/bin/miniapp_cli install` 安装；按屏幕宽度自动选 X7/X5 安装包）。
- **旧版迁移**：换 appid 后在「我的 → 迁移旧版数据」点一下即可在词典笔上导入旧版登录态、账号、历史、稍后再看、收藏与离线记录，无需电脑；新版已有的项会保留，没有原生模块的旧包可用 `tools/migrate-appid.py` 兜底。
- **界面**：紧凑 Fluent 风格，深色为午夜蓝夜色、浅色为浅灰底白卡；粉色品牌标与左侧强调条，支持亮色 / 暗色主题，适配 800×254 逻辑分辨率（X7 960×266 宽屏另排）。

## 设备与限制

| 机型 | 架构 | 显示后端 | 安装包 |
| --- | --- | --- | --- |
| 有道 X7（RK3562） | aarch64 | DRM/KMS | `pilipala-X7.amr` |
| 有道 X5（Cvitek） | armhf | fbdev | `pilipala-X5.amr` |

- 两个安装包的原生库架构不同，**不能混装**。
- 词典笔 CPU 锁定在 408 MHz，本项目未做提频；实际帧率取决于稿件与网络。
- 设备需开启 ADB；部分固件首次连接需要在本机终端执行 `adb shell auth` 完成认证。
- 离线缓存目录沿用 `/userdisk/penbili-cache/`，以便兼容旧版本已下载的内容。

## 安装

从 Release 下载对应机型的 AMR，然后：

```bash
adb push pilipala-X7.amr /tmp/pilipala.amr
adb shell miniapp_cli install /tmp/pilipala.amr
adb shell miniapp_cli start 8002026121400001 index
```

首次进入「我的 → 扫码登录」用手机 B 站扫码即可登录。

## 从旧 appid 迁移数据

新版 appid 为 `8002026121400001`，旧版为 `8002026091900004`。在词典笔上打开新版，进入「我的 → 迁移旧版数据」点一下即可：应用通过原生模块 `readLegacyPreferences()` 只读打开旧版的 `preferences.json`（固定路径、不跟随符号链接、只读不写、上限 4MB），把登录会话、账号列表、播放历史、稍后再看、收藏、离线记录、设置与主题、搜索历史导入新版；新版已有的键会保留，不会覆盖。

迁移完成后重启应用生效；「我的 → 迁移旧版数据」显示已导入项数。没有原生模块的旧安装包会提示改用电脑脚本：

```bash
python tools/migrate-appid.py --dry-run   # 查看将迁移的键
python tools/migrate-appid.py             # 旧 → 新（先在新版启动过一次）
python tools/migrate-appid.py --restart   # 迁移后自动重启新版
```

## 更新检查与镜像源

「我的 → 检查更新」通过 GitHub Releases 获取最新版本。词典笔直连 GitHub 会被劫持，因此内置镜像源：`GitHub`、`ghproxy.net`、`ghfast.top`、`gh-proxy.com`、`ghproxy.cc`，默认并发竞速取最先成功者；成功过的源会记住并在下次优先。`我的 → 更新镜像源` 可手动指定（含回到自动），检查结果显示来源镜像名。

发现新版本后再次点击同一行会下载并安装该版本：按屏幕宽度选包（X7 选含 `pilipala-X7` 的资产，X5 选含 `pilipala-X5` 的资产；只有不带机型标记的单个 `.amr` 时才作为通用包回退）。下载镜像失败会回退到 GitHub 原始地址；安装成功后重新打开应用生效。安装依赖 `libjsapi_player.so` 导出的 `installAmr`（1.0.4 起）。

## 从源码构建

前置：Node.js **18.x**（不要用 24+：`aiot-vue-cli` 依赖链里的 `spdy` 会调用已被移除的 `process.binding('http_parser')`，启动即报 `No such module: http_parser`）、Python 3、Zig，以及有道小程序的打包器 `aiot-vue-cli`。

构建脚本按相邻目录布局找工具链：`../env/node_modules/node/bin/node.exe`（Node 18）与 `../env/node_modules/aiot-vue-cli`（打包器）。首次准备（Windows / pnpm）：

```bash
mkdir -p ../env && cd ../env
printf '{\n  "name": "pilipala-pen-env",\n  "private": true\n}\n' > package.json
pnpm add aiot-vue-cli@1.0.32
pnpm add node-win-x64@18.20.8
mkdir -p node_modules/node/bin && cp node_modules/node-win-x64/bin/node.exe node_modules/node/bin/node.exe
```

回到项目目录：

```bash
npm run build       # -q 预编译 -p 打包，产物 8002026121400001.<版本>.amr
npm run build:dev   # 不预编译、不打包，便于本地排查
npm test            # 逻辑 / 接口 / 几何回归
node test/qr_login_test.js
node test/playback_ui_test.js
```

原生库使用 Zig 交叉编译，输出到 `libs/`：

```powershell
$env:ZIG_EXE = 'C:\path\to\zig.exe'
./native/build.ps1        # X5（armhf）
./native/build.ps1 -Target aarch64-linux-gnu.2.31 -StubDirectory .deploy/native64 -OutputDirectory .deploy/x7-libs -DrmBackend   # X7（aarch64）
```

`-DrmBackend` 会让 X7 包使用 `native/csrc/drm_backend.h` 的 DRM 后端；不传则使用 `drm_display.h`（自动探测 DRM，X5 回落 fbdev）。打包 AMR 时用 `aiot-vue-cli` 构建，产物形如 `8002026121400001.<版本>.amr`。

> 注意：仓库内 `libs/` 当前存放的是 **X7（aarch64）** 的官方二进制，直接 `npm run build` 得到 X7 包；要出 X5 包需先用 `./native/build.ps1`（armhf）重新生成 `libs/`，或从历史版本恢复 32 位库。X5/X7 两个包的原生库不能混装。

## 目录

```text
src/        Vue 页面与服务层（登录、搜索、播放会话、离线库等）
native/     原生播放器、HTTP 模块与 SDK 头文件
libs/       随包分发的 .so
server/     直播转码服务与 systemd 单元
test/       Node 回归测试
tools/      真机测试、ELF 检查、构建与诊断脚本
docs/       测试记录与界面截图
```

## 关于 AI 辅助开发

本项目在架构设计、代码实现、合并重构与文档编写中使用了 AI 编程助手（OpenAI Codex、Anthropic Claude Code）辅助。所有改动均经过自动化测试，并在条件允许时通过词典笔真机验证后提交。

## 参考与致谢

- [56dz/PenBili-CVI](https://github.com/56dz/PenBili-CVI)：本项目的早期工作来源与架构参考。
- [BiliTerminal-RE](https://github.com/zisekongling/BiliTerminal-RE)、[PiliPlus](https://github.com/bggRGjQaUbCoE/PiliPlus)：接口与交互参考。
- [bilibili-API-collect](https://github.com/SocialSisterYi/bilibili-API-collect)：B 站接口文档参考。

## 许可证

[GPL-3.0](LICENSE)。基于本项目衍生的作品请遵循相同许可证。
