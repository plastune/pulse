import Pulse = require('./pulse');

const store = Pulse.state({
    count: 0,
    items: [] as Array<{ id: number; title: string }>,
    $computed: {
        total() { return this.items.length; },
        label(): string { return `${this.total}: ${this.count}`; }
    }
});

Pulse.watch(store, 'count', (value, oldValue) => {
    const next: number = value;
    const prev: number | undefined = oldValue;
    void next; void prev;
}, { immediate: true, flush: 'sync' });

Pulse.watch(store, (value) => {
    const total: number = value.total;
    void total;
}, { deep: true });

store.items.push({ id: 1, title: 'one' });
store.count = store.total;
Pulse.flushSync(() => { store.count++; });
Pulse.batch(() => { store.count = 0; });
Pulse.startTransition(() => { store.count = 1; });

const app = Pulse.createApp({
    config: {
        strict: true,
        sanitizeHTML: (html) => html.replace(/<script>/g, ''),
        urlPolicy: (url, attr) => attr === 'href' && url.startsWith('https://')
    }
});

app.component('x-card', {
    $name: 'x-card',
    $props: { title: { type: String, required: true }, count: 0 },
    count: 0,
    $computed: {
        doubled() { return this.count * 2; }
    },
    inc() { this.count++; this.$emit('changed', { value: this.count }); },
    $emits: ['changed'],
    $errorCaptured(err, info, stack) {
        void info; void stack;
        return err.message.length > 0;
    },
    $shouldUpdate(prev, next) { return prev.count !== next.count; },
    $html: '<button data-click="inc">${$props.title}: ${doubled}</button>'
});

app.register('store', store);
app.provide('http', { get: async (url: string) => url });
app.use((target: Pulse.App) => target.register('answer', 42));
const record = app.mount(document.body);
if (record) {
    const host: Element = record.host;
    void host;
}
void app.refs;
app.unmount();

Pulse.component(Pulse.memo({
    $name: 'x-row',
    $props: { item: null as null | { id: number } },
    $html: '<div>${$props.item.id}</div>'
}));

const stop = Pulse.watchEffect(() => { store.count; });
stop();
const scope = Pulse.effectScope();
scope.run(() => {
    Pulse.onScopeDispose(() => {});
});
scope.stop();

const ro = Pulse.readonly({ a: 1 });
const shallow = Pulse.shallowReactive({ nested: { x: 1 } });
void ro.a;
void shallow.nested;
void Pulse.isReactive(store);
void Pulse.isReadonly(ro);
void Pulse.isShallow(shallow);
void Pulse.toRaw(store);
void Pulse.markRaw({});
Pulse.dispose(store);

/* 1.1 — роутер, доступность и стили */
const router = Pulse.createRouter({
    history: Pulse.createWebHistory('/app'),
    routes: [
        {
            path: '/',
            name: 'home',
            component: { $name: 'page-home', $html: '<h1 data-route-focus>Home</h1>' },
            meta: { title: 'Home', announce: 'Главная' }
        },
        {
            path: '/users/:id',
            name: 'user',
            component: () => Promise.resolve({ default: { $name: 'page-user', $html: '<p>User</p>' } }),
            beforeEnter(to, from, next) {
                void from;
                if (to.params.id === '0') return false;
                next?.();
            }
        }
    ],
    scrollBehavior(to, from, saved) {
        void from; void saved;
        return to.hash ? { el: to.hash } : { left: 0, top: 0 };
    }
});
const routedApp = Pulse.createApp();
Pulse.useRouter(routedApp, router);
routedApp.view('custom-view', (node, scope, bag, options) => {
    void node; void scope; void bag; void options;
    return null;
});
const current = router.currentRoute;
if (current) {
    const id: string | string[] | undefined = current.params.id;
    const title = current.meta.title;
    void id; void title;
}
router.beforeEach(async (to) => {
    if (to.name === 'user') return { name: 'home' };
});
router.afterEach((to, from, failure) => { void to; void from; void failure; });
void router.resolve({ name: 'user', params: { id: 1 }, query: { tab: 'info' } }).fullPath;
void router.link('/users/1', { exact: true }).href;
Pulse.isNavigationFailure(null, Pulse.NavigationFailureType.aborted);

const focusable: Element[] = Pulse.a11y.getFocusable(document.body);
void focusable;
Pulse.a11y.focusFirst(document.body, { includeRoot: true });
const trap: Pulse.FocusTrap = Pulse.a11y.createFocusTrap(document.body, {
    initialFocus: 'button',
    onEscape(event, deactivate) { event.preventDefault(); deactivate('escape'); }
});
trap.deactivate();
const modal: Pulse.ModalController | null = Pulse.a11y.createModal(document.body, {
    labelledBy: 'modal-title',
    hideBackground: true,
    onClose(reason) { void reason; }
});
modal?.close('done');
Pulse.a11y.announce('Готово', { politeness: 'assertive', timeout: 3000 });
Pulse.a11y.clearAnnouncements();
Pulse.a11y.lockScroll()();
Pulse.a11y.onReducedMotionChange((reduced) => { void reduced; }, { immediate: true });
void Pulse.a11y.motionSafe(() => 1, () => 2);

const sheet: Pulse.StyleSheetRecord = Pulse.styles.inject({ color: 'red' }, {
    key: 'demo',
    scope: 'card',
    media: '(min-width: 600px)',
    nonce: 'abc'
});
sheet.update({ color: 'blue' });
Pulse.styles.setNonce('abc');
const pulsar = Pulse.pulsar;
if (pulsar) {
    Pulse.styles.use(pulsar, {
        utilities: true,
        vars: { '$brand': 'var(--brand)' },
        rules: { 'brand-$': [['color', 'var(--brand-$)']] }
    });
    const customPulsar: Pulse.PulsarAPI = pulsar.create({
        vars: { '$ink': 'var(--ink)' },
        rules: {
            'ink-$': { color: 'var(--ink-$)' },
            'tag': ['color', 'red'],
            'shadow-$': [['box-shadow', (value: string) => `0 0 ${value} var(--ink)`]]
        }
    });
    const customCss: string = customPulsar.apply('ink-$ink shadow-2 p-4', { braces: false, extend: false });
    void customCss;
    pulsar.configure({ vars: pulsar.defaults.vars, rules: pulsar.defaults.rules });
    pulsar.reset();
    pulsar.vars['$extra'] = 'var(--extra)';
    pulsar.rules['extra-$'] = [['color', '$']];
    pulsar.setRules(pulsar.defaults.rules);
    void pulsar.version;
    void pulsar.default('p-4');
}
const utilityClass: string = Pulse.styles.utilityClass('p-4 bg-$primary');
void utilityClass;
const perCallUtilities: string = Pulse.styles.apply('tag', {
    extend: false,
    braces: false,
    rules: { 'tag': [['color', 'red']] }
});
void perCallUtilities;
const watcher: Pulse.UtilitiesWatcher = Pulse.styles.enableUtilities({ root: document, observe: false });
watcher.scan();
watcher.stop();
Pulse.styles.href('/tailwind.css', { id: 'tw' });
Pulse.styles.remove('tw');
Pulse.styles.clear();

Pulse.component({
    $name: 'x-styled',
    $style: [
        '.card { color: red; }',
        { '.card:hover': { color: 'blue' }, ':global(.outside)': { color: 'green' } }
    ],
    $styles: { media: '(min-width: 600px)', layer: 'components', nonce: 'abc' },
    $globalStyle: 'body { margin: 0; }',
    $html: '<div class="card">Card</div>'
});
