import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Forma',
  description: 'A block editor for documents with variables. One template renders as a paginated PDF, an Outlook-safe email or a responsive page.',
  base: '/forma/',
  cleanUrls: true,
  ignoreDeadLinks: 'localhostLinks',
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/forma/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#1d5bd8' }],
    ['meta', { property: 'og:title', content: 'Forma' }],
    ['meta', { property: 'og:description', content: 'One template. PDF, email and web.' }],
    ['meta', { property: 'og:image', content: 'https://33dew.github.io/forma/cover.jpg' }],
  ],
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/introduction', activeMatch: '/guide/' },
      { text: 'Targets', link: '/targets/pdf', activeMatch: '/targets/' },
      { text: 'Reference', link: '/reference/expressions', activeMatch: '/reference/' },
      { text: 'Live demo', link: 'https://33dew.github.io/forma/app/', target: '_blank' },
      {
        text: 'v0.1.0',
        items: [
          { text: 'Source', link: 'https://github.com/33dew/forma' },
          { text: 'Issues', link: 'https://github.com/33dew/forma/issues' },
        ],
      },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Getting started',
          items: [
            { text: 'Introduction', link: '/guide/introduction' },
            { text: 'Run it', link: '/guide/getting-started' },
            { text: 'The editor', link: '/guide/editor' },
          ],
        },
        {
          text: 'Templates',
          items: [
            { text: 'Data and datasets', link: '/guide/data' },
            { text: 'Computed fields', link: '/guide/computed' },
            { text: 'Conditions', link: '/guide/conditions' },
            { text: 'Tables and cards', link: '/guide/loops' },
          ],
        },
      ],
      '/targets/': [
        {
          text: 'Targets',
          items: [
            { text: 'PDF', link: '/targets/pdf' },
            { text: 'Email', link: '/targets/email' },
            { text: 'Web', link: '/targets/web' },
          ],
        },
      ],
      '/reference/': [
        {
          text: 'Reference',
          items: [
            { text: 'Expressions', link: '/reference/expressions' },
            { text: 'Formatting steps', link: '/reference/formatting' },
            { text: 'Template format', link: '/reference/template' },
            { text: 'Keyboard shortcuts', link: '/reference/shortcuts' },
            { text: 'Render CLI', link: '/reference/cli' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/33dew/forma' }],
    editLink: {
      pattern: 'https://github.com/33dew/forma/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    search: { provider: 'local' },
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2026 Michał Romanowski',
    },
  },
})
