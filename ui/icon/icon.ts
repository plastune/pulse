import Pulse from "../../pulse.js";
import uiCss from "../ui.css?raw";

Pulse.styles.inject(uiCss, { key: 'ui-base' });

const icons: Record<string, string> = {
    plus:  '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
    trash: '<svg viewBox="0 0 16 16"><path d="M3 5v10M5 5V3h6v2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>',
    arrow: '<svg viewBox="0 0 16 16"><path d="M4 8h8M8 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    check: '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.5 3.5 6.5-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
};

/** Возвращает фактические размеры: `size` перекрывает width/height. */
function resolveIconSize(props: any) {
    if (props.size != null) return { width: props.size, height: props.size };
    return {
        width: props.width != null ? props.width : undefined,
        height: props.height != null ? props.height : undefined
    };
}

export const icon = Pulse.component({
    $name: 'ui-icon',
    $props: {
        data: { type: String, required: true },
        width: { type: [Number, String] },
        height: { type: [Number, String] },
        size: { type: [Number, String] },
        fill: { type: String, default: 'currentColor' },
        stroke: { type: String, default: 'none' },
        color: { type: String, default: 'currentColor' },
        className: { type: String, default: '' },
        style: { type: Object, default: {} }
    },
    $computed: {
        classAttr(this: any) {
            return this.$props.className || '';
        },
        iconData(this: any) {
            const v = this.$props.data;
            return v ? (icons[v] || v) : '';
        },
        iconStyle(this: any) {
            const p = this.$props;
            const size = resolveIconSize(p);
            const style = {
                ...(size.width != null ? { width: String(size.width) } : {}),
                ...(size.height != null ? { height: String(size.height) } : {}),
                fill: p.fill,
                stroke: p.stroke,
                color: p.color
            };
            return { ...style, ...(p.style || {}) };
        }
    },
    $html: '<span data-html="iconData" data-style="iconStyle" data-class="classAttr"></span>'
});
