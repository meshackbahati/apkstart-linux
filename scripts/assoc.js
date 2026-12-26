#!/usr/bin/env node
'use strict';
/**
 * .apk 关联命令行开关（无需启动界面）
 *   node scripts/assoc.js on   → 注册双击 APK 安装
 *   node scripts/assoc.js off  → 取消关联
 */
const path = require('path');
const fs = require('fs');
const { registerAssociation, unregisterAssociation } = require('../src/core/assoc');

const action = process.argv[2] || 'on';
const isDev = !process.env.APKSTART_PACKAGED;
// The dev-mode launcher is the Electron binary itself; its name is platform
// specific, and the Windows name silently produces a dead .desktop Exec on
// Linux, which is exactly the "clicking an APK does nothing" symptom.
const electronName = process.platform === 'win32' ? 'electron.exe' : 'electron';
const exe = isDev
  ? path.join(__dirname, '..', 'node_modules', 'electron', 'dist', electronName)
  : process.execPath;
const appDir = path.join(__dirname, '..');

if (action === 'on') {
  if (!fs.existsSync(exe)) {
    console.error(`Electron not found at ${exe}. Run npm install first.`);
    process.exit(1);
  }
  // GTK and KDE ignore .ico icons in .desktop files; Linux needs a PNG.
  const iconCandidates = process.platform === 'linux'
    ? ['src/ui/assets/logo.png', 'build/store-assets/Square150x150Logo.png']
    : ['build/apkstart.ico'];
  const iconPath = iconCandidates
    .map((p) => path.join(__dirname, '..', p))
    .find((p) => fs.existsSync(p));
  const r = registerAssociation(exe, iconPath, isDev ? `"${appDir}"` : undefined);
  console.log('已注册 .apk 关联：', r.progId);
  console.log('现在在资源管理器中双击 .apk 即可安装到 ApkStart。');
} else if (action === 'off') {
  unregisterAssociation();
  console.log('已取消 .apk 关联。');
} else {
  console.log('用法：node scripts/assoc.js [on|off]');
  process.exit(1);
}
