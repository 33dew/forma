# Introduction

Forma is a block editor for documents that are filled with data. You build a template once, out of sections, columns, text, tables, buttons and images, and you put fields inside the text where the data should go. Then you render it.

There are three targets:

| Target | Output | Built for |
| --- | --- | --- |
| [PDF](/targets/pdf) | Paginated A4 or Letter pages, printed by the browser | Invoices, quotes, reports |
| [Email](/targets/email) | Table-based HTML with inline styles | Outlook, Gmail, Apple Mail, iOS Mail |
| [Web](/targets/web) | One HTML file with media queries | Landing pages, offers, menus |

## Why another editor

Editors like Puck are great for pages, but documents with variables need more than a page builder:

- an invoice has to break between pages in the right place and carry the subtotal over,
- an email has to be written as tables because Outlook renders HTML with Word,
- a field is not just text: it has a type, a format and sometimes a formula behind it,
- a block can depend on the data, so you want to see the template filled with several datasets at once.

Forma keeps one JSON tree of blocks and writes a separate renderer for each target. The editor never talks to the renderer directly. It adds selection and inline editing through a small `Decorations` interface, so the canvas, the preview, the print and the export all share the same code.

## What it looks like

<img class="shot" src="/screenshots/pdf-template.jpg" alt="The invoice template with field pills">

Fields are pills inside the text. Press <kbd>V</kbd> to swap them for real values from the selected dataset.

<img class="shot" src="/screenshots/pdf-values.jpg" alt="The invoice filled with data">

::: info Language
The interface and the function names are in Polish, because the first templates are Polish invoices. Every function also has an English alias, see [Expressions](/reference/expressions).
:::

## Status

Forma is at version 0.1. PDF, email and web work end to end. A server-side render API is next.
