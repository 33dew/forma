# Expressions

Formulas, conditions, table sources and filters all use the same small expression language. It is parsed and evaluated by [`src/core/expr.ts`](https://github.com/33dew/forma/blob/main/src/core/expr.ts), with no `eval`.

## Values

| Kind | Example |
| --- | --- |
| Number | `23`, `0.5`, `0,5` |
| Text | `"Gdańsk"` or `'Gdańsk'` |
| Path | `client.name`, `items[0].price` |
| Computed field | `net`, `toPay`, by its id |

Inside a table, a filter or a per-row field, the current element has its item name, usually `item`. Fields of the whole document stay available next to it.

## Operators

| Operator | Meaning |
| --- | --- |
| `+` `-` | Add, subtract |
| `*` or `×` | Multiply |
| `/` or `÷` | Divide |
| `%` | Remainder |
| `>` `<` `>=` `<=` | Compare |
| `==` `!=` | Equal, not equal |
| `i`, `and`, `&&` | Both are true |
| `lub`, `or`, `\|\|` | At least one is true |
| `!` | Not |
| `( )` | Grouping |

## Functions

Every function has a Polish name and an English alias.

| Function | Alias | Returns |
| --- | --- | --- |
| `suma(lista)` | `sum` | Sum of the numbers in a list |
| `suma(lista, wyrażenie)` | `sum` | Sum of the expression for each element |
| `liczba(lista)` | `count` | Number of elements |
| `liczba(lista, warunek)` | `count` | Number of elements for which the condition is true |
| `min(lista, wyrażenie?)` | | Smallest value, `0` for an empty list |
| `max(lista, wyrażenie?)` | | Largest value, `0` for an empty list |
| `filtr(lista, warunek)` | `filter` | Elements for which the condition is true |
| `grupuj(lista, klucz)` | `groupby` | A list of `{ key, items }`, sorted by key, largest first |
| `zaokr(liczba, miejsca?)` | `round` | Rounded number, `0` places by default |
| `abs(liczba)` | | Absolute value |
| `jeśli(warunek, tak, nie?)` | `jesli`, `if` | `tak` when the condition is true, otherwise `nie` |
| `pusty(wartość)` | `empty` | `true` for missing values, empty text and empty lists |
| `tekst(wartość)` | `text` | The value as text |
| `dni(od, do)` | `days` | Whole days between two dates |

Inside the second argument of `suma`, `liczba`, `min`, `max`, `filtr` and `grupuj`, the current element is called `item`.

## Examples

```text
zaokr(item.qty × item.price, 2)
suma(items, net)
liczba(items, item.vat == 23)
filtr(items, item.price > 100)
grupuj(items, item.vat)
suma(group.items, vatAmount)
jeśli(toPay > 15000, "Mechanizm podzielonej płatności", "")
toPay > 15000 i client.nip != ""
dni(invoice.sentDate, invoice.dueDate)
```

## Errors

A syntax error points to its position, and the formula window underlines it. Unknown functions are reported by name. A path that does not exist in the data gives an empty value, not an error, so a template keeps working when a dataset lacks a field.
