# PDF

The PDF target renders the template as A4 or Letter pages in the browser and prints them with `@page`, so text stays text and fonts are embedded.

<img class="shot" src="/screenshots/pdf-pages.jpg" alt="A 34-item invoice split into two pages">

## Page setup

| Setting | Meaning |
| --- | --- |
| Size | A4 or Letter |
| Margin | One margin for all sides |
| Header | Printed at the top of the first page |
| Header on next pages | Printed at the top of every page after the first, usually a shorter one |
| Footer | Printed at the bottom of every page. It can hold the page number and the page count |

The header, the body and the footer are separate regions in Layers. Page numbers are inline nodes, so the footer can read `Strona 1 z 2` in any style.

## How pages break

Breaks are measured in the browser, block by block, with the real fonts. What you see in Edit is what prints.

- A block with **keep together** moves to the next page as a whole instead of being cut.
- A table splits between rows. With **repeat header** the header is printed again at the top of the next page.
- **Minimum rows** keeps at least N rows on each side of a break, so a page never ends with one lonely row.
- **Carry over** prints a running value at the bottom of a page and again at the top of the next one, for example `do przeniesienia, netto 15 023,10`.
- **Do not split rows** keeps tall rows in one piece.

Switch to the `big` dataset of the sample invoice to see all of it on 34 items.

## Printing

**Publish → Pobierz PDF**, or <kbd>⌘</kbd> <kbd>P</kbd>, renders all pages into a print layer and opens the browser print dialog. Choose **Save as PDF**. Background colours are kept.

To render without the editor, use the [Render CLI](/reference/cli).
