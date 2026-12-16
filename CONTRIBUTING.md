# Contributing

## Требования

- Node.js ≥ 22.
- Никаких runtime-зависимостей: ядро — один UMD-файл `pulse.js`.
- CSP-safe: не добавляйте `eval`, `new Function`, `Function(...)`.

## Установка и проверки

```bash
npm install
npm run check     # синтаксис + типы + тесты
npm run build     # dist/ (UMD prod, ESM dev/prod, sourcemaps)
npm run size      # бюджет gzip 37 KB (роутер + a11y + стили, см. CHANGELOG)
PULSE_LIB=dist/pulse.min.js npm test
```

Перед PR должны быть зелёными `npm run check` и тесты на prod-сборке.

## Тесты

- `pulse.test.js` — unit/integration на встроенном DOM-shim, без jsdom.
- Новый тест добавляйте в соответствующий `describe`, используя хелперы `loadPulse`, `mount`, `html`, `fire`, `input`.
- Для тестов prod-сборки используйте `PULSE_LIB=dist/pulse.min.js`.
- Security-регрессии (prototype pollution, URL-схемы, inline-обработчики) обязательны.

## Стиль

- 4 пробела, одинарные кавычки, точка с запятой.
- Внутренние имена — по-английски, сообщения об ошибках и документация — по-русски.
- Новые публичные API добавляйте в `pulse.d.ts`, `pulse.esm.d.ts`, README и CHANGELOG.
- Для новых предупреждений используйте `warnOnce`/`reportError`, а не `console.*` напрямую.

## Коммиты и релизы

- Сообщения — в императиве: `add createApp isolation`, `fix URL policy`.
- Версия по SemVer; breaking changes — только в мажорной версии с заметкой в CHANGELOG.
- Релиз: `npm run build && npm run size && npm test`, затем `npm pack --dry-run`.
