# Philippine Labor Movement Archive: finding aids

The public catalogue of the Philippine Labor Movement Archive's collections. Each record is described with ISAD(G) at every level, from fonds down to item. The site is laid out like [Access to Memory (AtoM)](https://www.accesstomemory.org/), but it is a static website: there is no database or server to maintain. It is built with [CollectionBuilder-CSV](https://github.com/CollectionBuilder/collectionbuilder-csv) and Jekyll, and published with GitHub Pages.

All descriptions live in one spreadsheet: `_data/plma-isadg-metadata.csv`. Every page is generated from it.

## What the site offers

| Page | Address | What it does |
|------|---------|--------------|
| Home | `/` | Search box, "Browse by" menu, collections, recently described records |
| Archival descriptions | `/browse.html` | Search across all fields. Filter by collection, level, creator, subject, place, language and digital object. Switch between top-level and all descriptions; sort; page through results |
| Description pages | `/items/<objectid>.html` | One page per record at every level: holdings tree with quick search, the ISAD(G) areas, lower levels, clipboard, EAD 2002 and Dublin Core export, related people, subjects and places |
| Finding aids | `/finding-aid.html` | The full arrangement of every collection, and a printable finding aid per collection (print or save as PDF) |
| Authority records | `/names.html` | Every creator, with their history and the records they created |
| Subjects, Places | `/subjects.html`, `/places.html` | Every subject and place access point, with counts |
| Archival institution | `/repository.html` | The repository's details and holdings |
| Clipboard | `/clipboard.html` | Records a visitor has saved, kept in their browser; download as CSV or EAD |
| Data entry | `/entry.html` | Form for archivists to add and edit records (see below) |

## Adding and editing records

### With the data entry form (recommended)

1. Open `/entry.html` on the live site.
2. Use **Add collection (fonds)** for a new collection. Select a record and use **Add under this record** for its series, files and items. The form fills in the reference code, objectid and parentid for you. The **Spreadsheet grid** tab shows every record as a table.
3. Click **Download CSV**. The form checks the records first and lists anything that is missing.
4. Replace `_data/plma-isadg-metadata.csv` in this repository with the downloaded file, then commit and push. The site rebuilds in a few minutes.

Fields are grouped in the seven ISAD(G) areas (3.1 to 3.7), with ISAD(G)'s element names and numbers. The six essential elements (reference code, title, dates, level of description, extent and medium, name of creator) are marked, and outlined when they are empty.

Name of creator, subject access points and place access points are chosen from the **authority lists**: start typing and pick a suggested term. A term that is not in the list is shown in amber with **add to list**. The **Authority lists** tab is where you manage the lists. Renaming a term there updates every record that uses it, and renaming it to an existing term merges the two. Names follow ISAAR(CPF) and each one gets a public authority record page with the identity (5.1), description (5.2), relationships (5.3) and control (5.4) areas. The essential elements are the authority record identifier, type of entity and dates of existence; the form warns when they are missing and gives new names the next identifier (`PLMA-AR-0001`, `PLMA-AR-0002`, …). Places, occupations and related names take several values separated by semicolons. Write a related name as `Name (relationship)`, e.g. `Example Studios (employer)`; it links to that name's record if one exists. After changing the lists, click **Download authority list** and replace `_data/plma-authorities.csv`, as you do for the records.

Edits are kept in your browser as a draft until you download them. The form cannot change the live site by itself. Only one person should edit at a time, because the downloaded file replaces the whole spreadsheet.

### In a spreadsheet

Open `_data/plma-isadg-metadata.csv` in Excel or Google Sheets, edit it, export it as CSV (UTF-8), and replace the file.

- `objectid`: unique, lower case, no spaces, e.g. `plma-f001-s01-f01`.
- `parentid`: the objectid of the record one level up; leave blank for a fonds. This column builds the hierarchy.
- `level_of_description`: `Fonds`, `Sub-fonds`, `Series`, `Sub-series`, `File` or `Item`.
- `display_template`: `compound_object` for a record that has records below it, otherwise `record`. The entry form sets this for you.
- Separate several values with a semicolon in `creator`, `subject`, `location` and `language`, e.g. `Labor unions; Strikes and lockouts`. Each value becomes a link and a browse filter. Use the exact terms from `_data/plma-authorities.csv` for creators, subjects and places.
- Leave `creator` blank on lower levels when it is the same as the level above. The page shows the creator inherited from above (ISAD(G) rule 2.4: do not repeat information).
- Scans: put the file in `objects/` and enter its path in `object_location`, e.g. `/objects/f01.pdf`. Add `image_small` and `image_thumb` for a preview image.

The first four rows are SAMPLE records. Delete them before going live.

## Where things are configured

| To change | Edit |
|-----------|------|
| ISAD(G) areas and elements: labels, order, essential elements, help text, which fields use authority lists, which values become links | `_data/isadg-areas.yml` (record pages, the entry form and the exports all read this file) |
| Authority lists: names (ISAAR(CPF)), subjects, places. One row per term; `type` is `name`, `subject` or `place`. Name columns: `identifier`, `entity_type`, `dates_of_existence`, `other_forms`, `history`, `places`, `occupations`, `related_names`, `sources`. Subject and place columns: `scope_note`, `vocabulary` (e.g. LCSH, Local) | `_data/plma-authorities.csv` |
| Repository name, address, contact, opening times (Archival institution page and footer) | `_data/repository.yml` |
| Menu and footer links | `_data/config-nav.csv` |
| Site title, tagline, URL | `_config.yml` |
| Fonts, navbar colours, data download fields | `_data/theme.yml` |
| Styles | `_sass/_custom.scss` |
| Home page text | `pages/index.md` (`hero-title`, `hero-text`) |
| About page | `pages/about.md` (still the CollectionBuilder demo text; replace it) |

Code that builds the pages:

- `_layouts/item/isadg.html`: description pages
- `_layouts/home-isadg.html`: home page
- `assets/js/isadg.js`: browse, tree, finding aids, authority records, clipboard and exports
- `assets/js/entry.js`: the data entry form
- `assets/data/records.json`: the data these scripts read, generated from the spreadsheet

See `AGENTS.md` for the CollectionBuilder conventions to follow when changing code.

## Publishing

Every push to `main` runs `.github/workflows/jekyll.yml`, which builds the site and publishes it to GitHub Pages. Under **Settings > Pages**, set **Source** to **GitHub Actions**. If the site does not update, check the **Actions** tab for a failed build.

The site address is set by `url` and `baseurl` in `_config.yml`.

## Running it on your computer

You need Ruby 3.x and Bundler.

```bash
bundle install
bundle exec jekyll serve      # http://localhost:4000/manuscripts/
```

The macOS system Ruby (2.6) is too old. Install a current Ruby first, for example with Homebrew (`brew install ruby`).
