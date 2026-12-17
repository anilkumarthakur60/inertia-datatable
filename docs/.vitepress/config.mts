import { defineConfig } from 'vitepress'

export default defineConfig({
    title: 'Inertia DataTable',
    description: 'Server-side data tables for Laravel and Inertia.js, with Vue 3 and React.',
    // Served from https://anilkumarthakur60.github.io/inertia-datatable/
    base: '/inertia-datatable/',
    cleanUrls: true,
    lastUpdated: true,
    themeConfig: {
        nav: [
            { text: 'Guide', link: '/guide/installation' },
            { text: 'API reference', link: '/api-reference' },
            { text: 'Compatibility', link: '/compatibility' },
        ],
        sidebar: [
            {
                text: 'Getting started',
                items: [
                    { text: 'Installation and quick start', link: '/guide/installation' },
                    { text: 'Examples', link: '/guide/examples' },
                    { text: 'Configuration', link: '/guide/configuration' },
                ],
            },
            {
                text: 'Server',
                items: [
                    { text: 'Columns', link: '/guide/columns' },
                    { text: 'Filtering', link: '/guide/filtering' },
                    { text: 'Sorting and search', link: '/guide/sorting-and-search' },
                    { text: 'Customizing data', link: '/guide/customizing-data' },
                    { text: 'CSV export', link: '/guide/export' },
                    { text: 'Security', link: '/guide/security' },
                ],
            },
            {
                text: 'Client',
                items: [
                    { text: 'Components and theming', link: '/guide/components' },
                    { text: 'Headless usage', link: '/guide/headless' },
                    { text: 'Editing and interactions', link: '/guide/interactions' },
                    { text: 'Reordering', link: '/guide/reordering' },
                ],
            },
            {
                text: 'Reference',
                items: [
                    { text: 'API reference', link: '/api-reference' },
                    { text: 'Messages', link: '/reference/messages' },
                    { text: 'Class names', link: '/reference/class-names' },
                    { text: 'Compatibility', link: '/compatibility' },
                    { text: 'Extending', link: '/guide/extending' },
                    { text: 'Troubleshooting', link: '/guide/troubleshooting' },
                    { text: 'Upgrading', link: '/guide/upgrading' },
                ],
            },
            {
                text: 'Maintainers',
                items: [
                    { text: 'Requirements', link: '/requirements' },
                    { text: 'Implementation plan', link: '/plans/2026-12-17-datatable-phases' },
                    { text: 'Releasing', link: '/releasing' },
                ],
            },
        ],
        search: {
            provider: 'local',
        },
        socialLinks: [{ icon: 'github', link: 'https://github.com/anilkumarthakur60/inertia-datatable' }],
        footer: {
            message: 'Released under the MIT License.',
        },
    },
})
