# Web

The web target builds a responsive page. You edit three screens at once and export one HTML file with real media queries.

<img class="shot" src="/screenshots/web-breakpoints.jpg" alt="A cafe page on desktop, tablet and mobile">

## Breakpoints

| Screen | Frame width | Media query |
| --- | --- | --- |
| Desktop | 1280 px | none, this is the base |
| Tablet | 810 px | `(max-width: 1279px)` |
| Mobile | 390 px | `(max-width: 767px)` |

The three frames sit side by side on the canvas. The active one has a blue label and takes the edits. Click anything in another frame to make that frame active and select the same block there.

## Inheritance

Desktop is the base style. A change made while Tablet is active is stored as an override for tablet only. Mobile inherits from tablet, and tablet inherits from desktop.

```text
desktop   fontSize 34
tablet    fontSize 28        ← override
mobile    (inherits 28)
```

Overrides are saved in `style.bp` of the block:

```json
{
  "style": {
    "fontSize": 34,
    "bp": {
      "tablet": { "fontSize": 28 },
      "mobile": { "cols": 1, "direction": "row" }
    }
  }
}
```

## The breakpoint table

The **Style** tab starts with a table that has a column for each screen:

| Group | Rows |
| --- | --- |
| Tekst | size, line height, weight, alignment |
| Układ | max width, side margin, padding, width, space above and below, visibility |
| Siatka kart | columns, card direction, gap between cards (repeated sections) |
| Rozkład | direction, gap and minimum height of a section, stacking of columns, full-width buttons |

Only the rows that make sense for the selected block are shown. Inherited values are grey, overrides are blue and the active screen is highlighted. The footer counts the overrides of the active screen, and **Przywróć bazowe** drops them.

## Blocks for the web

- **Navigation** has a title and links. On phones the links are hidden behind a **Menu** button.
- **Repeated sections** turn an array into a grid of cards, see [Tables and cards](/guide/loops).
- **Buttons** can be solid or outline, and full width on a given screen.
- **Images** have a width and can be hidden on a given screen.
- **Columns** can stack on a given screen, with their own side padding.

## Exporting

**Publish → Pobierz stronę HTML** saves one self-contained file: the markup, the page CSS and the media queries. **Kopiuj HTML strony** puts it on the clipboard.

Overrides become rules like this, which win over the inline base style:

```css
@media (max-width: 767px) {
  [data-bid="b12"] { --fs: 28px !important; }
}
```

**Preview** and **Split** load that exact file into frames of the right width, so what you check is what you ship.

<img class="shot" src="/screenshots/web-split.jpg" alt="The exported page at 1280, 810 and 390 px">
