# ApkStart Linux v0.7.2

This release makes the container stop feeling like one in the two ways users
notice most: sound that does not follow the laptop, and Bluetooth that Android
applications cannot see.

## Fixed

- Sound now follows the laptop volume. The container ships with its media
  stream at a fraction of maximum (observed at 5 of 15 on a real install),
  which multiplied the host output down and was heard as "Android is too quiet
  and does not use the laptop sound". The Waydroid backend now reads the
  STREAM_MUSIC volume on every start and raises it to its maximum when it is
  lower, so the laptop's volume keys are the single loudness control. The
  aligned state is reported in `diagnose()` and in the `ensure()` result.

## Added

- `apkstart init --backend waydroid --bluetooth` gives Android applications a
  real Bluetooth controller. The host's internal adapter cannot be shared
  (BlueZ owns it exclusively), so this installs the `android.hardware.usb.host`
  feature permission into the vendor overlay and bind-mounts a detected
  removable USB Bluetooth dongle into the container through the LXC config —
  the community-verified method (Waydroid issue #155). The setup detects a
  removable Bluetooth-class device (the internal adapter reports as fixed and
  is excluded), makes the idempotent config changes, restarts the container and
  prints what to do when no dongle is present. Officially unsupported by
  Waydroid; documented as such.

## Verification boundary

The full Node suite (137 tests) and the version pin guard pass on Linux. The
volume alignment was verified on a live container: the stream at 5/15 was
raised to 15/15 through the production `ensure()` path, and the network probe
confirmed connectivity in the same pass. The Bluetooth path cannot be verified
on this machine (no USB dongle present); the feature is optional, inert by
default, and its steps follow the documented community method exactly.