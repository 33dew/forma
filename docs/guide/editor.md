# The editor

<img class="shot" src="/screenshots/pdf-formula.jpg" alt="The editor with the formula window open">

The screen has four parts.

**Top bar.** The template name and its menu, the target switch (PDF, Email, Web), the dataset picker, the mode (Edit, Preview, Split) and **Publish**.

**Left panel.** Layers, data and blocks. Layers show the block tree. In PDF it is split into the header, the body and the footer. Data lists the schema and the computed fields, and you can drag any field into the text. Blocks is the catalog of everything you can insert.

**Canvas.** The page itself. Click a block to select it. Click text twice, or press <kbd>Enter</kbd>, to edit it. Selected blocks get a small toolbar with move, duplicate and delete.

**Inspector.** Settings of the selected block in three tabs:

- **Content** holds the text, the table columns, the button link and so on.
- **Data** holds the condition, the loop source and the sort and filter.
- **Style** holds colours, spacing and borders. In Web it also has the breakpoint table.

## Modes

| Mode | What you see |
| --- | --- |
| Edit | The canvas with selection and inline editing |
| Preview | The output only. PDF shows pages, Email shows a mail client, Web shows the exported page in a frame |
| Split | The output for several cases side by side: datasets in PDF, mail clients in Email, screen widths in Web |

<kbd>⌘</kbd> <kbd>Enter</kbd> toggles Preview.

## Inserting things

- <kbd>⌘</kbd> <kbd>K</kbd> opens the palette. It finds blocks, fields, computed fields and commands.
- <kbd>/</kbd> inside text opens the palette with blocks.
- <kbd>{</kbd><kbd>{</kbd> inside text opens the palette with fields.
- Drag a field from the Data panel and drop it into the text. Drop an array and you get a table with a column for each of its fields.

## Values

Press <kbd>V</kbd> to switch between field pills and real values. The dataset picker in the top bar decides which data is used.

All shortcuts are on the [Keyboard shortcuts](/reference/shortcuts) page.
