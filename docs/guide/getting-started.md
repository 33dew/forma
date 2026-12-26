# Run it

Forma is a Vite app. It needs Node 20 or newer.

```bash
git clone https://github.com/33dew/forma.git
cd forma
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The editor starts with a sample invoice and four datasets.

::: tip No install
The [live demo](https://33dew.github.io/forma/app/) is the same build. Your changes stay in the browser.
:::

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the editor with hot reload |
| `npm test` | Runs the Vitest suite for the engine, the email compiler and the web styles |
| `npm run typecheck` | Checks the types in strict mode |
| `npm run build` | Builds the editor into `dist/` |
| `npm run render` | Renders a template to PDF from the command line, see [Render CLI](/reference/cli) |

## Where things are saved

Templates and the UI state live in `localStorage`, one key per target:

| Key | Holds |
| --- | --- |
| `forma.doc.v1` | The PDF template |
| `forma.doc.email.v1` | The email template |
| `forma.doc.web.v1` | The web template |
| `forma.ui.v1` | Panels, zoom, theme, dataset, breakpoint |

The menu next to the template name exports the template as JSON and imports it back. A template file is plain JSON, see [Template format](/reference/template).

## Switching targets

The top bar has three buttons: **PDF**, **Email** and **Web**. Each one keeps its own template, so switching does not overwrite anything. The first time you open a target, Forma loads its sample: an invoice, an invoice email or a cafe page.
