# Карта проектов Coldstat

Экосистема кабинета мониторинга температуры: четыре репозитория, локальный
стенд и протоколы взаимодействия между ними. Документ — про то, что нельзя
вычислить из кода одного репозитория: кто чем владеет, как текут данные и как
поднимать/чинить стенд.

## Репозитории и зоны ответственности

| Репозиторий | Путь | Владелец | Роль |
|---|---|---|---|
| `frontend` | `E:\code\frontend` | мы (push) | SPA-кабинет (Vue 3). Ветки `main` = `new-api` = `fix/small-rework` — держим синхронными |
| `cloud` | `E:\code\cloud` | Петров (только чтение) | Бэкенд API v2 + NATS-сабскрайбер. Правки локально НЕ коммитить, баги — репортом |
| `hub-service` | `E:\code\hub-service` | общая (push) | Эмулятор устройства (device/sensors workers, публикация метрик в NATS) и эмулятор датчиков `cmd/sensor-em` |
| `landing` | `E:\code\landing` | отдельный проект | Источник дизайн-токенов (`app/assets/css/main.css`), сам ещё не перебрендирован |

## Поток данных

```
cmd/sensor-em — эмулятор датчиков (отдельный процесс, стартует до хаба)
  каждую 1с пишет .devices/<uuid датчика>/: temperature, battery-level,
  power-connected + manufacturer/model/revision/software
         │  хаб только читает эти файлы, сам датчики не генерирует
         ▼
hub-service (workers)
  device worker ──── heartbeat каждые 20с; battery-level и power-connected
                    каждые 30с
  sensors worker ─── каждые 30с: temperature (+ battery/power на датчике)
  declarations ───── при старте и каждые 2мин: синк списка датчиков
        │
        ▼  NATS (subject: device.{deviceId}.*)
  .health .metrics .metrics.sensor .sensors .firmware
        │
        ▼  cloud (subscriber → сервисы)
  Postgres: devices, sensors (uuid датчиков = имена каталогов в .devices,
            список в sensor-em.json; декларация синкает таблицу)
  ClickHouse: metrics.device_metrics, metrics.sensor_metrics
  Valkey: онлайн-статус (lastSeen)
        │
        ▼  HTTP API v2 (:6767)
  frontend SPA (:5173, прокси /api → 6767)
```

Терминология (договорились с Петровым): **device** — основное устройство
(хаб), **sensor** — дочерний узел, который хаб декларирует. На фронте
протокольных терминов («декларация» и т.п.) в UI быть не должно.

## Локальный стенд (WSL)

Общий порядок подъёма: контейнеры → бэкенд → эмулятор датчиков → хаб → Vite.
Фоновые процессы — с `persistent: true`; после остановки wsl-обёртки убивать
остаток внутри WSL: `pkill -f 'go-build.*/(exe/)?server$'` (хаб — тот же
шаблон с `service`, эмулятор — с `sensor-em`). `go run` держит бинарник в
`~/.cache/go-build/<hash>-d/`, поэтому старый шаблон `exe/server` никого не
находит.

```powershell
# WSL: & "C:\Program Files\WSL\wsl.exe" -d Ubuntu -u root
# Go в /usr/local/go/bin, в не-логин шелле PATH пуст — запуск через bash -c:

# 1. Инфраструктура
cd /mnt/e/code/cloud && docker compose up -d
#    контейнеры: nats, cloud-postgres-1, cloud-valkey-1, clickhouse

# 2. Бэкенд API v2 (:6767)
cd /mnt/e/code/cloud && /usr/local/go/bin/go run ./cmd/server

# 3. Эмулятор датчиков (до хаба; пишет .devices/ в рабочей директории)
cd /mnt/e/code/hub-service && /usr/local/go/bin/go run ./cmd/sensor-em

# 4. Хаб (identity-файлы device-id/security-key в рабочей директории, gitignored)
cd /mnt/e/code/hub-service && /usr/local/go/bin/go run ./cmd/service

# 5. Фронтенд (Windows, :5173)
npm run dev
```

С коммита `hub-service` `530a8f5` (30.11.2026) хаб не генерирует датчики сам,
а читает их из `.devices/<uuid>/` в своей рабочей директории. Этот каталог
наполняет отдельный процесс `cmd/sensor-em` (`just run-em`, конфиг
`sensor-em.json`: 10 датчиков, перезапись файлов раз в секунду). Без него хаб
стартует и устройство выглядит живым (heartbeat, батарея, firmware), но в логе
хаба повторяется `open .devices: no such file or directory`, и датчиков нет.
Хаб публикует декларацию при старте и затем каждые 2 мин, поэтому эмулятор
запускают до хаба (или перезапускают хаб, когда `.devices/` уже заполнен);
первые метрики датчиков уходят через 30 с после старта хаба. Эмулятор удаляет
`.devices/` только при штатном выходе: после `pkill` файлы остаются, и хаб,
запущенный без эмулятора, читает из них застывшие значения.

Учётные данные стенда: Postgres `cloud-db-user / password / cloud-db`
(env контейнера). Логин e2e-пользователя — файл
`C:\Users\armen\AppData\Local\Temp\kilo\login.json` (локальный, не коммитить);
в ответе поле называется `token`; время жизни access-токена — 60 секунд.

## Протокол pull cloud (обязателен)

В рабочем дереве cloud живёт локальная незакоммиченная правка (named volumes
и `restart: always` у postgres/valkey в `docker-compose.yml`). Поэтому:

```bash
git stash push -m "local fixes" -- docker-compose.yml
git pull --ff-only origin main
git stash pop   # при конфликте — версию cloud поверх, свои дубли отбросить
```

## Цикл синхронизации с API

1. Петров пушит в `cloud` `main` → тянем по протоколу выше.
2. Изменился `specs/openapi.yml` → `npm run api:generate` (oazapfts;
   `src/api/index.ts` руками не править никогда).
3. Адаптация data-слоя под дифф → lint + type-check + test.
4. E2E на стенде: health без авторизации, логин, devices (firmware-поля),
   метрики по имени (`/devices/{id}/metrics/{metric}` — батарея/питание,
   `/devices/{id}/sensors/{sid}/metrics/{metric}` — температура).
5. Перезапуск бэкенда: `pkill -f 'go-build.*/(exe/)?server$'` + новый фоновый процесс.

## Известные особенности API

- `from`/`to` в metrics-эндпоинтах опциональны (ISO-строки; без них — вся
  история), `limit` 10–1000. Точки возвращаются **от новых к старым**, и `limit`
  оставляет новейшие: последнее значение — первый элемент ответа. `readLatest`
  в `src/data/index.ts` берёт его одним запросом без окна (limit 10), поэтому
  последнее значение показывается независимо от давности.
- Пустой диапазон в metrics-эндпоинтах — `204 No Content` без тела; то же
  `/devices/{id}/online`, когда записи heartbeat нет (она живёт 48 ч). Это не
  ошибка: фронтенд читает `204` как «нет точек» и «не в сети».
- Границы `from`/`to` действуют с точностью до целых секунд (проверено:
  `to = …:37.999` ведёт себя как `…:37`), а `recorded_at` хранит миллисекунды.
  Точка, отданная как `…:37Z`, не попадает в окно с `to = …:37` — только с
  `to ≥ …:38`. Поэтому временем последней точки верхнюю границу не ставят:
  история читается открытым окном (`from` без `to`).
- Старые query-эндпоинты (`?metric=`) удалены — используем ByName.
- `security_key` устройства в БД не хранится (by design); connect асинхронный:
  202 = запрос отправлен, approve не ждём.
- UUID датчиков — имена каталогов в `.devices/` (список в `sensor-em.json`),
  они стабильны между перезапусками хаба и эмулятора. История в ClickHouse
  привязана к uuid, поэтому после изменения списка в конфиге старые ряды
  остаются под прежними uuid.
- Уведомления: эндпоинт один — `GET /devices/{id}/notifications` (`cursor`,
  `limit` ≤ 100, от новых к старым), без фильтров и без отметки «прочитано»
  (`isRead` всегда `false`). Страница `/notifications` фильтрует на клиенте
  по загруженному (`filterNotifications`) и при пустом фильтре сама
  достранивает вглубь (`loadMoreUntil`, до 5 страниц по 100 на устройство);
  в DOM держит окно по 50 строк (`useNotificationsPage`) — без окна 12 тыс.
  строк замораживали страницу примерно на 10 с.

## Грабли окружения (Windows)

- PowerShell ломает JSON в `-d` у `curl.exe` — тела писать в файл
  (`[IO.File]::WriteAllText`, UTF8 без BOM) и передавать `--data "@file"`.
- Кириллица: правки файлов с русским текстом — полным `write` или
  `[IO.File]::ReadAllText/WriteAllText` с `UTF8Encoding($false)`;
  после правок проверять отсутствие U+FFFD.
- WSL останавливает дистрибутив через ~15 с после завершения последней сессии
  `wsl.exe` (idle-shutdown; сама VM живёт ещё ~60 с). Пока стенд поднимается,
  нужна открытая сессия — её держат запущенные бэкенд, эмулятор или хаб;
  WSL-шаги объединять в один вызов. Контейнеры с `restart: always`
  возвращаются сами при следующем обращении к WSL, бэкенд, эмулятор и хаб —
  перезапуском.
- В cloud при старте ворнинг «No CORS origins specified» — не мешает
  (запросы идут через Vite-прокси), чинится настройкой `CORS_ORIGINS` в .env
  cloud (зона Петрова).
- Vite может не заметить точечную правку `.ts`/`.vue`-файла и продолжать
  отдавать закэшированный модуль — проверка в браузере тогда идёт по старому
  коду. Строка `hmr update` в журнале не гарантирует свежесть: для `.vue` она
  бывает только с границей `styles.css`. Перед проверкой в браузере
  переписывать изменённые файлы теми же байтами
  (`WriteAllBytes(p, ReadAllBytes(p))`) и загружать страницу заново; в dev-
  сборке свежесть кода видно по составу `setupState` компонента.
- Хаб без эмулятора датчиков не падает: единственный признак —
  `open .devices: no such file or directory` в его логе (в smoke —
  `sensors: none declared` или `no points in the last hour`).
- После pull `hub-service` (или любой новой Go-зависимости) `go run` докачивает
  модули через `proxy.golang.org`; `dial tcp … i/o timeout` на строке
  `go: downloading …` — сбой сети, а не сборки. Повторить, желательно сначала
  `go mod download`, чтобы отделить сеть от запуска.
- В WSL-однострочниках вида `wsl.exe … -- bash -c "…"` обёртка раскручивает
  `$VAR` и `$!` до запуска скрипта — переменные, присвоенные внутри скрипта,
  приходят пустыми. Писать `\$VAR` или обходиться без переменных.
