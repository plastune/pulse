/*!
 * Pulse 1.0.0 — компактная реактивная UI-библиотека без зависимостей.
 * =====================================================================
 *
 * ВОЗМОЖНОСТИ
 *  - Глубокая Proxy-реактивность plain-объектов, массивов, Map и Set;
 *    toRaw/markRaw/isReactive/isReadonly/shallowReactive/readonly,
 *    кэшируемые $computed с транзитивной инвалидацией.
 *  - Вотчеры: $watch/Pulse.watch с { immediate, once, deep, flush }, watchEffect.
 *  - Пакетный планировщик: nextTick(), batch(), flushSync(), startTransition(),
 *    effect()/effectScope()/onScopeDispose().
 *  - Изолированные приложения createApp(): собственные компоненты, глобалы,
 *    provides, refs, selectSyncs и конфигурация. Pulse.* — приложение по умолчанию.
 *  - Шаблоны: интерполяция ${...}, data-if/-if-not/-else-if/-else, data-for
 *    (keyed, LIS), data-show, data-class, data-style, data-text, data-html,
 *    data-attr-<name>, data-value,
 *    data-model[.lazy.number.trim], data-click, data-on-<event>[.mods], data-ref.
 *  - Компоненты: readonly-пропсы, $emits, локальное состояние, $value/data-model,
 *    именованные и scoped-слоты, $emit, $refs, $el, $provide/$inject,
 *    $errorCaptured, $shouldUpdate, memo(), полный жизненный цикл.
 *  - <pulse-error-boundary> со слотом fallback и $reset.
 *  - Безопасность: CSP-safe DSL без eval/new Function, запрет
 *    __proto__/constructor/prototype, allowlist URL-схем, запрет inline on*,
 *    srcdoc и data-attr-on*, хук sanitizeHTML + Trusted Types.
 *  - Pulse.mount(el) компилирует DOM НА МЕСТЕ; unmount с restoreDom
 *    восстанавливает исходный контент хоста.
 *
 * API
 *   createApp, state, component, memo, mount, unmount, nextTick, flushSync,
 *   batch, startTransition, watch, watchEffect, effectScope, onScopeDispose,
 *   dispose, effect, toRaw, markRaw, isReactive, isReadonly, isShallow,
 *   shallowReactive, readonly, register, registerGlobals, refs, config, version
 *
 * ОГРАНИЧЕНИЯ: data-for итерирует массивы; Date/class-инстансы не реактивны;
 * data-html требует config.sanitizeHTML для недоверенного контента.
 */
(function (global, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (global) {
        global.Pulse = api;
        if (api.config.legacyGlobals) {
            global.state = api.state;
            global.component = api.component;
        }
    }
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const VERSION = '3.0.0';
    const __DEV__ = true;
    const HTML_NS = 'http://www.w3.org/1999/xhtml';
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const XLINK_NS = 'http://www.w3.org/1999/xlink';
    const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);
    const SCOPE_TAG = Symbol('pulse.scope');
    const SCOPE_APP = Symbol('pulse.app');

    /* ---------- Конфигурация и ошибки ---------- */
    const config = {
        errorHandler: null,
        warn: null,
        strict: false,
        windowGlobals: false,
        legacyGlobals: false,
        autoMount: false,
        sanitizeHTML: null,
        urlPolicy: null,
        restoreDom: true,
        trustedTypes: true,
        profiler: null,
        performanceMarks: false
    };
    const CONFIG_KEYS = [
        'errorHandler', 'warn', 'strict', 'windowGlobals', 'legacyGlobals',
        'autoMount', 'sanitizeHTML', 'urlPolicy', 'restoreDom', 'trustedTypes',
        'profiler', 'performanceMarks'
    ];
    const warnedOnce = new Set();
    let activeOwner = null;
    let activeApp = null;
    /** Приложение по умолчанию: обслуживает обратно совместимый Pulse.* API. */
    let defaultApp = null;
    let currentOwner = null;

    function normalizeError(err) {
        if (err instanceof Error) return err;
        return new Error(typeof err === 'string' ? err : String(err));
    }
    function warnNow(message, info) {
        try {
            if (typeof config.warn === 'function') { config.warn(message, info); return; }
            if (__DEV__ && typeof console !== 'undefined') console.warn('[Pulse] ' + message, info !== undefined ? info : '');
        } catch (_) { /* ignore */ }
    }
    function warnOnce(key, message, info) {
        if (warnedOnce.has(key)) return;
        warnedOnce.add(key);
        warnNow(message, info);
    }
    function callProfiler(name, payload) {
        const target = (payload && payload.app && payload.app.config && payload.app.config.profiler)
            || config.profiler;
        if (target && typeof target[name] === 'function') {
            try { target[name](payload); } catch (err) { warnNow('profiler.' + name + ': ' + err.message); }
        }
        if (config.performanceMarks && typeof performance !== 'undefined' && performance.mark) {
            try { performance.mark('pulse:' + name); } catch (_) { /* ignore */ }
        }
    }
    function componentStack(owner) {
        const names = [];
        let current = owner;
        let guard = 0;
        while (current && guard++ < 100) {
            const name = current.def && (current.def.$name || current.def.name);
            names.push(name || (current.isBoundary ? 'pulse-error-boundary' : 'component'));
            current = current.parentComponent;
        }
        return names.length ? names.reverse().join(' > ') : 'app';
    }

    /* Централизованная обработка ошибок: $errorCaptured → boundary → errorHandler. */
    function reportError(err, info, owner, extra) {
        const e = normalizeError(err);
        const source = owner || activeOwner || currentOwner || null;
        const stack = componentStack(source);
        let current = source;
        let captured = false;
        let stopped = false;
        let guard = 0;
        while (current && guard++ < 100) {
            const hook = current.def && current.def.$errorCaptured;
            if (typeof hook === 'function') {
                try {
                    if (hook.call(current.proxy, e, info, stack) === false) { stopped = true; break; }
                } catch (hookErr) {
                    reportError(hookErr, '$errorCaptured', current.parentComponent, extra);
                }
            }
            if (current.isBoundary) {
                if (current.capture(e, info, stack)) { captured = true; break; }
            }
            current = current.parentComponent;
        }
        const app = (source && source.app) || activeApp || defaultApp;
        const cfg = (app && app.config) || config;
        if (typeof cfg.errorHandler === 'function') {
            try {
                cfg.errorHandler(e, info, Object.assign({ componentStack: stack, app, captured, stopped }, extra || {}));
                return;
            } catch (handlerErr) {
                e.pulseHandlerError = handlerErr;
            }
        }
        if (!captured && __DEV__ && typeof console !== 'undefined') {
            if (info !== undefined) console.error('Pulse:', e, info);
            else console.error('Pulse:', e);
        }
    }
    function handleError(err, info) {
        reportError(err, info, activeOwner || currentOwner || null);
    }

    /* ---------- Планировщик ---------- */
    const pending = new Set();
    const postEffects = new Set();
    const preWatchers = [];
    const postWatchers = [];
    const tickWaiters = [];
    const activeApps = new Set();
    let flushScheduled = false;
    let batchDepth = 0;
    let flushing = false;
    let transitionDepth = 0;

    function requestFlush() {
        if (flushScheduled || flushing) return;
        flushScheduled = true;
        const run = () => {
            flushScheduled = false;
            flush();
        };
        if (transitionDepth > 0 && typeof setTimeout === 'function') setTimeout(run, 0);
        else if (typeof queueMicrotask === 'function') queueMicrotask(run);
        else Promise.resolve().then(run);
    }

    function scheduleEffect(e) {
        if (!e.active) return;
        if (e.markDirty) e.markDirty();
        if (e.flush === 'post') postEffects.add(e);
        else pending.add(e);
        if (!batchDepth) requestFlush();
    }

    function runWatcherQueue(queue, kind) {
        if (!queue.length) return;
        const batchQueue = queue.splice(0);
        for (const entry of batchQueue) {
            dispatchWatcher(entry.watcher, entry.value, entry.oldValue, entry.key, kind);
        }
    }

    function flush() {
        if (batchDepth || flushing) return;
        flushing = true;
        const rerun = [];
        let guard = 0;
        try {
            runWatcherQueue(preWatchers, 'pre');
            while (pending.size) {
                if (++guard > 500) {
                    const chain = [...pending].slice(0, 12).map(e => {
                        const where = e.owner ? componentStack(e.owner) : 'app';
                        return (e.label || 'effect') + ' @ ' + where;
                    });
                    reportError('цикл обновлений прерван (рекурсивная мутация?): ' + chain.join(' → '),
                        'scheduler', null);
                    pending.clear();
                    postEffects.clear();
                    break;
                }
                const batchQueue = [...pending];
                pending.clear();
                for (const e of batchQueue) {
                    if (!e.active) continue;
                    rerun.push(e);
                    try { e.run(); } catch (err) { reportError(err, e.label || 'effect', e.owner); }
                }
                if (preWatchers.length) runWatcherQueue(preWatchers, 'pre');
            }
            runWatcherQueue(postWatchers, 'post');
            while (postEffects.size) {
                const batchQueue = [...postEffects];
                postEffects.clear();
                for (const e of batchQueue) {
                    if (!e.active) continue;
                    try { e.run(); } catch (err) { reportError(err, e.label || 'post effect', e.owner); }
                }
                if (preWatchers.length) runWatcherQueue(preWatchers, 'pre');
                runWatcherQueue(postWatchers, 'post');
                if (pending.size) {
                    if (++guard > 500) {
                        reportError('цикл post-эффектов прерван', 'scheduler', null);
                        pending.clear();
                        break;
                    }
                    const next = [...pending];
                    pending.clear();
                    for (const e of next) {
                        if (!e.active) continue;
                        try { e.run(); } catch (err) { reportError(err, e.label || 'effect', e.owner); }
                    }
                }
            }
            for (const app of activeApps) {
                for (const sync of [...app.selectSyncs]) {
                    try { sync(); } catch (err) { reportError(err, 'select sync', null); }
                }
            }
            callProfiler('onCommit', { effects: rerun.length, app: activeApp });
        } finally {
            flushing = false;
        }
        if (pending.size || postEffects.size || preWatchers.length || postWatchers.length) {
            if (!batchDepth) requestFlush();
        } else if (!batchDepth) {
            drainWaiters();
        }
    }

    function drainWaiters() {
        const waiters = tickWaiters.splice(0);
        for (const resolve of waiters) resolve();
    }

    function ensureFlushOrDrain() {
        if (batchDepth) return;
        if (pending.size || postEffects.size || preWatchers.length || postWatchers.length || flushing) {
            if (!flushScheduled) requestFlush();
        } else if (typeof queueMicrotask === 'function') {
            queueMicrotask(drainWaiters);
        } else {
            Promise.resolve().then(drainWaiters);
        }
    }

    /** Дождаться применения всех реактивных обновлений. */
    function nextTick(fn) {
        const p = new Promise(resolve => {
            tickWaiters.push(resolve);
            ensureFlushOrDrain();
        });
        return fn ? p.then(fn) : p;
    }

    /** Применить все накопленные обновления синхронно. */
    function flushSync(fn) {
        if (typeof fn === 'function') {
            const prevBatch = batchDepth;
            batchDepth = 0;
            try { fn(); } finally { batchDepth = prevBatch; }
        }
        if (flushing) return;
        const prevBatch = batchDepth;
        batchDepth = 0;
        try { flush(); } finally { batchDepth = prevBatch; }
    }

    /** Сгруппировать мутации: эффекты выполнятся одним пакетом после fn. */
    function batch(fn) {
        batchDepth++;
        try {
            return fn();
        } finally {
            batchDepth--;
            if (!batchDepth) {
                if (pending.size || postEffects.size || preWatchers.length || postWatchers.length) {
                    if (!flushScheduled) requestFlush();
                } else if (tickWaiters.length) {
                    if (typeof queueMicrotask === 'function') queueMicrotask(drainWaiters);
                    else Promise.resolve().then(drainWaiters);
                }
            }
        }
    }

    /** Низкоприоритетные обновления: flush уходит в следующую макрозадачу. */
    function startTransition(fn) {
        transitionDepth++;
        try {
            return batch(fn);
        } finally {
            transitionDepth--;
            if (!transitionDepth && (pending.size || postEffects.size)) requestFlush();
        }
    }

    /* ---------- Подписки (бакеты по корню стора) ---------- */
    let activeEffect = null;
    const subscriptions = new Map(); // root -> Map(dep -> Set<effect|computed>)

    function rootOf(path) {
        const i = path.indexOf('.');
        return i < 0 ? path : path.slice(0, i);
    }
    function subscribersOf(path) {
        const bucket = subscriptions.get(rootOf(path));
        return bucket ? bucket.get(path) : undefined;
    }
    function subscribe(dep, e) {
        const root = rootOf(dep);
        let bucket = subscriptions.get(root);
        if (!bucket) subscriptions.set(root, bucket = new Map());
        let set = bucket.get(dep);
        if (!set) bucket.set(dep, set = new Set());
        set.add(e);
    }
    function unsubscribe(dep, e) {
        const root = rootOf(dep);
        const bucket = subscriptions.get(root);
        if (!bucket) return;
        const set = bucket.get(dep);
        if (set) {
            set.delete(e);
            if (!set.size) bucket.delete(dep);
        }
        if (!bucket.size) subscriptions.delete(root);
    }
    function track(path) {
        if (activeEffect && path) activeEffect.deps.add(path);
    }
    function untrack(fn) {
        const prev = activeEffect;
        activeEffect = null;
        try { return fn(); } finally { activeEffect = prev; }
    }

    /* ---------- Эффекты ---------- */
    let activeScope = null;
    class Effect {
        constructor(runFn, bag, options) {
            options = options || {};
            this.runFn = runFn;
            this.deps = new Set();
            this.active = true;
            this.deep = !!options.deep;
            this.flush = options.flush === 'post' ? 'post' : 'pre';
            this.bag = bag || null;
            this.owner = options.owner || currentOwner || null;
            this.scope = options.scope !== undefined ? options.scope : activeScope;
            this.label = options.label || runFn.name || 'effect';
            this.cleanups = [];
            this._running = false;
            if (this.bag) this.bag.push(this);
            if (this.scope && this.scope.active) this.scope.effects.push(this);
        }
        run() {
            if (!this.active || this._running) return;
            this._running = true;
            for (const dep of this.deps) unsubscribe(dep, this);
            this.deps.clear();
            if (this.cleanups.length) {
                const cleanups = this.cleanups.splice(0);
                for (const cleanup of cleanups) {
                    try { cleanup(); } catch (err) { reportError(err, 'cleanup', this.owner); }
                }
            }
            const previous = activeEffect;
            const previousOwner = activeOwner;
            const previousCurrent = currentOwner;
            activeEffect = this;
            activeOwner = this.owner;
            currentOwner = this.owner;
            let onCleanup;
            if (this.watchEffect) {
                onCleanup = fn => {
                    if (typeof fn === 'function') this.cleanups.push(fn);
                    return () => {
                        const i = this.cleanups.indexOf(fn);
                        if (i >= 0) this.cleanups.splice(i, 1);
                    };
                };
            }
            try {
                this.runFn(onCleanup);
            } catch (err) {
                reportError(err, this.label, this.owner);
            } finally {
                activeEffect = previous;
                activeOwner = previousOwner;
                currentOwner = previousCurrent;
                this._running = false;
            }
            if (!this.active) return;
            for (const dep of this.deps) subscribe(dep, this);
            callProfiler('onEffectRun', { effect: this, owner: this.owner, app: this.owner && this.owner.app });
        }
        destroy() {
            if (!this.active) return;
            this.active = false;
            for (const dep of this.deps) unsubscribe(dep, this);
            this.deps.clear();
            pending.delete(this);
            postEffects.delete(this);
            for (const cleanup of this.cleanups.splice(0)) {
                try { cleanup(); } catch (err) { reportError(err, 'cleanup', this.owner); }
            }
            if (this.bag) {
                const i = this.bag.indexOf(this);
                if (i >= 0) this.bag.splice(i, 1);
            }
            if (this.scope) {
                const i = this.scope.effects.indexOf(this);
                if (i >= 0) this.scope.effects.splice(i, 1);
            }
        }
    }
    function effect(runFn, bag, options) {
        const instance = new Effect(runFn, bag, options);
        instance.run();
        return instance;
    }
    function watchEffect(fn, options) {
        options = options || {};
        const instance = new Effect(fn, null, Object.assign({}, options, { watchEffect: true }));
        instance.run();
        const stop = function () { instance.destroy(); };
        stop.stop = stop;
        stop.destroy = stop;
        stop.active = () => instance.active;
        return stop;
    }
    function effectScope() {
        const scope = {
            active: true,
            effects: [],
            cleanups: [],
            run(fn) {
                if (!scope.active) return undefined;
                const prev = activeScope;
                activeScope = scope;
                try { return fn(); } finally { activeScope = prev; }
            },
            stop() {
                if (!scope.active) return;
                scope.active = false;
                for (const e of scope.effects.splice(0).reverse()) e.destroy();
                for (const fn of scope.cleanups.splice(0).reverse()) {
                    try { fn(); } catch (err) { reportError(err, 'effectScope', null); }
                }
            },
            on() { return scope; }
        };
        return scope;
    }
    function onScopeDispose(fn) {
        if (activeScope) { activeScope.cleanups.push(fn); return true; }
        warnNow('onScopeDispose() вызван вне effectScope()');
        return false;
    }

    /* ---------- Кэшируемые computed ---------- */
    class Computed {
        constructor(fn, proxy, path, owner) {
            this.fn = fn;
            this.proxy = proxy;
            this.path = path;
            this.owner = owner || null;
            this.deps = new Set();
            this.active = true;
            this.dirty = true;
            this.initialized = false;
            this.value = undefined;
            this._running = false;
        }
        /* Инвалидация распространяется на зависимые computed сразу, чтобы
           синхронное чтение цепочки возвращало актуальное значение. */
        markDirty() {
            if (this.dirty) return;
            this.dirty = true;
            const set = subscribersOf(this.path);
            if (!set) return;
            for (const e of [...set]) {
                if (e !== this && typeof e.markDirty === 'function') {
                    e.markDirty();
                    if (e.active) {
                        if (e.flush === 'post') postEffects.add(e);
                        else pending.add(e);
                    }
                }
            }
        }
        run() {
            if (!this.active || this._running) return;
            if (!this.dirty && this.initialized) return;
            this._running = true;
            for (const dep of this.deps) unsubscribe(dep, this);
            this.deps.clear();
            const prev = activeEffect;
            const prevOwner = activeOwner;
            const prevCurrent = currentOwner;
            activeEffect = this;
            activeOwner = this.owner;
            currentOwner = this.owner;
            let next;
            try {
                next = this.fn.call(this.proxy);
            } catch (err) {
                reportError(err, '$computed ' + this.path, this.owner);
                next = this.value;
            } finally {
                activeEffect = prev;
                activeOwner = prevOwner;
                currentOwner = prevCurrent;
                this._running = false;
            }
            for (const dep of this.deps) subscribe(dep, this);
            this.dirty = false;
            if (!this.initialized) {
                this.initialized = true;
                this.value = next;
            } else if (!Object.is(next, this.value)) {
                const old = this.value;
                this.value = next;
                notifyPath(this.path, 'normal', old);
            }
        }
        get() {
            if (this._running) {
                reportError('циклический $computed: ' + this.path, '$computed', this.owner);
                return undefined;
            }
            if (this.dirty) this.run();
            return this.value;
        }
        destroy() {
            this.active = false;
            for (const dep of this.deps) unsubscribe(dep, this);
            this.deps.clear();
            pending.delete(this);
            postEffects.delete(this);
        }
    }

    /* ---------- Вотчеры ---------- */
    const watcherBuckets = new Map(); // rootPath -> Set<watcher>

    function addWatcher(w) {
        let set = watcherBuckets.get(w.rootPath);
        if (!set) watcherBuckets.set(w.rootPath, set = new Set());
        set.add(w);
    }
    function removeWatcher(w) {
        w.active = false;
        const set = watcherBuckets.get(w.rootPath);
        if (set) {
            set.delete(w);
            if (!set.size) watcherBuckets.delete(w.rootPath);
        }
    }
    function normalizeWatchOptions(options) {
        options = options || {};
        if (typeof options === 'function') options = { handler: options };
        const flush = options.flush === 'pre' || options.flush === 'post' ? options.flush : 'sync';
        return {
            handler: options.handler,
            immediate: !!options.immediate,
            once: !!options.once,
            deep: options.deep !== false,
            flush
        };
    }
    function watchValue(w) {
        if (!w.key) return w.proxy;
        const segments = String(w.key).split('.').filter(Boolean);
        let value = w.proxy;
        for (const segment of segments) {
            if (value == null) return undefined;
            value = value[segment];
        }
        return value;
    }
    function dispatchWatcher(w, value, oldValue, key, kind) {
        if (!w.active) return;
        w.queue.push({ value, oldValue, key });
        if (w.running) return;
        w.running = true;
        try {
            while (w.queue.length && w.active) {
                const change = w.queue.shift();
                untrack(function () {
                    try { w.fn.call(w.proxy, change.value, change.oldValue, change.key); }
                    catch (err) { reportError(err, '$watch' + (w.key ? ' ' + w.key : ''), w.owner); }
                });
                if (w.once) { removeWatcher(w); break; }
            }
        } finally {
            w.running = false;
        }
    }
    function queueWatcher(w, value, oldValue, key) {
        if (w.flush === 'sync') dispatchWatcher(w, value, oldValue, key, 'sync');
        else {
            const entry = { watcher: w, value, oldValue, key };
            (w.flush === 'post' ? postWatchers : preWatchers).push(entry);
            requestFlush();
        }
    }
    function registerWatcher(meta, rootPath, key, fn, proxy, options, owner) {
        const opts = normalizeWatchOptions(fn && typeof fn === 'object' && !options ? fn : options);
        const handler = typeof fn === 'function' ? fn : (opts.handler || (fn && fn.handler));
        if (typeof handler !== 'function') {
            reportError('watch() ожидает функцию', '$watch', owner || null);
            return null;
        }
        const w = {
            rootPath, key: String(key || ''), fn: handler, proxy,
            owner: owner || null, active: true, running: false, queue: [],
            immediate: opts.immediate, once: opts.once, deep: opts.deep, flush: opts.flush
        };
        addWatcher(w);
        meta.watchers.push(w);
        if (w.immediate) {
            untrack(function () {
                dispatchWatcher(w, watchValue(w), undefined, w.key || undefined, 'sync');
            });
        }
        return w;
    }
    function watchMatches(watcher, changed) {
        const path = watcher.key
            ? watcher.rootPath + '.' + watcher.key
            : watcher.rootPath;
        if (changed === path) return true;
        if (!watcher.deep) return false;
        return changed.startsWith(path + '.') || path.startsWith(changed + '.');
    }

    function notifyPath(path, mode, oldValue) {
        const structural = mode === 'structural';
        const root = rootOf(path);
        const wb = watcherBuckets.get(root);
        if (wb) {
            for (const w of [...wb]) {
                if (!w.active || !watchMatches(w, path)) continue;
                let value;
                const prevEffect = activeEffect;
                const prevOwner = activeOwner;
                activeEffect = null;
                activeOwner = w.owner;
                try { value = watchValue(w); } finally {
                    activeEffect = prevEffect;
                    activeOwner = prevOwner;
                }
                queueWatcher(w, value, oldValue, w.key || undefined);
            }
        }
        const bucket = subscriptions.get(root);
        if (!bucket) return;
        const effects = new Set();
        for (const [dep, set] of bucket) {
            if (dep === path) {
                for (const e of set) effects.add(e);
            } else if (dep.startsWith(path + '.')) {
                for (const e of set) effects.add(e);
            } else if (path.startsWith(dep + '.')) {
                // Структурная мутация инвалидирует и подписчиков контейнера-предка.
                for (const e of set) if (e.deep || structural) effects.add(e);
            }
        }
        for (const e of effects) scheduleEffect(e);
    }

    /* ---------- Реактивные Proxy ---------- */
    const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin']);
    const ARRAY_READERS = new Set(['indexOf', 'lastIndexOf', 'includes']);
    const rawToProxy = new WeakMap();
    const proxyToRaw = new WeakMap();
    const proxyMeta = new WeakMap();
    const rawMarks = new WeakSet();

    /* Readonly-представление для объектов-пропсов: чтение идёт через
       родительский прокси (реактивные пути сохраняются), запись блокируется. */
    const readonlyViews = new WeakMap();
    const COLLECTION_MUTATORS = new Set(['set', 'add', 'delete', 'clear']);
    function readonlyView(value) {
        if (!isObject(value) || !proxyToRaw.has(value)) return value;
        let view = readonlyViews.get(value);
        if (view) return view;
        const deny = key => {
            reportError('поле только для чтения: ' + String(key), 'props', currentOwner || activeOwner || null);
        };
        view = new Proxy(value, {
            get(target, key) {
                if (key === Symbol.unscopables) return undefined;
                const raw = proxyToRaw.get(target);
                if (raw && (Array.isArray(raw) || isMap(raw) || isSet(raw))
                    && (MUTATORS.has(key) || COLLECTION_MUTATORS.has(key))) {
                    return function () {
                        deny(key);
                        if (key === 'push' || key === 'unshift') return raw.length;
                        if (key === 'splice') return [];
                        if (key === 'delete') return false;
                        if (key === 'size') return raw.size;
                        return target;
                    };
                }
                const result = Reflect.get(target, key, target);
                if (typeof result === 'function') {
                    return function (...args) {
                        const out = result.apply(target, args);
                        return isObject(out) && proxyToRaw.has(out) ? readonlyView(out) : out;
                    };
                }
                return isObject(result) && proxyToRaw.has(result) ? readonlyView(result) : result;
            },
            set(target, key) { deny(key); return true; },
            deleteProperty(target, key) { deny(key); return true; },
            defineProperty(target, key) { deny(key); return false; },
            setPrototypeOf() { return false; }
        });
        readonlyViews.set(value, view);
        return view;
    }

    function isObject(value) {
        return value !== null && typeof value === 'object';
    }
    /** Снять реактивную оболочку (для интеропа со сторонним кодом). */
    function toRaw(value) {
        const raw = proxyToRaw.get(value);
        return raw ? toRaw(raw) : value;
    }
    /** Пометить объект как нереактивный (хранится по ссылке). */
    function markRaw(value) {
        if (isObject(value)) rawMarks.add(value);
        return value;
    }
    function isReactive(value) {
        return proxyToRaw.has(value);
    }
    function isReadonly(value) {
        const meta = proxyMeta.get(value);
        return !!(meta && meta.options && meta.options.readonlyAll);
    }
    function isShallow(value) {
        const meta = proxyMeta.get(value);
        return !!(meta && meta.options && meta.options.shallow);
    }
    function isDate(value) {
        return Object.prototype.toString.call(value) === '[object Date]';
    }
    function isMap(value) {
        return Object.prototype.toString.call(value) === '[object Map]';
    }
    function isSet(value) {
        return Object.prototype.toString.call(value) === '[object Set]';
    }
    function clonePlain(value) {
        if (!isObject(value)) return value;
        if (proxyToRaw.has(value) || rawMarks.has(value)) return value;
        if (Array.isArray(value)) return value.map(clonePlain);
        if (isMap(value)) {
            const copy = new Map();
            for (const [k, v] of value) copy.set(clonePlain(k), clonePlain(v));
            return copy;
        }
        if (isSet(value)) {
            const copy = new Set();
            for (const v of value) copy.add(clonePlain(v));
            return copy;
        }
        if (isDate(value)) return new Date(value.getTime());
        const proto = Object.getPrototypeOf(value);
        if (proto === Object.prototype || proto === null) {
            const copy = {};
            for (const key of Object.keys(value)) copy[key] = clonePlain(value[key]);
            return copy;
        }
        return value;
    }

    let internalWriteDepth = 0;
    function writeInternal(fn) {
        internalWriteDepth++;
        try { return fn(); } finally { internalWriteDepth--; }
    }
    function wrap(value, parent, key, options) {
        if (!isObject(value)) return value;
        if (proxyToRaw.has(value)) return value;
        if (rawMarks.has(value)) return value;
        if (!Array.isArray(value) && !isMap(value) && !isSet(value)) {
            const proto = Object.getPrototypeOf(value);
            if (proto !== Object.prototype && proto !== null) return value;
        }
        options = options || {};
        let byOwner = rawToProxy.get(value);
        if (!byOwner) rawToProxy.set(value, byOwner = new Map());
        const existing = byOwner.get(options);
        if (existing) return existing;
        const meta = {
            parent: parent || null, key: String(key), options,
            computeds: [], watchers: [], cache: null
        };
        let proxyRef = null;
        const handler = isMap(value) || isSet(value)
            ? makeCollectionHandler(meta, () => proxyRef, isMap(value) ? 'map' : 'set')
            : makeHandler(meta, () => proxyRef);
        const proxy = new Proxy(value, handler);
        proxyRef = proxy;
        byOwner.set(options, proxy);
        proxyToRaw.set(proxy, value);
        proxyMeta.set(proxy, meta);
        return proxy;
    }

    function pathOf(proxy, childKey) {
        const meta = proxyMeta.get(proxy);
        if (!meta) return '';
        if (!meta.parent) {
            if (childKey !== undefined) return meta.key ? meta.key + '.' + childKey : String(childKey);
            return meta.key;
        }
        const parentPath = pathOf(meta.parent);
        const key = meta.key;
        const cached = meta.cache;
        if (cached && cached.parentPath === parentPath && cached.key === key) {
            return childKey !== undefined ? cached.path + '.' + childKey : cached.path;
        }
        const path = parentPath + '.' + key;
        meta.cache = { parentPath, key, path };
        return childKey !== undefined ? path + '.' + childKey : path;
    }
    function existingProxy(raw, options) {
        const byOwner = rawToProxy.get(raw);
        return byOwner ? byOwner.get(options) : undefined;
    }
    function reindex(rawArray, arrayProxy) {
        const arrayMeta = proxyMeta.get(arrayProxy);
        if (!arrayMeta) return;
        for (let i = 0; i < rawArray.length; i++) {
            const el = rawArray[i];
            if (!isObject(el)) continue;
            const p = existingProxy(el, arrayMeta.options);
            if (!p) continue;
            const meta = proxyMeta.get(p);
            if (meta && meta.parent === arrayProxy) {
                const nextKey = String(i);
                if (meta.key !== nextKey) {
                    meta.key = nextKey;
                    meta.cache = null;
                }
            }
        }
    }

    function arraySnapshot(path, target) {
        const wb = watcherBuckets.get(rootOf(path));
        return wb && wb.size ? target.slice() : undefined;
    }
    function makeHandler(meta, getProxy) {
        const options = meta.options;
        const isRoot = () => !meta.parent;
        const readonlyBlocked = key => {
            if (options.protectedKeys && options.protectedKeys.has(String(key))) {
                reportError('нельзя изменять служебное поле: ' + String(key), 'state', options.owner);
                return true;
            }
            if (options.readonlyAll && !internalWriteDepth) {
                reportError('поле только для чтения: ' + String(key), 'state', options.owner);
                return true;
            }
            if (isRoot() && options.readonly && options.readonly.has(key) && !internalWriteDepth) {
                reportError('поле только для чтения: ' + String(key), 'state', options.owner);
                return true;
            }
            return false;
        };
        return {
            get(target, key) {
                if (typeof key === 'symbol') return target[key];
                const proxy = getProxy();
                const path = pathOf(proxy);
                if (key === 'value' && '$value' in target) {
                    track(path + '.$value');
                    const value = target.$value;
                    return isObject(value) ? wrap(value, proxy, '$value', options) : value;
                }
                if (Array.isArray(target) && MUTATORS.has(key)) {
                    return function (...args) {
                        if (options.readonlyAll && !internalWriteDepth) {
                            reportError('массив только для чтения: ' + String(key), 'state', options.owner);
                            return undefined;
                        }
                        const before = arraySnapshot(path, target);
                        const result = Array.prototype[key].apply(target, args.map(toRaw));
                        reindex(target, proxy);
                        notifyPath(path, 'structural', before);
                        const revive = v => isObject(v) ? (existingProxy(v, options) || v) : v;
                        return Array.isArray(result) ? result.map(revive) : revive(result);
                    };
                }
                if (Array.isArray(target) && ARRAY_READERS.has(key)) {
                    return function (...args) {
                        track(path);
                        let r = Array.prototype[key].apply(target, args.map(toRaw));
                        if (r === -1 || r === false) r = Array.prototype[key].apply(target, args);
                        return r;
                    };
                }
                const childPath = pathOf(proxy, key);
                track(path);
                track(childPath);
                const value = target[key];
                if (typeof value === 'function') {
                    return function (...args) { return value.apply(proxy, args); };
                }
                if (isObject(value) && !options.shallow) {
                    if (options.readonlyAll && proxyToRaw.has(value)) return readonlyView(value);
                    return wrap(value, proxy, String(key), options);
                }
                return value;
            },
            set(target, key, value) {
                if (typeof key === 'symbol') { target[key] = value; return true; }
                const proxy = getProxy();
                const path = pathOf(proxy);
                if (key === 'value' && '$value' in target) key = '$value';
                if (FORBIDDEN_SEGMENTS.has(String(key))) {
                    reportError('запрещённый сегмент пути: ' + String(key), 'state', options.owner);
                    return true;
                }
                if (readonlyBlocked(key)) return true;
                const next = options.keepProxies && proxyToRaw.has(value) ? value : toRaw(value);
                const had = Object.prototype.hasOwnProperty.call(target, key);
                const prev = target[key];
                if (had && Object.is(prev, next)) return true;
                const isIndex = Array.isArray(target) && /^\d+$/.test(String(key));
                const isLength = Array.isArray(target) && key === 'length';
                const before = (isIndex || isLength) ? arraySnapshot(path, target) : undefined;
                target[key] = next;
                if (isLength || isIndex) {
                    reindex(target, proxy);
                    notifyPath(path, 'structural', before);
                    if (isIndex) notifyPath(pathOf(proxy, key), 'normal', prev);
                } else {
                    notifyPath(pathOf(proxy, key), 'normal', prev);
                    if (!had) notifyPath(path, 'structural');
                }
                if (options.onSet) {
                    try { options.onSet(key, next, pathOf(proxy, key)); }
                    catch (err) { reportError(err, 'onSet', options.owner); }
                }
                return true;
            },
            deleteProperty(target, key) {
                if (typeof key === 'symbol') { delete target[key]; return true; }
                const proxy = getProxy();
                const path = pathOf(proxy);
                if (FORBIDDEN_SEGMENTS.has(String(key))) return true;
                if (readonlyBlocked(key)) return true;
                if (!(key in target)) return true;
                const prev = target[key];
                const before = Array.isArray(target) ? arraySnapshot(path, target) : undefined;
                delete target[key];
                if (Array.isArray(target) && /^\d+$/.test(String(key))) {
                    reindex(target, proxy);
                    notifyPath(path, 'structural', before);
                } else {
                    notifyPath(pathOf(proxy, key), 'normal', prev);
                    notifyPath(path, 'structural');
                }
                if (options.onSet) {
                    try { options.onSet(key, undefined, pathOf(proxy, key)); }
                    catch (err) { reportError(err, 'onSet', options.owner); }
                }
                return true;
            },
            has(target, key) {
                const path = pathOf(getProxy());
                track(path);
                track(pathOf(getProxy(), key));
                return key in target;
            },
            ownKeys(target) {
                track(pathOf(getProxy()));
                return Reflect.ownKeys(target);
            },
            getOwnPropertyDescriptor(target, key) {
                return Reflect.getOwnPropertyDescriptor(target, key);
            }
        };
    }

    /* ---------- Коллекции Map/Set ---------- */
    function collectionSnapshot(path, target, kind) {
        const wb = watcherBuckets.get(rootOf(path));
        if (!wb || !wb.size) return undefined;
        return kind === 'map' ? new Map(target) : new Set(target);
    }
    function makeCollectionHandler(meta, getProxy, kind) {
        const options = meta.options;
        const isMapKind = kind === 'map';
        return {
            get(target, key) {
                const proxy = getProxy();
                const path = pathOf(proxy);
                if (typeof key === 'symbol') {
                    if (key === Symbol.iterator) {
                        track(path);
                        return isMapKind
                            ? function () { return target.entries(); }
                            : function () { return target.values(); };
                    }
                    return target[key];
                }
                if (key === 'size') { track(path); return target.size; }
                if (options.readonlyAll && key in Object.getPrototypeOf(target)) {
                    // чтение разрешено
                }
                if (key === 'get' && isMapKind) {
                    return function (mapKey) {
                        track(path);
                        const value = target.get(toRaw(mapKey));
                        return isObject(value) && !options.shallow
                            ? wrap(value, proxy, 'k:' + String(toRaw(mapKey)), options)
                            : value;
                    };
                }
                if (key === 'has') {
                    return function (mapKey) { track(path); return target.has(toRaw(mapKey)); };
                }
                if (key === 'keys') {
                    return function () { track(path); return target.keys(); };
                }
                if (key === 'values') {
                    return function* () {
                        track(path);
                        for (const value of target.values()) {
                            yield isObject(value) && !options.shallow
                                ? wrap(value, proxy, 'v:' + String(value), options) : value;
                        }
                    };
                }
                if (key === 'entries' || key === 'forEach') {
                    if (key === 'entries') {
                        return function* () {
                            track(path);
                            for (const [k, value] of target.entries()) {
                                yield [k, isObject(value) && !options.shallow
                                    ? wrap(value, proxy, 'k:' + String(k), options) : value];
                            }
                        };
                    }
                    return function (fn, thisArg) {
                        track(path);
                        target.forEach((value, k) => {
                            const wrapped = isObject(value) && !options.shallow
                                ? wrap(value, proxy, 'k:' + String(k), options) : value;
                            fn.call(thisArg, wrapped, k, proxy);
                        });
                    };
                }
                if (key === 'set' && isMapKind) {
                    return function (mapKey, value) {
                        if (options.readonlyAll && !internalWriteDepth) {
                            reportError('коллекция только для чтения: set', 'state', options.owner);
                            return proxy;
                        }
                        const rawKey = toRaw(mapKey);
                        const rawValue = toRaw(value);
                        if (target.has(rawKey) && Object.is(target.get(rawKey), rawValue)) return proxy;
                        const before = collectionSnapshot(path, target, kind);
                        target.set(rawKey, rawValue);
                        notifyPath(path, 'structural', before);
                        return proxy;
                    };
                }
                if (key === 'add' && !isMapKind) {
                    return function (value) {
                        if (options.readonlyAll && !internalWriteDepth) {
                            reportError('коллекция только для чтения: add', 'state', options.owner);
                            return proxy;
                        }
                        const rawValue = toRaw(value);
                        if (target.has(rawValue)) return proxy;
                        const before = collectionSnapshot(path, target, kind);
                        target.add(rawValue);
                        notifyPath(path, 'structural', before);
                        return proxy;
                    };
                }
                if (key === 'delete' || key === 'clear') {
                    return function (arg) {
                        if (options.readonlyAll && !internalWriteDepth) {
                            reportError('коллекция только для чтения: ' + key, 'state', options.owner);
                            return key === 'clear' ? undefined : false;
                        }
                        let changed;
                        const before = collectionSnapshot(path, target, kind);
                        if (key === 'clear') {
                            changed = target.size > 0;
                            target.clear();
                        } else {
                            changed = target.delete(toRaw(arg));
                        }
                        if (changed) notifyPath(path, 'structural', before);
                        return key === 'clear' ? undefined : changed;
                    };
                }
                const value = target[key];
                if (typeof value === 'function') return value.bind(target);
                return value;
            },
            set(target, key, value) {
                if (typeof key === 'symbol') { target[key] = value; return true; }
                if (options.readonlyAll && !internalWriteDepth) {
                    reportError('коллекция только для чтения', 'state', options.owner);
                    return true;
                }
                const proxy = getProxy();
                const path = pathOf(proxy);
                target[key] = value;
                notifyPath(pathOf(proxy, key), 'normal');
                return true;
            },
            has(target, key) {
                track(pathOf(getProxy(), key));
                return key in target;
            },
            ownKeys(target) {
                track(pathOf(getProxy()));
                return Reflect.ownKeys(target);
            }
        };
    }

    /* ---------- shallowReactive / readonly ---------- */
    function shallowReactive(value) {
        if (!isObject(value)) return value;
        return wrap(value, null, '@sh' + (++uid), { shallow: true });
    }
    function readonly(value) {
        if (!isObject(value)) return value;
        const meta = proxyMeta.get(value);
        if (meta && meta.options && meta.options.readonlyAll) return value;
        if (meta) {
            if (meta.readonlyProxy) return meta.readonlyProxy;
            const opts = Object.assign({}, meta.options, { readonlyAll: true });
            const proxy = wrap(toRaw(value), meta.parent, meta.key, opts);
            const pm = proxyMeta.get(proxy);
            if (pm) pm.readonlyProxy = proxy;
            meta.readonlyProxy = proxy;
            return proxy;
        }
        return wrap(value, null, '@r' + (++uid), { readonlyAll: true });
    }

    /* ---------- Хранилище ---------- */
    let uid = 0;
    const STATE_RESERVED = new Set(['$init', '$watch', '$computed']);

    function defineComputed(raw, proxy, computed, readonly, meta, rootPath, owner) {
        for (const key in (computed || {})) {
            if (typeof computed[key] !== 'function') continue;
            if (key in raw) {
                reportError('$computed конфликтует с полем: ' + key, '$computed', owner || null);
                continue;
            }
            const c = new Computed(computed[key], proxy, rootPath + '.' + key, owner);
            readonly.add(key);
            meta.computeds.push(c);
            Object.defineProperty(raw, key, {
                enumerable: true,
                configurable: true,
                get() { return c.get(); }
            });
        }
    }

    function callHook(fn, proxy, name, owner) {
        if (typeof fn !== 'function') return;
        try {
            const r = fn.call(proxy);
            if (r && typeof r.catch === 'function') {
                r.catch(err => reportError(err, name, owner || null));
            }
        } catch (err) { reportError(err, name, owner || null); }
    }

    /** Создать реактивное хранилище. Освобождение: Pulse.dispose(store). */
    function state(def, stateOptions) {
        if (!def || typeof def !== 'object') throw new TypeError('state() ожидает объект');
        const rootPath = '@s' + (++uid);
        const raw = {};
        for (const key in def) {
            if (STATE_RESERVED.has(key)) continue;
            raw[key] = clonePlain(def[key]);
        }
        const options = Object.assign({ readonly: new Set() }, stateOptions || {});
        const proxy = wrap(raw, null, rootPath, options);
        const meta = proxyMeta.get(proxy);
        defineComputed(raw, proxy, def.$computed, options.readonly, meta, rootPath, options.owner);
        for (const key in (def.$watch || {})) {
            const w = def.$watch[key];
            if (typeof w === 'function' || (w && typeof w === 'object')) {
                registerWatcher(meta, rootPath, key, w, proxy, null, options.owner);
            }
        }
        callHook(def.$init, proxy, '$init', options.owner);
        return proxy;
    }

    /** Подписка на изменение поля (key=null — весь стор). Возвращает unwatch. */
    function watch(target, key, fn, watchOptions) {
        const meta = proxyMeta.get(target);
        if (!meta || meta.parent) {
            reportError('watch() ожидает корневой стор или компонент', '$watch', activeOwner || null);
            return function () {};
        }
        let handler = fn;
        let options = watchOptions;
        if (typeof key === 'function') {
            if (fn && typeof fn === 'object') options = fn;
            handler = key;
            key = null;
        } else if (key && typeof key === 'object' && typeof key !== 'function') {
            options = key;
            key = null;
        } else if (typeof fn === 'object' && fn) {
            options = fn;
            handler = options.handler;
        }
        const w = registerWatcher(meta, meta.key, key, handler, target, options, meta.options && meta.options.owner);
        const unwatch = function () {
            if (!w) return;
            removeWatcher(w);
            const i = meta.watchers.indexOf(w);
            if (i >= 0) meta.watchers.splice(i, 1);
        };
        unwatch.destroy = unwatch;
        return unwatch;
    }

    /** Снять вотчеры и computed со стора. */
    function dispose(target) {
        const meta = proxyMeta.get(target);
        if (!meta) return false;
        for (const w of [...meta.watchers]) removeWatcher(w);
        for (const c of meta.computeds) c.destroy();
        meta.watchers.length = 0;
        meta.computeds.length = 0;
        return true;
    }

    /* ---------- Разбор путей и литералов ---------- */
    class LRU {
        constructor(limit) { this.limit = limit; this.map = new Map(); }
        has(key) { return this.map.has(key); }
        get(key) {
            if (!this.map.has(key)) return undefined;
            const value = this.map.get(key);
            this.map.delete(key);
            this.map.set(key, value);
            return value;
        }
        set(key, value) {
            if (this.map.has(key)) this.map.delete(key);
            this.map.set(key, value);
            if (this.map.size > this.limit) this.map.delete(this.map.keys().next().value);
        }
        clear() { this.map.clear(); }
    }
    const IDENT = /^[A-Za-z_$][\w$]*/;
    const PATH_SEGMENT = /^(?:[A-Za-z_$][\w$]*|\d+)/;
    const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)/;

    function readPath(text, start) {
        let i = start;
        const first = IDENT.exec(text.slice(i));
        if (!first || FORBIDDEN_SEGMENTS.has(first[0])) return null;
        const segments = [first[0]];
        i += first[0].length;
        while (i < text.length) {
            if (text[i] === '.') {
                i++;
                const segment = PATH_SEGMENT.exec(text.slice(i));
                if (!segment || FORBIDDEN_SEGMENTS.has(segment[0])) return null;
                segments.push(segment[0]);
                i += segment[0].length;
            } else if (text[i] === '[') {
                const close = text.indexOf(']', i);
                if (close < 0) return null;
                const index = text.slice(i + 1, close).trim();
                if (!/^\d+$/.test(index)) return null;
                segments.push(index);
                i = close + 1;
            } else break;
        }
        return { segments, next: i };
    }

    function parseString(text, start) {
        const quote = text[start];
        let i = start + 1;
        let out = '';
        const escapes = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' };
        while (i < text.length) {
            const ch = text[i++];
            if (ch === '\\') {
                if (i >= text.length) return null;
                const escaped = text[i++];
                out += escapes[escaped] !== undefined ? escapes[escaped] : escaped;
            } else if (ch === quote) {
                return { node: { kind: 'literal', value: out }, next: i };
            } else out += ch;
        }
        return null;
    }

    function parseToken(text, start) {
        let i = start;
        while (i < text.length && /\s/.test(text[i])) i++;
        if (i >= text.length) return null;
        const ch = text[i];
        if (ch === "'" || ch === '"') return parseString(text, i);
        const rest = text.slice(i);
        const number = NUMBER.exec(rest);
        if (number) {
            return { node: { kind: 'literal', value: Number(number[0]) }, next: i + number[0].length };
        }
        const keyword = /^(true|false|null|undefined)\b/.exec(rest);
        if (keyword) {
            const values = { true: true, false: false, null: null, undefined: undefined };
            return { node: { kind: 'literal', value: values[keyword[1]] }, next: i + keyword[0].length };
        }
        const path = readPath(text, i);
        if (path) return { node: { kind: 'path', segments: path.segments }, next: path.next };
        return null;
    }

    function parseSpecUncached(text) {
        const literal = parseToken(text, 0);
        if (literal && literal.node.kind === 'literal' && literal.next === text.length) return literal.node;
        const path = readPath(text, 0);
        if (!path) return null;
        let i = path.next;
        while (i < text.length && /\s/.test(text[i])) i++;
        if (i === text.length) return { kind: 'path', segments: path.segments, args: [] };
        if (text[i] !== ':') return null;
        i++;
        const args = [];
        while (i < text.length) {
            while (i < text.length && /\s/.test(text[i])) i++;
            if (i >= text.length) break;
            const token = parseToken(text, i);
            if (!token) return null;
            args.push(token.node);
            i = token.next;
            while (i < text.length && /\s/.test(text[i])) i++;
            if (i >= text.length) break;
            if (text[i] !== ',') return null;
            i++;
        }
        return { kind: 'call', segments: path.segments, args, source: text };
    }

    const specCache = new LRU(4000);
    function parseSpec(source) {
        if (typeof source !== 'string') return null;
        const text = source.trim();
        if (!text) return null;
        if (specCache.has(text)) return specCache.get(text);
        const node = parseSpecUncached(text);
        specCache.set(text, node);
        return node;
    }

    /* ---------- Разрешение имён (CSP-safe) ---------- */
    const SAFE_GLOBALS = {
        Math, JSON, Date, Number, String, Boolean, Array, Object, Intl,
        isNaN, isFinite, parseFloat, parseInt, encodeURIComponent, decodeURIComponent
    };
    const SAFE_MEMBERS = {
        '[object Array]': new Set(['length', 'at', 'concat', 'entries', 'every', 'filter',
            'find', 'findIndex', 'flat', 'flatMap', 'forEach', 'includes', 'indexOf', 'join',
            'keys', 'lastIndexOf', 'map', 'reduce', 'reduceRight', 'slice', 'some', 'values']),
        '[object String]': new Set(['length', 'at', 'charAt', 'endsWith', 'includes', 'indexOf',
            'lastIndexOf', 'padEnd', 'padStart', 'repeat', 'replace', 'replaceAll', 'slice',
            'split', 'startsWith', 'substring', 'toLowerCase', 'toUpperCase', 'trim',
            'trimEnd', 'trimStart']),
        '[object Number]': new Set(['toFixed', 'toPrecision', 'toString']),
        '[object Date]': new Set(['getTime', 'getFullYear', 'getMonth', 'getDate', 'getDay',
            'getHours', 'getMinutes', 'getSeconds', 'getMilliseconds', 'getTimezoneOffset',
            'toISOString', 'toJSON', 'toLocaleDateString', 'toLocaleString', 'toLocaleTimeString']),
        '[object Map]': new Set(['size', 'get', 'has', 'keys', 'values', 'entries', 'forEach']),
        '[object Set]': new Set(['size', 'has', 'values', 'keys', 'entries', 'forEach'])
    };

    function makeScope(parent, app) {
        const scope = Object.create(parent || null);
        Object.defineProperty(scope, SCOPE_TAG, { value: true, enumerable: false });
        const ownerApp = app || (parent && parent[SCOPE_APP]) || activeApp || null;
        if (ownerApp) Object.defineProperty(scope, SCOPE_APP, { value: ownerApp, enumerable: false });
        return scope;
    }
    function scopeApp(scope) {
        let current = scope;
        while (current) {
            if (current[SCOPE_APP]) return current[SCOPE_APP];
            if (!current[SCOPE_TAG]) break;
            current = Object.getPrototypeOf(current);
        }
        return activeApp || null;
    }
    function readSafeMember(value, key) {
        if (value == null || FORBIDDEN_SEGMENTS.has(String(key))) {
            return { found: false, value: undefined };
        }
        if (Object.prototype.hasOwnProperty.call(value, key)) {
            return { found: true, value: value[key] };
        }
        const tag = Object.prototype.toString.call(value);
        const allowed = SAFE_MEMBERS[tag];
        if (allowed && allowed.has(String(key))) {
            return { found: true, value: value[key] };
        }
        return { found: false, value: undefined };
    }
    function defaultApplication() {
        if (!defaultApp) defaultApp = createApp();
        return defaultApp;
    }
    function register(name, value) {
        const app = activeApp || defaultApplication();
        app.globals.set(String(name), value);
        warnedOnce.delete('unresolved:' + name);
    }
    function registerGlobals(map) {
        const app = activeApp || defaultApplication();
        for (const key in map) app.globals.set(key, map[key]);
    }

    const WINDOW_BLOCKLIST = new Set([
        'Function', 'eval', 'globalThis', 'window', 'self', 'top', 'parent',
        'frames', 'document', 'location', 'localStorage', 'sessionStorage',
        'indexedDB', 'importScripts', 'postMessage', 'opener'
    ]);
    function resolveRoot(name, scope) {
        if (!name || FORBIDDEN_SEGMENTS.has(name)) return undefined;
        let current = scope;
        let guard = 0;
        while (current && guard++ < 200) {
            if (current[SCOPE_TAG] || current === scope) {
                if (Object.prototype.hasOwnProperty.call(current, name)) return current[name];
                if (Object.prototype.hasOwnProperty.call(current, '__self')) {
                    const member = readSafeMember(current.__self, name);
                    if (member.found) return member.value;
                }
            }
            current = current[SCOPE_TAG] ? Object.getPrototypeOf(current) : null;
        }
        const app = scopeApp(scope) || defaultApp;
        const cfg = (app && app.config) || config;
        if (app && app.globals.has(name)) return app.globals.get(name);
        if (Object.prototype.hasOwnProperty.call(SAFE_GLOBALS, name)) return SAFE_GLOBALS[name];
        if (cfg.windowGlobals && typeof window !== 'undefined'
            && !WINDOW_BLOCKLIST.has(name) && name in window) {
            return window[name];
        }
        if (cfg.strict) {
            reportError('неразрешённое имя в шаблоне: ' + name, 'template', activeOwner || currentOwner || null);
        } else {
            warnOnce('unresolved:' + name,
                'имя не найдено: ' + name + ' (используйте app.register / Pulse.register)');
        }
        return undefined;
    }

    function resolveRef(segments, scope) {
        let value = resolveRoot(segments[0], scope);
        let parent = null;
        for (let i = 1; i < segments.length; i++) {
            if (value == null) return { value: undefined, parent: null, key: segments[i] };
            const member = readSafeMember(value, segments[i]);
            if (!member.found) {
                const path = segments.join('.');
                const app = scopeApp(scope) || defaultApp;
                if (app && app.config.strict) {
                    reportError('путь не найден в шаблоне: ' + path, 'template', currentOwner || null);
                }
                return { value: undefined, parent: value, key: segments[i] };
            }
            parent = value;
            value = member.value;
        }
        return { value, parent, key: segments[segments.length - 1] };
    }
    function resolveSegments(segments, scope) {
        return resolveRef(segments, scope).value;
    }
    function evalSpec(spec, scope) {
        if (!spec) return undefined;
        if (spec.kind === 'literal') return spec.value;
        if (spec.kind === 'path') return resolveSegments(spec.segments, scope);
        const ref = resolveRef(spec.segments, scope);
        if (typeof ref.value !== 'function') {
            handleError('не найдена функция: ' + (spec.source || spec.segments.join('.')));
            return undefined;
        }
        const args = spec.args.map(arg =>
            arg.kind === 'literal' ? arg.value : resolveSegments(arg.segments, scope));
        return ref.value.apply(ref.parent, args);
    }
    function assignSpec(spec, value, scope) {
        if (!spec || spec.kind !== 'path' || spec.segments.length < 2) {
            handleError('data-model требует путь вида store.field');
            return false;
        }
        if (spec.segments.some(segment => FORBIDDEN_SEGMENTS.has(String(segment)))) {
            handleError('запрещённый путь data-model: ' + spec.segments.join('.'));
            return false;
        }
        const parent = resolveSegments(spec.segments.slice(0, -1), scope);
        if (parent == null) {
            handleError('нет объекта для ' + spec.segments.join('.'));
            return false;
        }
        parent[spec.segments[spec.segments.length - 1]] = value;
        return true;
    }

    /* ---------- Интерполяция текста ---------- */
    function findClosingBrace(text, start) {
        let quote = null;
        let escaped = false;
        for (let i = start; i < text.length; i++) {
            const ch = text[i];
            if (quote) {
                if (escaped) escaped = false;
                else if (ch === '\\') escaped = true;
                else if (ch === quote) quote = null;
            } else if (ch === "'" || ch === '"') quote = ch;
            else if (ch === '}') return i;
        }
        return -1;
    }
    function parseTextTemplateUncached(text) {
        const parts = [];
        let i = 0;
        while (i < text.length) {
            const start = text.indexOf('${', i);
            if (start < 0) { parts.push({ type: 'text', value: text.slice(i) }); break; }
            if (start > i) parts.push({ type: 'text', value: text.slice(i, start) });
            const end = findClosingBrace(text, start + 2);
            if (end < 0) { parts.push({ type: 'text', value: text.slice(start) }); break; }
            const raw = text.slice(start + 2, end);
            const spec = parseSpec(raw);
            if (!spec) {
                handleError('неверная интерполяция: ${' + raw + '}');
                parts.push({ type: 'text', value: text.slice(start, end + 1) });
            } else {
                parts.push({ type: 'spec', spec });
            }
            i = end + 1;
        }
        return parts;
    }
    const textCache = new LRU(2000);
    function parseTextTemplate(text) {
        if (textCache.has(text)) return textCache.get(text);
        const parts = parseTextTemplateUncached(text);
        textCache.set(text, parts);
        return parts;
    }
    function renderParts(parts, scope) {
        let out = '';
        for (const part of parts) {
            if (part.type === 'text') out += part.value;
            else {
                const value = evalSpec(part.spec, scope);
                out += value == null ? '' : String(value);
            }
        }
        return out;
    }

    /* ---------- Монтирование: утилиты ---------- */
    function withOwner(owner, fn) {
        const prev = currentOwner;
        currentOwner = owner || null;
        try { return fn(); } finally { currentOwner = prev; }
    }
    function configOf(options) {
        return (options && options.app && options.app.config) || config;
    }
    function warnIn(options, key, message, info) {
        const cfg = configOf(options);
        if (cfg.strict) {
            reportError(message, 'strict', currentOwner || null);
            return;
        }
        if (cfg.warn === config.warn) {
            warnOnce(key, message, info);
        } else if (typeof cfg.warn === 'function') {
            try { cfg.warn(message, info); } catch (_) { /* ignore */ }
        } else {
            warnOnce(key, message, info);
        }
    }

    const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href',
        'poster', 'data', 'cite', 'background', 'longdesc']);
    const DEFAULT_ALLOWED_SCHEMES = ['http:', 'https:', 'mailto:', 'tel:'];
    function isSafeUrl(value, attr, cfg) {
        const text = String(value == null ? '' : value).trim();
        if (!text) return true;
        const policy = cfg && cfg.urlPolicy;
        if (typeof policy === 'function') return !!policy(text, attr);
        const normalized = text.replace(/[\u0000-\u0020]+/g, '');
        if (/^\/\//.test(normalized) && !policy) return false;
        if (/^(?:#|\/(?!\/)|\?)/.test(normalized)) return true;
        if (/^\.{1,2}\//.test(normalized)) return true;
        const match = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(normalized);
        if (!match) return true;
        const scheme = match[1].toLowerCase() + ':';
        if (policy && Array.isArray(policy.allowedSchemes)) {
            return policy.allowedSchemes.map(s => String(s).toLowerCase()).includes(scheme);
        }
        if (policy && policy.allowData && scheme === 'data:') return true;
        return DEFAULT_ALLOWED_SCHEMES.includes(scheme);
    }
    function setSafeAttribute(element, name, value, options) {
        const lower = String(name).toLowerCase();
        if (lower.startsWith('on')) {
            warnIn(options, 'inline-event:' + lower,
                'inline-обработчик ' + name + ' запрещён: используйте data-on-<event>');
            if (element.removeAttribute) element.removeAttribute(name);
            return false;
        }
        if (lower === 'srcdoc') {
            warnIn(options, 'srcdoc', 'атрибут srcdoc запрещён политикой безопасности');
            if (element.removeAttribute) element.removeAttribute(name);
            return false;
        }
        if (URL_ATTRS.has(lower) && !isSafeUrl(value, lower, configOf(options))) {
            warnIn(options, 'url:' + lower + ':' + String(value).slice(0, 80),
                'небезопасный URL в ' + name + ': ' + String(value).slice(0, 120));
            if (element.removeAttribute) element.removeAttribute(name);
            return false;
        }
        if (lower === 'xlink:href' && typeof element.setAttributeNS === 'function') {
            element.setAttributeNS(XLINK_NS, 'xlink:href', String(value));
        } else {
            element.setAttribute(name, value == null ? '' : String(value));
        }
        return true;
    }
    let trustedPolicy = null;
    function trustedHTML(html, cfg) {
        if (!cfg.trustedTypes || typeof window === 'undefined' || !window.trustedTypes) return html;
        if (typeof html !== 'string') return html;
        try {
            if (!trustedPolicy) {
                trustedPolicy = window.trustedTypes.createPolicy('pulse-html', {
                    createHTML(value) { return value; }
                });
            }
            return trustedPolicy.createHTML(html);
        } catch (_) { return html; }
    }
    function applyHTML(element, value, options) {
        const cfg = configOf(options);
        let next = value == null ? '' : value;
        if (typeof next === 'string') {
            if (typeof cfg.sanitizeHTML === 'function') {
                try { next = cfg.sanitizeHTML(next); }
                catch (err) {
                    reportError(err, 'sanitizeHTML', currentOwner || null);
                    next = '';
                }
            } else {
                warnIn(options, 'data-html',
                    'data-html без config.sanitizeHTML: контент считается доверенным');
                if (cfg.strict) {
                    reportError('data-html запрещён в strict-режиме без config.sanitizeHTML',
                        'data-html', currentOwner || null);
                    next = '';
                }
            }
            next = trustedHTML(next, cfg);
        }
        try {
            element.innerHTML = next;
        } catch (err) {
            reportError(err, 'innerHTML', currentOwner || null);
            try { element.textContent = typeof next === 'string' ? next : ''; } catch (_) { /* ignore */ }
        }
    }
    function createElementFor(node, options) {
        if (typeof document === 'undefined') return null;
        const ns = node.namespaceURI || (options && options.namespace) || HTML_NS;
        const name = node.localName || String(node.tagName || '').toLowerCase();
        if (ns && ns !== HTML_NS && typeof document.createElementNS === 'function') {
            return document.createElementNS(ns, name);
        }
        if (ns && ns !== HTML_NS && typeof document.createElementNS !== 'function') {
            return document.createElement(name);
        }
        return document.createElement(name);
    }

    function disposeBag(bag) {
        if (!bag) return;
        const items = bag.splice(0).reverse();
        for (const item of items) {
            try {
                if (typeof item === 'function') item();
                else if (item && typeof item.destroy === 'function') item.destroy();
            } catch (err) { reportError(err, 'dispose', currentOwner || null); }
        }
    }
    function rerunBag(bag) {
        for (const item of bag) {
            if (item && typeof item.run === 'function' && item.active) {
                try { item.run(); } catch (err) { handleError(err, 'rerun'); }
            }
        }
    }
    function toNodeArray(value) {
        if (value == null) return [];
        if (Array.isArray(value)) {
            const out = [];
            for (const item of value) out.push(...toNodeArray(item));
            return out;
        }
        if (value.nodeType === 11) return [...value.childNodes];
        return [value];
    }
    function insertBeforeNodes(nodes, reference) {
        const parent = reference.parentNode;
        if (!parent) return;
        for (const node of nodes) parent.insertBefore(node, reference);
    }
    function removeNodes(nodes) {
        for (const node of nodes) {
            if (node && node.parentNode) node.parentNode.removeChild(node);
        }
    }
    function appendResult(parent, mounted) {
        if (mounted == null) return;
        for (const n of toNodeArray(mounted)) parent.appendChild(n);
    }
    function listen(element, event, fn, bag, opts) {
        element.addEventListener(event, fn, opts);
        if (bag) bag.push(() => element.removeEventListener(event, fn, opts));
    }
    /* Клоны шаблонов монтируются как новые узлы, даже если корень in-place. */
    function cloneOptions(options, extra) {
        return Object.assign({}, options, { inPlace: false, replaceIn: null }, extra || {});
    }

    const DIRECTIVE_BASES = new Set([
        'for', 'item', 'key', 'if', 'if-not', 'else', 'else-if',
        'show', 'class', 'style', 'text', 'html', 'click', 'model', 'value',
        'ref', 'slot', 'let'
    ]);
    function isDirectiveAttr(name) {
        if (!name.startsWith('data-')) return false;
        const base = name.slice(5).split('.')[0];
        return DIRECTIVE_BASES.has(base)
            || base.startsWith('on-') || base.startsWith('attr-') || base.startsWith('prop-');
    }
    function findDirectiveAttr(node, base) {
        for (const a of node.attributes) {
            if (a.name === 'data-' + base || a.name.startsWith('data-' + base + '.')) return a;
        }
        return null;
    }

    /* ---------- Узлы, else-цепочки, in-place замена ---------- */
    function mountNodes(nodes, scope, bag, options) {
        const arr = [...nodes];
        const out = [];
        const opts = options || {};
        const parent = opts.replaceIn || null;
        for (let i = 0; i < arr.length; i++) {
            const start = i;
            const node = arr[i];
            let result = null;
            if (node.nodeType === 1) {
                const tag = node.tagName.toLowerCase();
                if (tag === 'template' && node.hasAttribute('data-slot')) {
                    if (parent && node.parentNode === parent) parent.removeChild(node);
                    continue;
                }
                if (node.hasAttribute('data-else') || node.hasAttribute('data-else-if')) {
                    reportError('data-else/-else-if без предшествующего data-if', 'template', currentOwner || null);
                    if (parent && node.parentNode === parent) parent.removeChild(node);
                    continue;
                }
                if (!opts.skipFor && node.hasAttribute('data-for')) {
                    result = mountFor(node, scope, bag, opts);
                } else if (!opts.skipCondition && (node.hasAttribute('data-if') || node.hasAttribute('data-if-not'))) {
                    const chain = collectChain(arr, i, opts);
                    result = mountIfChain(chain.branches, scope, bag, opts);
                    i = chain.end;
                } else {
                    result = mountNode(node, scope, bag, opts);
                }
            } else {
                result = mountNode(node, scope, bag, opts);
            }
            if (result == null) continue;
            if (parent) {
                const produced = toNodeArray(result);
                const sources = arr.slice(start, i + 1);
                let same = produced.length === sources.length;
                if (same) {
                    for (let k = 0; k < produced.length; k++) {
                        if (produced[k] !== sources[k]) { same = false; break; }
                    }
                }
                if (!same) {
                    for (const n of produced) parent.insertBefore(n, arr[start]);
                    for (const s of sources) {
                        if (s.parentNode === parent) parent.removeChild(s);
                    }
                }
                out.push(...produced);
            } else {
                out.push(result);
            }
        }
        return out;
    }

    function makeBranch(node, kind, options) {
        const branch = { node, kind, ifSpec: null, ifNotSpec: null, spec: null, invalid: false };
        const owner = currentOwner || (options && options.component) || null;
        if (kind === 'if') {
            if (node.hasAttribute('data-if')) {
                branch.ifSpec = parseSpec(node.getAttribute('data-if'));
                if (!branch.ifSpec) { branch.invalid = true; reportError('неверный data-if: ' + node.getAttribute('data-if'), 'template', owner); }
            }
            if (node.hasAttribute('data-if-not')) {
                branch.ifNotSpec = parseSpec(node.getAttribute('data-if-not'));
                if (!branch.ifNotSpec) { branch.invalid = true; reportError('неверный data-if-not: ' + node.getAttribute('data-if-not'), 'template', owner); }
            }
        } else if (kind === 'else-if') {
            branch.spec = parseSpec(node.getAttribute('data-else-if'));
            if (!branch.spec) { branch.invalid = true; reportError('неверный data-else-if: ' + node.getAttribute('data-else-if'), 'template', owner); }
        }
        return branch;
    }

    function collectChain(arr, start, options) {
        const branches = [makeBranch(arr[start], 'if', options)];
        let j = start + 1;
        while (j < arr.length) {
            const n = arr[j];
            if (n.nodeType === 3 && !n.textContent.trim()) { j++; continue; }
            if (n.nodeType === 8) { j++; continue; }
            if (n.nodeType === 1 && n.hasAttribute('data-else-if')) {
                branches.push(makeBranch(n, 'else-if', options)); j++; continue;
            }
            if (n.nodeType === 1 && n.hasAttribute('data-else')) {
                branches.push(makeBranch(n, 'else', options)); j++; break;
            }
            break;
        }
        return { branches, end: j - 1 };
    }

    function mountIfChain(branches, scope, bag, options) {
        const placeholder = document.createComment('if');
        const fragment = document.createDocumentFragment();
        fragment.appendChild(placeholder);
        let activeIndex = -1;
        let childBag = null;
        let nodes = [];
        function cleanup() {
            if (childBag) { disposeBag(childBag); childBag = null; }
            removeNodes(nodes);
            nodes = [];
        }
        effect(function () {
            let next = -1;
            for (let b = 0; b < branches.length; b++) {
                const br = branches[b];
                let ok;
                if (br.kind === 'else') ok = true;
                else if (br.kind === 'else-if') ok = !br.invalid && !!evalSpec(br.spec, scope);
                else if (br.invalid) ok = false;
                else {
                    const first = br.ifSpec ? !!evalSpec(br.ifSpec, scope) : true;
                    const second = br.ifNotSpec ? !evalSpec(br.ifNotSpec, scope) : true;
                    ok = first && second;
                }
                if (ok) { next = b; break; }
            }
            if (next === activeIndex) return;
            untrack(function () {
                cleanup();
                activeIndex = next;
                if (next >= 0) {
                    childBag = [];
                    nodes = toNodeArray(mountNode(branches[next].node, scope, childBag,
                        cloneOptions(options, { skipCondition: true })));
                    insertBeforeNodes(nodes, placeholder);
                }
            });
        }, bag);
        bag.push(cleanup);
        return fragment;
    }

    function mountNode(node, scope, bag, options) {
        const opts = options || {};
        if (node.nodeType === 3) return mountTextNode(node, scope, bag, opts);
        if (node.nodeType !== 1) return opts.inPlace ? node : node.cloneNode(true);
        const tag = node.tagName.toLowerCase();
        if (!opts.skipFor && node.hasAttribute('data-for')) return mountFor(node, scope, bag, opts);
        if (!opts.skipCondition && (node.hasAttribute('data-if') || node.hasAttribute('data-if-not'))) {
            return mountIfChain([makeBranch(node, 'if', opts)], scope, bag, opts);
        }
        if (tag === 'slot') return mountSlot(node, scope, bag, opts);
        if (tag === 'template') {
            const fragment = document.createDocumentFragment();
            for (const n of mountNodes(node.content.childNodes, scope, bag, cloneOptions(opts))) {
                appendResult(fragment, n);
            }
            return fragment;
        }
        if (tag === 'pulse-error-boundary') return mountErrorBoundary(node, scope, bag, opts);
        const app = opts.app || defaultApp;
        if (app && app.components.has(tag)) return mountComponent(node, scope, bag, opts);
        return mountElement(node, scope, bag, opts);
    }

    function mountTextNode(node, scope, bag, options) {
        const text = node.textContent;
        const inPlace = !!(options && options.inPlace);
        if (!text.includes('${')) {
            return inPlace ? node : document.createTextNode(text);
        }
        const parts = parseTextTemplate(text);
        const output = inPlace ? node : document.createTextNode('');
        effect(function () { output.data = renderParts(parts, scope); }, bag);
        return output;
    }

    /* ---------- data-for: keyed-реконсиляция ---------- */
    /* LIS: сохраняет максимально длинную стабильную подпоследовательность keyed-узлов. */
    function lisKeep(records) {
        const seq = [];
        for (let i = 0; i < records.length; i++) {
            if (records[i].oldIndex >= 0) seq.push(i);
        }
        if (!seq.length) return new Set();
        const predecessors = new Array(seq.length).fill(-1);
        const tails = [];
        for (let k = 0; k < seq.length; k++) {
            const value = records[seq[k]].oldIndex;
            let lo = 0;
            let hi = tails.length;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (records[seq[tails[mid]]].oldIndex < value) lo = mid + 1;
                else hi = mid;
            }
            if (lo > 0) predecessors[k] = tails[lo - 1];
            tails[lo] = k;
        }
        const keep = new Set();
        let k = tails[tails.length - 1];
        while (k !== undefined && k >= 0) {
            keep.add(seq[k]);
            k = predecessors[k];
        }
        return keep;
    }

    function mountFor(node, scope, bag, options) {
        const source = node.getAttribute('data-for');
        const spec = parseSpec(source);
        const itemName = node.getAttribute('data-item') || 'item';
        const keyAttr = node.getAttribute('data-key');
        const keySpec = keyAttr ? parseSpec(keyAttr) : null;
        const placeholder = document.createComment('for');
        const fragment = document.createDocumentFragment();
        fragment.appendChild(placeholder);
        const owner = currentOwner || (options && options.component) || null;
        const cfg = configOf(options);
        let warnedMissingKeys = false;
        if (!spec) { reportError('неверный data-for: ' + source, 'data-for', owner); return fragment; }
        if (keyAttr && !keySpec) reportError('неверный data-key: ' + keyAttr, 'data-for', owner);
        if (!/^[A-Za-z_$][\w$]*$/.test(itemName)) {
            reportError('неверное имя data-item: ' + itemName, 'data-for', owner);
            return fragment;
        }

        let records = [];

        function destroyRecord(rec) { disposeBag(rec.bag); removeNodes(rec.nodes); }
        function cleanup() { for (const r of records) destroyRecord(r); records = []; }

        function mountRecord(item, index, key) {
            const recBag = [];
            const recScope = makeScope(scope, options && options.app);
            recScope[itemName] = item;
            recScope.$index = index;
            const instances = [];
            const result = mountNode(node, recScope, recBag,
                cloneOptions(options, { skipFor: true, collect: instances }));
            return {
                key, raw: toRaw(item),
                path: isReactive(item) ? pathOf(item) : null,
                scope: recScope, bag: recBag, oldIndex: -1,
                nodes: toNodeArray(result), instances
            };
        }
        function refreshRecord(rec) {
            rerunBag(rec.bag);
            for (const inst of rec.instances) rerunBag(inst.bag);
            const item = rec.scope[itemName];
            rec.raw = toRaw(item);
            rec.path = isReactive(item) ? pathOf(item) : null;
        }

        effect(function () {
            const list = evalSpec(spec, scope);
            const items = Array.isArray(list) ? list : [];
            if (!keySpec && items.length > 20 && !warnedMissingKeys) {
                warnedMissingKeys = true;
                warnIn(options, 'missing-keys:' + source,
                    'data-for без data-key на списке из ' + items.length + ' элементов: возможны лишние пересоздания DOM');
            }
            const keys = new Array(items.length);
            const seen = new Map();
            for (let i = 0; i < items.length; i++) {
                if (keySpec) {
                    const ks = makeScope(scope, options && options.app);
                    ks[itemName] = items[i];
                    ks.$index = i;
                    let key = evalSpec(keySpec, ks);
                    if (seen.has(key)) {
                        const message = 'дубликат data-key=' + String(key) + ' в списке (' + source + ')';
                        if (cfg.strict) reportError(message, 'data-for', owner);
                        else warnIn(options, 'dup-key:' + source + ':' + String(key), message);
                        key = '\u0000pulse-dup-' + i + ':' + String(key);
                    } else {
                        seen.set(key, i);
                    }
                    keys[i] = key;
                } else keys[i] = i;
            }
            untrack(function () {
                const old = records;
                old.forEach((r, index) => { r.oldIndex = index; if (r.index !== index) r.index = index; });
                const oldByKey = new Map();
                if (keySpec) for (const r of old) oldByKey.set(r.key, r);
                const next = [];
                const used = new Set();
                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    const raw = toRaw(item);
                    let rec = null;
                    if (keySpec) {
                        const cand = oldByKey.get(keys[i]);
                        if (cand && !used.has(cand)) rec = cand;
                    } else if (old[i]) {
                        rec = old[i];
                    }
                    if (rec) {
                        used.add(rec);
                        rec.scope[itemName] = item;
                        rec.scope.$index = i;
                        const newPath = isReactive(item) ? pathOf(item) : null;
                        if (rec.raw !== raw || rec.path !== newPath) refreshRecord(rec);
                        rec.key = keys[i];
                    } else {
                        rec = mountRecord(item, i, keys[i]);
                        used.add(rec);
                    }
                    next.push(rec);
                }
                for (const r of old) if (!used.has(r)) destroyRecord(r);
                const keep = keySpec ? lisKeep(next) : new Set(next.map((_, index) => index));
                records = next;
                let anchor = placeholder;
                for (let i = next.length - 1; i >= 0; i--) {
                    const rec = next[i];
                    const last = rec.nodes[rec.nodes.length - 1];
                    if (!keep.has(i) || !last || last.nextSibling !== anchor) {
                        insertBeforeNodes(rec.nodes, anchor);
                    }
                    anchor = rec.nodes[0] || anchor;
                }
            });
        }, bag, { owner });
        bag.push(cleanup);
        return fragment;
    }

    /* ---------- Слоты ---------- */
    function mountSlot(node, scope, bag, options) {
        const component = options.component;
        const fragment = document.createDocumentFragment();
        if (!component) return fragment;
        const owner = component.parentComponent || null;
        const name = node.getAttribute('name') || 'default';
        const provided = component.slots && component.slots[name];
        let templateNodes;
        let slotScope;
        if (provided && provided.length) {
            templateNodes = provided;
            slotScope = makeScope(component.parentScope, options.app);
            const letAttr = node.getAttribute('data-let');
            if (letAttr) {
                for (const pair of letAttr.split(',')) {
                    const parts = pair.split(':');
                    const local = parts[0] && parts[0].trim();
                    const sourceName = parts[1] && parts[1].trim();
                    if (!local || !sourceName) { reportError('неверный data-let: ' + letAttr, 'slot', owner); continue; }
                    const spec = parseSpec(sourceName);
                    if (!spec) { reportError('неверный data-let: ' + sourceName, 'slot', owner); continue; }
                    Object.defineProperty(slotScope, local, {
                        configurable: true,
                        enumerable: true,
                        get() { return evalSpec(spec, scope); }
                    });
                }
            }
        } else {
            templateNodes = [...node.childNodes];
            slotScope = scope;
        }
        const holder = document.createDocumentFragment();
        for (const child of templateNodes) holder.appendChild(child.cloneNode(true));
        const mounted = withOwner(component, () => mountNodes(holder.childNodes, slotScope, bag, {
            app: options.app,
            component: component,
            provides: component.provides,
            refs: options.refs,
            namespace: options.namespace,
            collect: options.collect
        }));
        for (const m of mounted) appendResult(fragment, m);
        return fragment;
    }

    /* ---------- Привязки ---------- */
    function collectClasses(value) {
        const classes = new Set();
        if (!value) return classes;
        if (typeof value === 'string') {
            value.split(/\s+/).forEach(n => { if (n) classes.add(n); });
            return classes;
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === 'string') item.split(/\s+/).forEach(n => { if (n) classes.add(n); });
            }
            return classes;
        }
        if (typeof value === 'object') {
            for (const name in value) if (value[name] && name) classes.add(name);
        }
        return classes;
    }

    function collectStyles(value) {
        const styles = {};
        if (!value) return styles;
        if (typeof value === 'string') {
            for (const pair of value.split(';')) {
                const i = pair.indexOf(':');
                if (i < 0) continue;
                const k = pair.slice(0, i).trim();
                const v = pair.slice(i + 1).trim();
                if (k) styles[k] = v;
            }
            return styles;
        }
        if (typeof value === 'object') {
            for (const k in value) {
                if (value[k] != null && value[k] !== false) styles[k] = String(value[k]);
            }
        }
        return styles;
    }

    const KEY_ALIASES = {
        enter: 'Enter', esc: 'Escape', escape: 'Escape', tab: 'Tab', space: ' ',
        delete: ['Backspace', 'Delete'],
        up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight'
    };

    function bindEvent(element, eventName, mods, source, scope, bag) {
        const spec = parseSpec(source);
        if (!spec) { reportError('неверный обработчик data-on-' + eventName + ': ' + source, 'event', currentOwner || null); return; }
        const keyFilters = mods.filter(m => KEY_ALIASES[m]).map(m => KEY_ALIASES[m]);
        const opts = {
            capture: mods.includes('capture'),
            passive: mods.includes('passive'),
            once: mods.includes('once')
        };
        const owner = currentOwner || scopeApp(scope) && null;
        const handler = function (event) {
            if (mods.includes('self') && event.target !== element) return;
            if (keyFilters.length) {
                const k = event.key;
                const ok = keyFilters.some(f => Array.isArray(f) ? f.includes(k) : f === k);
                if (!ok) return;
            }
            if (mods.includes('prevent')) event.preventDefault();
            if (mods.includes('stop')) event.stopPropagation();
            const callScope = makeScope(scope, scopeApp(scope));
            callScope.$event = event;
            try {
                if (spec.kind === 'call') { evalSpec(spec, callScope); return; }
                const ref = spec.kind === 'literal'
                    ? { value: spec.value, parent: null }
                    : resolveRef(spec.segments, callScope);
                if (typeof ref.value !== 'function') {
                    reportError('обработчик не нашёл функцию: ' + source, 'event', owner);
                    return;
                }
                ref.value.apply(ref.parent, [event]);
            } catch (err) { reportError(err, 'data-on-' + eventName, owner); }
        };
        listen(element, eventName, handler, bag, opts);
    }

    function applyCommonBindings(node, element, scope, bag, isComponent, options) {
        const baseDisplay = element.style.display;
        const owner = currentOwner || null;

        if (node.hasAttribute('data-show')) {
            const spec = parseSpec(node.getAttribute('data-show'));
            if (!spec) reportError('неверный data-show: ' + node.getAttribute('data-show'), 'template', owner);
            effect(function () {
                element.style.display = evalSpec(spec, scope) ? baseDisplay : 'none';
            }, bag);
        }

        if (node.hasAttribute('data-class')) {
            const spec = parseSpec(node.getAttribute('data-class'));
            if (!spec) reportError('неверный data-class: ' + node.getAttribute('data-class'), 'template', owner);
            const staticClasses = new Set(element.classList);
            let previous = new Set();
            const classEffect = effect(function () {
                const next = collectClasses(evalSpec(spec, scope));
                for (const name of previous) {
                    if (!next.has(name) && !staticClasses.has(name)) element.classList.remove(name);
                }
                for (const name of next) {
                    if (!staticClasses.has(name)) element.classList.add(name);
                }
                previous = next;
            }, bag);
            classEffect.deep = true;
        }

        if (node.hasAttribute('data-style')) {
            const spec = parseSpec(node.getAttribute('data-style'));
            if (!spec) reportError('неверный data-style: ' + node.getAttribute('data-style'), 'template', owner);
            let previous = {};
            const styleEffect = effect(function () {
                const next = collectStyles(evalSpec(spec, scope));
                for (const k in previous) {
                    if (!(k in next)) {
                        if (k.includes('-')) element.style.removeProperty(k);
                        else element.style[k] = '';
                    }
                }
                for (const k in next) {
                    if (k.includes('-')) element.style.setProperty(k, next[k]);
                    else element.style[k] = next[k];
                }
                previous = next;
            }, bag);
            styleEffect.deep = true;
        }

        if (!isComponent && node.hasAttribute('data-text')) {
            const spec = parseSpec(node.getAttribute('data-text'));
            if (!spec) reportError('неверный data-text: ' + node.getAttribute('data-text'), 'template', owner);
            effect(function () {
                const v = evalSpec(spec, scope);
                element.textContent = v == null ? '' : String(v);
            }, bag);
        }

        if (!isComponent && node.hasAttribute('data-html')) {
            const spec = parseSpec(node.getAttribute('data-html'));
            if (!spec) reportError('неверный data-html: ' + node.getAttribute('data-html'), 'template', owner);
            effect(function () {
                applyHTML(element, evalSpec(spec, scope), options);
            }, bag);
        }

        if (node.hasAttribute('data-value')) {
            const spec = parseSpec(node.getAttribute('data-value'));
            if (!spec) reportError('неверный data-value: ' + node.getAttribute('data-value'), 'template', owner);
            effect(function () {
                const value = evalSpec(spec, scope);
                const next = value == null ? '' : String(value);
                if (element.getAttribute('value') !== next) element.setAttribute('value', next);
                if (element.value !== next) element.value = next;
            }, bag);
        }

        for (const attribute of node.attributes) {
            const name = attribute.name;
            if (name.startsWith('data-attr-')) {
                const attrName = name.slice(10);
                if (/^on/i.test(attrName) || String(attrName).toLowerCase() === 'srcdoc') {
                    reportError('небезопасный data-attr-' + attrName + ' запрещён', 'security', owner);
                    continue;
                }
                const spec = parseSpec(attribute.value);
                if (!spec) { reportError('неверный ' + name + ': ' + attribute.value, 'template', owner); continue; }
                effect(function () {
                    const v = evalSpec(spec, scope);
                    if (v == null || v === false) element.removeAttribute(attrName);
                    else setSafeAttribute(element, attrName, v === true ? '' : String(v), options);
                }, bag);
            } else if (name.startsWith('data-on-')) {
                const parts = name.slice(8).split('.');
                const eventName = parts[0];
                if (eventName) bindEvent(element, eventName, parts.slice(1), attribute.value, scope, bag);
            }
        }

        if (node.hasAttribute('data-click')) {
            bindEvent(element, 'click', [], node.getAttribute('data-click'), scope, bag);
        }
    }

    function registerRef(node, target, options, bag) {
        const name = node.getAttribute('data-ref');
        if (!name) return;
        let store = null;
        if (options.component) store = options.component.proxy.$refs;
        else if (options.refs) store = options.refs;
        if (!store) return;
        store[name] = target;
        bag.push(function () {
            if (store[name] === target) delete store[name];
        });
    }

    /* ---------- data-model ---------- */
    function mountModel(element, node, scope, bag, options) {
        const tag = node.tagName.toLowerCase();
        const app = (options && options.app) || defaultApp;
        const owner = currentOwner || null;
        if (!/^(input|textarea|select)$/.test(tag)) {
            reportError('data-model поддерживается только для input, textarea, select', 'data-model', owner);
            return;
        }
        const attr = findDirectiveAttr(node, 'model');
        const mods = attr.name.slice('data-model'.length).split('.').filter(Boolean);
        const lazy = mods.includes('lazy');
        const number = mods.includes('number');
        const trim = mods.includes('trim');
        const spec = parseSpec(attr.value);
        if (!spec || spec.kind !== 'path') {
            reportError('неверный data-model: ' + attr.value, 'data-model', owner);
            return;
        }
        const cast = function (v) {
            if (trim && typeof v === 'string') v = v.trim();
            if (number) {
                const n = parseFloat(v);
                if (!isNaN(n)) v = n;
            }
            return v;
        };
        const commit = v => assignSpec(spec, cast(v), scope);
        const type = (node.getAttribute('type') || '').toLowerCase();

        if (tag === 'input' && type === 'checkbox') {
            effect(function () {
                const v = evalSpec(spec, scope);
                element.checked = Array.isArray(v)
                    ? v.map(String).includes(String(element.value))
                    : !!v;
            }, bag);
            listen(element, 'change', function () {
                const current = evalSpec(spec, scope);
                if (Array.isArray(current)) {
                    const next = current.map(toRaw);
                    const sv = String(element.value);
                    const i = next.findIndex(x => String(x) === sv);
                    if (element.checked && i < 0) next.push(cast(element.value));
                    else if (!element.checked && i >= 0) next.splice(i, 1);
                    assignSpec(spec, next, scope);
                } else {
                    assignSpec(spec, element.checked, scope);
                }
            }, bag);
            return;
        }

        if (tag === 'input' && type === 'radio') {
            effect(function () {
                const v = evalSpec(spec, scope);
                element.checked = v != null && String(v) === element.value;
            }, bag);
            listen(element, 'change', function () {
                if (element.checked) commit(element.value);
            }, bag);
            return;
        }

        if (tag === 'select' && element.multiple) {
            function syncMultiple() {
                const v = untrack(() => evalSpec(spec, scope));
                const arr = Array.isArray(v) ? v.map(String) : [];
                for (const opt of element.options) opt.selected = arr.includes(opt.value);
            }
            effect(function () {
                const v = evalSpec(spec, scope);
                const arr = Array.isArray(v) ? v.map(String) : [];
                for (const opt of element.options) opt.selected = arr.includes(opt.value);
            }, bag);
            if (app) app.selectSyncs.add(syncMultiple);
            bag.push(function () { if (app) app.selectSyncs.delete(syncMultiple); });
            listen(element, 'change', function () {
                assignSpec(spec, [...element.selectedOptions].map(o => cast(o.value)), scope);
            }, bag);
            return;
        }

        if (tag === 'select') {
            let desired;
            function syncSelect() {
                const value = desired == null ? '' : String(desired);
                if (element.value !== value) element.value = value;
            }
            effect(function () { desired = evalSpec(spec, scope); }, bag);
            if (app) app.selectSyncs.add(syncSelect);
            bag.push(function () { if (app) app.selectSyncs.delete(syncSelect); });
            syncSelect();
            listen(element, 'change', function () { commit(element.value); }, bag);
            return;
        }

        let composing = false;
        listen(element, 'compositionstart', function () { composing = true; }, bag);
        listen(element, 'compositionend', function () {
            composing = false;
            if (!lazy) commit(element.value);
        }, bag);
        effect(function () {
            const value = evalSpec(spec, scope);
            if (composing) return;
            const next = value == null ? '' : String(value);
            if (element.value !== next) element.value = next;
        }, bag);
        listen(element, lazy ? 'change' : 'input', function () {
            if (!composing) commit(element.value);
        }, bag);
    }

    /* ---------- Обычные элементы ---------- */
    function mountElement(node, scope, bag, options) {
        const inPlace = !!options.inPlace;
        const ns = node.namespaceURI || options.namespace || HTML_NS;
        const element = inPlace ? node : createElementFor(node, options);
        if (!element) return null;
        const childOptions = Object.assign({}, options, {
            namespace: element.namespaceURI || ns
        });
        const hasContentBinding = node.hasAttribute('data-text') || node.hasAttribute('data-html');
        const owner = currentOwner || null;

        for (const attribute of node.attributes) {
            const name = attribute.name;
            if (isDirectiveAttr(name)) continue;
            const lower = name.toLowerCase();
            if (lower.startsWith('on') || lower === 'srcdoc') {
                reportError('небезопасный атрибут ' + name + ' запрещён', 'security', owner);
                if (element.removeAttribute) element.removeAttribute(name);
                continue;
            }
            if (URL_ATTRS.has(lower) && !isSafeUrl(attribute.value, lower, configOf(options))) {
                reportError('небезопасный URL в ' + name + ': ' + attribute.value, 'security', owner);
                if (element.removeAttribute) element.removeAttribute(name);
                continue;
            }
            if (attribute.value.includes('${')) {
                const parts = parseTextTemplate(attribute.value);
                effect(function () {
                    setSafeAttribute(element, name, renderParts(parts, scope), options);
                }, bag);
            } else if (!inPlace) {
                setSafeAttribute(element, name, attribute.value, options);
            }
        }

        if (hasContentBinding) {
            if (inPlace) {
                for (const child of [...element.childNodes]) element.removeChild(child);
            }
        } else if (inPlace) {
            mountNodes([...element.childNodes], scope, bag,
                Object.assign({}, childOptions, { replaceIn: element }));
        } else {
            for (const child of node.childNodes) {
                appendResult(element, mountNode(child, scope, bag, childOptions));
            }
        }

        applyCommonBindings(node, element, scope, bag, false, options);
        if (findDirectiveAttr(node, 'model')) mountModel(element, node, scope, bag, options);
        registerRef(node, element, options, bag);
        return element;
    }

    /* ---------- Компоненты ---------- */
    let componentUid = 0;
    const COMPONENT_RESERVED = new Set([
        '$name', '$props', '$html', '$value', '$computed', '$init', '$watch',
        '$mounted', '$beforeUnmount', '$unmounted', '$provide', '$inject',
        '$refs', '$emit', '$el', '$emits', '$errorCaptured', '$shouldUpdate'
    ]);

    function normalizeProps(src) {
        const out = {};
        for (const key in (src || {})) {
            const v = src[key];
            if (v && typeof v === 'object' && !Array.isArray(v)
                && ('default' in v || 'type' in v || 'required' in v || 'validator' in v)) {
                out[key] = { default: v.default, type: v.type || null, required: !!v.required, validator: v.validator || null };
            } else {
                out[key] = { default: v, type: null, required: false, validator: null };
            }
        }
        return out;
    }

    function validateProp(name, value, desc, tag, owner) {
        if (value === undefined) {
            if (desc.required) reportError('обязательный пропс не передан: ' + name + ' (' + tag + ')', 'props', owner);
            return;
        }
        if (desc.type) {
            const t = desc.type;
            let ok = true;
            try {
                ok = t === String ? typeof value === 'string'
                    : t === Number ? typeof value === 'number'
                        : t === Boolean ? typeof value === 'boolean'
                            : t === Function ? typeof value === 'function'
                                : t === Array ? Array.isArray(value)
                                    : t === Object ? isObject(value)
                                        : (typeof t === 'function' ? value instanceof t : true);
            } catch (_) { ok = true; }
            if (!ok) reportError('пропс ' + name + ': неверный тип (' + tag + ')', 'props', owner);
        }
        if (desc.validator) {
            try {
                if (!desc.validator(value)) reportError('пропс ' + name + ': не прошёл validator (' + tag + ')', 'props', owner);
            } catch (err) { reportError(err, 'validator ' + name, owner); }
        }
    }

    function shallowEqual(a, b) {
        if (Object.is(a, b)) return true;
        if (!isObject(a) || !isObject(b)) return false;
        const keysA = Object.keys(a);
        const keysB = Object.keys(b);
        if (keysA.length !== keysB.length) return false;
        for (const key of keysA) {
            if (!Object.prototype.hasOwnProperty.call(b, key) || !Object.is(a[key], b[key])) return false;
        }
        return true;
    }

    /** Мемоизация компонента: обновления пропсов с равными значениями пропускаются. */
    function memo(def, areEqual) {
        if (!def || typeof def !== 'object') return def;
        def.$memoEqual = typeof areEqual === 'function' ? areEqual : true;
        return def;
    }

    function createComponentEntry(def, cfg) {
        if (!def || !def.$name) throw new TypeError('component() требует $name');
        const tag = String(def.$name).toLowerCase();
        if (!tag.includes('-')) reportError('имя компонента должно содержать дефис: ' + tag, 'component', null);
        let template = null;
        if (def.$html) {
            const holder = document.createElement('template');
            holder.innerHTML = trustedHTML(String(def.$html), cfg || config);
            template = holder.content;
        }
        return { def, template, tag };
    }

    function collectSlots(node) {
        const slots = { default: [] };
        for (const child of node.childNodes) {
            if (child.nodeType === 1 && child.tagName.toLowerCase() === 'template'
                && child.hasAttribute('data-slot')) {
                const name = child.getAttribute('data-slot') || 'default';
                if (!slots[name]) slots[name] = [];
                for (const n of child.content.childNodes) slots[name].push(n.cloneNode(true));
            } else {
                slots.default.push(child.cloneNode(true));
            }
        }
        return slots;
    }

    /* ---------- Error boundary ---------- */
    function mountErrorBoundary(node, scope, bag, options) {
        const app = options.app || defaultApplication();
        const parent = options.component || null;
        const slots = collectSlots(node);
        const contentNodes = slots.default || [];
        const fallbackNodes = slots.fallback || [];
        const fragment = document.createDocumentFragment();
        const placeholder = document.createComment('pulse-error-boundary');
        fragment.appendChild(placeholder);

        const boundary = {
            def: { $name: 'pulse-error-boundary' },
            isBoundary: true,
            app,
            parentComponent: parent,
            parentScope: scope,
            proxy: null,
            error: null,
            mode: 'content',
            contentBag: null,
            fallbackBag: null,
            rendered: []
        };

        function clearRendered() {
            if (boundary.contentBag) {
                disposeBag(boundary.contentBag);
                boundary.contentBag = null;
            }
            if (boundary.fallbackBag) {
                disposeBag(boundary.fallbackBag);
                boundary.fallbackBag = null;
            }
            removeNodes(boundary.rendered);
            boundary.rendered = [];
        }

        function collectMounted(mounted) {
            const nodes = [];
            for (const m of mounted || []) {
                for (const n of toNodeArray(m)) nodes.push(n);
            }
            return nodes;
        }

        function childOptions() {
            return Object.assign({}, options, {
                app, component: parent,
                inPlace: false, replaceIn: null,
                skipFor: false, skipCondition: false
            });
        }

        function renderContent() {
            clearRendered();
            boundary.mode = 'content';
            const contentBag = [];
            boundary.contentBag = contentBag;
            const contentScope = makeScope(scope, app);
            let mounted = null;
            try {
                mounted = withOwner(boundary, () => mountNodes(
                    contentNodes.map(n => n.cloneNode(true)),
                    contentScope, contentBag, childOptions()
                ));
            } catch (err) {
                reportError(err, 'error-boundary', boundary);
            }
            if (boundary.mode !== 'content' || boundary.error) {
                disposeBag(contentBag);
                removeNodes(collectMounted(mounted));
                if (boundary.contentBag === contentBag) boundary.contentBag = null;
                return;
            }
            const nodes = collectMounted(mounted);
            boundary.rendered = nodes;
            insertBeforeNodes(nodes, placeholder);
        }

        function renderFallback() {
            clearRendered();
            boundary.mode = 'fallback';
            const fallbackBag = [];
            boundary.fallbackBag = fallbackBag;
            const fallbackScope = makeScope(scope, app);
            const captured = boundary.error || {};
            fallbackScope.$error = captured.err;
            fallbackScope.$errorInfo = captured.info;
            fallbackScope.$errorStack = captured.stack;
            fallbackScope.$reset = boundary.reset;
            let mounted = null;
            try {
                mounted = withOwner(boundary, () => mountNodes(
                    fallbackNodes.map(n => n.cloneNode(true)),
                    fallbackScope, fallbackBag, childOptions()
                ));
            } catch (err) {
                reportError(err, 'error-boundary-fallback', parent);
            }
            const nodes = collectMounted(mounted);
            boundary.rendered = nodes;
            insertBeforeNodes(nodes, placeholder);
        }

        boundary.capture = function (err, info, stack) {
            if (boundary.mode === 'fallback' && boundary.error) return true;
            boundary.error = { err: normalizeError(err), info, stack };
            renderFallback();
            return true;
        };
        boundary.reset = function () {
            if (!boundary.error) return;
            boundary.error = null;
            renderContent();
        };
        boundary.proxy = {
            $error: null,
            get error() { return boundary.error && boundary.error.err; },
            reset: boundary.reset
        };

        renderContent();
        bag.push(function () {
            clearRendered();
            boundary.error = null;
        });
        return fragment;
    }

    function mountComponent(node, parentScope, parentBag, options) {
        const app = options.app || defaultApplication();
        const entry = app.components.get(node.tagName.toLowerCase());
        if (!entry) return mountElement(node, parentScope, parentBag, options);
        const def = entry.def;
        const inPlace = !!options.inPlace;
        const rootPath = '@c' + (++componentUid);
        const bag = [];
        const propDescs = normalizeProps(def.$props);
        const parentComponent = options.component || null;
        const wrapper = inPlace ? node : createElementFor(node, options);
        if (!wrapper) return null;

        /* Атрибуты хоста: значения пробрасываются в DOM безопасно. */
        for (const attribute of node.attributes) {
            const name = attribute.name;
            if (!name.startsWith('data-')) {
                if (attribute.value.includes('${')) {
                    const parts = parseTextTemplate(attribute.value);
                    effect(function () {
                        setSafeAttribute(wrapper, name, renderParts(parts, parentScope), options);
                    }, bag, { owner: parentComponent });
                } else if (!inPlace) {
                    setSafeAttribute(wrapper, name, attribute.value, options);
                }
                continue;
            }
            if (isDirectiveAttr(name)) {
                let rawName = name.slice(5);
                if (rawName.startsWith('prop-')) rawName = rawName.slice(5);
                const propName = rawName.split('.')[0].replace(/-([a-z])/g, (_, l) => l.toUpperCase());
                if (propName in propDescs) continue;
                if (rawName.startsWith('on-') || rawName.startsWith('attr-')
                    || DIRECTIVE_BASES.has(rawName.split('.')[0])) continue;
            }
            if (!inPlace) setSafeAttribute(wrapper, name, attribute.value, options);
        }
        wrapper.style.display = 'contents';

        const propsRaw = {};
        for (const key in propDescs) propsRaw[key] = clonePlain(propDescs[key].default);
        const propsOptions = { keepProxies: true, readonlyAll: true, owner: null, app };
        const propsProxy = wrap(propsRaw, null, rootPath + '.$props', propsOptions);

        const raw = { $props: propsProxy, $refs: {}, $el: wrapper };
        for (const key in def) {
            if (COMPONENT_RESERVED.has(key)) continue;
            raw[key] = clonePlain(def[key]);
        }

        const modelAttr = findDirectiveAttr(node, 'model');
        const modelSpec = modelAttr ? parseSpec(modelAttr.value) : null;
        if (modelAttr && (!modelSpec || modelSpec.kind !== 'path')) {
            reportError('неверный data-model компонента: ' + modelAttr.value, 'data-model', parentComponent);
        }
        let initial;
        let parentHasValue = false;
        if (modelSpec) {
            initial = evalSpec(modelSpec, parentScope);
            if (initial !== undefined) parentHasValue = true;
        }
        if (initial === undefined && '$value' in def) initial = clonePlain(def.$value);
        if (initial !== undefined) raw.$value = proxyToRaw.has(initial) ? initial : toRaw(initial);

        let syncing = false;
        const localOptions = { readonly: new Set(), keepProxies: true, app, owner: null };
        const valuePath = rootPath + '.$value';
        localOptions.onSet = function (key, value, changedPath) {
            if (!modelSpec || syncing) return;
            if (changedPath === valuePath || changedPath.startsWith(valuePath + '.')) {
                syncing = true;
                try { assignSpec(modelSpec, proxy.$value, parentScope); }
                finally { syncing = false; }
            }
        };
        const proxy = wrap(raw, null, rootPath, localOptions);
        const meta = proxyMeta.get(proxy);

        const scope = makeScope(parentScope, app);
        Object.defineProperty(scope, '__self', { value: proxy, enumerable: false, configurable: true });

        const parentProvides = options.provides
            || (parentComponent && parentComponent.provides)
            || app.provides;
        const provides = Object.create(parentProvides || null);
        if (def.$provide) {
            for (const key in def.$provide) {
                const v = def.$provide[key];
                provides[key] = typeof v === 'function' ? v.call(proxy) : v;
            }
        }

        const slots = collectSlots(node);
        if (inPlace) {
            for (const child of [...wrapper.childNodes]) wrapper.removeChild(child);
        }

        const instance = {
            def, proxy, scope, parentScope, parentComponent,
            provides, slots, wrapper, bag, app, isBoundary: false
        };
        propsOptions.owner = instance;
        localOptions.owner = instance;

        if (def.$inject) {
            const list = Array.isArray(def.$inject)
                ? def.$inject.map(k => [k, k])
                : Object.keys(def.$inject).map(local => [local, def.$inject[local]]);
            for (const [local, key] of list) {
                if (key in provides) proxy[local] = provides[key];
                else reportError('$inject не найден: ' + key + ' (' + def.$name + ')', '$inject', instance);
            }
        }

        defineComputed(raw, proxy, def.$computed, localOptions.readonly, meta, rootPath, instance);

        for (const key in (def.$watch || {})) {
            const w = def.$watch[key];
            if (typeof w === 'function' || (w && typeof w === 'object')) {
                registerWatcher(meta, rootPath, key, w, proxy, null, instance);
            }
        }

        raw.$emit = function (name, detail) {
            const event = String(name);
            if (Array.isArray(def.$emits) && !def.$emits.includes(event)) {
                reportError('$emit("' + event + '") не объявлен в $emits (' + def.$name + ')', '$emit', instance);
            }
            return wrapper.dispatchEvent(new CustomEvent(event, {
                detail, bubbles: false, cancelable: true
            }));
        };

        callHook(def.$init, proxy, '$init', instance);

        /* Пропсы: единый эффект, поддержка memo/$shouldUpdate. */
        const propBindings = [];
        const providedProps = new Set();
        for (const attribute of node.attributes) {
            if (!attribute.name.startsWith('data-')) continue;
            let rawName = attribute.name.slice(5);
            const forcedProp = rawName.startsWith('prop-');
            if (forcedProp) rawName = rawName.slice(5);
            if (!forcedProp && isDirectiveAttr(attribute.name)) continue;
            const propName = rawName.split('.')[0].replace(/-([a-z])/g, (_, l) => l.toUpperCase());
            if (!(propName in propDescs)) continue;
            providedProps.add(propName);
            const spec = parseSpec(attribute.value);
            if (!spec) {
                reportError('неверный пропс: ' + attribute.name + ' = ' + attribute.value, 'props', instance);
                continue;
            }
            propBindings.push({ name: propName, spec });
        }
        if (propBindings.length) {
            effect(function () {
                const changes = [];
                for (const binding of propBindings) {
                    const value = evalSpec(binding.spec, parentScope);
                    validateProp(binding.name, value, propDescs[binding.name], def.$name, instance);
                    const current = propsProxy[binding.name];
                    if (Object.is(current, value)) continue;
                    if (isObject(current) && isObject(value) && toRaw(current) === toRaw(value)) continue;
                    changes.push({ name: binding.name, value });
                }
                if (!changes.length) return;
                if (def.$memoEqual || typeof def.$shouldUpdate === 'function') {
                    const prevProps = {};
                    const nextProps = {};
                    for (const key in propDescs) {
                        prevProps[key] = propsProxy[key];
                        nextProps[key] = propsProxy[key];
                    }
                    for (const change of changes) nextProps[change.name] = change.value;
                    let allow = true;
                    try {
                        if (typeof def.$shouldUpdate === 'function') {
                            allow = def.$shouldUpdate.call(proxy, prevProps, nextProps) !== false;
                        } else {
                            const eq = typeof def.$memoEqual === 'function' ? def.$memoEqual : shallowEqual;
                            allow = !eq(prevProps, nextProps);
                        }
                    } catch (err) { reportError(err, '$shouldUpdate', instance); }
                    if (!allow) return;
                }
                writeInternal(function () {
                    for (const change of changes) propsProxy[change.name] = change.value;
                });
            }, bag, { owner: instance, label: '$props ' + def.$name });
        }
        for (const key in propDescs) {
            if (!providedProps.has(key)) {
                validateProp(key, propsProxy[key], propDescs[key], def.$name, instance);
            }
        }

        if (modelSpec) {
            effect(function () {
                const value = evalSpec(modelSpec, parentScope);
                if (value === undefined) return;
                if (toRaw(proxy.$value) === toRaw(value)) return;
                syncing = true;
                try { proxy.$value = value; } finally { syncing = false; }
            }, bag, { owner: instance });
        }
        if (modelSpec && !parentHasValue && '$value' in def) {
            syncing = true;
            try { assignSpec(modelSpec, proxy.$value, parentScope); } finally { syncing = false; }
        }

        if (options.collect) options.collect.push(instance);

        if (entry.template) {
            const clone = entry.template.cloneNode(true);
            const mounted = withOwner(instance, () => mountNodes(clone.childNodes, scope, bag, {
                app,
                component: instance,
                provides,
                refs: options.refs,
                namespace: options.namespace,
                collect: options.collect
            }));
            for (const n of mounted) appendResult(wrapper, n);
        }

        withOwner(parentComponent, function () {
            applyCommonBindings(node, wrapper, parentScope, bag, true, options);
            registerRef(node, proxy, options, bag);
        });

        let disposed = false;
        const teardown = function () {
            if (disposed) return;
            disposed = true;
            callHook(def.$beforeUnmount, proxy, '$beforeUnmount', instance);
            disposeBag(bag);
            dispose(proxy);
            callHook(def.$unmounted, proxy, '$unmounted', instance);
        };
        parentBag.push(teardown);

        if (typeof def.$mounted === 'function') {
            nextTick(function () {
                if (!disposed && wrapper.isConnected) callHook(def.$mounted, proxy, '$mounted', instance);
            });
        }
        callProfiler('onRender', { app, component: def.$name, tag: entry.tag });
        return wrapper;
    }

    /* ---------- Приложение ---------- */
    let appUid = 0;

    function pickConfig(options) {
        const out = Object.assign({}, config);
        if (!options) return out;
        const source = options.config && typeof options.config === 'object'
            ? Object.assign({}, options, options.config)
            : options;
        for (const key of CONFIG_KEYS) {
            if (key in source) out[key] = source[key];
        }
        return out;
    }

    function normalizeTarget(target) {
        if (typeof target === 'string') {
            if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return null;
            return document.querySelector(target);
        }
        return target || null;
    }

    /** Создать изолированное приложение: реестр компонентов, глобалы, refs, provides. */
    function createApp(options) {
        options = options || {};
        const app = {
            id: ++appUid,
            config: pickConfig(options),
            components: new Map(),
            globals: new Map(),
            provides: Object.create(null),
            refs: Object.create(null),
            selectSyncs: new Set(),
            mounts: new Set(),
            plugins: new Set()
        };
        app.component = function (nameOrDef, maybeDef) {
            let def = nameOrDef;
            if (typeof nameOrDef === 'string') {
                def = maybeDef || {};
                def.$name = nameOrDef;
            }
            const entry = createComponentEntry(def, app.config);
            app.components.set(entry.tag, entry);
            return def;
        };
        app.register = function (name, value) {
            app.globals.set(String(name), value);
            return app;
        };
        app.registerGlobals = function (map) {
            for (const key in map) app.globals.set(key, map[key]);
            return app;
        };
        app.provide = function (key, value) {
            app.provides[String(key)] = value;
            return app;
        };
        app.use = function (plugin) {
            const args = Array.prototype.slice.call(arguments, 1);
            if (!plugin) return app;
            if (typeof plugin === 'function') {
                const key = plugin.install ? plugin : plugin;
                if (app.plugins.has(key)) return app;
                app.plugins.add(key);
                const prev = activeApp;
                activeApp = app;
                try { plugin(app, ...args); } finally { activeApp = prev; }
                return app;
            }
            if (typeof plugin.install === 'function') {
                if (app.plugins.has(plugin)) return app;
                app.plugins.add(plugin);
                const prev = activeApp;
                activeApp = app;
                try { plugin.install(app, ...args); } finally { activeApp = prev; }
            }
            return app;
        };
        app.mount = function (target) { return mountApp(app, target); };
        app.unmount = function (target) { return unmountApp(app, target); };
        app.nextTick = nextTick;
        app.flushSync = flushSync;
        app.version = VERSION;
        return app;
    }

    function snapshotHost(host) {
        const sources = [...host.childNodes].filter(n => n.nodeName !== 'SCRIPT');
        return {
            sources,
            snapshot: sources.map(n => n.cloneNode(true))
        };
    }

    function restoreSnapshot(record) {
        const host = record.host;
        if (!host || !record.snapshot) return;
        const frag = typeof document.createDocumentFragment === 'function'
            ? document.createDocumentFragment()
            : null;
        const target = frag || host;
        for (const node of record.snapshot) target.appendChild(node.cloneNode(true));
        if (frag) {
            while (frag.firstChild) host.appendChild(frag.firstChild);
        }
    }

    function mountApp(app, target) {
        app = app || defaultApplication();
        const host = normalizeTarget(target) || (typeof document !== 'undefined' ? document.body : null);
        if (!host) {
            reportError('mount: нет корневого элемента', 'mount', null);
            return null;
        }
        for (const record of [...app.mounts]) {
            if (record.host === host) unmountRecord(app, record);
        }
        const prepared = snapshotHost(host);
        const rootBag = [];
        const scope = makeScope(null, app);
        const record = {
            app, host, bag: rootBag, refs: app.refs, scope,
            nodes: [], snapshot: app.config.restoreDom ? prepared.snapshot : null,
            active: true
        };
        app.mounts.add(record);
        activeApps.add(app);
        const prevApp = activeApp;
        const prevOwner = currentOwner;
        activeApp = app;
        currentOwner = null;
        try {
            const nodes = mountNodes(prepared.sources, scope, rootBag, {
                refs: record.refs,
                inPlace: true,
                replaceIn: host,
                app
            });
            record.nodes = toNodeArray(nodes);
            callProfiler('onRender', { app, host, nodes: record.nodes.length });
        } catch (err) {
            reportError(err, 'mount', null);
            disposeBag(rootBag);
            removeNodes(toNodeArray(prepared.sources));
            restoreSnapshot(record);
            record.active = false;
            app.mounts.delete(record);
            if (!app.mounts.size) activeApps.delete(app);
            record.nodes = [];
            return null;
        } finally {
            activeApp = prevApp;
            currentOwner = prevOwner;
        }
        return record;
    }

    function unmountRecord(app, record) {
        if (!record || !record.active) return;
        record.active = false;
        const prevOwner = currentOwner;
        currentOwner = null;
        try { disposeBag(record.bag); } finally { currentOwner = prevOwner; }
        removeNodes(record.nodes);
        if (app.config.restoreDom && record.snapshot) restoreSnapshot(record);
        record.nodes = [];
        app.mounts.delete(record);
        if (!app.mounts.size) activeApps.delete(app);
    }

    function unmountApp(app, target) {
        app = app || defaultApplication();
        const host = target ? normalizeTarget(target) : null;
        for (const record of [...app.mounts]) {
            if (!host || record.host === host) unmountRecord(app, record);
        }
        return app;
    }

    /* Обратно совместимые обёртки: работают с приложением по умолчанию. */
    function component(def) {
        return defaultApplication().component(def);
    }
    function mount(rootEl) {
        return mountApp(defaultApplication(), rootEl);
    }
    function unmount(target) {
        return unmountApp(defaultApplication(), target);
    }

    /* ---------- Экспорт ---------- */
    defaultApp = createApp();
    defaultApp.config = config;

    const api = {
        version: VERSION,
        config,
        state,
        component,
        createApp,
        memo,
        mount,
        unmount,
        nextTick,
        flushSync,
        batch,
        startTransition,
        watch,
        dispose,
        effect(runFn, options) { return effect(runFn, null, options || {}); },
        watchEffect,
        effectScope,
        onScopeDispose,
        toRaw,
        markRaw,
        isReactive,
        isReadonly,
        isShallow,
        shallowReactive,
        readonly,
        register,
        registerGlobals,
        get refs() { return defaultApp ? defaultApp.refs : {}; },
        get app() { return defaultApplication(); }
    };

    if (typeof document !== 'undefined') {
        const legacy = function () {
            if (config.legacyGlobals && typeof global !== 'undefined') {
                global.state = api.state;
                global.component = api.component;
            }
        };
        legacy();
        const auto = function () {
            if (config.autoMount && defaultApp && !defaultApp.mounts.size) mount();
        };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', auto);
        } else {
            auto();
        }
    }

    return api;
});
