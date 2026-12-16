#!/usr/bin/env node
'use strict';
/* Проверка бюджета prod-сборки.
 * База 1.0 укладывалась в 20 KB; в 1.1 добавлены роутер, a11y и стили,
 * поэтому бюджет поднят до 37 KB. Для строгой проверки используйте
 * PULSE_SIZE_BUDGET=15360 npm run size. */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
const files = ['dist/pulse.min.js', 'dist/pulse.esm.min.mjs'];
const budget = Number(process.env.PULSE_SIZE_BUDGET || 37 * 1024);
let failed = false;

for (const file of files) {
    const full = path.join(root, file);
    if (!fs.existsSync(full)) {
        console.error(`Нет файла ${file}. Сначала: npm run build`);
        process.exit(1);
    }
    const bytes = zlib.gzipSync(fs.readFileSync(full), { level: 9 }).length;
    const ok = bytes <= budget;
    if (!ok) failed = true;
    console.log(`${ok ? 'OK  ' : 'OVER'} ${file}: ${(bytes / 1024).toFixed(2)} KB gzip ` +
        `(бюджет ${(budget / 1024).toFixed(0)} KB)`);
}

if (failed) {
    console.error('Бюджет размера превышен. Уменьшите prod-сборку или осознанно поднимите PULSE_SIZE_BUDGET.');
    process.exit(1);
}
