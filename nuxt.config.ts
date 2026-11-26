import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// aequitas is consumed from its built dist/ in the sibling checkout. Run `pnpm build` there first.
const root = dirname(fileURLToPath(import.meta.url));
const aequitas =
    resolve(root, process.env.AEQUITAS_DIST ?? '../aequitas/dist') + '/';

export default defineNuxtConfig({
    compatibilityDate: '2026-10-01',
    css: [
        `${aequitas}aequitas.css`,
        `${aequitas}aequitas.icons.css`,
        '~/assets/app.css',
    ],
    alias: { '@aequitas': aequitas },
    app: {
        head: {
            // data-ae-manual: importing aequitas.js (setTheme) must not run its DOM-scanning init.
            // data-aurora: aequitas' page-wide light behind the frost, static.
            // data-radius="soft": rounded corners instead of aequitas' square default.
            htmlAttrs: { lang: 'en', 'data-ae-manual': '', 'data-aurora': '', 'data-radius': 'soft' },
            title: 'Brag Doc',
        },
    },
    vite: { server: { fs: { allow: [root, resolve(aequitas, '..')] } } },
});
