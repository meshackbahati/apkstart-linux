# ApkStart Linux v0.7.0

This release fixes the two failure modes reported on a real desktop install —
double-clicking a downloaded APK appearing to do nothing, and applications
inside the container reporting they are offline — and makes Google Play
services a supported, optional part of Waydroid setup.

## Fixed

- Click-launched installs are no longer silent. When `apkstart --install` runs
  without a terminal (the file-manager double-click path), it now hands the job
  to the graphical interface, which shows a window, progress and error toasts.
  Where no Electron runtime is available it stays headless, but sends desktop
  notifications and records every run in `logs/cli.log`.
- `scripts/assoc.js` resolved the Windows-only `electron.exe` name on Linux,
  producing a `.desktop` handler whose Exec pointed at a nonexistent binary.
  It now resolves the platform binary, refuses to register when Electron is
  missing, and uses a PNG icon, which GTK and KDE actually display.
- The builtin emulator no longer defaults to the regional `cn` DNS preset.
  The default is now the host resolver, the only choice that works on every
  network; `cn`, Cloudflare and Google remain available as explicit presets.
  On networks where the regional resolvers are unreachable, the old default
  made every application in the emulator report it was offline.
- The Waydroid backend now verifies in-guest connectivity on every `ensure`:
  routing first, then DNS name resolution. A broken container is reported with
  the exact host-side fix (`sudo systemctl restart waydroid-container`) instead
  of surfacing later as an application-side "no internet" error.

## Added

- `apkstart init --backend waydroid --arm` installs the libndk ARM translation
  layer into the Waydroid container, which is what ARM-only games need on the
  x86_64 image: without it a Unity title crashes instantly with
  "Failed to load libmain.so", which the user only sees as "the game will not
  open". The layer is installed through Waydroid's official overlay from a
  pinned prebuilt archive, is detected by `apkstart init --check`, and is
  reversible by deleting `/var/lib/waydroid/overlay`.
- Installing or launching an ARM-only application on a Waydroid container
  without the translation layer now reports the exact reason and the exact
  command to fix it, at install time and at launch time, instead of a silent
  crash loop. The builtin emulator's compat-image switch is no longer (and
  wrongly) attempted on the Waydroid backend, where it downloaded a 1.5 GB
  image, stopped the session and changed nothing.
- `apkstart init --backend waydroid --gapps` installs the Google Play services
  (GAPPS) system image. An already-initialised vanilla container is
  re-initialised in place, with application data under `/data` preserved.
- `apkstart sync` adopts applications installed inside the container (from
  in-container stores such as Uptodown or F-Droid) into ApkStart's records:
  real label, icon and ABIs parsed offline from the installed base APK, the
  launch entry resolved from the system, and a desktop launcher — so every
  installed application is visible, launchable, force-stoppable and removable
  from one place. `--stop` and `--uninstall` now also accept a raw package name.
  The GUI app list gained a "Sync container apps" button wired to the same flow.
- `apkstart info <file.apk>` prints an offline developer summary — package,
  version, ABIs, ARM-only flag with the exact fix command, and signature state —
  and `apkstart logs <app>` streams the application's logcat, so testing a
  build or reading a crash needs no adb knowledge.
- The Waydroid backend now distinguishes a frozen or wedged container (the
  guest ignores its address entirely) from a connect failure, and reports the
  exact recovery commands instead of a raw error. The idle watchdog already
  stops the whole session a few minutes after the last application closes,
  which releases the container's memory.
- `scripts/setup-linux.sh` verifies container networking end to end, enables
  and persists IPv4 forwarding when it is off, restarts a dead
  `waydroid-container` service, and prints the documented next steps for
  firewall and nftables cases it cannot repair itself.
- After a GAPPS install, setup prints the device's Android ID and the Google
  device-registration URL, following the official Waydroid certification
  procedure, so Google Play sign-in works on the first try.

## Verification boundary

The full Node suite (137 tests) and the version pin guard pass on Linux. The
Waydroid network probe and the click-path delegation were exercised on a real
EndeavourOS (KDE Wayland) installation with a live container: adb install,
in-guest routing, DNS and an HTTPS request from inside the guest all verified.
The GAPPS image download and the Google device registration themselves are
user-triggered and were not executed as part of the automated gate.