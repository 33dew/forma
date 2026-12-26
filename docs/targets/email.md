# Email

Email clients do not run a browser engine you can trust. Outlook on Windows renders HTML with Word, Gmail drops `<style>` in some places and clips messages above 102 KB, and Apple Mail inverts colours in dark mode. The email target writes HTML for all of them from the same block tree.

<img class="shot" src="/screenshots/email-compat.jpg" alt="The email editor with numbered compatibility issues">

## What the compiler writes

The compiler lives in [`src/core/email.ts`](https://github.com/33dew/forma/blob/main/src/core/email.ts).

- **Tables only.** Sections, columns and cards become nested tables with `role="presentation"`.
- **Inline styles.** Every style is written on the element. The `<style>` block holds only media queries and dark mode rules.
- **A 600 px card that stacks.** Columns become full-width rows on phones.
- **Ghost tables for Outlook.** `<!--[if mso]>` tables give Word fixed column widths.
- **VML buttons.** Buttons get a `v:roundrect` version so Outlook keeps the rounded corners and the colour.
- **A preheader.** The hidden line that mail clients show after the subject.
- **Dark mode.** `color-scheme` meta tags and rules for Apple Mail and Outlook.com, with your own light colours for dark logos and text.

## Settings

The **Temat i podgląd** item in Layers holds the email settings:

| Setting | Meaning |
| --- | --- |
| Subject | Text with fields, for example <code v-pre>Faktura {{invoice.number}}</code> |
| Preheader | The preview line, also with fields |
| Sender | Name and address, used by the client previews |
| Width | Width of the card, 600 px by default |
| Background | Colour around the card |
| Fallback font | Arial, Helvetica, Georgia or Verdana for clients that ignore web fonts |

## Compatibility

The **Zgodność** tab lists what will go wrong and where. Each issue has a number that is pinned to the block on the canvas, and most have a one-click fix.

| Issue | Clients | Fix |
| --- | --- | --- |
| Rounded button corners | Outlook desktop | Add a VML version |
| Background image | Outlook desktop | Keep the solid colour |
| Dark logo or text in dark mode | Apple Mail, iOS Mail | Add a light colour for dark mode |
| Brand font | Gmail, Outlook | Pick the fallback font |
| Too many rows for Gmail | Gmail web, Android, iOS | Show at most 5 rows and "and N more" |
| Missing subject, preheader or alt text | All | Jump to the field |

An issue you accept can be dismissed. It stays dismissed in the template.

The tab also has a size report for every dataset against the 102 KB limit, after which Gmail cuts the message and shows "Message clipped".

## Previews

**Split** shows the message as it would look in four clients, in light and dark mode:

<img class="shot" src="/screenshots/email-split.jpg" alt="The email in Outlook, Apple Mail dark and iOS Mail dark">

The previews are simulations in a frame. They apply each client's known limits, such as Outlook ignoring `border-radius` or Gmail ignoring web fonts. Send a real test through your provider before a campaign.

## Exporting

**Publish → Kopiuj HTML maila** puts the HTML for the active dataset on the clipboard, and **Pobierz HTML maila** saves it as a file. Paste it into your sending service, or keep the fields and fill them on your side.
