import e from"./pulse.esm.min.mjs";var t=`.ui-root {
    --ui-border-radius-xs: 3px;
    --ui-border-radius-s: 5px;
    --ui-border-radius-m: 6px;
    --ui-border-radius-l: 8px;
    --ui-border-radius-xl: 10px;

    --ui-font-family-sans: 'Inter', 'Helvetica Neue', 'Helvetica', 'Arial', sans-serif;
    --ui-font-family-monospace: 'Menlo', 'Monaco', 'Consolas', 'Liberation Mono', 'Ubuntu Mono', 'DejaVu Sans Mono', 'Courier New', 'Courier', monospace;
    --ui-text-body-font-weight: 400;
    --ui-text-body-font-family: var(--ui-font-family-sans);
    --ui-text-caption-font-weight: 400;
    --ui-text-caption-font-family: var(--ui-font-family-sans);
    --ui-text-code-font-weight: 400;
    --ui-text-code-font-family: var(--ui-font-family-monospace);
    --ui-text-display-font-weight: 600;
    --ui-text-display-font-family: var(--ui-font-family-sans);
    --ui-text-header-font-weight: 600;
    --ui-text-header-font-family: var(--ui-font-family-sans);
    --ui-text-subheader-font-weight: 600;
    --ui-text-subheader-font-family: var(--ui-font-family-sans);
    --ui-text-body-short-font-size: 13px;
    --ui-text-body-short-line-height: 16px;
    --ui-text-body-1-font-size: 13px;
    --ui-text-body-1-line-height: 18px;
    --ui-text-body-2-font-size: 15px;
    --ui-text-body-2-line-height: 20px;
    --ui-text-body-3-font-size: 17px;
    --ui-text-body-3-line-height: 24px;
    --ui-text-caption-1-font-size: 9px;
    --ui-text-caption-1-line-height: 12px;
    --ui-text-caption-2-font-size: 11px;
    --ui-text-caption-2-line-height: 16px;
    --ui-text-code-1-font-size: 12px;
    --ui-text-code-1-line-height: 18px;
    --ui-text-code-inline-1-font-size: 12px;
    --ui-text-code-inline-1-line-height: 14px;
    --ui-text-code-2-font-size: 14px;
    --ui-text-code-2-line-height: 20px;
    --ui-text-code-inline-2-font-size: 14px;
    --ui-text-code-inline-2-line-height: 16px;
    --ui-text-code-3-font-size: 16px;
    --ui-text-code-3-line-height: 24px;
    --ui-text-code-inline-3-font-size: 16px;
    --ui-text-code-inline-3-line-height: 20px;
    --ui-text-display-1-font-size: 28px;
    --ui-text-display-1-line-height: 36px;
    --ui-text-display-2-font-size: 32px;
    --ui-text-display-2-line-height: 40px;
    --ui-text-display-3-font-size: 40px;
    --ui-text-display-3-line-height: 48px;
    --ui-text-display-4-font-size: 48px;
    --ui-text-display-4-line-height: 52px;
    --ui-text-header-1-font-size: 20px;
    --ui-text-header-1-line-height: 24px;
    --ui-text-header-2-font-size: 24px;
    --ui-text-header-2-line-height: 28px;
    --ui-text-subheader-1-font-size: 13px;
    --ui-text-subheader-1-line-height: 18px;
    --ui-text-subheader-2-font-size: 15px;
    --ui-text-subheader-2-line-height: 20px;
    --ui-text-subheader-3-font-size: 17px;
    --ui-text-subheader-3-line-height: 24px;
}

.ui_theme_light {
    --ui-color-private-white-20: rgb(255 255 255 / 0.02);
    --ui-color-private-white-50: rgb(255 255 255 / 0.05);
    --ui-color-private-white-70: rgb(255 255 255 / 0.07);
    --ui-color-private-white-100: rgb(255 255 255 / 0.1);
    --ui-color-private-white-150: rgb(255 255 255 / 0.15);
    --ui-color-private-white-200: rgb(255 255 255 / 0.2);
    --ui-color-private-white-250: rgb(255 255 255 / 0.25);
    --ui-color-private-white-300: rgb(255 255 255 / 0.3);
    --ui-color-private-white-350: rgb(255 255 255 / 0.35);
    --ui-color-private-white-400: rgb(255 255 255 / 0.4);
    --ui-color-private-white-450: rgb(255 255 255 / 0.45);
    --ui-color-private-white-500: rgb(255 255 255 / 0.5);
    --ui-color-private-white-550: rgb(255 255 255 / 0.55);
    --ui-color-private-white-600: rgb(255 255 255 / 0.6);
    --ui-color-private-white-650: rgb(255 255 255 / 0.65);
    --ui-color-private-white-700: rgb(255 255 255 / 0.7);
    --ui-color-private-white-750: rgb(255 255 255 / 0.75);
    --ui-color-private-white-800: rgb(255 255 255 / 0.8);
    --ui-color-private-white-850: rgb(255 255 255 / 0.85);
    --ui-color-private-white-900: rgb(255 255 255 / 0.9);
    --ui-color-private-white-950: rgb(255 255 255 / 0.95);
    --ui-color-private-white-1000-solid: rgb(255 255 255);
    --ui-color-private-white-950-solid: rgb(255 255 255);
    --ui-color-private-white-900-solid: rgb(255 255 255);
    --ui-color-private-white-850-solid: rgb(255 255 255);
    --ui-color-private-white-800-solid: rgb(255 255 255);
    --ui-color-private-white-750-solid: rgb(255 255 255);
    --ui-color-private-white-700-solid: rgb(255 255 255);
    --ui-color-private-white-650-solid: rgb(255 255 255);
    --ui-color-private-white-600-solid: rgb(255 255 255);
    --ui-color-private-white-550-solid: rgb(255 255 255);
    --ui-color-private-white-500-solid: rgb(255 255 255);
    --ui-color-private-white-450-solid: rgb(255 255 255);
    --ui-color-private-white-400-solid: rgb(255 255 255);
    --ui-color-private-white-350-solid: rgb(255 255 255);
    --ui-color-private-white-300-solid: rgb(255 255 255);
    --ui-color-private-white-250-solid: rgb(255 255 255);
    --ui-color-private-white-200-solid: rgb(255 255 255);
    --ui-color-private-white-150-solid: rgb(255 255 255);
    --ui-color-private-white-100-solid: rgb(255 255 255);
    --ui-color-private-white-50-solid: rgb(255 255 255);
    --ui-color-private-white-70-solid: rgb(255 255 255);
    --ui-color-private-white-20-solid: rgb(255 255 255);

    --ui-color-private-black-20: rgb(0 0 0 / 0.02);
    --ui-color-private-black-50: rgb(0 0 0 / 0.05);
    --ui-color-private-black-70: rgb(0 0 0 / 0.07);
    --ui-color-private-black-100: rgb(0 0 0 / 0.1);
    --ui-color-private-black-150: rgb(0 0 0 / 0.15);
    --ui-color-private-black-200: rgb(0 0 0 / 0.2);
    --ui-color-private-black-250: rgb(0 0 0 / 0.25);
    --ui-color-private-black-300: rgb(0 0 0 / 0.3);
    --ui-color-private-black-350: rgb(0 0 0 / 0.35);
    --ui-color-private-black-400: rgb(0 0 0 / 0.4);
    --ui-color-private-black-450: rgb(0 0 0 / 0.45);
    --ui-color-private-black-500: rgb(0 0 0 / 0.5);
    --ui-color-private-black-550: rgb(0 0 0 / 0.55);
    --ui-color-private-black-600: rgb(0 0 0 / 0.6);
    --ui-color-private-black-650: rgb(0 0 0 / 0.65);
    --ui-color-private-black-700: rgb(0 0 0 / 0.7);
    --ui-color-private-black-750: rgb(0 0 0 / 0.75);
    --ui-color-private-black-800: rgb(0 0 0 / 0.8);
    --ui-color-private-black-850: rgb(0 0 0 / 0.85);
    --ui-color-private-black-900: rgb(0 0 0 / 0.9);
    --ui-color-private-black-950: rgb(0 0 0 / 0.95);
    --ui-color-private-black-1000-solid: rgb(0 0 0);
    --ui-color-private-black-950-solid: rgb(13 13 13);
    --ui-color-private-black-900-solid: rgb(25 25 25);
    --ui-color-private-black-850-solid: rgb(38 38 38);
    --ui-color-private-black-800-solid: rgb(51 51 51);
    --ui-color-private-black-750-solid: rgb(64 64 64);
    --ui-color-private-black-700-solid: rgb(77 77 77);
    --ui-color-private-black-650-solid: rgb(89 89 89);
    --ui-color-private-black-600-solid: rgb(102 102 102);
    --ui-color-private-black-550-solid: rgb(115 115 115);
    --ui-color-private-black-500-solid: rgb(128 128 128);
    --ui-color-private-black-450-solid: rgb(140 140 140);
    --ui-color-private-black-400-solid: rgb(153 153 153);
    --ui-color-private-black-350-solid: rgb(166 166 166);
    --ui-color-private-black-300-solid: rgb(179 179 179);
    --ui-color-private-black-250-solid: rgb(191 191 191);
    --ui-color-private-black-200-solid: rgb(204 204 204);
    --ui-color-private-black-150-solid: rgb(217 217 217);
    --ui-color-private-black-100-solid: rgb(230 230 230);
    --ui-color-private-black-50-solid: rgb(242 242 242);
    --ui-color-private-black-70-solid: rgb(237 237 237);
    --ui-color-private-black-20-solid: rgb(250 250 250);

    --ui-color-private-orange-50: rgb(255 119 0 / 0.1);
    --ui-color-private-orange-100: rgb(255 119 0 / 0.15);
    --ui-color-private-orange-150: rgb(255 119 0 / 0.2);
    --ui-color-private-orange-200: rgb(255 119 0 / 0.3);
    --ui-color-private-orange-250: rgb(255 119 0 / 0.4);
    --ui-color-private-orange-300: rgb(255 119 0 / 0.5);
    --ui-color-private-orange-350: rgb(255 119 0 / 0.6);
    --ui-color-private-orange-400: rgb(255 119 0 / 0.7);
    --ui-color-private-orange-450: rgb(255 119 0 / 0.8);
    --ui-color-private-orange-500: rgb(255 119 0 / 0.9);
    --ui-color-private-orange-550: rgb(255 119 0);
    --ui-color-private-orange-550-solid: rgb(255 119 0);
    --ui-color-private-orange-1000-solid: rgb(67 43 29);
    --ui-color-private-orange-950-solid: rgb(78 47 27);
    --ui-color-private-orange-900-solid: rgb(100 56 24);
    --ui-color-private-orange-850-solid: rgb(122 65 20);
    --ui-color-private-orange-800-solid: rgb(145 74 17);
    --ui-color-private-orange-750-solid: rgb(167 83 14);
    --ui-color-private-orange-700-solid: rgb(189 92 10);
    --ui-color-private-orange-650-solid: rgb(211 101 7);
    --ui-color-private-orange-600-solid: rgb(233 110 3);
    --ui-color-private-orange-500-solid: rgb(255 133 25);
    --ui-color-private-orange-450-solid: rgb(255 146 51);
    --ui-color-private-orange-400-solid: rgb(255 160 77);
    --ui-color-private-orange-350-solid: rgb(255 173 102);
    --ui-color-private-orange-300-solid: rgb(255 187 128);
    --ui-color-private-orange-250-solid: rgb(255 201 153);
    --ui-color-private-orange-200-solid: rgb(255 214 179);
    --ui-color-private-orange-150-solid: rgb(255 228 204);
    --ui-color-private-orange-100-solid: rgb(255 235 217);
    --ui-color-private-orange-50-solid: rgb(255 241 230);

    --ui-color-private-green-50: rgb(50 186 118 / 0.1);
    --ui-color-private-green-100: rgb(50 186 118 / 0.15);
    --ui-color-private-green-150: rgb(50 186 118 / 0.2);
    --ui-color-private-green-200: rgb(50 186 118 / 0.3);
    --ui-color-private-green-250: rgb(50 186 118 / 0.4);
    --ui-color-private-green-300: rgb(50 186 118 / 0.5);
    --ui-color-private-green-350: rgb(50 186 118 / 0.6);
    --ui-color-private-green-400: rgb(50 186 118 / 0.7);
    --ui-color-private-green-450: rgb(50 186 118 / 0.8);
    --ui-color-private-green-500: rgb(50 186 118 / 0.9);
    --ui-color-private-green-550: rgb(50 186 118);
    --ui-color-private-green-550-solid: rgb(50 186 118);
    --ui-color-private-green-1000-solid: rgb(36 53 47);
    --ui-color-private-green-950-solid: rgb(37 60 51);
    --ui-color-private-green-900-solid: rgb(39 76 59);
    --ui-color-private-green-850-solid: rgb(40 92 68);
    --ui-color-private-green-800-solid: rgb(42 108 76);
    --ui-color-private-green-750-solid: rgb(44 123 84);
    --ui-color-private-green-700-solid: rgb(45 139 93);
    --ui-color-private-green-650-solid: rgb(47 155 101);
    --ui-color-private-green-600-solid: rgb(48 170 110);
    --ui-color-private-green-500-solid: rgb(71 193 132);
    --ui-color-private-green-450-solid: rgb(91 200 145);
    --ui-color-private-green-400-solid: rgb(112 207 159);
    --ui-color-private-green-350-solid: rgb(132 214 173);
    --ui-color-private-green-300-solid: rgb(153 221 187);
    --ui-color-private-green-250-solid: rgb(173 227 200);
    --ui-color-private-green-200-solid: rgb(194 234 214);
    --ui-color-private-green-150-solid: rgb(214 241 228);
    --ui-color-private-green-100-solid: rgb(224 245 234);
    --ui-color-private-green-50-solid: rgb(235 248 241);

    --ui-color-private-yellow-50: rgb(255 190 92 / 0.1);
    --ui-color-private-yellow-100: rgb(255 190 92 / 0.15);
    --ui-color-private-yellow-150: rgb(255 190 92 / 0.2);
    --ui-color-private-yellow-200: rgb(255 190 92 / 0.3);
    --ui-color-private-yellow-250: rgb(255 190 92 / 0.4);
    --ui-color-private-yellow-300: rgb(255 190 92 / 0.5);
    --ui-color-private-yellow-350: rgb(255 190 92 / 0.6);
    --ui-color-private-yellow-400: rgb(255 190 92 / 0.7);
    --ui-color-private-yellow-450: rgb(255 190 92 / 0.8);
    --ui-color-private-yellow-500: rgb(255 190 92 / 0.9);
    --ui-color-private-yellow-550: rgb(255 190 92);
    --ui-color-private-yellow-550-solid: rgb(255 190 92);
    --ui-color-private-yellow-1000-solid: rgb(67 53 43);
    --ui-color-private-yellow-950-solid: rgb(78 61 46);
    --ui-color-private-yellow-900-solid: rgb(100 77 51);
    --ui-color-private-yellow-850-solid: rgb(122 93 57);
    --ui-color-private-yellow-800-solid: rgb(145 110 63);
    --ui-color-private-yellow-750-solid: rgb(167 126 69);
    --ui-color-private-yellow-700-solid: rgb(189 142 75);
    --ui-color-private-yellow-650-solid: rgb(211 158 80);
    --ui-color-private-yellow-600-solid: rgb(233 174 86);
    --ui-color-private-yellow-500-solid: rgb(255 197 108);
    --ui-color-private-yellow-450-solid: rgb(255 203 125);
    --ui-color-private-yellow-400-solid: rgb(255 210 141);
    --ui-color-private-yellow-350-solid: rgb(255 216 157);
    --ui-color-private-yellow-300-solid: rgb(255 223 174);
    --ui-color-private-yellow-250-solid: rgb(255 229 190);
    --ui-color-private-yellow-200-solid: rgb(255 236 206);
    --ui-color-private-yellow-150-solid: rgb(255 242 222);
    --ui-color-private-yellow-100-solid: rgb(255 245 231);
    --ui-color-private-yellow-50-solid: rgb(255 249 239);

    --ui-color-private-red-50: rgb(255 0 61 / 0.1);
    --ui-color-private-red-100: rgb(255 0 61 / 0.15);
    --ui-color-private-red-150: rgb(255 0 61 / 0.2);
    --ui-color-private-red-200: rgb(255 0 61 / 0.3);
    --ui-color-private-red-250: rgb(255 0 61 / 0.4);
    --ui-color-private-red-300: rgb(255 0 61 / 0.5);
    --ui-color-private-red-350: rgb(255 0 61 / 0.6);
    --ui-color-private-red-400: rgb(255 0 61 / 0.7);
    --ui-color-private-red-450: rgb(255 0 61 / 0.8);
    --ui-color-private-red-500: rgb(255 0 61 / 0.9);
    --ui-color-private-red-550: rgb(255 0 61);
    --ui-color-private-red-550-solid: rgb(255 0 61);
    --ui-color-private-red-1000-solid: rgb(67 25 38);
    --ui-color-private-red-950-solid: rgb(78 23 39);
    --ui-color-private-red-900-solid: rgb(100 20 42);
    --ui-color-private-red-850-solid: rgb(122 17 45);
    --ui-color-private-red-800-solid: rgb(145 15 48);
    --ui-color-private-red-750-solid: rgb(167 12 50);
    --ui-color-private-red-700-solid: rgb(189 9 53);
    --ui-color-private-red-650-solid: rgb(211 6 56);
    --ui-color-private-red-600-solid: rgb(233 3 58);
    --ui-color-private-red-500-solid: rgb(255 25 80);
    --ui-color-private-red-450-solid: rgb(255 51 100);
    --ui-color-private-red-400-solid: rgb(255 77 119);
    --ui-color-private-red-350-solid: rgb(255 102 139);
    --ui-color-private-red-300-solid: rgb(255 128 158);
    --ui-color-private-red-250-solid: rgb(255 153 177);
    --ui-color-private-red-200-solid: rgb(255 179 197);
    --ui-color-private-red-150-solid: rgb(255 204 216);
    --ui-color-private-red-100-solid: rgb(255 217 226);
    --ui-color-private-red-50-solid: rgb(255 230 236);

    --ui-color-private-blue-50: rgb(54 151 241 / 0.1);
    --ui-color-private-blue-100: rgb(54 151 241 / 0.15);
    --ui-color-private-blue-150: rgb(54 151 241 / 0.2);
    --ui-color-private-blue-200: rgb(54 151 241 / 0.3);
    --ui-color-private-blue-250: rgb(54 151 241 / 0.4);
    --ui-color-private-blue-300: rgb(54 151 241 / 0.5);
    --ui-color-private-blue-350: rgb(54 151 241 / 0.6);
    --ui-color-private-blue-400: rgb(54 151 241 / 0.7);
    --ui-color-private-blue-450: rgb(54 151 241 / 0.8);
    --ui-color-private-blue-500: rgb(54 151 241 / 0.9);
    --ui-color-private-blue-550: rgb(54 151 241);
    --ui-color-private-blue-550-solid: rgb(54 151 241);
    --ui-color-private-blue-1000-solid: rgb(37 47 65);
    --ui-color-private-blue-950-solid: rgb(38 53 75);
    --ui-color-private-blue-900-solid: rgb(40 66 96);
    --ui-color-private-blue-850-solid: rgb(42 78 117);
    --ui-color-private-blue-800-solid: rgb(44 90 138);
    --ui-color-private-blue-750-solid: rgb(46 102 158);
    --ui-color-private-blue-700-solid: rgb(48 114 179);
    --ui-color-private-blue-650-solid: rgb(50 127 200);
    --ui-color-private-blue-600-solid: rgb(52 139 220);
    --ui-color-private-blue-500-solid: rgb(74 161 242);
    --ui-color-private-blue-450-solid: rgb(94 172 244);
    --ui-color-private-blue-400-solid: rgb(114 182 245);
    --ui-color-private-blue-350-solid: rgb(134 193 247);
    --ui-color-private-blue-300-solid: rgb(155 203 248);
    --ui-color-private-blue-250-solid: rgb(175 213 249);
    --ui-color-private-blue-200-solid: rgb(195 224 251);
    --ui-color-private-blue-150-solid: rgb(215 234 252);
    --ui-color-private-blue-100-solid: rgb(225 239 253);
    --ui-color-private-blue-50-solid: rgb(235 245 254);

    --ui-color-private-cool-grey-50: rgb(107 132 153 / 0.1);
    --ui-color-private-cool-grey-100: rgb(107 132 153 / 0.15);
    --ui-color-private-cool-grey-150: rgb(107 132 153 / 0.2);
    --ui-color-private-cool-grey-200: rgb(107 132 153 / 0.3);
    --ui-color-private-cool-grey-250: rgb(107 132 153 / 0.4);
    --ui-color-private-cool-grey-300: rgb(107 132 153 / 0.5);
    --ui-color-private-cool-grey-350: rgb(107 132 153 / 0.6);
    --ui-color-private-cool-grey-400: rgb(107 132 153 / 0.7);
    --ui-color-private-cool-grey-450: rgb(107 132 153 / 0.8);
    --ui-color-private-cool-grey-500: rgb(107 132 153 / 0.9);
    --ui-color-private-cool-grey-550: rgb(107 132 153);
    --ui-color-private-cool-grey-550-solid: rgb(107 132 153);
    --ui-color-private-cool-grey-1000-solid: rgb(45 44 52);
    --ui-color-private-cool-grey-950-solid: rgb(49 50 58);
    --ui-color-private-cool-grey-900-solid: rgb(56 60 70);
    --ui-color-private-cool-grey-850-solid: rgb(63 70 82);
    --ui-color-private-cool-grey-800-solid: rgb(71 81 94);
    --ui-color-private-cool-grey-750-solid: rgb(78 91 105);
    --ui-color-private-cool-grey-700-solid: rgb(85 101 117);
    --ui-color-private-cool-grey-650-solid: rgb(92 111 129);
    --ui-color-private-cool-grey-600-solid: rgb(100 122 141);
    --ui-color-private-cool-grey-500-solid: rgb(122 144 163);
    --ui-color-private-cool-grey-450-solid: rgb(137 157 173);
    --ui-color-private-cool-grey-400-solid: rgb(151 169 184);
    --ui-color-private-cool-grey-350-solid: rgb(166 181 194);
    --ui-color-private-cool-grey-300-solid: rgb(181 194 204);
    --ui-color-private-cool-grey-250-solid: rgb(196 206 214);
    --ui-color-private-cool-grey-200-solid: rgb(211 218 224);
    --ui-color-private-cool-grey-150-solid: rgb(225 230 235);
    --ui-color-private-cool-grey-100-solid: rgb(233 237 240);
    --ui-color-private-cool-grey-50-solid: rgb(240 243 245);

    --ui-color-private-purple-50: rgb(143 82 204 / 0.1);
    --ui-color-private-purple-100: rgb(143 82 204 / 0.15);
    --ui-color-private-purple-150: rgb(143 82 204 / 0.2);
    --ui-color-private-purple-200: rgb(143 82 204 / 0.3);
    --ui-color-private-purple-250: rgb(143 82 204 / 0.4);
    --ui-color-private-purple-300: rgb(143 82 204 / 0.5);
    --ui-color-private-purple-350: rgb(143 82 204 / 0.6);
    --ui-color-private-purple-400: rgb(143 82 204 / 0.7);
    --ui-color-private-purple-450: rgb(143 82 204 / 0.8);
    --ui-color-private-purple-500: rgb(143 82 204 / 0.9);
    --ui-color-private-purple-550: rgb(143 82 204);
    --ui-color-private-purple-550-solid: rgb(143 82 204);
    --ui-color-private-purple-1000-solid: rgb(50 37 60);
    --ui-color-private-purple-950-solid: rgb(56 40 68);
    --ui-color-private-purple-900-solid: rgb(67 45 85);
    --ui-color-private-purple-850-solid: rgb(78 50 102);
    --ui-color-private-purple-800-solid: rgb(89 56 119);
    --ui-color-private-purple-750-solid: rgb(99 61 136);
    --ui-color-private-purple-700-solid: rgb(110 66 153);
    --ui-color-private-purple-650-solid: rgb(121 71 170);
    --ui-color-private-purple-600-solid: rgb(132 77 187);
    --ui-color-private-purple-500-solid: rgb(154 99 209);
    --ui-color-private-purple-450-solid: rgb(165 117 214);
    --ui-color-private-purple-400-solid: rgb(177 134 219);
    --ui-color-private-purple-350-solid: rgb(188 151 224);
    --ui-color-private-purple-300-solid: rgb(199 169 230);
    --ui-color-private-purple-250-solid: rgb(210 186 235);
    --ui-color-private-purple-200-solid: rgb(221 203 240);
    --ui-color-private-purple-150-solid: rgb(233 220 245);
    --ui-color-private-purple-100-solid: rgb(238 229 247);
    --ui-color-private-purple-50-solid: rgb(244 238 250);

    --ui-color-text-brand: var(--ui-color-private-yellow-700-solid);
    --ui-color-text-brand-heavy: var(--ui-color-private-orange-700-solid);
    --ui-color-text-brand-contrast: var(--ui-color-text-dark-primary);
    --ui-color-text-link: var(--ui-color-private-yellow-650-solid);
    --ui-color-text-link-hover: var(--ui-color-private-orange-650-solid);
    --ui-color-text-link-visited: var(--ui-color-private-purple-550-solid);
    --ui-color-text-link-visited-hover: var(--ui-color-private-purple-800-solid);
    --ui-color-text-info: var(--ui-color-private-blue-600-solid);
    --ui-color-text-positive: var(--ui-color-private-green-600-solid);
    --ui-color-text-warning: var(--ui-color-private-yellow-700-solid);
    --ui-color-text-danger: var(--ui-color-private-red-600-solid);
    --ui-color-text-utility: var(--ui-color-private-purple-600-solid);
    --ui-color-text-misc: var(--ui-color-private-cool-grey-600-solid);
    --ui-color-text-info-heavy: var(--ui-color-private-blue-700-solid);
    --ui-color-text-positive-heavy: var(--ui-color-private-green-700-solid);
    --ui-color-text-warning-heavy: var(--ui-color-private-orange-700-solid);
    --ui-color-text-danger-heavy: var(--ui-color-private-red-700-solid);
    --ui-color-text-utility-heavy: var(--ui-color-private-purple-700-solid);
    --ui-color-text-misc-heavy: var(--ui-color-private-cool-grey-700-solid);
    --ui-color-text-primary: var(--ui-color-text-dark-primary);
    --ui-color-text-complementary: var(--ui-color-text-dark-complementary);
    --ui-color-text-secondary: var(--ui-color-text-dark-secondary);
    --ui-color-text-hint: var(--ui-color-text-dark-hint);
    --ui-color-text-dark-primary: var(--ui-color-private-black-850);
    --ui-color-text-dark-complementary: var(--ui-color-private-black-700);
    --ui-color-text-dark-secondary: var(--ui-color-private-black-500);
    --ui-color-text-dark-hint: var(--ui-color-private-black-300);
    --ui-color-text-light-primary: var(--ui-color-private-white-1000-solid);
    --ui-color-text-light-complementary: var(--ui-color-private-white-850);
    --ui-color-text-light-secondary: var(--ui-color-private-white-700);
    --ui-color-text-light-hint: var(--ui-color-private-white-500);
    --ui-color-text-inverted-primary: var(--ui-color-text-light-primary);
    --ui-color-text-inverted-complementary: var(--ui-color-text-light-complementary);
    --ui-color-text-inverted-secondary: var(--ui-color-text-light-secondary);
    --ui-color-text-inverted-hint: var(--ui-color-text-light-hint);
    --ui-color-base-background: var(--ui-color-private-white-1000-solid);
    --ui-color-base-brand: var(--ui-color-private-yellow-550-solid);
    --ui-color-base-brand-hover: var(--ui-color-private-yellow-600-solid);
    --ui-color-base-selection: var(--ui-color-private-yellow-200);
    --ui-color-base-selection-hover: var(--ui-color-private-yellow-300);
    --ui-color-base-generic: var(--ui-color-private-black-50);
    --ui-color-base-generic-hover: var(--ui-color-private-black-150);
    --ui-color-base-generic-medium: var(--ui-color-private-black-150);
    --ui-color-base-generic-medium-hover: var(--ui-color-private-black-250);
    --ui-color-base-generic-accent: var(--ui-color-private-black-150);
    --ui-color-base-generic-accent-disabled: var(--ui-color-private-black-70);
    --ui-color-base-generic-ultralight: var(--ui-color-private-black-20-solid);
    --ui-color-base-simple-hover: var(--ui-color-private-black-50);
    --ui-color-base-simple-hover-solid: var(--ui-color-private-black-50-solid);
    --ui-color-base-info-light: var(--ui-color-private-blue-100);
    --ui-color-base-info-light-hover: var(--ui-color-private-blue-200);
    --ui-color-base-info-medium: var(--ui-color-private-blue-200);
    --ui-color-base-info-medium-hover: var(--ui-color-private-blue-300);
    --ui-color-base-info-heavy: var(--ui-color-private-blue-600-solid);
    --ui-color-base-info-heavy-hover: var(--ui-color-private-blue-700-solid);
    --ui-color-base-positive-light: var(--ui-color-private-green-100);
    --ui-color-base-positive-light-hover: var(--ui-color-private-green-200);
    --ui-color-base-positive-medium: var(--ui-color-private-green-200);
    --ui-color-base-positive-medium-hover: var(--ui-color-private-green-300);
    --ui-color-base-positive-heavy: var(--ui-color-private-green-600-solid);
    --ui-color-base-positive-heavy-hover: var(--ui-color-private-green-700-solid);
    --ui-color-base-warning-light: var(--ui-color-private-yellow-200);
    --ui-color-base-warning-light-hover: var(--ui-color-private-yellow-300);
    --ui-color-base-warning-medium: var(--ui-color-private-yellow-400);
    --ui-color-base-warning-medium-hover: var(--ui-color-private-yellow-500);
    --ui-color-base-warning-heavy: var(--ui-color-private-yellow-550-solid);
    --ui-color-base-warning-heavy-hover: var(--ui-color-private-yellow-650-solid);
    --ui-color-base-danger-light: var(--ui-color-private-red-100);
    --ui-color-base-danger-light-hover: var(--ui-color-private-red-200);
    --ui-color-base-danger-medium: var(--ui-color-private-red-200);
    --ui-color-base-danger-medium-hover: var(--ui-color-private-red-300);
    --ui-color-base-danger-heavy: var(--ui-color-private-red-600-solid);
    --ui-color-base-danger-heavy-hover: var(--ui-color-private-red-700-solid);
    --ui-color-base-utility-light: var(--ui-color-private-purple-100);
    --ui-color-base-utility-light-hover: var(--ui-color-private-purple-200);
    --ui-color-base-utility-medium: var(--ui-color-private-purple-200);
    --ui-color-base-utility-medium-hover: var(--ui-color-private-purple-300);
    --ui-color-base-utility-heavy: var(--ui-color-private-purple-600-solid);
    --ui-color-base-utility-heavy-hover: var(--ui-color-private-purple-700-solid);
    --ui-color-base-neutral-light: var(--ui-color-private-black-50);
    --ui-color-base-neutral-light-hover: var(--ui-color-private-black-100);
    --ui-color-base-neutral-medium: var(--ui-color-private-black-200);
    --ui-color-base-neutral-medium-hover: var(--ui-color-private-black-250);
    --ui-color-base-neutral-heavy: var(--ui-color-private-black-450);
    --ui-color-base-neutral-heavy-hover: var(--ui-color-private-black-550);
    --ui-color-base-misc-light: var(--ui-color-private-cool-grey-100);
    --ui-color-base-misc-light-hover: var(--ui-color-private-cool-grey-200);
    --ui-color-base-misc-medium: var(--ui-color-private-cool-grey-200);
    --ui-color-base-misc-medium-hover: var(--ui-color-private-cool-grey-300);
    --ui-color-base-misc-heavy: var(--ui-color-private-cool-grey-600-solid);
    --ui-color-base-misc-heavy-hover: var(--ui-color-private-cool-grey-700-solid);
    --ui-color-base-contrast: var(--ui-color-private-black-1000-solid);
    --ui-color-base-contrast-hover: var(--ui-color-private-black-750);
    --ui-color-base-contrast-simple-hover: var(--ui-color-private-black-50);
    --ui-color-base-contrast-accent-disabled: var(--ui-color-private-black-70);
    --ui-color-base-contrast-inverted: var(--ui-color-private-white-1000-solid);
    --ui-color-base-contrast-inverted-hover: var(--ui-color-private-white-850);
    --ui-color-base-contrast-inverted-simple-hover: var(--ui-color-private-white-150);
    --ui-color-base-contrast-inverted-accent-disabled: var(--ui-color-private-white-70);
    --ui-color-base-contrast-light: var(--ui-color-private-white-1000-solid);
    --ui-color-base-contrast-light-hover: var(--ui-color-private-white-850);
    --ui-color-base-contrast-light-simple-hover: var(--ui-color-private-white-150);
    --ui-color-base-contrast-light-accent-disabled: var(--ui-color-private-white-70);
    --ui-color-base-contrast-dark: var(--ui-color-private-black-1000-solid);
    --ui-color-base-contrast-dark-hover: var(--ui-color-private-black-750);
    --ui-color-base-contrast-dark-simple-hover: var(--ui-color-private-black-50);
    --ui-color-base-contrast-dark-accent-disabled: var(--ui-color-private-black-70);
    --ui-color-base-float: var(--ui-color-private-white-200-solid);
    --ui-color-base-float-hover: var(--ui-color-private-black-50-solid);
    --ui-color-base-float-medium: var(--ui-color-private-black-550-solid);
    --ui-color-base-float-heavy: var(--ui-color-private-black-700-solid);
    --ui-color-base-float-accent: var(--ui-color-private-white-1000-solid);
    --ui-color-base-float-accent-hover: var(--ui-color-private-white-850);
    --ui-color-base-float-announcement: var(--ui-color-private-cool-grey-50-solid);
    --ui-color-base-modal: var(--ui-color-base-background);
    --ui-color-line-generic: var(--ui-color-private-black-100);
    --ui-color-line-generic-hover: var(--ui-color-private-black-150);
    --ui-color-line-generic-active: var(--ui-color-private-black-300);
    --ui-color-line-generic-accent: var(--ui-color-private-black-150);
    --ui-color-line-generic-accent-hover: var(--ui-color-private-black-300);
    --ui-color-line-generic-solid: var(--ui-color-private-black-100-solid);
    --ui-color-line-contrast: var(--ui-color-private-black-100);
    --ui-color-line-contrast-inverted: var(--ui-color-private-white-250);
    --ui-color-line-contrast-light: var(--ui-color-private-white-250);
    --ui-color-line-contrast-dark: var(--ui-color-private-black-100);
    --ui-color-line-brand: var(--ui-color-private-yellow-600-solid);
    --ui-color-line-focus: var(--ui-color-private-cool-grey-450);
    --ui-color-line-light: var(--ui-color-private-white-500);
    --ui-color-line-info: var(--ui-color-private-blue-450);
    --ui-color-line-positive: var(--ui-color-private-green-450);
    --ui-color-line-warning: var(--ui-color-private-yellow-600-solid);
    --ui-color-line-danger: var(--ui-color-private-red-450);
    --ui-color-line-utility: var(--ui-color-private-purple-450);
    --ui-color-line-misc: var(--ui-color-private-cool-grey-450);
    --ui-color-sfx-veil: var(--ui-color-private-black-250);
    --ui-color-sfx-shadow: var(--ui-color-private-black-150);
    --ui-color-sfx-shadow-heavy: var(--ui-color-private-black-500);
    --ui-color-sfx-shadow-light: var(--ui-color-private-black-50);
    --ui-color-sfx-fade: var(--ui-color-private-white-300);
    --ui-color-scroll-track: var(--ui-color-base-background);
    --ui-color-scroll-handle: var(--ui-color-private-black-100);
    --ui-color-scroll-handle-hover: var(--ui-color-private-black-150);
    --ui-color-scroll-corner: var(--ui-color-private-black-100);
    --ui-color-infographics-axis: var(--ui-color-private-black-150-solid);
    --ui-color-infographics-tooltip-bg: var(--ui-color-private-white-950);
}

.ui_theme_dark {
    --ui-color-private-white-20: rgb(255 255 255 / 0.02);
    --ui-color-private-white-50: rgb(255 255 255 / 0.05);
    --ui-color-private-white-70: rgb(255 255 255 / 0.07);
    --ui-color-private-white-100: rgb(255 255 255 / 0.1);
    --ui-color-private-white-150: rgb(255 255 255 / 0.15);
    --ui-color-private-white-200: rgb(255 255 255 / 0.2);
    --ui-color-private-white-250: rgb(255 255 255 / 0.25);
    --ui-color-private-white-300: rgb(255 255 255 / 0.3);
    --ui-color-private-white-350: rgb(255 255 255 / 0.35);
    --ui-color-private-white-400: rgb(255 255 255 / 0.4);
    --ui-color-private-white-450: rgb(255 255 255 / 0.45);
    --ui-color-private-white-500: rgb(255 255 255 / 0.5);
    --ui-color-private-white-550: rgb(255 255 255 / 0.55);
    --ui-color-private-white-600: rgb(255 255 255 / 0.6);
    --ui-color-private-white-650: rgb(255 255 255 / 0.65);
    --ui-color-private-white-700: rgb(255 255 255 / 0.7);
    --ui-color-private-white-750: rgb(255 255 255 / 0.75);
    --ui-color-private-white-800: rgb(255 255 255 / 0.8);
    --ui-color-private-white-850: rgb(255 255 255 / 0.85);
    --ui-color-private-white-900: rgb(255 255 255 / 0.9);
    --ui-color-private-white-950: rgb(255 255 255 / 0.95);
    --ui-color-private-white-1000-solid: rgb(255 255 255);
    --ui-color-private-white-950-solid: rgb(244 244 244);
    --ui-color-private-white-900-solid: rgb(233 232 233);
    --ui-color-private-white-850-solid: rgb(222 221 222);
    --ui-color-private-white-800-solid: rgb(211 210 211);
    --ui-color-private-white-750-solid: rgb(200 199 200);
    --ui-color-private-white-700-solid: rgb(189 187 189);
    --ui-color-private-white-650-solid: rgb(178 176 178);
    --ui-color-private-white-600-solid: rgb(167 165 167);
    --ui-color-private-white-550-solid: rgb(156 153 156);
    --ui-color-private-white-500-solid: rgb(145 142 145);
    --ui-color-private-white-450-solid: rgb(133 131 133);
    --ui-color-private-white-400-solid: rgb(122 119 122);
    --ui-color-private-white-350-solid: rgb(111 108 111);
    --ui-color-private-white-300-solid: rgb(100 97 100);
    --ui-color-private-white-250-solid: rgb(89 86 89);
    --ui-color-private-white-200-solid: rgb(78 74 78);
    --ui-color-private-white-150-solid: rgb(67 63 67);
    --ui-color-private-white-100-solid: rgb(56 52 56);
    --ui-color-private-white-50-solid: rgb(45 40 45);
    --ui-color-private-white-70-solid: rgb(49 45 49);
    --ui-color-private-white-20-solid: rgb(38 34 38);
    --ui-color-private-white-opaque-150: rgb(67 63 67 / 0.95);

    --ui-color-private-black-20: rgb(0 0 0 / 0.02);
    --ui-color-private-black-50: rgb(0 0 0 / 0.05);
    --ui-color-private-black-70: rgb(0 0 0 / 0.07);
    --ui-color-private-black-100: rgb(0 0 0 / 0.1);
    --ui-color-private-black-150: rgb(0 0 0 / 0.15);
    --ui-color-private-black-200: rgb(0 0 0 / 0.2);
    --ui-color-private-black-250: rgb(0 0 0 / 0.25);
    --ui-color-private-black-300: rgb(0 0 0 / 0.3);
    --ui-color-private-black-350: rgb(0 0 0 / 0.35);
    --ui-color-private-black-400: rgb(0 0 0 / 0.4);
    --ui-color-private-black-450: rgb(0 0 0 / 0.45);
    --ui-color-private-black-500: rgb(0 0 0 / 0.5);
    --ui-color-private-black-550: rgb(0 0 0 / 0.55);
    --ui-color-private-black-600: rgb(0 0 0 / 0.6);
    --ui-color-private-black-650: rgb(0 0 0 / 0.65);
    --ui-color-private-black-700: rgb(0 0 0 / 0.7);
    --ui-color-private-black-750: rgb(0 0 0 / 0.75);
    --ui-color-private-black-800: rgb(0 0 0 / 0.8);
    --ui-color-private-black-850: rgb(0 0 0 / 0.85);
    --ui-color-private-black-900: rgb(0 0 0 / 0.9);
    --ui-color-private-black-950: rgb(0 0 0 / 0.95);
    --ui-color-private-black-1000-solid: rgb(0 0 0);
    --ui-color-private-black-950-solid: rgb(2 1 2);
    --ui-color-private-black-900-solid: rgb(3 3 3);
    --ui-color-private-black-850-solid: rgb(5 4 5);
    --ui-color-private-black-800-solid: rgb(7 6 7);
    --ui-color-private-black-750-solid: rgb(9 7 9);
    --ui-color-private-black-700-solid: rgb(10 9 10);
    --ui-color-private-black-650-solid: rgb(12 10 12);
    --ui-color-private-black-600-solid: rgb(14 12 14);
    --ui-color-private-black-550-solid: rgb(15 13 15);
    --ui-color-private-black-500-solid: rgb(17 15 17);
    --ui-color-private-black-450-solid: rgb(19 16 19);
    --ui-color-private-black-400-solid: rgb(20 17 20);
    --ui-color-private-black-350-solid: rgb(22 19 22);
    --ui-color-private-black-300-solid: rgb(24 20 24);
    --ui-color-private-black-250-solid: rgb(26 22 26);
    --ui-color-private-black-200-solid: rgb(27 23 27);
    --ui-color-private-black-150-solid: rgb(29 25 29);
    --ui-color-private-black-100-solid: rgb(31 26 31);
    --ui-color-private-black-50-solid: rgb(32 28 32);
    --ui-color-private-black-70-solid: rgb(32 27 32);
    --ui-color-private-black-20-solid: rgb(33 28 33);

    --ui-color-private-orange-50: rgb(200 99 12 / 0.1);
    --ui-color-private-orange-100: rgb(200 99 12 / 0.15);
    --ui-color-private-orange-150: rgb(200 99 12 / 0.2);
    --ui-color-private-orange-200: rgb(200 99 12 / 0.3);
    --ui-color-private-orange-250: rgb(200 99 12 / 0.4);
    --ui-color-private-orange-300: rgb(200 99 12 / 0.5);
    --ui-color-private-orange-350: rgb(200 99 12 / 0.6);
    --ui-color-private-orange-400: rgb(200 99 12 / 0.7);
    --ui-color-private-orange-450: rgb(200 99 12 / 0.8);
    --ui-color-private-orange-500: rgb(200 99 12 / 0.9);
    --ui-color-private-orange-550: rgb(200 99 12);
    --ui-color-private-orange-550-solid: rgb(200 99 12);
    --ui-color-private-orange-1000-solid: rgb(247 232 219);
    --ui-color-private-orange-950-solid: rgb(244 224 206);
    --ui-color-private-orange-900-solid: rgb(239 208 182);
    --ui-color-private-orange-850-solid: rgb(233 193 158);
    --ui-color-private-orange-800-solid: rgb(228 177 134);
    --ui-color-private-orange-750-solid: rgb(222 161 109);
    --ui-color-private-orange-700-solid: rgb(217 146 85);
    --ui-color-private-orange-650-solid: rgb(211 130 61);
    --ui-color-private-orange-600-solid: rgb(206 115 36);
    --ui-color-private-orange-500-solid: rgb(183 92 14);
    --ui-color-private-orange-450-solid: rgb(167 85 16);
    --ui-color-private-orange-400-solid: rgb(150 78 19);
    --ui-color-private-orange-350-solid: rgb(134 71 21);
    --ui-color-private-orange-300-solid: rgb(117 64 23);
    --ui-color-private-orange-250-solid: rgb(100 57 25);
    --ui-color-private-orange-200-solid: rgb(84 50 27);
    --ui-color-private-orange-150-solid: rgb(67 43 30);
    --ui-color-private-orange-100-solid: rgb(59 40 31);
    --ui-color-private-orange-50-solid: rgb(51 36 32);

    --ui-color-private-green-50: rgb(77 176 155 / 0.1);
    --ui-color-private-green-100: rgb(77 176 155 / 0.15);
    --ui-color-private-green-150: rgb(77 176 155 / 0.2);
    --ui-color-private-green-200: rgb(77 176 155 / 0.3);
    --ui-color-private-green-250: rgb(77 176 155 / 0.4);
    --ui-color-private-green-300: rgb(77 176 155 / 0.5);
    --ui-color-private-green-350: rgb(77 176 155 / 0.6);
    --ui-color-private-green-400: rgb(77 176 155 / 0.7);
    --ui-color-private-green-450: rgb(77 176 155 / 0.8);
    --ui-color-private-green-500: rgb(77 176 155 / 0.9);
    --ui-color-private-green-550: rgb(77 176 155);
    --ui-color-private-green-550-solid: rgb(77 176 155);
    --ui-color-private-green-1000-solid: rgb(228 243 240);
    --ui-color-private-green-950-solid: rgb(219 239 235);
    --ui-color-private-green-900-solid: rgb(202 231 225);
    --ui-color-private-green-850-solid: rgb(184 223 215);
    --ui-color-private-green-800-solid: rgb(166 216 205);
    --ui-color-private-green-750-solid: rgb(148 208 195);
    --ui-color-private-green-700-solid: rgb(130 200 185);
    --ui-color-private-green-650-solid: rgb(113 192 175);
    --ui-color-private-green-600-solid: rgb(95 184 165);
    --ui-color-private-green-500-solid: rgb(73 161 143);
    --ui-color-private-green-450-solid: rgb(68 147 131);
    --ui-color-private-green-400-solid: rgb(64 132 119);
    --ui-color-private-green-350-solid: rgb(60 117 107);
    --ui-color-private-green-300-solid: rgb(56 103 95);
    --ui-color-private-green-250-solid: rgb(51 88 82);
    --ui-color-private-green-200-solid: rgb(47 73 70);
    --ui-color-private-green-150-solid: rgb(43 58 58);
    --ui-color-private-green-100-solid: rgb(40 51 52);
    --ui-color-private-green-50-solid: rgb(38 44 46);

    --ui-color-private-yellow-50: rgb(255 190 92 / 0.1);
    --ui-color-private-yellow-100: rgb(255 190 92 / 0.15);
    --ui-color-private-yellow-150: rgb(255 190 92 / 0.2);
    --ui-color-private-yellow-200: rgb(255 190 92 / 0.3);
    --ui-color-private-yellow-250: rgb(255 190 92 / 0.4);
    --ui-color-private-yellow-300: rgb(255 190 92 / 0.5);
    --ui-color-private-yellow-350: rgb(255 190 92 / 0.6);
    --ui-color-private-yellow-400: rgb(255 190 92 / 0.7);
    --ui-color-private-yellow-450: rgb(255 190 92 / 0.8);
    --ui-color-private-yellow-500: rgb(255 190 92 / 0.9);
    --ui-color-private-yellow-550: rgb(255 190 92);
    --ui-color-private-yellow-550-solid: rgb(255 190 92);
    --ui-color-private-yellow-1000-solid: rgb(255 245 231);
    --ui-color-private-yellow-950-solid: rgb(255 242 222);
    --ui-color-private-yellow-900-solid: rgb(255 236 206);
    --ui-color-private-yellow-850-solid: rgb(255 229 190);
    --ui-color-private-yellow-800-solid: rgb(255 223 174);
    --ui-color-private-yellow-750-solid: rgb(255 216 157);
    --ui-color-private-yellow-700-solid: rgb(255 210 141);
    --ui-color-private-yellow-650-solid: rgb(255 203 125);
    --ui-color-private-yellow-600-solid: rgb(255 197 108);
    --ui-color-private-yellow-500-solid: rgb(233 174 86);
    --ui-color-private-yellow-450-solid: rgb(211 158 80);
    --ui-color-private-yellow-400-solid: rgb(189 142 75);
    --ui-color-private-yellow-350-solid: rgb(167 126 69);
    --ui-color-private-yellow-300-solid: rgb(145 110 63);
    --ui-color-private-yellow-250-solid: rgb(122 93 57);
    --ui-color-private-yellow-200-solid: rgb(100 77 51);
    --ui-color-private-yellow-150-solid: rgb(78 61 46);
    --ui-color-private-yellow-100-solid: rgb(67 53 43);
    --ui-color-private-yellow-50-solid: rgb(56 45 40);

    --ui-color-private-red-50: rgb(229 50 93 / 0.1);
    --ui-color-private-red-100: rgb(229 50 93 / 0.15);
    --ui-color-private-red-150: rgb(229 50 93 / 0.2);
    --ui-color-private-red-200: rgb(229 50 93 / 0.3);
    --ui-color-private-red-250: rgb(229 50 93 / 0.4);
    --ui-color-private-red-300: rgb(229 50 93 / 0.5);
    --ui-color-private-red-350: rgb(229 50 93 / 0.6);
    --ui-color-private-red-400: rgb(229 50 93 / 0.7);
    --ui-color-private-red-450: rgb(229 50 93 / 0.8);
    --ui-color-private-red-500: rgb(229 50 93 / 0.9);
    --ui-color-private-red-550: rgb(229 50 93);
    --ui-color-private-red-550-solid: rgb(229 50 93);
    --ui-color-private-red-1000-solid: rgb(251 224 231);
    --ui-color-private-red-950-solid: rgb(250 214 223);
    --ui-color-private-red-900-solid: rgb(247 194 206);
    --ui-color-private-red-850-solid: rgb(245 173 190);
    --ui-color-private-red-800-solid: rgb(242 153 174);
    --ui-color-private-red-750-solid: rgb(239 132 158);
    --ui-color-private-red-700-solid: rgb(237 112 142);
    --ui-color-private-red-650-solid: rgb(234 91 125);
    --ui-color-private-red-600-solid: rgb(232 71 109);
    --ui-color-private-red-500-solid: rgb(210 48 87);
    --ui-color-private-red-450-solid: rgb(190 46 81);
    --ui-color-private-red-400-solid: rgb(171 44 75);
    --ui-color-private-red-350-solid: rgb(151 42 69);
    --ui-color-private-red-300-solid: rgb(132 40 64);
    --ui-color-private-red-250-solid: rgb(112 37 58);
    --ui-color-private-red-200-solid: rgb(93 35 52);
    --ui-color-private-red-150-solid: rgb(73 33 46);
    --ui-color-private-red-100-solid: rgb(63 32 43);
    --ui-color-private-red-50-solid: rgb(54 31 40);

    --ui-color-private-blue-50: rgb(54 151 241 / 0.1);
    --ui-color-private-blue-100: rgb(54 151 241 / 0.15);
    --ui-color-private-blue-150: rgb(54 151 241 / 0.2);
    --ui-color-private-blue-200: rgb(54 151 241 / 0.3);
    --ui-color-private-blue-250: rgb(54 151 241 / 0.4);
    --ui-color-private-blue-300: rgb(54 151 241 / 0.5);
    --ui-color-private-blue-350: rgb(54 151 241 / 0.6);
    --ui-color-private-blue-400: rgb(54 151 241 / 0.7);
    --ui-color-private-blue-450: rgb(54 151 241 / 0.8);
    --ui-color-private-blue-500: rgb(54 151 241 / 0.9);
    --ui-color-private-blue-550: rgb(54 151 241);
    --ui-color-private-blue-550-solid: rgb(54 151 241);
    --ui-color-private-blue-1000-solid: rgb(225 239 253);
    --ui-color-private-blue-950-solid: rgb(215 234 252);
    --ui-color-private-blue-900-solid: rgb(195 224 251);
    --ui-color-private-blue-850-solid: rgb(175 213 249);
    --ui-color-private-blue-800-solid: rgb(155 203 248);
    --ui-color-private-blue-750-solid: rgb(134 193 247);
    --ui-color-private-blue-700-solid: rgb(114 182 245);
    --ui-color-private-blue-650-solid: rgb(94 172 244);
    --ui-color-private-blue-600-solid: rgb(74 161 242);
    --ui-color-private-blue-500-solid: rgb(52 139 220);
    --ui-color-private-blue-450-solid: rgb(50 127 200);
    --ui-color-private-blue-400-solid: rgb(48 114 179);
    --ui-color-private-blue-350-solid: rgb(46 102 158);
    --ui-color-private-blue-300-solid: rgb(44 90 138);
    --ui-color-private-blue-250-solid: rgb(42 78 117);
    --ui-color-private-blue-200-solid: rgb(40 66 96);
    --ui-color-private-blue-150-solid: rgb(38 53 75);
    --ui-color-private-blue-100-solid: rgb(37 47 65);
    --ui-color-private-blue-50-solid: rgb(36 41 55);

    --ui-color-private-cool-grey-50: rgb(96 128 156 / 0.1);
    --ui-color-private-cool-grey-100: rgb(96 128 156 / 0.15);
    --ui-color-private-cool-grey-150: rgb(96 128 156 / 0.2);
    --ui-color-private-cool-grey-200: rgb(96 128 156 / 0.3);
    --ui-color-private-cool-grey-250: rgb(96 128 156 / 0.4);
    --ui-color-private-cool-grey-300: rgb(96 128 156 / 0.5);
    --ui-color-private-cool-grey-350: rgb(96 128 156 / 0.6);
    --ui-color-private-cool-grey-400: rgb(96 128 156 / 0.7);
    --ui-color-private-cool-grey-450: rgb(96 128 156 / 0.8);
    --ui-color-private-cool-grey-500: rgb(96 128 156 / 0.9);
    --ui-color-private-cool-grey-550: rgb(96 128 156);
    --ui-color-private-cool-grey-550-solid: rgb(96 128 156);
    --ui-color-private-cool-grey-1000-solid: rgb(231 236 240);
    --ui-color-private-cool-grey-950-solid: rgb(223 230 235);
    --ui-color-private-cool-grey-900-solid: rgb(207 217 225);
    --ui-color-private-cool-grey-850-solid: rgb(191 204 215);
    --ui-color-private-cool-grey-800-solid: rgb(176 192 206);
    --ui-color-private-cool-grey-750-solid: rgb(160 179 196);
    --ui-color-private-cool-grey-700-solid: rgb(144 166 186);
    --ui-color-private-cool-grey-650-solid: rgb(128 153 176);
    --ui-color-private-cool-grey-600-solid: rgb(112 141 166);
    --ui-color-private-cool-grey-500-solid: rgb(90 118 144);
    --ui-color-private-cool-grey-450-solid: rgb(84 108 132);
    --ui-color-private-cool-grey-400-solid: rgb(77 98 119);
    --ui-color-private-cool-grey-350-solid: rgb(71 88 107);
    --ui-color-private-cool-grey-300-solid: rgb(65 79 95);
    --ui-color-private-cool-grey-250-solid: rgb(59 69 83);
    --ui-color-private-cool-grey-200-solid: rgb(53 59 71);
    --ui-color-private-cool-grey-150-solid: rgb(46 49 58);
    --ui-color-private-cool-grey-100-solid: rgb(43 44 52);
    --ui-color-private-cool-grey-50-solid: rgb(40 39 46);

    --ui-color-private-purple-50: rgb(143 82 204 / 0.1);
    --ui-color-private-purple-100: rgb(143 82 204 / 0.15);
    --ui-color-private-purple-150: rgb(143 82 204 / 0.2);
    --ui-color-private-purple-200: rgb(143 82 204 / 0.3);
    --ui-color-private-purple-250: rgb(143 82 204 / 0.4);
    --ui-color-private-purple-300: rgb(143 82 204 / 0.5);
    --ui-color-private-purple-350: rgb(143 82 204 / 0.6);
    --ui-color-private-purple-400: rgb(143 82 204 / 0.7);
    --ui-color-private-purple-450: rgb(143 82 204 / 0.8);
    --ui-color-private-purple-500: rgb(143 82 204 / 0.9);
    --ui-color-private-purple-550: rgb(143 82 204);
    --ui-color-private-purple-550-solid: rgb(143 82 204);
    --ui-color-private-purple-1000-solid: rgb(238 229 247);
    --ui-color-private-purple-950-solid: rgb(233 220 245);
    --ui-color-private-purple-900-solid: rgb(221 203 240);
    --ui-color-private-purple-850-solid: rgb(210 186 235);
    --ui-color-private-purple-800-solid: rgb(199 169 230);
    --ui-color-private-purple-750-solid: rgb(188 151 224);
    --ui-color-private-purple-700-solid: rgb(177 134 219);
    --ui-color-private-purple-650-solid: rgb(165 117 214);
    --ui-color-private-purple-600-solid: rgb(154 99 209);
    --ui-color-private-purple-500-solid: rgb(132 77 187);
    --ui-color-private-purple-450-solid: rgb(121 71 170);
    --ui-color-private-purple-400-solid: rgb(110 66 153);
    --ui-color-private-purple-350-solid: rgb(99 61 136);
    --ui-color-private-purple-300-solid: rgb(89 56 119);
    --ui-color-private-purple-250-solid: rgb(78 50 102);
    --ui-color-private-purple-200-solid: rgb(67 45 85);
    --ui-color-private-purple-150-solid: rgb(56 40 68);
    --ui-color-private-purple-100-solid: rgb(50 37 60);
    --ui-color-private-purple-50-solid: rgb(45 34 51);

    --ui-color-text-brand: var(--ui-color-private-yellow-600-solid);
    --ui-color-text-brand-heavy: var(--ui-color-private-yellow-700-solid);
    --ui-color-text-brand-contrast: var(--ui-color-text-dark-primary);
    --ui-color-text-link: var(--ui-color-private-yellow-550-solid);
    --ui-color-text-link-hover: var(--ui-color-private-orange-550-solid);
    --ui-color-text-link-visited: var(--ui-color-private-purple-600-solid);
    --ui-color-text-link-visited-hover: var(--ui-color-private-purple-750-solid);
    --ui-color-text-info: var(--ui-color-private-blue-550-solid);
    --ui-color-text-positive: var(--ui-color-private-green-550-solid);
    --ui-color-text-warning: var(--ui-color-private-yellow-550-solid);
    --ui-color-text-danger: var(--ui-color-private-red-550-solid);
    --ui-color-text-utility: var(--ui-color-private-purple-600-solid);
    --ui-color-text-misc: var(--ui-color-private-cool-grey-600-solid);
    --ui-color-text-info-heavy: var(--ui-color-private-blue-600-solid);
    --ui-color-text-positive-heavy: var(--ui-color-private-green-600-solid);
    --ui-color-text-warning-heavy: var(--ui-color-private-yellow-600-solid);
    --ui-color-text-danger-heavy: var(--ui-color-private-red-600-solid);
    --ui-color-text-utility-heavy: var(--ui-color-private-purple-650-solid);
    --ui-color-text-misc-heavy: var(--ui-color-private-cool-grey-650-solid);
    --ui-color-text-primary: var(--ui-color-text-light-primary);
    --ui-color-text-complementary: var(--ui-color-text-light-complementary);
    --ui-color-text-secondary: var(--ui-color-text-light-secondary);
    --ui-color-text-hint: var(--ui-color-text-light-hint);
    --ui-color-text-dark-primary: var(--ui-color-private-black-900);
    --ui-color-text-dark-complementary: var(--ui-color-private-black-700);
    --ui-color-text-dark-secondary: var(--ui-color-private-black-500);
    --ui-color-text-dark-hint: var(--ui-color-private-black-300);
    --ui-color-text-light-primary: var(--ui-color-private-white-850);
    --ui-color-text-light-complementary: var(--ui-color-private-white-700);
    --ui-color-text-light-secondary: var(--ui-color-private-white-500);
    --ui-color-text-light-hint: var(--ui-color-private-white-300);
    --ui-color-text-inverted-primary: var(--ui-color-text-dark-primary);
    --ui-color-text-inverted-complementary: var(--ui-color-text-dark-complementary);
    --ui-color-text-inverted-secondary: var(--ui-color-text-dark-secondary);
    --ui-color-text-inverted-hint: var(--ui-color-text-dark-hint);
    --ui-color-base-background: rgb(34,29,34);
    --ui-color-base-brand: var(--ui-color-private-yellow-550-solid);
    --ui-color-base-brand-hover: var(--ui-color-private-yellow-650-solid);
    --ui-color-base-selection: var(--ui-color-private-yellow-150);
    --ui-color-base-selection-hover: var(--ui-color-private-yellow-200);
    --ui-color-base-generic: var(--ui-color-private-white-100);
    --ui-color-base-generic-hover: var(--ui-color-private-white-150);
    --ui-color-base-generic-medium: var(--ui-color-private-white-250);
    --ui-color-base-generic-medium-hover: var(--ui-color-private-white-300);
    --ui-color-base-generic-accent: var(--ui-color-private-white-150);
    --ui-color-base-generic-accent-disabled: var(--ui-color-private-white-70);
    --ui-color-base-generic-ultralight: var(--ui-color-private-white-20-solid);
    --ui-color-base-simple-hover: var(--ui-color-private-white-100);
    --ui-color-base-simple-hover-solid: var(--ui-color-private-white-100-solid);
    --ui-color-base-info-light: var(--ui-color-private-blue-150);
    --ui-color-base-info-light-hover: var(--ui-color-private-blue-200);
    --ui-color-base-info-medium: var(--ui-color-private-blue-300);
    --ui-color-base-info-medium-hover: var(--ui-color-private-blue-400);
    --ui-color-base-info-heavy: var(--ui-color-private-blue-600-solid);
    --ui-color-base-info-heavy-hover: var(--ui-color-private-blue-700-solid);
    --ui-color-base-positive-light: var(--ui-color-private-green-150);
    --ui-color-base-positive-light-hover: var(--ui-color-private-green-200);
    --ui-color-base-positive-medium: var(--ui-color-private-green-300);
    --ui-color-base-positive-medium-hover: var(--ui-color-private-green-400);
    --ui-color-base-positive-heavy: var(--ui-color-private-green-600-solid);
    --ui-color-base-positive-heavy-hover: var(--ui-color-private-green-700-solid);
    --ui-color-base-warning-light: var(--ui-color-private-yellow-150);
    --ui-color-base-warning-light-hover: var(--ui-color-private-yellow-200);
    --ui-color-base-warning-medium: var(--ui-color-private-yellow-300);
    --ui-color-base-warning-medium-hover: var(--ui-color-private-yellow-400);
    --ui-color-base-warning-heavy: var(--ui-color-private-yellow-600-solid);
    --ui-color-base-warning-heavy-hover: var(--ui-color-private-yellow-700-solid);
    --ui-color-base-danger-light: var(--ui-color-private-red-150);
    --ui-color-base-danger-light-hover: var(--ui-color-private-red-200);
    --ui-color-base-danger-medium: var(--ui-color-private-red-300);
    --ui-color-base-danger-medium-hover: var(--ui-color-private-red-400);
    --ui-color-base-danger-heavy: var(--ui-color-private-red-600-solid);
    --ui-color-base-danger-heavy-hover: var(--ui-color-private-red-700-solid);
    --ui-color-base-utility-light: var(--ui-color-private-purple-150);
    --ui-color-base-utility-light-hover: var(--ui-color-private-purple-250);
    --ui-color-base-utility-medium: var(--ui-color-private-purple-300);
    --ui-color-base-utility-medium-hover: var(--ui-color-private-purple-400);
    --ui-color-base-utility-heavy: var(--ui-color-private-purple-600-solid);
    --ui-color-base-utility-heavy-hover: var(--ui-color-private-purple-700-solid);
    --ui-color-base-neutral-light: var(--ui-color-private-white-100);
    --ui-color-base-neutral-light-hover: var(--ui-color-private-white-150);
    --ui-color-base-neutral-medium: var(--ui-color-private-white-250);
    --ui-color-base-neutral-medium-hover: var(--ui-color-private-white-350);
    --ui-color-base-neutral-heavy: var(--ui-color-private-white-550);
    --ui-color-base-neutral-heavy-hover: var(--ui-color-private-white-650);
    --ui-color-base-misc-light: var(--ui-color-private-cool-grey-150);
    --ui-color-base-misc-light-hover: var(--ui-color-private-cool-grey-200);
    --ui-color-base-misc-medium: var(--ui-color-private-cool-grey-300);
    --ui-color-base-misc-medium-hover: var(--ui-color-private-cool-grey-400);
    --ui-color-base-misc-heavy: var(--ui-color-private-cool-grey-600-solid);
    --ui-color-base-misc-heavy-hover: var(--ui-color-private-cool-grey-700-solid);
    --ui-color-base-contrast: var(--ui-color-private-white-850);
    --ui-color-base-contrast-hover: var(--ui-color-private-white-700);
    --ui-color-base-contrast-simple-hover: var(--ui-color-private-white-150);
    --ui-color-base-contrast-accent-disabled: var(--ui-color-private-white-70);
    --ui-color-base-contrast-inverted: var(--ui-color-private-black-850);
    --ui-color-base-contrast-inverted-hover: var(--ui-color-private-black-700);
    --ui-color-base-contrast-inverted-simple-hover: var(--ui-color-private-black-50);
    --ui-color-base-contrast-inverted-accent-disabled: var(--ui-color-private-black-70);
    --ui-color-base-contrast-light: var(--ui-color-private-white-850);
    --ui-color-base-contrast-light-hover: var(--ui-color-private-white-700);
    --ui-color-base-contrast-light-simple-hover: var(--ui-color-private-white-150);
    --ui-color-base-contrast-light-accent-disabled: var(--ui-color-private-white-70);
    --ui-color-base-contrast-dark: var(--ui-color-private-black-850);
    --ui-color-base-contrast-dark-hover: var(--ui-color-private-black-700);
    --ui-color-base-contrast-dark-simple-hover: var(--ui-color-private-black-50);
    --ui-color-base-contrast-dark-accent-disabled: var(--ui-color-private-black-70);
    --ui-color-base-float: var(--ui-color-private-white-100-solid);
    --ui-color-base-float-hover: var(--ui-color-private-white-150-solid);
    --ui-color-base-float-medium: var(--ui-color-private-white-150-solid);
    --ui-color-base-float-heavy: var(--ui-color-private-white-250-solid);
    --ui-color-base-float-accent: var(--ui-color-private-white-150-solid);
    --ui-color-base-float-accent-hover: var(--ui-color-private-white-200-solid);
    --ui-color-base-float-announcement: var(--ui-color-private-white-150-solid);
    --ui-color-base-modal: var(--ui-color-base-background);
    --ui-color-line-generic: var(--ui-color-private-white-150);
    --ui-color-line-generic-hover: var(--ui-color-private-white-250);
    --ui-color-line-generic-active: var(--ui-color-private-white-300);
    --ui-color-line-generic-accent: var(--ui-color-private-white-150);
    --ui-color-line-generic-accent-hover: var(--ui-color-private-white-300);
    --ui-color-line-generic-solid: var(--ui-color-private-white-150-solid);
    --ui-color-line-contrast: var(--ui-color-private-white-250);
    --ui-color-line-contrast-inverted: var(--ui-color-private-black-100);
    --ui-color-line-contrast-light: var(--ui-color-private-white-250);
    --ui-color-line-contrast-dark: var(--ui-color-private-black-100);
    --ui-color-line-brand: var(--ui-color-private-yellow-600-solid);
    --ui-color-line-focus: var(--ui-color-private-cool-grey-450);
    --ui-color-line-light: var(--ui-color-private-white-500);
    --ui-color-line-info: var(--ui-color-private-blue-450);
    --ui-color-line-positive: var(--ui-color-private-green-450);
    --ui-color-line-warning: var(--ui-color-private-yellow-450);
    --ui-color-line-danger: var(--ui-color-private-red-450);
    --ui-color-line-utility: var(--ui-color-private-purple-450);
    --ui-color-line-misc: var(--ui-color-private-cool-grey-450);
    --ui-color-sfx-veil: var(--ui-color-private-black-600);
    --ui-color-sfx-shadow: var(--ui-color-private-black-200);
    --ui-color-sfx-shadow-heavy: var(--ui-color-private-black-500);
    --ui-color-sfx-shadow-light: var(--ui-color-private-black-200);
    --ui-color-sfx-fade: var(--ui-color-private-white-250);
    --ui-color-scroll-track: var(--ui-color-base-background);
    --ui-color-scroll-handle: var(--ui-color-private-white-150);
    --ui-color-scroll-handle-hover: var(--ui-color-private-white-250);
    --ui-color-scroll-corner: var(--ui-color-private-white-150);
    --ui-color-infographics-axis: var(--ui-color-private-white-150-solid);
    --ui-color-infographics-tooltip-bg: var(--ui-color-private-white-opaque-150);
}`;e.styles.inject(t,{key:`ui-base`}),e.styles.inject(`/* ============ Базовый button ============ */
.button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    box-sizing: border-box;
    border: 1px solid transparent;
    border-radius: var(--ui-border-radius-m);
    font-family: var(--ui-font-family-sans);
    font-weight: 500;
    line-height: 1;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
    text-decoration: none;
    transition: background-color .15s, border-color .15s, color .15s, box-shadow .15s;
    outline: none;
}
.button:focus-visible { box-shadow: 0 0 0 2px var(--ui-color-base-selection); }

/* ---- размеры ---- */
.button_size_xs { height: 24px; padding: 0 8px;  font-size: 12px; }
.button_size_s  { height: 28px; padding: 0 12px; font-size: 13px; }
.button_size_m  { height: 36px; padding: 0 16px; font-size: 14px; }
.button_size_l  { height: 44px; padding: 0 20px; font-size: 16px; }
.button_size_xl { height: 52px; padding: 0 24px; font-size: 18px; }

/* ---- pin ---- */
.button_pin_circle { border-radius: 50%; padding: 0; aspect-ratio: 1; }
.button_pin_round  { border-radius: 9999px; }

/* ---- view ---- */
.button_view_action            { background: var(--ui-color-base-brand); color: var(--ui-color-text-primary); }
.button_view_action:hover      { background: var(--ui-color-base-brand-hover); }
.button_view_action:active     { background: var(--ui-color-base-brand-hover); }

.button_view_normal            { background: #f5f5f5; color: var(--ui-color-text-primary); }
.button_view_normal:hover      { background: #ebebeb; }
.button_view_normal:active     { background: #e0e0e0; }

.button_view_raised            { background: var(--ui-color-text-light-primary); color: var(--ui-color-text-primary); box-shadow: 0 2px 8px rgba(0,0,0,.12); }
.button_view_raised:hover      { box-shadow: 0 4px 12px rgba(0,0,0,.18); }

.button_view_outlined              { background: transparent; border-color: var(--ui-color-base-generic); color: var(--ui-color-text-primary); }
.button_view_outlined:hover        { border-color: var(--ui-color-base-generic-hover); background: rgba(0,0,0,.03); }
.button_view_outlined-action       { background: transparent; border-color: var(--ui-color-base-brand); color: var(--ui-color-text-primary); }
.button_view_outlined-action:hover { background: rgba(255,219,77,.1); }
.button_view_outlined-info         { background: transparent; border-color: var(--ui-color-base-info-heavy); color: var(--ui-color-base-info-heavy); }
.button_view_outlined-info:hover   { background: rgba(24,144,255,.08); }
.button_view_outlined-success      { background: transparent; border-color: var(--ui-color-base-success-heavy); color: var(--ui-color-base-success-heavy); }
.button_view_outlined-success:hover{ background: rgba(82,196,26,.08); }
.button_view_outlined-warning      { background: transparent; border-color: var(--ui-color-base-warning-heavy); color: var(--ui-color-base-warning-heavy); }
.button_view_outlined-warning:hover{ background: rgba(250,173,20,.08); }
.button_view_outlined-danger       { background: transparent; border-color: var(--ui-color-base-danger-heavy); color: var(--ui-color-base-danger-heavy); }
.button_view_outlined-danger:hover { background: rgba(255,77,79,.08); }
.button_view_outlined-utility      { background: transparent; border-color: var(--ui-color-base-utility-heavy); color: var(--ui-color-base-utility-heavy); }
.button_view_outlined-utility:hover{ background: rgba(114,46,209,.08); }

.button_view_flat                  { background: transparent; color: var(--ui-color-text-primary); }
.button_view_flat:hover            { background: rgba(0,0,0,.05); }
.button_view_flat-secondary        { background: transparent; color: var(--ui-color-text-secondary); }
.button_view_flat-secondary:hover  { background: rgba(0,0,0,.05); }
.button_view_flat-action           { background: transparent; color: var(--ui-color-text-primary); }
.button_view_flat-action:hover     { background: rgba(255,219,77,.15); }
.button_view_flat-info             { background: transparent; color: var(--ui-color-base-info-heavy); }
.button_view_flat-info:hover       { background: rgba(24,144,255,.08); }
.button_view_flat-success          { background: transparent; color: var(--ui-color-base-success-heavy); }
.button_view_flat-success:hover    { background: rgba(82,196,26,.08); }
.button_view_flat-warning          { background: transparent; color: var(--ui-color-base-warning-heavy); }
.button_view_flat-warning:hover    { background: rgba(250,173,20,.08); }
.button_view_flat-danger           { background: transparent; color: var(--ui-color-base-danger-heavy); }
.button_view_flat-danger:hover     { background: rgba(255,77,79,.08); }
.button_view_flat-utility          { background: transparent; color: var(--ui-color-base-utility-heavy); }
.button_view_flat-utility:hover    { background: rgba(114,46,209,.08); }

.button_view_contrast              { background: var(--ui-color-base-contrast); color: var(--ui-color-text-light-primary); }
.button_view_contrast:hover        { background: #333; }
.button_view_contrast-inverted     { background: var(--ui-color-text-light-primary); color: var(--ui-color-text-primary); border-color: var(--ui-color-base-contrast); }
.button_view_contrast-inverted:hover { background: #f0f0f0; }
.button_view_contrast-light        { background: var(--ui-color-text-light-primary); color: var(--ui-color-text-primary); border-color: var(--ui-color-base-generic); }
.button_view_contrast-light:hover  { background: #f5f5f5; }
.button_view_contrast-dark         { background: var(--ui-color-base-contrast); color: var(--ui-color-text-light-primary); }
.button_view_contrast-dark:hover   { background: #333; }

/* ---- selected ---- */
.button_selected { box-shadow: inset 0 0 0 2px currentColor; }

/* ---- disabled ---- */
.button:disabled,
.button_disabled {
    opacity: .5;
    cursor: not-allowed;
}
.button_disabled[href] { pointer-events: none; }

/* ---- loading ---- */
.button_loading { pointer-events: none; position: relative; }
.button_loading .button__content { opacity: 0; }
.button_loading::after {
    content: '';
    position: absolute; inset: 0; margin: auto;
    width: 16px; height: 16px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: button-spin .6s linear infinite;
}
@keyframes button-spin { to { transform: rotate(360deg); } }

/* ---- width ---- */
.button_width_auto { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.button_width_max  { width: 100%; }

/* ---- onlyIcon ---- */
.button_only-icon { padding: 0; width: auto; aspect-ratio: 1; }

/* ---- иконки ---- */
.button__icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.button__icon svg { width: 1em; height: 1em; display: block; }

        `,{key:`ui-button`});var n=e.component({$name:`ui-button`,$props:{view:{type:String,default:`normal`},size:{type:String,default:`m`},pin:{type:String,default:``},selected:{type:Boolean,default:!1},disabled:{type:Boolean,default:!1},loading:{type:Boolean,default:!1},width:{type:String,default:``},onlyIcon:{type:Boolean,default:!1},href:{type:String,default:``},target:{type:String,default:``},startIcon:{type:String,default:``},endIcon:{type:String,default:``},ariaLabel:{type:String,default:``}},$computed:{btnClass(){let e=this.$props,t=[`button`];return t.push(`button_view_`+(e.view||`normal`)),t.push(`button_size_`+(e.size||`m`)),e.pin&&t.push(`button_pin_`+e.pin),e.selected&&t.push(`button_selected`),e.loading&&t.push(`button_loading`),(e.disabled||e.loading)&&t.push(`button_disabled`),e.width&&t.push(`button_width_`+e.width),e.onlyIcon&&t.push(`button_only-icon`),t.join(` `)},isLink(){return!!this.$props.href},hrefAttr(){return this.$props.href||null},targetAttr(){return this.$props.target||null},disabledAttr(){return this.$props.disabled||this.$props.loading?!0:null},ariaLabelAttr(){return this.$props.ariaLabel||null},startIconHtml(){return this.$props.startIcon||``},endIconHtml(){return this.$props.endIcon||``},iconStyle(){let e={xs:12,s:14,m:16,l:18,xl:20,xxl:24}[this.$props.size]||16;return{width:e+`px`,height:e+`px`}}},handleLinkClick(e){(this.$props.disabled||this.$props.loading)&&(e.preventDefault(),e.stopPropagation())},$html:`<a
  data-if="isLink"
  data-class="btnClass"
  data-attr-href="hrefAttr"
  data-attr-target="targetAttr"
  data-attr-aria-disabled="disabledAttr"
  data-attr-aria-label="ariaLabelAttr"
  data-on-click="handleLinkClick:$event"
>
  <ui-icon data-if="startIconHtml" class="button__icon" data-html="startIconHtml" data-style="iconStyle"></ui-icon>
  <span data-if-not="$props.onlyIcon" class="button__content"><slot></slot></span>
  <span data-if="endIconHtml" class="button__icon" data-html="endIconHtml" data-style="iconStyle"></span>
</a>

<button
  data-if-not="isLink"
  type="button"
  data-class="btnClass"
  data-attr-disabled="disabledAttr"
  data-attr-aria-label="ariaLabelAttr"
>
  <ui-icon data-if="startIconHtml" class="button__icon" data-html="startIconHtml" data-style="iconStyle"></ui-icon>
  <span data-if-not="$props.onlyIcon" class="button__content"><slot></slot></span>
  <span data-if="endIconHtml" class="button__icon" data-html="endIconHtml" data-style="iconStyle"></span>
</button>
`});e.styles.inject(t,{key:`ui-base`});var r={plus:`<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>`,trash:`<svg viewBox="0 0 16 16"><path d="M3 5v10M5 5V3h6v2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>`,arrow:`<svg viewBox="0 0 16 16"><path d="M4 8h8M8 4l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`,check:`<svg viewBox="0 0 16 16"><path d="M3 8.5l3.5 3.5 6.5-7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`},i=e.component({$name:`ui-icon`,$props:{data:{type:String,required:!0},width:{type:[Number,String]},height:{type:[Number,String]},size:{type:[Number,String]},fill:{type:String,default:`currentColor`},stroke:{type:String,default:`none`},color:{type:String,default:`currentColor`},className:{type:String,default:``},style:{type:Object,default:{}}},$computed:{classAttr(){return this.$props.className||``},iconData(){let e=this.$props.data;return e?r[e]||e:``},iconStyle(){let e=this.$props,t=e.size==null?{width:e.width==null?void 0:e.width,height:e.height==null?void 0:e.height}:{width:e.size,height:e.size};return{...t.width==null?{}:{width:String(t.width)},...t.height==null?{}:{height:String(t.height)},fill:e.fill,stroke:e.stroke,color:e.color,...e.style||{}}}},$html:`<span data-html="iconData" data-style="iconStyle" data-class="classAttr"></span>`});export{n as button,i as icon};
//# sourceMappingURL=ui.esm.min.mjs.map