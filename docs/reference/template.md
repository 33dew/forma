# Template format

A template is one JSON file. The editor menu exports and imports it, and the [Render CLI](/reference/cli) reads it. The types are defined in [`src/core/types.ts`](https://github.com/33dew/forma/blob/main/src/core/types.ts).

```json
{
  "id": "faktura-vat",
  "title": "Faktura VAT",
  "target": "pdf",
  "schema": [],
  "computed": [],
  "datasets": [],
  "brand": {},
  "page": { "size": "A4", "margin": 40, "header": [], "headerNext": [], "footer": [] },
  "body": [],
  "email": {}
}
```

| Key | Meaning |
| --- | --- |
| `target` | `pdf`, `email` or `web` |
| `schema` | Fields: `{ key, label, type, children? }` |
| `computed` | [Computed fields](#computed-fields) |
| `datasets` | `{ id, name, data }` |
| `brand` | Name, colours (`primary`, `accent`, `ink`, `muted`, `line`), font and logo text |
| `page` | Size, margin and the header, next-page header and footer block lists (PDF) |
| `body` | The block tree |
| `email` | Subject, preheader, sender, width, background, fallback font and dismissed issues (email) |

## Blocks

Every block has an `id` and a `type`, and may have a `name`, a `condition`, `keepTogether` and a `style`.

| Type | Own fields |
| --- | --- |
| `section` | `children`, `repeat?: { source, itemName }`, `bgFrom?` |
| `columns` | `widths: number[]`, `columns: Block[][]` |
| `text` | `variant`, `content: Inline[]` |
| `logo` | `title`, `subtitle` |
| `table` | `source`, `itemName`, `columns`, `sort?`, `filter?`, `footer?`, `repeatHeader`, `noSplitRow`, `minRows`, `whenEmpty`, `rowLine`, `carryOver?`, `hideHeader?`, `limit?` |
| `qr` | `value`, `label`, `caption` |
| `button` | `label`, `href`, `vml?`, `full?`, `variant?: solid \| outline` |
| `image` | `src`, `alt`, `width`, `href?` |
| `nav` | `title`, `links: string[]` |
| `divider` | |
| `spacer` | `height` |

Text variants are `title`, `h2`, `h3`, `body`, `strong`, `label`, `small` and `amount`.

## Inline content

Text is a list of inline nodes, not HTML:

```json
[
  { "t": "text", "v": "Termin płatności: " },
  { "t": "var", "path": "invoice.dueDate", "b": true },
  { "t": "text", "v": ", do zapłaty " },
  { "t": "fx", "id": "toPay" }
]
```

| Node | Meaning |
| --- | --- |
| `{ t: "text", v }` | Plain text |
| `{ t: "var", path }` | A field from the data |
| `{ t: "fx", id }` | A computed field |
| `{ t: "expr", src, label, fmt? }` | An inline expression |
| `{ t: "page" }`, `{ t: "pages" }` | Page number and page count (PDF) |

Any node can have `b: true` for bold.

## Computed fields

```json
{
  "id": "vatAmount",
  "label": "Kwota VAT",
  "expr": "zaokr(net × item.vat / 100, 2)",
  "scope": "items",
  "steps": [{ "kind": "money", "currency": "PLN" }]
}
```

`scope` makes the field per row. `steps` are the [formatting steps](/reference/formatting). `note` is a description shown in the editor, and `fmt` is the type used when there are no steps.

## Conditions

```json
{
  "join": "and",
  "rules": [{ "left": "toPay", "op": "gt", "right": "15000" }],
  "otherwise": "alt",
  "alt": [{ "id": "a1", "type": "text", "variant": "small", "content": [{ "t": "text", "v": "Płatność standardowa" }] }]
}
```

See [Conditions](/guide/conditions) for the operators.

## Style

| Key | Meaning |
| --- | --- |
| `align`, `color`, `background`, `darkColor` | Text alignment and colours. `darkColor` is used in email dark mode |
| `padding`, `marginTop`, `marginBottom`, `gap`, `radius` | Spacing and corners, in pixels |
| `border` | `none`, `line`, `box` or `hatch` |
| `backgroundImage` | A background image URL |
| `fontSize`, `lineHeight`, `fontWeight` | Text size (web) |
| `maxWidth`, `padX`, `width`, `height` | Sizes (web) |
| `hidden`, `direction`, `cols`, `stack`, `fullWidth` | Layout (web) |
| `bp` | Overrides for `tablet` and `mobile`, see [Web](/targets/web#inheritance) |
