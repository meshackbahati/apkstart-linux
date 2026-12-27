#!/usr/bin/env node
'use strict';
/**
 * Command line front door for ApkStart.
 *
 * The Electron window remains the graphical interface, but installing and
 * launching applications must not require a mouse. These commands use the same
 * core modules as the GUI, so settings, app records and the selected runtime
 * backend are shared between the two interfaces.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const store = require(path.join(ROOT, 'src/core/store'));
const { Runtime } = require(path.join(ROOT, 'src/core/engine'));
const { Installer } = require(path.join(ROOT, 'src/core/installer'));
const { parseApk } = require(path.join(ROOT, 'src/core/apk'));
const setup = require(path.join(ROOT, 'src/core/setup'));
// Core modules report progress and errors in Simplified Chinese; the shared
// table renders them in English so command line output matches the GUI.
const { translate } = require(path.join(ROOT, 'src/core/strings'));

/** Append one line to the CLI log so a click-launched install is never silent. */
function logCli(line) {
  try {
    const { append } = require(path.join(ROOT, 'src/core/logfile'));
    append(path.join(store.DATA_DIR, 'logs', 'cli.log'), `${new Date().toISOString()} ${line}`, 512);
  } catch (_) { /* logging must never break the install */ }
}

/**
 * Desktop notification for installs launched from a file manager, where there
 * is no terminal and stdout is discarded. A no-op when a terminal is attached.
 */
function desktopNotify(title, body) {
  if (process.stdout.isTTY) return;
  try {
    const { spawnSync } = require('child_process');
    spawnSync('notify-send', ['-a', 'ApkStart', title, body], { timeout: 5000, stdio: 'ignore' });
  } catch (_) { /* notify-send is optional */ }
}

/**
 * A file-manager click is identified positively, not by the absence of a TTY:
 * captured shells (CI, scripts, capture wrappers) also have pipe stdio, and
 * silently handing those to a detached GUI would report success before the
 * install ran. Desktop environments set DESKTOP_STARTUP_ID or, on Wayland,
 * XDG_ACTIVATION_TOKEN when launching the handler, so only those delegate.
 */
function launchedFromDesktop() {
  return !!(process.env.DESKTOP_STARTUP_ID || process.env.XDG_ACTIVATION_TOKEN);
}
function delegateToGui(files) {
  return new Promise((resolve) => {
    const electron = path.join(ROOT, 'node_modules', 'electron', 'dist',
      process.platform === 'win32' ? 'electron.exe' : 'electron');
    if (!fs.existsSync(electron)) { resolve(false); return; }
    try {
      const { spawn } = require('child_process');
      const child = spawn(electron, [ROOT, ...files], { detached: true, stdio: 'ignore', env: process.env });
      child.on('error', () => resolve(false));
      child.on('spawn', () => { child.unref(); resolve(true); });
    } catch (_) { resolve(false); }
  });
}

function context() {
  const desktop = process.env.XDG_DESKTOP_DIR
    || (process.platform === 'win32' ? path.join(os.homedir(), 'Desktop') : path.join(os.homedir(), 'Desktop'));
  return {
    launcherTarget: process.execPath,
    launcherArgs: `"${__filename}"`,
    cwd: ROOT,
    isDev: false,
    desktopDir: desktop,
    startMenuDir: process.platform === 'linux'
      ? path.join(os.homedir(), '.local', 'share', 'applications') : '',
  };
}

function make() {
  const runtime = new Runtime(ROOT);
  return { runtime, installer: new Installer(runtime, context()) };
}

function findApp(name) {
  const key = String(name || '').toLowerCase();
  const apps = store.getApps();
  const app = apps.find((a) => a.package === name)
    || apps.find((a) => String(a.label || '').toLowerCase() === key)
    || apps.find((a) => String(a.label || '').toLowerCase().includes(key))
    || apps.find((a) => String(a.package || '').toLowerCase().includes(key)) || null;
  if (app) return app;
  // A raw package name works even when the application was installed inside the
  // container and never adopted: management must reach everything installed.
  if (/^[a-zA-Z][\w]*(\.[\w]+)+$/.test(String(name || ''))) {
    return { package: name, label: name, adopted: true };
  }
  return null;
}

const HELP = `ApkStart - run Android applications on the Linux desktop

Usage:
  apkstart --install <file.apk> [...]   install one or more APK files
                                        (--force installs even if ATL reports it cannot run)
  apkstart --version                    print the version
  apkstart --list                       list installed applications
  apkstart sync                         adopt apps installed inside the
                                        container (stores like Uptodown):
                                        record, desktop launcher, manage
  apkstart info <file.apk>              offline summary: package, version,
                                        ABIs, ARM-only, signature
  apkstart logs <app>                   stream the app's logcat (crashes
                                        become readable without adb)
  apkstart --game <app>                 launch a game with the universal controller
  apkstart <app>                        launch by name or package
  apkstart --launch <app>               same as above
  apkstart --stop <app>                 stop a running application
  apkstart --uninstall <app>            remove an application, its data and its launchers
  apkstart --backend <builtin|waydroid|atl> select the runtime backend
  apkstart init [--backend <id>] [--gapps] [--arm] [--bluetooth]
                                        install and configure that backend;
                                        --gapps (waydroid) installs the Google
                                        Play services system image; --arm
                                        installs ARM translation so ARM-only
                                        games run on the x86_64 container;
                                        --bluetooth passes a USB Bluetooth
                                        dongle to the container so apps get a
                                        real Bluetooth controller
  apkstart init --check                 report what is installed
  apkstart install                      install apkstart globally and initialise
  apkstart --start-runtime              start the selected runtime now
  apkstart --controls on|off|status|edit  manage keyboard-to-touch game mapping
  apkstart --stop-runtime               stop the runtime and free its memory
  apkstart verify <file.apk> [--cert SHA256]  verify an APK's v2 signature
  apkstart atl-check <file.apk> [--json]      check offline whether an APK can run on ATL
  apkstart --gui                        open the graphical interface
  apkstart --help                       show this message

Examples:
  apkstart --install ~/Downloads/fdroid.apk
  apkstart f-droid
  apkstart org.fdroid.fdroid
`;

async function install(argv) {
  const force = argv.includes('--force');
  const files = argv.filter((a) => a !== '--force');
  if (!files.length) throw new Error('--install needs at least one APK path');
  const resolved = files.map((raw) => path.resolve(raw.replace(/^~/, os.homedir())));
  for (const file of resolved) {
    if (!fs.existsSync(file)) throw new Error(`APK not found: ${file}`);
  }
  // A file-manager click has no terminal: stdout and stderr are discarded, so
  // a 30-90 second install or any failure looks like "nothing happens". Give
  // the job to the GUI (window, progress, error toasts); captured shells and
  // terminals stay headless with real output and a real exit code.
  if (launchedFromDesktop()) {
    logCli(`install (click) ${resolved.map((f) => path.basename(f)).join(' ')}`);
    if (await delegateToGui(resolved)) return undefined;
    logCli('GUI unavailable; running headless install');
  }
  const { installer } = make();
  for (const file of resolved) {
    process.stdout.write(`Installing ${path.basename(file)}\n`);
    // eslint-disable-next-line no-await-in-loop
    const meta = parseApk(file);
    try {
      // eslint-disable-next-line no-await-in-loop
      await installer.install(file, (p) => {
        if (p && p.message) process.stdout.write(`  ${translate(p.message)}\n`);
      }, { force });
      process.stdout.write(`Installed ${meta.package}\n`);
      desktopNotify('APK installed', `${meta.label || meta.package} is ready`);
    } catch (e) {
      logCli(`install failed: ${e && e.message}`);
      desktopNotify('APK install failed', translate(String((e && e.message) || e)).slice(0, 120));
      throw e;
    }
  }
  return undefined;
}

async function launch(name) {
  const app = findApp(name);
  if (!app) throw new Error(`Application not installed: ${name}. Run "apkstart --list".`);
  const { installer } = make();
  process.stdout.write(`Launching ${app.label || app.package}\n`);
  await installer.launch(app.package, {
    onLog: (m) => process.stdout.write(`  ${translate(m)}\n`),
  });
}

async function game(name) {
  const app = findApp(name);
  if (!app) throw new Error(`Application not installed: ${name}. Run "apkstart --list".`);
  store.upsertApp({ package: app.package, touchControls: true });
  store.saveSettings({ input: { touchControls: true } });
  const { GameControls } = require(path.join(ROOT, 'src/core/gamecontrols'));
  const c = new GameControls();
  await c.enable().catch(() => {});
  process.stdout.write(`Launching ${app.label || app.package} with universal controller\n`);
  await launch(app.package);
}

async function stop(name) {
  const app = findApp(name);
  if (!app) throw new Error(`Application not installed: ${name}`);
  const { runtime } = make();
  const rt = await runtime.ensure();
  if (!rt.ok) throw new Error(rt.error || 'runtime unavailable');
  await rt.client.forceStop(app.package);
  if (runtime.backend && typeof runtime.backend.stopApp === 'function') await runtime.backend.stopApp(app.package);
  process.stdout.write(`Stopped ${app.package}\n`);
}

async function uninstall(name) {
  const app = findApp(name);
  if (!app) throw new Error(`Application not installed: ${name}`);
  const { installer } = make();
  await installer.uninstall(app.package);
  process.stdout.write(`Uninstalled ${app.label || app.package} (${app.package})\n`);
}

/**
 * Adopt applications installed inside the container (for example from the
 * Uptodown or F-Droid stores running in Android) so they appear in the list,
 * get desktop launchers and become stoppable and removable.
 */
async function sync() {
  const { installer } = make();
  const r = await installer.adoptContainerApps((m) => process.stdout.write(`  ${m}\n`));
  if (!r.ok) throw new Error(r.error || 'sync failed');
  process.stdout.write(`${r.adopted.length} adopted, ${r.skipped.length} skipped\n`);
  for (const a of r.adopted) process.stdout.write(`  ${a.package}\t${a.label}\n`);
  return undefined;
}

/** Offline APK summary for developers: one command before installing anything. */
async function info(file) {
  const target = path.resolve(String(file).replace(/^~/, os.homedir()));
  if (!fs.existsSync(target)) throw new Error(`APK not found: ${target}`);
  const meta = parseApk(target);
  const armOnly = !!(meta.abis && meta.abis.length && !meta.abis.some((a) => /x86/i.test(a)));
  const lines = [
    `package:      ${meta.package}`,
    `label:        ${meta.label}`,
    `version:      ${meta.versionName} (${meta.versionCode})`,
    `minSdk:       ${meta.minSdk || 'unspecified'}`,
    `abis:         ${(meta.abis || []).join(', ') || 'none (pure Java/Kotlin)'}`,
    `size:         ${(meta.sizeBytes / 1048576).toFixed(1)} MB`,
    `orientation:  ${meta.orientation || 'unspecified'}`,
    `activity:     ${meta.launchActivity || '(resolved at install time)'}`,
    `arm-only:     ${armOnly ? 'yes - needs ARM translation on Waydroid (apkstart init --backend waydroid --arm)' : 'no'}`,
  ];
  try {
    const { readSigner, verifyV2 } = require(path.join(ROOT, 'src/core/apksig'));
    const signer = readSigner(target);
    const v = verifyV2(target, null);
    lines.push(`signature:    ${v.ok ? 'v2 valid' : `v2 invalid (${v.reason})`}${signer ? ` · signer ${signer.certSha256.slice(0, 16)}…` : ''}`);
  } catch (_) { /* signature summary is optional */ }
  process.stdout.write(`${lines.join('\n')}\n`);
  return undefined;
}

/** Stream the application's logcat, so a crash is readable without knowing adb. */
async function logs(name) {
  const app = findApp(name);
  if (!app) throw new Error(`Application not installed: ${name}`);
  const { runtime } = make();
  const rt = await runtime.ensure();
  if (!rt.ok) throw new Error(rt.error || 'runtime unavailable');
  const pid = String(await rt.client.shell(`pidof ${app.package}`).catch(() => '')).trim();
  const args = ['-s', rt.serial || '', 'logcat', '-v', 'time'];
  if (pid) args.push('--pid', pid);
  const { spawn } = require('child_process');
  const adb = runtime.adbPath();
  const child = spawn(adb, args.filter(Boolean), { stdio: 'inherit' });
  const stop = () => { try { child.kill('SIGINT'); } catch (_) { /* already gone */ } };
  process.on('SIGINT', stop);
  process.on('exit', stop);
  await new Promise((resolve) => { child.on('exit', resolve); child.on('error', () => resolve()); });
  if (!pid) process.stdout.write('(the application is not running; showing the whole log)\n');
  return undefined;
}

function list() {
  const apps = store.getApps();
  if (!apps.length) {
    process.stdout.write('No applications installed. Use: apkstart --install <file.apk>\n');
    return;
  }
  for (const a of apps) {
    process.stdout.write(`${a.package}\t${a.label || ''}\t${a.versionName || ''}\n`);
  }
}

function backend(id) {
  if (['builtin', 'waydroid', 'atl'].indexOf(id) < 0) throw new Error('Backend must be builtin, waydroid or atl');
  store.saveSettings({ runtime: { backend: id } });
  process.stdout.write(`Runtime backend: ${id}\n`);
}

function init(args) {
  if (args.includes('--check')) {
    process.stdout.write(`${JSON.stringify(setup.check(), null, 2)}\n`);
    return undefined;
  }
  const at = args.indexOf('--backend');
  const wanted = at >= 0 ? args[at + 1] : null;
  const backend = wanted || (store.getSettings().runtime || {}).backend
    || (process.platform === 'linux' ? 'waydroid' : 'builtin');
  // --gapps selects the Google Play services system image for the Waydroid
  // backend. It is forwarded to setup-linux.sh through the environment, so the
  // flag works through `apkstart init` exactly like WAYDROID_GAPPS=1.
  const env = {};
  if (args.includes('--gapps')) {
    if (backend !== 'waydroid') throw new Error('--gapps applies to the waydroid backend only');
    env.WAYDROID_GAPPS = '1';
  }
  // --arm installs the ARM translation layer (libndk) into the Waydroid
  // container, without which ARM-only games crash on launch.
  if (args.includes('--arm')) {
    if (backend !== 'waydroid') throw new Error('--arm applies to the waydroid backend only');
    env.WAYDROID_ARM = '1';
  }
  // --bluetooth passes a USB Bluetooth dongle into the Waydroid container,
  // which is the only way Android applications get a Bluetooth controller:
  // the host's internal adapter cannot be shared with the container.
  if (args.includes('--bluetooth')) {
    if (backend !== 'waydroid') throw new Error('--bluetooth applies to the waydroid backend only');
    env.WAYDROID_BT = '1';
  }
  const extras = [
    env.WAYDROID_GAPPS ? 'Google Play services' : '',
    env.WAYDROID_ARM ? 'ARM translation' : '',
    env.WAYDROID_BT ? 'Bluetooth passthrough' : '',
  ].filter(Boolean).join(' + ');
  process.stdout.write(`Initialising backend: ${backend}${extras ? ` (${extras})` : ''}\n`);
  const r = setup.run(backend, (m) => process.stdout.write(`${m}\n`), env);
  if (!r.ok) throw new Error(r.error || 'setup failed');
  return undefined;
}

function globalInstall() {
  const script = path.join(ROOT, 'scripts', 'install.sh');
  const r = spawnSync('bash', [script], { stdio: 'inherit', env: process.env });
  if (r.error || r.status !== 0) throw new Error((r.error && r.error.message) || 'global install failed');
  return undefined;
}

async function controls(action) {
  const { GameControls } = require(path.join(ROOT, 'src/core/gamecontrols'));
  const c = new GameControls();
  const target = process.argv[process.argv.indexOf('--controls') + 2];
  if (action === 'on') {
    if (target) store.upsertApp({ package: target, touchControls: true });
    const r = await c.enable();
    process.stdout.write(r.ok ? 'Game controls on\n' : `Could not enable controls: ${r.error}\n`);
    if (!r.ok) process.exitCode = 1;
    return;
  }
  if (action === 'off') {
    if (target) store.upsertApp({ package: target, touchControls: false });
    await c.disable();
    process.stdout.write('Game controls off\n');
    return;
  }
  if (action === 'edit') {
    const r = await c._ensureDaemon();
    if (!r) throw new Error('key2touch daemon did not start');
    c._call(['edit']);
    process.stdout.write('Controller settings opened\n');
    return;
  }
  if (action === 'status' || !action) {
    process.stdout.write(`${JSON.stringify(await c.status())}\n`);
    return;
  }
  throw new Error('Use on, off or status');
}

function gui() {
  const { spawn } = require('child_process');
  const electron = path.join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'electron.cmd' : 'electron');
  const child = spawn(electron, [ROOT], { detached: true, stdio: 'ignore', env: process.env });
  child.unref();
  process.stdout.write('ApkStart window opened\n');
}

(async () => {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  if (!cmd || cmd === '--help' || cmd === '-h') { process.stdout.write(HELP); return; }
  if (cmd === '--version' || cmd === '-V') {
    process.stdout.write(`${require(path.join(ROOT, 'package.json')).version}\n`);
    return undefined;
  }
  if (cmd === '--install') return install(argv.slice(1));
  if (cmd === '--list') return list();
  if (cmd === '--launch') {
    if (!argv[1]) throw new Error('--launch needs an application name');
    return launch(argv[1]);
  }
  if (cmd === '--uninstall') {
    if (!argv[1]) throw new Error('--uninstall needs an application name');
    return uninstall(argv[1]);
  }
  if (cmd === '--stop') {
    if (!argv[1]) throw new Error('--stop needs an application name');
    return stop(argv[1]);
  }
  if (cmd === '--backend') {
    if (!argv[1]) throw new Error('--backend needs builtin or waydroid');
    return backend(argv[1]);
  }
  if (cmd === '--start-runtime') {
    const { runtime } = make();
    const rt = await runtime.ensure();
    if (!rt.ok) throw new Error(rt.error || 'runtime unavailable');
    process.stdout.write(`Runtime ready (${rt.backend || rt.engine})\n`);
    return undefined;
  }
  if (cmd === '--stop-runtime') {
    const { runtime } = make();
    const ok = await runtime.stop();
    process.stdout.write(ok ? 'Runtime stopped\n' : 'Runtime was not running\n');
    return undefined;
  }
  if (cmd === 'verify') {
    const file = argv[1] && path.resolve(argv[1].replace(/^~/, os.homedir()));
    if (!file || !fs.existsSync(file)) throw new Error('verify needs an existing APK path');
    const { readSigner, verifyV2 } = require(path.join(ROOT, 'src/core/apksig'));
    const at = argv.indexOf('--cert');
    const expected = at >= 0 ? argv[at + 1] : null;
    const signer = readSigner(file);
    const result = verifyV2(file, expected);
    process.stdout.write(`${path.basename(file)}: ${result.ok ? 'signature valid' : `signature invalid (${result.reason})`}\n`);
    if (signer) process.stdout.write(`signer ${signer.scheme}: ${signer.certSha256}\n`);
    if (!result.ok) process.exitCode = 1;
    return undefined;
  }
  if (cmd === 'atl-check') {
    const files = argv.slice(1).filter((a) => a !== '--json');
    if (!files.length) throw new Error('atl-check needs one or more APK paths');
    const atlcompat = require(path.join(ROOT, 'src/core/atlcompat'));
    const results = files.map((f) => atlcompat.checkApk(path.resolve(f.replace(/^~/, os.homedir()))));
    if (argv.includes('--json')) {
      process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
    } else {
      for (const r of results) process.stdout.write(`${path.basename(r.file)}\n${atlcompat.describe(r)}\n\n`);
    }
    if (results.some((r) => r.verdict === 'blocked' || r.verdict === 'unknown')) process.exitCode = 1;
    return undefined;
  }
  if (cmd === 'init') return init(argv.slice(1));
  if (cmd === 'install') return globalInstall();
  if (cmd === 'sync') return sync();
  if (cmd === 'info') {
    if (!argv[1]) throw new Error('info needs an APK path');
    return info(argv[1]);
  }
  if (cmd === 'logs') {
    if (!argv[1]) throw new Error('logs needs an application name');
    return logs(argv[1]);
  }
  if (cmd === '--game') {
    if (!argv[1]) throw new Error('--game needs an application name');
    return game(argv[1]);
  }
  if (cmd === '--controls') return controls(argv[1]);
  if (cmd === '--gui') return gui();
  if (cmd.startsWith('--')) throw new Error(`Unknown option: ${cmd}`);
  return launch(cmd);
})().catch((e) => {
  process.stderr.write(`error: ${translate(e && e.message ? e.message : e)}\n`);
  process.exitCode = 1;
});
