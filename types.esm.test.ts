import Pulse, { createApp, state, watch } from './pulse.esm';

const store = state({ count: 0 });
watch(store, 'count', (value) => { value.toFixed(); });
const app = createApp({ config: { legacyGlobals: false } });
app.register('store', store);
Pulse.mount(document.body);
void Pulse.createApp;
