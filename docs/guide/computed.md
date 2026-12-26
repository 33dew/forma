# Computed fields

A computed field is a formula with a name. You use it in the text like any other field, and Forma calculates it from the data.

<img class="shot" src="/screenshots/pdf-formula.jpg" alt="The formula editor for the VAT amount of each row">

## Global and per-row

A computed field is either global or per row.

- **Global** fields are calculated once for the whole document, for example the total to pay.
- **Per-row** fields have a scope such as `items`. They are calculated for every element of that array and can be used in table cells, for example the net amount of a row.

A global field can use the per-row ones through the aggregate functions:

```text
net          zaokr(item.qty × item.price, 2)          per row of items
vatAmount    zaokr(net × item.vat / 100, 2)           per row of items
gross        net + vatAmount                          per row of items
sumNet       suma(items, net)
sumVat       suma(items, vatAmount)
toPay        sumNet + sumVat
itemCount    liczba(items)
```

Fields can use other fields, as long as there is no cycle. The formula window shows the result for every dataset while you type, and it points to the exact place of a syntax error.

## Formatting steps

The result of a formula is a value. The **steps** decide how it is shown. They run in order, so you can round first and then turn the amount into words:

```text
toPay        →  round(2)  →  money(PLN)  →  9 530,88 zł
toPayWords   →  round(2)  →  words(PLN)  →  dziewięć tysięcy pięćset trzydzieści złotych 88/100
```

All steps are listed in [Formatting steps](/reference/formatting).

## Expressions inside text

You do not have to create a named field for every small calculation. The palette inserts an inline expression straight into the text, for example `dni(invoice.sentDate, invoice.dueDate)` for the number of days left. It works like a field but lives only in that text.

See [Expressions](/reference/expressions) for the full language.
