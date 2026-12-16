/*!
 * Pulsar 1.1 — компактный генератор utility-CSS для Pulse.
 * Может использоваться отдельно или подключаться через Pulse.styles.use().
 * vars и rules можно расширять или заменять через configure()/create().
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) {
        root.Pulsar = api;
        if (root.Pulse && root.Pulse.styles && typeof root.Pulse.styles.use === 'function') {
            try { root.Pulse.styles.use(api); } catch (_) { /* ignore */ }
        }
    }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this, function () {
    'use strict';

const defaultVars = {
    '$base-content': 'var(--base-content)',
    '$base-additional': 'var(--base-additional)',
    '$base-opacity': 'var(--base-opacity)',
    '$base-100': 'var(--base-100)',
    '$base-200': 'var(--base-200)',
    '$base-300': 'var(--base-300)',
    '$base': 'var(--base)',
    '$primary-content': 'var(--primary-content)',
    '$primary': 'var(--primary)',
    '$secondary-content': 'var(--secondary-content)',
    '$secondary': 'var(--secondary)',
    '$accent-content': 'var(--accent-content)',
    '$accent': 'var(--accent)',
    '$neutral-content': 'var(--neutral-content)',
    '$neutral': 'var(--neutral)',
    '$info-content': 'var(--info-content)',
    '$info': 'var(--info)',
    '$success-content': 'var(--success-content)',
    '$success': 'var(--success)',
    '$warning-content': 'var(--warning-content)',
    '$warning': 'var(--warning)',
    '$error-content': 'var(--error-content)',
    '$error': 'var(--error)',
    '$transparent': 'var(--transparent)',
    '$radius-selector': 'var(--radius-selector)',
    '$radius-field': 'var(--radius-field)',
    '$radius-box': 'var(--radius-box)',
    '$size-selector': 'var(--size-selector)',
    '$size-field': 'var(--size-field)',
    '$border': 'var(--border)',
    '$border-box': 'var(--border-box)',
    '$depth': 'var(--depth)',
    '$noise': 'var(--noise)',
}

const defaultRules = {
    // ========== ОТСТУПЫ ==========
    'p-$': [['padding', '$rem']],
    'pt-$': [['padding-top', '$rem']],
    'pr-$': [['padding-right', '$rem']],
    'pb-$': [['padding-bottom', '$rem']],
    'pl-$': [['padding-left', '$rem']],
    'px-$': [['padding-left', '$rem'], ['padding-right', '$rem']],
    'py-$': [['padding-top', '$rem'], ['padding-bottom', '$rem']],
    'm-auto': [['margin', 'auto']],
    'm-$': [['margin', '$rem']],
    'mt-$': [['margin-top', '$rem']],
    'mr-$': [['margin-right', '$rem']],
    'mb-$': [['margin-bottom', '$rem']],
    'ml-$': [['margin-left', '$rem']],
    'mx-$': [['margin-left', '$rem'], ['margin-right', '$rem']],
    'my-$': [['margin-top', '$rem'], ['margin-bottom', '$rem']],
    'gap-$': [['gap', '$rem']],
    'gap-x-$': [['column-gap', '$rem']],
    'gap-y-$': [['row-gap', '$rem']],

    // ========== РАЗМЕРЫ ==========
    'w-full': [['width', '100%']],
    'w-$': [['width', '$rem']],
    'h-full': [['height', '100vh']],
    'h-$': [['height', '$rem']],
    'min-w-$': [['min-width', '$rem']],
    'max-w-$': [['max-width', '$rem']],
    'min-h-$': [['min-height', '$rem']],
    'max-h-$': [['max-height', '$rem']],
    'size-$': [['width', '$rem'], ['height', '$rem']],

    // ========== ТЕКСТ ==========
    'text-$': [['font-size', '$rem']],
    'text-left': [['text-align', 'left']],
    'text-center': [['text-align', 'center']],
    'text-right': [['text-align', 'right']],
    'text-justify': [['text-align', 'justify']],
    'text-start': [['text-align', 'start']],
    'text-end': [['text-align', 'end']],
    'font-thin': [['font-weight', '100']],
    'font-light': [['font-weight', '300']],
    'font-normal': [['font-weight', '400']],
    'font-medium': [['font-weight', '500']],
    'font-semibold': [['font-weight', '600']],
    'font-bold': [['font-weight', '700']],
    'font-black': [['font-weight', '900']],
    'leading-$': [['line-height', '$']],
    'tracking-$': [['letter-spacing', '$']],
    'italic': [['font-style', 'italic']],
    'not-italic': [['font-style', 'normal']],
    'uppercase': [['text-transform', 'uppercase']],
    'lowercase': [['text-transform', 'lowercase']],
    'capitalize': [['text-transform', 'capitalize']],
    'normal-case': [['text-transform', 'none']],
    'underline': [['text-decoration-line', 'underline']],
    'line-through': [['text-decoration-line', 'line-through']],
    'no-underline': [['text-decoration-line', 'none']],
    'underline-offset-$': [['text-underline-offset', '$']],
    'decoration-$': [['text-decoration-color', '$']],
    'whitespace-normal': [['white-space', 'normal']],
    'whitespace-nowrap': [['white-space', 'nowrap']],
    'whitespace-pre': [['white-space', 'pre']],
    'break-normal': [['overflow-wrap', 'normal'], ['word-break', 'normal']],
    'break-words': [['overflow-wrap', 'break-word']],
    'break-all': [['word-break', 'break-all']],
    'truncate': [['overflow', 'hidden'], ['text-overflow', 'ellipsis'], ['white-space', 'nowrap']],

    // ========== ЦВЕТА ==========
    'color-$': [['color', '$']],
    'bg-none': [['background', 'none']],
    'bg-$': [['background-color', '$']],
    'border-color-$': [['border-color', '$']],
    'outline-color-$': [['outline-color', '$']],
    'accent-$': [['accent-color', '$']],
    'caret-$': [['caret-color', '$']],

    // ========== ФОН ==========
    'bg-repeat': [['background-repeat', 'repeat']],
    'bg-no-repeat': [['background-repeat', 'no-repeat']],
    'bg-repeat-x': [['background-repeat', 'repeat-x']],
    'bg-repeat-y': [['background-repeat', 'repeat-y']],
    'bg-repeat-round': [['background-repeat', 'round']],
    'bg-repeat-space': [['background-repeat', 'space']],
    'bg-position-$': [['background-position', '$']],
    'bg-size-$': [['background-size', '$']],
    'bg-size-cover': [['background-size', 'cover']],
    'bg-size-contain': [['background-size', 'contain']],
    'bg-attachment-fixed': [['background-attachment', 'fixed']],
    'bg-attachment-scroll': [['background-attachment', 'scroll']],
    'bg-attachment-local': [['background-attachment', 'local']],
    'bg-blend-normal': [['background-blend-mode', 'normal']],
    'bg-blend-multiply': [['background-blend-mode', 'multiply']],
    'bg-blend-screen': [['background-blend-mode', 'screen']],
    'bg-blend-overlay': [['background-blend-mode', 'overlay']],

    // ========== ГРАНИЦЫ ==========
    'border-t-$': [['border-top-width', '$rem']],
    'border-r-$': [['border-right-width', '$rem']],
    'border-b-$': [['border-bottom-width', '$rem']],
    'border-l-$': [['border-left-width', '$rem']],
    'border-x-$': [['border-left-width', '$rem'], ['border-right-width', '$rem']],
    'border-y-$': [['border-top-width', '$rem'], ['border-bottom-width', '$rem']],
    'border-solid': [['border-style', 'solid']],
    'border-dashed': [['border-style', 'dashed']],
    'border-dotted': [['border-style', 'dotted']],
    'border-double': [['border-style', 'double']],
    'border-none': [['border-style', 'none']],
    'border-$': [['border-width', '$rem']],
    'rounded-t-$': [['border-top-left-radius', '$rem'], ['border-top-right-radius', '$rem']],
    'rounded-r-$': [['border-top-right-radius', '$rem'], ['border-bottom-right-radius', '$rem']],
    'rounded-b-$': [['border-bottom-right-radius', '$rem'], ['border-bottom-left-radius', '$rem']],
    'rounded-l-$': [['border-top-left-radius', '$rem'], ['border-bottom-left-radius', '$rem']],
    'rounded-tl-$': [['border-top-left-radius', '$rem']],
    'rounded-tr-$': [['border-top-right-radius', '$rem']],
    'rounded-br-$': [['border-bottom-right-radius', '$rem']],
    'rounded-bl-$': [['border-bottom-left-radius', '$rem']],
    'rounded-$': [['border-radius', '$rem']],

    'outline-$': [['outline-width', '$']],
    'outline-offset-$': [['outline-offset', '$']],
    'outline-dashed': [['outline-style', 'dashed']],
    'outline-dotted': [['outline-style', 'dotted']],
    'outline-double': [['outline-style', 'double']],
    'outline-solid': [['outline-style', 'solid']],

    // ========== ПОЗИЦИОНИРОВАНИЕ ==========
    'static': [['position', 'static']],
    'fixed': [['position', 'fixed']],
    'absolute': [['position', 'absolute']],
    'relative': [['position', 'relative']],
    'sticky': [['position', 'sticky']],
    'top-$': [['top', '$rem']],
    'right-$': [['right', '$rem']],
    'bottom-$': [['bottom', '$rem']],
    'left-$': [['left', '$rem']],
    'z-$': [['z-index', '$']],
    'inset-$': [['top', '$rem'], ['right', '$rem'], ['bottom', '$rem'], ['left', '$rem']],
    'inset-x-$': [['left', '$rem'], ['right', '$rem']],
    'inset-y-$': [['top', '$rem'], ['bottom', '$rem']],

    // ========== DISPLAY ==========
    'block': [['display', 'block']],
    'inline': [['display', 'inline']],
    'inline-block': [['display', 'inline-block']],
    'flex': [['display', 'flex']],
    'inline-flex': [['display', 'inline-flex']],
    'grid': [['display', 'grid']],
    'inline-grid': [['display', 'inline-grid']],
    'table': [['display', 'table']],
    'table-row': [['display', 'table-row']],
    'table-cell': [['display', 'table-cell']],
    'hidden': [['display', 'none']],

    // ========== FLEXBOX ==========
    'flex-row': [['flex-direction', 'row']],
    'flex-col': [['flex-direction', 'column']],
    'flex-row-reverse': [['flex-direction', 'row-reverse']],
    'flex-col-reverse': [['flex-direction', 'column-reverse']],
    'flex-wrap': [['flex-wrap', 'wrap']],
    'flex-nowrap': [['flex-wrap', 'nowrap']],
    'flex-wrap-reverse': [['flex-wrap', 'wrap-reverse']],
    'justify-start': [['justify-content', 'flex-start']],
    'justify-end': [['justify-content', 'flex-end']],
    'justify-center': [['justify-content', 'center']],
    'justify-between': [['justify-content', 'space-between']],
    'justify-around': [['justify-content', 'space-around']],
    'justify-evenly': [['justify-content', 'space-evenly']],
    'items-start': [['align-items', 'flex-start']],
    'items-end': [['align-items', 'flex-end']],
    'items-center': [['align-items', 'center']],
    'items-baseline': [['align-items', 'baseline']],
    'items-stretch': [['align-items', 'stretch']],
    'content-start': [['align-content', 'flex-start']],
    'content-end': [['align-content', 'flex-end']],
    'content-center': [['align-content', 'center']],
    'content-between': [['align-content', 'space-between']],
    'content-around': [['align-content', 'space-around']],
    'content-evenly': [['align-content', 'space-evenly']],
    'flex-1': [['flex', '1 1 0%']],
    'flex-auto': [['flex', '1 1 auto']],
    'flex-initial': [['flex', '0 1 auto']],
    'flex-none': [['flex', 'none']],
    'flex-grow': [['flex-grow', '1']],
    'flex-grow-0': [['flex-grow', '0']],
    'flex-shrink': [['flex-shrink', '1']],
    'flex-shrink-0': [['flex-shrink', '0']],
    'order-$': [['order', '$']],

    // ========== GRID ==========
    'grid-cols-$': [['grid-template-columns', (num) => '1fr '.repeat(num)]],
    'grid-rows-$': [['grid-template-rows', '$']],
    'col-span-$': [['grid-column', 'span $ / span $']],
    'row-span-$': [['grid-row', 'span $ / span $']],
    'col-start-$': [['grid-column-start', '$']],
    'col-end-$': [['grid-column-end', '$']],
    'row-start-$': [['grid-row-start', '$']],
    'row-end-$': [['grid-row-end', '$']],
    'grid-flow-row': [['grid-auto-flow', 'row']],
    'grid-flow-col': [['grid-auto-flow', 'column']],
    'grid-flow-dense': [['grid-auto-flow', 'dense']],
    'auto-cols-$': [['grid-auto-columns', '$']],
    'auto-rows-$': [['grid-auto-rows', '$']],
    'justify-items-start': [['justify-items', 'start']],
    'justify-items-end': [['justify-items', 'end']],
    'justify-items-center': [['justify-items', 'center']],
    'justify-items-stretch': [['justify-items', 'stretch']],
    'justify-self-auto': [['justify-self', 'auto']],
    'justify-self-start': [['justify-self', 'start']],
    'justify-self-end': [['justify-self', 'end']],
    'justify-self-center': [['justify-self', 'center']],
    'justify-self-stretch': [['justify-self', 'stretch']],

    // ========== ВЫРАВНИВАНИЕ ==========
    'float-start': [['float', 'inline-start']],
    'float-end': [['float', 'inline-end']],
    'float-left': [['float', 'left']],
    'float-right': [['float', 'right']],
    'float-none': [['float', 'none']],
    'clear-left': [['clear', 'left']],
    'clear-right': [['clear', 'right']],
    'clear-both': [['clear', 'both']],
    'clear-none': [['clear', 'none']],
    'align-baseline': [['vertical-align', 'baseline']],
    'align-top': [['vertical-align', 'top']],
    'align-middle': [['vertical-align', 'middle']],
    'align-bottom': [['vertical-align', 'bottom']],
    'align-text-top': [['vertical-align', 'text-top']],
    'align-text-bottom': [['vertical-align', 'text-bottom']],
    'align-sub': [['vertical-align', 'sub']],
    'align-super': [['vertical-align', 'super']],

    // ========== OVERFLOW ==========
    'overflow-auto': [['overflow', 'auto']],
    'overflow-hidden': [['overflow', 'hidden']],
    'overflow-visible': [['overflow', 'visible']],
    'overflow-scroll': [['overflow', 'scroll']],
    'overflow-x-auto': [['overflow-x', 'auto']],
    'overflow-y-auto': [['overflow-y', 'auto']],
    'overflow-x-hidden': [['overflow-x', 'hidden']],
    'overflow-y-hidden': [['overflow-y', 'hidden']],
    'overflow-x-scroll': [['overflow-x', 'scroll']],
    'overflow-y-scroll': [['overflow-y', 'scroll']],
    'overflow-x-clip': [['overflow-x', 'clip']],
    'overflow-y-clip': [['overflow-y', 'clip']],
    'overscroll-auto': [['overscroll-behavior', 'auto']],
    'overscroll-contain': [['overscroll-behavior', 'contain']],
    'overscroll-none': [['overscroll-behavior', 'none']],

    // ========== ЭФФЕКТЫ ==========
    'shadow-$': [['box-shadow', '$']],
    'shadow-sm': [['box-shadow', '0 1px 2px 0 rgb(0 0 0 / 0.05)']],
    'shadow': [['box-shadow', '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)']],
    'shadow-md': [['box-shadow', '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)']],
    'shadow-lg': [['box-shadow', '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)']],
    'shadow-xl': [['box-shadow', '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)']],
    'shadow-2xl': [['box-shadow', '0 25px 50px -12px rgb(0 0 0 / 0.25)']],
    'shadow-inner': [['box-shadow', 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)']],
    'shadow-none': [['box-shadow', 'none']],
    'opacity-$': [['opacity', '$']],
    'blur-$': [['filter', 'blur($)']],
    'blur-none': [['filter', 'blur(0)']],
    'brightness-$': [['filter', 'brightness($)']],
    'contrast-$': [['filter', 'contrast($)']],
    'grayscale': [['filter', 'grayscale(100%)']],
    'grayscale-0': [['filter', 'grayscale(0)']],
    'invert': [['filter', 'invert(100%)']],
    'invert-0': [['filter', 'invert(0)']],
    'saturate-$': [['filter', 'saturate($)']],
    'sepia': [['filter', 'sepia(100%)']],
    'sepia-0': [['filter', 'sepia(0)']],
    'drop-shadow-$': [['filter', 'drop-shadow($)']],
    'backdrop-blur-$': [['backdrop-filter', 'blur($rem)']],
    'backdrop-brightness-$': [['backdrop-filter', 'brightness($%)']],
    'backdrop-contrast-$': [['backdrop-filter', 'contrast($%)']],
    'backdrop-grayscale-$': [['backdrop-filter', 'grayscale($%)']],
    'backdrop-invert-$': [['backdrop-filter', 'invert($%)']],
    'backdrop-opacity-$': [['backdrop-filter', 'opacity($%)']],
    'backdrop-saturate-$': [['backdrop-filter', 'saturate($%)']],
    'backdrop-sepia-$': [['backdrop-filter', 'sepia($%)']],
    'backdrop-hue-rotate-$': [['backdrop-filter', 'hue-rotate($deg)']],

    // ========== КУРСОР ==========
    'cursor-$': [['cursor', '$']],

    // ========== ТРАНСФОРМАЦИИ ==========
    'rotate-$': [['transform', 'rotate($deg)']],
    'scale-$': [['transform', 'scale($)']],
    'scale-x-$': [['transform', 'scaleX($)']],
    'scale-y-$': [['transform', 'scaleY($)']],
    'translate-x-$': [['transform', 'translateX($)']],
    'translate-y-$': [['transform', 'translateY($)']],
    'skew-x-$': [['transform', 'skewX($deg)']],
    'skew-y-$': [['transform', 'skewY($deg)']],
    'origin-center': [['transform-origin', 'center']],
    'origin-top': [['transform-origin', 'top']],
    'origin-top-right': [['transform-origin', 'top right']],
    'origin-right': [['transform-origin', 'right']],
    'origin-bottom-right': [['transform-origin', 'bottom right']],
    'origin-bottom': [['transform-origin', 'bottom']],
    'origin-bottom-left': [['transform-origin', 'bottom left']],
    'origin-left': [['transform-origin', 'left']],
    'origin-top-left': [['transform-origin', 'top left']],

    // ========== ПЕРЕХОДЫ ==========
    'transition-all': [['transition-property', 'all']],
    'transition': [['transition-property', 'color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter, backdrop-filter']],
    'transition-colors': [['transition-property', 'color, background-color, border-color, text-decoration-color, fill, stroke']],
    'transition-opacity': [['transition-property', 'opacity']],
    'transition-shadow': [['transition-property', 'box-shadow']],
    'transition-transform': [['transition-property', 'transform']],
    'duration-$': [['transition-duration', '$ms']],
    'ease-linear': [['transition-timing-function', 'linear']],
    'ease-in': [['transition-timing-function', 'cubic-bezier(0.4, 0, 1, 1)']],
    'ease-out': [['transition-timing-function', 'cubic-bezier(0, 0, 0.2, 1)']],
    'ease-in-out': [['transition-timing-function', 'cubic-bezier(0.4, 0, 0.2, 1)']],
    'delay-$': [['transition-delay', '$ms']],

    // ========== АНИМАЦИИ ==========
    'animate-spin': [['animation', 'spin 1s linear infinite']],
    'animate-ping': [['animation', 'ping 1s cubic-bezier(0, 0, 0.2, 1) infinite']],
    'animate-pulse': [['animation', 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite']],
    'animate-bounce': [['animation', 'bounce 1s infinite']],

    // ========== ПРОЧЕЕ ==========
    'select-none': [['user-select', 'none']],
    'select-text': [['user-select', 'text']],
    'select-all': [['user-select', 'all']],
    'select-auto': [['user-select', 'auto']],
    'resize-none': [['resize', 'none']],
    'resize': [['resize', 'both']],
    'resize-y': [['resize', 'vertical']],
    'resize-x': [['resize', 'horizontal']],
    'list-none': [['list-style-type', 'none']],
    'list-disc': [['list-style-type', 'disc']],
    'list-decimal': [['list-style-type', 'decimal']],
    'list-inside': [['list-style-position', 'inside']],
    'list-outside': [['list-style-position', 'outside']],
    'appearance-none': [['appearance', 'none']],
    'pointer-events-none': [['pointer-events', 'none']],
    'pointer-events-auto': [['pointer-events', 'auto']],
    'outline-none': [['outline', '2px solid transparent'], ['outline-offset', '2px']],
    'ring-$': [['--ring-width', '$'], ['box-shadow', '0 0 0 var(--ring-width) var(--ring-color, currentColor)']],
    'ring-inset': [['box-shadow', 'inset 0 0 0 var(--ring-width) var(--ring-color, currentColor)']],
    'ring-offset-$': [['--ring-offset-width', '$']],
    'isolate': [['isolation', 'isolate']],
    'isolation-auto': [['isolation', 'auto']],
    'mix-blend-normal': [['mix-blend-mode', 'normal']],
    'mix-blend-multiply': [['mix-blend-mode', 'multiply']],
    'mix-blend-screen': [['mix-blend-mode', 'screen']],
    'mix-blend-overlay': [['mix-blend-mode', 'overlay']],
    'mix-blend-darken': [['mix-blend-mode', 'darken']],
    'mix-blend-lighten': [['mix-blend-mode', 'lighten']],
    'mix-blend-color-dodge': [['mix-blend-mode', 'color-dodge']],
    'mix-blend-color-burn': [['mix-blend-mode', 'color-burn']],
    'mix-blend-hard-light': [['mix-blend-mode', 'hard-light']],
    'mix-blend-soft-light': [['mix-blend-mode', 'soft-light']],
    'mix-blend-difference': [['mix-blend-mode', 'difference']],
    'mix-blend-exclusion': [['mix-blend-mode', 'exclusion']],
    'mix-blend-hue': [['mix-blend-mode', 'hue']],
    'mix-blend-saturation': [['mix-blend-mode', 'saturation']],
    'mix-blend-color': [['mix-blend-mode', 'color']],
    'mix-blend-luminosity': [['mix-blend-mode', 'luminosity']],

    // ========== МЕДИА И АДАПТИВ ==========
    'container': [['width', '100%'], ['margin-left', 'auto'], ['margin-right', 'auto']],
    'sr-only': [
        ['position', 'absolute'],
        ['width', '1px'],
        ['height', '1px'],
        ['padding', '0'],
        ['margin', '-1px'],
        ['overflow', 'hidden'],
        ['clip', 'rect(0, 0, 0, 0)'],
        ['white-space', 'nowrap'],
        ['border-width', '0']
    ],
    'not-sr-only': [
        ['position', 'static'],
        ['width', 'auto'],
        ['height', 'auto'],
        ['padding', '0'],
        ['margin', '0'],
        ['overflow', 'visible'],
        ['clip', 'auto'],
        ['white-space', 'normal']
    ]
};

/* =========================================================================
   Конфигурация и инстансы Pulsar
   ========================================================================= */

const PULSAR_VERSION = '1.1.0';

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function cloneVars(source) {
    const output = {};
    if (!source) return output;
    for (const key of Object.keys(source)) {
        if (source[key] == null) continue;
        output[key] = String(source[key]);
    }
    return output;
}

function normalizeDeclaration(entry) {
    if (!Array.isArray(entry) || entry.length < 2) {
        throw new TypeError('Pulsar: декларация должна быть парой [property, value]');
    }
    const property = entry[0];
    const value = entry[1];
    if (typeof property !== 'string' || !property) {
        throw new TypeError('Pulsar: CSS-свойство должно быть непустой строкой');
    }
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'function') {
        throw new TypeError('Pulsar: значение "' + property + '" должно быть строкой, числом или функцией');
    }
    return [property, value];
}

function normalizeRule(definition) {
    if (Array.isArray(definition)) {
        if (!definition.length) return [];
        if (typeof definition[0] === 'string') return [normalizeDeclaration(definition)];
        return definition.map(normalizeDeclaration);
    }
    if (isPlainObject(definition)) {
        return Object.keys(definition).map(function (property) {
            return normalizeDeclaration([property, definition[property]]);
        });
    }
    throw new TypeError('Pulsar: правило должно быть массивом пар [property, value] или объектом');
}

function validatePattern(pattern) {
    if (typeof pattern !== 'string' || !pattern) {
        throw new TypeError('Pulsar: имя правила должно быть непустой строкой');
    }
    if (pattern.split('$').length > 2) {
        throw new TypeError('Pulsar: шаблон "' + pattern + '" может содержать только один "$"');
    }
    return pattern;
}

function normalizeRules(input) {
    const output = {};
    if (!input) return output;
    for (const pattern of Object.keys(input)) {
        validatePattern(pattern);
        output[pattern] = normalizeRule(input[pattern]);
    }
    return output;
}

function cloneRules(source) {
    const output = {};
    if (!source) return output;
    for (const pattern of Object.keys(source)) {
        output[pattern] = normalizeRule(source[pattern]);
    }
    return output;
}

function mergeVars(target, source) {
    const next = cloneVars(target);
    if (source) Object.assign(next, cloneVars(source));
    return next;
}

function mergeRules(target, source) {
    const next = cloneRules(target);
    if (source) Object.assign(next, normalizeRules(source));
    return next;
}

function orderedVarKeys(vars) {
    return Object.keys(vars).sort(function (a, b) { return b.length - a.length; });
}

function compileRules(rules) {
    const exact = new Set();
    const dynamic = [];
    let order = 0;
    for (const pattern of Object.keys(rules)) {
        const index = pattern.indexOf('$');
        if (index >= 0) {
            dynamic.push({
                pattern: pattern,
                prefix: pattern.slice(0, index),
                suffix: pattern.slice(index + 1),
                order: order++
            });
        } else {
            exact.add(pattern);
        }
    }
    dynamic.sort(function (a, b) {
        const length = (b.prefix.length + b.suffix.length) - (a.prefix.length + a.suffix.length);
        return length || (a.order - b.order);
    });
    return { exact: exact, dynamic: dynamic };
}

function matchRule(alias, rules, compiled) {
    if (compiled.exact.has(alias)) {
        return { definition: rules[alias], dynamic: null };
    }
    for (const item of compiled.dynamic) {
        if (alias.length < item.prefix.length + item.suffix.length) continue;
        if (!alias.startsWith(item.prefix) || !alias.endsWith(item.suffix)) continue;
        return {
            definition: rules[item.pattern],
            dynamic: alias.slice(item.prefix.length, alias.length - item.suffix.length)
        };
    }
    return null;
}

const EXPLICIT_UNIT = /(?:%|px|rem|em|vh|vw|vmin|vmax|ch|ex|fr|s|ms|deg|rad|turn|cm|mm|in|pt|pc|q)$/i;
const VALUE_FUNCTION = /^(?:var|calc|clamp|min|max|env|url)\(/i;
const KEYWORD_VALUE = /^(?:auto|inherit|initial|unset|revert|revert-layer|none|normal|transparent|currentcolor|fit-content|max-content|min-content)$/i;

function hasExplicitUnit(value) {
    return EXPLICIT_UNIT.test(value) || VALUE_FUNCTION.test(value) || KEYWORD_VALUE.test(value);
}

function templateValue(template, dynamic) {
    if (typeof template === 'function') return template(dynamic == null ? '' : dynamic);
    if (dynamic == null) return String(template);
    const text = String(template);
    if (text === '$') return dynamic;
    if (text.startsWith('$')) {
        const suffix = text.slice(1);
        if (!suffix) return dynamic;
        return hasExplicitUnit(dynamic) ? dynamic : dynamic + suffix;
    }
    return text.split('$').join(dynamic);
}

/**
 * Преобразование объекта стилей в CSS.
 *
 * @param {Object} styles
 * @returns {string}
 */
function css(styles) {
    let output = '';
    for (const key of Object.keys(styles || {})) {
        const value = styles[key];
        if (typeof value === 'string') output += key + ' ' + value;
        else output += key + ' {' + css(value) + '}';
    }
    return output;
}

/**
 * Создать изолированный инстанс Pulsar.
 *
 * @param {Object} [options]
 * @param {Object} [options.vars]       пользовательские переменные
 * @param {Object} [options.rules]      пользовательские правила
 * @param {boolean} [options.extend]    true — дополнить готовые правила пакета (по умолчанию),
 *                                      false — начать с пустых vars/rules
 * @param {Object} [options.base]       другой инстанс, чьи vars/rules взять за основу
 * @returns {Object}
 */
function createPulsar(options) {
    options = options || {};

    const vars = {};
    const rules = {};
    let varKeysCache = null;
    let patternCache = null;

    function invalidate() {
        varKeysCache = null;
        patternCache = null;
    }

    function replaceMap(target, source) {
        for (const key of Object.keys(target)) delete target[key];
        Object.assign(target, source);
    }

    function activeVarKeys() {
        if (!varKeysCache) varKeysCache = orderedVarKeys(vars);
        return varKeysCache;
    }

    function activePatterns() {
        if (!patternCache) patternCache = compileRules(rules);
        return patternCache;
    }

    const varsProxy = new Proxy(vars, {
        set(target, key, value) {
            target[key] = value == null ? '' : String(value);
            varKeysCache = null;
            return true;
        },
        deleteProperty(target, key) {
            delete target[key];
            varKeysCache = null;
            return true;
        }
    });

    const rulesProxy = new Proxy(rules, {
        set(target, key, value) {
            validatePattern(key);
            target[key] = normalizeRule(value);
            patternCache = null;
            return true;
        },
        deleteProperty(target, key) {
            delete target[key];
            patternCache = null;
            return true;
        }
    });

    /**
     * @param {string} input
     * @param {boolean|Object} [bracesOrOptions]
     * @param {Object} [maybeOptions]
     * @returns {string}
     */
    function apply(input, bracesOrOptions, maybeOptions) {
        if (!input || typeof input !== 'string') return '';

        let braces = true;
        let overrides = maybeOptions || {};
        if (bracesOrOptions && typeof bracesOrOptions === 'object') {
            overrides = bracesOrOptions;
            braces = overrides.braces !== false;
        } else if (bracesOrOptions !== undefined) {
            braces = bracesOrOptions !== false;
        }

        let activeVars = vars;
        let activeRules = rules;
        let compiled = activePatterns();
        let varKeys = activeVarKeys();

        if (overrides && (overrides.vars || overrides.rules)) {
            const extend = overrides.extend !== false;
            if (overrides.vars) {
                activeVars = extend ? mergeVars(vars, overrides.vars) : cloneVars(overrides.vars);
            }
            if (overrides.rules) {
                activeRules = extend ? mergeRules(rules, overrides.rules) : normalizeRules(overrides.rules);
            }
            compiled = compileRules(activeRules);
            varKeys = orderedVarKeys(activeVars);
        }

        let text = input;
        for (const key of varKeys) {
            if (text.indexOf(key) < 0) continue;
            text = text.split(key).join(String(activeVars[key]));
        }

        const aliases = text.trim().split(/\s+/);
        const result = Object.create(null);

        for (const alias of aliases) {
            if (!alias) continue;
            const match = matchRule(alias, activeRules, compiled);
            if (!match || !match.definition) continue;
            for (const entry of match.definition) {
                const property = entry[0];
                const value = templateValue(entry[1], match.dynamic);
                if (value === '' || value == null) continue;
                result[property] = result[property] !== undefined
                    ? result[property] + ' ' + value
                    : value;
            }
        }

        const properties = Object.keys(result);
        if (!properties.length) return '';
        const declarations = properties.map(function (property) {
            return property + ': ' + result[property];
        });
        return braces
            ? '{' + declarations.join('; ') + ';}'
            : declarations.join('; ');
    }

    /**
     * Дополнить текущую конфигурацию.
     * @param {Object} [next]
     * @returns {Object} api
     */
    function configure(next) {
        next = next || {};
        if (next.base !== undefined) {
            replaceMap(vars, next.base && next.base.vars ? cloneVars(next.base.vars) : {});
            replaceMap(rules, next.base && next.base.rules ? normalizeRules(next.base.rules) : {});
            invalidate();
        }
        if (next.reset === true) {
            replaceMap(vars, cloneVars(defaultVars));
            replaceMap(rules, normalizeRules(defaultRules));
            invalidate();
        }
        if (next.replace === true || next.extend === false) {
            replaceMap(vars, {});
            replaceMap(rules, {});
            invalidate();
        }
        if (next.vars) {
            Object.assign(vars, cloneVars(next.vars));
            invalidate();
        }
        if (next.rules) {
            Object.assign(rules, normalizeRules(next.rules));
            invalidate();
        }
        return api;
    }

    function reset() {
        return configure({ reset: true });
    }

    /**
     * Создать дочерний инстанс. По умолчанию наследует текущие vars/rules.
     * @param {Object} [next]
     * @returns {Object}
     */
    function create(next) {
        next = next || {};
        if (next.base === undefined && next.extend !== false) {
            next = Object.assign({}, next, { base: api });
        }
        return createPulsar(next);
    }

    function setVars(next) {
        replaceMap(vars, cloneVars(next));
        invalidate();
        return api;
    }

    function setRules(next) {
        replaceMap(rules, normalizeRules(next));
        invalidate();
        return api;
    }

    const api = {
        version: PULSAR_VERSION,
        apply: apply,
        css: css,
        configure: configure,
        reset: reset,
        create: create,
        setVars: setVars,
        setRules: setRules
    };

    Object.defineProperty(api, 'vars', {
        enumerable: true,
        get: function () { return varsProxy; },
        set: function (next) { setVars(next); }
    });
    Object.defineProperty(api, 'rules', {
        enumerable: true,
        get: function () { return rulesProxy; },
        set: function (next) { setRules(next); }
    });
    Object.defineProperty(api, 'defaults', {
        enumerable: true,
        get: function () {
            return {
                vars: cloneVars(defaultVars),
                rules: normalizeRules(defaultRules)
            };
        }
    });

    /* Начальная конфигурация. */
    if (options.base) {
        setVars(options.base.vars || {});
        setRules(options.base.rules || {});
    } else if (options.extend === false) {
        setVars({});
        setRules({});
    } else {
        setVars(defaultVars);
        setRules(defaultRules);
    }
    if (options.replace === true) {
        setVars({});
        setRules({});
    }
    if (options.vars) setVars(mergeVars(vars, options.vars));
    if (options.rules) setRules(mergeRules(rules, options.rules));

    api.default = apply;
    return api;
}

const Pulsar = createPulsar({});
return Pulsar;
});
