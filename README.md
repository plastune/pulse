# Pulse 3.0

Компактная реактивная UI-библиотека без зависимостей и без сборки: один файл, `Proxy`-реактивность, декларативные шаблоны прямо в HTML, изолированные приложения и компоненты с собственным состоянием.

---

## Возможности

- **Реактивное хранилище** — глубокие `Proxy` для plain-объектов, массивов, `Map` и `Set`; кэшируемые вычисляемые поля, наблюдатели с `immediate`/`once`/`deep`/`flush`, `readonly`, `shallowReactive`.
- **Шаблоны в HTML** — интерполяция `${...}`, условия с `else`-цепочками, keyed-списки (LIS-реконсиляция), классы, стили, атрибуты, события, двусторонние формы.
- **Компоненты** — свои теги, readonly-пропсы с валидацией, локальное состояние, именованные и scoped-слоты, события `$emit`, полный жизненный цикл, `provide`/`inject`, `$shouldUpdate` и `memo()`.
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

    // 3.0: автоматическое монтирование выключено по умолчанию.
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

В 3.0 `window.state` и `window.component` **не создаются** (`legacyGlobals: false`). Для старого кода:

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

Каждое приложение хранит собственные `components`, `globals`, `provides`, `refs`, `selectSyncs` и `config`. Два приложения на одной странице не видят компоненты и глобалы друг друга.

Методы приложения:

| Метод | Назначение |
|---|---|
| `app.component(def)` / `app.component('x-tag', def)` | регистрация компонента |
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
- Нет SSR/гидрации, встроенных transition/teleport/роутера.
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
Pulse.component(def)                  // компонент приложения по умолчанию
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

// Имена и настройки
Pulse.register(name, value)
Pulse.registerGlobals({ a, b })
Pulse.config                          // errorHandler, strict, windowGlobals,
                                      // legacyGlobals, autoMount, sanitizeHTML,
                                      // urlPolicy, restoreDom, trustedTypes,
                                      // profiler, performanceMarks
Pulse.version
```

**Служебные ключи определения:** `$name`, `$props`, `$html`, `$value`, `$computed`, `$watch`, `$init`, `$mounted`, `$beforeUnmount`, `$unmounted`, `$provide`, `$inject`, `$emits`, `$errorCaptured`, `$shouldUpdate`.

**Доступны в шаблонах:** `$props`, `$value`, `$index`, `$event`, `$refs`, `$el`, `$emit`, а также `$error`, `$errorInfo`, `$errorStack`, `$reset` внутри fallback-слота.

