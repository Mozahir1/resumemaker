# Resume Maker

Fill in plain-English boxes, and the template handles the formatting. Tweak margins and spacing without breaking the layout. No LaTeX, no fighting with Docs.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## What it does

- **Boxes, not markup.** Header, contact items, and sections made of entries (heading, subheading, date, location, bullets). Use **+ / −** to add or remove entries, bullets, contact items, and sections. Sections can be renamed, reordered, hidden (the content is kept), or switched to a different type.
- **Bullets work like a document.** Enter splits into a new bullet. Backspace at the start merges into the bullet above. Pasting several lines makes several bullets. Alt+↑/↓ reorders. Wrap text in `**double stars**` to make it **bold**.
- **Click the preview to fix things.** Click any text on the page and the cursor jumps to that box.
- **4 templates:** Classic, Modern, Left Rail, Minimal. All are single-column with real text, standard headings, and bullets that are actual "•" characters, so ATS parsers read them cleanly.
- **Design controls:** margins (linked or per side), spacing between sections, entries, and bullets, line height, font and sizes, dates on the right edge or in a left column, accent color, and Letter or A4.
- **Fit to one page:** finds the spacing and text size that fill exactly one page. The preview shows how full the page is, and where page 1 ends if you run over.
- **Import** a PDF, Word (.docx), text/markdown, or pasted text (for example, copied from a chat) to make small tweaks. It opens as a new copy.
- **Export:** PDF (via the print dialog: choose "Save as PDF"), Word .docx, plain text (copy or .txt), and a .json project file you can re-import.
- **Review tab:** catches the small stuff, like mixed date formats, hyphens vs dashes, inconsistent periods at the end of bullets, repeated words, overused opening verbs, a missing email, or running onto page 2.
- **Undo/redo** (⌘Z / ⇧⌘Z). Autosaves in your browser. "My resumes" holds several versions, and you can duplicate one to tailor it for a specific job.

## Notes

- PDF export uses the browser's print engine, so the PDF matches the preview exactly and contains selectable text. In the print dialog, pick **Save as PDF**. Margins and headers are handled automatically.
- Resumes are stored in this browser's local storage. Use **Export → Project file** for a backup, or to move them to another computer.
- Import is a best guess. It handles most single-column resumes well. Scanned (image-only) PDFs can't be read.
