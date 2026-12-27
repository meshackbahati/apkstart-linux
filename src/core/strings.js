'use strict';
/**
 * Shared Chinese-to-English string table.
 *
 * The application ships Simplified Chinese strings throughout its core and
 * interface. The GUI translates rendered text through an overlay (ui/i18n.js),
 * the main process translates system notifications, and the command line
 * translates its output; all three read this single table so the translations
 * cannot drift apart. The module is UMD on purpose: the renderer loads it as
 * a plain script (window.ApkStartStrings) while Node requires it directly.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ApkStartStrings = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  const DICT = {
    // Navigation and sections
    '常用与安装': 'Common & Install',
    '显示与窗口': 'Display & Window',
    '操作与输入': 'Input & Controls',
    '性能与资源': 'Performance & Resources',
    '网络与下载': 'Network & Downloads',
    '诊断与修复': 'Diagnostics & Repair',
    '集成与文件': 'Integration & Files',
    '更新与关于': 'Update & About',
    '实验室': 'Lab',
    '运行状态': 'Status',
    '设置': 'Settings',
    '应用': 'Applications',
    '教程': 'Guide',
    '运行时': 'Runtime',
    '系统镜像': 'System image',
    '兼容镜像': 'Compatibility image',
    '硬件加速': 'Hardware acceleration',
    '资源策略': 'Resource strategy',
    '省资源': 'Save resources',
    '均衡': 'Balanced',
    '流畅': 'Smooth',
    '横屏': 'Landscape',
    '竖屏': 'Portrait',
    '飞行模式': 'Airplane mode',
    '快照': 'Snapshot',
    '代理': 'Proxy',
    '中文输入法': 'Chinese input method',
    '系统语言': 'System language',
    '自动全屏': 'Auto fullscreen',
    '窗口模式': 'Window mode',
    '全屏': 'Fullscreen',
    '重置': 'Reset',
    '刷新': 'Refresh',
    '浏览': 'Browse',
    '打开': 'Open',
    '关闭': 'Close',
    '取消': 'Cancel',
    '完成': 'Done',
    '保存': 'Save',
    '删除': 'Delete',
    '卸载': 'Uninstall',
    '安装': 'Install',
    '启动': 'Start',
    '停止': 'Stop',
    '重启': 'Restart',
    '应用推荐配置': 'Apply recommended settings',
    '导出诊断报告': 'Export diagnostic report',
    '打开内置教程': 'Open built-in guide',
    '打开下载页': 'Open download page',
    '立即更新': 'Update now',
    '检查更新': 'Check for updates',
    '重新检查': 'Check again',
    '一键完成': 'One-click setup',
    '重建快捷方式': 'Rebuild shortcuts',
    '固定到顶部': 'Pin to top',
    '搜索已安装应用': 'Search installed apps',
    '安装 APK': 'Install APK',
    '同步容器应用': 'Sync container apps',
    '已收进 {n} 个应用': 'Adopted {n} apps',
    '没有新应用': 'No new apps',
    '选择 APK 文件': 'Choose APK file',
    '把 APK 拖进来就能装': 'Drop an APK here to install',
    '松手开始安装': 'Release to install',
    '支持单个或多个 .apk 文件': 'One or more .apk files are supported',
    '下次启动不再自动弹出': 'Do not show this again',
    '打开设置': 'Open settings',
    '开始使用': 'Get started',
    '你好': 'Welcome',
    '已就绪': 'Ready',
    '正在检测…': 'Checking…',
    '尚未检测': 'Not checked yet',
    '检查中…': 'Checking…',
    '准备中…': 'Preparing…',
    '正在引导 Android…': 'Starting Android…',
    '正在检查运行时…': 'Checking the runtime…',
    '正在解析 APK…': 'Parsing APK…',
    '正在安装应用…': 'Installing app…',
    '正在更新应用…': 'Updating app…',
    '正在准备安卓运行时…': 'Preparing the Android runtime…',
    '正在创建桌面快捷方式…': 'Creating desktop shortcut…',
    '未知': 'Unknown',
    '未知错误': 'Unknown error',
    '请重试': 'Please try again',
    '请稍后再试': 'Please try again later',
    '成功': 'Success',
    '失败': 'Failed',
    '已生效': 'Applied',
    '已关闭': 'Disabled',
    '已取消': 'Cancelled',
    '已关联 · 点击取消': 'Associated · click to remove',
    '未关联 · 点击开启': 'Not associated · click to enable',
    '运行时未启动': 'Runtime is not running',
    '运行时已就绪': 'Runtime is ready',
    '硬件加速已启用': 'Hardware acceleration is enabled',
    '需要部署': 'Deployment required',
    '未下载': 'Not downloaded',
    '安装失败': 'Installation failed',
    '启动失败': 'Startup failed',
    '保存失败': 'Save failed',
    '导入失败': 'Import failed',
    '导出失败': 'Export failed',
    '清理失败': 'Cleanup failed',
    '重置失败': 'Reset failed',
    '卸载失败': 'Uninstall failed',
    '更新失败': 'Update failed',
    '兼容性': 'Compatibility',
    '无限制': 'Unlimited',
    '自动': 'Automatic',
    '标准': 'Standard',
    '特大': 'Extra large',
    '开启': 'On',
    '全部': 'All',
    '默认': 'Default',
    '分钟': 'minutes',
    '下次重启安卓运行时后生效': 'Takes effect after the Android runtime restarts',
    '重启运行时后生效': 'Takes effect after the runtime restarts',
    '下次重启生效': 'Takes effect after the next restart',
    '安装完成后会自动生成桌面图标，双击即以独立窗口运行，和普通 Windows 软件一样。':
      'After installation a desktop launcher is created; double-click it to run the app in its own window.',
    '已注册 .apk 关联时，在资源管理器里双击 APK 也会直接装到 ApkStart。':
      'When .apk association is enabled, double-clicking an APK in the file manager installs it with ApkStart.',
    '把报告发给作者可以最快定位问题': 'Sending the report helps diagnose the problem quickly',
    '统计不可用': 'Statistics unavailable',
    '使用手册（含故障解决方案）': 'User guide with troubleshooting',
    '下次更新不再自动弹出': 'Do not show again on next update',
    // Additional settings and status vocabulary
    '未连接运行时': 'Runtime not connected',
    'ApkStart 已就绪': 'ApkStart is ready',
    '运行时与环境': 'Runtime and environment',
    '全自动：无需选择镜像、无需启用加速、无需调内存':
      'Fully automatic: no image selection, acceleration setup or memory tuning needed',
    '本机自适应参数': 'Adaptive settings for this machine',
    '内存、核心数、渲染后端、端口、加速方式全部自动选择；启动失败会自动降级重试，不需要手动改。':
      'Memory, cores, renderer, ports and acceleration are chosen automatically, with automatic fallback on failure.',
    '磁盘总占用（运行时 + 安卓数据 + 缓存）': 'Total disk usage (runtime + Android data + cache)',
    '正在统计…': 'Calculating…',
    '清理可回收文件': 'Clean reclaimable files',
    '清理旧版本残留': 'Remove leftovers from older versions',
    '修复网络': 'Repair network',
    '重置安卓数据': 'Reset Android data',
    '我已安装完成': 'Installation finished',
    '稍后再说': 'Later',
    '自动模式（默认，无需设置）': 'Automatic mode (default, no setup needed)',
    '应用窗口': 'Application window',
    '显示模式': 'Display mode',
    '竖屏窗口（可自由拉伸，记住每个应用的大小）': 'Portrait window (resizable, remembers size per app)',
    '全屏（铺满屏幕，保持手机比例两侧留黑）': 'Fullscreen (fills height, keeps phone aspect ratio)',
    '关闭（按上面选的显示模式走）': 'Off (follows the display mode above)',
    '打开 · 每次启动应用都自动全屏': 'On · every app starts fullscreen',
    '屏幕方向': 'Screen orientation',
    '跟随应用（推荐 · 自动选横竖屏，画面铺满不留黑边）': 'Follow app (recommended, no letterboxing)',
    '强制竖屏（手机比例，适合刷短视频、看小说）': 'Force portrait (phone aspect, for video and reading)',
    '强制横屏（宽屏铺满，适合看剧、玩游戏）': 'Force landscape (wide, for video and games)',
    '当前面板方向': 'Current panel orientation',
    '竖屏面板': 'Portrait panel',
    '横屏面板': 'Landscape panel',
    '镜像自动旋转': 'Auto-rotate in guest',
    '打开（默认）· 系统设置里显示自动旋转已开启': 'On by default · auto-rotate is enabled in guest settings',
    '关闭 · 回到旧的锁定行为': 'Off · restores the locked behaviour',
    '平板排版': 'Tablet layout',
    '打开（推荐 · 逻辑密度 190dpi，sw606dp 走平板排版）': 'On (recommended, 190dpi tablet layout)',
    '关闭（镜像默认密度，手机排版）': 'Off (image default, phone layout)',
    '窗口承载方式': 'Window hosting',
    '原生窗口（默认·推荐）· 模拟器自己开窗口，帧率与缩放最稳': 'Native window (default) · the emulator draws its own window',
    '嵌入模式 · 安卓画面嵌在 ApkStart 窗口里，标题栏带旋转按钮':
      'Embedded · Android is drawn inside the ApkStart window',
    '竖屏画面大小': 'Portrait render size',
    '小 · 720 × 1280': 'Small · 720 × 1280',
    '中 · 900 × 1600': 'Medium · 900 × 1600',
    '大 · 1080 × 1920': 'Large · 1080 × 1920',
    '超大 · 1440 × 2560': 'Extra large · 1440 × 2560',
    '窗口模式下可拖动边框任意缩放；这里调的是 Android 内部渲染尺寸，越小越省性能。':
      'In window mode you can resize by dragging; this sets the internal Android render size.',
    '鼠标键位': 'Mouse buttons',
    '键盘映射': 'Key mapping',
    '游戏手柄': 'Gamepad',
    '资源占用': 'Resource usage',
    '磁盘占用': 'Disk usage',
    '缓存': 'Cache',
    '日志': 'Logs',
    '清除': 'Clear',
    '全机共享': 'Shared system-wide',
    '差分层': 'Overlay layer',
    '开始菜单': 'Start menu',
    '桌面图标': 'Desktop icon',
    '数据互通': 'File sharing',
    '共享目录': 'Shared folder',
    '开机自动启动': 'Start with the system',
    '托盘': 'System tray',
    '软件更新': 'Software update',
    '当前版本': 'Current version',
    '最新版本': 'Latest version',
    '发布页': 'Release page',
    '反馈': 'Feedback',
    '关于': 'About',
    '许可': 'License',
    '作者': 'Author',
    '诊断报告': 'Diagnostic report',
    '导出': 'Export',
    '导入': 'Import',
    '高级参数': 'Advanced options',
    '恢复默认': 'Restore defaults',
    '下载': 'Download',
    '上传': 'Upload',
    '速度': 'Speed',
    '剩余': 'Remaining',
    '暂停': 'Pause',
    '继续': 'Continue',
    '重试': 'Retry',
    '跳过': 'Skip',
    '全选': 'Select all',
    '应用列表': 'Application list',
    '已安装应用': 'Installed applications',
    '上次使用': 'Last used',
    '启动次数': 'Launch count',
    '版本': 'Version',
    '大小': 'Size',
    '路径': 'Path',
    '包名': 'Package name',
    // On-screen keyboard control
    '安卓软键盘': 'On-screen keyboard',
    '默认关闭：直接用电脑键盘输入。需要屏幕键盘时再打开。':
      'Off by default: type with the computer keyboard. Turn on for a touch keyboard.',
    '安卓软键盘已开启，点输入框会弹出': 'On-screen keyboard on; it appears when you tap an input field',
    '安卓软键盘已关闭，直接用电脑键盘输入': 'On-screen keyboard off; type with the computer keyboard',
    // Install and launch pipeline messages (visible in the CLI output,
    // GUI progress and system notifications).
    '已识别': 'Recognized',
    '已安装': 'installed',
    '安装完成': 'installation complete',
    '已暂停': 'paused',
    '正在等待设备…': 'Waiting for the device…',
    '正在连接…': 'Connecting…',
    '正在下载…': 'Downloading…',
    '正在解压…': 'Extracting…',
    '正在校验…': 'Verifying…',
    '正在重试…': 'Retrying…',
    '安装失败：': 'Install failed: ',
    '启动失败：': 'Start failed: ',
    '（进程未存活）': '(process not alive)',
    '未能启动': 'did not start',
    // adb.js friendlyInstallError table, complete
    '安装失败：这个应用只提供 ARM 原生库（多数国产应用如此），当前系统镜像没有 ARM 转译层。ApkStart 会自动切换到内置新版翻译层的兼容镜像并重试。':
      'Install failed: this app ships ARM-only native libraries and the current system image has no '
      + 'ARM translation. ApkStart switches to the compatibility image with the newer translator and retries.',
    '安装失败：应用要求的 Android 版本高于当前运行时（需更高系统镜像）。':
      'Install failed: the app requires a newer Android version than the runtime provides.',
    '安装失败：APK 没有有效签名，无法安装。':
      'Install failed: the APK has no valid signature, so it cannot be installed.',
    '安装失败：与已安装版本签名不一致，请先卸载旧版再装。':
      'Install failed: the signature differs from the installed version; uninstall the old one first.',
    '安装失败：设备上已安装更高版本，不能降级覆盖。':
      'Install failed: a newer version is already installed; downgrades are not allowed.',
    '安装失败：运行时磁盘空间不足，请清理后重试。':
      'Install failed: the runtime is out of disk space; clean up and retry.',
    '安装失败：APK 文件损坏或不完整（可能下载未完成），请重新获取。':
      'Install failed: the APK is damaged or incomplete (the download may not have finished); get it again.',
    '安装失败：APK 路径含特殊字符，请把文件移到纯英文路径后重试。':
      'Install failed: the APK path contains special characters; move it to a plain ASCII path and retry.',
    '安装失败：已存在同名应用且签名不同，请先卸载。':
      'Install failed: an app with the same name and a different signature exists; uninstall it first.',
    '安装失败：与已安装版本签名不一致，请先卸载旧版。':
      'Install failed: the signature differs from the installed version; uninstall the old one first.',
    '安装失败：这是面向很老 Android 版本的应用（targetSdk 过低），Android 14 默认禁止安装。ApkStart 会自动用官方绕过参数重试。':
      'Install failed: the app targets a very old Android version (low targetSdk), which Android 14 '
      + 'rejects by default. ApkStart retries with the official override.',
    '安装失败：这是仅供测试的应用包，已自动加上测试包参数重试。':
      'Install failed: this is a test-only package; retrying with the test-only flag.',
    '安装失败：应用依赖的设备特性（如特定厂商库）在当前运行时不存在。':
      'Install failed: the app depends on device features (such as vendor libraries) that this runtime does not have.',
    '安装失败：系统限制了安装，请重启运行时后重试。':
      'Install failed: the system blocked the install; restart the runtime and retry.',
    '安装失败：与已有应用的 ContentProvider 冲突，请卸载冲突应用。':
      'Install failed: the ContentProvider conflicts with an existing app; uninstall the conflicting app.',
    '安装失败：系统内部错误（常见于存储空间不足或开机未完成），请重启运行时后重试。':
      'Install failed: internal system error (usually low storage or an unfinished boot); '
      + 'restart the runtime and retry.',
    // adb.js friendlyLaunchError fragments
    '启动后崩溃：ARM 翻译层与该应用的信号处理不兼容。':
      ' crashed: the ARM translation layer is incompatible with this app\'s signal handling. ',
    '启动后崩溃：缺少设备原生库（应用可能只提供 ARM 版本）。':
      ' crashed: a native library is missing (the app may ship ARM-only libraries). ',
    '会自动切换到带 ARM 翻译层的兼容镜像后重试。':
      'ApkStart switches to the compatibility image with ARM translation and retries.',
    'ApkStart 会自动切换到 Android 14 兼容镜像后重试。':
      'ApkStart switches to the Android 14 compatibility image and retries.',
    '启动即崩溃（应用内部异常，可能与模拟器环境或缺少 Google 服务有关）。':
      ' crashed on launch (an internal app error, possibly the emulator environment or missing Google services).',
    '启动失败：系统拒绝了启动请求（权限或签名问题）。':
      ' failed to start: the system refused the launch request (permissions or signature).',
    // installer.js ARM compatibility messages
    '这个应用只有 ARM 库，正在切换到兼容镜像…':
      'This app ships ARM-only libraries; switching to the compatibility image…',
    '这个应用只有 ARM 库，正在切换到兼容镜像后重装…':
      'This app ships ARM-only libraries; switching to the compatibility image and reinstalling…',
    '已切换兼容镜像，正在重新安装…':
      'Compatibility image active; reinstalling…',
    '正在切换到兼容镜像并重启运行时…':
      'Switching to the compatibility image and restarting the runtime…',
    '首次安装 ARM 应用：正在下载兼容镜像（约 1.5GB，只需一次）…':
      'First ARM app: downloading the compatibility image (about 1.5 GB, one time)…',
    '兼容镜像下载失败，请检查网络后重试':
      'Compatibility image download failed; check the network and retry',
    '只有 ARM 库，而当前 Waydroid 容器没有 ARM 转译层。':
      ' ships ARM-only libraries and this Waydroid container has no ARM translation. ',
    '运行一次：': 'Run once: ',
    '安装转译层，然后重装这个应用。':
      ' to install the translation layer, then reinstall this application.',
    '这个应用只有 ARM 库；当前 Waydroid 容器没有 ARM 转译层，游戏会闪退。':
      'This app ships ARM-only libraries; this Waydroid container has no ARM translation, '
      + 'so games crash on launch. ',
    // remaining compatibility retry sentence fragments
    '已切换到 Android 14 兼容镜像并重启运行时，但': 'Switched to the Android 14 compatibility image and restarted the runtime, but ',
    '仍然安装失败（': ' still fails to install (',
    '）。请检查磁盘空间与网络后重试；若一直失败，到「设置 → 诊断与修复」导出诊断报告反馈。':
      '). Check disk space and the network and retry; if it keeps failing, export a '
      + 'diagnostic report from Settings → Diagnostics and Repair.',
    // Punctuation normalisation: full-width forms survive the CJK check but
    // read poorly in an English sentence.
    '（': '(', '）': ')', '：': ': ', '，': ', ', '；': '; ', '。': '.', '「': '"', '」': '"',
    // Glossary used when a whole sentence has no exact translation.
    '自动检测': 'Auto-check', '自动': 'automatic', '运行': 'run', '镜像': 'image',
    '失败': 'failed', '应用': 'app', '文件': 'file', '重启': 'restart', '正在': '',
    '检测': 'check', '下载': 'download', '诊断': 'diagnostics', '没有': 'no', '加速': 'acceleration',
    '修复': 'fix', '模拟': 'emulat', '兼容': 'compatibility',
    '需要': 'requires', '图标': 'icon', '直接': 'directly',
    '提示': 'notice', '显示': 'show', '生效': 'takes effect', '虚拟': 'virtual', '当前': 'current',
    '会自动': 'automatically', '模拟器': 'emulator',
    '软件': 'software', '方式': 'mode', '面板': 'panel', '方向': 'orientation', '内存': 'memory',
    '模式': 'mode', '报告': 'report', '按钮': 'button', '驱动': 'driver', '用户': 'user',
    '快捷方式': 'shortcut', '硬件': 'hardware', '程序': 'program', '声音': 'sound',
    '网络': 'network', '旋转': 'rotation',
    '双击': 'double-click', '检查': 'check', '状态': 'status', '虚拟机': 'virtual machine',
    '本机': 'this machine', '手动': 'manual', '切换': 'switch', '使用': 'use',
    '安卓数据': 'Android data', '首次': 'first', '确认': 'confirm', '商店': 'store',
    '启用': 'enable', '磁盘': 'disk', '保留': 'keep', '关掉': 'turn off', '处理': 'handle',
    '体检': 'health check', '分类': 'category', '一键': 'one-click', '分区': 'partition',
    '已装': 'installed', '日志': 'logs', '重建': 'rebuild', '影响': 'affect', '后台': 'background',
    '内置': 'built-in', '手册': 'manual', '开始': 'start', '清理': 'clean', '支持': 'support',
    '如果': 'if', '或者': 'or', '并且': 'and', '但是': 'but', '因为': 'because', '所以': 'so',
    '可以': 'can', '不能': 'cannot', '不会': 'will not', '这个': 'this', '那个': 'that',
    '点击': 'click', '选择': 'select', '输入': 'input', '输出': 'output', '连接': 'connect',
    '服务': 'service', '端口': 'port', '安装完成': 'installation complete',
    '等待': 'waiting', '准备': 'prepare', '进度': 'progress', '失败原因': 'failure reason',
    '禁用': 'disable', '允许': 'allow', '拒绝': 'deny', '高级': 'advanced',
    '搜索': 'search', '清除数据': 'clear data',
    '性能': 'performance', '资源': 'resources', '占用': 'usage', '优化': 'optimise',
    '省电': 'power saving', '优先级': 'priority', '核心': 'cores', '显卡': 'GPU',
    '画质': 'quality', '分辨率': 'resolution', '密度': 'density', '键盘': 'keyboard',
    '鼠标': 'mouse', '手柄': 'gamepad', '触控': 'touch', '按键': 'key', '映射': 'mapping',
    '预设': 'preset', '自定义': 'custom', '模板': 'template', '应用卡片': 'app card',
    '右键': 'right-click', '左键': 'left-click', '滚轮': 'scroll wheel', '侧键': 'side button',
    '滑动': 'swipe', '拖动': 'drag', '返回': 'back',
    '铺满': 'fill', '比例': 'aspect ratio', '黑边': 'letterboxing', '自动旋转': 'auto-rotate',
    '语言': 'language', '地区': 'region', '日期': 'date', '时间': 'time', '音量': 'volume',
    '字体': 'font', '动画': 'animations', '后台进程': 'background processes', '白名单': 'whitelist',
    '共享': 'shared', '文件夹': 'folder', '权限': 'permissions', '授权': 'grant',
    '发行版': 'release', '通道': 'channel', '源': 'source', '镜像站': 'mirror',
    '官网': 'website', '许可': 'license',
    // Status bar and app grid fragments
    '独立窗口已启用': 'detached window enabled',
    '网络正常': 'Network OK',
    '添加应用': 'Add app',
    '拖入 APK 即可安装': 'Drop an APK to install',
    '个应用': ' apps',
    '下次重启运行时生效': 'Takes effect after the next runtime restart',
    '下次启动安卓运行时生效': 'Applies on the next Android runtime start',
    '下次打开应用生效': 'Applies the next time an app opens',
    '下次打开应用时生效': 'Applies the next time an app opens',
    '下次打开应用会多花十几秒': 'The next app launch takes a few seconds longer',
  };

  // Longest keys first, otherwise a short term can break a longer phrase.
  const TERMS = Object.entries(DICT).sort((a, b) => b[0].length - a[0].length);

  /**
   * Translate a string. Exact dictionary entries win; otherwise glossary terms
   * are substituted longest first, and a partial translation is rejected in
   * favour of the original so a sentence never degrades into a mix.
   */
  function translate(value) {
    const s = String(value == null ? '' : value);
    if (!/[\u4e00-\u9fff]/.test(s)) return s;
    if (DICT[s]) return DICT[s];
    let out = s;
    for (const [zh, en] of TERMS) {
      if (out.includes(zh)) out = out.split(zh).join(en);
    }
    if (/[\u4e00-\u9fff]/.test(out)) return s;
    return out;
  }

  return { DICT, translate, translateText: translate };
}));