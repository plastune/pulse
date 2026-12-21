import Pulse from "../../pulse.js";
import uiCss from "../ui.css?raw";
import buttonHtml from "./button.html?raw";
import buttonCss from "./button.css?raw";

Pulse.styles.inject(uiCss, { key: 'ui-base' });
Pulse.styles.inject(buttonCss, { key: 'ui-button' });
const icons: Record<string, string> = {
    plus:  '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
    trash: '<svg viewBox="0 0 16 16"><path d="M3 5h10M5 5V3h6v2M6 8v5M10 8v5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>',
    arrow: '<svg viewBox="0 0 16 16"><path d="M4 8h8M8 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    check: '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.5 3.5 6.5-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>'
};

export const button = Pulse.component({
    $name: 'ui-button',
    $props: {
        view:      { type: String,  default: 'normal' },
        size:      { type: String,  default: 'm' },
        pin:       { type: String,  default: '' },
        selected:  { type: Boolean, default: false },
        disabled:  { type: Boolean, default: false },
        loading:   { type: Boolean, default: false },
        width:     { type: String,  default: '' },
        onlyIcon:  { type: Boolean, default: false },
        href:      { type: String,  default: '' },
        target:    { type: String,  default: '' },
        startIcon: { type: String,  default: '' },
        endIcon:   { type: String,  default: '' },
        ariaLabel: { type: String,  default: '' }
    },
    $computed: {
        btnClass(this: any) {
            const p = this.$props;
            const c = ['button'];
            c.push('button_view_' + (p.view || 'normal'));
            c.push('button_size_' + (p.size || 'm'));
            if (p.pin) c.push('button_pin_' + p.pin);
            if (p.selected) c.push('button_selected');
            if (p.loading) c.push('button_loading');
            if (p.disabled || p.loading) c.push('button_disabled');
            if (p.width) c.push('button_width_' + p.width);
            if (p.onlyIcon) c.push('button_only-icon');
            return c.join(' ');
        },
        isLink(this: any)        { return !!this.$props.href; },
        hrefAttr(this: any)      { return this.$props.href || null; },
        targetAttr(this: any)    { return this.$props.target || null; },
        disabledAttr(this: any)  { return (this.$props.disabled || this.$props.loading) ? true : null; },
        ariaLabelAttr(this: any) { return this.$props.ariaLabel || null; },
        startIconHtml(this: any) {
            const v = this.$props.startIcon;
            return v ? (icons[v] || v) : '';
        },
        endIconHtml(this: any) {
            const v = this.$props.endIcon;
            return v ? (icons[v] || v) : '';
        },
        iconStyle(this: any) {
            const s = ({ xs: 12, s: 14, m: 16, l: 18, xl: 20 })[this.$props.size] || 16;
            return { width: s + 'px', height: s + 'px' };
        }
    },

    handleLinkClick(this: any, event: any) {
        if (this.$props.disabled || this.$props.loading) {
            event.preventDefault();
            event.stopPropagation();
        }
    },

    $html: buttonHtml
});

