# 客户端与 Android 兼容

> 现行专项约束。由根 AGENTS.md 按任务引用；与根文件最新明确更新冲突时，以根文件及用户最新授权为准。历史轮次、版本和状态仅供追溯，不是当前授权。跨章节编号对应根 AGENTS.md。相对链接已按本文件位置调整。

## 3. Android 架构与工程协作

- **P0 正式 APK V3.0 + V3.2 混合签名及 V4**：minSdk 保持 32，目标为同一 APK 内 V3.0（原 K0 经典密钥，API 32–36）和 V3.2（API 37+，独立新经典 C_K1 与新 ML-DSA PQC_K1 双签名者），外加与该 APK 字节精确绑定的 V4 `.apk.idsig`；禁用 V1/V2/V3.1。K0 保留为经典 fallback 和可信签名谱系根，两把新密钥必须独立生成并共享经 K0 授权的完整前序谱系；不得复用 K0 为混合经典密钥。保留包名、存档、历史 APK，单指纹门禁演进为严格固定的 K0/C_K1/PQC_K1 身份、合法谱系、SDK 范围、抗剥离属性与官方密码学验签；不能任意接受多个证书。优先 Google 官方 AGP/apksig/apksigner；若 AGP 无完整混合 DSL，只允许验证后的官方工具对 AGP 未签名产物一次正式签名并生成 V4 sidecar，禁止重签已签 APK 或手工拼接签名块。先用临时密钥实测 V3.2+V4 组合是否由实际工具及平台支持，验证 API 32/36/37 安装、同包覆盖升级、正常与增量安装、篡改拒绝和经授权的安全回退，再在受保护签名环境迁移生产密钥；不能宣称现有工具已支持该组合。V4 若需官方扩展格式则按真实工具输出核实，不自行编造。GitHub Releases、OneDrive、Google Drive、小米云盘、本地 SSH/SFTP 五个渠道必须交付同一 APK 及配套同一 idsig，各自 SHA-256、原子关联与校验；Windows 云盘使用官方客户端，不以 rclone 为依赖；普通 APK 安装不依赖 idsig。历史资产不改写。Kody、CI、预算与存档门禁不变；原 V3.0-only 路径仅为过渡，不能作为 P0 完成或最终签名策略。

### 3.1 统一核心与原生适配

- Web GUI 与共享 Rust 游戏核心为目标；现有 Web JavaScript 游戏核心为迁移基线，逐步将纯游戏业务迁入共享 Rust crate；浏览器通过 WebAssembly 调用，Tauri 客户端复用同一 Rust 核心（可先共用 WASM，按实测需要接入原生桥），前端 JS 仅保留界面、事件及适配等必要职责。按模块分批迁移、逐项等价验证，每项切换后仅保留一套权威生产逻辑；旧 JS 只作临时兼容、对照及可控回滚，不长期双写。 Tauri 2 负责原生生命周期、存储、系统集成及必要桥接，统一存档和状态入口。旧 Android 原生源码、DEX、Smali、Kotlin 强制迁移及全量反编译目标退役，历史成果保留，不再扩大独立引擎。
- 旧 Android 仓维持归档，原址保留冻结基线、历史证据及旧发布。主工程承接必要的安全修复、存档兼容、签名与发行能力，按合法再分发权限迁移资产，保持统一游戏业务。
- WebView 后台、暂停、恢复、离线收益和进程回收必须真实验证。浏览器不依赖 Tauri；Windows 优先，Linux/macOS 后续，iOS 仅扩展。

### 3.2 构建和交付

- **Android 版本兼容**：`versionName` 使用统一 MOD SemVer；原版版本单独记录，不冒充 MOD 版本。`versionCode` 为 Android 独立单调递增整数，先核对已发布 APK、渠道及设备实际最高值，保证同包名、同签名谱系下预发行/稳定候选覆盖升级不因 SemVer 新起点、预发行计数或跨分支碰撞降级；同一正式发行不得重复占用旧代码值或用绕过降级保护的方式安装。迁移前验证 versionName/versionCode、包名、ABI、签名、数据和失败恢复，保留旧发布历史。
- Tauri 生成的 Android 工程采用适用官方 Android 工具链；候选 APK 安装、启动、签名及存档真实验证，保护原有正式版本直到新架构合格。不以构建成功代替业务验收。
- 每替换旧链，核实实际消费者与回滚点；保留原有签名、发布渠道、安全以及适用 CI/Kody 门禁。无授权不删除或归档旧仓库。五渠道同一 APK 与 SHA-256，必要 idsig 同步，历史版本不可覆盖。

### 3.3 64 位 ABI 与测试设备

- **支持矩阵正式变更**：Android MOD 正式生产仅支持 `arm64-v8a` 与 `x86_64`；取消 `armeabi-v7a`、`x86` 32 位 JNI/NDK 兼容。标准根级 `:app` AGP NDK ABI 过滤、`jniLibs`、实际 APK `lib/<abi>/`、CI/发行和文档必须一致，禁止发布后手工重包或以删除文件掩盖缺失的 ARM64 原生库。冻结基线、研究档案/DEX 与 Java/Kotlin 方法签名、反射和存档兼容不得为“去掉 ARMv7”误删。原版必要 JNI 必须真实取得对应 64 位实现后才能称 PASS。
- **测试设备默认**：Android 安装及定向回归优先复用托管 API 37 x86_64 模拟器。本机仅在远端覆盖不足、确需交互定位时使用由 Owner 独占的 AVD。ARM64 真机仅在设备可用且获授权时进行安装、冷启动、原生库、存档与设备差异验收。完整新档长跑按主工程统一资源规则执行。
- **退役任务特殊验收**：需核查原版/生产 `.so` ABI 及必要 64 位替代、`adb shell getprop ro.product.cpu.abilist`，生产 APK 只含两种允许 ABI 的 JNI、无 32 位原生库，x86_64 AVD 安装/启动/Tick/存档 PASS。ARM64 真机证据必须单列 PASS/FAIL/NOT RUN；没测试不得冒充已验证，真机暂不可用不能阻断其他独立工作。Release/签名/Kody/CI/合法结算/存档门禁仍有效。
- **优先级与协作**：ABI 核验按主工程 Tauri 构建与设备证据执行。直接阻断玩家安全、核心业务或必要交付的问题按实际风险处理。[归档 Android #285](https://github.com/OrekiDawson/AD-Oreki-Edition-Android/issues/285)保留原 ABI 决策与证据，[主工程 #47](https://github.com/OrekiDawson/AD-Oreki-Edition/issues/47)记录当前运行。

- **跨仓分工**：主工程管理 Android 安装、测试与发行证据。Web 发布仓和独立 Wiki 更新受影响的链接及支持说明。

### 3.4 应用包名及存档迁移

- 用户明确以自有域名 `oreki.net` 作为 Android 反向域名：正式 `applicationId = "net.oreki.antimatterdimensions"`、Debug `net.oreki.antimatterdimensions.debug`。**P0**，由 现行迁移任务实施，主工程 #20 统筹 Owner、PR 与证据。旧版 `com.oreki.antimatterdimensions` 为迁移兼容标识；原版 `kajfosz.antimatterdimensions` 与必要的 `namespace`/ABI 不得机械替换。
- **跨仓影响最小闭环**：主工程负责 Tauri Android 的 Gradle 变体、Manifest、原生标识、签名、安装及存档兼容。Web 发布仓和独立 Wiki 按实际影响更新 App Links、下载说明和发布元数据，保护 Web 存档身份与独立部署。
- **迁移可用性**：包名改变不能覆盖安装旧 Android 版本，旧版私有数据不会自动转移；必须验证旧版存档导出→新版导入与双应用共存，禁止代用户卸载旧版/清理数据。五渠道同一 APK/SHA-256、原版合法结算、Android/Web 存档互通及 CI/Kody/签名门禁保持，真实玩家 P0/P1、安全、预算优先。合并规则后立即安全同步各本机工作树，记录 Merge Commit 和 `LOCAL_SYNC_VERIFIED` 或 `LOCAL_SYNC_BLOCKED`，不以合并替代本机验证。继承现有持续 Goal，不重启。

