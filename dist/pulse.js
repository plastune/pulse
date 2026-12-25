/*!
 * Pulse 1.1.0 — компактная реактивная UI-библиотека без зависимостей.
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

    const VERSION = '1.1.0';
    const __DEV__ = true;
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
    /** Глобальные компоненты: доступны всем приложениям, созданным через createApp(). */
    const globalComponents = new Map();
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
    /* Свойства DOM-событий и элементов лежат на прототипах, поэтому
       readSafeMember проверяет их по белому списку, а не только own-ключи. */
    const EVENT_MEMBERS = new Set([
        'type', 'detail', 'target', 'currentTarget', 'relatedTarget', 'key', 'code',
        'keyCode', 'repeat', 'ctrlKey', 'shiftKey', 'altKey', 'metaKey', 'button', 'buttons',
        'clientX', 'clientY', 'pageX', 'pageY', 'screenX', 'screenY', 'deltaX', 'deltaY',
        'deltaZ', 'deltaMode', 'defaultPrevented', 'timeStamp', 'isTrusted', 'data',
        'inputType', 'dataTransfer', 'touches', 'changedTouches', 'targetTouches',
        'lengthComputable', 'loaded', 'total', 'preventDefault', 'stopPropagation',
        'stopImmediatePropagation', 'composedPath'
    ]);
    const ELEMENT_MEMBERS = new Set([
        'value', 'checked', 'selected', 'selectedIndex', 'valueAsNumber', 'valueAsDate',
        'multiple', 'readOnly', 'required', 'disabled', 'name', 'id', 'type', 'placeholder',
        'files', 'validity', 'validationMessage', 'dataset', 'className', 'classList',
        'tagName', 'textContent', 'innerText', 'children', 'childElementCount',
        'getAttribute', 'hasAttribute', 'closest', 'matches', 'contains', 'form'
    ]);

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
        if (/^\[object (?:[A-Za-z]+)?Event\]$/.test(tag) && EVENT_MEMBERS.has(String(key))) {
            return { found: true, value: value[key] };
        }
        if ((value.nodeType === 1 || value.nodeType === 9) && ELEMENT_MEMBERS.has(String(key))) {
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

    const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction',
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

        element.setAttribute(name, value == null ? '' : String(value));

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
        const ns = node.namespaceURI || (options && options.namespace);
        const name = node.localName || String(node.tagName || '').toLowerCase();
        if (ns && typeof document.createElementNS === 'function') {
            return document.createElementNS(ns, name);
        }
        if (ns && typeof document.createElementNS !== 'function') {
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
        if (app && lookupComponentEntry(app, tag)) return mountComponent(node, scope, bag, opts);
        if (app && app.views && app.views.has(tag)) {
            return app.views.get(tag)(node, scope, bag, opts);
        }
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
        let slotComponent = component;
        if (provided && provided.length) {
            templateNodes = provided;
            slotScope = makeScope(component.parentScope, options.app);
            /* Содержимое слота принадлежит родительскому шаблону:
               вложенные <slot> и refs должны разрешаться в его контексте. */
            slotComponent = component.parentComponent || component;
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
        const mounted = withOwner(slotComponent, () => mountNodes(holder.childNodes, slotScope, bag, {
            app: options.app,
            component: slotComponent,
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
        const ns = node.namespaceURI || options.namespace;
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
    let styleUid = 0;
    const COMPONENT_RESERVED = new Set([
        '$name', '$props', '$html', '$value', '$computed', '$init', '$watch',
        '$mounted', '$beforeUnmount', '$unmounted', '$provide', '$inject',
        '$refs', '$emit', '$el', '$emits', '$errorCaptured', '$shouldUpdate',
        '$style', '$styles', '$globalStyle', '$styleScoped', '$styleGlobal',
        '$styleKey'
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

    function normalizeComponentArgs(nameOrDef, maybeDef) {
        if (typeof nameOrDef !== 'string') return nameOrDef;
        const def = maybeDef || {};
        def.$name = nameOrDef;
        return def;
    }

    function lookupComponentEntry(app, tag) {
        if (app && app.components && app.components.has(tag)) return app.components.get(tag);
        return globalComponents.get(tag) || null;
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
        const entry = lookupComponentEntry(app, node.tagName.toLowerCase());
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
            let spec = parseSpec(attribute.value);
            if (!spec) {
                if (attribute.value === '') {
                    spec = { kind: 'literal', value: true };
                } else if (!/[{}]/.test(attribute.value)) {
                    // Статическое строковое значение: data-to="/users".
                    spec = { kind: 'literal', value: attribute.value };
                } else {
                    reportError('неверный пропс: ' + attribute.name + ' = ' + attribute.value, 'props', instance);
                    continue;
                }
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

        const componentStyle = applyComponentStyles(instance, entry, bag);

        if (entry.template) {
            const clone = entry.template.cloneNode(true);
            if (componentStyle && componentStyle.attr) markComponentScope(clone, componentStyle.attr);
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
            views: new Map(),
            globals: new Map(),
            provides: Object.create(null),
            refs: Object.create(null),
            selectSyncs: new Set(),
            mounts: new Set(),
            plugins: new Set()
        };
        app.component = function (nameOrDef, maybeDef) {
            const def = normalizeComponentArgs(nameOrDef, maybeDef);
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
        app.view = function (name, handler) {
            const tag = String(name).toLowerCase();
            if (typeof handler === 'function') app.views.set(tag, handler);
            else app.views.delete(tag);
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

    /* Глобальная регистрация: компонент доступен приложению по умолчанию
       и всем приложениям, созданным через createApp(). */
    function component(nameOrDef, maybeDef) {
        const def = normalizeComponentArgs(nameOrDef, maybeDef);
        const entry = createComponentEntry(def, defaultApplication().config);
        globalComponents.set(entry.tag, entry);
        if (defaultApp) defaultApp.components.set(entry.tag, entry);
        return def;
    }
    function mount(rootEl) {
        return mountApp(defaultApplication(), rootEl);
    }
    function unmount(target) {
        return unmountApp(defaultApplication(), target);
    }

    /* =====================================================================
       СТИЛИ
       =====================================================================
       - styles.inject()/styles.css() — управление CSS-листами;
       - $style/$styles компонента — scoped CSS (атрибут data-pulse-scope-*);
       - styles.use(Pulsar) — utility-движок (pulsar.js);
       - enableUtilities() — автогенерация CSS для utility-классов;
       - href()/layer()/media — подключение Tailwind и других CSS-библиотек.
       ===================================================================== */
    const styles = (function () {
        const registry = new Map();
        const processedUtilities = new Set();
        let library = null;
        let utilityWatcher = null;
        let injectedCounter = 0;
        let defaultNonce = null;

        function globalObject() {
            if (typeof globalThis !== 'undefined') return globalThis;
            if (typeof window !== 'undefined') return window;
            if (typeof self !== 'undefined') return self;
            return null;
        }
        function nowId(prefix) {
            return (prefix || 'pulse-style') + '-' + (++injectedCounter);
        }
        function hashString(input) {
            let hash = 5381;
            const text = String(input);
            for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash) ^ text.charCodeAt(i);
            return (hash >>> 0).toString(36);
        }
        function headNode() {
            if (typeof document === 'undefined') return null;
            if (document.head) return document.head;
            if (document.__pulseHead) return document.__pulseHead;
            if (typeof document.createElement !== 'function') return document.body || null;
            const head = document.createElement('head');
            if (document.documentElement && typeof document.documentElement.appendChild === 'function') {
                document.documentElement.appendChild(head);
            }
            try { document.__pulseHead = head; } catch (_) { /* ignore */ }
            return head;
        }
        function escapeSelector(name) {
            if (typeof CSS !== 'undefined' && CSS && typeof CSS.escape === 'function') {
                try { return CSS.escape(name); } catch (_) { /* ignore */ }
            }
            return String(name).replace(/([^\w-])/g, '\\$1');
        }

        /* ---------- CSS-объекты ---------- */
        function isCssProperty(key) {
            const name = String(key);
            return name.startsWith('--') || /^[a-z][a-zA-Z0-9-]*$/.test(name);
        }
        function cssPropertyName(key) {
            const name = String(key);
            if (name.startsWith('--')) return name;
            return name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
        }
        function cssText(value) {
            if (value == null || value === false) return '';
            if (typeof value === 'string') return value;
            if (typeof value === 'number') return String(value);
            if (Array.isArray(value)) return value.map(cssText).filter(Boolean).join('\n');
            if (typeof value !== 'object') return String(value);
            let output = '';
            let declarations = '';
            for (const key in value) {
                const item = value[key];
                if (key.startsWith('@')) {
                    if (item && typeof item === 'object') output += key + ' {' + cssText(item) + '}';
                    else output += key + ' ' + String(item) + ';';
                    continue;
                }
                if (item && typeof item === 'object') {
                    output += key + ' {' + cssText(item) + '}';
                } else if (isCssProperty(key)) {
                    declarations += cssPropertyName(key) + ': ' + String(item) + ';';
                } else {
                    output += key + ' {' + String(item == null ? '' : item) + '}';
                }
            }
            return output + declarations;
        }

        /* ---------- Парсер CSS для scoped-стилей ---------- */
        function findClosing(text, open, opener, closer) {
            let depth = 0;
            let quote = null;
            for (let i = open; i < text.length; i++) {
                const ch = text[i];
                if (quote) {
                    if (ch === '\\') i++;
                    else if (ch === quote) quote = null;
                    continue;
                }
                if (ch === '"' || ch === "'") { quote = ch; continue; }
                if (ch === '/' && text[i + 1] === '*') {
                    const end = text.indexOf('*/', i + 2);
                    if (end < 0) return text.length - 1;
                    i = end + 1;
                    continue;
                }
                if (ch === opener) depth++;
                else if (ch === closer) {
                    depth--;
                    if (depth === 0) return i;
                }
            }
            return text.length - 1;
        }
        function splitTopLevel(text, separator) {
            const parts = [];
            let start = 0;
            let depth = 0;
            let quote = null;
            for (let i = 0; i < text.length; i++) {
                const ch = text[i];
                if (quote) {
                    if (ch === '\\') i++;
                    else if (ch === quote) quote = null;
                    continue;
                }
                if (ch === '"' || ch === "'") { quote = ch; continue; }
                if (ch === '(' || ch === '[' || ch === '{') depth++;
                else if (ch === ')' || ch === ']' || ch === '}') depth--;
                else if (ch === separator && depth === 0) {
                    parts.push(text.slice(start, i));
                    start = i + 1;
                }
            }
            parts.push(text.slice(start));
            return parts;
        }
        function scopeSelector(selector, attr) {
            let value = String(selector).trim();
            if (!value) return value;
            if (value.startsWith('@')) return value;
            const globalMatch = value.match(/^:global\((.*)\)$/s);
            if (globalMatch) return globalMatch[1].trim();
            if (value.includes(':global(')) {
                value = value.replace(/:global\((.*?)\)/g, '$1');
            }
            if (!attr || value.includes('[' + attr + ']')) return value;
            let depth = 0;
            let quote = null;
            let compoundStart = 0;
            for (let i = 0; i < value.length; i++) {
                const ch = value[i];
                if (quote) {
                    if (ch === '\\') i++;
                    else if (ch === quote) quote = null;
                    continue;
                }
                if (ch === '"' || ch === "'") { quote = ch; continue; }
                if (ch === '(' || ch === '[') depth++;
                else if (ch === ')' || ch === ']') depth--;
                else if (depth === 0 && (ch === ' ' || ch === '>' || ch === '+' || ch === '~')) {
                    compoundStart = i + 1;
                }
            }
            const prefix = value.slice(0, compoundStart);
            let compound = value.slice(compoundStart);
            let pseudo = -1;
            depth = 0;
            quote = null;
            for (let i = 0; i < compound.length; i++) {
                const ch = compound[i];
                if (quote) {
                    if (ch === '\\') i++;
                    else if (ch === quote) quote = null;
                    continue;
                }
                if (ch === '"' || ch === "'") { quote = ch; continue; }
                if (ch === '(' || ch === '[') depth++;
                else if (ch === ')' || ch === ']') depth--;
                else if (depth === 0 && ch === ':' && compound[i + 1] === ':') { pseudo = i; break; }
            }
            const elementPseudo = /:(?:before|after|first-line|first-letter|selection|placeholder|marker|backdrop|file-selector-button)\b/i.exec(compound);
            if (pseudo < 0 && elementPseudo) pseudo = elementPseudo.index;
            if (pseudo >= 0) compound = compound.slice(0, pseudo) + '[' + attr + ']' + compound.slice(pseudo);
            else compound += '[' + attr + ']';
            return (prefix + compound).trim();
        }
        function scopeCss(input, attr) {
            const text = String(input || '');
            let output = '';
            let i = 0;
            while (i < text.length) {
                const start = i;
                while (i < text.length && /\s/.test(text[i])) i++;
                if (i >= text.length) { output += text.slice(start); break; }
                output += text.slice(start, i);
                if (text[i] === '/' && text[i + 1] === '*') {
                    const end = text.indexOf('*/', i + 2);
                    if (end < 0) { output += text.slice(i); break; }
                    output += text.slice(i, end + 2);
                    i = end + 2;
                    continue;
                }
                if (text[i] === '@') {
                    let brace = -1;
                    let semicolon = -1;
                    let depth = 0;
                    let quote = null;
                    for (let j = i; j < text.length; j++) {
                        const ch = text[j];
                        if (quote) {
                            if (ch === '\\') j++;
                            else if (ch === quote) quote = null;
                            continue;
                        }
                        if (ch === '"' || ch === "'") { quote = ch; continue; }
                        if (ch === '(') depth++;
                        else if (ch === ')') depth--;
                        else if (depth === 0 && ch === '{') { brace = j; break; }
                        else if (depth === 0 && ch === ';') { semicolon = j; break; }
                    }
                    if (semicolon >= 0 && (brace < 0 || semicolon < brace)) {
                        output += text.slice(i, semicolon + 1);
                        i = semicolon + 1;
                        continue;
                    }
                    if (brace < 0) { output += text.slice(i); break; }
                    const close = findClosing(text, brace, '{', '}');
                    const prelude = text.slice(i, brace).trim();
                    const inner = text.slice(brace + 1, close);
                    const name = (/^@([\w-]+)/.exec(prelude) || [])[1] || '';
                    const recursive = /^(media|supports|layer|container|document|starting-style|scope)$/i.test(name);
                    output += prelude + '{' + (recursive ? scopeCss(inner, attr) : inner) + '}';
                    i = close + 1;
                    continue;
                }
                let brace = -1;
                let depth = 0;
                let quote = null;
                for (let j = i; j < text.length; j++) {
                    const ch = text[j];
                    if (quote) {
                        if (ch === '\\') j++;
                        else if (ch === quote) quote = null;
                        continue;
                    }
                    if (ch === '"' || ch === "'") { quote = ch; continue; }
                    if (ch === '(' || ch === '[') depth++;
                    else if (ch === ')' || ch === ']') depth--;
                    else if (depth === 0 && ch === '{') { brace = j; break; }
                    else if (depth === 0 && ch === ';') break;
                }
                if (brace < 0) { output += text.slice(i); break; }
                const close = findClosing(text, brace, '{', '}');
                const selector = text.slice(i, brace).trim();
                const body = text.slice(brace + 1, close);
                const scoped = splitTopLevel(selector, ',').map(part => scopeSelector(part, attr)).join(', ');
                output += scoped + '{' + body + '}';
                i = close + 1;
            }
            return output;
        }

        /* ---------- Подключение CSS ---------- */
        function inject(input, options) {
            options = options || {};
            if (typeof options === 'string') options = { id: options };
            const scope = options.scope;
            const format = function (rawCss) {
                let css = rawCss;
                if (scope) {
                    const attr = typeof scope === 'string' ? scope : ('data-pulse-scope-' + scope);
                    css = scopeCss(css, attr);
                }
                if (options.media) css = '@media ' + options.media + ' {' + css + '}';
                if (options.supports) css = '@supports ' + options.supports + ' {' + css + '}';
                if (options.layer) css = '@layer ' + options.layer + ' {' + css + '}';
                return css;
            };
            const raw = cssText(input);
            const css = format(raw);
            const key = String(options.key || options.id || ('style-' + hashString(css)));
            let record = registry.get(key);
            if (record) {
                if (options.nonce || defaultNonce) {
                    if (record.element) record.element.setAttribute('nonce', options.nonce || defaultNonce);
                }
                if (record.css === css) return record;
                record.raw = raw;
                record.css = css;
                if (record.element) record.element.textContent = css;
                return record;
            }
            let element = null;
            if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
                element = document.createElement('style');
                element.setAttribute('data-pulse-style', key);
                if (options.nonce || defaultNonce) element.setAttribute('nonce', options.nonce || defaultNonce);
                element.textContent = css;
                const target = options.container || headNode();
                if (target && typeof target.appendChild === 'function') target.appendChild(element);
            }
            record = {
                key,
                id: key,
                raw,
                css,
                element,
                scope: scope || null,
                update(next) {
                    this.raw = cssText(next);
                    this.css = format(this.raw);
                    if (this.element) this.element.textContent = this.css;
                    return this;
                },
                remove() { styles.remove(key); }
            };
            registry.set(key, record);
            return record;
        }
        function remove(id) {
            const key = id && id.key ? id.key : String(id);
            const record = registry.get(key);
            if (!record) return false;
            if (record.element && record.element.parentNode) record.element.parentNode.removeChild(record.element);
            registry.delete(key);
            return true;
        }
        function clear() {
            for (const key of [...registry.keys()]) remove(key);
            processedUtilities.clear();
            return styles;
        }
        function setNonce(value) {
            defaultNonce = value == null || value === '' ? null : String(value);
            for (const record of registry.values()) {
                if (!record.element || typeof record.element.setAttribute !== 'function') continue;
                if (defaultNonce) record.element.setAttribute('nonce', defaultNonce);
                else record.element.removeAttribute('nonce');
            }
            return styles;
        }
        function href(url, options) {
            options = options || {};
            const key = String(options.key || options.id || ('href-' + url));
            let record = registry.get(key);
            if (record) return record;
            let element = null;
            if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
                element = document.createElement('link');
                element.setAttribute('rel', 'stylesheet');
                element.setAttribute('href', url);
                element.setAttribute('data-pulse-style', key);
                if (options.nonce || defaultNonce) element.setAttribute('nonce', options.nonce || defaultNonce);
                if (options.media) element.setAttribute('media', options.media);
                if (options.crossorigin) element.setAttribute('crossorigin', options.crossorigin);
                const target = options.container || headNode();
                if (target && typeof target.appendChild === 'function') target.appendChild(element);
            }
            record = {
                key,
                id: key,
                href: url,
                element,
                remove() { styles.remove(key); }
            };
            registry.set(key, record);
            return record;
        }

        /* ---------- Utility-библиотеки (Pulsar/Tailwind-подобные) ---------- */
        function use(plugin, options) {
            if (!plugin) return styles;
            let api = plugin;
            if (!api.apply && !api.css && api.default && (api.default.apply || api.default.css)) {
                api = api.default;
            }
            if (api && (typeof api.apply === 'function' || typeof api.css === 'function')) {
                library = api;
            }
            if (options && library && typeof library.configure === 'function' &&
                (options.vars || options.rules || options.extend !== undefined || options.replace !== undefined)) {
                library.configure({
                    vars: options.vars,
                    rules: options.rules,
                    extend: options.extend,
                    replace: options.replace
                });
            }
            if (options && options.utilities) enableUtilities(options.utilities === true ? {} : options.utilities);
            return styles;
        }
        function requireLibrary() {
            if (library) return library;
            const host = globalObject();
            if (host && host.Pulsar) {
                library = host.Pulsar;
                return library;
            }
            if (typeof require === 'function') {
                try { library = require('./pulsar.js'); } catch (_) { /* optional */ }
            }
            return library;
        }
        function apply(input, bracesOrOptions) {
            const lib = requireLibrary();
            if (!lib || typeof lib.apply !== 'function') {
                warnOnce('styles:no-library',
                    'styles.apply(): подключите pulsar.js или вызовите styles.use(library)');
                return '';
            }
            if (bracesOrOptions && typeof bracesOrOptions === 'object') {
                return lib.apply(input, Object.assign({}, bracesOrOptions, {
                    braces: bracesOrOptions.braces === undefined ? false : bracesOrOptions.braces
                }));
            }
            return lib.apply(input, bracesOrOptions === undefined ? false : bracesOrOptions);
        }
        function utilityCss(input) {
            const text = apply(input, false);
            return text ? text : '';
        }
        function utilityClass(input, options) {
            options = options || {};
            const declarations = utilityCss(input);
            if (!declarations) return '';
            const prefix = options.prefix || 'pulse-u-';
            const className = typeof options.className === 'string'
                ? options.className
                : prefix + hashString(input);
            inject('.' + escapeSelector(className) + ' {' + declarations + '}', {
                key: options.key || ('utility:' + className),
                layer: options.layer,
                media: options.media,
                container: options.container
            });
            return className;
        }
        function scan(root) {
            if (!root || typeof root.querySelectorAll !== 'function') return 0;
            if (!requireLibrary()) return 0;
            const nodes = [];
            if (root.nodeType === 1) nodes.push(root);
            for (const element of root.querySelectorAll('*')) nodes.push(element);
            let count = 0;
            for (const element of nodes) {
                const value = element.getAttribute && element.getAttribute('class');
                if (!value) continue;
                for (const token of value.split(/\s+/)) {
                    if (!token || processedUtilities.has(token)) continue;
                    const declarations = utilityCss(token);
                    if (!declarations || declarations.indexOf(':') < 0) continue;
                    inject('.' + escapeSelector(token) + ' {' + declarations + '}', {
                        key: 'utility:' + token,
                        id: 'utility:' + token
                    });
                    processedUtilities.add(token);
                    count++;
                }
            }
            return count;
        }
        function enableUtilities(options) {
            options = options || {};
            if (utilityWatcher) return utilityWatcher;
            const root = options.root || (typeof document !== 'undefined' ? document.documentElement : null);
            if (!root) return { stop() {}, scan() { return 0; } };
            if (options.scan !== false) scan(root);
            let observer = null;
            if (options.observe !== false && typeof MutationObserver !== 'undefined') {
                observer = new MutationObserver(mutations => {
                    for (const mutation of mutations) {
                        if (mutation.type === 'attributes') scan(mutation.target);
                        else for (const node of mutation.addedNodes || []) scan(node);
                    }
                });
                observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
            }
            utilityWatcher = {
                scan() { return scan(root); },
                stop() {
                    if (observer) observer.disconnect();
                    if (utilityWatcher) utilityWatcher = null;
                }
            };
            return utilityWatcher;
        }

        const api = {
            get library() { return requireLibrary(); },
            get sheets() { return registry; },
            get nonce() { return defaultNonce; },
            setNonce,
            use,
            inject,
            remove,
            clear,
            get: id => registry.get(String(id)),
            list: () => [...registry.values()],
            css: cssText,
            scopeCss,
            scopeSelector,
            scope(input, scopeValue) {
                const attr = typeof scopeValue === 'string'
                    ? (scopeValue.startsWith('data-') ? scopeValue : 'data-pulse-scope-' + scopeValue)
                    : ('data-pulse-scope-' + scopeValue);
                return scopeCss(cssText(input), attr);
            },
            href,
            apply,
            utilityCss,
            utilityClass,
            utility: utilityClass,
            scan,
            enableUtilities,
            escapeSelector
        };

        /* Pulsar подключается автоматически, если он уже загружен или доступен require(). */
        const initialLibrary = requireLibrary();
        if (initialLibrary) library = initialLibrary;
        return api;
    })();

    function cssText(value) {
        return styles.css(value);
    }

    function styleSourceValue(value, proxy) {
        try {
            return typeof value === 'function' ? value.call(proxy, proxy) : value;
        } catch (err) {
            reportError(err, '$style', currentOwner || null);
            return '';
        }
    }

    function collectComponentStyleSources(def) {
        const sources = [];
        const push = (value, global) => {
            if (value == null || value === false || value === '') return;
            if (Array.isArray(value)) {
                for (const item of value) push(item, global);
                return;
            }
            sources.push({ value, global: !!global });
        };
        push(def.$style, false);
        push(def.$styleScoped, false);
        push(def.$globalStyle, true);
        push(def.$styleGlobal, true);
        if (def.$styles && typeof def.$styles === 'object'
            && (Object.prototype.hasOwnProperty.call(def.$styles, 'scoped')
                || Object.prototype.hasOwnProperty.call(def.$styles, 'global')
                || Object.prototype.hasOwnProperty.call(def.$styles, 'media')
                || Object.prototype.hasOwnProperty.call(def.$styles, 'layer'))) {
            push(def.$styles.scoped, false);
            push(def.$styles.global, true);
        } else {
            push(def.$styles, false);
        }
        return sources;
    }

    function markComponentScope(root, attr) {
        if (!root || root.nodeType !== 1 && root.nodeType !== 11) return;
        if (root.nodeType === 1) {
            root.setAttribute(attr, '');
            if (root.content && root.content.nodeType === 11) markComponentScope(root.content, attr);
        }
        for (const child of root.childNodes || []) markComponentScope(child, attr);
    }

    function applyComponentStyles(instance, entry, bag) {
        const def = instance.def || {};
        const sources = collectComponentStyleSources(def);
        if (!sources.length) return null;
        const dynamic = sources.some(source => typeof source.value === 'function');
        if (!dynamic && entry.styleId) {
            // Статические стили уже были вставлены для этого entry.
            if (entry.styleApplied) return { attr: 'data-pulse-scope-' + entry.styleId };
        }
        if (!dynamic && !entry.styleId) entry.styleId = ++styleUid;
        const scopeId = dynamic ? ++styleUid : entry.styleId;
        const attr = 'data-pulse-scope-' + scopeId;
        const keyBase = 'component:' + entry.tag + ':' + scopeId +
            (def.$styleKey ? ':' + def.$styleKey : '');
        const options = def.$styles && typeof def.$styles === 'object' ? def.$styles : {};
        let records = [];
        const render = () => {
            for (const record of records) styles.remove(record.key);
            records = [];
            const scopedParts = [];
            const globalParts = [];
            for (const source of sources) {
                const value = styleSourceValue(source.value, instance.proxy);
                const text = cssText(value);
                if (!text) continue;
                if (source.global) globalParts.push(text);
                else scopedParts.push(text);
            }
            if (scopedParts.length) {
                const record = styles.inject(scopedParts.join('\n'), {
                    key: dynamic ? keyBase + ':scoped:' + instance.instanceUid : keyBase + ':scoped',
                    scope: scopeId,
                    layer: options.layer,
                    media: options.media,
                    supports: options.supports,
                    nonce: options.nonce,
                    container: options.container
                });
                records.push(record);
            }
            if (globalParts.length) {
                const record = styles.inject(globalParts.join('\n'), {
                    key: dynamic ? keyBase + ':global:' + instance.instanceUid : keyBase + ':global',
                    layer: options.layer,
                    media: options.media,
                    supports: options.supports,
                    nonce: options.nonce,
                    container: options.container
                });
                records.push(record);
            }
        };
        instance.instanceUid = instance.instanceUid || (++styleUid);
        if (dynamic) {
            effect(render, bag, { owner: instance, label: '$style ' + (def.$name || entry.tag) });
            bag.push(function () {
                for (const record of records) styles.remove(record.key);
                records = [];
            });
        } else {
            render();
            entry.styleApplied = true;
        }
        return { attr, scopeId };
    }

    /* =====================================================================
       ДОСТУПНОСТЬ (a11y)
       =====================================================================
       focus trap/restore, aria-live-анонсер, modal-helpers,
       prefers-reduced-motion. Роутер использует этот модуль для
       управления фокусом и анонсов навигации.
       ===================================================================== */
    const a11y = (function () {
        const FOCUSABLE_TAGS = new Set([
            'a', 'area', 'button', 'input', 'select', 'textarea', 'iframe',
            'object', 'embed', 'summary', 'audio', 'video'
        ]);
        const liveRegions = Object.create(null);
        const liveTimers = Object.create(null);
        let scrollLocks = 0;
        let scrollState = null;

        function doc() {
            return typeof document !== 'undefined' ? document : null;
        }
        function activeElement() {
            const d = doc();
            return d ? d.activeElement : null;
        }
        function isVisible(element) {
            if (!element || element.nodeType !== 1) return false;
            if (element.hasAttribute('hidden')) return false;
            if (element.getAttribute('aria-hidden') === 'true') return false;
            const style = element.style || {};
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            if (typeof element.getClientRects === 'function') {
                try { if (element.getClientRects().length === 0) return false; } catch (_) { /* ignore */ }
            }
            return true;
        }
        function isDisabled(element) {
            if (element.hasAttribute('disabled')) return true;
            if (element.getAttribute('aria-disabled') === 'true') return true;
            if (element.hasAttribute('inert')) return true;
            return false;
        }
        function isElementFocusable(element) {
            if (!element || element.nodeType !== 1) return false;
            if (isDisabled(element) || !isVisible(element)) return false;
            if (element.hasAttribute('tabindex')) {
                const value = Number(element.getAttribute('tabindex'));
                return !Number.isNaN(value) && value >= 0;
            }
            const tag = String(element.localName || element.tagName || '').toLowerCase();
            if (!FOCUSABLE_TAGS.has(tag)) {
                if (element.hasAttribute('contenteditable')) return true;
                return false;
            }
            if (tag === 'a' || tag === 'area') return element.hasAttribute('href');
            if (tag === 'input') return (element.getAttribute('type') || '').toLowerCase() !== 'hidden';
            if (tag === 'summary') {
                const parent = element.parentNode;
                return !parent || String(parent.localName || '').toLowerCase() !== 'details'
                    ? true
                    : true;
            }
            return true;
        }
        function getFocusable(container, options) {
            options = options || {};
            const root = typeof container === 'string'
                ? (doc() && doc().querySelector(container))
                : container;
            if (!root) return [];
            const elements = [];
            if (options.includeRoot && isElementFocusable(root)) elements.push(root);
            if (typeof root.querySelectorAll === 'function') {
                for (const element of root.querySelectorAll('*')) {
                    if (isElementFocusable(element)) elements.push(element);
                }
            }
            if (options.tabindexSort !== false) {
                const indexed = [];
                const rest = [];
                for (const element of elements) {
                    const raw = element.getAttribute('tabindex');
                    if (raw != null && Number(raw) > 0) indexed.push({ element, index: Number(raw) });
                    else rest.push(element);
                }
                indexed.sort((a, b) => a.index - b.index);
                return indexed.map(item => item.element).concat(rest);
            }
            return elements;
        }
        function focusElement(target, options) {
            options = options || {};
            const d = doc();
            let element = target;
            if (typeof target === 'string') element = d && d.querySelector(target);
            if (!element || element.nodeType !== 1) return false;
            if (!isElementFocusable(element)) {
                if (options.tabindex === false) return false;
                if (!element.hasAttribute('tabindex')) {
                    element.setAttribute('tabindex', '-1');
                    if (options.keepTabindex !== true) {
                        const remove = function () { element.removeAttribute('tabindex'); };
                        if (typeof element.addEventListener === 'function') {
                            element.addEventListener('blur', remove, { once: true });
                        } else {
                            setTimeout(remove, 0);
                        }
                    }
                }
            }
            if (options.scroll !== false && typeof element.scrollIntoView === 'function') {
                try {
                    element.scrollIntoView({
                        block: options.block || 'center',
                        inline: options.inline || 'nearest',
                        behavior: options.behavior || (prefersReducedMotion() ? 'auto' : 'smooth')
                    });
                } catch (_) {
                    try { element.scrollIntoView(); } catch (__) { /* ignore */ }
                }
            }
            try {
                element.focus(options.preventScroll ? { preventScroll: true } : undefined);
            } catch (_) {
                try { element.focus(); } catch (__) { return false; }
            }
            return activeElement() === element || !d;
        }
        function focusFirst(container, options) {
            const focusable = getFocusable(container, options);
            return focusElement(focusable[0], Object.assign({ scroll: false }, options));
        }
        function saveFocus() {
            const previous = activeElement();
            return function restore() {
                if (!previous || previous === activeElement()) return false;
                if (previous.isConnected === false) return false;
                return focusElement(previous, { scroll: false, keepTabindex: true });
            };
        }
        function restoreFocus(target) {
            if (target && target.nodeType === 1) return focusElement(target, { scroll: false });
            const d = doc();
            return focusElement(d && d.body, { scroll: false, tabindex: false });
        }

        /* ---------- Focus trap ---------- */
        function createFocusTrap(container, options) {
            options = options || {};
            const target = typeof container === 'string'
                ? (doc() && doc().querySelector(container))
                : container;
            if (!target) {
                warnNow('focusTrap: контейнер не найден');
                return function () {};
            }
            let active = false;
            let release = null;
            const restore = options.returnFocus === false ? null : saveFocus();
            const documentObject = doc();

            function onKeydown(event) {
                if (!active) return;
                if (event.key === 'Escape' || event.key === 'Esc') {
                    if (options.escapeDeactivates !== false) {
                        event.preventDefault();
                        if (typeof options.onEscape === 'function') {
                            try { options.onEscape(event, deactivate); } catch (err) { reportError(err, 'focusTrap.onEscape', null); }
                        } else {
                            deactivate();
                        }
                    }
                    return;
                }
                if (event.key !== 'Tab' && event.keyCode !== 9) return;
                const focusable = getFocusable(target, { includeRoot: true });
                if (!focusable.length) {
                    event.preventDefault();
                    focusElement(target, { scroll: false, keepTabindex: true });
                    return;
                }
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                const current = activeElement();
                if (event.shiftKey) {
                    if (current === first || !target.contains(current)) {
                        event.preventDefault();
                        focusElement(last, { scroll: false });
                    }
                } else if (current === last || !target.contains(current)) {
                    event.preventDefault();
                    focusElement(first, { scroll: false });
                }
            }
            function onFocusIn(event) {
                if (!active || options.guard === false) return;
                if (!target.contains(event.target)) {
                    const focusable = getFocusable(target, { includeRoot: true });
                    if (focusable.length) focusElement(focusable[0], { scroll: false });
                }
            }
            function onPointerDown(event) {
                if (!active || options.clickOutsideDeactivates === true) {
                    if (active && options.clickOutsideDeactivates === true && !target.contains(event.target)) {
                        deactivate();
                    }
                    return;
                }
                if (options.allowOutsideClick === true) return;
                if (!target.contains(event.target)) {
                    event.preventDefault();
                    focusFirst(target);
                }
            }
            function activate() {
                if (active) return trap;
                active = true;
                target.setAttribute('data-pulse-focus-trap', '');
                if (typeof target.addEventListener === 'function') {
                    target.addEventListener('keydown', onKeydown, true);
                    target.addEventListener('focusin', onFocusIn, true);
                    target.addEventListener('pointerdown', onPointerDown, true);
                }
                if (documentObject && documentObject !== target && typeof documentObject.addEventListener === 'function') {
                    documentObject.addEventListener('keydown', onKeydown, true);
                }
                if (options.initialFocus !== false) {
                    let initial = options.initialFocus;
                    if (typeof initial === 'string') initial = target.querySelector(initial);
                    if (initial && initial.nodeType === 1) focusElement(initial, { scroll: false });
                    else if (!focusFirst(target, { includeRoot: true })) {
                        focusElement(target, { scroll: false, keepTabindex: true });
                    }
                }
                return trap;
            }
            function deactivate(reason) {
                if (!active) return;
                active = false;
                target.removeAttribute('data-pulse-focus-trap');
                if (typeof target.removeEventListener === 'function') {
                    target.removeEventListener('keydown', onKeydown, true);
                    target.removeEventListener('focusin', onFocusIn, true);
                    target.removeEventListener('pointerdown', onPointerDown, true);
                }
                if (documentObject && typeof documentObject.removeEventListener === 'function') {
                    documentObject.removeEventListener('keydown', onKeydown, true);
                }
                if (restore) restore();
                if (typeof options.onDeactivate === 'function') {
                    try { options.onDeactivate(reason); } catch (err) { reportError(err, 'focusTrap.onDeactivate', null); }
                }
            }
            const trap = function releaseTrap() { deactivate(); };
            trap.activate = activate;
            trap.deactivate = deactivate;
            trap.release = deactivate;
            trap.destroy = deactivate;
            trap.element = target;
            Object.defineProperty(trap, 'active', { get() { return active; } });
            if (options.active !== false) activate();
            return trap;
        }

        /* ---------- aria-live ---------- */
        function ensureLiveRegion(politeness, container) {
            const d = doc();
            if (!d) return null;
            const kind = politeness === 'assertive' ? 'assertive' : 'polite';
            if (liveRegions[kind] && liveRegions[kind].isConnected !== false) return liveRegions[kind];
            const element = d.createElement('div');
            element.setAttribute('id', 'pulse-live-' + kind);
            element.setAttribute('data-pulse-live', kind);
            element.setAttribute('role', kind === 'assertive' ? 'alert' : 'status');
            element.setAttribute('aria-live', kind);
            element.setAttribute('aria-atomic', 'true');
            const style = element.style;
            if (style) {
                style.position = 'absolute';
                style.width = '1px';
                style.height = '1px';
                style.padding = '0';
                style.margin = '-1px';
                style.overflow = 'hidden';
                style.clip = 'rect(0, 0, 0, 0)';
                style.whiteSpace = 'nowrap';
                style.border = '0';
            }
            const host = container || (d.body || d.documentElement);
            if (host && typeof host.appendChild === 'function') host.appendChild(element);
            liveRegions[kind] = element;
            return element;
        }
        function clearAnnouncements(politeness) {
            const kinds = politeness ? [politeness] : Object.keys(liveRegions);
            for (const kind of kinds) {
                const region = liveRegions[kind];
                if (!region) continue;
                if (liveTimers[kind]) { clearTimeout(liveTimers[kind]); liveTimers[kind] = null; }
                region.textContent = '';
            }
            return a11y;
        }
        function announce(message, options) {
            if (message == null) return null;
            if (typeof options === 'string') options = { politeness: options };
            options = options || {};
            const text = String(message);
            const region = ensureLiveRegion(options.politeness, options.container);
            if (!region) return null;
            const kind = options.politeness === 'assertive' ? 'assertive' : 'polite';
            if (liveTimers[kind]) { clearTimeout(liveTimers[kind]); liveTimers[kind] = null; }
            if (region.textContent === text) {
                region.textContent = '';
                if (typeof setTimeout === 'function') {
                    liveTimers[kind] = setTimeout(function () {
                        region.textContent = text;
                        liveTimers[kind] = null;
                    }, 20);
                } else {
                    region.textContent = text;
                }
            } else {
                region.textContent = text;
            }
            if (options.timeout !== 0) {
                const timeout = options.timeout == null ? 7000 : Number(options.timeout);
                if (timeout > 0) {
                    liveTimers[kind] = setTimeout(function () {
                        region.textContent = '';
                        liveTimers[kind] = null;
                    }, timeout);
                }
            }
            return region;
        }

        /* ---------- Модальные окна ---------- */
        function lockScroll() {
            const d = doc();
            if (!d || !d.body) return function () {};
            scrollLocks++;
            if (scrollLocks === 1) {
                scrollState = {
                    overflow: d.body.style.overflow,
                    paddingRight: d.body.style.paddingRight
                };
                d.body.style.overflow = 'hidden';
                if (typeof window !== 'undefined' && window.innerWidth && d.documentElement) {
                    const gap = window.innerWidth - (d.documentElement.clientWidth || window.innerWidth);
                    if (gap > 0) d.body.style.paddingRight = gap + 'px';
                }
            }
            let released = false;
            return function unlock() {
                if (released) return;
                released = true;
                scrollLocks = Math.max(0, scrollLocks - 1);
                if (scrollLocks === 0 && scrollState) {
                    d.body.style.overflow = scrollState.overflow || '';
                    d.body.style.paddingRight = scrollState.paddingRight || '';
                    scrollState = null;
                }
            };
        }
        function hideOthers(element) {
            if (!element || !element.parentNode) return function () {};
            const hidden = [];
            let current = element;
            while (current && current.parentNode && current.nodeType === 1) {
                const parent = current.parentNode;
                for (const sibling of parent.childNodes || []) {
                    if (sibling === current || sibling.nodeType !== 1) continue;
                    hidden.push({
                        element: sibling,
                        ariaHidden: sibling.getAttribute('aria-hidden'),
                        inert: sibling.hasAttribute('inert')
                    });
                    sibling.setAttribute('aria-hidden', 'true');
                    if ('inert' in sibling) sibling.inert = true;
                    else sibling.setAttribute('inert', '');
                }
                current = parent;
                if (current === doc().body || current === doc().documentElement) break;
            }
            return function restoreHidden() {
                for (const item of hidden) {
                    if (item.ariaHidden == null) item.element.removeAttribute('aria-hidden');
                    else item.element.setAttribute('aria-hidden', item.ariaHidden);
                    if (!item.inert) item.element.removeAttribute('inert');
                }
            };
        }
        function createModal(target, options) {
            options = options || {};
            const element = typeof target === 'string'
                ? (doc() && doc().querySelector(target))
                : (typeof target === 'function' ? target() : target);
            if (!element) {
                warnNow('modal: элемент не найден');
                return null;
            }
            let open = false;
            let trap = null;
            let restoreHidden = null;
            let unlockScroll = null;
            let restore = null;
            let previousRole = element.getAttribute('role');
            let previousModal = element.getAttribute('aria-modal');
            let previousLabelledBy = element.getAttribute('aria-labelledby');
            let previousDescribedBy = element.getAttribute('aria-describedby');
            let previousLabel = element.getAttribute('aria-label');
            const wasHidden = element.hasAttribute('hidden');

            function onBackdrop(event) {
                if (options.closeOnBackdrop !== false && event.target === element) close('backdrop');
            }
            function openModal() {
                if (open) return controller;
                open = true;
                element.removeAttribute('hidden');
                if (!previousRole || options.forceRole !== false) element.setAttribute('role', options.role || 'dialog');
                if (options.ariaModal !== false) element.setAttribute('aria-modal', 'true');
                if (options.labelledBy) element.setAttribute('aria-labelledby', options.labelledBy);
                if (options.describedBy) element.setAttribute('aria-describedby', options.describedBy);
                element.setAttribute('data-pulse-modal-open', '');
                restore = options.restoreFocus === false ? null : saveFocus();
                if (options.hideBackground !== false) restoreHidden = hideOthers(element);
                if (options.lockScroll !== false) unlockScroll = lockScroll();
                if (options.closeOnBackdrop !== false && typeof element.addEventListener === 'function') {
                    element.addEventListener('click', onBackdrop);
                }
                trap = createFocusTrap(element, {
                    initialFocus: options.initialFocus,
                    returnFocus: false,
                    escapeDeactivates: options.closeOnEscape !== false,
                    onEscape: function (event) {
                        if (typeof options.onEscape === 'function' && options.onEscape(event) === false) return;
                        close('escape');
                    },
                    clickOutsideDeactivates: false,
                    allowOutsideClick: true,
                    guard: options.guardFocus === true
                });
                if (options.labelledBy == null && options.label) {
                    element.setAttribute('aria-label', options.label);
                }
                if (typeof options.onOpen === 'function') {
                    try { options.onOpen(controller); } catch (err) { reportError(err, 'modal.onOpen', null); }
                }
                return controller;
            }
            function close(reason) {
                if (!open) return controller;
                open = false;
                if (trap) { trap.deactivate(reason); trap = null; }
                element.removeAttribute('data-pulse-modal-open');
                if (typeof element.removeEventListener === 'function') element.removeEventListener('click', onBackdrop);
                if (restoreHidden) { restoreHidden(); restoreHidden = null; }
                if (unlockScroll) { unlockScroll(); unlockScroll = null; }
                if (previousRole == null) element.removeAttribute('role');
                else element.setAttribute('role', previousRole);
                if (previousModal == null) element.removeAttribute('aria-modal');
                else element.setAttribute('aria-modal', previousModal);
                if (previousLabelledBy == null) element.removeAttribute('aria-labelledby');
                else element.setAttribute('aria-labelledby', previousLabelledBy);
                if (previousDescribedBy == null) element.removeAttribute('aria-describedby');
                else element.setAttribute('aria-describedby', previousDescribedBy);
                if (previousLabel == null) element.removeAttribute('aria-label');
                else element.setAttribute('aria-label', previousLabel);
                if (wasHidden) element.setAttribute('hidden', '');
                if (options.restoreFocus !== false) {
                    if (restore) restore();
                    else restoreFocus(options.returnFocus);
                }
                restore = null;
                if (typeof options.onClose === 'function') {
                    try { options.onClose(reason, controller); } catch (err) { reportError(err, 'modal.onClose', null); }
                }
                return controller;
            }
            const controller = {
                element,
                get isOpen() { return open; },
                open: openModal,
                close,
                toggle() { return open ? close('toggle') : openModal(); },
                destroy() { close('destroy'); return controller; }
            };
            if (options.open !== false) openModal();
            return controller;
        }

        /* ---------- prefers-reduced-motion ---------- */
        let motionQuery;
        let motionQueried = false;
        function reducedMotionQuery() {
            if (motionQueried) return motionQuery;
            motionQueried = true;
            if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
            try { motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch (_) { motionQuery = null; }
            return motionQuery;
        }
        function prefersReducedMotion() {
            const query = reducedMotionQuery();
            return !!(query && query.matches);
        }
        function onReducedMotionChange(handler, options) {
            options = options || {};
            const query = reducedMotionQuery();
            if (typeof handler !== 'function') return function () {};
            if (!query) {
                if (options.immediate) handler(false);
                return function () {};
            }
            const listener = function (event) { handler(!!event.matches); };
            if (options.immediate) handler(!!query.matches);
            if (typeof query.addEventListener === 'function') {
                query.addEventListener('change', listener);
                return function () { query.removeEventListener('change', listener); };
            }
            if (typeof query.addListener === 'function') {
                query.addListener(listener);
                return function () { query.removeListener(listener); };
            }
            return function () {};
        }
        function motionSafe(fn, fallback) {
            if (prefersReducedMotion()) {
                if (typeof fallback === 'function') return fallback();
                return undefined;
            }
            return typeof fn === 'function' ? fn() : undefined;
        }

        const api = {
            isFocusable: isElementFocusable,
            isVisible,
            getFocusable,
            focusElement,
            focusFirst,
            saveFocus,
            restoreFocus,
            createFocusTrap,
            focusTrap: createFocusTrap,
            trapFocus: createFocusTrap,
            announce,
            clearAnnouncements,
            ensureLiveRegion,
            get liveRegions() { return liveRegions; },
            hideOthers,
            lockScroll,
            createModal,
            modal: createModal,
            prefersReducedMotion,
            onReducedMotionChange,
            motionSafe,
            get prefersReducedMotionQuery() { return reducedMotionQuery(); }
        };
        return api;
    })();

    /* =====================================================================
       РОУТЕР
       =====================================================================
       history/hash/memory, вложенные маршруты, params/query, named routes,
       beforeEach/beforeEnter/afterEach, redirect, 404, lazy-компоненты,
       scroll restoration, focus management + aria-live (a11y).
       ===================================================================== */
    const NavigationFailureType = Object.freeze({
        aborted: 4,
        cancelled: 8,
        duplicated: 16,
        redirected: 32,
        error: 64
    });
    let routeUid = 0;
    let routerUid = 0;

    function escapeRegExp(value) {
        return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    function toNonCapturing(pattern) {
        return String(pattern).replace(/(^|[^\\])\((?!\?)/g, '$1(?:');
    }
    function safeDecode(value) {
        if (value == null) return value;
        try { return decodeURIComponent(value); } catch (_) { return value; }
    }
    function normalizePath(path) {
        let value = String(path == null ? '/' : path);
        if (!value) value = '/';
        if (value[0] !== '/') value = '/' + value;
        value = value.replace(/\/+/g, '/');
        if (value.length > 1) value = value.replace(/\/+$/, '');
        return value || '/';
    }
    function normalizeHash(hash) {
        if (!hash) return '';
        const value = String(hash);
        return value[0] === '#' ? value : '#' + value;
    }
    function joinRoutePath(parent, child) {
        const rawChild = String(child == null ? '' : child);
        if (!parent) return normalizePath(rawChild || '/');
        if (rawChild.startsWith('/')) return normalizePath(rawChild);
        if (!rawChild) return normalizePath(parent);
        return normalizePath(parent === '/' ? '/' + rawChild : parent + '/' + rawChild);
    }
    function parseQueryString(source) {
        const out = {};
        let text = String(source == null ? '' : source);
        if (text[0] === '?') text = text.slice(1);
        if (!text) return out;
        for (const part of text.split('&')) {
            if (!part) continue;
            const eq = part.indexOf('=');
            const rawKey = eq < 0 ? part : part.slice(0, eq);
            const rawValue = eq < 0 ? '' : part.slice(eq + 1);
            const key = safeDecode(rawKey.replace(/\+/g, ' '));
            const value = safeDecode(rawValue.replace(/\+/g, ' '));
            if (!key) continue;
            if (Object.prototype.hasOwnProperty.call(out, key)) {
                out[key] = Array.isArray(out[key]) ? out[key].concat(value) : [out[key], value];
            } else {
                out[key] = value;
            }
        }
        return out;
    }
    function normalizeQuery(query) {
        if (!query || typeof query !== 'object') return {};
        const out = {};
        for (const key of Object.keys(query)) {
            const value = query[key];
            if (value == null) continue;
            out[key] = Array.isArray(value) ? value.map(item => String(item)) : String(value);
        }
        return out;
    }
    function stringifyQuery(query) {
        if (!query) return '';
        const parts = [];
        for (const key of Object.keys(query)) {
            const value = query[key];
            if (value == null) continue;
            const values = Array.isArray(value) ? value : [value];
            for (const item of values) {
                if (item == null) continue;
                parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(item)));
            }
        }
        return parts.length ? '?' + parts.join('&') : '';
    }
    function parseFullLocation(location) {
        let text = String(location == null ? '' : location);
        let hash = '';
        const hashIndex = text.indexOf('#');
        if (hashIndex >= 0) {
            hash = normalizeHash(text.slice(hashIndex + 1));
            text = text.slice(0, hashIndex);
        }
        let query = {};
        const queryIndex = text.indexOf('?');
        if (queryIndex >= 0) {
            query = parseQueryString(text.slice(queryIndex + 1));
            text = text.slice(0, queryIndex);
        }
        if (!text) text = '/';
        return { path: normalizePath(text), query, hash };
    }
    function fullPathOf(path, query, hash) {
        return normalizePath(path) + stringifyQuery(query) + normalizeHash(hash);
    }
    function compileRoutePattern(path, sensitive) {
        const tokens = [];
        const keys = [];
        let source = '';
        let score = 0;
        let staticCount = 0;
        let paramCount = 0;
        let wildcard = false;
        const segments = String(path).split('/');
        for (let segment of segments) {
            if (!segment) continue;
            if (segment === '*') {
                tokens.push({ type: 'wildcard', name: 'pathMatch', modifier: '*' });
                keys.push('pathMatch');
                source += '(?:/(.*))?';
                wildcard = true;
                continue;
            }
            if (segment[0] !== ':') {
                tokens.push({ type: 'static', value: segment });
                source += '/' + escapeRegExp(segment);
                staticCount++;
                score += 100;
                continue;
            }
            let body = segment.slice(1);
            let modifier = '';
            if (/[?*+]$/.test(body)) {
                modifier = body.slice(-1);
                body = body.slice(0, -1);
            }
            let name = body;
            let pattern = null;
            const open = body.indexOf('(');
            if (open >= 0 && body.endsWith(')')) {
                name = body.slice(0, open);
                pattern = body.slice(open + 1, -1);
            }
            if (!name) name = 'param' + (tokens.length + 1);
            pattern = toNonCapturing(pattern || '[^/]+');
            const token = { type: 'param', name, pattern, modifier };
            tokens.push(token);
            keys.push(name);
            paramCount++;
            score += 10;
            if (modifier === '?' || modifier === '*') {
                source += '(?:/(' + pattern + '))' + (modifier === '*' ? '*' : '?');
            } else if (modifier === '+') {
                source += '(?:/(' + pattern + '))+';
            } else {
                source += '/(' + pattern + ')';
            }
            if (modifier === '*' && pattern === '.*') wildcard = true;
        }
        if (!tokens.length) source = '';
        const flags = sensitive ? '' : 'i';
        return {
            tokens,
            keys,
            regex: new RegExp('^' + (source || '') + '/?$', flags),
            score: score + (wildcard ? -1000 : 0) + String(path).length * 0.01,
            staticCount,
            paramCount,
            wildcard
        };
    }
    function stringifyRoute(record, params) {
        let path = '';
        for (const token of record.match.tokens) {
            if (token.type === 'static') {
                path += '/' + token.value;
                continue;
            }
            if (token.type === 'wildcard') {
                const value = params[token.name] != null ? params[token.name] : params.pathMatch;
                if (value != null && value !== '') path += '/' + String(value).replace(/^\/+/, '');
                continue;
            }
            let value = params[token.name];
            if (Array.isArray(value)) value = value.join('/');
            if (value == null || value === '') {
                if (token.modifier === '?' || token.modifier === '*') continue;
                warnOnce('router:param:' + record.fullPath + ':' + token.name,
                    'router: не передан обязательный параметр "' + token.name + '" для ' + record.fullPath);
                continue;
            }
            const allowSlash = token.modifier === '*' || token.modifier === '+'
                || /\.\*/.test(token.pattern || '');
            const encoded = allowSlash
                ? String(value).split('/').map(encodeURIComponent).join('/')
                : encodeURIComponent(String(value));
            path += '/' + encoded;
        }
        return normalizePath(path || '/');
    }
    function substitutePathParams(path, params) {
        if (!params) return path;
        return String(path).replace(/:([A-Za-z_$][\w$]*)(?:\(([^)]*)\))?([?*+]?)/g,
            function (match, name, pattern, modifier) {
                const value = params[name];
                if (value == null || value === '') return modifier === '?' || modifier === '*' ? '' : match;
                return encodeURIComponent(String(value));
            });
    }

    /* ---------- History-режимы ---------- */
    function createMemoryHistory(initial) {
        const parsed = parseFullLocation(initial || '/');
        let current = fullPathOf(parsed.path, parsed.query, parsed.hash);
        let entries = [current];
        let index = 0;
        const listeners = new Set();
        function emit(action, state) {
            for (const listener of [...listeners]) {
                try { listener({ location: current, state: state || null, action }); }
                catch (err) { reportError(err, 'router.history', null); }
            }
        }
        return {
            mode: 'memory',
            base: '',
            get location() { return current; },
            get state() { return null; },
            createHref(fullPath) { return fullPath; },
            push(to) {
                current = String(to);
                entries = entries.slice(0, index + 1);
                entries.push(current);
                index = entries.length - 1;
            },
            replace(to) {
                current = String(to);
                entries[index] = current;
            },
            go(delta) {
                const next = index + Number(delta || 0);
                if (next < 0 || next >= entries.length || next === index) return;
                index = next;
                current = entries[index];
                emit('pop', null);
            },
            listen(fn) {
                listeners.add(fn);
                return function () { listeners.delete(fn); };
            },
            stop() { listeners.clear(); }
        };
    }
    function createWebHistory(base) {
        const win = typeof window !== 'undefined' ? window : null;
        if (!win || !win.history || !win.location || typeof win.history.pushState !== 'function') {
            return createMemoryHistory(base || '/');
        }
        const normalizedBase = base && base !== '/'
            ? normalizePath(base).replace(/\/$/, '')
            : '';
        function readLocation() {
            let path = win.location.pathname || '/';
            if (normalizedBase) {
                if (path === normalizedBase) path = '/';
                else if (path.startsWith(normalizedBase + '/')) path = path.slice(normalizedBase.length);
            }
            return normalizePath(path) + (win.location.search || '') + (win.location.hash || '');
        }
        function createHref(fullPath) {
            const value = String(fullPath || '/');
            if (!normalizedBase) return value;
            return normalizedBase + (value[0] === '/' ? value : '/' + value);
        }
        let unlisten = null;
        return {
            mode: 'history',
            base: normalizedBase,
            get location() { return readLocation(); },
            get state() { return win.history.state || null; },
            createHref,
            push(to, state) {
                win.history.pushState(state || { pulse: true }, '', createHref(to));
            },
            replace(to, state) {
                win.history.replaceState(state || { pulse: true }, '', createHref(to));
            },
            go(delta) { win.history.go(Number(delta || 0)); },
            listen(fn) {
                const handler = function () {
                    fn({ location: readLocation(), state: win.history.state || null, action: 'pop' });
                };
                win.addEventListener('popstate', handler);
                unlisten = function () { win.removeEventListener('popstate', handler); };
                return unlisten;
            },
            stop() { if (unlisten) unlisten(); }
        };
    }
    function createWebHashHistory(base) {
        const win = typeof window !== 'undefined' ? window : null;
        if (!win || !win.history || !win.location || typeof win.history.pushState !== 'function') {
            return createMemoryHistory(base || '/');
        }
        const normalizedBase = base && base !== '/'
            ? normalizePath(base).replace(/\/$/, '')
            : '';
        function readLocation() {
            let hash = win.location.hash ? win.location.hash.slice(1) : '';
            if (!hash) hash = '/';
            if (hash[0] !== '/') hash = '/' + hash;
            const parsed = parseFullLocation(hash);
            let path = parsed.path;
            if (normalizedBase) {
                if (path === normalizedBase) path = '/';
                else if (path.startsWith(normalizedBase + '/')) path = path.slice(normalizedBase.length);
            }
            return fullPathOf(path, parsed.query, parsed.hash);
        }
        function createHref(fullPath) {
            const value = String(fullPath || '/');
            return '#' + (normalizedBase ? normalizedBase + (value[0] === '/' ? value : '/' + value) : value);
        }
        let unlisten = null;
        let last = readLocation();
        return {
            mode: 'hash',
            base: normalizedBase,
            get location() { return readLocation(); },
            get state() { return win.history.state || null; },
            createHref,
            push(to, state) {
                last = readLocation();
                win.history.pushState(state || { pulse: true }, '', createHref(to));
            },
            replace(to, state) {
                last = readLocation();
                win.history.replaceState(state || { pulse: true }, '', createHref(to));
            },
            go(delta) { win.history.go(Number(delta || 0)); },
            listen(fn) {
                const handler = function () {
                    const next = readLocation();
                    if (next === last) return;
                    last = next;
                    fn({ location: next, state: win.history.state || null, action: 'pop' });
                };
                win.addEventListener('popstate', handler);
                win.addEventListener('hashchange', handler);
                unlisten = function () {
                    win.removeEventListener('popstate', handler);
                    win.removeEventListener('hashchange', handler);
                };
                return unlisten;
            },
            stop() { if (unlisten) unlisten(); }
        };
    }
    function pickHistory(options) {
        options = options || {};
        if (options.history && typeof options.history.push === 'function') return options.history;
        const mode = options.mode || (typeof options.history === 'string' ? options.history : 'history');
        if (mode === 'hash') return createWebHashHistory(options.base || '');
        if (mode === 'memory') return createMemoryHistory(options.initialLocation || options.base || '/');
        return createWebHistory(options.base || '');
    }

    /* ---------- Роутер ---------- */
    function createRouter(options) {
        options = options || {};
        const router = {
            id: ++routerUid,
            options,
            history: pickHistory(options),
            state: shallowReactive({ route: null, ready: false, pending: false, error: null }),
            routes: [],
            routeMap: new Map(),
            beforeGuards: [],
            resolveGuards: [],
            afterHooks: [],
            errorHandlers: [],
            scrollPositions: new Map(),
            _viewRoots: new Map(),
            _installed: new Set(),
            _notFound: null,
            _started: false,
            _unlisten: null,
            _navId: 0,
            _ready: null,
            _readyResolve: null
        };
        router._ready = new Promise(function (resolve) { router._readyResolve = resolve; });

        function finishReady(value) {
            if (!router.state.ready) {
                router.state.ready = true;
                if (router._readyResolve) router._readyResolve(value);
                router._readyResolve = null;
            }
        }
        function isLocation(value) {
            return typeof value === 'string'
                || (value && typeof value === 'object'
                    && (value.name != null || value.path != null || value.query != null
                        || value.hash != null || value.params != null));
        }
        function resolveTarget(location, from) {
            const source = location == null ? '/' : location;
            let name = null;
            let path;
            let query = {};
            let hash = '';
            let replace = false;
            let state;
            let force = false;
            if (typeof source === 'string') {
                let raw = source;
                if (raw[0] === '#') {
                    path = from ? from.path : '/';
                    query = from ? Object.assign({}, from.query) : {};
                    hash = normalizeHash(raw.slice(1));
                } else if (raw[0] === '?') {
                    path = from ? from.path : '/';
                    const parsed = parseFullLocation(raw);
                    query = parsed.query;
                    hash = parsed.hash;
                } else {
                    if (!raw.startsWith('/') && from) {
                        const basePath = from.path.replace(/\/[^/]*$/, '') || '/';
                        raw = (basePath === '/' ? '' : basePath) + '/' + raw;
                    }
                    const parsed = parseFullLocation(raw);
                    path = parsed.path;
                    query = parsed.query;
                    hash = parsed.hash;
                }
            } else if (source && typeof source === 'object') {
                replace = !!source.replace;
                state = source.state;
                force = !!source.force;
                if (source.name != null) {
                    name = String(source.name);
                    const record = router.routeMap.get(name);
                    if (!record) {
                        reportError('router: маршрут не найден: ' + name, 'router', null);
                        path = '/';
                    } else {
                        const params = Object.assign({},
                            from && from.name === name ? from.params : {},
                            source.params || {});
                        path = stringifyRoute(record, params);
                    }
                } else if (source.path != null) {
                    path = substitutePathParams(String(source.path), source.params);
                    const parsed = parseFullLocation(path);
                    path = parsed.path;
                    if (source.query === undefined) query = parsed.query;
                    if (!source.hash) hash = parsed.hash;
                } else if (from) {
                    path = from.path;
                    query = Object.assign({}, from.query);
                } else {
                    path = '/';
                }
                if (source.query !== undefined) query = normalizeQuery(source.query);
                if (source.hash !== undefined) hash = normalizeHash(source.hash);
            } else {
                path = '/';
            }
            path = normalizePath(path);
            const fullPath = fullPathOf(path, query, hash);
            const match = matchRoute(path);
            const matched = match ? match.record.matched.slice() : [];
            const params = match ? match.params : {};
            const meta = {};
            for (const record of matched) {
                if (record.meta && typeof record.meta === 'object') {
                    for (const key in record.meta) meta[key] = record.meta[key];
                }
            }
            const leaf = matched.length ? matched[matched.length - 1] : null;
            const target = {
                name: leaf ? leaf.name || null : null,
                path,
                fullPath,
                params,
                query,
                hash,
                matched,
                meta,
                href: router.history.createHref(fullPath),
                replace,
                state,
                force,
                redirectedFrom: null
            };
            return target;
        }
        function matchRoute(path) {
            const normalized = normalizePath(path);
            const records = router.routes.slice().sort((a, b) =>
                b.match.score - a.match.score || b.depth - a.depth || a.order - b.order);
            for (const record of records) {
                const result = record.match.regex.exec(normalized);
                if (!result) continue;
                const params = {};
                for (let i = 0; i < record.match.keys.length; i++) {
                    const key = record.match.keys[i];
                    let value = result[i + 1];
                    if (value === undefined) continue;
                    value = safeDecode(value);
                    if (Object.prototype.hasOwnProperty.call(params, key)) {
                        const prev = params[key];
                        params[key] = Array.isArray(prev) ? prev.concat(value) : [prev, value];
                    } else {
                        params[key] = value;
                    }
                }
                return { record, params };
            }
            return null;
        }
        function getRedirect(target) {
            const leaf = target.matched.length ? target.matched[target.matched.length - 1] : null;
            if (!leaf || leaf.redirect == null) return null;
            let redirect = leaf.redirect;
            if (typeof redirect === 'function') {
                try { redirect = redirect(target); }
                catch (err) { reportError(err, 'router.redirect', null); return null; }
            }
            return isLocation(redirect) ? redirect : null;
        }
        function makeFailure(type, to, from, error) {
            const code = NavigationFailureType[type] || 0;
            const failure = {
                name: 'NavigationFailure',
                message: error ? error.message : ('router: навигация ' + type),
                type,
                code,
                to,
                from,
                error: error || null,
                _isNavigationFailure: true
            };
            return failure;
        }
        function callGuard(fn, to, from) {
            return new Promise(function (resolve, reject) {
                let settled = false;
                function done(value) {
                    if (settled) return;
                    settled = true;
                    resolve(value);
                }
                function fail(err) {
                    if (settled) return;
                    settled = true;
                    reject(err);
                }
                let result;
                try {
                    if (fn.length >= 3) {
                        result = fn(to, from, function next(value) {
                            if (value instanceof Error) fail(value);
                            else done(value === undefined ? true : value);
                        });
                    } else {
                        result = fn(to, from);
                    }
                } catch (err) {
                    fail(err);
                    return;
                }
                if (result && typeof result.then === 'function') {
                    result.then(function (value) {
                        if (fn.length >= 3) {
                            if (value !== undefined) done(value);
                        } else done(value === undefined ? true : value);
                    }, fail);
                } else if (fn.length < 3) {
                    done(result === undefined ? true : result);
                } else if (result !== undefined) {
                    done(result);
                }
            });
        }
        async function runGuards(to, from, navId) {
            const guards = router.beforeGuards.slice();
            for (const record of to.matched) {
                if (from && from.matched && from.matched.indexOf(record) >= 0) continue;
                if (record.beforeEnter) guards.push(...record.beforeEnter);
            }
            guards.push(...router.resolveGuards);
            for (const guard of guards) {
                if (navId !== router._navId) return { cancelled: true };
                let result;
                try {
                    result = await callGuard(guard, to, from);
                } catch (err) {
                    return { error: err };
                }
                if (result === false) return { abort: true };
                if (isLocation(result)) return { redirect: result };
            }
            return null;
        }
        async function loadMatched(to, navId) {
            for (const record of to.matched) {
                if (navId !== router._navId) return false;
                if (typeof record.component !== 'function' || record._loaded) continue;
                if (!record._loading) {
                    record._loading = Promise.resolve()
                        .then(() => record.component())
                        .then(function (module) {
                            let component = module;
                            if (module && module.__esModule && module.default) component = module.default;
                            else if (module && module.default && typeof module.default === 'object') component = module.default;
                            else if (module && module.component) component = module.component;
                            if (!component) throw new Error('router: lazy-компонент не вернул компонент');
                            record.component = component;
                            record._loaded = true;
                            record._loading = null;
                            return component;
                        }, function (err) {
                            record._loading = null;
                            throw err;
                        });
                }
                await record._loading;
            }
            return true;
        }
        function saveScroll(route) {
            if (!route || typeof window === 'undefined') return;
            try {
                const key = route.fullPath;
                router.scrollPositions.set(key, {
                    left: typeof window.scrollX === 'number' ? window.scrollX : (window.pageXOffset || 0),
                    top: typeof window.scrollY === 'number' ? window.scrollY : (window.pageYOffset || 0)
                });
            } catch (_) { /* ignore */ }
        }
        function scrollToPosition(position, element) {
            if (!position) return;
            const left = position.left != null ? position.left : (position.x != null ? position.x : 0);
            const top = position.top != null ? position.top : (position.y != null ? position.y : 0);
            const behavior = position.behavior || (a11y.prefersReducedMotion() ? 'auto' : 'smooth');
            if (element && typeof element.scrollTo === 'function') {
                try { element.scrollTo({ left, top, behavior }); return; } catch (_) { /* ignore */ }
            }
            if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
                try { window.scrollTo({ left, top, behavior }); }
                catch (_) { try { window.scrollTo(left, top); } catch (__) { /* ignore */ } }
            }
        }
        function resolveScrollElement(position) {
            if (!position) return null;
            if (position.el && typeof position.el === 'string' && typeof document !== 'undefined') {
                return document.querySelector(position.el);
            }
            if (position.el && position.el.nodeType === 1) return position.el;
            return null;
        }
        async function performScroll(to, from, saved, isPop) {
            let behaviorResult = null;
            if (typeof router.options.scrollBehavior === 'function') {
                try { behaviorResult = await router.options.scrollBehavior(to, from, isPop ? saved : null); }
                catch (err) { reportError(err, 'router.scrollBehavior', null); }
            }
            if (behaviorResult === false) return;
            if (behaviorResult && typeof behaviorResult === 'object') {
                const element = resolveScrollElement(behaviorResult);
                scrollToPosition(behaviorResult, element);
                return;
            }
            if (to.hash && typeof document !== 'undefined') {
                const id = safeDecode(to.hash.slice(1));
                let element = null;
                try { element = document.getElementById ? document.getElementById(id) : null; } catch (_) { /* ignore */ }
                if (!element && document.querySelector) {
                    try { element = document.querySelector('[name="' + String(id).replace(/"/g, '\\"') + '"]'); } catch (_) { /* ignore */ }
                }
                if (element) {
                    if (typeof element.scrollIntoView === 'function') {
                        try { element.scrollIntoView({ behavior: a11y.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }); }
                        catch (_) { try { element.scrollIntoView(); } catch (__) { /* ignore */ } }
                    }
                    return;
                }
            }
            if (isPop && saved) {
                scrollToPosition(saved);
                return;
            }
            scrollToPosition({ left: 0, top: 0, behavior: a11y.prefersReducedMotion() ? 'auto' : 'smooth' });
        }
        function updateTitle(to) {
            if (typeof document === 'undefined' || router.options.title === false) return;
            const title = to.meta && to.meta.title;
            if (title != null && title !== false) {
                try { document.title = String(title); } catch (_) { /* ignore */ }
            }
        }
        function findFocusElement(root, selector) {
            if (!selector) return null;
            const scope = root && typeof root.querySelector === 'function' ? root : null;
            if (scope) {
                try {
                    const found = scope.querySelector(selector);
                    if (found) return found;
                } catch (_) { /* ignore */ }
            }
            if (typeof document !== 'undefined' && document.querySelector) {
                try { return document.querySelector(selector); } catch (_) { return null; }
            }
            return null;
        }
        function applyFocus(to, from, initial) {
            const meta = to.meta || {};
            let focus = meta.focus !== undefined ? meta.focus : router.options.focus;
            if (focus === false || (initial && router.options.focusOnInitial !== true)) return;
            if (typeof focus === 'function') {
                try { focus = focus(to, from, router); }
                catch (err) { reportError(err, 'router.focus', null); return; }
                if (focus === false) return;
            }
            let target = null;
            if (focus && focus.nodeType === 1) target = focus;
            if (!target && typeof focus === 'string') target = findFocusElement(router._viewRoots.get(0), focus);
            if (!target && to.hash) {
                const id = safeDecode(to.hash.slice(1));
                target = findFocusElement(router._viewRoots.get(0), '#' + id);
                if (!target && typeof document !== 'undefined' && document.getElementById) {
                    try { target = document.getElementById(id); } catch (_) { /* ignore */ }
                }
            }
            if (!target) {
                const selectors = ['[data-route-focus]', '[autofocus]', 'h1', '[role="main"]', 'main'];
                const root = router._viewRoots.get(0);
                for (const selector of selectors) {
                    target = findFocusElement(root, selector);
                    if (target) break;
                }
                if (!target) target = root;
            }
            if (target) a11y.focusElement(target, { scroll: false, keepTabindex: false });
        }
        function applyAnnounce(to, from, initial) {
            const meta = to.meta || {};
            let message = meta.announce;
            if (initial && router.options.announceOnInitial !== true) return;
            if (router.options.announce === false || message === false || meta.announce === false) return;
            if (typeof message === 'function') {
                try { message = message(to, from, router); }
                catch (err) { reportError(err, 'router.announce', null); return; }
            }
            if (typeof router.options.announce === 'function') {
                try { message = router.options.announce(to, from, router); }
                catch (err) { reportError(err, 'router.announce', null); return; }
            }
            if (typeof message === 'string' && message) {
                a11y.announce(message, {
                    politeness: meta.live || router.options.live || 'polite'
                });
                return;
            }
            if (typeof document !== 'undefined' && document.title && meta.title) {
                a11y.announce(document.title, { politeness: meta.live || 'polite' });
            }
        }
        async function afterCommit(to, from, opts) {
            updateTitle(to);
            runAfterHooks(to, from, null);
            await nextTick();
            await performScroll(to, from, router.scrollPositions.get(to.fullPath), !!opts.fromPop);
            applyFocus(to, from, !!opts.initial);
            applyAnnounce(to, from, !!opts.initial);
        }
        function runAfterHooks(to, from, failure) {
            for (const hook of router.afterHooks.slice()) {
                try { hook(to, from, failure); }
                catch (err) { reportError(err, 'router.afterEach', null); }
            }
        }
        function handleError(err, to, from) {
            router.state.error = err;
            const failure = makeFailure('error', to, from, err);
            for (const handler of router.errorHandlers.slice()) {
                try { handler(err, to, from); } catch (handlerErr) { reportError(handlerErr, 'router.onError', null); }
            }
            reportError(err, 'router', null);
            runAfterHooks(to, from, failure);
            return failure;
        }

        async function navigate(location, opts) {
            opts = opts || {};
            const navId = ++router._navId;
            const from = router.state.route;
            router.state.pending = true;
            let target = location;
            let redirectedFrom = null;
            let redirectCount = 0;
            while (true) {
                if (navId !== router._navId) return makeFailure('cancelled', null, from);
                const to = resolveTarget(target, from);
                if (redirectedFrom) to.redirectedFrom = redirectedFrom;
                if (!opts.fromPop && !opts.force && from && to.fullPath === from.fullPath) {
                    router.state.pending = false;
                    const failure = makeFailure('duplicated', to, from);
                    runAfterHooks(to, from, failure);
                    finishReady(to);
                    return failure;
                }
                const redirect = getRedirect(to);
                if (redirect != null) {
                    redirectedFrom = redirectedFrom || to;
                    target = redirect;
                    if (++redirectCount > 12) {
                        router.state.pending = false;
                        return handleError(new Error('router: слишком много redirect'), to, from);
                    }
                    continue;
                }
                const guardResult = await runGuards(to, from, navId);
                if (guardResult && guardResult.cancelled) {
                    return makeFailure('cancelled', to, from);
                }
                if (guardResult && guardResult.abort) {
                    router.state.pending = false;
                    const failure = makeFailure('aborted', to, from);
                    runAfterHooks(to, from, failure);
                    finishReady(to);
                    return failure;
                }
                if (guardResult && guardResult.redirect) {
                    redirectedFrom = redirectedFrom || to;
                    target = guardResult.redirect;
                    if (++redirectCount > 12) {
                        router.state.pending = false;
                        return handleError(new Error('router: слишком много redirect'), to, from);
                    }
                    continue;
                }
                if (guardResult && guardResult.error) {
                    router.state.pending = false;
                    const failure = handleError(guardResult.error, to, from);
                    finishReady(to);
                    throw guardResult.error;
                }
                try {
                    await loadMatched(to, navId);
                } catch (err) {
                    router.state.pending = false;
                    const failure = handleError(err, to, from);
                    finishReady(to);
                    throw err;
                }
                if (navId !== router._navId) return makeFailure('cancelled', to, from);
                saveScroll(from);
                if (!opts.fromPop) {
                    if (opts.replace || to.replace) router.history.replace(to.fullPath, to.state);
                    else router.history.push(to.fullPath, to.state);
                }
                router.state.route = to;
                router.state.pending = false;
                router.state.error = null;
                finishReady(to);
                await afterCommit(to, from, opts);
                return to;
            }
        }

        Object.defineProperty(router, 'currentRoute', {
            get() { return router.state.route; },
            enumerable: true
        });

        router.install = function (app) {
            if (!app) return router;
            if (router._installed.has(app)) return router;
            router._installed.add(app);
            app.views.set('router-view', function (node, scope, bag, viewOptions) {
                return mountRouterView(router, node, scope, bag, viewOptions);
            });
            if (typeof app.provide === 'function') app.provide('$router', router);
            if (typeof app.component === 'function' && !app.components.has('router-link')) {
                app.component('router-link', createRouterLinkDefinition(router));
            }
            app.router = router;
            if (router.options.autoStart !== false && !router._started) router.start();
            return router;
        };
        router.start = function () {
            if (router._started) return router._ready;
            router._started = true;
            if (typeof router.history.listen === 'function') {
                router._unlisten = router.history.listen(function (info) {
                    const location = info && info.location != null ? info.location : router.history.location;
                    const current = router.state.route;
                    if (current && current.fullPath === location) return;
                    navigate(location, { fromPop: true }).catch(function (err) {
                        reportError(err, 'router.start', null);
                    });
                });
            }
            const initial = router.options.initialLocation != null
                ? router.options.initialLocation
                : router.history.location;
            navigate(initial, { replace: true, initial: true, force: true }).catch(function (err) {
                reportError(err, 'router.start', null);
                if (router._readyResolve) {
                    router.state.ready = true;
                    router._readyResolve(null);
                    router._readyResolve = null;
                }
            });
            return router._ready;
        };
        router.stop = function () {
            if (router._unlisten) router._unlisten();
            if (typeof router.history.stop === 'function') router.history.stop();
            router._unlisten = null;
            router._started = false;
            return router;
        };
        router.push = function (location) {
            return navigate(location, { replace: false });
        };
        router.replace = function (location) {
            return navigate(location, { replace: true });
        };
        router.go = function (delta) { router.history.go(delta); };
        router.back = function () { router.history.go(-1); };
        router.forward = function () { router.history.go(1); };
        router.resolve = function (location) { return resolveTarget(location, router.state.route); };
        router.href = function (location) { return router.resolve(location).href; };
        router.isReady = function () { return router._ready; };
        router.isActive = function (location, exact) {
            const current = router.state.route;
            if (!current) return false;
            const target = router.resolve(location);
            if (exact) return current.fullPath === target.fullPath;
            if (target.name != null) {
                return current.matched.some(record => record.name === target.name)
                    || (current.name === target.name);
            }
            const path = target.path.replace(/\/$/, '') || '/';
            if (path === '/') return current.path === '/';
            return current.path === path || current.path.startsWith(path + '/');
        };
        router.beforeEach = function (fn) {
            if (typeof fn !== 'function') return function () {};
            router.beforeGuards.push(fn);
            return function () {
                const index = router.beforeGuards.indexOf(fn);
                if (index >= 0) router.beforeGuards.splice(index, 1);
            };
        };
        router.beforeResolve = function (fn) {
            if (typeof fn !== 'function') return function () {};
            router.resolveGuards.push(fn);
            return function () {
                const index = router.resolveGuards.indexOf(fn);
                if (index >= 0) router.resolveGuards.splice(index, 1);
            };
        };
        router.afterEach = function (fn) {
            if (typeof fn !== 'function') return function () {};
            router.afterHooks.push(fn);
            return function () {
                const index = router.afterHooks.indexOf(fn);
                if (index >= 0) router.afterHooks.splice(index, 1);
            };
        };
        router.onError = function (fn) {
            if (typeof fn !== 'function') return function () {};
            router.errorHandlers.push(fn);
            return function () {
                const index = router.errorHandlers.indexOf(fn);
                if (index >= 0) router.errorHandlers.splice(index, 1);
            };
        };
        router.getRoutes = function () {
            return router.routes.slice().sort((a, b) => a.depth - b.depth || a.order - b.order);
        };
        router.hasRoute = function (name) { return router.routeMap.has(String(name)); };
        router.removeRoute = function (nameOrRecord) {
            const record = typeof nameOrRecord === 'string'
                ? router.routeMap.get(nameOrRecord)
                : nameOrRecord;
            if (!record) return false;
            const remove = function (item) {
                for (const child of item.children.slice()) remove(child);
                const index = router.routes.indexOf(item);
                if (index >= 0) router.routes.splice(index, 1);
                if (item.name && router.routeMap.get(item.name) === item) router.routeMap.delete(item.name);
                if (item.parent) {
                    const childIndex = item.parent.children.indexOf(item);
                    if (childIndex >= 0) item.parent.children.splice(childIndex, 1);
                }
            };
            remove(record);
            if (router._notFound === record) router._notFound = null;
            return true;
        };
        router.addRoute = function (parentOrRoute, maybeRoute) {
            let parent = null;
            let config = parentOrRoute;
            if (maybeRoute !== undefined) {
                parent = typeof parentOrRoute === 'string'
                    ? router.routeMap.get(parentOrRoute) || null
                    : parentOrRoute || null;
                config = maybeRoute;
            }
            if (!config) return function () {};
            const record = addRouteRecord(router, config, parent);
            return function () { router.removeRoute(record); };
        };
        router.setNotFound = function (value) {
            if (router._notFound) router.removeRoute(router._notFound);
            if (!value) return router;
            let config;
            if (value && typeof value === 'object'
                && (value.path != null || value.component != null || value.redirect != null)) {
                config = Object.assign({}, value);
                if (config.path == null || config.path === '') config.path = '/:pathMatch(.*)*';
                if (config.name == null) config.name = 'pulse-not-found';
            } else {
                config = {
                    path: '/:pathMatch(.*)*',
                    name: 'pulse-not-found',
                    component: value
                };
            }
            const record = addRouteRecord(router, config, null);
            record.isNotFound = true;
            router._notFound = record;
            return router;
        };
        router.link = function (location, linkOptions) {
            linkOptions = linkOptions || {};
            const target = router.resolve(location);
            const exact = linkOptions.exact === true;
            const active = router.isActive(location, exact);
            const classes = [];
            if (active && linkOptions.activeClass !== false) {
                classes.push(linkOptions.activeClass || 'router-link-active');
            }
            if (exact && active && linkOptions.exactActiveClass !== false) {
                classes.push(linkOptions.exactActiveClass || 'router-link-exact-active');
            }
            return {
                href: target.href,
                class: classes.join(' '),
                'aria-current': exact && active ? (linkOptions.ariaCurrentValue || 'page') : null
            };
        };

        function addRouteRecord(routerObject, config, parent) {
            const record = {
                id: ++routeUid,
                order: ++routeUid,
                path: config.path == null ? '' : String(config.path),
                name: config.name != null ? String(config.name) : null,
                component: config.component || null,
                components: config.components || null,
                redirect: config.redirect,
                beforeEnter: config.beforeEnter
                    ? (Array.isArray(config.beforeEnter) ? config.beforeEnter.slice() : [config.beforeEnter])
                    : null,
                meta: config.meta && typeof config.meta === 'object' ? config.meta : {},
                props: config.props,
                parent: parent || null,
                children: [],
                _config: config
            };
            record.fullPath = joinRoutePath(parent ? parent.fullPath : '', record.path);
            record.match = compileRoutePattern(record.fullPath, config.sensitive === true);
            record.matched = parent ? parent.matched.concat(record) : [record];
            record.depth = parent ? parent.depth + 1 : 0;
            if (parent) parent.children.push(record);
            if (record.name) {
                if (routerObject.routeMap.has(record.name)) {
                    reportError('router: дубликат имени маршрута: ' + record.name, 'router', null);
                }
                routerObject.routeMap.set(record.name, record);
            }
            routerObject.routes.push(record);
            if (config.children && config.children.length) {
                for (const child of config.children) addRouteRecord(routerObject, child, record);
            }
            return record;
        }

        /* Начальные маршруты и guard-ы. */
        for (const guard of (Array.isArray(options.beforeEach) ? options.beforeEach : (options.beforeEach ? [options.beforeEach] : []))) {
            router.beforeEach(guard);
        }
        for (const guard of (Array.isArray(options.beforeResolve) ? options.beforeResolve : (options.beforeResolve ? [options.beforeResolve] : []))) {
            router.beforeResolve(guard);
        }
        for (const hook of (Array.isArray(options.afterEach) ? options.afterEach : (options.afterEach ? [options.afterEach] : []))) {
            router.afterEach(hook);
        }
        if (options.routes) {
            for (const route of options.routes) addRouteRecord(router, route, null);
        }
        if (options.notFound) router.setNotFound(options.notFound);
        return router;
    }

    /* ---------- router-view ---------- */
    function ensureRouteComponent(app, record) {
        if (!record._registered) record._registered = new Map();
        if (record._registered.has(app.id)) return record._registered.get(app.id);
        let source = record.component;
        if (typeof source === 'string') {
            const globalOrLocal = lookupComponentEntry(app, source.toLowerCase());
            if (globalOrLocal) source = globalOrLocal.def;
            else source = { $html: source };
        }
        if (!source || typeof source !== 'object') {
            reportError('router: у маршрута нет компонента: ' + (record.fullPath || record.path), 'router', null);
            source = { $html: '<div></div>' };
        }
        const tag = 'pulse-route-' + record.id + '-' + app.id;
        const definition = Object.assign({}, source, { $name: tag });
        app.component(tag, definition);
        record._registered.set(app.id, tag);
        return tag;
    }
    function mountRouterView(router, node, scope, bag, options) {
        options = options || {};
        const app = options.app || defaultApplication();
        const provides = options.provides || app.provides;
        const depth = Number(provides && provides.__pulseRouteDepth) || 0;
        const fragment = document.createDocumentFragment();
        const placeholder = document.createComment('router-view');
        fragment.appendChild(placeholder);
        let childBag = null;
        let nodes = [];
        function cleanup() {
            if (childBag) { disposeBag(childBag); childBag = null; }
            removeNodes(nodes);
            nodes = [];
            if (depth === 0) router._viewRoots.delete(0);
        }
        effect(function () {
            const route = router.state.route;
            if (!route) { cleanup(); return; }
            let index = depth;
            while (index < route.matched.length && !route.matched[index].component) index++;
            const record = route.matched[index];
            if (!record) { cleanup(); return; }
            cleanup();
            childBag = [];
            const tag = ensureRouteComponent(app, record);
            const routeScope = makeScope(scope, app);
            try {
                Object.defineProperty(routeScope, '$route', { value: route, enumerable: false });
                Object.defineProperty(routeScope, '$router', { value: router, enumerable: false });
                Object.defineProperty(routeScope, '$params', { value: route.params, enumerable: false });
                Object.defineProperty(routeScope, '$query', { value: route.query, enumerable: false });
            } catch (_) { /* ignore */ }
            const childProvides = Object.create(provides || null);
            childProvides.__pulseRouteDepth = index + 1;
            childProvides.$route = route;
            childProvides.$router = router;
            childProvides.$params = route.params;
            childProvides.$query = route.query;
            const element = document.createElement(tag);
            const childOptions = Object.assign({}, options, {
                provides: childProvides,
                inPlace: false,
                replaceIn: null
            });
            const mounted = mountComponent(element, routeScope, childBag, childOptions);
            nodes = toNodeArray(mounted);
            insertBeforeNodes(nodes, placeholder);
            if (depth === 0) router._viewRoots.set(0, nodes[0] || null);
        }, bag, { owner: options.component || null, label: 'router-view' });
        bag.push(cleanup);
        return fragment;
    }

    /* ---------- router-link ---------- */
    function createRouterLinkDefinition(router) {
        const definition = {
            $name: 'router-link',
            $props: {
                to: { required: true },
                replace: { default: false },
                activeClass: { default: 'router-link-active' },
                exactActiveClass: { default: 'router-link-exact-active' },
                ariaCurrentValue: { default: 'page' }
            },
            $inject: ['$router'],
            $computed: {
                href() {
                    return this.$router.resolve(this.$props.to).href;
                },
                isActive() {
                    return this.$router.isActive(this.$props.to, false);
                },
                isExactActive() {
                    return this.$router.isActive(this.$props.to, true);
                },
                classes() {
                    const out = {};
                    const active = this.$props.activeClass;
                    const exact = this.$props.exactActiveClass;
                    if (active) out[active] = this.isActive;
                    if (exact) out[exact] = this.isExactActive;
                    return out;
                },
                ariaCurrent() {
                    return this.isExactActive ? (this.$props.ariaCurrentValue || 'page') : null;
                }
            },
            $html: '<a data-attr-href="href" data-attr-aria-current="ariaCurrent" data-class="classes" data-click="navigate"><slot></slot></a>',
            navigate(event) {
                if (event) {
                    if (event.defaultPrevented || event.button > 0
                        || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    const target = event.currentTarget && event.currentTarget.getAttribute
                        ? event.currentTarget.getAttribute('target')
                        : null;
                    if (target && target !== '_self') return;
                }
                const to = this.$props.to;
                if (typeof to === 'string' && /^(?:[a-z]+:)?\/\//i.test(to)) {
                    if (typeof window !== 'undefined' && to.indexOf(window.location.origin) !== 0) return;
                }
                if (event) event.preventDefault();
                const action = this.$props.replace ? this.$router.replace(to) : this.$router.push(to);
                if (action && typeof action.catch === 'function') {
                    action.catch(err => reportError(err, 'router-link', null));
                }
            }
        };
        return definition;
    }

    function isNavigationFailure(failure, type) {
        if (!failure || failure._isNavigationFailure !== true) return false;
        if (type === undefined) return true;
        if (typeof type === 'number') return failure.code === type;
        return failure.type === type;
    }
    function useRouter(app, router) {
        return router.install(app || defaultApplication());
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
        createRouter,
        createWebHistory,
        createWebHashHistory,
        createMemoryHistory,
        useRouter,
        isNavigationFailure,
        NavigationFailureType,
        a11y,
        styles,
        get pulsar() { return styles.library; },
        router: {
            createRouter,
            createWebHistory,
            createWebHashHistory,
            createMemoryHistory,
            useRouter,
            isNavigationFailure,
            NavigationFailureType
        },
        get refs() { return defaultApp ? defaultApp.refs : {}; },
        get app() { return defaultApplication(); },
        run: runTextSizeClasses
    };

    /* ---------- Текстовые классы: text-<n> → font-size: <n>rem ---------- */
    const TEXT_SIZE_RE = /^text-(\d+(?:\.\d+)?)$/;
    function runTextSizeClasses(root) {
        const scope = root || (typeof document !== 'undefined' ? document : null);
        if (!scope || typeof scope.querySelectorAll !== 'function') return;
        const nodes = scope.querySelectorAll('*');
        for (let i = 0; i < nodes.length; i++) {
            const el = nodes[i];
            if (!el || !el.classList || !el.classList.length) continue;
            for (let j = 0; j < el.classList.length; j++) {
                const cls = el.classList[j];
                const m = TEXT_SIZE_RE.exec(cls);
                if (!m) continue;
                const n = parseFloat(m[1]);
                if (isNaN(n) || n < 0) continue;
                if (el.style) {
                    el.style.fontSize = n + 'rem';
                }
            }
        }
    }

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
        const textRun = function () { runTextSizeClasses(document); };
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { auto(); textRun(); });
        } else {
            auto();
            textRun();
        }
    }

    return api;
});
