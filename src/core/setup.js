'use strict';
/**
 * Backend-aware initialisation.
 *
 * Each runtime backend owns one setup module. The CLI's `apkstart init`
 * dispatches to the module for the selected backend, so adding a backend later
 * only requires adding one entry here plus its setup script.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');

const SETUPS = {
  builtin: {
    label: 'Self-contained Android emulator (QEMU)',
    script: '',
    detail: 'The runtime downloads itself on first launch; no system packages are required.',
  },
  waydroid: {
    label: 'Waydroid container (broad compatibility)',
    script: path.join(ROOT, 'scripts', 'setup-linux.sh'),
    detail: 'Installs Waydroid, prepares the container, authorises adb and configures keyboard-to-touch game controls.',
  },
  atl: {
    label: 'Android Translation Layer (native processes, experimental)',
    script: path.join(ROOT, 'scripts', 'setup-atl.sh'),
    detail: 'Builds ATL from source. Compatible apps start as ordinary Linux processes.',
  },
};

function list() {
  return Object.entries(SETUPS).map(([id, s]) => ({
    id, label: s.label, detail: s.detail,
    available: !s.script || fs.existsSync(s.script),
  }));
}

function which(cmd) {
  const r = spawnSync('sh', ['-c', `command -v ${cmd} || true`], { encoding: 'utf8' });
  return String((r.stdout && r.stdout.toString()) || '').trim();
}

/** Non-destructive status report used by `apkstart init --check`. */
function portableAtl() {
  const base = process.env.XDG_DATA_HOME || path.join(require('os').homedir(), '.local', 'share');
  const bin = path.join(base, 'apkstart', 'runtime', 'atl', 'bin', 'android-translation-layer');
  return fs.existsSync(bin) ? bin : null;
}

/**
 * Whether the libndk ARM translation layer is installed in the Waydroid
 * container. The overlay and the base prop file are world-readable, so this
 * needs no root. Both must be present: libraries without the native-bridge
 * property do nothing, and the property without the libraries keeps the
 * container from booting.
 */
function waydroidArm() {
  if (process.platform !== 'linux') return false;
  const lib = ['/var/lib/waydroid/overlay/system/lib64/libndk_translation.so',
    '/var/lib/waydroid/overlay/system/lib/libndk_translation.so']
    .some((f) => fs.existsSync(f));
  let prop = false;
  try {
    prop = /libndk_translation\.so/.test(fs.readFileSync('/var/lib/waydroid/waydroid_base.prop', 'utf8'));
  } catch (_) { prop = false; }
  return lib && prop;
}

function check() {
  // sudoers drop-ins are root-only; sudo -l reports the effective grants.
  const dir = spawnSync('sudo', ['-n', '-l'], { encoding: 'utf8' });
  const names = String((dir.stdout && dir.stdout.toString()) || '');
  return {
    platform: process.platform,
    waydroid: which('waydroid') || null,
    waydroidArm: waydroidArm(),
    key2touch: which('key2touch') || null,
    atl: which('android-translation-layer') || portableAtl(),
    sudoers: {
      unfreeze: names.includes('lxc-unfreeze'),
      key2touch: names.includes('/usr/bin/key2touch'),
    },
    backends: list(),
  };
}

function run(id, onLog = () => {}, env = {}) {
  const setup = SETUPS[id];
  if (!setup) return { ok: false, error: `No setup module for backend "${id}"` };
  if (!setup.script) {
    onLog(setup.detail);
    return { ok: true, note: setup.detail };
  }
  if (!fs.existsSync(setup.script)) return { ok: false, error: `Setup script missing: ${setup.script}` };
  onLog(`Running ${setup.script}`);
  const r = spawnSync('bash', [setup.script], { stdio: 'inherit', env: { ...process.env, ...env } });
  return { ok: !r.error && r.status === 0, error: r.error ? r.error.message : '' };
}

module.exports = { SETUPS, list, check, run, portableAtl };
