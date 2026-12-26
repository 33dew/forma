# Conditions

Any block can have a condition. When the condition is false, the block is hidden or replaced with other blocks.

Conditions are set in the **Data** tab of the inspector. A condition is a list of rules joined with **and** or **or**:

```text
client.nip        is not empty
toPay             greater than    15000
invoice.ksef      is not empty
```

## Operators

| Operator | In the template | Meaning |
| --- | --- | --- |
| `gt` | greater than | `left > right` |
| `gte` | at least | `left >= right` |
| `lt` | less than | `left < right` |
| `lte` | at most | `left <= right` |
| `eq` | equals | `left == right` |
| `neq` | is not | `left != right` |
| `empty` | is empty | missing, empty text or empty list |
| `notEmpty` | is not empty | the opposite |

The left side is a field or an expression. The right side is a value or another field.

## Otherwise

When the condition is false, the block can:

- **hide**, so it is not rendered at all, or
- **show something else.** The alternative blocks are edited in place, in the same spot on the canvas.

The alternative blocks appear in Layers under the block. The canvas shows the variant that matches the active dataset.

The sample invoice hides the buyer's tax ID when it is empty, shows the split payment note when the total is above 15 000 and shows the KSeF number only when there is one.

## Checking every case

The **Data** tab lists every dataset with the value of the first rule and a Yes or No, so you see at a glance which data shows the block. Click a row to switch to that dataset. **Split** renders all datasets at once, so you notice when one of them breaks the layout.

Conditions can also go into formulas, with `jeśli(warunek, tak, nie)`:

```text
jeśli(toPay > 15000, "Mechanizm podzielonej płatności", "")
```
