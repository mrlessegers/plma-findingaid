# Handdown: Philippine Labor Movement Archive finding aids

Notes for the next Claude Code session on this repository. Read this first, then `AGENTS.md` (the project rules; `CLAUDE.md` points to it).

This file is a working note, not part of the site. **Do not commit it.** Jekyll would publish it at `/handdown.md`. If you need to keep it in git, add `handdown.md` to `exclude:` in `_config.yml` first.

## Where things stand (22 December 2026)

- Repository: `https://github.com/mrlessegers/plma-findingaid`, local folder `~/Documents/GitHub/plma-findingaid`, branch `main`.
- **One local commit is not pushed:** `b144eee Set up the Philippine Labor Movement Archive finding aids`. It replaces the stock CollectionBuilder template with the finished site.
- **Why it isn't pushed:** the push failed with `Permission to mrlessegers/plma-findingaid.git denied to upfifilmarchives`. Git on this Mac was signed in as `upfifilmarchives`. The user is now signing in as `mrlessegers` to fix that.
- **The site is not live yet.** After the push, GitHub Pages still has to be switched on (see "First steps").

## First steps for the new session

1. Check who git and gh are signed in as. Run `gh auth status`; gh is installed with Homebrew. If it isn't signed in as `mrlessegers`, ask the user to run `gh auth login` (GitHub.com, HTTPS, log in with a browser) and then `gh auth setup-git`. Signing in opens a browser, so the user must do it in their own Terminal.
2. Confirm with the user, then push: `git push origin main`. Pushing to `main` deploys the site.
3. Ask the user to set **Settings → Pages → Source: GitHub Actions** on the repository. With gh you can check it with `gh api repos/mrlessegers/plma-findingaid/pages`; a 404 means Pages is not set up yet.
4. Watch the build: `gh run list --limit 3`, then `gh run watch`. The site will be at **https://mrlessegers.github.io/plma-findingaid/**.

## Working rules the user expects

- Commit or push only when the user asks. Pushing to `main` publishes the live site.
- Follow `AGENTS.md`. Prefer CSV and YAML config over template edits, and put custom CSS only in `_sass/_custom.scss`. Ask before restructuring metadata CSV columns. The site uses Bootstrap 5.
- The user likes to preview before committing. Show screenshots or a local preview, then ask.
- Write final messages plainly: what changed, what was checked, and any open decision, ending with a direct question.

## What the site is

A CollectionBuilder-CSV (Jekyll) site, reworked to look and behave like Access to Memory (AtoM). It is a copy of the UPFI Film Archives and Library manuscripts site (`~/Documents/GitHub/manuscripts`, repository `upfifilmarchives/manuscripts`), adapted for PLMA.

**Standards:**
- ISAD(G) 2nd ed. for descriptions: 7 areas (3.1 to 3.7), 26 elements, and 6 essential elements: 3.1.1, 3.1.2, 3.1.3, 3.1.4, 3.1.5 and 3.2.1.
- ISAAR(CPF) 2nd ed. for name authority records: areas 5.1 to 5.4, with essential elements 5.1.1, 5.1.2, 5.2.1 and 5.4.1.
- Exports as EAD 2002 and Dublin Core XML.

**Pages:**

| Page | File |
|---|---|
| Home (hero search, Browse by, collections, recently described) | `_layouts/home-isadg.html`, `pages/index.md` |
| Record page, every level (3-column AtoM layout: holdings tree, ISAD(G) areas, clipboard/export/related) | `_layouts/item/isadg.html`, `_includes/isadg/value.html` |
| Browse (faceted search) | `pages/browse.md` + `assets/js/isadg.js` |
| Authority records (ISAAR(CPF)) | `pages/names.md` + `assets/js/isadg.js` |
| Subjects, Places | `pages/subjects.md`, `pages/places.md` |
| Finding aids (printable, whole collection) | `pages/finding-aid.md` |
| Clipboard | `pages/clipboard.md` |
| Archival institution | `pages/repository.md` |
| About | `pages/about.md` (layout `about`) |
| Data entry form for archivists (noindex) | `pages/entry.html` + `assets/js/entry.js` |

**Data and config:**
- `_data/plma-isadg-metadata.csv`: all descriptions, one row per unit. `parentid` builds the hierarchy. `_config.yml` points to it with `metadata: plma-isadg-metadata` and in `page_gen`.
- `_data/plma-authorities.csv`: the authority lists, one row per term. `type` is `name`, `subject` or `place`.
  - Name columns: `identifier`, `entity_type`, `dates_of_existence`, `other_forms`, `history`, `places`, `occupations`, `related_names` (written `Name (relationship)`), `sources`.
  - Subject and place columns: `scope_note`, `vocabulary` (LCSH, Local).
  - `_config.yml` points to it with `authorities: plma-authorities`.
- `_data/isadg-areas.yml`: the single source of truth for areas, field labels, ISAD(G) numbers, essential flags, help text, which fields use authority lists and which become links. The record page, entry form, finding aid and exports all read it.
- `_data/repository.yml`: the institution, modelled on ISDIAH. Its `identifier: "PH PLMA"` is the prefix of every reference code.
- `assets/data/records.json`: a Liquid-built feed of the repository, areas, authorities and records, read by all the JavaScript.
- `_data/config-nav.csv`: the menu. Browse is a dropdown holding the record lists.

**Data entry form:**
- It edits a copy of the published data in the browser. Drafts are kept in localStorage under `plma-entry-draft-v1`.
- The archivist downloads the CSV and replaces the file in `_data/`.
- It has tabs for Entry form, Spreadsheet grid and Authority lists. In the Authority lists tab, renaming a term updates every record that uses it, renaming to an existing term merges them, and new names get the next `PLMA-AR-0001` style identifier. It warns about missing ISAD(G) and ISAAR essential elements.

## Design decisions already made

- **Fonts (font study 3, "Contemporary editorial"):**
  - Fraunces for titles and headings.
  - Public Sans for text.
  - IBM Plex Mono for reference codes.
  - These are loaded from `font-cdn` in `_data/theme.yml`. The rules are in the "type" block near the top of `_sass/_custom.scss`.
- **Header:**
  - A white masthead with a red "PLMA" tile mark, drawn with CSS `::before` on `#title`, and a yellow bottom edge.
  - Below it, a sticky dark navy menu band. The current page has a poster-yellow underline.
- **Palette** (tokens at the top of `_sass/_custom.scss`):
  - Accent red: `$accent #a51d24`.
  - Navy for the band and footer: `$band #14213d`.
  - Yellow detail: `$gold #f2c14e`.
  - Steel-blue secondary: `$green #2b4c7e`. The name is left over from the UPFI palette.
  - Paper `#f5f5f2`.
  - All text colours pass WCAG AA.
  - Bootstrap colours are in `_data/config-theme-colors.csv`; link and text colours in `_data/theme.yml`.
  - The user chose an identity distinct from UPFI's maroon and green.
- **No film motifs:** the UPFI sprocket holes and the home banner's film strip were removed on purpose.
- **Sample data is mixed archival material,** clearly marked SAMPLE: one fonds with series for correspondence, leaflets and posters, and photographs, plus a file and an item.

## Open items to raise with the user

- Confirm the reference code. `PH PLMA` is a placeholder; change `identifier` in `_data/repository.yml`.
- Fill in `_data/repository.yml`: address, email, telephone, opening times, history, reproduction services. Empty values are hidden. Once filled, the About page shows a "The archive" section and contact details.
- Replace the SAMPLE records and authorities with real data. Delete the sample rows, or ask the user first if unsure.
- Optional: a real logo instead of the CSS "PLMA" tile.
- Optional: CollectionBuilder demo files are still in the repo (`_data/demo-*.csv`, `objects/`, pages such as `map.md`, `timeline.md` and `locations.md` that are not in the menu). They are harmless; ask before removing them.

## Pitfalls already hit (save time)

- **Liquid:**
  - `{% if x != blank %}` does not treat an empty string `""` as blank on this Jekyll. Use `{% if x and x != "" %}`.
  - `repo[b[0]]` and include params like `link=bits[2]` don't work. Assign to a variable first.
- **CSS:** `.entry * { font-family: inherit }` in the entry form overrides the site fonts. Headings and codes there have their own rules right after it.
- **Header offsets:** the menu is sticky, so sticky side panels use `top: 72px`, not `top: 16px`.
- **Previewing locally on this Mac:**
  - System Ruby is 2.6, too old for this Gemfile. The earlier session built previews in a temporary scratchpad with pinned gems and Dart Sass, and that scratchpad may be gone.
  - The simplest fix is Ruby 3 from Homebrew: `brew install ruby`, put `/opt/homebrew/opt/ruby/bin` first in PATH, then `bundle install` and `bundle exec jekyll serve`. Ask before installing.
  - Otherwise push to a branch and let GitHub Actions build it.
- **Headless Chrome screenshots** can't be narrower than 500px; a narrower shot only crops.
- **GitHub Pages caching:** pages are cached for about 10 minutes, so ask the user to hard refresh (Cmd+Shift+R) before deciding a deploy failed.

## Related project

The UPFI site (`~/Documents/GitHub/manuscripts`, live at https://upfifilmarchives.github.io/manuscripts/) is the original. Improvements made in one site usually apply to the other: same files and structure, different names, data and palette. Git on that repository pushes as `upfifilmarchives`.
