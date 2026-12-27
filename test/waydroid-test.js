'use strict';
/**
 * Waydroid backend tests with an injected command runner. No Waydroid required.
 * Run: node test/waydroid-test.js
 */
const assert = require('assert/strict');
const { WaydroidBackend, SERIAL } = require('../src/core/backends/waydroid');
const backends = require('../src/core/backends');

let passed = 0;
let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.error(`  ✗ ${name}\n    ${e.message}`); }
}

function makeBackend(overrides = {}) {
  const calls = [];
  const replies = Object.assign({
    'command -v waydroid': { ok: true, stdout: '/usr/bin/waydroid\n', stderr: '' },
    'waydroid status': { ok: true, stdout: 'State: RUNNING\n', stderr: '' },
    'waydroid adb connect': { ok: true, stdout: 'Established ADB connection\n', stderr: '' },
    'adb connect': { ok: true, stdout: `connected to ${SERIAL}\n`, stderr: '' },
    'adb devices': { ok: true, stdout: `List of devices attached\n192.168.240.112:5555\tdevice\n`, stderr: '' },
  }, overrides.replies || {});
  const run = (cmd, args = [], opts = {}) => {
    calls.push([cmd, ...args].join(' '));
    const key = Object.keys(replies).find((k) => [cmd, ...args].join(' ').includes(k));
    return key ? replies[key] : { ok: true, stdout: '', stderr: '' };
  };
  const gameControls = { enable: async () => ({ ok: true }), disable: async () => ({ ok: true }) };
  return { backend: new WaydroidBackend('/app', { run, adbPath: '/usr/bin/adb', gameControls }), calls };
}

(async () => {
  console.log('\n[Waydroid backend]');

  await test('probe reports Waydroid found on PATH', async () => {
    const { backend } = makeBackend();
    const r = await backend.probe();
    assert.equal(r.found, true);
    assert.equal(r.path, '/usr/bin/waydroid');
  });

  await test('check requires a running container', async () => {
    const { backend } = makeBackend({ replies: { 'waydroid status': { ok: false, stdout: 'State: STOPPED', stderr: '' } } });
    const r = await backend.check();
    assert.equal(r.ok, false);
    assert.equal(r.needs, 'session');
  });

  await test('ensure starts the session when needed and connects adb', async () => {
    const { backend, calls } = makeBackend({
      replies: { 'waydroid status': { ok: false, stdout: 'State: STOPPED', stderr: '' } },
    });
    const r = await backend.ensure();
    assert.equal(r.ok, true);
    assert.equal(r.serial, '192.168.240.112:5555');
    assert.equal(r.adbPath, '/usr/bin/adb');
    assert.ok(calls.some((c) => c === 'waydroid session start'));
    assert.ok(calls.some((c) => c.includes('adb connect')));
    assert.equal(backend.running(), true);
  });

  await test('ensure connects to the container IP reported by waydroid status', async () => {
    const { backend, calls } = makeBackend({
      replies: {
        'waydroid status': { ok: true, stdout: 'Session:\tRUNNING\nIP address:\t192.168.240.112\n', stderr: '' },
      },
    });
    const r = await backend.ensure();
    assert.equal(r.ok, true);
    assert.ok(calls.some((c) => c.includes('adb connect 192.168.240.112:5555')));
  });

  await test('stop releases the container even when the user started the session', async () => {
    const { backend, calls } = makeBackend();
    await backend.ensure();
    const r = await backend.stop();
    assert.equal(r.ok, true);
    assert.ok(calls.includes('waydroid session stop'));
    assert.equal(backend.running(), false);
  });

  await test('stop before start is a no-op', async () => {
    const { backend, calls } = makeBackend();
    await backend.stop();
    assert.ok(!calls.includes('waydroid session stop'));
  });

  await test('stop shuts down a session we started', async () => {
    const { backend, calls } = makeBackend({
      replies: { 'waydroid status': { ok: false, stdout: 'STOPPED', stderr: '' } },
    });
    await backend.ensure();
    await backend.stop();
    assert.ok(calls.includes('waydroid session stop'));
  });

  await test('launchApp rejects unsafe package names', async () => {
    const { backend } = makeBackend();
    const r = await backend.launchApp('bad;pkg');
    assert.equal(r.ok, false);
  });

  await test('ensure verifies in-guest connectivity and reports it online', async () => {
    const { backend } = makeBackend({
      replies: { 'ping': { ok: true, stdout: '1 packets transmitted, 1 received, 0% loss\n', stderr: '' } },
    });
    const r = await backend.ensure();
    assert.equal(r.ok, true);
    assert.deepEqual(r.network, { ok: true });
    assert.equal(backend.diagnose().network.ok, true);
  });

  await test('ensure reports offline when no ping reply comes back', async () => {
    const { backend } = makeBackend({
      replies: { 'ping': { ok: true, stdout: '1 packets transmitted, 0 received, 100% loss\n', stderr: '' } },
    });
    const logs = [];
    const r = await backend.ensure({ onLog: (m) => logs.push(m) });
    assert.equal(r.ok, true);
    assert.equal(r.network.ok, false);
    assert.ok(/no internet access/i.test(r.network.detail));
    assert.ok(logs.some((m) => /no internet access/i.test(m)));
  });

  await test('ensure reports a DNS failure when the IP ping works but names do not', async () => {
    const { backend } = makeBackend({
      replies: {
        'ping -c 1 -W 3 8.8.8.8': { ok: true, stdout: '1 packets transmitted, 1 received, 0% loss\n', stderr: '' },
        'ping -c 1 -W 3 cloudflare.com': { ok: false, stdout: 'ping: unknown host cloudflare.com\n', stderr: '' },
      },
    });
    const r = await backend.ensure();
    assert.equal(r.ok, true);
    assert.equal(r.network.ok, false);
    assert.equal(r.network.dns, false);
  });

  await test('network check is skipped when adb was never connected', async () => {
    const { backend } = makeBackend();
    const r = await backend.checkNetwork();
    assert.deepEqual(r, { ok: true, skipped: true });
  });

  await test('hasArmTranslation reads the container ABI list through adb', async () => {
    const { backend } = makeBackend({
      replies: { 'getprop ro.product.cpu.abilist': { ok: true, stdout: 'x86_64,x86,arm64-v8a,armeabi-v7a\n', stderr: '' } },
    });
    await backend.ensure();
    assert.equal(backend.hasArmTranslation(), true);
    assert.equal(backend.diagnose().armTranslation, true);
  });

  await test('launchApp blocks an ARM-only app when the container has no translation', async () => {
    const app = { package: 'com.example.game', abis: ['arm64-v8a', 'armeabi-v7a'], touchControls: false };
    const store = { getApp: () => app, getSettings: () => ({}) };
    const { backend } = makeBackend({
      replies: { 'getprop ro.product.cpu.abilist': { ok: true, stdout: 'x86_64,x86\n', stderr: '' } },
    });
    backend.deps.store = store;
    await backend.ensure(); // the real flow always ensures before launching
    const r = await backend.launchApp('com.example.game');
    assert.equal(r.ok, false);
    assert.match(r.error, /ARM translation/);
  });

  await test('launchApp allows an ARM-only app once translation is present', async () => {
    const app = { package: 'com.example.game', abis: ['arm64-v8a'], touchControls: false };
    const store = { getApp: () => app, getSettings: () => ({}) };
    const { backend } = makeBackend({
      replies: { 'getprop ro.product.cpu.abilist': { ok: true, stdout: 'x86_64,x86,arm64-v8a\n', stderr: '' } },
    });
    backend.deps.store = store;
    const r = await backend.launchApp('com.example.game');
    assert.equal(r.ok, true);
  });

  await test('launchApp does not probe ARM for apps with x86 libraries', async () => {
    const app = { package: 'org.fdroid.fdroid', abis: ['arm64-v8a', 'x86_64'], touchControls: false };
    const store = { getApp: () => app, getSettings: () => ({}) };
    const { backend, calls } = makeBackend();
    backend.deps.store = store;
    const r = await backend.launchApp('org.fdroid.fdroid');
    assert.equal(r.ok, true);
    assert.ok(!calls.some((c) => c.includes('abilist')), 'the ABI probe must not run for x86 apps');
  });

  await test('alignVolume raises a low media stream to the maximum', async () => {
    const { backend } = makeBackend({
      replies: {
        'dumpsys audio': {
          ok: true,
          stdout: '- STREAM_MUSIC:\n   Muted: false\n   Min: 0\n   Max: 15\n   streamVolume:5\n',
          stderr: '',
        },
      },
    });
    await backend.ensure();
    const logs = [];
    const r = await backend.alignVolume((m) => logs.push(m));
    assert.deepEqual(r, { max: 15, current: 15, raised: true });
    assert.ok(logs.some((m) => /was 5\/15/.test(m)));
    assert.deepEqual(backend.diagnose().volume, { max: 15, current: 15, raised: true });
  });

  await test('alignVolume leaves an already maximal stream untouched', async () => {
    const { backend, calls } = makeBackend({
      replies: {
        'dumpsys audio': {
          ok: true,
          stdout: '- STREAM_MUSIC:\n   Max: 15\n   streamVolume:15\n',
          stderr: '',
        },
      },
    });
    await backend.ensure();
    const r = await backend.alignVolume();
    assert.equal(r.aligned, true);
    assert.ok(!calls.some((c) => c.includes('media_session')), 'must not write when already maximal');
  });

  await test('alignVolume skips when the audio state cannot be read', async () => {
    const { backend } = makeBackend({
      replies: { 'dumpsys audio': { ok: false, stdout: '', stderr: '' } },
    });
    await backend.ensure();
    const r = await backend.alignVolume();
    assert.deepEqual(r, { ok: true, skipped: true });
  });

  console.log('\n[Backend registry]');

  await test('explicit selection returns Waydroid; without Waydroid the default is builtin', () => {
    const explicit = backends.create({
      appRoot: '/app', settings: { runtime: { backend: 'waydroid' } }, store: {}, log: () => {},
    });
    assert.equal(explicit.id, 'waydroid');
    const normal = backends.create({ appRoot: '/app', settings: {}, store: {}, log: () => {}, probe: () => false });
    assert.equal(normal.id, 'builtin');
  });

  await test('Waydroid is the default once it is installed and initialised', () => {
    const auto = backends.create({ appRoot: '/app', settings: {}, store: {}, log: () => {}, probe: () => true });
    assert.equal(auto.id, 'waydroid');
    const pinned = backends.create({
      appRoot: '/app', settings: { runtime: { backend: 'builtin' } }, store: {}, log: () => {}, probe: () => true,
    });
    assert.equal(pinned.id, 'builtin');
  });

  await test('waydroidReady needs Linux, the binary and the system image', () => {
    const env = { PATH: '/usr/bin' };
    const all = (f) => f === '/usr/bin/waydroid' || f === '/var/lib/waydroid/images/system.img';
    assert.equal(backends.waydroidReady({ platform: 'linux', env, exists: all }), true);
    assert.equal(backends.waydroidReady({ platform: 'win32', env, exists: all }), false);
    assert.equal(backends.waydroidReady({ platform: 'linux', env, exists: (f) => f === '/usr/bin/waydroid' }), false);
    assert.equal(backends.waydroidReady({ platform: 'linux', env, exists: () => false }), false);
  });

  console.log(`\n${passed} passed, ${failed} failed\n`);
  if (failed) process.exitCode = 1;
})();
