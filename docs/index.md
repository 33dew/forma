---
layout: home

hero:
  name: Forma
  text: One template. PDF, email and web.
  tagline: A block editor for documents with variables. Build an invoice once, then render it as a paginated PDF, an email that holds up in Outlook, or a responsive page.
  image:
    src: /logo.svg
    alt: Forma
  actions:
    - theme: brand
      text: Get started
      link: /guide/introduction
    - theme: alt
      text: Open the live demo
      link: https://33dew.github.io/forma/app/
      target: _blank
    - theme: alt
      text: GitHub
      link: https://github.com/33dew/forma

features:
  - icon: 📄
    title: Real pagination
    details: Tables split between pages with a repeated header, a carried-over subtotal and a minimum number of rows per page. What you see is what prints.
    link: /targets/pdf
  - icon: ✉️
    title: Emails that survive Outlook
    details: Table layout, ghost tables for Word, VML buttons, dark mode rules and a size report against the 102 KB Gmail limit.
    link: /targets/email
  - icon: 🖥️
    title: Three screens at once
    details: Desktop, tablet and mobile side by side. Smaller screens inherit the larger one and you override only what differs.
    link: /targets/web
  - icon: 🧮
    title: Computed fields
    details: Per-row and global formulas with suma(), grupuj() and zaokr(), and formatting steps down to the amount in words.
    link: /guide/computed
  - icon: 🔀
    title: Conditions and loops
    details: Show a block only when the data says so, or show something else instead. Check the result for every dataset at once.
    link: /guide/conditions
  - icon: ⌨️
    title: Keyboard first
    details: ⌘K inserts anything, / inserts blocks, {{ inserts fields, arrows and ⌥ arrows move around the tree.
    link: /reference/shortcuts
---

<div class="vp-doc" style="max-width: 1152px; margin: 64px auto 0; padding: 0 24px;">

<img class="shot" src="/cover.jpg" alt="An invoice email in the Forma editor with compatibility warnings">

## Try it in a minute

```bash
git clone https://github.com/33dew/forma.git
cd forma
npm install
npm run dev
```

The editor opens with a sample invoice and four datasets. Switch to **Email** or **Web** in the top bar to see the same idea on the other targets. Or skip the install and open the [live demo](https://33dew.github.io/forma/app/).

</div>
