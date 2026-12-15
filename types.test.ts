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
