<div align="center">

<img src=".github/assets/icon.svg" width="88" height="88" alt="Forma">

# Forma

**One template. PDF, email and web.**

A block editor for documents with variables. Build an invoice once,<br>
then render it as a paginated PDF, an email that holds up in Outlook, Gmail and Apple Mail,<br>
or a responsive page with styles for desktop, tablet and mobile.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![React 18](https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)
[![Docs](https://img.shields.io/badge/docs-VitePress-1D5BD8)](https://33dew.github.io/forma/)

[Documentation](https://33dew.github.io/forma/) ·
[Live demo](https://33dew.github.io/forma/app/) ·
[Features](#features) ·
[Run it](#run-it) ·
[PDF](#pdf) ·
[Email](#email) ·
[Web](#web) ·
[Data and formulas](#data-and-formulas) ·
[Render from the CLI](#render-from-the-cli) ·
[How it works](#how-it-works)

</div>

<img src="docs/public/cover.jpg" alt="Forma: an invoice email in the editor, with compatibility warnings for Outlook, Gmail and Apple Mail">

---

## Features

- **One document model, several outputs.** A template is a JSON tree of blocks. The same tree renders as an A4 page, a table-based email or a responsive page.
- **Real pagination.** Tables split between pages with a repeated header, a carried-over subtotal and a minimum number of rows per page. Blocks can refuse to split, and the first page can have its own header.
- **Emails that survive Outlook.** Table layout, a ghost table for Word, VML buttons with rounded corners, a preheader, dark mode rules and the 102 KB Gmail limit.
- **A preview for each mail client.** Gmail web, Outlook desktop, Apple Mail and iOS Mail, in light and dark mode, side by side.
- **A compatibility panel.** Numbered issues pinned to the blocks that cause them, each with a one-click fix.
- **Three screens at once.** Desktop, tablet and mobile side by side. Smaller screens inherit the larger one, and you override only what differs.
- **Fields you drag into text.** Variables are pills inside the text. Drop a field where the cursor is, or drop an array to get a table.
- **Computed fields.** Per-row and global formulas with functions such as `suma()`, `grupuj()` and `zaokr()`, and formatting steps down to the amount in words.
- **Conditions and loops.** Show a block only when the data says so, or show something else instead. See the result for every dataset at once.
- **Keyboard first.** ⌘K inserts anything, `/` inserts blocks, `{{` inserts fields, arrows and ⌥ arrows move around the tree.

The interface is in Polish, because the first templates are Polish invoices.

| | |
| :---: | :---: |
| ![The invoice template with field pills and a loop over items](docs/public/screenshots/pdf-template.jpg) | ![The same invoice filled with data and the loop settings of the items table](docs/public/screenshots/pdf-values.jpg) |
| A template with fields and a loop | The same template with data |
| ![A 34-item invoice split into two pages with a repeated header](docs/public/screenshots/pdf-pages.jpg) | ![The formula editor for the VAT amount of each row](docs/public/screenshots/pdf-formula.jpg) |
| Two pages with a carried-over subtotal | A per-row formula, checked on every dataset |
| ![The email editor with numbered compatibility issues](docs/public/screenshots/email-compat.jpg) | ![The email in Outlook, Apple Mail dark and iOS Mail dark side by side](docs/public/screenshots/email-split.jpg) |
| Compatibility issues pinned to blocks | Outlook, Apple Mail and iOS Mail side by side |
| ![A cafe page on desktop, tablet and mobile with the breakpoint table in the inspector](docs/public/screenshots/web-breakpoints.jpg) | ![The exported page with media queries at three widths](docs/public/screenshots/web-split.jpg) |
| Overrides per screen, inherited values in grey | The exported HTML at 1280, 810 and 390 px |

> Forma is at version 0.1. PDF, email and web work end to end. A server-side render API is next.

## Run it

Requires Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173, or try the [live demo](https://33dew.github.io/forma/app/) without installing anything. The editor starts with a sample invoice and four datasets. Switch to **Email** in the top bar for the invoice email, or to **Web** for a cafe page.

```bash
npm test
npm run typecheck
npm run build
```

Templates and the UI state are saved in `localStorage`. The menu next to the template name exports and imports templates as JSON.

## PDF

- A4 or Letter with your own margins. Page breaks are measured in the browser, so what you see is what prints.
- Tables repeat their header on every page, carry the subtotal over to the next one and keep at least N rows together.
- Separate headers for the first and the following pages, and a footer with `Page X of Y`.
- **Publish → Download PDF** prints through the browser with `@page`, so text stays text.

## Email

The compiler in [`src/core/email.ts`](src/core/email.ts) writes HTML that mail clients accept:

- tables only, inline styles, a 600 px card that stacks on phones,
- `<!--[if mso]>` ghost tables and VML buttons for Outlook on Windows,
- a hidden preheader, `color-scheme` meta tags and dark mode rules for Apple Mail and Outlook.com,
- a size report for every dataset against the 102 KB limit after which Gmail clips the message.

The **Compatibility** tab lists what will go wrong and where:

| Issue | Clients | Fix |
| --- | --- | --- |
| Rounded button corners | Outlook desktop | Add a VML version |
| Background image | Outlook desktop | Keep the solid colour |
| Dark logo or text in dark mode | Apple Mail, iOS Mail | Add a light colour for dark mode |
| Brand font | Gmail, Outlook | Pick the fallback font |
| Too many rows for Gmail | Gmail web, Android, iOS | Show at most 5 rows and "and N more" |
| Missing subject, preheader or alt text | All | Jump to the field |

**Publish → Copy email HTML** puts the result on the clipboard, ready for your sending service.

## Web

- Three frames, 1280, 810 and 390 px wide, edited side by side. Click a frame to make it active.
- Desktop is the base style. A change made on tablet or mobile is stored as an override for that screen only, and mobile inherits tablet.
- The **Style** tab shows a Desktop / Tablet / Mobile table for size, line height, weight, alignment, max width, margins, spacing and visibility. Inherited values are grey, overrides are blue, and **Restore base** drops the overrides of one screen.
- A section can repeat for every item of an array as a grid of cards, with its own number of columns and card direction on each screen.
- The navigation hides its links behind **Menu** on phones.
- **Publish → Download page HTML** writes one file with real media queries. **Preview** and **Split** load that exact file in frames, so what you check is what you ship.

## Data and formulas

Each template has a schema and any number of datasets. Edit a dataset as JSON, and new fields join the schema.

```text
item.qty × item.price                    per-row net amount
zaokr(net × item.vat / 100, 2)           per-row VAT, rounded
suma(items, gross)                       total of a computed column
grupuj(items, item.vat)                  rows grouped by VAT rate
toPay > 15000 i client.nip != ""         a condition
dni(invoice.sentDate, invoice.dueDate)   days left
```

Formatting steps turn a number into `9 530,88 zł`, a date into `1 stycznia 2027` and an amount into `dziewięć tysięcy pięćset trzydzieści złotych 88/100`.

## Render from the CLI

With the dev server running, render a template with any data to a PDF:

```bash
npm run render -- -t examples/faktura-vat.forma.json -d examples/dane-bistro.json -o bistro.pdf
npm run render -- -t examples/faktura-vat.forma.json --dataset big -o big.pdf
```

It uses the installed Chrome through Playwright and prints the page count.

## How it works

```text
src/core      document model and engine, no React
  types.ts      blocks, inline nodes, computed fields, conditions, datasets
  expr.ts       expression parser and evaluator
  format.ts     money, dates, percentages, amounts in words
  resolve.ts    data context, computed fields, conditions
  tree.ts       block tree operations
  email.ts      email compiler
  emailLint.ts  compatibility checks and size report
  web.ts        breakpoints, style inheritance and media queries
src/render    React renderer: blocks, PDF pagination and the web page
src/editor    the editor: store, canvas, panels, palette, formula editor, email preview
src/data      sample invoice, invoice email and cafe page
```

The renderer does not know about the editor. The editor adds selection and inline editing through a small `Decorations` interface, so the same code draws the canvas, the preview and the print.

## Documentation

The full guide, the expression reference and the template format are at **[33dew.github.io/forma](https://33dew.github.io/forma/)**. The source is in [`docs/`](docs).

## License

[MIT](LICENSE)
