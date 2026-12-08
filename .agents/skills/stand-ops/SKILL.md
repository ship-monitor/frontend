---
name: stand-ops
class: project
description: >-
  Local Coldstat stand operations: raise/restart WSL services (cloud backend,
  hub, sensors emulator, Vite), e2e smoke check, cloud pull protocol,
  CORS/env gotchas. Use when the stand is down or stale, after pulling
  Petrov's cloud changes, when verifying that metrics flow end-to-end, or
  when smoke checks fail.
paths: "scripts/e2e-smoke.mjs,docs/ecosystem.md"
---

# Local stand operations (Coldstat)

Full map: `docs/ecosystem.md` (repos, data flow, protocols). Quick reference:

## Smoke check

```bash
npm run e2e:smoke   # health → login → devices → battery → sensor temperature
```

- Hits the LIVE stand at `API_URL` (default `http://localhost:6767`); not a
  unit test.
- Credentials: `%TEMP%/kilo/login.json` (fields `email`/`password`) or
  `E2E_EMAIL`/`E2E_PASSWORD` env vars.
- Access token lives 60 seconds; the script consumes it immediately.
- Failure hints: `open .devices: no such file or directory` in the hub log
  means the sensors emulator is not running. "is the hub running?" → hub
  process down. "declaration sync broken?" → sensors table has stale uuids
  (cloud InsertSensor / declaration pipeline broken — report to Petrov, do
  not commit into cloud).

## Stand lifecycle

Order: containers → backend → sensors emulator → hub → Vite. Background
processes run with `persistent: true`. After stopping WSL wrappers, kill
leftovers inside WSL: `pkill -f 'go-build.*/(exe/)?server$'` (hub: same
pattern with `service`; emulator: `sensor-em`). `go run` keeps the binary in
`~/.cache/go-build/<hash>-d/`, so the old `exe/server` pattern matches
nothing.

WSL stops the distro ~15 s after the last `wsl.exe` session ends (the VM
lingers ~60 s more). Keep a session open — a running backend, emulator or
hub does — while bringing the stand up, and chain WSL steps in one call. All
containers carry `restart: always` (local compose fix) and come back on the
next WSL call by themselves; backend, emulator and hub must be started again.

```powershell
# WSL: & "C:\Program Files\WSL\wsl.exe" -d Ubuntu -u root
cd /mnt/e/code/cloud && docker compose up -d          # nats, postgres, valkey, clickhouse
cd /mnt/e/code/cloud && /usr/local/go/bin/go run ./cmd/server   # API :6767
cd /mnt/e/code/hub-service && /usr/local/go/bin/go run ./cmd/sensor-em  # sensors emulator
cd /mnt/e/code/hub-service && /usr/local/go/bin/go run ./cmd/service  # hub
npm run dev                                            # Vite :5173, proxy /api → 6767
```

Go lives in `/usr/local/go/bin` — PATH is empty in non-login shells, always
`bash -c "cd … && /usr/local/go/bin/go run …"`.

`go run` downloads missing modules (new after a pull) through
`proxy.golang.org`. `dial tcp … i/o timeout` on `go: downloading …` is a
network failure, not a build error: retry, with `go mod download` first to
keep the network step apart from the run.

Shell variables do not survive the `wsl.exe` wrapper: `$VAR` and `$!` in the
`bash -c` string are expanded before the script runs, so variables assigned
inside the script come out empty. Write `\$VAR`, or avoid variables
(`pkill -f '<pattern>'`).

## Sensors emulator

Since `hub-service` commit `530a8f5` (2026-11-30) the hub does not generate
sensors — it reads them from files that `cmd/sensor-em` (`just run-em`,
config `sensor-em.json` in the repo root) writes.

- Start it from the hub working directory, before the hub. It creates
  `.devices/<sensor-uuid>/` (gitignored; 10 sensors from the config) with
  `manufacturer`, `model`, `revision`, `software`, `temperature`,
  `battery-level`, `power-connected`, and rewrites the metric files every
  `sendTimeout` (1 s).
- Without it the hub still starts and the device looks alive (heartbeat,
  battery, firmware), but its log repeats
  `get sensors: read entries: open .devices: no such file or directory` and
  no sensors exist.
- The hub declares sensors at start and then every 2 min, and publishes
  sensor metrics 30 s after start. Start the emulator first, or restart the
  hub once `.devices/` is populated.
- The emulator deletes `.devices/` only on a graceful exit; after `pkill`
  the files stay and the hub keeps reading frozen values from them. Leftover
  files are no proof the emulator runs: check
  `pgrep -f 'go-build.*/(exe/)?sensor-em$'`.

## Extra hubs (multi-device stand)

`hub-service` reads `device-id` / `security-key` / `firmware.json` from its
working directory. To emulate more hubs:

```bash
cd /mnt/e/code/hub-service && /usr/local/go/bin/go build -o /tmp/hubs/hub ./cmd/service
# per instance: /tmp/hubs/instN with uuidgen > device-id, openssl rand -hex 16
# > security-key, firmware.json; run from that dir (MODE=DEVELOPMENT)
```

Since `530a8f5` every instance also needs its own `.devices/` in its working
directory: run a `sensor-em` there with a config (`-config`) listing that
instance's sensor uuids, and give the hub `DEVICE_DIR=.devices`. Outside the
repo root there is no `.env`, so `DEVICE_DIR` falls back to
`/run/coldstat/sensors/`, while the driver always opens `.devices/` relative
to the cwd.

Connect each via API (`POST /api/v2/devices` {deviceId, securityKey}, Bearer
token from login; hub auto-approves, device appears after approval). Identity
files of instance N are printed by the setup script; keep them to reconnect
after restarts.

## Cloud pull protocol (mandatory)

`../cloud` is Petrov's repo; a local uncommitted fix lives in its tree
(docker-compose.yml: named volumes, `restart: always` for postgres and
valkey). Pull:

```bash
git stash push -m "local fixes" -- docker-compose.yml
git pull --ff-only origin main
git stash pop   # on conflict prefer cloud's version, drop local duplicates
```

If `specs/openapi.yml` changed → `npm run api:generate`, adapt the data
layer, run lint/type-check/test, restart backend, `npm run e2e:smoke`.

## Domain rules (learned the hard way)

- Device = hub: it has NO temperature. Temperature belongs to sensors only
  (`/devices/{id}/sensors/{sid}/metrics/temperature`). Never render
  device-level temperature in UI.
- Since `530a8f5` sensor uuids are the `.devices/<uuid>` directory names
  written by the emulator (fixed in `sensor-em.json`) and survive hub
  restarts; ClickHouse history stays bound to the uuid it was written with,
  so editing the list in the config leaves old rows under old uuids.
- Metrics endpoint: `limit` is 10–1000, points come newest-first and `limit`
  keeps the newest ones; without `from`/`to` the whole history is searched.
  The FIRST element is the latest value; `readLatest` in `src/data/index.ts`
  fetches it with one window-less request (limit 10), so the last value shows
  no matter how old. Empty range → `204` with no body; same for
  `/devices/{id}/online` once the heartbeat record is gone (48 h TTL) — both
  mean "no data", not an error.
- `from`/`to` bounds work at whole-second precision while `recorded_at` keeps
  milliseconds: a point reported as `…:37Z` is excluded by `to = …:37` (needs
  `to ≥ …:38`). Never use the latest point's timestamp as `to` — read history
  with `from` only.
- Cloud `.env` is gitignored: Petrov's values (e.g. `CORS_ORIGINS`) never
  arrive via git — maintain the local copy by hand.
