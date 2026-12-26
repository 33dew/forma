# Tables and cards

There are two ways to show a list from the data: a **table** and a **repeated section**.

## Tables

A table has a source, an item name and columns. The source is an array path such as `items`, or an expression that returns an array. Each column has a header, a cell and an alignment. The cell is ordinary text with fields, so it can mix `item.name` with any formatting.

<img class="shot" src="/screenshots/pdf-values.jpg" alt="The items table with its loop settings">

| Setting | Meaning |
| --- | --- |
| Sort | Sort by a field, up or down |
| Filter | An expression; rows for which it is false are skipped |
| Footer | A summary row, for example the totals |
| Limit | Show at most N rows. Email uses it to keep Gmail from clipping the message |
| When empty | Hide the table or show a message |
| Repeat header | Print the header again on each new page (PDF) |
| Do not split rows | Keep a row on one page (PDF) |
| Minimum rows | Keep at least N rows together when a table breaks (PDF) |
| Carry over | A field printed at the bottom of a page and the top of the next one, such as the running net total (PDF) |

### Grouping

The source can be any expression. The VAT summary of the invoice groups the items by rate:

```text
source     grupuj(items, item.vat)
item name  group
cells      group.key   suma(group.items, net)   suma(group.items, vatAmount)
```

`grupuj` returns a list of `{ key, items }` sorted by key, largest first.

## Repeated sections

A section can repeat for every element of an array. Its children are the template of one card. On the web the cards form a grid, and the number of columns and the direction of each card can be set per screen.

The cafe page uses it for the offer:

```text
section    repeat products as product
           columns: 3 on desktop and tablet, 1 on mobile, cards in rows
  image    background from product.color
  text     product.name
  text     product.notes
  text     product.price
```

`bgFrom` takes a colour from the data, so every card can have its own.
