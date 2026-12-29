# Universal Agentic OS v2.0. Как устроен проект

Universal Agentic OS принимает описание задачи, формирует черновик домена и показывает, какие возможности доступны. Для выполнения сервер загружает заранее зарегистрированный домен с явным утверждением оператора. Два готовых профиля позволяют увидеть, как один движок решает разные задачи. [Границы v2.0 и результаты приёмки](../../.planning/milestones/v2.0-APPROVAL.md)

| Профиль | Что получает | Что делает |
|---|---|---|
| `internal-docs` (дополнительный) | Вопрос по документации | Ищет ответ в контролируемом наборе Markdown-документов и возвращает ссылки на источники. |
| `qa-report` | JSON со статусами тестовых случаев | Считает успешные, проваленные и заблокированные случаи. Выдаёт итог `PASS` или `FAIL` по переданным результатам. |

## Два пути через систему

```mermaid
flowchart LR
    A["Описание задачи"] --> B["Task Analyzer"]
    B --> C["Черновик и совместимость"]
    C -. "Решение оператора" .-> D["Проверка зарегистрированного домена и подписи"]
    E["Вход для утверждённого домена"] --> F["Общий agent loop"]
    D --> F
    F --> G["Модель и разрешённые инструменты"]
    F --> H["Результат и журнал JSONL"]
    H -. "Связь по runId" .-> I["Отчёт оценки QA"]
```

**Анализ.** CLI и HTTP передают текст в `createTaskAnalyzer`. Локальный провайдер сопоставляет поддерживаемые формулировки с профилями. Черновик содержит цель, входы, возможности, ограничения, идеи для оценок и результат проверки совместимости. При отсутствии точного профиля черновик показывает пробел. Статус черновика сам по себе не даёт доступа к инструментам. [Сценарий анализа](../../server/src/application/analyze-task.ts) · [Локальный провайдер](../../server/src/adapters/outbound/offline-task-analysis-provider.ts)

**Утверждение.** `DomainDefinition` описывает, что требуется задаче. Манифест хоста описывает разрешённые реализации и версии в конкретном окружении. Оператор подписывает пару ревизий. При запуске хост проверяет подпись, выбранный профиль и обе ревизии до создания инструментов. Утверждение milestone v2.0 относится к проекту, а подпись домена используется при запуске конкретного профиля. [Определение домена](../../server/src/domain/domain-definition-contracts.ts) · [Композиция утверждённого домена](../../server/src/composition/create-approved-domain-runtime.ts) · [Манифест и подпись](decisions/ADR-0021-domain-host-manifest-approval.md)

**Выполнение.** В QA-профиле модель запрашивает `check_qa_report`, инструмент валидирует переданный JSON и считает статусы. Модель формирует ответ из наблюдения инструмента. Общий цикл проверяет разрешения и лимиты, а журнал фиксирует порядок событий. Бизнес-результат `QA gate: FAIL` может появиться в успешно выполненном запуске, если входные данные содержат заблокированный случай. [QA-профиль](../../server/src/composition/qa-report-domain.ts) · [Цикл выполнения](../../server/src/application/agent-loop.ts)

**Оценка.** Команда `uaos eval` запускает фиксированный набор проверок утверждённого QA-профиля через тот же цикл. Отчёт содержит обе ревизии, ревизию набора проверок, итог по каждому случаю и идентификаторы запусков. Сбой записи журнала помечает доказательства как недоступные и проваливает оценку. [Раннер оценки](../../server/src/application/run-approved-domain-evaluation.ts) · [Контракт доказательств](decisions/ADR-0025-evaluation-journal-evidence.md)

## Карта папок и модулей

| Где | Что искать |
|---|---|
| `server/src/domain/` | Версионированные схемы Zod и типы. Начни с [DomainDefinition](../../server/src/domain/domain-definition-contracts.ts) и [Task Blueprint](../../server/src/domain/task-blueprint-contracts.ts). |
| `server/src/application/` | Подготовка и проверка совместимости, анализ задачи, agent loop, оценка. [Вход подготовки движка](../../server/src/application/universal-engine.ts) связывает проверку определения и каталог возможностей. |
| `server/src/application/ports/` | Интерфейсы модели, инструментов, журнала и других зависимостей. Их реализации передаются в ядро при сборке. [Порт модели](../../server/src/application/ports/model-port.ts) · [Порт журнала](../../server/src/application/ports/journal-port.ts) |
| `server/src/adapters/inbound/` | [CLI](../../server/src/adapters/inbound/cli.ts) и [Fastify HTTP](../../server/src/adapters/inbound/http.ts) переводят запросы в вызовы сценариев приложения. |
| `server/src/adapters/outbound/` | Реализации портов. Здесь находятся [JSONL-журнал](../../server/src/adapters/outbound/jsonl-journal.ts), [хранилище отчётов](../../server/src/adapters/outbound/filesystem-evaluation-report.ts) и [адаптер PostgreSQL](../../server/src/adapters/outbound/postgres-passage-repository.ts). |
| `server/src/composition/` | Выбор режима и сборка зависимостей. Начни с [серверной точки входа](../../server/src/composition/server.ts) и [регистрации доменов](../../server/src/composition/select-approved-domain.ts). |
| `ui/src/` | Отдельная сборка Angular. [Точка входа](../../ui/src/main.ts) открывает Workbench по умолчанию (`/` и `/workbench`); прежний инспектор документации доступен отдельно по `/legacy/docs`. |
| `tests/`, `scripts/` | Контрактные и интеграционные тесты, проверки базы и браузера. [Границы ядра](../../tests/contracts/dependency-boundaries.test.ts) · [Проверка Workbench в Chrome](../../scripts/check-workbench-browser.mjs) |
| `.planning/milestones/` | Принятые требования, планы, проверки и решения. [Архив v2.0](../../.planning/milestones/v2.0-ROADMAP.md) |

Две папки `src` принадлежат разным сборкам. Папка `server/src` содержит сервер и движок, `ui/src` — Angular. Политики и сценарии ядра остаются независимыми от Angular, Fastify и PostgreSQL. Браузер может импортировать разрешённые схемы протокола для проверки ответа API. [Проверка границ UI](../../tests/contracts/ui-boundaries.test.ts)

## Первый запуск без базы

В корне проекта проверь Node.js 26, установи зависимости из обоих lockfile, собери сервер и запусти анализ через CLI.

```powershell
node --version
npm ci
npm --prefix ui ci
npm run build
npm run uaos -- analyze "summarize qa results"
```

В результате ищи `blueprint.status: draft`, `proposal.id: qa-report` и совместимость `reference-match`. Затем запусти API в первом терминале и Angular во втором.

```powershell
# Терминал 1
npm run serve:analyzer
```

```powershell
# Терминал 2
npm --prefix ui start
```

Открой [Workbench](http://127.0.0.1:4200/). Angular перенаправляет запросы `/api/**` на порт 3000. Введи «обобщи результаты тестирования» и создай черновик. Для остановки нажми `Ctrl+C` в обоих терминалах. [Конфигурация прокси](../../ui/proxy.conf.json)

## Режимы и данные

| Режим | Как включается | Где результат |
|---|---|---|
| Только анализ | `npm run serve:analyzer` или `uaos analyze` | Черновик в CLI или ответ `POST /api/v1/task-blueprints`. База не требуется. |
| Утверждённый домен | Загрузить конфигурацию утверждения по инструкции оператора | `GET /api/v1/active-domain` возвращает подтверждённые метаданные. `POST /api/v1/agent-runs` выполняет запрос. Оба готовых профиля работают без базы. |
| Прежние сценарии | Выбрать нужную итерацию в CLI или композиции | Возможности вроде поиска по загруженным документам, сохранения диалогов и потокового интерфейса используют отдельную конфигурацию. PostgreSQL подключается там, где сценарий требует постоянного хранилища. |

По умолчанию утверждённые запуски записываются в `.uaos/journal/domains/<domain-id>/<domain-revision>/<manifest-revision>/`. Оценка QA сохраняет отчёты по той же паре ревизий в `.uaos/evaluations/domains/`. Запуск с подписью описан в инструкции оператора. Постоянная PostgreSQL нужна для соответствующих сценариев хранения и поиска. [Утверждённый домен](../how-to/run-approved-domain.md) · [Постоянная база](../how-to/run-persistent-local-database.ru.md)

## Чем подтверждена v2.0

`npm run validate:all` проверяет типы, серверные и Angular-тесты и обе сборки. `node scripts/check-workbench-browser.mjs` проверяет черновик и выполнение QA в Chromium после обеих сборок. `npm run test:database` и `npm run test:browser` используют временную PostgreSQL. Приёмочный прогон зафиксировал 552 серверных теста, 32 Angular-теста, 51 тест с базой и восемь браузерных сценариев с базой. Проверка Workbench прошла отдельно. [Отчёт приёмки](../../.planning/milestones/v2.0-phases/UAOS-14-consolidation-removal-and-evidence/14-ACCEPTANCE-VERIFICATION.md)
