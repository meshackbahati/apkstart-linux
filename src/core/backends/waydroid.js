'use strict';
/**
 * Backend: Waydroid on Linux.
 *
 * Waydroid runs the Android framework in an LXC container on the host kernel.
 * Applications become ordinary Wayland/X11 windows and their /data survives
 * restarts, which is what the QEMU backend cannot provide. This backend uses
 * the bundled adb against Waydroid's local adb bridge, and delegates the
 * application launch to `waydroid app launch` so the window is created by
 * Waydroid rather than by the Android emulator surface.
 *
 * All external commands go through deps.run(cmd, args), which makes the whole
 * class testable on machines without Waydroid installed.
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { Backend, CAPS } = require('./base');
const platform = require('../platform');
const { GameControls } = require('../gamecontrols');

const ADB_PORT = 16384;
const SERIAL = `127.0.0.1:${ADB_PORT}`;
const WATCH_SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'watch-game.sh');

/**
 * Waydroid 1.6.x exposes adb on the container IP rather than on the old local
 * bridge, so prefer the address reported by `waydroid status`.
 */
function detectAddress(run) {
  const status = run('waydroid', ['status'], { timeout: 10000 });
  const text = `${status.stdout || ''}${status.stderr || ''}`;
  const m = /IP address:\s*(\S+)/.exec(text);
  return m ? `${m[1]}:5555` : SERIAL;
}

/** Read the serial that is actually online from adb. */
function detectSerial(run, adbPath) {
  const devices = run(adbPath, ['devices'], { timeout: 10000 });
  const lines = String(devices.stdout || '').split(/\r?\n/).slice(1);
  const online = lines.find((l) => /\s+device$/.test(l.trim()));
  if (online) return online.trim().split(/\s+/)[0];
  return SERIAL;
}

function defaultRun(cmd, args, opts = {}) {
  const { spawnSync } = require('child_process');
  const path = require('path');
  const os = require('os');
  // AdbClient talks to ApkStart's isolated server on 5044 and pins the adb
  // vendor key. The backend must use the same environment, otherwise the
  // device is connected on 5037 but invisible to every client call.
  const env = { ...process.env, ANDROID_ADB_SERVER_PORT: process.env.ANDROID_ADB_SERVER_PORT || '5044' };
  if (!env.ADB_VENDOR_KEYS) {
    const keyDir = path.join(env.USERPROFILE || env.HOME || os.homedir(), '.android');
    env.ADB_VENDOR_KEYS = keyDir;
  }
  const r = spawnSync(cmd, args, {
    encoding: 'utf8', timeout: opts.timeout || 15000, stdio: ['ignore', 'pipe', 'pipe'], env,
  });
  return {
    ok: !r.error && r.status === 0,
    stdout: String((r.stdout && r.stdout.toString()) || ''),
    stderr: String((r.stderr && r.stderr.toString()) || ''),
  };
}

class WaydroidBackend extends Backend {
  static get id() { return 'waydroid'; }

  static get label() { return 'Waydroid (Linux container)'; }

  static get summary() {
    return 'Runs Android in a shared-kernel container. Applications open as native desktop windows '
      + 'and their data survives restarts. Requires Waydroid, binder and a Wayland session.';
  }

  static get embedCapable() { return false; }

  constructor(appRoot, deps = {}) {
    super(appRoot, deps);
    this.run = typeof deps.run === 'function' ? deps.run : defaultRun;
    this._startedByUs = false;
    this.adbPath = deps.adbPath || '';
    this.serial = SERIAL;
    this.network = null;
    this.volume = null;
    this.controls = deps.gameControls || new GameControls();
  }

  get caps() { return new Set([CAPS.shutdown]); }

  running() { return this._running === true; }

  async probe() {
    if (!platform.isLinux()) return { ok: true, found: false, detail: 'Waydroid requires Linux' };
    const r = this.run('sh', ['-c', 'command -v waydroid || true']);
    const found = !!r.stdout.trim();
    return { ok: true, found, path: r.stdout.trim(), detail: found ? 'waydroid found on PATH' : 'waydroid not installed' };
  }

  async check() {
    const probe = await this.probe();
    if (!probe.found) return { ok: false, reason: 'Waydroid is not installed' };
    const status = this.run('waydroid', ['status']);
    const text = `${status.stdout}${status.stderr}`;
    if (!/RUNNING/i.test(text)) {
      return { ok: false, reason: 'Waydroid container is not running', needs: 'session' };
    }
    return { ok: true, status: text.trim() };
  }

  async resolveAdb() { return this.adbPath || ''; }

  /**
   * Waydroid freezes an idle container to save CPU. A frozen container ignores
   * adb, so installs and launches hang until it is unfrozen. The setup script
   * grants passwordless access to this single lxc command; when that grant is
   * absent, opening the launcher also thaws the container.
   */
  async _unfreezeIfNeeded(onLog) {
    const st = this.run('waydroid', ['status'], { timeout: 10000 });
    const text = `${st.stdout || ''}${st.stderr || ''}`;
    if (!/Container:\s*FROZEN/i.test(text)) return;
    onLog('Android container is frozen; waking it up');
    const unfreeze = this.run('sudo', ['-n', 'lxc-unfreeze', '-P', '/var/lib/waydroid/lxc', '-n', 'waydroid'], { timeout: 15000 });
    if (!unfreeze.ok) this.run('waydroid', ['app', 'launch', 'com.android.launcher3'], { timeout: 15000 });
  }

  /**
   * Probe in-guest connectivity through adb. A container whose networking is
   * broken on the host side (forwarding disabled, missing NAT rules for
   * waydroid0, a dead waydroid-container service) still launches applications
   * normally, and the only symptom the user sees is every application
   * reporting that it is offline, which is why the probe runs on every ensure.
   */
  async checkNetwork(onLog = () => {}) {
    if (!this.adbPath || !this._running) return { ok: true, skipped: true };
    const ping = (host) => {
      const r = this.run(this.adbPath, ['-s', this.serial, 'shell', `ping -c 1 -W 3 ${host}`], { timeout: 12000 });
      const m = /(\d+)\s+packets transmitted,\s+(\d+)\s+received/.exec(String(r.stdout || ''));
      if (m) return Number(m[2]) >= 1;
      return !!r.ok && !/unknown|not found|error/i.test(String(r.stderr || ''));
    };
    const routed = ping('8.8.8.8');
    if (!routed) {
      const detail = 'The Android container has no internet access. '
        + 'Fix it on the host with: sudo systemctl restart waydroid-container, '
        + 'then start a session again; if it stays offline, check that '
        + 'net.ipv4.ip_forward=1 and that the firewall forwards waydroid0.';
      onLog(detail);
      this.network = { ok: false, detail };
      return this.network;
    }
    const resolved = ping('cloudflare.com');
    if (!resolved) {
      const detail = 'The Android container reaches the internet but DNS name '
        + 'resolution fails inside it. Restart the host service with '
        + 'sudo systemctl restart waydroid-container.';
      onLog(detail);
      this.network = { ok: false, dns: false, detail };
      return this.network;
    }
    this.network = { ok: true };
    return this.network;
  }

  /**
   * Align the guest's media stream to its maximum, so that the laptop's volume
   * keys are the single loudness control. The container ships with its media
   * volume at a fraction of maximum, which multiplies the host output down
   * (observed at 5 of 15 on a real install) and is heard as "Android is too
   * quiet and does not follow the laptop volume".
   */
  async alignVolume(onLog = () => {}) {
    if (!this.adbPath || !this._running) return { ok: true, skipped: true };
    const out = this.run(this.adbPath, ['-s', this.serial, 'shell', 'dumpsys audio'], { timeout: 10000 });
    const text = String(out.stdout || '');
    const section = /- STREAM_MUSIC:[\s\S]*?Max:\s*(\d+)[\s\S]*?streamVolume:(\d+)/.exec(text);
    if (!section) return { ok: true, skipped: true };
    const max = Number(section[1]);
    const current = Number(section[2]);
    if (!(max > 0) || current >= max) {
      this.volume = { max, current: Math.max(current, max) };
      return { ok: true, max, current, aligned: true };
    }
    this.run(this.adbPath,
      ['-s', this.serial, 'shell', `cmd media_session volume --stream 3 --set ${max}`],
      { timeout: 10000 });
    onLog(`Android media volume was ${current}/${max}; raised to ${max}/${max} `
      + 'so the laptop volume controls loudness');
    this.volume = { max, current: max, raised: true };
    return this.volume;
  }

  async ensure({ onLog = () => {} } = {}) {
    await this._unfreezeIfNeeded(onLog);
    const check = await this.check();
    if (!check.ok) {
      if (check.needs === 'session') {
        onLog('Starting the Waydroid session…');
        const started = this.run('waydroid', ['session', 'start'], { timeout: 60000 });
        if (!started.ok && !/already running/i.test(`${started.stdout}${started.stderr}`)) {
          return { ok: false, error: `waydroid session start failed: ${started.stderr.trim()}` };
        }
        this._startedByUs = true;
      } else {
        return { ok: false, error: check.reason };
      }
    }
    const adbPath = this.adbPath || this._findAdb();
    if (!adbPath) return { ok: false, error: 'adb not found' };
    // `waydroid adb connect` uses the host's default adb port; ApkStart uses
    // its isolated port, so always connect with our own adb as well.
    this.run('waydroid', ['adb', 'connect'], { timeout: 20000 });
    const address = detectAddress(this.run);
    let connected = this.run(adbPath, ['connect', address]);
    let text = `${connected.stdout}${connected.stderr}`;
    if (!/connected|already connected/i.test(text)) {
      connected = this.run(adbPath, ['connect', SERIAL]);
      text = `${connected.stdout}${connected.stderr}`;
    }
    if (!/connected|already connected/i.test(text)) {
      // A frozen or wedged container ignores its address entirely ("No route
      // to host"), and the only visible symptom is every application refusing
      // to open. Name the state and its fix instead of a raw connect error.
      const unreachable = /no route to host|unreachable|timed?\s?out|connection refused/i.test(text);
      const hint = unreachable
        ? '. The Android container is frozen or wedged. Start the launcher once '
          + '(waydroid app launch com.android.launcher3); if it stays unreachable, '
          + 'run: sudo systemctl restart waydroid-container, then start the session again'
        : '';
      return { ok: false, error: `adb connect failed: ${text.trim()}${hint}`, needs: 'session' };
    }
    const serial = detectSerial(this.run, adbPath);
    this.adbPath = adbPath;
    this._running = true;
    this.serial = serial;
    // Sound must follow the laptop: raise the guest media stream to maximum
    // before anything else, so a launch never plays at a fraction of the
    // host's volume.
    await this.alignVolume(onLog).catch(() => {});
    const network = await this.checkNetwork(onLog);
    return { ok: true, serial, adbPath, reused: true, engine: 'waydroid', network, volume: this.volume };
  }

  _findAdb() {
    // Prefer the adb that ApkStart provisioned; a system adb may not share the
    // same server state or adb keys, which leaves the device "unauthorized".
    const { existsSync } = require('fs');
    const path = require('path');
    const store = this.deps.store;
    const settings = store && typeof store.getSettings === 'function' ? store.getSettings() : {};
    const runtime = this.deps.runtime;
    let provisioned = '';
    try { provisioned = runtime && runtime.provisioner ? runtime.provisioner.paths().adbExe : ''; } catch (_) { /* ignore */ }
    const candidates = [
      settings.adbPath,
      provisioned,
      path.join(this.appRoot || '', 'runtime', 'platform-tools', platform.bin('adb')),
      path.join(this.appRoot || '', 'tools', 'platform-tools', platform.bin('adb')),
      '/usr/bin/adb',
    ];
    return candidates.find((c) => c && existsSync(c)) || '';
  }

  async windowTargets() { return []; }

  async windowReady() { return { ok: true, reason: 'Waydroid creates the application window itself' }; }

  async hideWindow() { return null; }

  /**
   * Whether the running container can execute ARM code, which the x86_64
   * Waydroid image cannot do on its own: it needs the libndk_translation
   * native bridge (installed by `apkstart init --backend waydroid --arm`).
   * Returns null when the container is not reachable through adb.
   */
  hasArmTranslation() {
    if (!this.adbPath || !this._running) return null;
    const r = this.run(this.adbPath, ['-s', this.serial, 'shell', 'getprop ro.product.cpu.abilist'], { timeout: 8000 });
    return /arm/i.test(String(r.stdout || ''));
  }

  /** Launch an application as a native Waydroid window. */
  async launchApp(pkg) {
    if (!/^[A-Za-z][\w.]*$/.test(String(pkg || ''))) return { ok: false, error: 'invalid package' };
    const app = this.deps.store && this.deps.store.getApp ? this.deps.store.getApp(pkg) : null;
    // ARM-only games on a container without the native bridge crash the instant
    // Unity loads libmain.so, in a loop the user can only see as "the game will
    // not open". Say it once, with the fix, instead of letting it die silently.
    const armOnly = !!(app && Array.isArray(app.abis) && app.abis.length
      && !app.abis.some((a) => /x86/i.test(a)));
    if (armOnly && this.hasArmTranslation() === false) {
      return {
        ok: false,
        error: 'This application ships ARM-only native libraries and this Waydroid container '
          + 'has no ARM translation, so it cannot run. Install it once with: '
          + 'apkstart init --backend waydroid --arm',
      };
    }
    const child = spawn('waydroid', ['app', 'launch', pkg], {
      stdio: 'ignore', detached: true, env: process.env,
    });
    child.on('error', () => {});
    child.unref();
    // Only applications explicitly marked as touch-controlled get key capture.
    const settings = this.deps.store && this.deps.store.getSettings ? this.deps.store.getSettings() : null;
    const wanted = app ? app.touchControls === true : false;
    const globalWanted = !!(settings && settings.input && settings.input.touchControls);
    if (wanted && globalWanted) {
      await this.controls.enable().catch(() => {});
    }
    // The CLI exits immediately after launch, so a detached watcher releases
    // key capture when the game process ends.
    if (this.adbPath && fs.existsSync(WATCH_SCRIPT)) {
      const watcher = spawn('bash', [WATCH_SCRIPT, pkg, this.adbPath, this.serial], {
        stdio: 'ignore', detached: true, env: process.env,
      });
      watcher.on('error', () => {});
      watcher.unref();
    }
    return { ok: true, launched: true };
  }

  async stopApp(pkg) {
    await this.controls.disable().catch(() => {});
    return { ok: true };
  }

  /** Turn touch mapping off even when the game exits without a stop call. */
  async syncControls(runningPackages) {
    const alive = (runningPackages || []).filter((p) => !/launcher|systemui|settings|inputmethod|pinyin/i.test(p));
    if (!alive.length) await this.controls.disable().catch(() => {});
  }

  async stop() {
    await this.controls.disable().catch(() => {});
    if (!this._running && !this._startedByUs) return { ok: true, note: 'Waydroid was not started by ApkStart' };
    // Idle shutdown exists to release the roughly 0.9 GB that the Android
    // container keeps resident, so stop the session even when the user
    // started it. Application data lives in /data and is preserved.
    const r = this.run('waydroid', ['session', 'stop'], { timeout: 30000 });
    if (this.adbPath) this.run(this.adbPath, ['disconnect', this.serial], { timeout: 10000 });
    this._startedByUs = false;
    this._running = false;
    return { ok: r.ok, error: r.ok ? '' : r.stderr.trim() };
  }

  usage() { return { total: 0, items: [{ label: 'Waydroid container', size: 0 }] }; }

  diagnose() {
    return {
      backend: this.id, serial: this.serial, adbPath: this.adbPath,
      startedByUs: this._startedByUs, network: this.network || null,
      armTranslation: this.hasArmTranslation(), volume: this.volume || null,
    };
  }
}

module.exports = { WaydroidBackend, ADB_PORT, SERIAL };
