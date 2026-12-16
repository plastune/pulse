import Pulse, { createApp, state, watch } from './pulse.esm';

const store = state({ count: 0 });
watch(store, 'count', (value) => { value.toFixed(); });
const app = createApp({ config: { legacyGlobals: false } });
app.register('store', store);
Pulse.mount(document.body);
void Pulse.createApp;

import {
    a11y, createMemoryHistory, createRouter, isNavigationFailure,
    styles, useRouter, NavigationFailureType
} from './pulse.esm';
import Pulsar = require('./pulsar');

const pulsarCss: string = Pulsar.apply('p-4 bg-$primary');
void pulsarCss;
const pulsarInstance = Pulsar.create({ extend: false, rules: { 'x': [['color', 'red']] } });
void pulsarInstance;

const memory = createMemoryHistory('/');
void memory.createHref('/');
const esmRouter = createRouter({
    history: memory,
    routes: [{ path: '/', component: { $name: 'esm-home', $html: '<p>Home</p>' } }]
});
const esmApp = createApp();
useRouter(esmApp, esmRouter);
void esmRouter.isReady();
void isNavigationFailure(null, NavigationFailureType.aborted);
void a11y.prefersReducedMotion();
void styles.css({ color: 'red' });
