# Kyambridge design system

Kyambridge uses Tether. This file says how Tether applies to the school ERP. When this file and Tether disagree, change this file.

- Rules and tokens: `src/shared/ui/tether.css`
- Tailwind names for those tokens: `src/app/globals.css`
- Components: `src/shared/ui`
- Every component with live states: `/design`, in development only

## The idea

Tether is a precise instrument panel. Neutral surfaces and hairline rules hold the work. Pastels show what a figure is about. One strong colour, cobalt, marks the action a screen exists for.

- Every main action is a cobalt button, placed last in its group. Other actions use `secondary`, and removals use red text on a `secondary` button.
- The page is warm paper in light mode and soft grey-black in dark mode. Never use pure white or pure black as a background.
- Cards are flat with a 1px border. Only things that float cast a shadow: menus, toasts, dialogs, drawers and sheets.
- Green, amber and red carry a status and nothing else. The status always shows its word.
- Six pastels carry a subject, such as money in or attendance. See Pastels. Do not use one as decoration.
- Do not add gradients or decorative icons.

## Colour

Light mode is the default everywhere, whatever the device prefers. `ThemeToggle` at the foot of the sidebar switches to dark mode, and the browser remembers the choice.

Each token holds a light and a dark value, so a component needs no dark variant.

| Token | Light | Dark | Tailwind name | Use |
|---|---|---|---|---|
| `--bg` | `#faf9f5` | `#131315` | `background` | Page |
| `--card` | `#faf9f5` | `#1e1e21` | `card` | Cards and tables |
| `--bg2` | `#f4f3ee` | `#1e1e21` | `muted` | Sidebar, table head, row hover |
| `--bg3` | `#ebeae4` | `#29292d` | `secondary` | Button hover, wells |
| `--bg4` | `#e0dfd8` | `#35353a` | none | Empty part of a meter or switch |
| `--line` | `#dfded6` | `#303036` | `border` | Hairlines |
| `--line2` | `#cac9c0` | `#47474f` | `input` | Edges of buttons |
| `--line3` | `#8f8e87` | `#6b6b75` | none | Edges of inputs and checkboxes, about 3 to 1 against the page |
| `--ink` | `#0e0e10` | `#f3f3f4` | `foreground`, `primary` | Text |
| `--ink2` | `#55555c` | `#a3a3ab` | `muted-foreground` | Second line |
| `--ink3` | `#696970` | `#9a9aa3` | `faint` | Captions, table headings |
| `--acc` | `#3a4bff` | `#8b95ff` | `accent`, `ring` | The one signal, focus |
| `--acc-soft` | `#e4e8ff` | `#23285a` | `accent-wash` | Selected row, information |
| `--ok` | `#007d43` | `#52dc9d` | `done-foreground` | Finished |
| `--warn` | `#a84c00` | `#ffb85c` | `waiting-foreground` | Waiting |
| `--bad` | `#d31f12` | `#ff8276` | `destructive` | Failed, removal, absence |

`done`, `waiting` and `destructive-wash` are the soft backgrounds behind the last three.

`--warn2` is a brighter amber for meters. Do not set text in it.

These neutrals are softer than the ones Tether ships, and the colours are brighter. `--ink3` is stronger than Tether's, so captions stay readable on paper.

## Pastels

A pastel says which subject a figure belongs to. Each subject keeps its colour on every screen.

| Tone | Light | Dark | Subject |
|---|---|---|---|
| `mint` | `#3fb59b` | `#2f9f88` | Money that came in, and credit |
| `peach` | `#ee9560` | `#d27a45` | Money that went out |
| `honey` | `#dba63a` | `#b98a26` | Dues, and things that wait for a person |
| `sky` | `#5b9bea` | `#4b88d6` | Attendance, present |
| `rose` | `#e5779a` | `#cf6385` | Attendance, absent |
| `lilac` | `#a98be6` | `#9479d6` | Exams and marks |

- Each tone has a `-wash`, such as `mint-wash`. Use the wash behind a `Stat` or as the empty part of a bar. Use the full tone only for the mark itself.
- Say what a figure means before you list its parts. Leave out lines that are zero.
- Text stays in ink. Never set text in a pastel. Text on a full tone uses `tone-ink`.
- Every tone has its own faint pattern, 9% ink, on bars and legend swatches. Mint and peach slant in opposite ways, honey has dots, sky has upright lines, rose has a cross-hatch, and lilac has flat lines. Use `toneBar`.
- The shape says what kind of thing is measured. See the four forms below.
- Every colour has a word beside it, because colour-blind readers cannot separate mint from rose.
- Payment methods are the one exception to the subjects. They keep the order NMB Bank QR `sky`, cash `honey`, eSewa `mint`, Khalti `lilac`. This order passes the colour-blind check in both modes.

### Four forms

| Measure | Component | Look |
|---|---|---|
| Money | `TinyBar`, `Bars`, `SplitBar` | A solid patterned bar |
| People | `HeadCount` | One tick for each student. Absent ticks are short and rose. |
| Tasks | `TaskSteps` | One pill for each task. A dashed pill is not done. |
| Score | `ScoreRing` | A ring that fills with the marks |

## Status pills

`Badge` is a rounded tint with a solid icon and a word. Each meaning has its own icon. Pick the variant by meaning, not by colour. These colours appear in pills and nowhere else. The pastels are a separate set.

| Variant | Colour | Icon | Use |
|---|---|---|---|
| `neutral` | Grey | Dash | Closed, with nothing to do |
| `reversed` | Grey | Back arrow | A charge that was reversed |
| `done` | Teal | Seal with a check | Finished, active, paid, ready |
| `sent` | Teal | Paper plane | An email that left |
| `waiting` | Magenta | Stopwatch | Waiting for a person |
| `queued` | Violet | Clock | Waiting for its turn, such as an entry saved on the device |
| `graduated` | Violet | Cap | A student who finished school |
| `scheduled` | Blue | Calendar | Will happen on a set date |
| `invited` | Blue | Envelope | A parent who has an open invite |
| `progress` | Orange | Filling circle | Running now |
| `missing` | Orange | Question mark | Not known or not decided |
| `draft` | Gold | Pencil | Started, not submitted |
| `paused` | Gold | Pause | Held until someone decides |
| `reviewing` | Cyan | Page and lens | Needs a second look, such as a likely duplicate |
| `problem` | Red | Exclamation mark | Failed, overdue, expired |
| `cancelled` | Red | Cross | A payment, expense or email that was cancelled |
| `locked` | Red | Lock | An account that is turned off |
| `priority` | Red | Flame | Do this first |

The icon uses the bright shade. The word uses a deeper shade of the same colour, so it stays readable. The normal case is plain text with no pill.

## Type

Haffer XH in two weights, 400 and 500. There is no bold and no second family.

| Step | Class | Size | Use |
|---|---|---|---|
| Display | `text-2xl` | 56px, line 1.0 | `/design` only |
| Title | `text-xl` | 24px, line 1.1 | Page title and key figure |
| Heading | `text-lg` | 20px, line 1.3 | Section title |
| Body | `text-base` | 15px, line 1.55 | Text and inputs |
| UI | `text-sm` | 14px | Buttons, tables, menus |
| Caption | `text-xs` | 12.5px | Hints, table headings |

- Amounts use tabular figures, Indian grouping (3,18,500) and right alignment.
- Amounts stay at weight 400, including totals. Haffer has no tabular figures at 500, so a medium total would not line up with the column.
- Write money as ₹3,18,500, with no space. Write the unit once in a table heading, such as "Due, ₹".
- Use sentence case.

## Space, corners and alignment

- Spacing steps are 4, 8, 12, 16, 20, 24, 32, 48 and 64px. The Tailwind names are 1, 2, 3, 4, 5, 6, 8, 12 and 16.
- The inset of cards and table cells is 14px. Use `p-inset` or `px-inset`, so text in a card lines up with the table under it.
- Corners are 7px for small controls, 10px for controls, 14px for cards and 20px for dialogs. An inner corner equals the outer corner minus the padding.
- Page content is at most 1240px wide.
- Wide screens show a 210px sidebar that collapses to 56px. Its links sit in groups: School, Money and Team. Settings, change history and the account stay at the foot. At 1000px and below, a top bar opens the same links in a drawer.

## Receipts, invoices, and report cards

These three look like a ticket, on screen and on paper.

- The typeface is Geist Mono, 400 and 500. Only these and ID cards use it. The licence is in `public/fonts`.
- A dotted line with a notch at each end separates the parts. Use `Ticket` and `TicketPart` on screen, and `TicketPart` from `ticket-pdf.tsx` in a PDF.
- The first part holds the one figure that matters, such as the amount paid.
- A receipt for three children must fit one page at A5 and A6. `tests/flows/fees.spec.ts` checks it.

## ID cards

`src/shared/id-card/draw.tsx` draws one card for the screen and for the PDF. Do not make a second version.

- The size is 54 by 86mm, upright, with one side.
- The top panel holds nested gateways around the QR code, after the layered gateways in the Sarvam brand. This panel is the only place that may use a gradient.
- The colour comes from the class. The gateway shape comes from the card code, so students in one class differ. Staff cards are graphite.
- The type is Geist Mono, like the tickets.
- The card stays light in dark mode, because it shows a printed object.

## Icons

`src/shared/ui/icon.tsx` holds the whole set. The grid is 24px, the stroke is 1.5px and the joins are round.

- An icon never sits on its own coloured tile or circle. The card behind it may have a wash.
- One icon has one meaning, and one meaning has one icon.
- Never use a sparkles icon.
- An icon button needs an `aria-label`. The tooltip shows the same text.
- Draw a missing icon on the same grid. Do not import another icon package.

## Motion

| Movement | Time | Curve |
|---|---|---|
| Press, hover | 160ms | `--eo` |
| Menu | 200ms | `--eo` |
| Dialog | 280ms | `--eo` |
| Drawer and sheet | 400 to 450ms | `--edr` |
| Hold to confirm | 1.5s | linear |

- Nothing eases in. Things leave faster than they arrive.
- A state changes in place. The old label leaves upward, and the new one arrives from below.
- Motion never moves the layout. `ActionButton`, `Swap` and `SyncStatus` are always as wide as their widest state, and a waiting link dims the page without moving it.
- When the user asks for reduced motion, every change is immediate.

## How screens behave

- **Tables.** The first cell holds the link, and the whole row opens it. A column with `sort` sorts from its heading. On a phone, columns marked `wide` disappear, so put any figure or date a person needs under the name.
- **Cancelled money.** Use `Amount` with `cancelled`, so a cancelled sum is struck through everywhere.
- **Filters.** `Filters` applies each change at once. There is no Show button. Pass `dayStep` where people move from day to day.
- **Forms.** Mark optional fields with `optional` and leave required ones plain. A failed form moves focus to its first error. A select that needs a choice starts with `blank`, never with the first option.
- **Typed work.** A page that holds unsaved work renders `LeaveGuard`. A dialog keeps typed text when a person clicks outside it.
- **Detail pages.** Pass `back` to `PageHeader`.
- **Empty values.** Write `None`. Tables and `Facts` show it in grey.
- **Slow pages.** Each list has a `loading.tsx` with `PageLoading`.

## Which component to use

| Need | Component |
|---|---|
| Save, then show the result | `ActionButton` |
| Reverse a charge or a payment | `HoldButton` |
| Confirm a removal | `Dialog` with `tone="bad"` |
| Show detail beside a list | `DialogContent` with `side="right"` |
| Show a short task on a phone | `DialogContent` with `side="bottom"` |
| Say that something finished | `toast` |
| Say something that must stay visible | `Alert` |
| Choose one of two to four options | `Segmented` |
| Choose one of many options | `NativeSelect` |
| Turn a setting on or off | `Switch` |
| Show a key figure | `Stat`, with the tone of its subject |
| Explain a month of money | `MoneyFlow`, with the result first and one icon for each line |
| Compare amounts | `Bars`, one tone |
| Show amounts for each day of a month | `Columns`, with the table under it |
| Split a whole into parts | `SplitBar` |
| Add a comparison to a table row | The form from Four forms that fits the measure |
| Mark a student present or absent | A pair of `MarkButton`, never a select |
| Show a month of attendance | `MonthGrid`, or `DayStrip` in a small space |
| Show that a list is empty | `Empty`, with the action that fills it |

## Brand

- `public/brand/mark.svg` is the sun over an open book. It is the app icon and the navigation mark.
- `public/brand/letter.svg` is the letter K with pages for arms. Use it on posters and ID cards.
- Both carry a fine two-tone dither, and the blue is Tether cobalt. Never apply the dither to the interface.

## Known limits

- Haffer XH is a commercial typeface from Displaay. Buy a licence before launch.
- The open list of `NativeSelect` has the Tether look only in browsers that support `appearance: base-select`. Other browsers show their own list.
- `ActionButton` is as wide as its longest label, so keep the labels close in length.
