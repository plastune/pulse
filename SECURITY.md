# Security Policy

## Поддерживаемые версии

| Версия | Поддержка |
|--------|---|
| 1.x    | да |

## Модель безопасности

Pulse не использует `eval`/`new Function` и совместим с CSP без `unsafe-eval`. DSL-выражения разрешают только:

- пути к данным (`store.items`, `$props.label`);
- литералы (строка, число, `true`/`false`/`null`);
- вызовы методов с аргументами-путями/литералами;
- whitelisted-глобалы (`Math`, `JSON`, `Date`, `Intl` и т. п.).

Заблокированы сегменты `__proto__`, `constructor`, `prototype`; запись в readonly-поля; доступ к `window`/`document`/`location`/`storage` из DSL (`windowGlobals: false`).

## HTML и URL

`$html` и `data-html` вставляют разметку как есть. Для недоверенного контента обязательно задайте `sanitizeHTML`:

```js
Pulse.config.sanitizeHTML = html => DOMPurify.sanitize(html);
```

`data-attr-*` и статические атрибуты проверяются allowlist-ом URL-схем; при необходимости добавьте политику:

```js
Pulse.config.urlPolicy = (url, attr) => {
  return attr === 'href' && /^https:\/\//.test(url);
};
```

Inline `on*`-атрибуты, `srcdoc` и `data-attr-on*` игнорируются.

## CSP

Рекомендуемая политика:

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
```

`unsafe-eval` не требуется. Если используются Trusted Types, библиотека создаёт `TrustedHTML` через политику `pulse` (`config.trustedTypes`).

## Область ответственности

Pulse не защищает от XSS, если разработчик передаёт недоверенные данные в `data-html`/`$html` без `sanitizeHTML`, а также от компрометации сторонних плагинов `app.use`.
