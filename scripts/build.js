#!/usr/bin/env node
'use strict';
/* Сборка Pulse: UMD dev/prod + ESM dev/prod. Зависимости: esbuild, terser. */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const sourcePath = path.join(root, 'pulse.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const bannerMatch = source.match(/^\/\*![\s\S]*?\*\//);
const banner = bannerMatch ? bannerMatch[0] + '\n' : '';
const devOff = source.replace('const __DEV__ = true;', 'const __DEV__ = false;');

const ESM_EXPORTS = [
    'version', 'config', 'state', 'component', 'createApp', 'memo', 'mount',
    'unmount', 'nextTick', 'flushSync', 'batch', 'startTransition', 'watch',
    'dispose', 'effect', 'watchEffect', 'effectScope', 'onScopeDispose', 'toRaw',
    'markRaw', 'isReactive', 'isReadonly', 'isShallow', 'shallowReactive',
    'readonly', 'register', 'registerGlobals',
    'createRouter', 'createWebHistory', 'createWebHashHistory', 'createMemoryHistory',
    'useRouter', 'isNavigationFailure', 'NavigationFailureType', 'a11y', 'styles'
];

function gzipSize(text) {
    return zlib.gzipSync(Buffer.from(text), { level: 9 }).length;
}
function kb(bytes) {
    return (bytes / 1024).toFixed(2) + ' KB';
}
function write(file, content) {
    if (content == null) return;
    fs.writeFileSync(path.join(dist, file), content);
    const size = Buffer.byteLength(content);
    console.log(`  ${file.padEnd(22)} ${kb(size).padStart(9)}  gzip ${kb(gzipSize(content))}`);
}

/** Превратить UMD-исходник в самодостаточный ESM без CJS-обёртки. */
function toEsmSource(src) {
    const start = src.indexOf('(function (global, factory) {');
    const strictAt = src.indexOf("'use strict';", start);
    const end = src.lastIndexOf('\n    return api;\n});');
    if (start < 0 || strictAt < 0 || end < 0) {
        throw new Error('Не удалось выделить factory из pulse.js');
    }
    const body = src.slice(strictAt + "'use strict';".length, end);
    const exports = ESM_EXPORTS
        .map(name => `export const ${name} = Pulse.${name};`)
        .join('\n');
    return `const global = typeof globalThis !== 'undefined' ? globalThis : {};\n` +
        `const Pulse = (function () {\n    'use strict';${body}\n    return api;\n})();\n\n` +
        `${exports}\nexport default Pulse;\n`;
}

async function main() {
    let esbuild;
    let terser;
    try {
        esbuild = require('esbuild');
        terser = require('terser');
    } catch (_) {
        console.error('Для сборки нужны devDependencies: npm install');
        process.exit(1);
    }
    fs.mkdirSync(dist, { recursive: true });
    console.log(`Pulse ${pkg.version}`);
    write('pulse.js', source);

    /* ESM: тот же код без UMD-обёртки. */
    const esmDev = await esbuild.transform(toEsmSource(source), {
        loader: 'js',
        format: 'esm',
        target: 'es2019',
        sourcefile: 'pulse.esm.mjs',
        sourcemap: 'external',
        sourcesContent: false,
        banner: banner
    });
    write('pulse.esm.mjs', esmDev.code);
    write('pulse.esm.mjs.map', esmDev.map);

    const esmProd = await esbuild.transform(toEsmSource(devOff), {
        loader: 'js',
        format: 'esm',
        target: 'es2019',
        sourcefile: 'pulse.esm.mjs',
        sourcemap: 'external',
        sourcesContent: false,
        minify: true,
        banner: banner
    });
    write('pulse.esm.min.mjs', esmProd.code);
    write('pulse.esm.min.mjs.map', esmProd.map);

    /* UMD prod: __DEV__ = false + terser. */
    const minified = await terser.minify(devOff, {
        compress: {
            passes: 3,
            unsafe: true,
            pure_getters: true,
            toplevel: true
        },
        mangle: { toplevel: true },
        format: { comments: false },
        sourceMap: {
            filename: 'pulse.min.js',
            url: 'pulse.min.js.map',
            includeSources: false
        }
    });
    if (minified.error) throw minified.error;
    write('pulse.min.js', banner + minified.code);
    write('pulse.min.js.map', minified.map);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
