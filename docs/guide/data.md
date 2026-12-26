# Data and datasets

Every template has a **schema** and any number of **datasets**.

The schema describes the shape of the data: which fields exist, what they are called and what type they have. Datasets are sample data that follow the schema. You use them to check the template while you build it, and the [Render CLI](/reference/cli) can use them or any JSON file you pass.

## Field types

| Type | Shown as | Example |
| --- | --- | --- |
| `text` | As is | `Bistro Pod Lipą` |
| `date` | Day, month, year | `18.12.2026` |
| `number` | Number with grouped digits | `1 250` |
| `money` | Amount with two decimals | `9 530,88` |
| `percent` | Percentage | `23%` |
| `nip` | As is, marked as a Polish tax ID | `525-000-12-34` |
| `address` | As is | `ul. Lipowa 4, Gdańsk` |
| `iban` | As is, marked as an account number | `PL61 1090 1014 …` |
| `array` | A list, used by tables and repeated sections | `items` |
| `object` | A group of fields | `client` |

The type sets the default format. Use [formatting steps](/reference/formatting) on a computed field for anything else, such as a currency sign or a long date.

A field is referred to by its path, for example `client.name` or `invoice.dueDate`. Inside a table or a repeated section, the current row has its own name, usually `item`, so a cell can show `item.price`.

## Editing a dataset

Pick a dataset in the top bar and choose **Edytuj dane (JSON)**. The editor is plain JSON with validation. When you add a key that the schema does not know yet, Forma adds it to the schema with a guessed type, so it shows up in the Data panel and can be dragged into the text.

The sample invoice comes with four datasets on purpose:

- a normal invoice,
- a long one with 34 items that needs two pages,
- one for a private person, without a tax ID,
- one with no items at all.

Each of them tests a different branch of the template. Use **Split** to see them side by side.
