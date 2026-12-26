# Formatting steps

A computed field has a list of steps that turn its value into the text you see. Steps run in order, and each one gets the output of the previous one.

| Step | JSON | Result |
| --- | --- | --- |
| Round | `{ "kind": "round", "digits": 2 }` | `1234.567` → `1234.57` |
| Currency | `{ "kind": "money", "currency": "PLN" }` | `9530.88` → `9 530,88 zł` |
| Number | `{ "kind": "number", "digits": 0 }` | `12500` → `12 500` |
| Percent | `{ "kind": "percent" }` | `23` → `23%` |
| Date | `{ "kind": "date", "style": "short" }` | `2026-12-18` → `18.12.2026` |
| Long date | `{ "kind": "date", "style": "long" }` | `2027-01-01` → `1 stycznia 2027` |
| In words | `{ "kind": "words", "currency": "PLN" }` | `9530.88` → `dziewięć tysięcy pięćset trzydzieści złotych 88/100` |
| Upper case | `{ "kind": "upper" }` | `faktura` → `FAKTURA` |

Numbers use the Polish notation: a space between thousands and a comma before the decimals. **In words** follows Polish grammar for the plural forms and writes the grosze as a fraction. It also accepts a value that was already formatted, so `money` followed by `words` still works.

A field without steps falls back to its `fmt` type, see [Field types](/guide/data#field-types).
