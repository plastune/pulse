#!/usr/bin/env node
'use strict';
/* Проверка бюджета prod-сборки. По умолчанию 15 KB gzip (ТЗ, этап 1). */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
const files = ['dist/pulse.min.js', 'dist/pulse.esm.min.js'];
const budget = Number(process.env.PULSE_SIZE_BUDGET || 15 * 1024);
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
