export default defineNuxtConfig({
    compatibilityDate: '2026-10-01',
    css: ['~/assets/style.css'],
    app: {
        head: {
            htmlAttrs: { lang: 'en' },
            title: 'Brag Doc',
            meta: [{ name: 'color-scheme', content: 'dark' }],
            link: [
                { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
                {
                    rel: 'preconnect',
                    href: 'https://fonts.gstatic.com',
                    crossorigin: '',
                },
                {
                    rel: 'stylesheet',
                    href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600&display=swap',
                },
            ],
        },
    },
});
