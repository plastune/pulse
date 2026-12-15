# Changelog

Все заметные изменения проекта. Формат — [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии — [SemVer](https://semver.org/lang/ru/).

## [3.0.0] — 2026-12-15

Крупное обновление: инженерная база, изоляция приложений и безопасность (этапы 1–3 ТЗ), а также часть этапа 4.

### Breaking changes

- `legacyGlobals` по умолчанию `false`: `window.state` и `window.component` больше не создаются. Включите `Pulse.config.legacyGlobals = true` (deprecated до 4.0).
- `autoMount` по умолчанию `false`: приложение нужно монтировать явно — `Pulse.mount()` или `app.mount(target)`.
- `windowGlobals` по умолчанию `false`: DSL не видит `window`/`document`/`location` и другие опасные глобалы.
- `unmount()` по умолчанию восстанавливает исходный DOM хоста (`restoreDom: true`). Для прежнего деструктивного поведения: `Pulse.config.restoreDom = false`.
- `$props` компонента доступны только для чтения; мутация приводит к ошибке.
- Незадекларированные `$emit`-события и опасные селекторы DSL теперь диагностируются.

### Added

- **Приложения:** `createApp()` с изолированными `components`, `globals`, `provides`, `refs`, `selectSyncs`, `config`; `app.component(name, def)`, `app.register`, `app.registerGlobals`, `app.provide`, `app.use`, `app.mount`, `app.unmount`.
- **Ошибки:** `<pulse-error-boundary>` со слотом `fallback`, `$error`/`$errorInfo`/`$errorStack`/`$reset`, хук `$errorCaptured`, компонентный стек в `errorHandler`.
- **Планировщик:** `flushSync(fn)`, `startTransition(fn)`, `watchEffect`, `effectScope`, `onScopeDispose`, `watch` с `{ immediate, once, deep, flush: 'sync' | 'post' }`.
- **Реактивность:** реактивные `Map` и `Set`, `readonly`, `shallowReactive`, `isReadonly`, `isShallow`; path-кэш и LRU для шаблонов/спецификаций.
- **Производительность:** LIS-реконсиляция keyed-списков, диагностика дубликатов `data-key`, `memo()` и `$shouldUpdate`.
- **Безопасность:** блокировка `__proto__`/`constructor`/`prototype`, allowlist URL-схем, `config.sanitizeHTML`, `config.urlPolicy`, Trusted Types, запрет inline `on*`, `srcdoc`, `data-attr-on*`, защита от prototype pollution.
- **Сборка и типы:** `dist/pulse.min.js` (UMD prod), `dist/pulse.esm.mjs` (ESM dev/prod), sourcemaps, `pulse.d.ts`/`pulse.esm.d.ts`, `npm run build`, `npm run types`, `npm run size`, CI-workflow.
- **Документация:** обновлён README, добавлены SECURITY.md и CONTRIBUTING.md.

### Changed

- Версия ядра — `3.0.0`; добавлен заголовок с поддерживаемым API.
- `mount()` сохраняет существующие DOM-узлы и фокус; повторный `mount()` того же хоста перемонтирует запись.
- `errorHandler` получает третий аргумент `{ componentStack, app, captured, stopped }`.
- `Pulse.refs` — ссылки приложения по умолчанию; `app.refs` — ссылки конкретного приложения.

### Security

- См. [SECURITY.md](./SECURITY.md). DSL остаётся CSP-safe: без `eval` и `new Function`.

### Known issues

- Prod-сборка ядра занимает **19.34 KB gzip** (`dist/pulse.min.js`) при целевом бюджете 15 KB. Бюджет не достигнут из-за расширенного набора API 3.0; `npm run size` сообщает об этом. Уменьшение требует выноса опциональных подсистем в отдельные entry points (этап 5+).

## [2.0.0]

Базовая версия: `state`, `$computed`, `$watch`, шаблоны, директивы, компоненты, слоты, `provide`/`inject`, UMD.
