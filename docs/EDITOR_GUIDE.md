# Editor guide

Everything you need for day-to-day publishing. Sign in at `/dashboard`.

## The publishing states

| State | What it means |
| --- | --- |
| **Draft** | Only visible in the dashboard. |
| **In review** | Submitted; waiting for someone who can publish. |
| **Scheduled** | Will go live automatically at the chosen time. |
| **Published** | Live on the public site. |
| **Archived** | Taken down deliberately, kept for reference. |
| **Trashed** | Removed and restorable. Permanent deletion is a separate, confirmed step. |

Authors can write and submit for review. Editors, administrators and owners can
publish.

## Everything is bilingual

Every piece of content has an English and an Arabic version. A visitor reading in
Arabic sees your Arabic text, and Arabic lays out right-to-left.

If you fill in only one language, the editor warns you and the site falls back to
the other one — which means an Arabic reader gets an English page. Treat that
warning as a to-do, not a suggestion.

## Writing an article

**Blog → New article.** Give it a working title in both languages; you can change
everything later.

The editor has two language tabs. Switching to العربية flips the whole editor,
including the writing direction, so Arabic reads and edits naturally.

- **Title** — what appears at the top of the article and in search results.
- **Excerpt** — shown on the blog archive and used as the default meta
  description. Write it; do not leave search engines to invent one.
- **Body** — the rich editor. Toolbar and keyboard shortcuts both work:
  <kbd>Ctrl/⌘+B</kbd> bold, <kbd>Ctrl/⌘+I</kbd> italic, <kbd>Ctrl/⌘+Z</kbd> undo.

The editor supports headings (H2–H4), bold, italic, underline, strike-through,
inline code, bulleted, numbered and task lists, quotes, code blocks, dividers,
tables, links, and images from the media library.

**Use H2 for main sections and H3 beneath them.** The table of contents on the
article page is built from your headings, and skipping levels makes the page
harder to navigate with a screen reader. The article title is the H1 — do not add
another.

**Images** come from the media library only, so every image on the site has alt
text and known dimensions. If what you need is not there, upload it under Media
first.

**Links** are checked when you add them. An internal link starts with `/`, for
example `/en/services`. External links get safe attributes automatically.

Word and character counts sit under the editor. Reading time is calculated from
the text and is not editable — that way it can never disagree with the article.

## Saving

The editor autosaves two seconds after you stop typing. The panel on the right
always shows the state:

- **Unsaved changes** — you have typed since the last save
- **Saving** — in flight
- **Saved** — the server confirmed it
- **Not saved** — something failed; the message says what

"Saved" only ever appears after the server confirms. If you navigate away with
unsaved work, the browser warns you.

**Preview** opens the page as it will really look, including unpublished changes.
The preview link works only for people with the token — it is not a public URL.

## Search and social

The *Search & social* panel controls how the page appears in Google and when
shared. The preview shows the actual strings that will be rendered, not a mock-up.

- **SEO title** — under 60 characters, or search results will cut it off
- **Meta description** — under 158 characters
- **Social image** — defaults to the cover image
- **No-index** — hides the page from search entirely. Only use it deliberately.

Fill these per language. The Arabic tab has its own values.

## Publishing

The right-hand panel shows only the actions your role allows in the current
state:

- **Submit for review** — for authors
- **Publish now** — goes live immediately
- **Schedule** — pick a future date and time; a scheduler publishes it
- **Unpublish** — back to draft, off the public site
- **Archive** — taken down, kept

Publishing saves any unsaved edits first, so what goes live is what is on your
screen.

**Renaming a published item's slug is safe.** A redirect from the old address is
created automatically for both languages, so existing links keep working.

## Case studies

**Portfolio → New project.** Alongside titles and summaries you set client, year,
cover image, gallery order, services, tags, hashtags, credits and an optional
external link.

The case-study body is built from blocks: rich text, quote, full-width image,
split text and media, and a call to action. Reorder them with the up and down
buttons — these work from the keyboard and announce the new position.

Gallery order is the order visitors swipe through in the project carousel.

**Featured** and **grid priority** control prominence on Explore.

**Hashtags** are normalised, so `#Brand Identity` and `#brandidentity` become the
same tag. You cannot create accidental duplicates by capitalisation or spacing.

## Media

**Media → Upload.** Images, video and PDFs. Each file is checked before it is
stored; a rejected file tells you why.

For every image, write **alt text in both languages**. It is what a blind visitor
hears and what search engines read. The library flags images that are missing it.

Captions are optional and shown beneath the image where the layout supports it.
The focal point (0–1 on each axis) controls what stays in frame when an image is
cropped.

To swap an image everywhere it appears, open it and choose **Replace file**.
Deleting is refused while an asset is still in use, and the message names where.

## Revisions

A snapshot is taken before every publish, unpublish, schedule or archive. The
revision list is at the bottom of the editor, with who made each change and when.

## Structured content

Services, Team, Clients, Testimonials and FAQs work the same way: a list you can
reorder, each item bilingual, each with a "Show on the public site" switch.
Hiding is reversible; deleting is not.

Only publish a testimonial someone actually gave you, and only list a client you
actually worked with.
