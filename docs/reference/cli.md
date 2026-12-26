# Render CLI

`npm run render` turns a PDF template and any data into a PDF file, without opening the editor. It drives the installed Chrome through Playwright, loads the template into the running editor and prints it with the same code as the **Publish** menu.

## Usage

Start the editor first:

```bash
npm run dev
```

Then, in a second terminal:

```bash
npm run render -- -t examples/faktura-vat.forma.json -d examples/dane-bistro.json -o bistro.pdf
npm run render -- -t examples/faktura-vat.forma.json --dataset big -o big.pdf
```

```text
big.pdf: 2 strony/stron
```

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `-t`, `--template` | | The template file, exported from the editor menu |
| `-d`, `--data` | | A JSON file with the data. It is added as a new dataset |
| `--dataset` | the first dataset | The id of a dataset saved in the template |
| `-o`, `--out` | `out.pdf` | Where to write the PDF |
| `--url` | `http://localhost:5173/` | The address of the running editor |

`-d` wins over `--dataset`. The data file has the same shape as a dataset, for example:

```json
{
  "invoice": { "number": "FV/2026/12/041", "issueDate": "2026-12-18" },
  "client": { "name": "Bistro Pod Lipą", "nip": "" },
  "items": [{ "name": "Kawa ziarnista 1 kg", "qty": 4, "price": 89, "vat": 23 }]
}
```

## Requirements

- Google Chrome installed, because Playwright starts the `chrome` channel.
- A PDF template. Email and web templates are refused with a hint to use the editor's **Publish** menu.
