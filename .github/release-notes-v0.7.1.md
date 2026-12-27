# ApkStart Linux v0.7.1

Two fixes over v0.7.0, both found while verifying v0.7.0 on a real desktop.

## Fixed

- A missing TTY no longer routes a command line install into the graphical
  interface. Captured shells (CI, scripts, output capture) also have pipe
  stdio, and v0.7.0 handed those to a detached GUI and exited 0 before the
  install ran. Delegation now requires a positive desktop-launch signal
  (`DESKTOP_STARTUP_ID` or `XDG_ACTIVATION_TOKEN`), which file managers set.
- The command line, the system notifications and the interface overlay now
  read one shared English dictionary (`src/core/strings.js`). Core modules
  report progress and errors in Simplified Chinese, so a v0.7.0 install
  failure printed Chinese at the prompt while the window showed English.
  Every install-path message, including the full `adb install` error table,
  now translates identically everywhere.

## Verification boundary

The full Node suite (137 tests) and the version pin guard pass on Linux. The
translation was exercised against a real unsigned APK: `apkstart --install`
now prints "Install failed: the APK has no valid signature, so it cannot be
installed." with the original error code preserved. The click-delegation gate
was verified from a captured shell, which now runs headless with a real exit
code, and from a `gio launch` desktop activation, which still opens the
graphical installer.