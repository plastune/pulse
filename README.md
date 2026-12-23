# WIP: Pulse 1.1

Компактная реактивная UI-библиотека без зависимостей и без сборки: один файл, `Proxy`-реактивность, декларативные шаблоны прямо в HTML, изолированные приложения, компоненты с собственным состоянием, роутер, доступность и scoped-стили.

---

## Возможности

- **Реактивное хранилище** — глубокие `Proxy` для plain-объектов, массивов, `Map` и `Set`; кэшируемые вычисляемые поля, наблюдатели с `immediate`/`once`/`deep`/`flush`, `readonly`, `shallowReactive`.
- **Шаблоны в HTML** — интерполяция `${...}`, условия с `else`-цепочками, keyed-списки (LIS-реконсиляция), классы, стили, атрибуты, события, двусторонние формы.
- **Компоненты** — свои теги, readonly-пропсы с валидацией, локальное состояние, именованные и scoped-слоты, события `$emit`, полный жизненный цикл, `provide`/`inject`, `$shouldUpdate` и `memo()`.
- **Маршрутизация** — history/hash/memory-режимы, вложенные маршруты, `params`/`query`/`hash`, named routes, guards, redirect, 404, lazy-компоненты, scroll restoration, focus management и анонсы для скринридеров.
- **Доступность** — focus trap и возврат фокуса, `aria-live`-анонсер, helper модальных окон, `prefers-reduced-motion`.
- **Стили** — scoped CSS компонентов через `$style`, `:global(...)`, реактивные стили, подключение внешних CSS и utility-библиотек: встроенной `pulsar.js` и Tailwind.
- **Изолированные приложения** — `createApp()` с собственными компонентами, глобалами, `provide`, `refs`, `selectSyncs` и конфигурацией. Несколько приложений независимо живут на одной странице.
- **Обработка ошибок** — `<pulse-error-boundary>` с fallback-слотом, `$errorCaptured`, компонентный стек в `errorHandler`.
- **Безопасный DSL** — только пути, литералы и вызовы методов. CSP-safe, без `eval`/`new Function`; блокировка prototype pollution, опасных URL-схем, inline `on*` и `srcdoc`, хук `sanitizeHTML`.
- **Пакетные обновления** — эффекты применяются одним микрозадачным flush; `nextTick`, `batch`, `flushSync`, `startTransition`, `watchEffect` и `effectScope`.
- **In-place монтирование** — `mount()` компилирует существующий DOM, сохраняя узлы и фокус; `unmount()` восстанавливает исходный контент (`restoreDom: true`).

---

## Содержание

- [Быстрый старт](#быстрый-старт)
- [Подключение](#подключение)
- [Хранилище: state()](#хранилище-state)
- [Шаблоны и выражения](#шаблоны-и-выражения)
- [Директивы](#директивы)
- [Формы и data-model](#формы-и-data-model)
- [Приложения](#приложения)
- [Реактивность](#реактивность)
- [Компоненты](#компоненты)
- [Маршрутизация](#маршрутизация)
- [Доступность (a11y)](#доступность-a11y)
- [Стили компонентов](#стили-компонентов)
- [Ошибки и безопасность](#ошибки-и-безопасность)
- [Обновления и планировщик](#обновления-и-планировщик)
- [Полный пример](#полный-пример)
- [Организация большого проекта](#организация-большого-проекта)
- [Отладка и ошибки](#отладка-и-ошибки)
- [Производительность](#производительность)
- [Ограничения](#ограничения)
- [API-шпаргалка](#api-шпаргалка)

---

## Быстрый старт

```html
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Pulse • счётчик</title>
</head>
<body>
  <h1>Счётчик: ${store.count}</h1>

  <button data-click="store.dec">−1</button>
  <button data-click="store.inc">+1</button>

  <p data-if="store.count">Текущее значение: ${store.count}</p>
  <p data-else>Пока ноль</p>

  <script src="pulse.js"></script>
  <script>
    const store = Pulse.state({
      count: 0,
      inc() { this.count++; },
      dec() { this.count--; }
    });

    Pulse.register('store', store);

    // автоматическое монтирование выключено по умолчанию.
    Pulse.mount(document.body);
  </script>
</body>
</html>
```

`mount()` обходит DOM **на месте**: существующие узлы сохраняются, обработчики навешиваются на них, фокус и состояние полей не теряются. Повторный вызов `mount()` для того же контейнера сначала размонтирует предыдущий экземпляр.

> Для обратной совместимости с 2.x можно включить `Pulse.config.autoMount = true` до `DOMContentLoaded` — тогда библиотека смонтирует `document.body` автоматически.

---

## Подключение

### Обычный скрипт

```html
<script src="pulse.js"></script>
<script>
  const store = Pulse.state({ /* ... */ });
  Pulse.register('store', store);
</script>
```

Скрипты с описанием сторов и компонентов должны выполниться **до** `Pulse.mount(...)`. Обычные inline-скрипты в `<body>` или `<head>` этому удовлетворяют.

### ES-модули

Dev-сборка `pulse.js` — UMD. Для ESM используйте `dist/pulse.esm.mjs` (собирается `npm run build`):

```js
import Pulse, { state, createApp, mount } from './dist/pulse.esm.mjs';

const store = state({ count: 0 });
Pulse.register('store', store);
mount(document.body);
```

Либо подключите UMD сайд-эффект-импортом и возьмите API из `window.Pulse`:

```js
// main.js
import './pulse.js';
const Pulse = window.Pulse;

import { store } from './store.js';
import './components/index.js';

Pulse.register('store', store);
Pulse.mount(document.body);
```

### CommonJS

```js
const Pulse = require('./pulse.js');
```

### Глобальные алиасы

`window.state` и `window.component` **не создаются** (`legacyGlobals: false`). Для старого кода:

```js
Pulse.config.legacyGlobals = true; // deprecated, будет удалено в 4.0
```

---

## Хранилище: `state()`

```js
const store = Pulse.state({
  // --- данные ---
  user: { name: 'Аня', tags: ['admin'] },
  items: [],
  draft: '',
  loading: false,
  error: null,

  // --- вычисляемые поля ---
  $computed: {
    total()     { return this.items.length; },
    doneCount() { return this.items.filter(i => i.done).length; },
    left()      { return this.total - this.doneCount; }
  },

  // --- наблюдатели ---
  $watch: {
    items() { console.log('Список изменился:', this.items.length); },
    ''()    { /* пустой ключ = любое изменение стора */ }
  },

  // --- инициализация ---
  $init() { this.load(); },

  // --- методы ---
  async load() {
    this.loading = true;
    this.error = null;
    try {
      const res = await fetch('/api/items');
      this.items = await res.json();
    } catch (e) {
      this.error = String(e);
    } finally {
      this.loading = false;
    }
  },

  add(title) {
    if (!title) return;
    this.items.push({ id: Date.now(), title, done: false });
  },

  toggle(item) { item.done = !item.done; },

  remove(item) {
    const i = this.items.findIndex(x => x.id === item.id);
    if (i >= 0) this.items.splice(i, 1);
  }
});

Pulse.register('store', store);
```

### Поля и методы

- Данные копируются глубоко (`clonePlain`), поэтому один и тот же объект-заготовка не «протекает» между сторами и экземплярами компонентов.
- Методы вызываются с `this`, равным реактивному прокси: `this.items.push(...)` уведомляет подписчиков.
- Мутации вложенных объектов и массивов отслеживаются: `store.user.name = 'Боря'`, `store.items[0].done = true`.
- Мутаторы массивов реактивны: `push`, `pop`, `shift`, `unshift`, `splice`, `sort`, `reverse`, `fill`, `copyWithin`.

### `$computed`

Геттеры без аргументов, `this` — стор. Только для чтения, имя не должно конфликтовать с полем.

```js
$computed: {
  sum()      { return this.price * this.qty; },
  fullName() { return this.first + ' ' + this.last; },
  classes()  { return { active: this.isActive, error: !!this.error }; }
}
```

Значения кэшируются и пересчитываются только при изменении зависимостей; computed может опираться на другой computed.

### `$watch`

Колбэки выполняются **синхронно** при изменении поля (в отличие от эффектов рендера, которые применяются пакетом в микрозадаче). Ключ — имя поля верхнего уровня; пустая строка `''` — весь стор.

```js
$watch: {
  filter() { this.page = 0; },
  items()  { localStorage.setItem('todo', JSON.stringify(Pulse.toRaw(this.items))); }
}
```

Эквивалент вне стора:

```js
const stop = Pulse.watch(store, 'filter', (value, oldValue) => {
  store.page = 0;
}, { immediate: false, once: false, deep: false, flush: 'sync' });

// Без ключа — наблюдение за всем стором:
Pulse.watch(store, (value, oldValue) => { /* ... */ }, { deep: true });
```

Опции:

| Опция | Значение |
|---|---|
| `immediate` | вызвать сразу с текущим значением (`oldValue === undefined`) |
| `once` | снять наблюдатель после первого срабатывания |
| `deep` | реагировать на вложенные мутации (для всего стора включено по умолчанию) |
| `flush` | `'sync'` (по умолчанию) или `'post'` — после применения DOM-эффектов |

### `$init`

Вызывается один раз после создания стора, `this` — прокси. Подходит для загрузки данных, подписок, таймеров. Если `$init` возвращает промис, его ошибка попадает в обработчик ошибок библиотеки.

### Что реактивно, а что нет

| Тип | Реактивность |
|---|---|
| plain-объект (`{}` / `Object.create(null)`) | да, глубоко |
| массив | да, включая мутаторы |
| `Map` / `Set` | да, включая `set`/`add`/`delete`/`clear` и итерацию |
| `Date`, `RegExp` | нет — хранятся как есть |
| экземпляр класса | нет — хранится по ссылке |
| функции | хранятся, вызываются с реактивным `this` |
| symbol-ключи | нет |

`Map` и `Set` можно хранить прямо в сторе:

```js
const store = Pulse.state({
  scores: new Map([['Аня', 10]]),
  tags: new Set(['work'])
});

store.scores.set('Боря', 7); // реактивно
store.tags.add('home');      // реактивно
```

Для «только чтения» и поверхностной реактивности:

```js
const ro = Pulse.readonly(store);       // запись блокируется
const shallow = Pulse.shallowReactive({ nested: { x: 1 } });
// shallow.nested.x = 2 — не отслеживается; shallow.nested = {...} — отслеживается
```

Явно исключить объект из реактивности:

```js
const chart = Pulse.markRaw(new Chart(...));
const store = Pulse.state({ chart });
```

### Жизненный цикл стора

```js
const stop = Pulse.watch(store, 'items', () => console.log('items changed'));
stop();                    // снять один наблюдатель

Pulse.dispose(store);      // снять все $watch и computed стора
```

Работа со «сырыми» данными для сторонних библиотек:

```js
chart.update(Pulse.toRaw(store.series));
Pulse.isReactive(store.items);   // true
```

---

## Шаблоны и выражения

### Интерполяция

В текстовых узлах и в значениях атрибутов:

```html
<p>Привет, ${store.user.name}! Задач: ${store.total}</p>
<a href="/user/${store.user.id}">Профиль</a>
<img src="${store.avatar}" alt="${store.user.name}">
```

Значения выводятся как текст (`null`/`undefined` → пустая строка), HTML не интерпретируется.

### Грамматика выражений

Разрешено **только**:

```
путь        store.user.name
индекс      store.items[0].title
локальные   item.done, $index, $props.label, $value, $event
литерал     'текст', "текст", 42, -3.5, true, false, null, undefined
вызов       store.remove:item
            store.select:$event,42,'текст'
```

Аргументы вызова — литералы или пути, разделяются запятыми. Сам вызов записывается через `:`, а не `()`.

### Чего нельзя и как обходить

В шаблонах **нет операторов, тернарника, арифметики, объектных и массивных литералов**. Вся логика живёт в сторе/компоненте.

```html
<!-- ❌ так не работает -->
<span>${store.price * store.qty}</span>
<div data-class="{ active: store.isActive }"></div>
<button data-if="store.count > 0">…</button>

<!-- ✅ так работает -->
<span>${store.sum}</span>
<div data-class="store.classes"></div>
<button data-if="store.hasItems">…</button>
```

```js
$computed: {
  sum()      { return this.price * this.qty; },
  classes()  { return { active: this.isActive }; },
  hasItems() { return this.count > 0; }
}
```

Отрицание условия — директивой `data-if-not` или отдельным computed.

---

## Директивы

| Директива | Назначение |
|---|---|
| `data-for` | повтор элемента по массиву |
| `data-item` | имя переменной элемента (по умолчанию `item`) |
| `data-key` | ключ реконсиляции |
| `data-if` / `data-if-not` | условный рендер |
| `data-else-if` / `data-else` | ветки условия |
| `data-show` | показать/скрыть через `display` |
| `data-class` | динамические классы |
| `data-style` | инлайн-стили |
| `data-text` | `textContent` |
| `data-html` | `innerHTML` (доверенный контент) |
| `data-value` | значение `value` |
| `data-attr-<name>` | произвольный атрибут |
| `data-model[.модификаторы]` | двусторонняя связь с полем |
| `data-click` | обработчик клика |
| `data-on-<event>[.модификаторы]` | любое событие |
| `data-ref` | ссылка на элемент/компонент |
| `data-<propName>` | пропс компонента |
| `data-prop-<name>` | пропс компонента (принудительно) |

### Условия

```html
<p data-if="store.loading">Загрузка…</p>
<p data-else-if="store.error">${store.error}</p>
<ul data-else> … </ul>
```

- `data-if` — монтирует поддерево, когда значение истинно; при смене условия поддерево уничтожается вместе с эффектами и слушателями.
- `data-if-not` — инверсия.
- `data-else-if` / `data-else` — продолжают цепочку, начатую `data-if`. Разрешено несколько `data-else-if` и один завершающий `data-else`.
- `data-show` — элемент остаётся в DOM, переключается только `style.display`. Дешевле для частых переключений.

### Списки

```html
<ul>
  <li data-for="store.visible"
      data-item="item"
      data-key="item.id">
    <input type="checkbox" data-model="item.done">
    <span>${item.title}</span>
    <button data-click="store.remove:item">✕</button>
  </li>
</ul>
```

- `data-for` принимает **массив** (путь или вызов, возвращающий массив).
- `data-item` задаёт имя переменной; `$index` — индекс.
- Вложенные циклы: используйте разные `data-item`, чтобы избежать затенения.

```html
<div data-for="store.groups" data-item="group">
  <h3>${group.title}</h3>
  <span data-for="group.tags" data-item="tag">${tag}</span>
</div>
```

**Зачем `data-key`.** Без ключа список переиспользуется позиционно; с ключом — по идентичности элемента. При сортировке, вставке в середину и удалении DOM-узлы перемещаются, а не пересоздаются: сохраняются фокус, позиция каретки, скролл и локальное состояние дочерних компонентов.

### Классы, стили, атрибуты

`data-class` принимает строку, массив строк или объект `{ имя: boolean }` — но **выражение должно быть путём, вызовом или литералом**:

```html
<div data-class="store.classes"></div>
<div data-class="store.rowClass:item"></div>
<div data-class="'is-active'"></div>
```

Статические классы элемента сохраняются, динамические добавляются/снимаются поверх них.

Стили и атрибуты:

```html
<div data-style="store.progressStyle"></div>
<button data-attr-disabled="store.loading">Сохранить</button>
<input data-attr-placeholder="store.hint">
```

```js
$computed: {
  progressStyle() {
    return { width: this.percent + '%', 'background-color': this.color };
  }
}
```

`data-attr-*`: `false`/`null`/`undefined` → атрибут удаляется, `true` → атрибут без значения, остальное → строка.

Текст и HTML:

```html
<span data-text="store.user.name"></span>
<article data-html="store.articleHtml"></article>
```

### События

Базовый вариант:

```html
<button data-click="store.add">Добавить</button>
<button data-click="store.remove:item">✕</button>
<button data-click="store.select:$event,'primary'">Выбрать</button>
```

В обработчике доступен `$event`. Если указан путь к функции без аргументов, функция получает событие первым аргументом.

Любые события и модификаторы:

```html
<form data-on-submit.prevent="store.add">
  <input data-model.trim="store.draft"
         data-on-keydown.enter="store.add"
         data-on-blur="store.validate">
  <button type="submit">Добавить</button>
</form>

<div data-on-click.self="store.close">…</div>
<input data-on-input="store.search:$event.target.value">
```

Модификаторы: `.prevent`, `.stop`, `.self`, `.once`, `.capture`, `.passive`, а также клавишные `.enter`, `.esc` / `.escape`, `.tab`, `.space`, `.delete`, `.up`, `.down`, `.left`, `.right`.

---

## Формы и `data-model`

`data-model` работает на `input`, `textarea`, `select` и на **теге компонента** (через `$value`). Значение — путь минимум из двух сегментов: `store.field`, `item.done`, `$props.obj.field`.

```html
<input data-model="store.form.name">
<textarea data-model="store.form.bio"></textarea>

<input type="checkbox" data-model="store.form.agree">

<select data-model="store.form.city">
  <option value="msk">Москва</option>
  <option value="spb">Санкт-Петербург</option>
</select>

<input type="radio" name="plan" value="free" data-model="store.form.plan">
<input type="radio" name="plan" value="pro"  data-model="store.form.plan">
```

Модификаторы:

```html
<input data-model.trim="store.draft">
<input type="number" data-model.number="store.age">
<input data-model.lazy="store.query">
<input data-model.trim.number="store.price">
```

- `.trim` — обрезать пробелы по краям.
- `.number` — привести к числу (`parseFloat`), при неудаче оставить строку.
- `.lazy` — обновлять по `change`, а не по `input`.

Группа чекбоксов и множественный выбор:

```html
<input type="checkbox" value="js"  data-model="store.form.tags">
<input type="checkbox" value="css" data-model="store.form.tags">
<!-- store.form.tags: [] → ['js', 'css'] -->

<select multiple data-model="store.form.cities">
  <option value="msk">Москва</option>
  <option value="spb">СПб</option>
</select>
```

Ввод с IME (китайский/японский/корейский) не прерывается: во время composition значение не перезаписывается.

---

## Компоненты

### Регистрация и шаблон

`Pulse.component()` регистрирует компонент **глобально**: он доступен приложению по умолчанию и всем приложениям, созданным через `Pulse.createApp()`. Регистрация через `app.component()` остаётся локальной для конкретного приложения и перекрывает глобальный компонент с тем же именем. Поэтому UI-компоненты из `pulse-core/ui` достаточно один раз импортировать — повторно вызывать `app.component(button)` не нужно.

```js
Pulse.component({
  $name: 'ui-counter',
  $props: { label: 'Счётчик', step: 1 },

  count: 0,

  $computed: {
    doubled() { return this.count * 2; }
  },

  inc() { this.count += Number(this.$props.step); },

  $html: `
    <div class="counter">
      <b>${$props.label}: ${count}</b>
      <button data-click="inc">+${$props.step}</button>
      <small>удвоено: ${doubled}</small>
    </div>`
});
```

```html
<ui-counter data-label="'Задачи'" data-step="2"></ui-counter>
<ui-counter></ui-counter>
```

### Пропсы

- Имя атрибута `data-my-prop` → пропс `myProp` (kebab → camel).
- Пропс должен быть объявлен в `$props`, иначе атрибут просто попадёт на элемент-обёртку.
- Значение — выражение: `data-count="store.total"`, `data-label="'Текст'"`, `data-item="item"`.
- `data-prop-<name>` принудительно трактует атрибут как пропс (полезно, если имя совпадает с директивой).
- Пропсы текут сверху вниз; не переприсваивайте `$props` внутри компонента.

Расширенное объявление с валидацией:

```js
$props: {
  item:    { type: Object,  required: true },
  count:   { type: Number,  default: 0 },
  title:   { type: String,  default: '' },
  onClick: { type: Function },
  size:    { type: String,  default: 'm', validator: v => ['s','m','l'].includes(v) }
}
```

Нарушения (нет обязательного пропа, неверный тип, `validator === false`) уходят в обработчик ошибок, но не ломают рендер.

`$props` доступны только для чтения: попытка присваивания не меняет значение и сообщает об ошибке. Передавайте данные вниз через пропсы, а наверх — через `$emit`.

Мемоизация обновлений:

```js
Pulse.component(Pulse.memo({
  $name: 'ui-row',
  $props: { item: null },
  $html: '<li>${$props.item.title}</li>'
})); // обновляется только при изменении пропсов (shallowEqual)

// Или собственный предикат:
{
  $shouldUpdate(prevProps, nextProps) {
    return nextProps.item.id !== prevProps.item.id;
  }
}
```

### `$emits`

Объявите события, которые компонент отправляет наружу:

```js
{
  $name: 'ui-modal',
  $emits: ['closed', 'saved'],
  close() { this.$emit('closed', { at: Date.now() }); }
}
```

`$emit` возвращает результат `dispatchEvent`; вызов незадекларированного события — ошибка в dev-режиме.

### Ошибки компонента

```js
{
  $errorCaptured(err, info, componentStack) {
    log(err, info, componentStack);
    return false; // false — остановить всплытие; true/undefined — передать выше
  }
}
```

Ошибки эффектов, вотчеров, хуков и обработчиков атрибутов атрибутируются компоненту. `errorHandler` получает `{ componentStack, app, captured, stopped }`.

### Локальное состояние

Все поля определения, кроме служебных (`$name`, `$props`, `$html`, `$value`, `$computed`, `$watch`, `$init`, `$mounted`, `$beforeUnmount`, `$unmounted`, `$provide`, `$inject`, `$refs`, `$emit`, `$el`), копируются в состояние экземпляра. Внутри шаблона к ним обращаются напрямую по имени: `${count}`, `data-if="open"`.

Скоуп компонента изолирован от родительского, **но зарегистрированные глобальные имена доступны**:

```js
Pulse.register('store', store);
// внутри $html можно писать ${store.total}
```

### `$value` и `data-model` на компоненте

Компонент может вести себя как поле ввода:

```js
Pulse.component({
  $name: 'ui-input',
  $props: { label: '', placeholder: '' },
  $value: '',
  setValue(v) { this.$value = v; },
  $mounted() { this.$refs.input.focus(); },
  $html: `
    <label class="field">
      <span>${$props.label}</span>
      <input data-ref="input"
             data-value="$value"
             data-attr-placeholder="$props.placeholder"
             data-on-input="setValue:$event.target.value">
    </label>`
});
```

```html
<ui-input data-label="'Имя'" data-model="store.form.name"></ui-input>
```

- Родитель → компонент: значение пропагируется в `$value`.
- Компонент → родитель: присваивание `this.$value` обновляет поле родителя.
- Объектные `$value` синхронизируются и при вложенных мутациях.

> `data-model="$value"` **внутри** шаблона не работает: цель модели должна содержать минимум два сегмента. Используйте связку `data-value` + `data-on-input` (пример выше) или выносите нативное поле в слот — содержимое слота живёт в скоупе родителя:
> ```html
> <ui-field data-label="'Имя'">
>   <input data-model="store.form.name">
> </ui-field>
> ```

### Слоты

Базовый слот — содержимое между тегами компонента, монтируется в **родительском** скоупе:

```js
Pulse.component({
  $name: 'ui-panel',
  $props: { title: '' },
  $html: `
    <section class="panel">
      <header>${$props.title}</header>
      <div class="panel__body"><slot></slot></div>
    </section>`
});
```

```html
<ui-panel data-title="'Профиль'">
  <input data-model="store.form.name">
</ui-panel>
```

Именованные слоты:

```js
$html: `
  <section>
    <header><slot name="head">Заголовок по умолчанию</slot></header>
    <slot></slot>
  </section>`
```

```html
<ui-panel>
  <template data-slot="head"><b>Настройки</b></template>
  <p>Основное содержимое</p>
</ui-panel>
```

Если содержимое слота не передано, рендерится fallback — дочерние узлы самого `<slot>`.

Scoped-слоты через `data-let="локальноеИмя:источник"`:

```js
Pulse.component({
  $name: 'ui-list',
  $props: { rows: [] },
  $html: `
    <ul>
      <li data-for="$props.rows" data-item="row" data-key="row.id">
        <slot name="row" data-let="row:row, i:$index"></slot>
      </li>
    </ul>`
});
```

```html
<ui-list data-prop-rows="store.items">
  <template data-slot="row">
    <span>${i}. ${row.title}</span>
    <button data-click="store.remove:row">✕</button>
  </template>
</ui-list>
```

### События компонента: `$emit`

```js
Pulse.component({
  $name: 'ui-modal',
  $props: { title: '' },
  open: false,
  show() { this.open = true; },
  close() {
    this.open = false;
    this.$emit('closed', { at: Date.now() });
  },
  $html: `
    <div class="modal" data-show="open">
      <h3>${$props.title}</h3>
      <slot></slot>
      <button data-click="close">Закрыть</button>
    </div>`
});
```

```html
<ui-modal data-ref="modal"
          data-title="'Настройки'"
          data-on-closed="store.onModalClosed:$event.detail"></ui-modal>
```

Полезные данные передаются в `detail` и читаются как `$event.detail`.

### Ссылки: `data-ref`

```html
<input data-ref="draft">
<ui-modal data-ref="modal"></ui-modal>
```

```js
Pulse.refs.draft.focus();
Pulse.refs.modal.show();
```

Внутри компонента ссылки собираются в `this.$refs`, а `this.$el` — DOM-обёртка компонента. Ссылки автоматически удаляются при размонтировании.

### Жизненный цикл

| Хук | Когда |
|---|---|
| `$init()` | после создания состояния, до рендера шаблона (DOM ещё нет) |
| `$mounted()` | после вставки в документ (DOM доступен, `$refs` заполнены) |
| `$beforeUnmount()` | перед уничтожением эффектов и слушателей |
| `$unmounted()` | после уничтожения |

```js
{
  $init()          { this.data = loadData(); },
  $mounted()       { this.observer = new ResizeObserver(() => this.measure());
                     this.observer.observe(this.$el); },
  $beforeUnmount() { this.observer.disconnect(); }
}
```

### `provide` / `inject`

```js
Pulse.component({
  $name: 'app-theme',
  $provide: { theme: 'dark' },
  $html: `<div class="theme"><slot></slot></div>`
});

Pulse.component({
  $name: 'app-button',
  $inject: ['theme'],
  $html: `<button data-attr-data-theme="theme"><slot></slot></button>`
});
```

Значения `$provide` могут быть функциями — они вызываются с `this`, равным компоненту. `$inject` принимает массив имён или map `{ локальноеИмя: 'ключ' }`.

### Обёртка компонента

Компонент рендерится в свой тег с `display: contents`, поэтому не влияет на раскладку. Атрибуты, не являющиеся пропсами и директивами, попадают на обёртку — удобно для внешних классов и `data-*`.

---

## Маршрутизация

Роутер — часть `pulse.js`, отдельная установка не нужна. Он предоставляет `<router-view>`, `<router-link>`, history/hash/memory-режимы, вложенные маршруты, guards, lazy-загрузку и интеграцию с фокусом и `aria-live`.

### Быстрый старт

```js
const router = Pulse.createRouter({
  history: Pulse.createWebHistory('/app'),
  routes: [
    {
      path: '/',
      name: 'home',
      component: { $name: 'page-home', $html: '<h1 data-route-focus>Главная</h1>' }
    },
    {
      path: '/users/:id',
      name: 'user',
      component: {
        $name: 'page-user',
        $html: '<article><h1 data-route-focus>Пользователь ${$route.params.id}</h1>' +
               '<p>Вкладка: ${$query.tab}</p></article>'
      }
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: { $name: 'page-404', $html: '<h1 data-route-focus>404</h1>' }
    }
  ]
});

const app = Pulse.createApp();
app.use(router);          // то же, что Pulse.useRouter(app, router)
app.mount(document.body); // router-view уже должен быть в DOM
await router.isReady();
```

```html
<nav>
  <router-link data-to="/">Главная</router-link>
  <router-link data-to="/users/7">Пользователь</router-link>
</nav>

<router-view></router-view>
```

`app.use(router)` сразу запускает начальную навигацию. Если нужен ручной старт:

```js
const router = Pulse.createRouter({ autoStart: false, /* ... */ });
app.use(router);
app.mount(document.body);
await router.start();
```

### History, hash и memory

```js
Pulse.createWebHistory('/app'); // History API; сервер должен отдавать index.html на /app/*
Pulse.createWebHashHistory();   // #/users/7 — удобно для статического хостинга
Pulse.createMemoryHistory('/users/7'); // тесты и SSR без window.history
```

В history-режиме `base` вырезается из `location.pathname` и добавляется в `href`. В hash-режиме маршрут, query и hash хранятся после `#`, например `#/users/7?tab=info#details`.

### Параметры, query и named routes

- `:id` — обязательный параметр.
- `:id?` — необязательный.
- `:rest*` — ноль и более сегментов; `:rest+` — один и более.
- `:id(\\d+)` — параметр с регулярным выражением.
- `*` или `/:pathMatch(.*)*` — wildcard/404.
- Статические сегменты имеют приоритет над параметрами.

```js
await router.push('/users/42?tab=info#details');
await router.push({ name: 'user', params: { id: 42 }, query: { tab: 'info' } });
await router.replace({ path: '/users/:id', params: { id: 42 } });

router.currentRoute; // RouteLocationNormalized | null
router.resolve({ name: 'user', params: { id: 42 } }).href;
router.href({ name: 'user', params: { id: 42 } });
router.isActive('/users/42');              // с учётом вложенности
router.isActive('/users/42?tab=info', true); // точное совпадение fullPath
```

В компонентах доступны `$router`, `$route`, `$params`, `$query` и `$route.hash`. В шаблонах используйте обычные пути: `${$route.params.id}`, `${$query.tab}`.

Для named-ссылки в шаблоне зарегистрируйте функцию, возвращающую location-объект (в DSL нет литералов объектов):

```js
app.register('userLink', id => ({ name: 'user', params: { id } }));
```

```html
<router-link data-to="userLink(7)">Пользователь</router-link>
```

`router-link` принимает `data-to` (обязательно), `data-replace`, `data-active-class`, `data-exact-active-class`, `data-aria-current-value`. Активной ссылка считается по вложенности, `exact` — по полному `fullPath`.

### Вложенные маршруты

Родительский компонент должен содержать собственный `<router-view>`. Пустой дочерний `path: ''` — index-маршрут.

```js
{
  path: '/admin',
  component: {
    $name: 'page-admin',
    $html: '<section><h1>Админка</h1><router-view></router-view></section>'
  },
  children: [
    { path: '', name: 'admin-home', component: { $name: 'page-admin-home', $html: '<p>Обзор</p>' } },
    { path: 'users', name: 'admin-users', component: { $name: 'page-admin-users', $html: '<p>Пользователи</p>' } }
  ]
}
```

`router.currentRoute.matched` содержит цепочку записей от корня к листу; глубина `<router-view>` определяется автоматически.

### Разные шаблоны и layout-ы

У каждого маршрута может быть собственный компонент со своим шаблоном, логикой и стилями. Например, форма входа, админка и публичная часть могут быть совершенно разными страницами:

```js
const routes = [
  {
    path: '/login',
    name: 'login',
    meta: { public: true, title: 'Вход' },
    component: {
      $name: 'page-login',
      $html: '<section class="auth"><h1>Вход</h1><login-form></login-form></section>'
    }
  },
  {
    path: '/admin',
    meta: { requiresAuth: true },
    component: {
      $name: 'admin-layout',
      $html: '<div class="admin"><aside>...</aside><main><router-view></router-view></main></div>'
    },
    children: [
      { path: '', name: 'admin-home', component: { $name: 'page-admin-home', $html: '<p>Обзор</p>' } },
      { path: 'users', name: 'admin-users', component: { $name: 'page-admin-users', $html: '<p>Пользователи</p>' } }
    ]
  },
  {
    path: '/',
    component: {
      $name: 'public-layout',
      $html: '<header>...</header><main><router-view></router-view></main><footer>...</footer>'
    },
    children: [
      { path: '', name: 'home', component: { $name: 'page-home', $html: '<h1>Главная</h1>' } },
      { path: 'about', name: 'about', component: { $name: 'page-about', $html: '<h1>О проекте</h1>' } }
    ]
  }
];
```

`component` маршрута может быть:

- объектом компонента с `$html` (как в примере выше);
- зарегистрированным компонентом: `component: 'page-login'`;
- импортированным компонентом: `component: LoginPage`;
- ленивым импортом: `() => import('./pages/AdminPage.js')`;
- строкой-шаблоном: если строка совпадает с именем зарегистрированного компонента, используется он, иначе строка трактуется как `$html`-шаблон. Явный вариант `component: { $html: htmlString }` предпочтительнее.

В отличие от `data-html`, `$html`-шаблон маршрута компилируется роутером: внутри него работают компоненты, директивы и реактивные выражения.

Шаблоны можно хранить в отдельных `.html`-файлах и подключать через Vite:

```js
import loginHtml from './pages/login.html?raw';

{
  path: '/login',
  name: 'login',
  component: { $name: 'page-login', $html: loginHtml }
}
```

Для общих частей интерфейса используйте вложенные маршруты: родительский компонент — это layout, внутри которого есть собственный `<router-view>`. Так `/admin` и `/admin/users` получат общий сайдбар, а публичные страницы — общий хедер и футер. `meta` родителя (например, `requiresAuth`) наследуется дочерними маршрутами.

Важные моменты:

- Роутер клиентский: в `index.html` должен быть `<router-view></router-view>`, а отдельные `.html`-файлы — это шаблоны компонентов, а не отдельные документы. В history-режиме сервер должен отдавать `index.html` на все пути; для статического хостинга удобнее `createWebHashHistory()`.
- При переходе текущий компонент маршрута размонтируется и монтируется заново (включая layout-компоненты), поэтому локальное состояние страницы сбрасывается. Общие данные и авторизацию храните в сторе.
- Если набор доступных страниц меняется во время работы, используйте `router.addRoute()` / `router.removeRoute()`.

### Guards, redirect и 404

```js
const router = Pulse.createRouter({
  routes: [
    { path: '/login', name: 'login', component: LoginPage },
    { path: '/private', meta: { requiresAuth: true }, component: PrivatePage },
    { path: '/old', redirect: '/new' },
    { path: '/old-user/:id', redirect: to => ({ name: 'user', params: { id: to.params.id } }) },
    {
      path: '/checkout',
      beforeEnter(to) {
        if (!cart.items.length) return { name: 'home' }; // redirect
        if (locked) return false;                        // отмена
        return true;
      },
      component: CheckoutPage
    }
  ]
});

router.beforeEach((to, from) => {
  if (to.meta.requiresAuth && !auth.user) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
});

router.afterEach((to, from, failure) => {
  if (failure) console.warn(failure.type, failure.to.fullPath);
});
```

- `false` из guard-а отменяет навигацию, location-объект/строка — перенаправляет.
- `beforeEach` вызывается для каждой навигации, `beforeEnter` — при входе в конкретную запись.
- `afterEach` получает `failure` (`aborted`, `cancelled`, `duplicated`, `redirected`, `error`).
- Ошибки guard-ов и lazy-загрузки доступны через `router.onError(fn)`; `push()`/`replace()` в этом случае отклоняются.

404 можно задать catch-all-маршрутом или отдельно:

```js
router.setNotFound({
  component: { $name: 'page-404', $html: '<h1 data-route-focus>Страница не найдена</h1>' }
});
```

`setNotFound` создаёт маршрут `/:pathMatch(.*)*` с именем `pulse-not-found`.

### Lazy-маршруты

```js
{
  path: '/users/:id',
  name: 'user',
  component: () => import('./pages/UserPage.js')
}
```

Модуль может экспортировать компонент через `default`, `{ component }` или сам объект компонента. Загрузка кэшируется на записи маршрута, повторный переход не загружает модуль заново.

### Скролл, фокус, title и анонсы

После навигации роутер:

1. обновляет `document.title`, если в `meta.title` задана строка;
2. вызывает `scrollBehavior` (или прокручивает к `#hash`, сохранённой позиции, либо наверх);
3. переводит фокус на `[data-route-focus]` → `[autofocus]` → `h1` → `[role="main"]` → `main` → корень view;
4. отправляет сообщение в `aria-live` (`meta.announce`, иначе `meta.title`).

```js
const router = Pulse.createRouter({
  focusOnInitial: false,    // начальная загрузка не трогает фокус (по умолчанию)
  announceOnInitial: false, // и не анонсирует (по умолчанию)
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition; // back/forward
    if (to.hash) return { el: to.hash, behavior: 'smooth' };
    return { left: 0, top: 0 };
  },
  routes: [{
    path: '/users/:id',
    meta: {
      title: 'Пользователь',
      announce: 'Открыта страница пользователя',
      focus: '[data-route-focus]',
      live: 'polite',          // 'assertive' для важных переходов
      requiresAuth: true
    },
    component: UserPage
  }]
});
```

Отключить поведение для маршрута: `meta: { focus: false }` или `meta: { announce: false }`. Функция `focus`/`announce` получает `(to, from, router)` и может вернуть `false`, селектор/элемент или строку.

`scrollBehavior` может вернуть `{ left, top }`, `{ x, y }`, `{ el: '#id' | element, behavior }`, `false` или `savedPosition`. При `prefers-reduced-motion: reduce` роутер и `focusElement` используют `behavior: 'auto'`.

### Программная навигация и ошибки

```js
const failure = await router.push('/private');
if (Pulse.isNavigationFailure(failure, Pulse.NavigationFailureType.aborted)) {
  // guard вернул false
}

router.go(-1);
router.back();
router.forward();
router.stop(); // отписаться от popstate/hashchange
```

`router.getRoutes()`, `router.hasRoute(name)`, `router.addRoute(route)` / `router.addRoute(parentName, route)` и `router.removeRoute(name | record)` позволяют менять таблицу маршрутов во время работы. `addRoute`/`removeRoute` возвращают функцию очистки/boolean.

---

## Доступность (a11y)

Модуль `Pulse.a11y` не зависит от роутера, но роутер использует его для фокуса и анонсов навигации.

### Фокус и focus trap

```js
const trap = Pulse.a11y.createFocusTrap(dialog, {
  initialFocus: '[data-autofocus]', // селектор или элемент
  returnFocus: true,                // вернуть фокус туда, откуда открыли
  escapeDeactivates: true,
  onEscape(event, deactivate) {
    event.preventDefault();
    closeDialog();
    deactivate('escape');
  }
});

// Позже:
trap.deactivate(); // снять обработчики и вернуть фокус
trap.activate();   // включить снова
```

- `Pulse.a11y.getFocusable(container)` учитывает `disabled`, `hidden`, `aria-hidden="true"`, `inert`, `tabindex`, ссылки без `href`, `input[type=hidden]`; положительный `tabindex` сортируется вперёд.
- `focusElement(target, { scroll, behavior, tabindex })` добавляет `tabindex="-1"`, если элемент не фокусируем, и снимает его после `blur`.
- `focusFirst(container)`, `saveFocus()`, `restoreFocus(target)`.
- `Pulse.a11y.hideOthers(element)` помечает соседние ветки `aria-hidden="true"`/`inert` и возвращает функцию восстановления.
- `Pulse.a11y.lockScroll()` блокирует прокрутку `body` и возвращает `unlock()`; вложенные вызовы учитываются счётчиком.

### Модальные окна

```js
const modal = Pulse.a11y.createModal('#settings', {
  labelledBy: 'settings-title',
  describedBy: 'settings-description',
  initialFocus: '[data-autofocus]',
  closeOnBackdrop: true,
  closeOnEscape: true,
  hideBackground: true,
  lockScroll: true,
  restoreFocus: true,
  onOpen(controller) { /* ... */ },
  onClose(reason) { /* reason: 'escape' | 'backdrop' | ... */ }
});

modal.close();
modal.open();
modal.toggle();
```

`createModal` выставляет `role="dialog"`, `aria-modal="true"`, `aria-labelledby`/`aria-describedby`, убирает `hidden` при открытии, скрывает фон, блокирует скролл и запирает фокус. После закрытия восстанавливаются исходные атрибуты, `hidden` и фокус. `Pulse.a11y.modal` — алиас `createModal`.

### Анонсы для скринридеров

```js
Pulse.a11y.announce('Задача сохранена');
Pulse.a11y.announce('Ошибка сети', { politeness: 'assertive' });
Pulse.a11y.announce('Загрузка…', { timeout: 0 }); // не очищать автоматически
Pulse.a11y.clearAnnouncements();
```

Первый вызов создаёт скрытый регион `role="status"`/`role="alert"` с `aria-live` и `aria-atomic="true"` в `document.body`. Повторный одинаковый текст перезаписывается с небольшой задержкой, чтобы скринридер озвучил его снова. По умолчанию текст очищается через 7 секунд; `timeout: 0` оставляет его до следующего анонса.

### `prefers-reduced-motion`

```js
if (Pulse.a11y.prefersReducedMotion()) {
  // без анимаций
}

const off = Pulse.a11y.onReducedMotionChange(reduced => {
  root.classList.toggle('no-motion', reduced);
}, { immediate: true });
off();

Pulse.a11y.motionSafe(
  () => element.animate(frames, { duration: 300 }),
  () => element.classList.add('is-visible')
);
```

`motionSafe(fn, fallback)` вызывает `fallback` при включённом reduced motion; без fallback возвращает `undefined`.

### Доступные паттерны

**`data-if`.** Не удаляйте элемент, на котором сейчас фокус. Держите триггер в DOM и управляйте `aria-expanded`/`aria-controls`; для важных изменений отправляйте `Pulse.a11y.announce(...)`. Раскрывающийся блок лучше делать `role="region"` с заголовком и `aria-labelledby`, а не просто `<div>`.

```html
<button data-click="toggle" data-attr-aria-expanded="open" aria-controls="details">Подробнее</button>
<div id="details" data-if="open" role="region" aria-label="Подробности">…</div>
```

Если `data-if` удаляет узел с фокусом (например, закрывается меню), перед удалением сохраните фокус через `saveFocus()` или переместите его на логичный элемент (`focusFirst`, `focusElement`). При частых переключениях предпочитайте `data-show`, чтобы не терять фокус и состояние полей.

**`data-for`.** Всегда задавайте стабильный `data-key`. Используйте семантические `<ul>/<ol>` и `role="list"` при необходимости. Кнопки внутри элемента подписывайте именем элемента, а не только «Удалить»: `aria-label="'Удалить ' + item.title"` (через `data-attr-aria-label`). Если удаляете элемент, на котором был фокус, переведите фокус на следующий элемент или на контейнер списка и анонсируйте изменение количества.

```html
<ul>
  <li data-for="item in items" data-key="item.id">
    <span>${item.title}</span>
    <button data-click="remove:item" data-attr-aria-label="removeLabel:item">✕</button>
  </li>
</ul>
<p role="status" aria-live="polite">${items.length} задач</p>
```

**Роутер.** Добавьте skip-link к `<main id="main">`, держите один `h1` на страницу и помечайте его `data-route-focus` (или задайте `meta.focus`). Роутер сам обновит title и анонсирует переход. Не фокусируйте весь корень приложения и не сбрасывайте фокус на `body`; для модальных переходов используйте focus trap. Ссылки навигации получают `aria-current="page"` автоматически. Для lazy-маршрутов можно показывать `aria-busy="true"` на контейнере и анонсировать загрузку через `router.beforeEach`/`afterEach`.

---

## Стили компонентов

### `$style` и scoped CSS

```js
Pulse.component({
  $name: 'x-card',
  $style: `
    .card { padding: 1rem; border-radius: var(--radius-box, 8px); }
    .card > h2 { margin: 0 0 .5rem; }
    .card::before { content: ""; }
    :global(.app-shell) .card { border: 1px solid currentColor; }
  `,
  $html: '<section class="card"><h2><slot name="title"></slot></h2><slot></slot></section>'
});
```

Все элементы шаблона получают атрибут `data-pulse-scope-<id>`, а селекторы компилируются в `.card[data-pulse-scope-<id>]`. Слот-контент родителя не получает scope дочернего компонента. Статические стили вставляются один раз на компонент и переиспользуются всеми экземплярами; `$style`-функция пересчитывается реактивно.

Формы `$style`:

```js
$style: '.card { color: red }',
$style: ['.card { color: red }', { '.card:hover': { color: 'blue' } }],
$style() { return { '.card': { color: this.$props.color } }; },
$globalStyle: 'body { margin: 0 }', // без scope
$styleScoped: '...',                // явный scoped-алиас
$styleGlobal: '...',                // явный global-алиас
$styles: {
  scoped: '.card { /* ... */ }',
  global: 'body { /* ... */ }',
  media: '(min-width: 600px)',
  supports: '(display: grid)',
  layer: 'components',
  nonce: '...'
}
```

`$styles` без `scoped`/`global` используется только как объект настроек (`media`, `supports`, `layer`, `nonce`) для `$style`. `:global(...)` оставляет селектор глобальным, но остальные селекторы в том же правиле продолжают скоупиться. CSS-объекты поддерживают camelCase (`fontSize`) и at-rules (`@media`, `@supports`, `@layer`); вложенные правила рекурсивно скоупируются.

### Прямое управление CSS

```js
const record = Pulse.styles.inject('.badge { color: red }', {
  id: 'badge',
  scope: 'badge-scope',       // добавит [data-pulse-scope-badge-scope]
  media: '(min-width: 600px)',
  layer: 'components',
  nonce: window.__CSP_NONCE
});

record.update('.badge { color: blue }');
record.remove();
Pulse.styles.remove('badge');
Pulse.styles.clear();

Pulse.styles.css({ color: 'red', fontSize: '12px' });
Pulse.styles.scopeCss('h1 { color: red }', 'data-pulse-scope-1');
Pulse.styles.scope('.card { color: red }', 1);

Pulse.styles.href('/assets/print.css', { media: 'print' });
```

`Pulse.styles.list()` возвращает записи, `Pulse.styles.get(id)` — одну запись, `Pulse.styles.sheets` — Map. При CSP с `style-src` задайте nonce один раз:

```js
Pulse.styles.setNonce(document.querySelector('meta[name="csp-nonce"]').content);
```

### Pulsar: utility-классы

`pulsar.js` лежит рядом с `pulse.js` и работает как обычный UMD-скрипт или CJS-модуль. Глобальное имя — `Pulsar`, в Pulse — `Pulse.pulsar`.

```html
<script src="pulse.js"></script>
<script src="pulsar.js"></script>
<!-- pulsar сам вызовет Pulse.styles.use(...) -->
```

```js
const Pulsar = require('./pulsar.js');
Pulse.styles.use(Pulsar);

// включить автоматическую генерацию CSS для классов в разметке
const watcher = Pulse.styles.enableUtilities(); // MutationObserver + первичный scan
// watcher.scan();
// watcher.stop();
```

```html
<div class="p-4 bg-$primary rounded-$radius-box text-$primary-content">…</div>
```

Правила Pulsar используют `$`-переменные: `p-4` → `padding: 4rem`, `bg-$primary` → `background-color: var(--primary)`, `rounded-$radius-box` → `border-radius: var(--radius-box)`. `enableUtilities()` не переписывает классы, а добавляет `<style>`-правила для распознанных utility-токенов. Сканирование можно ограничить контейнером и отключить observer:

```js
const watcher = Pulse.styles.enableUtilities({ root: panel, observe: false });
```

Ручные helpers:

```js
Pulse.styles.apply('p-4 bg-$primary');        // "padding: 4rem; background-color: var(--primary)"
Pulse.styles.utilityCss('p-4');               // без обёртки
const cls = Pulse.styles.utilityClass('p-4'); // класс + инжект CSS
Pulse.styles.utility('p-4');                  // алиас utilityClass
```

Внутри `$style` можно переиспользовать Pulsar без отдельного CSS-файла:

```js
Pulse.component({
  $name: 'x-pulsar-card',
  $style() {
    return '.pulsar-card { ' + Pulse.styles.apply('p-4 bg-$primary rounded-$radius-box') + ' }';
  },
  $html: '<div class="pulsar-card"><slot></slot></div>'
});
```

`styles.use(plugin)` принимает любой объект с методами `apply`/`css` и опционально `{ utilities: true }`. `Pulse.pulsar` — текущая подключённая библиотека.

### Pulsar: свои `vars` и `rules`

Pulsar поставляется с готовыми картами `Pulsar.defaults.vars` и `Pulsar.defaults.rules`; активные карты доступны как `Pulsar.vars` и `Pulsar.rules`. Их можно расширять, заменять или использовать в изолированном инстансе. `defaults` возвращает копии, поэтому их можно безопасно изменять и передавать в `create()`.

```js
// 1. Расширить глобальный инстанс
Pulse.pulsar.configure({
  vars: {
    '$brand': 'var(--brand)',
    '$brand-content': 'var(--brand-content)'
  },
  rules: {
    'bg-$': [['background-color', '$']],
    'brand-$': { color: 'var(--brand-$)' },
    'shadow-$': [['box-shadow', '0 0 $px var(--brand)']]
  }
});

Pulse.styles.apply('p-4 bg-$brand brand-2');
```

- `vars` — карта `{ '$name': 'css-value' }`. Переменные заменяются в строке классов до сопоставления правил; более длинные имена имеют приоритет.
- `rules` — карта `{ 'pattern': declarations }`. Поддерживаются:
  - массив пар: `'p-$': [['padding', '$rem']]`;
  - одна пара: `'tag': ['color', 'red']`;
  - объект: `'brand-$': { color: 'var(--brand-$)' }`;
  - функция в значении: `'shadow-$': [['box-shadow', (value) => '0 0 ' + value + 'px var(--brand)']]`.
- В шаблоне значения `$` заменяется на динамическую часть класса; `$rem`, `$px` и т.п. добавляют единицу, если у значения ещё нет единицы или `var(...)`.
- Шаблон ключа может содержать не более одного `$`.
- Более специфичный шаблон выигрывает: `gap-x-4` даёт `column-gap: 4rem`, а не `gap: x-4rem`.

```js
// 2. Изолированный инстанс: не меняет глобальный
const appPulsar = Pulse.pulsar.create({
  vars: { '$ink': 'var(--ink)' },
  rules: { 'ink-$': [['color', '$']] }
});
appPulsar.apply('p-4 ink-$ink');

// 3. Полностью свой набор без готовых правил
const tiny = Pulse.pulsar.create({
  extend: false,
  vars: { '$ink': 'var(--ink)' },
  rules: { 'ink-$': [['color', '$']] }
});

// 4. Взять готовые карты из пакета
const defaults = Pulse.pulsar.defaults;
const withDefaults = Pulse.pulsar.create({
  extend: false,
  vars: defaults.vars,
  rules: defaults.rules
});

// 5. Разовые vars/rules без изменения инстанса
Pulse.pulsar.apply('tag', {
  braces: false,
  extend: false,
  rules: { 'tag': [['color', 'red']] }
});

// То же через styles.apply(): braces по умолчанию выключены
Pulse.styles.apply('tag', {
  extend: false,
  rules: { 'tag': [['color', 'red']] }
});

// 6. Сброс глобального инстанса к готовым правилам пакета
Pulse.pulsar.reset();
```

`configure()` дополняет текущие карты, `replace: true` очищает их перед добавлением, `reset()` возвращает готовые карты пакета, `setVars()`/`setRules()` заменяют карту целиком. Прямая мутация также работает и сбрасывает внутренний кэш:

```js
Pulse.pulsar.vars['$brand'] = 'var(--brand)';
Pulse.pulsar.rules['brand-$'] = [['color', 'var(--brand-$)']];
```

Через `Pulse.styles.use()` можно сразу передать настройки:

```js
Pulse.styles.use(Pulse.pulsar, {
  vars: { '$brand': 'var(--brand)' },
  rules: { 'brand-$': [['color', 'var(--brand-$)']] },
  utilities: true
});
```

`Pulse.styles.use(customPulsar)` переключает библиотеку на изолированный инстанс.

### Tailwind и другие CSS-библиотеки

Tailwind работает как обычно: подключите собранный CSS через `<link>` или `Pulse.styles.href(...)`, а utility-классы оставьте в разметке. Pulse не переписывает атрибут `class`, поэтому `flex`, `items-center`, `md:grid-cols-2` и arbitrary-значения применяются браузером.

```html
<link rel="stylesheet" href="/assets/tailwind.css">
<!-- или -->
<script>
  Pulse.styles.href('/assets/tailwind.css', { id: 'tailwind' });
</script>
```

```js
Pulse.component({
  $name: 'x-toolbar',
  $style: '.toolbar { display: flex; gap: .5rem; }', // scoped-дополнение
  $html: '<div class="toolbar flex items-center gap-2"><slot></slot></div>'
});
```

Pulse не выполняет JIT-генерацию Tailwind: классы должны быть собраны Tailwind CLI/PostCSS на этапе сборки. Для компонентных CSS-файлов используйте обычный импорт в сборщике или `Pulse.styles.href()`. Scoped-стили и глобальные utility-классы не конфликтуют: scope добавляет атрибут только к селекторам из `$style`, а классы Tailwind остаются глобальными.

Для сторонних библиотек, которые генерируют CSS из классов (например, собственный аналог Pulsar), достаточно адаптера:

```js
Pulse.styles.use({
  apply(classes) { return myCssGenerator(classes); }, // строка деклараций
  css(object) { return objectToCss(object); }
});
```

---

## Ошибки и безопасность

### `<pulse-error-boundary>`

Граница ловит ошибки рендера, эффектов и обработчиков внутри своего поддерева и показывает fallback:

```html
<pulse-error-boundary>
  <section class="content">
    <app-dashboard></app-dashboard>
  </section>

  <template data-slot="fallback">
    <div class="error">
      <b>Что-то пошло не так</b>
      <p data-text="$error.message"></p>
      <pre data-text="$errorStack"></pre>
      <button data-click="$reset">Повторить</button>
    </div>
  </template>
</pulse-error-boundary>
```

- `$error` — нормализованный `Error`;
- `$errorInfo` — источник (`data-on-click`, `$computed`, ...);
- `$errorStack` — компонентный стек;
- `$reset()` — очистить ошибку и перерендерить контент.

Границы могут быть вложенными. Соседние поддеревья продолжают работать.

### CSP и DSL

DSL не использует `eval`/`new Function`: разрешены только пути, литералы, вызовы методов и whitelisted-глобалы (`Math`, `JSON`, `Date`, ...). Это совместимо с CSP без `unsafe-eval`.

Заблокированы:

- сегменты `__proto__`, `prototype`, `constructor`;
- доступ к `window`/`document`/`location`/`localStorage` из DSL (`windowGlobals: false`);
- inline-атрибуты `on*`, `srcdoc` и `data-attr-on*`;
- URL-схемы `javascript:`, `vbscript:`, `data:text/html` и подобные;
- запись в readonly-поля и `$props`.

`data-html` и `$html` по умолчанию вставляют разметку как есть — пропускайте недоверенный контент через `sanitizeHTML`:

```js
Pulse.config.sanitizeHTML = html => DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });

Pulse.config.urlPolicy = (url, attr) => {
  if (attr === 'href' && url.startsWith('https://')) return true;
  return false;
};
```

`urlPolicy` может вернуть `true` (разрешить), `false` (запретить) или строку-замену. При включённых Trusted Types библиотека создаёт `TrustedHTML` через политику `pulse`.

> CSP-политика: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`. `unsafe-eval` не требуется.

---

## Приложения

`Pulse.*` — это приложение по умолчанию. Для изоляции создайте собственные:

```js
const app = Pulse.createApp({
  config: {
    errorHandler(err, info) { console.error(info, err); },
    sanitizeHTML: html => DOMPurify.sanitize(html)
  }
});

app.component({
  $name: 'ui-counter',
  $props: { label: '' },
  $html: '<button data-click="inc">${$props.label}: ${count}</button>',
  count: 0,
  inc() { this.count++; }
});

app.register('store', Pulse.state({ items: [] }));
app.provide('http', httpClient);
app.use(myPlugin);
app.mount('#app1');
```

Каждое приложение хранит собственные `components`, `globals`, `provides`, `refs`, `selectSyncs` и `config`. Два приложения на одной странице не видят локальные компоненты и глобалы друг друга.

Глобальные компоненты, зарегистрированные через `Pulse.component()`, доступны всем приложениям, включая созданные после регистрации. Локальный `app.component()` перекрывает глобальный компонент только внутри своего приложения:

```js
import 'pulse-core/ui'; // ui-button и ui-icon зарегистрированы через Pulse.component() глобально

const app = Pulse.createApp(); // app.component(button) уже не нужен
app.mount('#app');
```

Методы приложения:

| Метод | Назначение |
|---|---|
| `app.component(def)` / `app.component('x-tag', def)` | локальная регистрация компонента (перекрывает глобальный) |
| `app.register(name, value)` | глобал DSL |
| `app.registerGlobals({ ... })` | несколько глобалов сразу |
| `app.provide(key, value)` / `app.use(plugin)` | provide/inject и плагины |
| `app.mount(target)` | смонтировать в элемент или селектор |
| `app.unmount(target?)` | размонтировать всё приложение или один контейнер |
| `app.refs` | корневые `data-ref` |
| `app.nextTick()` / `app.flushSync()` | планировщик |

### Монтирование и восстановление DOM

```js
Pulse.mount(document.querySelector('#app')); // → запись монтирования
Pulse.unmount();                             // снять и восстановить исходный DOM
```

`restoreDom: true` (по умолчанию) сохраняет снапшот исходных узлов до компиляции. После `unmount()` контент хоста возвращается к исходному виду, поэтому `mount → unmount → mount` работает многократно. Отключить:

```js
Pulse.config.restoreDom = false; // деструктивное размонтирование
```

`mount()` можно вызывать для нескольких контейнеров; каждый вызов возвращает независимую запись. Повторный `mount()` того же хоста в одном приложении сначала размонтирует предыдущую запись.

### Конфигурация

```js
Pulse.config.errorHandler = (err, info, meta) => { /* ... */ };
Pulse.config.strict = true;              // предупреждения о подозрительных шаблонах
Pulse.config.windowGlobals = false;      // запрет доступа к window из DSL
Pulse.config.legacyGlobals = false;      // window.state / window.component
Pulse.config.autoMount = false;          // автомонтирование body
Pulse.config.sanitizeHTML = null;        // хук очистки data-html/$html
Pulse.config.urlPolicy = null;           // (url, attr) => boolean | string
Pulse.config.restoreDom = true;          // снапшот DOM при unmount
Pulse.config.trustedTypes = true;        // Trusted Types, если доступны
Pulse.config.profiler = null;            // { onRender, onCommit, ... }
Pulse.config.performanceMarks = false;   // performance.mark('pulse:...')
```

Для `createApp` конфигурация передаётся в `{ config: { ... } }` и копируется при создании приложения. Глобальный `Pulse.config` остаётся конфигурацией приложения по умолчанию.

---

## Обновления и планировщик

Дождаться применения обновлений:

```js
store.items.push({ id: 1, title: 'Новая' });
await Pulse.nextTick();
console.log(document.querySelectorAll('li').length);
```

Применить всё синхронно (например, перед измерением DOM):

```js
Pulse.flushSync(() => {
  store.filter = 'done';
  store.page = 0;
});
// DOM уже обновлён
```

Сгруппировать мутации (эффекты выполнятся один раз):

```js
Pulse.batch(() => {
  store.filter = 'done';
  store.page = 0;
  store.query = '';
});
```

Низкоприоритетные обновления — в следующей макрозадаче:

```js
Pulse.startTransition(() => { store.heatmap = buildLargeMatrix(); });
```

> `$watch` с `flush: 'sync'` остаются синхронными и внутри `batch` — пакет касается эффектов рендера.

Свой реактивный эффект вне шаблона:

```js
const stop = Pulse.effect(() => {
  document.title = `Задач: ${store.left}`;
});
stop.destroy();

const stopWatcher = Pulse.watchEffect(() => {
  console.log(store.query);
});

const scope = Pulse.effectScope();
scope.run(() => {
  Pulse.watchEffect(() => { /* ... */ });
  Pulse.onScopeDispose(() => { /* cleanup */ });
});
scope.stop(); // останавливает всё внутри
```

---

## Полный пример

Одностраничный список задач: форма, фильтры, keyed-список, сохранение в `localStorage`.

```html
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <title>Pulse • Задачи</title>
  <style>
    body { font: 16px/1.5 system-ui, sans-serif; max-width: 640px; margin: 40px auto; }
    ul { list-style: none; padding: 0; }
    li { display: flex; gap: 8px; align-items: center; padding: 4px 0; }
    li.done span { text-decoration: line-through; opacity: .5; }
    .row { display: flex; gap: 8px; }
    .active { font-weight: 700; }
    .muted { color: #777; }
  </style>
</head>
<body>
  <h1>Задачи</h1>

  <form class="row" data-on-submit.prevent="store.add">
    <input data-ref="draft" data-model.trim="store.draft" placeholder="Что нужно сделать?">
    <button type="submit" data-attr-disabled="store.emptyDraft">Добавить</button>
  </form>

  <p class="row">
    <button data-click="store.setFilter:'all'"    data-class="store.filterClass:'all'">Все</button>
    <button data-click="store.setFilter:'active'" data-class="store.filterClass:'active'">Активные</button>
    <button data-click="store.setFilter:'done'"   data-class="store.filterClass:'done'">Готовые</button>
  </p>

  <p data-if="store.loading">Загрузка…</p>
  <p data-else-if="store.empty" class="muted">Список пуст</p>
  <ul data-else>
    <li data-for="store.visible"
        data-item="item"
        data-key="item.id"
        data-class="store.rowClass:item">
      <input type="checkbox" data-model="item.done">
      <span>${item.title}</span>
      <button data-click="store.remove:item">✕</button>
    </li>
  </ul>

  <p class="muted">Осталось ${store.left} из ${store.total}</p>
  <button data-click="store.clearDone" data-show="store.doneCount">Удалить выполненные</button>

  <script src="pulse.js"></script>
  <script>
    const store = Pulse.state({
      items: [],
      draft: '',
      filter: 'all',
      loading: true,

      $computed: {
        total()      { return this.items.length; },
        doneCount()  { return this.items.filter(i => i.done).length; },
        left()       { return this.total - this.doneCount; },
        emptyDraft() { return this.draft.length === 0; },
        visible() {
          if (this.filter === 'active') return this.items.filter(i => !i.done);
          if (this.filter === 'done')   return this.items.filter(i => i.done);
          return this.items;
        },
        empty() { return this.visible.length === 0; }
      },

      $watch: {
        items() {
          localStorage.setItem('pulse.todo', JSON.stringify(Pulse.toRaw(this.items)));
        }
      },

      $init() {
        try {
          this.items = JSON.parse(localStorage.getItem('pulse.todo') || '[]');
        } catch (e) {
          this.items = [];
        }
        this.loading = false;
      },

      add() {
        if (!this.draft) return;
        this.items.push({ id: Date.now(), title: this.draft, done: false });
        this.draft = '';
        Pulse.refs.draft.focus();
      },

      remove(item) {
        const i = this.items.findIndex(x => x.id === item.id);
        if (i >= 0) this.items.splice(i, 1);
      },

      clearDone() {
        this.items = Pulse.toRaw(this.items).filter(i => !i.done);
      },

      setFilter(f)   { this.filter = f; },
      filterClass(f) { return this.filter === f ? 'active' : ''; },
      rowClass(item) { return item.done ? 'done' : ''; }
    });

    Pulse.register('store', store);
    Pulse.mount(document.body);
  </script>
</body>
</html>
```

---

## Организация большого проекта

```
src/
  vendor/pulse.js
  store/
    index.js
    tasks.js
  components/
    index.js
    ui-input.js
    todo-list.js
  main.js
```

```js
// store/index.js
const Pulse = window.Pulse;
export const store = Pulse.state({ /* ... */ });
```

```js
// components/todo-list.js
const Pulse = window.Pulse;
Pulse.component({ $name: 'todo-list', /* ... */ });
```

```js
// main.js
import './vendor/pulse.js';
import { store } from './store/index.js';
import './components/index.js';

const Pulse = window.Pulse;

Pulse.config.autoMount = false;
Pulse.config.strict = true;
Pulse.config.errorHandler = (err, info) => reportToMonitoring(err, info);

Pulse.registerGlobals({ store, api, format });
Pulse.mount(document.querySelector('#app'));
```

Рекомендации:

1. **Один стор на домен**, не «бог-объект»: `tasks`, `ui`, `session`. Регистрируйте их явно.
2. **Никакой логики в атрибутах** — только пути и вызовы. Всё остальное в `$computed` / методах.
3. **Всегда `data-key`** для списков с полями ввода и дочерними компонентами.
4. **Компоненты общаются вниз пропсами, вверх событиями** (`$emit`), а не через глобальный стор, если это локальный UI.
5. **Освобождайте ресурсы**: сторонние подписки — в `$beforeUnmount`, динамические сторы — `Pulse.dispose(store)`.
6. **`Pulse.config.strict = true`** в dev — опечатки в именах будут видны сразу.

---

## Отладка и ошибки

```js
Pulse.config.errorHandler = (err, info) => {
  console.error('[Pulse]', info, err);
};

Pulse.config.strict = true;
```

Типичные сообщения и причины:

| Сообщение | Причина |
|---|---|
| `имя не найдено: store` | стор не зарегистрирован (`Pulse.register`) |
| `data-model требует путь вида store.field` | цель модели — одиночный сегмент (`$value`, `count`) |
| `неверный data-class` | в атрибуте объектный литерал или оператор — вынесите в computed |
| `$computed конфликтует с полем` | одно имя у данных и вычисляемого поля |
| `поле только для чтения` | присваивание `$computed`, `$props` или readonly-стора |
| `обязательный пропс не передан` | нет атрибута для пропа с `required: true` |
| `цикл обновлений прерван` | эффект/вотчер мутирует собственную зависимость |
| `запрещённый сегмент пути` | `__proto__`, `constructor`, `prototype` в DSL |
| `небезопасный URL заблокирован` | схема не прошла `urlPolicy`/allowlist |
| `data-key` | дубликат или отсутствие ключа в `data-for` |

---

## Производительность

- **`data-key`** для списков — самый большой выигрыш.
- **`data-show`** вместо `data-if` для частых переключений (поддерево не пересоздаётся).
- **`$computed`** кэшируются: используйте их для тяжёлых вычислений вместо повторного расчёта в методах.
- **`Pulse.batch()`** при массовых обновлениях.
- **`Pulse.markRaw()`** для больших неизменяемых структур и сторонних объектов.
- **`$watch` с конкретным ключом**, а не `''` на весь крупный стор: наблюдатели синхронны по умолчанию и выполняются на каждую мутацию. Для редких обновлений используйте `{ flush: 'post' }`.
- **`flushSync()`** только перед измерением DOM: он отключает пакетность.
- Не держите в сторе DOM-узлы и классы-инстансы без `markRaw`.

---

## Ограничения

- Реактивны plain-объекты, массивы, `Map` и `Set`; `Date`, `RegExp` и экземпляры классов — нет.
- `data-for` итерирует только по массивам (объекты и диапазоны не поддерживаются).
- В выражениях нет операторов, тернарника и литералов объектов/массивов.
- Цель `data-model` — путь из ≥ 2 сегментов.
- Пропсы однонаправленные и readonly; компонент не видит скоуп родителя (кроме слотов).
- `$html` и `data-html` вставляют HTML как есть — только доверенный контент или `sanitizeHTML`.
- Нет SSR/гидрации и встроенных transition/teleport. Роутер поддерживает memory-history, но серверный рендер компонентов не выполняется.
- CSS компонентов вставляется в `<head>`; при строгом CSP задайте nonce через `Pulse.styles.setNonce()`.
- Обёртка компонента использует `display: contents`.

---

## API-шпаргалка

```js
// Данные
Pulse.state(def)                      // реактивное хранилище
Pulse.watch(store, key|null, fn, opts)// → unwatch()
Pulse.dispose(store)                  // снять watch/computed
Pulse.toRaw(value)                    // снять прокси
Pulse.markRaw(obj)                    // исключить из реактивности
Pulse.isReactive(value)               // → boolean
Pulse.isReadonly(value)               // → boolean
Pulse.isShallow(value)                // → boolean
Pulse.readonly(value)                 // readonly-представление
Pulse.shallowReactive(value)          // реактивность только верхнего уровня

// Приложения
Pulse.createApp(options)              // → app { component, register, mount, ... }
Pulse.component(def)                  // глобальный компонент для всех приложений
Pulse.mount(el?)                      // → запись { host, refs, nodes, ... }
Pulse.unmount(target?)
Pulse.refs                            // корневые data-ref
Pulse.app                             // приложение по умолчанию

// Планировщик
Pulse.nextTick(fn?)                   // → Promise
Pulse.flushSync(fn?)                  // применить всё синхронно
Pulse.batch(fn)                       // пакет мутаций
Pulse.startTransition(fn)             // низкоприоритетный пакет
Pulse.effect(fn, options?)            // → { destroy() }
Pulse.watchEffect(fn)                 // → stop()
Pulse.effectScope()                   // → { run, stop, on }
Pulse.onScopeDispose(fn)              // cleanup текущего scope

// Маршрутизация
Pulse.createRouter(options)           // → router
Pulse.createWebHistory(base?)
Pulse.createWebHashHistory(base?)
Pulse.createMemoryHistory(initial?)
Pulse.useRouter(app, router)          // app.use(router)
Pulse.isNavigationFailure(result, type?)
Pulse.NavigationFailureType            // aborted, cancelled, duplicated, redirected, error
router.push/replace/resolve/href/isActive/back/forward/go
router.beforeEach/afterEach/onError   // beforeEnter — в конфиге маршрута
router.currentRoute, router.getRoutes(), router.addRoute(), router.removeRoute()

// Доступность
Pulse.a11y.getFocusable(container)
Pulse.a11y.focusElement(target, opts?) // focusFirst, saveFocus, restoreFocus
Pulse.a11y.createFocusTrap(container, opts?)
Pulse.a11y.announce(text, opts?)       // clearAnnouncements()
Pulse.a11y.createModal(target, opts?)  // modal
Pulse.a11y.hideOthers(el), lockScroll()
Pulse.a11y.prefersReducedMotion()
Pulse.a11y.onReducedMotionChange(fn, opts?)
Pulse.a11y.motionSafe(fn, fallback?)

// Стили
Pulse.styles.inject(css, opts?)        // remove, clear, get, list
Pulse.styles.css(object), scopeCss(css, attr), scope(css, id)
Pulse.styles.href(url, opts?)
Pulse.styles.use(plugin, opts?)        // Pulsar и аналоги
Pulse.styles.apply(utilities, opts?)   // CSS-декларации; разовые vars/rules
Pulse.styles.utilityClass(utilities)   // класс + инжект
Pulse.styles.enableUtilities(opts?)    // scan + MutationObserver
Pulse.styles.setNonce(nonce)
Pulse.pulsar                           // подключённая Pulsar-библиотека
Pulse.pulsar.configure({ vars, rules })// расширить vars/rules
Pulse.pulsar.create({ extend: false }) // изолированный инстанс
Pulse.pulsar.defaults                  // готовые vars/rules пакета

// Имена и настройки
Pulse.register(name, value)
Pulse.registerGlobals({ a, b })
Pulse.config                          // errorHandler, strict, windowGlobals,
                                      // legacyGlobals, autoMount, sanitizeHTML,
                                      // urlPolicy, restoreDom, trustedTypes,
                                      // profiler, performanceMarks
Pulse.version
```

**Служебные ключи определения:** `$name`, `$props`, `$html`, `$value`, `$computed`, `$watch`, `$init`, `$mounted`, `$beforeUnmount`, `$unmounted`, `$provide`, `$inject`, `$emits`, `$errorCaptured`, `$shouldUpdate`, `$style`, `$styleScoped`, `$globalStyle`, `$styleGlobal`, `$styles`, `$styleKey`.

**Доступны в шаблонах:** `$props`, `$value`, `$index`, `$event`, `$refs`, `$el`, `$emit`, `$route`, `$router`, `$params`, `$query`, а также `$error`, `$errorInfo`, `$errorStack`, `$reset` внутри fallback-слота.

