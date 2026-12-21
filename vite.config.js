const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const dist = path.join(root, 'dist');
const pulsePath = path.join(root, 'pulse.js');
const pulsarPath = path.join(root, 'pulsar.js');
const pulseSource = fs.readFileSync(pulsePath, 'utf8');
const pulsarSource = fs.readFileSync(pulsarPath, 'utf8');

const ESM_EXPORTS = [
    'version', 'config', 'state', 'component', 'createApp', 'memo', 'mount',
    'unmount', 'nextTick', 'flushSync', 'batch', 'startTransition', 'watch',
    'dispose', 'effect', 'watchEffect', 'effectScope', 'onScopeDispose', 'toRaw',
    'markRaw', 'isReactive', 'isReadonly', 'isShallow', 'shallowReactive',
    'readonly', 'register', 'registerGlobals',
    'createRouter', 'createWebHistory', 'createWebHashHistory', 'createMemoryHistory',
    'useRouter', 'isNavigationFailure', 'NavigationFailureType', 'a11y', 'styles'
];

const PULSAR_ESM_EXPORTS = [
    'version', 'apply', 'css', 'configure', 'reset', 'create', 'setVars', 'setRules'
];

function bannerOf(source) {
    const match = source.match(/^\/\*![\s\S]*?\*\//);
    return match ? match[0] + '\n' : '';
}

const PULSE_BANNER = bannerOf(pulseSource);
const PULSAR_BANNER = bannerOf(pulsarSource);

/** Превратить UMD-исходник pulse.js в самодостаточный ESM без CJS-обёртки. */
function toPulseEsm(src, prod) {
    const start = src.indexOf('(function (global, factory) {');
    const strictAt = src.indexOf("'use strict';", start);
    const end = src.lastIndexOf('\n    return api;\n});');
    if (start < 0 || strictAt < 0 || end < 0) {
        throw new Error('Не удалось выделить factory из pulse.js');
    }
    let body = src.slice(strictAt + "'use strict';".length, end);
    if (prod) body = body.replace('const __DEV__ = true;', 'const __DEV__ = false;');
    const exports = ESM_EXPORTS
        .map(name => `export const ${name} = Pulse.${name};`)
        .join('\n');
    return `const global = typeof globalThis !== 'undefined' ? globalThis : {};\n` +
        `const Pulse = (function () {\n    'use strict';${body}\n    return api;\n})();\n\n` +
        `${exports}\nexport default Pulse;\n`;
}

/** Превратить UMD-исходник pulsar.js в самодостаточный ESM. */
function toPulsarEsm(src, prod) {
    const start = src.indexOf('(function (root, factory) {');
    const strictAt = src.indexOf("'use strict';", start);
    const end = src.lastIndexOf('\nreturn Pulsar;\n});');
    if (start < 0 || strictAt < 0 || end < 0) {
        throw new Error('Не удалось выделить factory из pulsar.js');
    }
    let body = src.slice(strictAt + "'use strict';".length, end);
    if (prod) body = body.replace('const __DEV__ = true;', 'const __DEV__ = false;');
    const exports = PULSAR_ESM_EXPORTS
        .map(name => `export const ${name} = Pulsar.${name};`)
        .join('\n');
    return `const Pulsar = (function () {\n    'use strict';${body}\n    return Pulsar;\n})();\n\n` +
        `${exports}\nexport default Pulsar;\n`;
}

function pulsePlugin({ prod = false, externalPulse = null } = {}) {
    const pulseUmdId = '\0pulse-umd';
    const pulsarUmdId = '\0pulsar-umd';
    return {
        name: 'pulse-build',
        enforce: 'pre',
        resolveId(id) {
            if (/virtual[:\/]pulse-esm$/.test(id)) return pulsePath;
            if (/virtual[:\/]pulsar-esm$/.test(id)) return pulsarPath;
            if (/virtual[:\/]pulse-umd$/.test(id)) return pulseUmdId;
            if (/virtual[:\/]pulsar-umd$/.test(id)) return pulsarUmdId;
            if (id === './pulsar.js') return { id: './pulsar.js', external: true };
            if (externalPulse && /^(?:\.\.\/)+pulse(?:\.js)?$/.test(id)) {
                return { id: externalPulse, external: true };
            }
        },
        load(id) {
            if (id === pulsePath) return toPulseEsm(pulseSource, prod);
            if (id === pulsarPath) return toPulsarEsm(pulsarSource, prod);
            if (id === pulseUmdId) {
                return "import Pulse from 'virtual:pulse-esm';\nexport default Pulse;\n";
            }
            if (id === pulsarUmdId) {
                return "import Pulsar from 'virtual:pulsar-esm';\n\n" +
                    "const root = typeof globalThis !== 'undefined'\n" +
                    "    ? globalThis\n" +
                    "    : (typeof self !== 'undefined' ? self : undefined);\n\n" +
                    "if (root) {\n" +
                    "    root.Pulsar = Pulsar;\n" +
                    "    if (root.Pulse && root.Pulse.styles && typeof root.Pulse.styles.use === 'function') {\n" +
                    "        try { root.Pulse.styles.use(Pulsar); } catch (_) { /* ignore */ }\n" +
                    "    }\n" +
                    "}\n\n" +
                    "export default Pulsar;\n";
            }
        }
    };
}

function collectFiles(dir, predicate, result = []) {
    if (!fs.existsSync(dir)) return result;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectFiles(full, predicate, result);
        } else if (predicate(full)) {
            result.push(full);
        }
    }
    return result;
}

/** Дополнительные файлы пакета: dev-UMD копии, CSS и декларации UI. */
function packageAssetsPlugin() {
    return {
        name: 'pulse-package-assets',
        generateBundle() {
            const uiDir = path.join(root, 'ui');
            const cssFiles = collectFiles(uiDir, file => file.endsWith('.css')).sort();
            const baseCssPath = path.join(uiDir, 'ui.css');
            const baseCss = fs.existsSync(baseCssPath) ? fs.readFileSync(baseCssPath, 'utf8') : '';
            const componentCss = cssFiles
                .filter(file => file !== baseCssPath)
                .map(file => fs.readFileSync(file, 'utf8'));

            this.emitFile({ type: 'asset', fileName: 'pulse.js', source: pulseSource });
            this.emitFile({ type: 'asset', fileName: 'pulsar.js', source: pulsarSource });
            this.emitFile({
                type: 'asset',
                fileName: 'ui.css',
                source: [baseCss, ...componentCss].filter(Boolean).join('\n')
            });
            for (const file of cssFiles) {
                const relative = path.relative(uiDir, file).split(path.sep).join('/');
                this.emitFile({
                    type: 'asset',
                    fileName: `ui/${relative}`,
                    source: fs.readFileSync(file, 'utf8')
                });
            }
            this.emitFile({
                type: 'asset',
                fileName: 'ui.d.ts',
                source: "import Pulse = require('../pulse');\n\n" +
                    'export declare const button: Pulse.ComponentDefinition;\n'
            });
        }
    };
}

function resolveEntries(entries) {
    return Object.fromEntries(
        Object.entries(entries).map(([name, file]) => [
            name,
            file.startsWith('virtual:') ? file : path.resolve(root, file)
        ])
    );
}

const TARGETS = {
    'pulse-esm-dev': {
        entries: {
            'pulse.esm': 'virtual:pulse-esm',
            'pulsar.esm': 'virtual:pulsar-esm'
        },
        formats: ['es'],
        target: 'es2019',
        minify: false,
        prod: false,
        clean: true,
        emitPackageAssets: true,
        banner: chunk => chunk.name === 'pulse.esm' ? PULSE_BANNER
            : chunk.name === 'pulsar.esm' ? PULSAR_BANNER : ''
    },
    'pulse-esm-min': {
        entries: {
            'pulse.esm.min': 'virtual:pulse-esm',
            'pulsar.esm.min': 'virtual:pulsar-esm'
        },
        formats: ['es'],
        target: 'es2019',
        minify: true,
        prod: true,
        banner: chunk => chunk.name === 'pulse.esm.min' ? PULSE_BANNER
            : chunk.name === 'pulsar.esm.min' ? PULSAR_BANNER : ''
    },
    'pulse-umd-pulse': {
        entries: { 'pulse.min': 'virtual:pulse-umd' },
        formats: ['umd'],
        name: 'Pulse',
        target: 'es2019',
        minify: true,
        prod: true,
        banner: PULSE_BANNER,
        exports: 'default'
    },
    'pulse-umd-pulsar': {
        entries: { 'pulsar.min': 'virtual:pulsar-umd' },
        formats: ['umd'],
        name: 'Pulsar',
        target: 'es2019',
        minify: true,
        prod: true,
        banner: PULSAR_BANNER,
        exports: 'default'
    },
    'ui-esm-dev': {
        entries: { 'ui.esm': 'ui/index.ts' },
        formats: ['es'],
        target: 'es2020',
        minify: false,
        externalPulse: './pulse.esm.mjs'
    },
    'ui-esm-min': {
        entries: { 'ui.esm.min': 'ui/index.ts' },
        formats: ['es'],
        target: 'es2020',
        minify: true,
        externalPulse: './pulse.esm.min.mjs'
    },
    'ui-cjs-dev': {
        entries: { ui: 'ui/index.ts' },
        formats: ['cjs'],
        target: 'es2020',
        minify: false,
        externalPulse: '../pulse.js'
    },
    'ui-cjs-min': {
        entries: { ui: 'ui/index.ts' },
        formats: ['cjs'],
        target: 'es2020',
        minify: true,
        externalPulse: './pulse.min.js'
    }
};

const BUILD_TARGETS = Object.keys(TARGETS);

function createTargetConfig(targetName) {
    const target = TARGETS[targetName];
    if (!target) {
        throw new Error(`Неизвестная цель сборки: ${targetName}`);
    }
    const fileName = (format, entryName) => {
        const extension = format === 'es' ? '.mjs' : '.js';
        return `${entryName}${extension}`;
    };
    const output = {};
    if (target.banner) {
        output.banner = target.banner;
        output.comments = { legal: true };
    }
    if (target.exports) output.exports = target.exports;
    if (target.minify) output.minify = true;
    output.sourcemapExcludeSources = true;

    const plugins = [
        pulsePlugin({
            prod: !!target.prod,
            externalPulse: target.externalPulse || null
        })
    ];
    if (target.emitPackageAssets) plugins.push(packageAssetsPlugin());

    return {
        root,
        publicDir: false,
        logLevel: 'warn',
        plugins,
        build: {
            outDir: dist,
            emptyOutDir: !!target.clean,
            copyPublicDir: false,
            target: target.target,
            minify: target.minify,
            sourcemap: true,
            reportCompressedSize: false,
            lib: {
                entry: resolveEntries(target.entries),
                formats: target.formats,
                name: target.name,
                fileName
            },
            rollupOptions: { output }
        }
    };
}

function config({ mode }) {
    const target = TARGETS[mode] ? mode : 'pulse-esm-dev';
    return createTargetConfig(target);
}

module.exports = config;
module.exports.BUILD_TARGETS = BUILD_TARGETS;
