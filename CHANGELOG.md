# Changelog

Все заметные изменения проекта. Формат — [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/), версии — [SemVer](https://semver.org/lang/ru/).

## [1.1.0] — 2026-12-16

Добавлены опциональные подсистемы в составе ядра: роутер, доступность и стили компонентов. Отдельный `pulsar.js` поставляется рядом с `pulse.js` и подключается автоматически (UMD/global) или через `Pulse.styles.use()`.

### Added

- **Роутер:** `createRouter`, `createWebHistory`, `createWebHashHistory`, `createMemoryHistory`; вложенные маршруты, `params`/`query`/`hash`, named routes, `router-view`, `router-link`, guards `beforeEach`/`beforeEnter`/`afterEach`, redirect, `setNotFound`, lazy-маршруты, `currentRoute`, `resolve`, `isActive`, `addRoute`/`removeRoute`, `onError`.
- **Навигация и доступность:** scroll restoration, `scrollBehavior`, hash-цели, `meta.title`, focus management после перехода, `aria-live`-анонсы, `focusOnInitial`/`announceOnInitial`, интеграция с `Pulse.a11y`.
- **A11y:** `getFocusable`, `focusElement`, `focusFirst`, `saveFocus`/`restoreFocus`, `createFocusTrap`, `announce`/`clearAnnouncements`, `createModal`/`modal`, `hideOthers`, `lockScroll`, `prefersReducedMotion`, `onReducedMotionChange`, `motionSafe`.
- **Стили:** `$style`, `$styleScoped`, `$globalStyle`, `$styleGlobal`, `$styles` с `media`/`supports`/`layer`/`nonce`; scoped-компилятор с `:global(...)`; статическая дедупликация и реактивные стили; `Pulse.styles.inject/remove/clear/get/list`, `css`, `scopeCss`, `scope`, `href`, `setNonce`, `enableUtilities`.
- **Pulsar:** адаптирован `pulsar.js` (UMD/CJS, `apply`, `css`, `vars`, `rules`), добавлены `Pulse.styles.use`, `apply`, `utilityCss`, `utilityClass`, `utility`, `scan`, `enableUtilities` и `Pulse.pulsar`.
- **Pulsar: свои `vars` и `rules`:** `Pulse.pulsar.configure()`, `create()`, `reset()`, `setVars()`/`setRules()`; готовые карты — `Pulse.pulsar.defaults.vars`/`.rules`; изолированные инстансы через `create({ extend: false })`; разовые `vars`/`rules` в `apply()` и настройки в `styles.use()`.
- **Pulsar: точность правил:** более специфичные шаблоны теперь выигрывают (`gap-x-4`, `ring-offset-2`, `inset-x-2`, `scale-x-50`), а все `$` в шаблоне значения заменяются (`col-span-2` → `span 2 / span 2`).
- **Tailwind:** внешние stylesheet-файлы через `<link>`/`Pulse.styles.href()`, utility-классы в разметке не переписываются; в README добавлено руководство по Tailwind и сторонним CSS-библиотекам.
- **Типы и сборка:** обновлены `pulse.d.ts`, `pulse.esm.d.ts`, `types.test.ts`, ESM-экспорты; добавлен `pulsar.d.ts` и subpath-export `pulse-core/pulsar`.

### Changed

- Версия пакета — `1.1.0`.
- `plastunes.js` переименован в `pulsar.js`: глобал `Plastunes` → `Pulsar`, `Pulse.plastunes` → `Pulse.pulsar`, subpath `pulse-core/plastunes` → `pulse-core/pulsar`.
- В `app` добавлены `views`/`app.view()` для интеграции `<router-view>` и аналогичных view-хуков.
- Пропсы компонентов принимают статические строковые значения (`data-to="/users"`), а не только выражения DSL.
- `cssText()` понимает camelCase-свойства (`fontSize` → `font-size`).

### Documentation

- README: разделы «Маршрутизация», «Доступность (a11y)», «Стили компонентов», паттерны для `data-if`/`data-for`/роутера, Tailwind, Pulsar и настройка собственных `vars`/`rules`.

### Known issues

- Роутер, a11y и стили находятся в основном `pulse.js`: prod-сборка выросла до ~32.9 KB gzip. Бюджет `npm run size` поднят до 37 KB; для дальнейшего уменьшения эти подсистемы следует вынести в отдельные entry points.

---

## [1.0.0] — 2026-12-15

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

- Версия ядра — `1.0.0`; добавлен заголовок с поддерживаемым API.
- `mount()` сохраняет существующие DOM-узлы и фокус; повторный `mount()` того же хоста перемонтирует запись.
- `errorHandler` получает третий аргумент `{ componentStack, app, captured, stopped }`.
- `Pulse.refs` — ссылки приложения по умолчанию; `app.refs` — ссылки конкретного приложения.

### Security

- См. [SECURITY.md](./SECURITY.md). DSL остаётся CSP-safe: без `eval` и `new Function`.

### Known issues

- Prod-сборка ядра занимает **19.34 KB gzip** (`dist/pulse.min.js`) при целевом бюджете 15 KB. Бюджет не достигнут из-за расширенного набора API 3.0; `npm run size` сообщает об этом. Уменьшение требует выноса опциональных подсистем в отдельные entry points (этап 5+).
