import Pulse from "../../pulse.js";
import uiCss from "../ui.css?raw";
import template from "./button.html?raw";
import buttonCss from "./button.css?raw";

Pulse.styles.inject(uiCss, { key: 'ui-base' });
Pulse.styles.inject(buttonCss, { key: 'ui-button' });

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
            return v ? v : '';
        },
        endIconHtml(this: any) {
            const v = this.$props.endIcon;
            return v ? v : '';
        },
        iconStyle(this: any) {
            const s = ({ xs: 12, s: 14, m: 16, l: 18, xl: 20, xxl: 24 })[this.$props.size] || 16;
            return { width: s + 'px', height: s + 'px' };
        }
    },

    handleLinkClick(this: any, event: any) {
        if (this.$props.disabled || this.$props.loading) {
            event.preventDefault();
            event.stopPropagation();
        }
    },

    $html: template
});

