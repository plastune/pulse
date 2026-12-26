'use strict';
/* =========================================================================
   Тесты для Pulse — без сторонних зависимостей.
   Библиотека ожидается по пути ./pulse.js относительно этого файла.
   ========================================================================= */
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

/* =========================================================================
   МИНИМАЛЬНЫЙ DOM-SHIM
   ========================================================================= */
class TEvent {
    constructor(type, init = {}) {
        this.type = type;
        this.bubbles = init.bubbles !== false;
        this.cancelable = init.cancelable !== false;
        this.detail = init.detail;
        this.key = init.key;
        this.target = null;
        this.currentTarget = null;
        this.defaultPrevented = false;
        this._stopProp = false;
        this._stopImm = false;
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() { this._stopProp = true; }
    stopImmediatePropagation() { this._stopProp = true; this._stopImm = true; }
}
class TCustomEvent extends TEvent {
    constructor(type, init = {}) { super(type, init); this.detail = init.detail; }
}

class DOMNode {
    constructor(nodeType) {
        this.nodeType = nodeType;
        this.childNodes = [];
        this.parentNode = null;
    }
    get nodeName() {
        if (this.nodeType === 3) return '#text';
        if (this.nodeType === 8) return '#comment';
        if (this.nodeType === 11) return '#document-fragment';
        return this.tagName;
    }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get children() { return this.childNodes.filter(c => c.nodeType === 1); }
    get nextSibling() {
        if (!this.parentNode) return null;
        const s = this.parentNode.childNodes;
        return s[s.indexOf(this) + 1] || null;
    }
    get previousSibling() {
        if (!this.parentNode) return null;
        const s = this.parentNode.childNodes;
        return s[s.indexOf(this) - 1] || null;
    }
    get isConnected() {
        let n = this;
        while (n) {
            if (global.document && (n === global.document.body || n === global.document.documentElement)) return true;
            n = n.parentNode;
        }
        return false;
    }
    appendChild(child) {
        if (child == null) return child;
        if (child.nodeType === 11) {
            for (const c of [...child.childNodes]) this.appendChild(c);
            return child;
        }
        if (child.parentNode) child.parentNode.removeChild(child);
        child.parentNode = this;
        this.childNodes.push(child);
        return child;
    }
    insertBefore(child, ref) {
        if (ref == null) return this.appendChild(child);
        if (child.nodeType === 11) {
            for (const c of [...child.childNodes]) this.insertBefore(c, ref);
            return child;
        }
        if (child === ref) return child;
        if (child.parentNode) child.parentNode.removeChild(child);
        const i = this.childNodes.indexOf(ref);
        if (i < 0) throw new Error('insertBefore: ref not found');
        this.childNodes.splice(i, 0, child);
        child.parentNode = this;
        return child;
    }
    removeChild(child) {
        const i = this.childNodes.indexOf(child);
        if (i >= 0) {
            this.childNodes.splice(i, 1);
            child.parentNode = null;
        }
        return child;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    replaceChild(newC, oldC) {
        const i = this.childNodes.indexOf(oldC);
        if (i < 0) throw new Error('replaceChild: not found');
        this.insertBefore(newC, oldC);
        this.removeChild(oldC);
        return oldC;
    }
    contains(node) {
        if (node === this) return true;
        for (const c of this.childNodes) if (c.contains && c.contains(node)) return true;
        return false;
    }
    get textContent() { return this.childNodes.map(c => c.textContent || '').join(''); }
    set textContent(v) {
        for (const c of [...this.childNodes]) this.removeChild(c);
        if (v !== '' && v != null) this.appendChild(new TextNode(String(v)));
    }
}

class TextNode extends DOMNode {
    constructor(text) { super(3); this._data = String(text); }
    get data() { return this._data; }
    set data(v) { this._data = String(v); }
    get textContent() { return this._data; }
    set textContent(v) { this._data = String(v); }
    cloneNode() { return new TextNode(this._data); }
}

class CommentNode extends DOMNode {
    constructor(text) { super(8); this._data = String(text); }
    get data() { return this._data; }
    set data(v) { this._data = String(v); }
    get textContent() { return this._data; }
    set textContent(v) { this._data = String(v); }
    cloneNode() { return new CommentNode(this._data); }
}

class DocumentFragment extends DOMNode {
    constructor() { super(11); }
    cloneNode(deep) {
        const f = new DocumentFragment();
        if (deep) for (const c of this.childNodes) f.appendChild(c.cloneNode(true));
        return f;
    }
    querySelectorAll(sel) { return Element.prototype.querySelectorAll.call(this, sel); }
    querySelector(sel) { return Element.prototype.querySelector.call(this, sel); }
}

class CSSStyleDeclaration {
    setProperty(name, value) { this[name] = String(value); }
    removeProperty(name) { delete this[name]; }
    getPropertyValue(name) { return this[name] == null ? '' : String(this[name]); }
    get cssText() {
        return Object.keys(this).map(k => `${k}: ${this[k]}`).join('; ');
    }
}

class ClassList {
    constructor(el) { this.el = el; }
    get _set() { return this.el._classes; }
    _sync() { this.el._attrs.set('class', Array.from(this._set).join(' ')); }
    add(...names) { names.forEach(n => { if (n) this._set.add(n); }); this._sync(); }
    remove(...names) { names.forEach(n => this._set.delete(n)); this._sync(); }
    contains(n) { return this._set.has(n); }
    toggle(n, force) {
        if (force === true) { this.add(n); return true; }
        if (force === false) { this.remove(n); return false; }
        const had = this._set.has(n);
        had ? this.remove(n) : this.add(n);
        return !had;
    }
    get length() { return this._set.size; }
    toString() { return Array.from(this._set).join(' '); }
    [Symbol.iterator]() { return this._set[Symbol.iterator](); }
}

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img',
    'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

class Element extends DOMNode {
    constructor(tagName) {
        super(1);
        this.localName = String(tagName).toLowerCase();
        this.tagName = this.localName.toUpperCase();
        this._attrs = new Map();
        this._classes = new Set();
        this._classList = new ClassList(this);
        this._style = new CSSStyleDeclaration();
        this._listeners = new Map();
        this._value = undefined;
        this._checked = undefined;
        this._selected = false;
        this._innerHTML = '';
    }
    /* ---- attributes ---- */
    get attributes() {
        return Array.from(this._attrs, ([name, value]) => ({ name, value }));
    }
    setAttribute(name, value) {
        name = String(name);
        this._attrs.set(name, String(value));
        if (name === 'class') {
            this._classes = new Set(String(value).split(/\s+/).filter(Boolean));
        }
    }
    getAttribute(name) { return this._attrs.has(name) ? this._attrs.get(name) : null; }
    hasAttribute(name) { return this._attrs.has(name); }
    removeAttribute(name) {
        this._attrs.delete(name);
        if (name === 'class') this._classes.clear();
    }
    get id() { return this.getAttribute('id') || ''; }
    set id(v) { this.setAttribute('id', v); }
    get className() { return Array.from(this._classes).join(' '); }
    set className(v) { this.setAttribute('class', v); }
    get classList() { return this._classList; }
    get style() { return this._style; }
    set style(v) { this._style = v; }
    focus() { if (global.document) global.document.activeElement = this; }
    blur() { if (global.document && global.document.activeElement === this) global.document.activeElement = null; }
    /* ---- form state ---- */
    get type() { return (this._attrs.get('type') || '').toLowerCase(); }
    set type(v) { this.setAttribute('type', v); }
    get value() {
        if (this.localName === 'select') {
            if (this.multiple) return this.options.filter(o => o.selected).map(o => o.value);
            const sel = this.options.find(o => o.selected);
            return sel ? sel.value : '';
        }
        if (this._value !== undefined) return this._value;
        const attr = this.getAttribute('value');
        return attr == null ? '' : attr;
    }
    set value(v) {
        if (this.localName === 'select') {
            if (Array.isArray(v)) {
                const list = v.map(String);
                for (const o of this.options) o.selected = list.includes(o.value);
            } else {
                for (const o of this.options) o.selected = o.value === String(v);
            }
            return;
        }
        this._value = v == null ? '' : String(v);
    }
    get checked() { return this._checked !== undefined ? this._checked : this.hasAttribute('checked'); }
    set checked(v) { this._checked = !!v; }
    get selected() { return this._selected; }
    set selected(v) { this._selected = !!v; }
    get multiple() { return this.hasAttribute('multiple'); }
    set multiple(v) { v ? this.setAttribute('multiple', '') : this.removeAttribute('multiple'); }
    get options() { return this.querySelectorAll('option'); }
    get selectedOptions() { return this.options.filter(o => o.selected); }
    /* ---- innerHTML ---- */
    get innerHTML() { return this._innerHTML; }
    set innerHTML(v) {
        this._innerHTML = String(v);
        for (const c of [...this.childNodes]) this.removeChild(c);
        for (const n of parseHTMLNodes(String(v))) this.appendChild(n);
    }
    get content() { return null; }
    /* ---- events ---- */
    addEventListener(type, fn, opts) {
        if (!this._listeners.has(type)) this._listeners.set(type, []);
        this._listeners.get(type).push({ fn, opts });
    }
    removeEventListener(type, fn) {
        const arr = this._listeners.get(type);
        if (!arr) return;
        const i = arr.findIndex(l => l.fn === fn);
        if (i >= 0) arr.splice(i, 1);
    }
    dispatchEvent(ev) {
        if (!ev.target) ev.target = this;
        const chain = [];
        let n = this;
        while (n) {
            chain.push(n);
            if (!ev.bubbles) break;
            n = n.parentNode;
        }
        for (const node of chain) {
            ev.currentTarget = node;
            const listeners = (node._listeners && node._listeners.get(ev.type)) || [];
            for (const entry of [...listeners]) {
                if (ev._stopImm) break;
                if (entry.opts && entry.opts.once) {
                    const arr = node._listeners.get(ev.type) || [];
                    const idx = arr.indexOf(entry);
                    if (idx >= 0) arr.splice(idx, 1);
                }
                entry.fn.call(node, ev);
            }
            if (ev._stopProp) break;
        }
        return !ev.defaultPrevented;
    }
    /* ---- queries ---- */
    querySelectorAll(sel) {
        const out = [];
        const groups = String(sel).split(',').map(s => s.trim()).filter(Boolean);
        const walk = (n) => {
            for (const c of n.childNodes) {
                if (c.nodeType === 1) {
                    if (groups.some(g => matchesSelector(c, g))) out.push(c);
                    walk(c);
                }
            }
        };
        walk(this);
        return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    cloneNode(deep) {
        const el = this.localName === 'template' ? new TemplateElement() : new Element(this.localName);
        el._attrs = new Map(this._attrs);
        el._classes = new Set(this._classes);
        el._innerHTML = this._innerHTML;
        for (const k of Object.keys(this._style)) el._style[k] = this._style[k];
        el._value = this._value;
        el._checked = this._checked;
        el._selected = this._selected;
        if (el instanceof TemplateElement) {
            for (const c of this._content.childNodes) el._content.appendChild(c.cloneNode(true));
        }
        if (deep) for (const c of this.childNodes) el.appendChild(c.cloneNode(true));
        return el;
    }
}

class TemplateElement extends Element {
    constructor() {
        super('template');
        this._content = new DocumentFragment();
    }
    get content() { return this._content; }
    appendChild(child) { return this._content.appendChild(child); }
    insertBefore(child, ref) { return this._content.insertBefore(child, ref); }
    removeChild(child) { return this._content.removeChild(child); }
    set innerHTML(v) {
        this._innerHTML = String(v);
        for (const c of [...this._content.childNodes]) this._content.removeChild(c);
        for (const n of parseHTMLNodes(String(v))) this._content.appendChild(n);
    }
    get innerHTML() { return this._innerHTML; }
}

/* ----------- selectors ----------- */
function matchCompound(el, compound) {
    let rest = compound;
    const tagMatch = rest.match(/^([a-zA-Z][\w-]*|\*)/);
    if (tagMatch) {
        if (tagMatch[1] !== '*' && el.localName !== tagMatch[1].toLowerCase()) return false;
        rest = rest.slice(tagMatch[0].length);
    }
    for (;;) {
        let m;
        if ((m = rest.match(/^#([\w-]+)/))) {
            if (el.getAttribute('id') !== m[1]) return false;
            rest = rest.slice(m[0].length); continue;
        }
        if ((m = rest.match(/^\.([\w-]+)/))) {
            if (!el.classList.contains(m[1])) return false;
            rest = rest.slice(m[0].length); continue;
        }
        if ((m = rest.match(/^\[\s*([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\s*\]/))) {
            const name = m[1];
            const val = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4];
            const actual = el.getAttribute(name);
            if (val === undefined) {
                if (actual == null) return false;
            } else if (actual !== String(val).trim()) return false;
            rest = rest.slice(m[0].length); continue;
        }
        break;
    }
    return rest === '';
}

function matchesSelector(el, sel) {
    sel = String(sel).trim();
    if (!sel) return false;
    if (sel.includes(',')) return sel.split(',').some(s => matchesSelector(el, s.trim()));
    const parts = sel.split(/\s+/).filter(Boolean);
    let node = el;
    for (let i = parts.length - 1; i >= 0; i--) {
        const part = parts[i];
        if (part === '>') {
            node = node && node.parentNode;
            if (!node || node.nodeType !== 1) return false;
            i--;
            if (i < 0) return false;
            if (!matchCompound(node, parts[i])) return false;
            node = node.parentNode;
            continue;
        }
        if (!node || node.nodeType !== 1 || !matchCompound(node, part)) return false;
        if (i === 0) return true;
        node = node.parentNode;
        while (node && node.nodeType === 1 && !matchCompound(node, parts[i - 1])) node = node.parentNode;
        if (!node || node.nodeType !== 1) return false;
    }
    return true;
}

/* ----------- tiny HTML parser ----------- */
function findTagEnd(str, start) {
    let quote = null;
    for (let i = start + 1; i < str.length; i++) {
        const ch = str[i];
        if (quote) { if (ch === quote) quote = null; }
        else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '>') return i;
    }
    return -1;
}

function parseHTMLNodes(str) {
    const root = new Element('div');
    const stack = [root];
    let i = 0;
    while (i < str.length) {
        if (str.startsWith('<!--', i)) {
            const end = str.indexOf('-->', i);
            i = end < 0 ? str.length : end + 3;
            continue;
        }
        if (str[i] === '<') {
            if (str[i + 1] === '!' || str[i + 1] === '?') {
                const end = str.indexOf('>', i);
                i = end < 0 ? str.length : end + 1;
                continue;
            }
            const end = findTagEnd(str, i);
            if (end < 0) throw new Error('Unclosed tag in: ' + str.slice(i));
            let tagStr = str.slice(i + 1, end).trim();
            i = end + 1;
            const selfClose = tagStr.endsWith('/');
            if (selfClose) tagStr = tagStr.slice(0, -1).trim();
            if (tagStr.startsWith('/')) {
                const name = tagStr.slice(1).trim().toLowerCase();
                for (let j = stack.length - 1; j > 0; j--) {
                    if (stack[j].localName === name) { stack.length = j; break; }
                }
                continue;
            }
            const m = tagStr.match(/^([a-zA-Z][\w-]*)/);
            if (!m) throw new Error('Bad tag: ' + tagStr);
            const tagName = m[1].toLowerCase();
            const attrsStr = tagStr.slice(m[0].length);
            const el = tagName === 'template' ? new TemplateElement() : new Element(tagName);
            const attrRe = /([^\s=/]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/g;
            let am;
            while ((am = attrRe.exec(attrsStr))) {
                const k = am[1];
                const v = am[2] != null ? am[2] : am[3] != null ? am[3] : am[4] != null ? am[4] : '';
                el.setAttribute(k, v);
            }
            stack[stack.length - 1].appendChild(el);
            if (!selfClose && !VOID_TAGS.has(tagName)) stack.push(el);
            continue;
        }
        const next = str.indexOf('<', i);
        const text = next < 0 ? str.slice(i) : str.slice(i, next);
        i = next < 0 ? str.length : next;
        const txt = text.replace(/^\s+|\s+$/g, '');
        if (txt) stack[stack.length - 1].appendChild(new TextNode(txt));
    }
    return root.childNodes.slice();
}

/* ----------- document ----------- */
function makeDocument() {
    const doc = {
        readyState: 'loading',
        activeElement: null,
        createElement: (tag) => String(tag).toLowerCase() === 'template'
            ? new TemplateElement() : new Element(tag),
        createTextNode: (t) => new TextNode(t),
        createComment: (t) => new CommentNode(t),
        createDocumentFragment: () => new DocumentFragment(),
        createEvent: (type) => new TEvent(type),
        addEventListener: () => {},
        removeEventListener: () => {}
    };
    doc.body = new Element('body');
    doc.documentElement = new Element('html');
    doc.documentElement.appendChild(doc.body);
    doc.querySelector = (s) => doc.documentElement.querySelector(s);
    doc.querySelectorAll = (s) => doc.documentElement.querySelectorAll(s);
    doc.getElementById = (id) => doc.documentElement.querySelector('#' + String(id));
    return doc;
}

function installGlobals() {
    global.document = makeDocument();
    global.window = global;
    global.HTMLElement = Element;
    global.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3, COMMENT_NODE: 8, DOCUMENT_FRAGMENT_NODE: 11 };
    global.CustomEvent = TCustomEvent;
    global.Event = TEvent;
    global.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 0);
    global.cancelAnimationFrame = (id) => clearTimeout(id);
    for (const key of ['matchMedia', 'history', 'location', 'scrollTo', 'scrollX', 'scrollY',
        'addEventListener', 'removeEventListener', 'popstate', 'hashchange', 'MutationObserver',
        'Pulsar']) {
        try { delete global[key]; } catch (_) {}
    }
    try { delete global.Pulse; } catch (_) {}
    try { delete global.state; } catch (_) {}
    try { delete global.component; } catch (_) {}
}

/* =========================================================================
   ЗАГРУЗКА БИБЛИОТЕКИ
   ========================================================================= */
const LIB_PATH = process.env.PULSE_LIB
    ? path.resolve(__dirname, process.env.PULSE_LIB)
    : path.resolve(__dirname, '.', 'pulse.js');
const LIB_DIR = path.dirname(LIB_PATH);
const PULSAR_PATH = path.resolve(LIB_DIR, 'pulsar.js');
try { require.resolve(LIB_PATH); } catch (_) {
    console.error('\n[test] Не найден pulse.js по пути:', LIB_PATH, '\n');
    throw _;
}

function loadPulse() {
    installGlobals();
    try { delete require.cache[require.resolve(PULSAR_PATH)]; } catch (_) {}
    const resolved = require.resolve(LIB_PATH);
    delete require.cache[resolved];
    const exported = require(resolved);
    const Pulse =
        (exported && exported.Pulse) ||
        (exported && exported.default) ||
        (typeof exported === 'function' ? exported : null) ||
        global.Pulse ||
        exported;
    if (!Pulse || typeof Pulse.state !== 'function') {
        throw new Error('pulse.js загружен, но API не найден (ожидается Pulse.state)');
    }
    try { Pulse.config.autoMount = false; } catch (_) {}
    return Pulse;
}

/* =========================================================================
   ХЕЛПЕРЫ
   ========================================================================= */
function html(str) {
    const wrapper = new Element('div');
    for (const n of parseHTMLNodes(str)) wrapper.appendChild(n);
    return wrapper;
}
function mount(Pulse, ...nodes) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    for (const n of nodes) host.appendChild(n);
    const app = Pulse.mount(host);
    return { host, app };
}
function fire(el, type, init = {}) {
    const ev = new TEvent(type, { bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(ev);
    return ev;
}
function input(el, value, eventType = 'input') {
    el.value = value;
    return fire(el, eventType);
}
function check(el, checked, eventType = 'change') {
    el.checked = checked;
    return fire(el, eventType);
}

/* =========================================================================
   ТЕСТЫ
   ========================================================================= */
describe('state() — базовая реактивность', () => {
    it('мутации вложенных полей наблюдаются', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            user: { name: 'Аня', tags: ['a', 'b'] },
            counter: 0
        });
        let runs = 0;
        const stop = Pulse.effect(() => { store.user.name; store.counter; runs++; });
        await Pulse.nextTick();
        const initial = runs;
        store.user.name = 'Боря';
        await Pulse.nextTick();
        assert.equal(runs, initial + 1, 'эффект должен сработать на смену вложенного поля');
        store.counter++;
        await Pulse.nextTick();
        assert.equal(runs, initial + 2);
        store.user.tags.push('c');
        await Pulse.nextTick();
        assert.equal(runs, initial + 3, 'пуш в массив — реактивен');
        stop.destroy();
    });

    it('методы вызываются с реактивным this', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            n: 1,
            inc() { this.n = this.n + 1; }
        });
        let seen = 0;
        const stop = Pulse.effect(() => { store.n; seen++; });
        await Pulse.nextTick();
        const before = seen;
        store.inc();
        await Pulse.nextTick();
        assert.equal(seen, before + 1);
        stop.destroy();
    });

    it('$computed кэшируется и пересчитывается по зависимости', () => {
        const Pulse = loadPulse();
        let sumRuns = 0;
        const store = Pulse.state({
            a: 1, b: 2, unrelated: 0,
            $computed: {
                sum() { sumRuns++; return this.a + this.b; }
            }
        });
        assert.equal(store.sum, 3);
        assert.equal(sumRuns, 1);
        assert.equal(store.sum, 3);
        assert.equal(sumRuns, 1, 'повторное чтение не должно пересчитывать');
        store.unrelated++;
        assert.equal(store.sum, 3);
        assert.equal(sumRuns, 1, 'нерелевантная мутация не сбрасывает кэш');
        store.a = 10;
        assert.equal(store.sum, 12);
        assert.equal(sumRuns, 2);
    });

    it('$computed может зависеть от другого $computed', () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            items: [{ done: true }, { done: false }],
            $computed: {
                total() { return this.items.length; },
                doneCount() { return this.items.filter(i => i.done).length; },
                left() { return this.total - this.doneCount; }
            }
        });
        assert.equal(store.left, 1);
        store.items.push({ done: false });
        assert.equal(store.left, 2);
        store.items[0].done = false;
        assert.equal(store.left, 3);
    });

    it('$watch выполняется синхронно', () => {
        const Pulse = loadPulse();
        const calls = [];
        const store = Pulse.state({
            n: 0,
            $watch: { n(v) { calls.push(v); } }
        });
        store.n = 1;
        assert.deepEqual(calls, [1]);
        store.n = 2;
        assert.deepEqual(calls, [1, 2]);
    });

    it('markRaw/toRaw/isReactive', () => {
        const Pulse = loadPulse();
        const raw = { date: new Date(0), arr: [1, 2] };
        const store = Pulse.state({ raw: Pulse.markRaw(raw), plain: { x: 1 } });
        assert.equal(Pulse.isReactive(store.plain), true);
        assert.equal(Pulse.isReactive(store.raw), false);
        assert.strictEqual(store.raw, raw, 'markRaw-объект хранится по ссылке');

        const rawPlain = Pulse.toRaw(store.plain);
        assert.notStrictEqual(rawPlain, store.plain, 'toRaw снимает прокси');
        assert.equal(Pulse.isReactive(rawPlain), false);
        assert.equal(rawPlain.x, 1);
        assert.strictEqual(Pulse.toRaw(rawPlain), rawPlain, 'toRaw идемпотентен');
    });
});

describe('batch / nextTick / effect', () => {
    it('batch объединяет эффекты рендера', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ a: 0, b: 0, c: 0 });
        let runs = 0;
        const stop = Pulse.effect(() => { store.a; store.b; store.c; runs++; });
        await Pulse.nextTick();
        const before = runs;
        Pulse.batch(() => {
            store.a = 1;
            store.b = 2;
            store.c = 3;
        });
        await Pulse.nextTick();
        assert.equal(runs, before + 1, 'три мутации в batch → один прогон эффекта');
        stop.destroy();
    });

    it('$watch синхронен даже внутри batch', () => {
        const Pulse = loadPulse();
        const calls = [];
        const store = Pulse.state({
            a: 0, b: 0,
            $watch: { a(v) { calls.push(['a', v]); } }
        });
        Pulse.batch(() => {
            store.a = 1;
            store.b = 1;
            store.a = 2;
        });
        assert.deepEqual(calls, [['a', 1], ['a', 2]]);
    });

    it('nextTick дожидается flush', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ n: 0 });
        let runs = 0;
        const stop = Pulse.effect(() => { store.n; runs++; });
        await Pulse.nextTick();
        const before = runs;
        store.n = 5;
        await Pulse.nextTick();
        assert.equal(runs, before + 1);
        stop.destroy();
    });
});

describe('глубокая вложенность и data-model', () => {
    it('data-model на 4-уровневом пути (input event)', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            user: { profile: { address: { city: { name: 'Москва' } } } }
        });
        Pulse.register('store', store);
        const root = html(`<div><input data-model="store.user.profile.address.city.name"></div>`);
        const inputEl = root.querySelector('input');
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.equal(inputEl.value, 'Москва', 'обратная привязка store → input');
        input(inputEl, 'Петербург');
        assert.equal(store.user.profile.address.city.name, 'Петербург');
        input(inputEl, 'Казань');
        assert.equal(store.user.profile.address.city.name, 'Казань');
    });

    it('модификатор .trim срабатывает', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ q: '' });
        Pulse.register('store', store);
        const root = html(`<div><input data-model.trim="store.q"></div>`);
        const el = root.querySelector('input');
        mount(Pulse, root);
        await Pulse.nextTick();
        input(el, '  hello  ');
        assert.equal(store.q, 'hello');
    });

    it('модификатор .number приводит к числу', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ n: 0 });
        Pulse.register('store', store);
        const root = html(`<div><input data-model.number="store.n"></div>`);
        const el = root.querySelector('input');
        mount(Pulse, root);
        await Pulse.nextTick();
        input(el, '42');
        assert.equal(store.n, 42);
        assert.equal(typeof store.n, 'number');
    });

    it('модификатор .lazy обновляет только по change', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ q: 'old' });
        Pulse.register('store', store);
        const root = html(`<div><input data-model.lazy="store.q"></div>`);
        const el = root.querySelector('input');
        mount(Pulse, root);
        await Pulse.nextTick();
        input(el, 'typed');
        assert.equal(store.q, 'old', 'lazy не реагирует на input');
        input(el, 'typed', 'change');
        assert.equal(store.q, 'typed');
    });

    it('checkbox-group: массив тегов', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ tags: [] });
        Pulse.register('store', store);
        const root = html(`
      <div>
        <input type="checkbox" value="js"  data-model="store.tags">
        <input type="checkbox" value="css" data-model="store.tags">
        <input type="checkbox" value="go"  data-model="store.tags">
      </div>`);
        const [js, css, go] = root.querySelectorAll('input');
        mount(Pulse, root);
        await Pulse.nextTick();
        check(js, true);  assert.deepEqual(Pulse.toRaw(store.tags), ['js']);
        check(css, true); assert.deepEqual(Pulse.toRaw(store.tags), ['js', 'css']);
        check(js, false); assert.deepEqual(Pulse.toRaw(store.tags), ['css']);
        check(go, true);  assert.deepEqual(Pulse.toRaw(store.tags), ['css', 'go']);
    });

    it('radio-group: одиночный выбор', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ plan: 'free' });
        Pulse.register('store', store);
        const root = html(`
      <div>
        <input type="radio" name="p" value="free" data-model="store.plan">
        <input type="radio" name="p" value="pro"  data-model="store.plan">
      </div>`);
        const [free, pro] = root.querySelectorAll('input');
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.equal(free.checked, true, 'начальное состояние из store');
        check(pro, true);
        assert.equal(store.plan, 'pro');
        await Pulse.nextTick();
        assert.equal(pro.checked, true);
        assert.equal(free.checked, false);
    });

    it('select с одиночным и множественным выбором', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ city: 'msk', cities: [] });
        Pulse.register('store', store);
        const root = html(`
      <div>
        <select data-model="store.city">
          <option value="msk">Москва</option>
          <option value="spb">СПб</option>
        </select>
        <select multiple data-model="store.cities">
          <option value="a">A</option>
          <option value="b">B</option>
          <option value="c">C</option>
        </select>
      </div>`);
        const [single, multi] = root.querySelectorAll('select');
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.equal(single.value, 'msk', 'значение по умолчанию из store');
        single.value = 'spb';
        fire(single, 'change');
        assert.equal(store.city, 'spb');
        multi.value = ['a', 'c'];
        fire(multi, 'change');
        assert.deepEqual(Pulse.toRaw(store.cities), ['a', 'c']);
    });
});

describe('templates: интерполяция, условия, списки', () => {
    it('интерполяция в тексте и атрибутах', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ user: { name: 'Аня', id: 7 } });
        Pulse.register('store', store);
        const root = html(`<div> <p>Привет, \${store.user.name}!</p> <a href="/u/\${store.user.id}">Профиль</a> </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.match(root.querySelector('p').textContent, /Привет,\s*Аня!/);
        assert.equal(root.querySelector('a').getAttribute('href'), '/u/7');
        store.user.name = 'Боря';
        store.user.id = 8;
        await Pulse.nextTick();
        assert.match(root.querySelector('p').textContent, /Боря/);
        assert.equal(root.querySelector('a').getAttribute('href'), '/u/8');
    });

    it('data-if / data-else-if / data-else', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ loading: true, error: null, items: [] });
        Pulse.register('store', store);
        const root = html(`<div>
      <p data-if="store.loading">Загрузка</p>
      <p data-else-if="store.error">Ошибка</p>
      <p data-else>Готово</p>
    </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.ok(root.textContent.includes('Загрузка'));
        store.loading = false;
        store.error = 'network';
        await Pulse.nextTick();
        assert.ok(root.textContent.includes('Ошибка'));
        store.error = null;
        await Pulse.nextTick();
        assert.ok(root.textContent.includes('Готово'));
    });

    it('data-for с data-key сохраняет идентичность узлов при перестановке', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            items: Array.from({ length: 5 }, (_, i) => ({ id: i, title: `Item ${i}` }))
        });
        Pulse.register('store', store);
        const root = html(`
      <ul>
        <li data-for="store.items" data-item="item" data-key="item.id">
          <span>\${item.title}</span>
        </li>
      </ul>`);
        const ul = root.querySelector('ul');
        mount(Pulse, root);
        await Pulse.nextTick();
        const lisBefore = Array.from(ul.children);
        assert.equal(lisBefore.length, 5);
        const nodeForItem5 = lisBefore.find(li => li.textContent.includes('Item 4'));
        store.items.reverse();
        await Pulse.nextTick();
        const lisAfter = Array.from(ul.children);
        assert.equal(lisAfter.length, 5);
        const nodeForItem5After = lisAfter.find(li => li.textContent.includes('Item 4'));
        assert.strictEqual(nodeForItem5After, nodeForItem5,
            'с data-key узел для конкретного item.id сохраняется при перестановке');
        assert.strictEqual(lisAfter[0], lisBefore[4], 'порядок узлов соответствует новому порядку данных');
    });

    it('data-class принимает объект, data-style — объект', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            active: true, error: false,
            $computed: {
                cls() { return { active: this.active, error: this.error }; },
                sty() { return { width: this.active ? '50%' : '100%' }; }
            }
        });
        Pulse.register('store', store);
        const root = html(`<div data-class="store.cls" data-style="store.sty"></div>`);
        const el = root.querySelector('div');
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.ok(el.classList.contains('active'));
        assert.equal(el.style.width, '50%');
        store.active = false;
        await Pulse.nextTick();
        assert.equal(el.classList.contains('active'), false);
        assert.equal(el.style.width, '100%');
    });

    it('события с модификаторами .prevent и .enter', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            submitted: 0, lastEnter: null,
            onSubmit() { this.submitted++; },
            onEnter(e) { this.lastEnter = e.key; }
        });
        Pulse.register('store', store);
        const root = html(`<div>
      <form data-on-submit.prevent="store.onSubmit">
        <input data-on-keydown.enter="store.onEnter">
      </form>
    </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        const form = root.querySelector('form');
        const ev1 = new TEvent('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(ev1);
        assert.equal(store.submitted, 1);
        assert.equal(ev1.defaultPrevented, true, '.prevent должен отменить default');
        const inputEl = root.querySelector('input');
        const ev2 = new TEvent('keydown', { key: 'Enter', bubbles: true });
        inputEl.dispatchEvent(ev2);
        assert.equal(store.lastEnter, 'Enter');
        const ev3 = new TEvent('keydown', { key: 'a', bubbles: true });
        inputEl.dispatchEvent(ev3);
        assert.equal(store.lastEnter, 'Enter', 'не-Enter не должен триггерить .enter');
    });
});

describe('компоненты', () => {
    it('пропсы, локальное состояние, $emit, слот', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'x-echo',
            $props: { label: 'default', step: 1 },
            count: 0,
            inc() { this.count += Number(this.$props.step); this.$emit('changed', { value: this.count }); },
            $html: `<div class="c"> <b>\${$props.label}: \${count}</b> <button data-click="inc">+</button> <slot></slot> </div>`
        });
        const store = Pulse.state({ last: null, onC(e) { this.last = e.detail.value; } });
        Pulse.register('store', store);
        const root = html(`<div>
      <x-echo data-label="'Тест'" data-step="5"
              data-on-changed="store.onC:$event">
        <em class="slotted">slot-text</em>
      </x-echo>
    </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.ok(root.querySelector('.slotted'), 'дефолтный слот отрендерен');
        assert.match(root.textContent, /Тест: 0/);
        const btn = root.querySelector('button');
        fire(btn, 'click');
        await Pulse.nextTick();
        assert.match(root.textContent, /Тест: 5/);
        assert.equal(store.last, 5);
        fire(btn, 'click');
        await Pulse.nextTick();
        assert.match(root.textContent, /Тест: 10/);
        assert.equal(store.last, 10);
    });

    it('$event.detail и target.value читаются через прототипы (как в браузере)', async () => {
        const Pulse = loadPulse();
        class ProtoEvent extends TEvent {}
        Object.defineProperty(ProtoEvent.prototype, 'detail', {
            get() { return this._detail; },
            set(v) { this._detail = v; }
        });
        Object.defineProperty(ProtoEvent.prototype, Symbol.toStringTag, {
            value: 'CustomEvent'
        });
        const store = Pulse.state({
            detailValue: null,
            targetValue: null,
            onInput(detail, value) {
                this.detailValue = detail && detail.value;
                this.targetValue = value;
            }
        });
        Pulse.register('store', store);
        const root = html(`<div>
            <input class="in" data-on-input="store.onInput:$event.detail,$event.target.value">
        </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        const field = root.querySelector('.in');
        field.value = '42';
        field.dispatchEvent(new ProtoEvent('input', { bubbles: true, detail: { value: 9 } }));
        await Pulse.nextTick();
        assert.equal(store.detailValue, 9);
        assert.equal(store.targetValue, '42');
    });

    it('вложенный слот сохраняет скоуп, обработчики и refs родителя', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'x-frame',
            $html: `<div class="frame"><slot></slot></div>`
        });
        Pulse.component({
            $name: 'x-wrap',
            $html: `<x-frame><slot></slot></x-frame>`
        });
        Pulse.component({
            $name: 'x-outer',
            n: 0,
            inc() { this.n++; },
            $mounted() { this.$refs.btn.setAttribute('data-ref-ok', '1'); },
            $html: `<x-wrap><button class="slotted" data-ref="btn" data-click="inc">\${n}</button></x-wrap>`
        });
        const root = html(`<div><x-outer></x-outer></div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        const btn = root.querySelector('.slotted');
        assert.ok(btn, 'содержимое слота отрендерено через вложенный компонент');
        assert.equal(btn.getAttribute('data-ref-ok'), '1', 'ref привязан к родительскому компоненту');
        fire(btn, 'click');
        await Pulse.nextTick();
        assert.equal(btn.textContent, '1', 'обработчик из скоупа родителя');
    });

    it('изоляция локального состояния между экземплярами', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'x-counter',
            n: 0,
            inc() { this.n++; },
            $html: `<div class="cnt"><span>\${n}</span><button data-click="inc">+</button></div>`
        });
        const root = html(`<div><x-counter></x-counter><x-counter></x-counter></div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        const counters = root.querySelectorAll('.cnt');
        const btns = root.querySelectorAll('.cnt button');
        assert.equal(counters.length, 2);
        assert.equal(btns.length, 2);
        fire(btns[0], 'click');
        await Pulse.nextTick();
        assert.equal(counters[0].querySelector('span').textContent, '1');
        assert.equal(counters[1].querySelector('span').textContent, '0');
    });

    it('жизненный цикл: порядок $init → $mounted → $beforeUnmount → $unmounted', async () => {
        const Pulse = loadPulse();
        const calls = [];
        Pulse.component({
            $name: 'x-life',
            $init() { calls.push('init'); },
            $mounted() { calls.push('mounted'); },
            $beforeUnmount() { calls.push('before'); },
            $unmounted() { calls.push('unmounted'); },
            $html: `<span>life</span>`
        });
        const root = html(`<div><x-life></x-life></div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.deepEqual(calls.slice(0, 2), ['init', 'mounted']);
        Pulse.unmount();
        await Pulse.nextTick();
        assert.ok(calls.includes('before'));
        assert.ok(calls.includes('unmounted'));
        assert.ok(calls.indexOf('before') < calls.indexOf('unmounted'));
    });

    it('provide / inject', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'x-provider',
            $provide: { theme: 'dark' },
            $html: `<div class="prov"><slot></slot></div>`
        });
        Pulse.component({
            $name: 'x-consumer',
            $inject: ['theme'],
            $html: `<span class="cons" data-attr-data-theme="theme">\${theme}</span>`
        });
        const root = html(`<div><x-provider><x-consumer></x-consumer></x-provider></div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        const span = root.querySelector('.cons');
        assert.equal(span.textContent, 'dark');
        assert.equal(span.getAttribute('data-theme'), 'dark');
    });
});

describe('производительность и масштаб', () => {
    it('1000 keyed-элементов: рендер и перестановка с сохранением узлов', async () => {
        const Pulse = loadPulse();
        const N = 1000;
        const items = Array.from({ length: N }, (_, i) => ({ id: i, title: `Item ${i}` }));
        const store = Pulse.state({ items });
        Pulse.register('store', store);
        const root = html(`
      <ul>
        <li data-for="store.items" data-item="item" data-key="item.id">
          <span>\${item.title}</span>
        </li>
      </ul>`);
        const ul = root.querySelector('ul');
        const t0 = performance.now();
        mount(Pulse, root);
        await Pulse.nextTick();
        const tRender = performance.now() - t0;
        assert.equal(ul.children.length, N, `должно быть отрендерено ${N} узлов`);
        assert.ok(tRender < 2000, `рендер ${N} узлов должен занимать < 2000ms (было ${tRender.toFixed(1)}ms)`);

        const targetBefore = Array.from(ul.children).find(li => li.textContent.includes('Item 500'));
        assert.ok(targetBefore, 'узел для Item 500 найден');

        const t1 = performance.now();
        store.items.reverse();
        await Pulse.nextTick();
        const tReorder = performance.now() - t1;
        assert.equal(ul.children.length, N);
        const targetAfter = Array.from(ul.children).find(li => li.textContent.includes('Item 500'));
        assert.strictEqual(targetAfter, targetBefore,
            'тот же DOM-узел должен соответствовать Item 500 после reorder (key)');
        assert.ok(tReorder < 2000, `reorder ${N} узлов < 2000ms (было ${tReorder.toFixed(1)}ms)`);
    });

    it('мутация одного поля не пересоздаёт остальные узлы', async () => {
        const Pulse = loadPulse();
        const N = 300;
        const store = Pulse.state({
            items: Array.from({ length: N }, (_, i) => ({ id: i, title: `Item ${i}` }))
        });
        Pulse.register('store', store);
        const root = html(`
      <ul>
        <li data-for="store.items" data-item="item" data-key="item.id">
          <span>\${item.title}</span>
        </li>
      </ul>`);
        const ul = root.querySelector('ul');
        mount(Pulse, root);
        await Pulse.nextTick();
        const snapshot = Array.from(ul.children);
        store.items[100].title = 'CHANGED';
        await Pulse.nextTick();
        const after = Array.from(ul.children);
        assert.equal(after.length, N);
        for (let i = 0; i < N; i++) {
            if (i === 100) continue;
            assert.strictEqual(after[i], snapshot[i], `узел ${i} не должен пересоздаваться`);
        }
        assert.match(after[100].textContent, /CHANGED/);
    });

    it('массовое обновление через batch в 500 элементов', async () => {
        const Pulse = loadPulse();
        const N = 500;
        const store = Pulse.state({
            items: Array.from({ length: N }, (_, i) => ({ id: i, done: false })),
            $computed: {
                doneCount() { return this.items.filter(i => i.done).length; }
            }
        });
        Pulse.register('store', store);
        const root = html(`
      <div>
        <span data-text="store.doneCount"></span>
        <ul>
          <li data-for="store.items" data-item="item" data-key="item.id">
            <input type="checkbox" data-model="item.done">
          </li>
        </ul>
      </div>`);
        const ul = root.querySelector('ul');
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.equal(ul.children.length, N);
        const t0 = performance.now();
        Pulse.batch(() => {
            for (let i = 0; i < N; i++) store.items[i].done = true;
        });
        await Pulse.nextTick();
        const dt = performance.now() - t0;
        assert.ok(dt < 2000, `batch-обновление ${N} чекбоксов < 2000ms (было ${dt.toFixed(1)}ms)`);
        assert.equal(store.doneCount, N);
        assert.equal(root.querySelector('span').textContent, String(N));
        assert.equal(ul.children[0].querySelector('input').checked, true);
    });
});

describe('очистка ресурсов', () => {
    it('dispose снимает $watch и $computed', () => {
        const Pulse = loadPulse();
        const log = [];
        const store = Pulse.state({
            n: 0,
            $watch: { n(v) { log.push(v); } }
        });
        store.n = 1;
        assert.deepEqual(log, [1]);
        Pulse.dispose(store);
        store.n = 2;
        assert.deepEqual(log, [1], 'после dispose $watch не вызывается');
    });

    it('unmount очищает Pulse.refs', async () => {
        const Pulse = loadPulse();
        const root = html(`<div><input data-ref="draft"></div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.ok(Pulse.refs && Pulse.refs.draft, 'ref собран при монтировании');
        Pulse.unmount();
        await Pulse.nextTick();
        assert.ok(!Pulse.refs || !Pulse.refs.draft, 'ref удалён после unmount');
    });
});
/* =========================================================================
   PULSE 1.0 — ИЗОЛЯЦИЯ ПРИЛОЖЕНИЙ
   ========================================================================= */
function mountIn(app, pulse, ...nodes) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    for (const n of nodes) host.appendChild(n);
    const record = app.mount(host);
    return { host, record };
}

describe('1.0 — изоляция приложений', () => {
    it('два приложения имеют независимые компоненты, глобалы и refs', async () => {
        const Pulse = loadPulse();
        const appA = Pulse.createApp();
        const appB = Pulse.createApp();
        appA.component({
            $name: 'x-label',
            $props: { text: 'A' },
            $html: '<i class="lbl">${$props.text}</i>'
        });
        appA.register('store', Pulse.state({ text: 'alpha' }));
        appB.register('store', Pulse.state({ text: 'beta' }));

        const a = mountIn(appA, Pulse, html('<section><x-label data-text="" data-prop-text="\'A\'"></x-label><input data-ref="field"><span data-text="store.text"></span></section>'));
        const b = mountIn(appB, Pulse, html('<section><x-label></x-label><input data-ref="field"><span data-text="store.text"></span></section>'));
        await Pulse.nextTick();

        assert.ok(a.host.querySelector('.lbl'), 'компонент зарегистрирован только в appA');
        assert.equal(a.host.querySelector('.lbl').textContent, 'A');
        assert.equal(b.host.querySelector('.lbl'), null, 'в appB такого компонента нет');
        assert.equal(a.host.querySelector('span').textContent, 'alpha');
        assert.equal(b.host.querySelector('span').textContent, 'beta');
        assert.ok(appA.refs.field, 'ref собран в appA');
        assert.ok(appB.refs.field, 'ref собран в appB');
        assert.notStrictEqual(appA.refs.field, appB.refs.field);

        appA.unmount();
        await Pulse.nextTick();
        assert.equal(b.host.querySelector('span').textContent, 'beta', 'unmount appA не ломает appB');
        assert.equal(b.host.querySelector('.lbl'), null);
        assert.ok(b.host.querySelector('input'));
    });

    it('Pulse.component регистрирует компонент глобально для всех приложений', async () => {
        const Pulse = loadPulse();
        const appA = Pulse.createApp();
        const appB = Pulse.createApp();
        Pulse.component({
            $name: 'x-global',
            $html: '<i class="g">global</i>'
        });
        Pulse.component('x-global-named', {
            $html: '<b class="gn">named</b>'
        });

        const a = mountIn(appA, Pulse, html('<div><x-global></x-global><x-global-named></x-global-named></div>'));
        const b = mountIn(appB, Pulse, html('<div><x-global></x-global></div>'));
        await Pulse.nextTick();
        assert.equal(a.host.querySelector('.g').textContent, 'global');
        assert.equal(a.host.querySelector('.gn').textContent, 'named');
        assert.equal(b.host.querySelector('.g').textContent, 'global');

        appB.component({
            $name: 'x-global',
            $html: '<i class="local">local</i>'
        });
        const b2 = mountIn(appB, Pulse, html('<div><x-global></x-global></div>'));
        await Pulse.nextTick();
        assert.equal(b2.host.querySelector('.local').textContent, 'local');
        assert.equal(b2.host.querySelector('.g'), null, 'локальный компонент переопределяет глобальный только в своём приложении');

        const a2 = mountIn(appA, Pulse, html('<div><x-global></x-global></div>'));
        await Pulse.nextTick();
        assert.equal(a2.host.querySelector('.g').textContent, 'global', 'переопределение в appB не влияет на appA');

        appA.unmount();
        appB.unmount();
        await Pulse.nextTick();
    });

    it('app.provide / app.use изолированы', async () => {
        const Pulse = loadPulse();
        const app = Pulse.createApp();
        app.provide('theme', 'dark');
        app.use(function (target) { target.register('answer', 42); });
        app.component({
            $name: 'x-inj',
            $inject: ['theme'],
            $html: '<b class="inj">${theme}:${answer}</b>'
        });
        const mounted = mountIn(app, Pulse, html('<div><x-inj></x-inj></div>'));
        await Pulse.nextTick();
        assert.equal(mounted.host.querySelector('.inj').textContent, 'dark:42');
        app.unmount();
    });

    it('десять приложений работают параллельно', async () => {
        const Pulse = loadPulse();
        Pulse.config.errorHandler = () => {};
        const apps = [];
        for (let i = 0; i < 10; i++) {
            const app = Pulse.createApp({ restoreDom: false });
            app.register('store', Pulse.state({ n: i }));
            const mounted = mountIn(app, Pulse,
                html('<div><span data-text="store.n"></span><input data-ref="f"></div>'));
            apps.push({ app, ...mounted, expected: i });
        }
        await Pulse.nextTick();
        for (const { host, app, expected } of apps) {
            assert.equal(host.querySelector('span').textContent, String(expected));
            assert.ok(app.refs.f);
        }
        for (const { app, host } of apps) app.unmount();
        await Pulse.nextTick();
        for (const { host } of apps) assert.equal(host.querySelector('span'), null);
    });
});

/* =========================================================================
   PULSE 1.0 — ОШИБКИ
   ========================================================================= */
describe('1.0 — error boundary', () => {
    it('показывает fallback и восстанавливается через $reset', async () => {
        const Pulse = loadPulse();
        Pulse.config.errorHandler = () => {};
        const store = Pulse.state({ broken: true });
        const app = Pulse.createApp();
        app.register('store', store);
        app.register('boom', function () {
            if (store.broken) throw new Error('boom');
            return 'ok';
        });
        const root = html(`<div>
            <pulse-error-boundary>
              <span class="content">\${boom:}</span>
              <template data-slot="fallback">
                <b class="fallback" data-text="$error.message"></b>
                <button class="retry" data-click="$reset">retry</button>
              </template>
            </pulse-error-boundary>
        </div>`);
        const mounted = mountIn(app, Pulse, root);
        await Pulse.nextTick();
        assert.ok(mounted.host.querySelector('.fallback'), 'fallback отрендерен');
        assert.equal(mounted.host.querySelector('.fallback').textContent, 'boom');
        assert.equal(mounted.host.querySelector('.content'), null);

        store.broken = false;
        fire(mounted.host.querySelector('.retry'), 'click');
        await Pulse.nextTick();
        assert.equal(mounted.host.querySelector('.fallback'), null);
        assert.equal(mounted.host.querySelector('.content').textContent, 'ok');
    });

    it('$errorCaptured получает компонентный стек', async () => {
        const Pulse = loadPulse();
        const seen = [];
        Pulse.config.errorHandler = () => {};
        Pulse.register('explode', function () { throw new Error('kaput'); });
        Pulse.component({
            $name: 'x-safe',
            $errorCaptured(err, info, stack) {
                seen.push({ message: err.message, info, stack });
                return false;
            },
            $html: '<button class="bang" data-click="explode">x</button>'
        });
        const { host } = mount(Pulse, html('<div><x-safe></x-safe></div>'));
        await Pulse.nextTick();
        fire(host.querySelector('.bang'), 'click');
        assert.equal(seen.length, 1);
        assert.equal(seen[0].message, 'kaput');
        assert.equal(seen[0].info, 'data-on-click');
        assert.match(seen[0].stack, /x-safe/);
    });
});

/* =========================================================================
   PULSE 1.0 — БЕЗОПАСНОСТЬ
   ========================================================================= */
describe('1.0 — безопасность DSL и HTML', () => {
    it('запрещает __proto__/constructor/prototype и prototype pollution', async () => {
        const Pulse = loadPulse();
        Pulse.config.errorHandler = () => {};
        const store = Pulse.state({ safe: 'ok' });
        Pulse.register('store', store);
        const root = html(`<div>
            <span class="a" data-text="store.__proto__.polluted"></span>
            <span class="b" data-text="store.constructor.constructor"></span>
            <span class="c">\${__proto__}</span>
            <span class="d" data-model="store.__proto__.x"></span>
        </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.equal({}.polluted, undefined);
        assert.equal(root.querySelector('.a').textContent, '');
        assert.equal(root.querySelector('.b').textContent, '');
        try { store['__proto__'] = { polluted: true }; } catch (_) { /* ignore */ }
        assert.equal({}.polluted, undefined, 'запись __proto__ заблокирована');
        try { store.safe.constructor = 'x'; } catch (_) { /* ignore */ }
        assert.equal(typeof store.safe, 'string');
    });

    it('блокирует javascript:-URL, inline on*, srcdoc и data-attr-on*', async () => {
        const Pulse = loadPulse();
        Pulse.config.errorHandler = () => {};
        const store = Pulse.state({ badUrl: 'javascript:alert(1)' });
        Pulse.register('store', store);
        const root = html(`<div>
            <a class="bad" href="javascript:alert(1)">x</a>
            <a class="good" href="/safe">y</a>
            <a class="dyn" data-attr-href="store.badUrl">z</a>
            <img class="proto" src="data:text/html,x">
            <img class="okimg" src="https://example.com/x.png">
            <div class="attrbad" data-attr-onclick="'alert(1)'"></div>
            <div class="static" onclick="alert(1)"></div>
            <iframe class="frame" srcdoc="<b>x</b>"></iframe>
        </div>`);
        mount(Pulse, root);
        await Pulse.nextTick();
        assert.equal(root.querySelector('.bad').getAttribute('href'), null);
        assert.equal(root.querySelector('.good').getAttribute('href'), '/safe');
        assert.equal(root.querySelector('.dyn').getAttribute('href'), null);
        assert.equal(root.querySelector('.proto').getAttribute('src'), null);
        assert.equal(root.querySelector('.okimg').getAttribute('src'), 'https://example.com/x.png');
        assert.equal(root.querySelector('.attrbad').getAttribute('onclick'), null);
        assert.equal(root.querySelector('.static').getAttribute('onclick'), null);
        assert.equal(root.querySelector('.frame').getAttribute('srcdoc'), null);
    });

    it('config.sanitizeHTML применяется к data-html', async () => {
        const Pulse = loadPulse();
        Pulse.config.errorHandler = () => {};
        Pulse.config.sanitizeHTML = html => html.replace(/<script[\s\S]*?<\/script>/gi, '');
        const store = Pulse.state({ html: '<b>ok</b><script>evil()</script>' });
        Pulse.register('store', store);
        const root = html('<div><div class="html" data-html="store.html"></div></div>');
        mount(Pulse, root);
        await Pulse.nextTick();
        const box = root.querySelector('.html');
        assert.match(box.innerHTML, /<b>ok<\/b>/);
        assert.doesNotMatch(box.innerHTML, /script/i);
        assert.equal(box.querySelectorAll('script').length, 0);
    });
});

/* =========================================================================
   PULSE 1.0 — РЕАКТИВНОСТЬ И ПЛАНИРОВЩИК
   ========================================================================= */
describe('1.0 — реактивность и планировщик', () => {
    it('flushSync применяет DOM синхронно', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ n: 0 });
        Pulse.register('store', store);
        const root = html('<div><span data-text="store.n"></span></div>');
        mount(Pulse, root);
        await Pulse.nextTick();
        const span = root.querySelector('span');
        assert.equal(span.textContent, '0');
        Pulse.flushSync(() => { store.n = 5; });
        assert.equal(span.textContent, '5', 'DOM обновлён до выхода из flushSync');
    });

    it('Map и Set реактивны', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({
            scores: new Map([['a', 1]]),
            tags: new Set(['x'])
        });
        let runs = 0;
        const stop = Pulse.effect(() => {
            store.scores.get('a');
            store.scores.size;
            store.tags.has('x');
            runs++;
        });
        await Pulse.nextTick();
        const base = runs;
        store.scores.set('a', 2);
        await Pulse.nextTick();
        assert.equal(store.scores.get('a'), 2);
        assert.ok(runs > base, 'set в Map инвалидирует эффект');
        const afterMap = runs;
        store.tags.add('y');
        await Pulse.nextTick();
        assert.ok(runs > afterMap, 'add в Set инвалидирует эффект');
        assert.equal(store.tags.has('y'), true);
        stop.destroy();
    });

    it('watch: immediate, once, oldValue и flush', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ n: 0 });
        const log = [];
        const stop = Pulse.watch(store, 'n', (value, oldValue) => log.push([value, oldValue]), { immediate: true });
        assert.deepEqual(Pulse.toRaw(store).n, 0);
        assert.deepEqual(log, [[0, undefined]]);
        store.n = 1;
        assert.deepEqual(log, [[0, undefined], [1, 0]], 'по умолчанию sync');
        const onceLog = [];
        Pulse.watch(store, 'n', v => onceLog.push(v), { once: true });
        store.n = 2;
        store.n = 3;
        assert.deepEqual(onceLog, [2], 'once срабатывает один раз');
        stop();
        const beforeStop = log.length;
        store.n = 4;
        assert.equal(log.length, beforeStop, 'после unwatch уведомлений нет');
    });

    it('readonly, shallowReactive и effectScope', async () => {
        const Pulse = loadPulse();
        Pulse.config.errorHandler = () => {};
        const ro = Pulse.readonly({ a: 1 });
        ro.a = 2;
        assert.equal(ro.a, 1, 'readonly блокирует запись');
        assert.equal(Pulse.isReadonly(ro), true);

        const shallow = Pulse.shallowReactive({ nested: { x: 1 } });
        assert.equal(Pulse.isReactive(shallow.nested), false, 'вложенный объект не обёрнут');
        let runs = 0;
        const stop = Pulse.effect(() => { shallow.nested; runs++; });
        await Pulse.nextTick();
        const base = runs;
        shallow.nested.x = 2;
        await Pulse.nextTick();
        assert.equal(runs, base, 'глубокая мутация shallow не триггерит');
        shallow.nested = { x: 3 };
        await Pulse.nextTick();
        assert.equal(runs, base + 1);
        stop.destroy();

        const scope = Pulse.effectScope();
        const store = Pulse.state({ n: 0 });
        let scoped = 0;
        scope.run(() => Pulse.watchEffect(() => { store.n; scoped++; }));
        await Pulse.nextTick();
        const scopedBase = scoped;
        store.n++;
        await Pulse.nextTick();
        assert.equal(scoped, scopedBase + 1);
        scope.stop();
        store.n++;
        await Pulse.nextTick();
        assert.equal(scoped, scopedBase + 1, 'эффекты scope остановлены');
    });

    it('restoreDom восстанавливает исходный DOM при unmount', async () => {
        const Pulse = loadPulse();
        const app = Pulse.createApp();
        app.register('store', Pulse.state({ text: 'rendered' }));
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.innerHTML = '<p class="orig">${store.text}</p>';
        app.mount(host);
        await Pulse.nextTick();
        assert.equal(host.querySelector('.orig').textContent, 'rendered');
        app.unmount();
        await Pulse.nextTick();
        assert.equal(host.querySelector('.orig').textContent, '${store.text}',
            'исходный DOM восстановлен');
        app.mount(host);
        await Pulse.nextTick();
        assert.equal(host.querySelector('.orig').textContent, 'rendered',
            'повторный mount работает');
        app.unmount();
    });
});

/* =========================================================================
   PULSE 1.0 — КОМПОНЕНТЫ
   ========================================================================= */
describe('1.0 — компоненты', () => {
    it('$props доступны только для чтения', async () => {
        const Pulse = loadPulse();
        const errors = [];
        Pulse.config.errorHandler = (err) => errors.push(err.message);
        Pulse.component({
            $name: 'x-ro',
            $props: { label: 'initial' },
            mutate() { this.$props.label = 'hacked'; },
            $html: '<b class="ro" data-text="$props.label"></b><button data-click="mutate">m</button>'
        });
        const { host } = mount(Pulse,
            html('<div><x-ro data-label="\'safe\'"></x-ro></div>'));
        await Pulse.nextTick();
        assert.equal(host.querySelector('.ro').textContent, 'safe');
        fire(host.querySelector('button'), 'click');
        await Pulse.nextTick();
        assert.equal(host.querySelector('.ro').textContent, 'safe', 'пропс не изменился');
        assert.ok(errors.some(m => /только для чтения/.test(m)), 'зафиксирована попытка мутации');
    });

    it('$shouldUpdate блокирует обновление пропсов', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'x-even',
            $props: { n: 0 },
            $shouldUpdate(prev, next) { return next.n % 2 === 0; },
            $html: '<span class="even" data-text="$props.n"></span>'
        });
        const store = Pulse.state({ n: 1 });
        Pulse.register('store', store);
        const { host } = mount(Pulse,
            html('<div><x-even data-prop-n="store.n"></x-even></div>'));
        await Pulse.nextTick();
        assert.equal(host.querySelector('.even').textContent, '0');
        store.n = 2;
        await Pulse.nextTick();
        assert.equal(host.querySelector('.even').textContent, '2');
        store.n = 3;
        await Pulse.nextTick();
        assert.equal(host.querySelector('.even').textContent, '2', 'нечётное обновление пропущено');
    });
});

/* =========================================================================
   PULSE 1.1 — СТИЛИ
   ========================================================================= */
describe('1.1 — стили: scoped CSS и utility-библиотеки', () => {
    it('css(), inject/remove и scoped-компилятор', () => {
        const Pulse = loadPulse();
        assert.equal(Pulse.styles.css({ color: 'red', fontSize: '12px' }),
            'color: red;font-size: 12px;');
        assert.match(Pulse.styles.css({
            color: 'red',
            '@media (min-width: 600px)': { color: 'blue' }
        }), /@media \(min-width: 600px\) \{color: blue;\}/);

        const record = Pulse.styles.inject('.a { color: red }', { id: 'style-test' });
        assert.ok(record.element);
        assert.ok(record.element.isConnected);
        assert.ok(document.querySelector('style[data-pulse-style="style-test"]'));
        Pulse.styles.inject('.a { color: blue }', { id: 'style-test' });
        assert.match(record.element.textContent, /blue/);
        assert.equal(Pulse.styles.remove('style-test'), true);
        assert.equal(record.element.parentNode, null);

        const scoped = Pulse.styles.scopeCss(
            'h1, .card > p:hover { color: red }' +
            '@media (min-width: 10px) { .x::before { content: "" } }' +
            ':global(body .app) .y { color: blue }',
            'data-s'
        );
        assert.match(scoped, /h1\[data-s\]/);
        assert.match(scoped, /\.card > p:hover\[data-s\]/);
        assert.match(scoped, /@media \(min-width: 10px\)\{[^}]*\.x\[data-s\]::before/);
        assert.match(scoped, /body \.app \.y\[data-s\]/);
        assert.doesNotMatch(scoped, /:global\(/);
    });

    it('$style компонента: scope-атрибут, :global и дедупликация', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'sc-card',
            $style: 'h1 { color: red } .title::before { content: "x" } :global(.outside) { color: blue }',
            $html: '<section class="card"><h1 class="title">Hi</h1><slot></slot></section>'
        });
        const { host } = mount(Pulse, html(
            '<div><sc-card><span class="slotted">S</span></sc-card>' +
            '<sc-card><span class="slotted">S2</span></sc-card></div>'
        ));
        await Pulse.nextTick();

        const cards = host.querySelectorAll('.card');
        assert.equal(cards.length, 2);
        const attrs = cards.map(card => card.attributes
            .map(item => item.name)
            .find(name => name.startsWith('data-pulse-scope-')));
        assert.ok(attrs[0], 'корень получил scope-атрибут');
        assert.equal(attrs[0], attrs[1], 'статический scope общий для экземпляров');
        assert.ok(host.querySelector('.title').hasAttribute(attrs[0]));
        assert.ok(!host.querySelector('.slotted').hasAttribute(attrs[0]),
            'слот-контент не получает scope компонента');

        const records = Pulse.styles.list().filter(record => record.key.startsWith('component:sc-card:'));
        const scoped = records.find(record => record.key.includes(':scoped'));
        const global = records.find(record => record.key.includes(':global'));
        assert.equal(records.filter(record => record.key.includes(':scoped')).length, 1,
            'CSS вставлен один раз для всех экземпляров');
        assert.match(scoped.css, new RegExp('\\.title\\[' + attrs[0] + '\\]::before'));
        assert.match(scoped.css, /h1\[data-pulse-scope-\d+\]\{/);
        assert.match(scoped.css, /\.outside\{ color: blue \}/);
        assert.doesNotMatch(scoped.css, /\.outside\[data-pulse-scope/);
        assert.equal(global, undefined, ':global внутри scoped не создаёт отдельный лист');
    });

    it('реактивный $style и $styles.media', async () => {
        const Pulse = loadPulse();
        Pulse.component({
            $name: 'sc-dyn',
            $props: { color: 'red' },
            $styles: { media: '(min-width: 600px)' },
            $style() { return '.dyn { color: ' + this.$props.color + ' }'; },
            $html: '<p class="dyn">D</p>'
        });
        const store = Pulse.state({ color: 'red' });
        Pulse.register('store', store);
        const { host } = mount(Pulse, html('<div><sc-dyn data-prop-color="store.color"></sc-dyn></div>'));
        await Pulse.nextTick();

        const find = () => Pulse.styles.list().find(record =>
            record.key.startsWith('component:sc-dyn:') && record.key.includes(':scoped'));
        assert.match(find().css, /@media \(min-width: 600px\) \{/);
        assert.match(find().css, /color: red/);
        store.color = 'blue';
        await Pulse.nextTick();
        assert.match(find().css, /color: blue/);
        assert.ok(host.querySelector('.dyn'));
    });

    it('pulsar: library, utilityClass, scan и ручной apply', () => {
        const Pulse = loadPulse();
        assert.equal(typeof Pulse.styles.library.apply, 'function');
        assert.equal(Pulse.styles.library, Pulse.pulsar);

        const className = Pulse.styles.utilityClass('p-4 bg-$primary');
        assert.match(className, /^pulse-u-/);
        const record = Pulse.styles.list().find(item => item.key === 'utility:' + className);
        assert.match(record.css, /padding: 4rem/);
        assert.match(record.css, /background-color: var\(--primary\)/);
        assert.match(Pulse.styles.apply('p-2'), /padding: 2rem/);

        const host = document.createElement('div');
        host.innerHTML = '<p class="p-3 flex">x</p>';
        document.body.appendChild(host);
        const watcher = Pulse.styles.enableUtilities({ root: host, observe: false });
        const scanned = Pulse.styles.list().find(item => item.key === 'utility:p-3');
        assert.ok(scanned, 'utility-класс из разметки просканирован');
        assert.match(scanned.css, /padding: 3rem/);
        assert.equal(host.querySelector('.p-3').classList.contains('flex'), true,
            'классы разметки не переписываются');
        watcher.stop();

        const link = Pulse.styles.href('/tailwind.css', { id: 'tw' });
        assert.equal(link.element.getAttribute('href'), '/tailwind.css');
        assert.equal(link.element.getAttribute('rel'), 'stylesheet');
        Pulse.styles.remove('tw');

        Pulse.styles.setNonce('nonce-123');
        const nonceRecord = Pulse.styles.inject('.nonce { color: red }', { id: 'nonce-style' });
        assert.equal(nonceRecord.element.getAttribute('nonce'), 'nonce-123');
        Pulse.styles.setNonce(null);
        assert.equal(nonceRecord.element.hasAttribute('nonce'), false);
    });
});

/* =========================================================================
   PULSE 1.1 — PULSAR: ПОЛЬЗОВАТЕЛЬСКИЕ VARS И RULES
   ========================================================================= */
describe('1.1 — Pulsar: vars, rules и готовые пресеты', () => {
    it('готовые vars/rules, кастомный инстанс и изоляция', () => {
        const Pulse = loadPulse();
        const Pulsar = Pulse.pulsar;
        assert.ok(Pulsar);
        assert.equal(global.Pulsar, Pulsar, 'UMD-глобал Pulsar указывает на подключённый инстанс');
        assert.equal(typeof Pulsar.create, 'function');
        assert.equal(typeof Pulsar.configure, 'function');
        assert.equal(Pulsar.version, '1.1.0');
        assert.match(Pulsar.apply('p-4 bg-$primary'), /padding: 4rem/);
        assert.ok(Pulsar.defaults.rules['p-$']);
        assert.ok(Pulsar.defaults.vars['$primary']);

        const custom = Pulsar.create({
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
        assert.notEqual(custom, Pulsar);
        assert.match(custom.apply('p-4 bg-$brand-content', false), /padding: 4rem/,
            'готовое правило p-$ унаследовано');
        assert.match(custom.apply('p-4 bg-$brand-content', false), /background-color: var\(--brand-content\)/,
            'длинная переменная заменяется раньше короткой');
        assert.match(custom.apply('brand-2', false), /color: var\(--brand-2\)/);
        assert.match(custom.apply('shadow-8', false), /box-shadow: 0 0 8px var\(--brand\)/);

        custom.vars['$brand'] = 'red';
        custom.rules['tone-$'] = [['outline-color', '$']];
        assert.match(custom.apply('bg-$brand tone-blue', false), /background-color: red/,
            'прямая мутация vars подхватывается');
        assert.match(custom.apply('tone-blue', false), /outline-color: blue/,
            'прямая мутация rules сбрасывает кэш шаблонов');
        assert.equal(Pulsar.apply('tone-blue', false), '',
            'кастомный инстанс не меняет базовый');
    });

    it('extend:false, per-call override и defaults', () => {
        const Pulse = loadPulse();
        const Pulsar = Pulse.pulsar;

        const tiny = Pulsar.create({
            extend: false,
            vars: { '$ink': 'var(--ink)' },
            rules: { 'ink-$': [['color', '$']] }
        });
        assert.equal(tiny.apply('p-4', false), '', 'готовые правила не подключены');
        assert.equal(tiny.apply('ink-$ink', false), 'color: var(--ink)');

        const defaults = Pulsar.defaults;
        const restored = Pulsar.create({
            extend: false,
            vars: defaults.vars,
            rules: defaults.rules
        });
        assert.match(restored.apply('p-2', false), /padding: 2rem/,
            'готовые vars/rules можно передать вручную');

        const override = Pulsar.apply('tag', {
            braces: false,
            extend: false,
            rules: { 'tag': [['color', 'red']] }
        });
        assert.equal(override, 'color: red');
        assert.equal(Pulsar.apply('tag', false), '',
            'per-call правило не сохраняется в инстансе');
    });

    it('configure/reset, нормализация и специфичность правил', () => {
        const Pulse = loadPulse();
        const Pulsar = Pulse.pulsar;

        Pulsar.configure({
            vars: { '$brand': 'var(--brand)' },
            rules: {
                'brand-$': [['color', '$']],
                'box': { padding: '1rem', 'border-color': 'var(--brand)' }
            }
        });
        assert.equal(Pulsar.apply('brand-$brand', false), 'color: var(--brand)');
        assert.match(Pulsar.apply('box', false), /padding: 1rem/);
        assert.match(Pulsar.apply('box', false), /border-color: var\(--brand\)/);
        assert.throws(() => { Pulsar.rules['bad-$-$'] = [['color', '$']]; }, /только один/);

        Pulsar.configure({
            replace: true,
            vars: { '$only': 'red' },
            rules: { 'only-$': [['color', '$']] }
        });
        assert.equal(Pulsar.apply('p-1', false), '', 'replace очищает готовые правила');
        assert.equal(Pulsar.apply('only-$only', false), 'color: red');

        Pulsar.reset();
        assert.equal(Pulsar.apply('brand-1', false), '');
        assert.match(Pulsar.apply('p-3', false), /padding: 3rem/);

        assert.equal(Pulsar.apply('gap-x-4', false), 'column-gap: 4rem',
            'специфичный gap-x-$ важнее gap-$');
        assert.equal(Pulsar.apply('ring-offset-2', false), '--ring-offset-width: 2');
        assert.equal(Pulsar.apply('col-span-2', false), 'grid-column: span 2 / span 2',
            'все "$" в шаблоне значения заменяются');
        assert.equal(Pulsar.apply('inset-x-2', false), 'left: 2rem; right: 2rem');
        assert.equal(Pulsar.apply('scale-x-50', false), 'transform: scaleX(50)');
        assert.equal(Pulsar.apply('rounded-$radius-box', false), 'border-radius: var(--radius-box)');
    });

    it('styles.use() принимает кастомный инстанс и vars/rules', () => {
        const Pulse = loadPulse();
        const custom = Pulse.pulsar.create({
            extend: false,
            rules: { 'ink': [['color', 'var(--ink)']] }
        });
        Pulse.styles.use(custom);
        assert.equal(Pulse.pulsar, custom);
        assert.equal(Pulse.styles.apply('ink'), 'color: var(--ink)');

        const configured = Pulse.pulsar.create();
        assert.equal(configured.apply('ink', false), 'color: var(--ink)',
            'дочерний инстанс наследует текущие rules');
        Pulse.styles.use(configured, {
            extend: false,
            vars: { '$tone': 'var(--tone)' },
            rules: { 'tone-$': [['color', '$']] }
        });
        assert.equal(Pulse.styles.apply('tone-$tone'), 'color: var(--tone)');
        assert.equal(Pulse.styles.apply('ink'), '',
            'extend:false в styles.use() очищает унаследованные rules');
        assert.equal(Pulse.styles.apply('tag', {
            extend: false,
            rules: { 'tag': [['color', 'red']] }
        }), 'color: red', 'styles.apply() принимает разовые vars/rules');
    });
});

/* =========================================================================
   PULSE 1.1 — ДОСТУПНОСТЬ
   ========================================================================= */
describe('1.1 — a11y: фокус, live-регионы, модальные окна', () => {
    it('getFocusable фильтрует и сортирует, focusElement добавляет tabindex', () => {
        const Pulse = loadPulse();
        const box = document.createElement('div');
        box.innerHTML =
            '<a id="link" href="#x">link</a>' +
            '<a id="nolink">no href</a>' +
            '<button id="disabled" disabled>x</button>' +
            '<button id="hidden" hidden>x</button>' +
            '<button id="aria-hidden" aria-hidden="true">x</button>' +
            '<input id="secret" type="hidden">' +
            '<span id="high" tabindex="2">2</span>' +
            '<span id="zero" tabindex="0">0</span>' +
            '<span id="minus" tabindex="-1">-1</span>';
        document.body.appendChild(box);
        const ids = Pulse.a11y.getFocusable(box).map(element => element.getAttribute('id'));
        assert.deepEqual(ids, ['high', 'link', 'zero']);

        const plain = document.createElement('div');
        document.body.appendChild(plain);
        assert.equal(Pulse.a11y.focusElement(plain), true);
        assert.equal(document.activeElement, plain);
        assert.equal(plain.getAttribute('tabindex'), '-1');
        plain.dispatchEvent(new TEvent('blur', { bubbles: false }));
        assert.equal(plain.hasAttribute('tabindex'), false, 'tabindex снят после blur');

        const outside = document.createElement('button');
        document.body.appendChild(outside);
        outside.focus();
        const restore = Pulse.a11y.saveFocus();
        const inner = document.createElement('button');
        document.body.appendChild(inner);
        inner.focus();
        restore();
        assert.equal(document.activeElement, outside);
    });

    it('focus trap: Tab по кругу, Escape и возврат фокуса', () => {
        const Pulse = loadPulse();
        const outside = document.createElement('button');
        outside.textContent = 'outside';
        document.body.appendChild(outside);
        outside.focus();

        const modal = document.createElement('div');
        modal.innerHTML = '<button id="a">A</button><button id="b">B</button>';
        document.body.appendChild(modal);
        const a = modal.querySelector('#a');
        const b = modal.querySelector('#b');

        const trap = Pulse.a11y.createFocusTrap(modal);
        assert.equal(trap.active, true);
        assert.equal(document.activeElement, a, 'фокус перешёл к первому элементу');

        b.focus();
        const forward = new TEvent('keydown', { bubbles: true, cancelable: true });
        forward.key = 'Tab';
        b.dispatchEvent(forward);
        assert.equal(forward.defaultPrevented, true);
        assert.equal(document.activeElement, a, 'Tab с последнего элемента уходит на первый');

        a.focus();
        const backward = new TEvent('keydown', { bubbles: true, cancelable: true });
        backward.key = 'Tab';
        backward.shiftKey = true;
        a.dispatchEvent(backward);
        assert.equal(backward.defaultPrevented, true);
        assert.equal(document.activeElement, b, 'Shift+Tab с первого элемента уходит на последний');

        const escape = new TEvent('keydown', { bubbles: true, cancelable: true });
        escape.key = 'Escape';
        modal.dispatchEvent(escape);
        assert.equal(trap.active, false);
        assert.equal(document.activeElement, outside, 'фокус возвращён наружу');

        const again = Pulse.a11y.createFocusTrap(modal, { onEscape(event) { event.preventDefault(); } });
        again.deactivate();
        assert.equal(again.active, false);
    });

    it('announce создаёт aria-live-регионы и очищается', () => {
        const Pulse = loadPulse();
        const polite = Pulse.a11y.announce('Сохранено');
        assert.ok(polite);
        assert.equal(polite.getAttribute('role'), 'status');
        assert.equal(polite.getAttribute('aria-live'), 'polite');
        assert.equal(polite.getAttribute('aria-atomic'), 'true');
        assert.equal(polite.textContent, 'Сохранено');
        assert.equal(polite.parentNode, document.body);
        assert.match(polite.style.position, /absolute/);

        const assertive = Pulse.a11y.announce('Ошибка', { politeness: 'assertive', timeout: 0 });
        assert.equal(assertive.getAttribute('role'), 'alert');
        assert.equal(assertive.textContent, 'Ошибка');
        assert.notEqual(polite, assertive);

        Pulse.a11y.clearAnnouncements();
        assert.equal(polite.textContent, '');
        assert.equal(assertive.textContent, '');
    });

    it('modal: aria, блокировка фона, Escape/backdrop и восстановление', () => {
        const Pulse = loadPulse();
        const background = document.createElement('button');
        background.textContent = 'background';
        document.body.appendChild(background);
        background.focus();

        const modal = document.createElement('div');
        modal.setAttribute('hidden', '');
        modal.innerHTML = '<h2 id="modal-title">Заголовок</h2><button id="ok">OK</button>';
        document.body.appendChild(modal);
        const ok = modal.querySelector('#ok');

        const controller = Pulse.a11y.createModal(modal, { labelledBy: 'modal-title' });
        assert.ok(controller);
        assert.equal(controller.isOpen, true);
        assert.equal(modal.hasAttribute('hidden'), false);
        assert.equal(modal.getAttribute('role'), 'dialog');
        assert.equal(modal.getAttribute('aria-modal'), 'true');
        assert.equal(modal.getAttribute('aria-labelledby'), 'modal-title');
        assert.equal(document.activeElement, ok);
        assert.equal(background.getAttribute('aria-hidden'), 'true');
        assert.equal(document.body.style.overflow, 'hidden');

        const escape = new TEvent('keydown', { bubbles: true, cancelable: true });
        escape.key = 'Escape';
        modal.dispatchEvent(escape);
        assert.equal(controller.isOpen, false);
        assert.equal(document.activeElement, background);
        assert.equal(background.hasAttribute('aria-hidden'), false);
        assert.equal(document.body.style.overflow, '');
        assert.equal(modal.hasAttribute('hidden'), true, 'исходное hidden восстановлено');
        assert.equal(modal.hasAttribute('role'), false);

        controller.open();
        assert.equal(controller.isOpen, true);
        modal.dispatchEvent(new TEvent('click', { bubbles: true, cancelable: true }));
        assert.equal(controller.isOpen, false, 'клик по backdrop закрывает');
        controller.destroy();
    });

    it('prefers-reduced-motion и motionSafe', () => {
        const Pulse = loadPulse();
        const listeners = [];
        global.matchMedia = () => ({
            matches: true,
            addEventListener(type, fn) { if (type === 'change') listeners.push(fn); },
            removeEventListener(type, fn) {
                if (type !== 'change') return;
                const index = listeners.indexOf(fn);
                if (index >= 0) listeners.splice(index, 1);
            }
        });
        assert.equal(Pulse.a11y.prefersReducedMotion(), true);
        assert.equal(Pulse.a11y.prefersReducedMotionQuery.matches, true);

        let current = null;
        const off = Pulse.a11y.onReducedMotionChange(value => { current = value; }, { immediate: true });
        assert.equal(current, true);
        assert.equal(listeners.length, 1);
        listeners[0]({ matches: false });
        assert.equal(current, false);
        off();
        assert.equal(listeners.length, 0);

        assert.equal(Pulse.a11y.motionSafe(() => 'animate'), undefined);
        assert.equal(Pulse.a11y.motionSafe(() => 'animate', () => 'instant'), 'instant');
    });
});

/* =========================================================================
   PULSE 1.1 — РОУТЕР
   ========================================================================= */
function mountWithRouter(Pulse, options, markup, configure) {
    const app = Pulse.createApp();
    const router = Pulse.createRouter(options);
    if (typeof configure === 'function') configure(router, app);
    Pulse.useRouter(app, router);
    const host = document.createElement('div');
    document.body.appendChild(host);
    host.innerHTML = markup || '<router-view></router-view>';
    app.mount(host);
    return { app, router, host };
}
function wait(ms = 10) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
function page(className, text, extra) {
    return {
        $html: '<div class="' + className + '">' + text + '</div>' + (extra || '')
    };
}

describe('1.1 — роутер: базовые маршруты, параметры и named routes', () => {
    it('history по умолчанию, params/query, resolve и currentRoute', async () => {
        const Pulse = loadPulse();
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            routes: [
                { path: '/', name: 'home', component: page('home', 'Home') },
                {
                    path: '/users/:id', name: 'user',
                    component: {
                        $html: '<div class="user"><span class="id" data-text="$route.params.id">' +
                            '</span><span class="tab" data-text="$query.tab"></span></div>'
                    }
                }
            ]
        });
        await router.isReady();
        await Pulse.nextTick();
        assert.ok(host.querySelector('.home'));
        assert.equal(router.currentRoute.name, 'home');
        assert.equal(router.currentRoute.path, '/');

        const result = await router.push('/users/42?tab=info');
        await Pulse.nextTick();
        assert.equal(result.name, 'user');
        assert.equal(result.params.id, '42');
        assert.equal(result.query.tab, 'info');
        assert.equal(router.currentRoute.fullPath, '/users/42?tab=info');
        assert.equal(router.currentRoute.href, '/users/42?tab=info');
        assert.equal(host.querySelector('.id').textContent, '42');
        assert.equal(host.querySelector('.tab').textContent, 'info');

        const resolved = router.resolve({ name: 'user', params: { id: 7 }, query: { tab: 'x' } });
        assert.equal(resolved.path, '/users/7');
        assert.equal(resolved.fullPath, '/users/7?tab=x');
        assert.equal(router.href({ name: 'user', params: { id: 8 } }), '/users/8');
        assert.equal(router.isActive('/users/42'), true);
        assert.equal(router.isActive({ name: 'user', params: { id: 42 }, query: { tab: 'info' } }, true), true);

        await router.push({ path: '/users/:id', params: { id: 9 } });
        assert.equal(router.currentRoute.path, '/users/9');
    });

    it('static route важнее параметра, named push и hash', async () => {
        const Pulse = loadPulse();
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            routes: [
                { path: '/', component: page('home', 'Home') },
                { path: '/users/new', name: 'new-user', component: page('new-user', 'New') },
                { path: '/users/:id', name: 'user', component: page('user', 'User') },
                { path: '/scroll', name: 'scroll', component: page('scroll', 'Scroll') }
            ]
        });
        await router.isReady();
        await router.push('/users/new');
        assert.ok(host.querySelector('.new-user'), 'статический /users/new выигрывает у :id');
        await router.push('/users/5');
        assert.ok(host.querySelector('.user'));
        await router.push({ name: 'scroll', hash: '#part' });
        assert.equal(router.currentRoute.path, '/scroll');
        assert.equal(router.currentRoute.hash, '#part');
        assert.equal(router.currentRoute.fullPath, '/scroll#part');
    });

    it('вложенные маршруты и index-child', async () => {
        const Pulse = loadPulse();
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/admin'),
            routes: [{
                path: '/admin',
                component: {
                    $html: '<div class="admin"><span class="admin-title">Admin</span><router-view></router-view></div>'
                },
                children: [
                    { path: '', name: 'admin-home', component: page('admin-home', 'Admin home') },
                    { path: 'users', name: 'admin-users', component: page('admin-users', 'Admin users') }
                ]
            }]
        });
        await router.isReady();
        await Pulse.nextTick();
        assert.ok(host.querySelector('.admin'));
        assert.ok(host.querySelector('.admin-home'), 'index-child отрисован во вложенном router-view');
        assert.equal(router.currentRoute.matched.length, 2);

        await router.push('/admin/users');
        await Pulse.nextTick();
        assert.ok(host.querySelector('.admin'));
        assert.ok(host.querySelector('.admin-users'));
        assert.equal(host.querySelector('.admin-home'), null);
        assert.equal(router.currentRoute.name, 'admin-users');
    });

    it('router-view: обновление состояния страницы не перемонтирует её', async () => {
        const Pulse = loadPulse();
        const store = Pulse.state({ form: { login: '' }, error: '' });
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/login'),
            routes: [
                {
                    path: '/login',
                    component: {
                        $html: '<form class="login"><input class="login-input" data-model.trim="store.form.login">' +
                            '<p class="error" data-if="store.error">${store.error}</p></form>'
                    }
                }
            ]
        }, undefined, (routerObject, app) => {
            app.register('store', store);
        });
        await router.isReady();
        await Pulse.nextTick();

        const input = host.querySelector('.login-input');
        assert.ok(input, 'поле ввода смонтировано');
        input.focus();
        assert.equal(document.activeElement, input);

        input.value = 'admin';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await Pulse.nextTick();

        assert.equal(store.form.login, 'admin');
        assert.equal(host.querySelector('.login-input'), input, 'узел input не пересоздан');
        assert.equal(input.isConnected, true);
        assert.equal(document.activeElement, input, 'фокус остался в поле ввода');

        store.error = 'Ошибка';
        await Pulse.nextTick();
        assert.equal(host.querySelector('.error').textContent, 'Ошибка');
        assert.equal(host.querySelector('.login-input'), input);
        assert.equal(document.activeElement, input);
    });

    it('router-link: href, active/exact-active и aria-current', async () => {
        const Pulse = loadPulse();
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            routes: [
                { path: '/', component: page('home', 'Home') },
                { path: '/users/:id', name: 'user', component: page('user', 'User') }
            ]
        }, '<router-view></router-view><router-link id="user-link" data-to="/users/7">User</router-link>');
        await router.isReady();
        const wrapper = host.querySelector('#user-link');
        assert.ok(wrapper, 'router-link смонтирован');
        const anchor = wrapper.querySelector('a');
        assert.equal(anchor.getAttribute('href'), '/users/7');
        assert.equal(anchor.getAttribute('aria-current'), null);

        await router.push('/users/7');
        await Pulse.nextTick();
        assert.equal(anchor.getAttribute('aria-current'), 'page');
        assert.ok(anchor.classList.contains('router-link-active'));
        assert.ok(anchor.classList.contains('router-link-exact-active'));

        const click = fire(anchor, 'click');
        assert.equal(click.defaultPrevented, true, 'клик по router-link отменяет переход браузера');
        await wait();
        assert.equal(router.currentRoute.path, '/users/7');
    });
});

describe('1.1 — роутер: guard-ы, redirect, 404 и lazy', () => {
    it('beforeEach redirect, beforeEnter abort, afterEach и duplicate', async () => {
        const Pulse = loadPulse();
        const calls = [];
        const { router } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            routes: [
                { path: '/', component: page('home', 'Home') },
                { path: '/login', component: page('login', 'Login') },
                { path: '/private', component: page('private', 'Private') },
                {
                    path: '/blocked',
                    beforeEnter() { calls.push('enter:/blocked'); return false; },
                    component: page('blocked', 'Blocked')
                }
            ]
        }, null, routerObject => {
            routerObject.beforeEach((to, from) => {
                calls.push('before:' + to.path);
                if (to.path === '/private') return { path: '/login' };
            });
            routerObject.afterEach((to, from, failure) => {
                calls.push('after:' + to.path + (failure ? ':' + failure.type : ''));
            });
        });
        await router.isReady();

        const aborted = await router.push('/blocked');
        assert.equal(Pulse.isNavigationFailure(aborted), true);
        assert.equal(Pulse.isNavigationFailure(aborted, Pulse.NavigationFailureType.aborted), true);
        assert.equal(router.currentRoute.path, '/');
        assert.ok(calls.includes('enter:/blocked'));
        assert.ok(calls.some(name => name.startsWith('after:/blocked:aborted')));

        const redirected = await router.push('/private');
        assert.equal(router.currentRoute.path, '/login');
        assert.equal(redirected.path, '/login');
        assert.equal(redirected.redirectedFrom.path, '/private');
        assert.ok(calls.includes('before:/login'));

        const duplicate = await router.push('/login');
        assert.equal(Pulse.isNavigationFailure(duplicate, Pulse.NavigationFailureType.duplicated), true);
    });

    it('setNotFound и catch-all компонент', async () => {
        const Pulse = loadPulse();
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            routes: [{ path: '/', component: page('home', 'Home') }]
        }, null, routerObject => {
            routerObject.setNotFound({ $html: '<p class="notfound">404</p>' });
        });
        await router.isReady();
        assert.equal(router.hasRoute('pulse-not-found'), true);
        await router.push('/missing/deep');
        await Pulse.nextTick();
        assert.ok(host.querySelector('.notfound'));
        assert.equal(router.currentRoute.name, 'pulse-not-found');
        assert.equal(router.currentRoute.params.pathMatch, 'missing/deep');
    });

    it('lazy-маршрут загружается один раз, поддерживает module.default', async () => {
        const Pulse = loadPulse();
        let loads = 0;
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            routes: [
                { path: '/', component: page('home', 'Home') },
                {
                    path: '/lazy',
                    component() {
                        loads++;
                        return Promise.resolve({ default: { $html: '<p class="lazy">Lazy</p>' } });
                    }
                }
            ]
        });
        await router.isReady();
        await router.push('/lazy');
        await Pulse.nextTick();
        assert.equal(loads, 1);
        assert.ok(host.querySelector('.lazy'));
        await router.push('/');
        await router.push('/lazy');
        assert.equal(loads, 1, 'повторный переход не загружает модуль заново');
    });
});

describe('1.1 — роутер: фокус, анонсы, scroll и history-режимы', () => {
    it('после навигации: focus, title, aria-live и scrollBehavior', async () => {
        const Pulse = loadPulse();
        const scrolls = [];
        global.scrollTo = options => scrolls.push(options);
        const { router, host } = mountWithRouter(Pulse, {
            history: Pulse.createMemoryHistory('/'),
            scrollBehavior(to) {
                return { left: 0, top: to.meta && to.meta.top ? to.meta.top : 0 };
            },
            routes: [
                {
                    path: '/',
                    component: { $html: '<h1 class="home-title" data-route-focus tabindex="-1">Home</h1>' }
                },
                {
                    path: '/next',
                    meta: { title: 'Next title', announce: 'Открыта страница Next', top: 120 },
                    component: { $html: '<div><h1 class="next-title" data-route-focus tabindex="-1">Next</h1></div>' }
                }
            ]
        });
        await router.isReady();
        await Pulse.nextTick();
        const outside = document.createElement('button');
        document.body.appendChild(outside);
        outside.focus();
        scrolls.length = 0;

        await router.push('/next');
        await Pulse.nextTick();
        assert.equal(router.currentRoute.path, '/next');
        assert.equal(document.activeElement, host.querySelector('.next-title'),
            'фокус переведён на data-route-focus');
        assert.equal(document.title, 'Next title');
        const live = document.querySelector('[data-pulse-live="polite"]');
        assert.ok(live);
        assert.equal(live.textContent, 'Открыта страница Next');
        assert.equal(scrolls[scrolls.length - 1].top, 120, 'scrollBehavior применил позицию');
        Pulse.a11y.clearAnnouncements();
    });

    it('scroll restoration при back и прокрутка к hash-цели', async () => {
        const Pulse = loadPulse();
        const scrolls = [];
        global.scrollTo = options => scrolls.push(options);
        global.scrollX = 15;
        global.scrollY = 25;
        const originalScrollIntoView = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (options) { this._scrollIntoView = options; };
        try {
            const { router, host } = mountWithRouter(Pulse, {
                history: Pulse.createMemoryHistory('/a'),
                routes: [
                    { path: '/a', component: page('a', 'A') },
                    { path: '/b', component: page('b', 'B') },
                    {
                        path: '/hash',
                        component: { $html: '<section><h1 id="section">Section</h1></section>' }
                    }
                ]
            });
            await router.isReady();
            await router.push('/b');
            scrolls.length = 0;
            global.scrollX = 99;
            global.scrollY = 100;
            router.back();
            await wait(30);
            assert.equal(router.currentRoute.path, '/a');
            assert.equal(scrolls[scrolls.length - 1].top, 25, 'позиция /a восстановлена из кэша');

            await router.push('/hash#section');
            await Pulse.nextTick();
            const section = host.querySelector('#section');
            assert.ok(section._scrollIntoView, 'hash-цель прокручена');
            assert.equal(section._scrollIntoView.block, 'start');
        } finally {
            if (originalScrollIntoView) Element.prototype.scrollIntoView = originalScrollIntoView;
            else delete Element.prototype.scrollIntoView;
            Pulse.a11y.clearAnnouncements();
        }
    });

    it('createWebHistory: location, createHref, push/replace и popstate', () => {
        const Pulse = loadPulse();
        const mock = installBrowserMock({ pathname: '/app/users', search: '?x=1', hash: '#h' });
        const history = Pulse.createWebHistory('/app');
        assert.equal(history.mode, 'history');
        assert.equal(history.location, '/users?x=1#h');
        assert.equal(history.createHref('/next'), '/app/next');

        history.push('/next?y=2', { page: 2 });
        assert.equal(mock.state.pathname, '/app/next');
        assert.equal(mock.state.search, '?y=2');
        assert.equal(history.location, '/next?y=2');
        assert.deepEqual(history.state, { page: 2 });

        history.replace('/replaced', { page: 3 });
        assert.equal(history.location, '/replaced');
        assert.deepEqual(history.state, { page: 3 });

        mock.state.pathname = '/application';
        assert.equal(history.location, '/application', 'base не вырезается из похожего префикса');
        mock.state.pathname = '/app';
        assert.equal(history.location, '/', 'точное совпадение base даёт /');

        const seen = [];
        const off = history.listen(info => seen.push(info.location));
        mock.state.pathname = '/app/other';
        mock.state.search = '';
        mock.state.hash = '';
        mock.dispatch('popstate', { type: 'popstate' });
        assert.deepEqual(seen, ['/other']);
        off();
        history.stop();
    });

    it('createWebHashHistory и router в hash-режиме', async () => {
        const Pulse = loadPulse();
        const mock = installBrowserMock({ pathname: '/', hash: '#/app/users?tab=1' });
        const history = Pulse.createWebHashHistory('/app');
        assert.equal(history.mode, 'hash');
        assert.equal(history.location, '/users?tab=1');
        assert.equal(history.createHref('/next'), '#/app/next');

        history.push('/next?x=1');
        assert.equal(mock.state.hash, '#/app/next?x=1');
        assert.equal(history.location, '/next?x=1');
        const seen = [];
        const off = history.listen(info => seen.push(info.location));
        mock.state.hash = '#/app/other';
        mock.dispatch('hashchange', { type: 'hashchange' });
        assert.deepEqual(seen, ['/other']);
        off();
        mock.state.hash = '#/application';
        assert.equal(history.location, '/application', 'hash-base не трогает похожий префикс');
        mock.state.hash = '#/app/users?tab=1';

        const router = Pulse.createRouter({
            history,
            routes: [
                { path: '/users', component: page('hash-users', 'Users') },
                { path: '/next', component: page('hash-next', 'Next') }
            ]
        });
        const app = Pulse.createApp();
        Pulse.useRouter(app, router);
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.innerHTML = '<router-view></router-view>';
        app.mount(host);
        await router.isReady();
        await Pulse.nextTick();
        assert.ok(host.querySelector('.hash-users'));
        await router.push('/next');
        assert.equal(mock.state.hash, '#/app/next');
        assert.ok(host.querySelector('.hash-next'));
    });

    it('router с createWebHistory обновляет URL', async () => {
        const Pulse = loadPulse();
        const mock = installBrowserMock({ pathname: '/' });
        const web = Pulse.createWebHistory();
        const app = Pulse.createApp();
        const router = Pulse.createRouter({
            history: web,
            routes: [
                { path: '/', component: page('web-home', 'Home') },
                { path: '/about', component: page('web-about', 'About') }
            ]
        });
        Pulse.useRouter(app, router);
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.innerHTML = '<router-view></router-view>';
        app.mount(host);
        await router.isReady();
        await router.push('/about');
        assert.equal(mock.state.pathname, '/about');
        assert.ok(host.querySelector('.web-about'));
    });
});

function installBrowserMock(initial) {
    const state = {
        pathname: initial.pathname || '/',
        search: initial.search || '',
        hash: initial.hash || ''
    };
    const listeners = Object.create(null);
    function applyUrl(url) {
        let value = String(url);
        state.hash = '';
        const hashIndex = value.indexOf('#');
        if (hashIndex >= 0) {
            state.hash = value.slice(hashIndex);
            value = value.slice(0, hashIndex);
        }
        state.search = '';
        const queryIndex = value.indexOf('?');
        if (queryIndex >= 0) {
            state.search = value.slice(queryIndex);
            value = value.slice(0, queryIndex);
        }
        if (value) state.pathname = value[0] === '/' ? value : '/' + value;
    }
    global.location = state;
    global.history = {
        state: null,
        pushState(value, title, url) { this.state = value; applyUrl(url); },
        replaceState(value, title, url) { this.state = value; applyUrl(url); },
        go() {}
    };
    global.addEventListener = (type, fn) => {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
    };
    global.removeEventListener = (type, fn) => {
        const list = listeners[type];
        if (!list) return;
        const index = list.indexOf(fn);
        if (index >= 0) list.splice(index, 1);
    };
    return {
        state,
        listeners,
        dispatch(type, event) {
            for (const fn of [...(listeners[type] || [])]) fn(event);
        }
    };
}
