---
layout: page-full-width
title: Archival descriptions
permalink: /browse.html
---
<div class="container-xxl py-4" id="isadg-browse">
  <h1 class="page-h">Browse archival descriptions</h1>
  <div class="browse-cols">
    <aside class="browse-facets card-flat" aria-label="Narrow your results"></aside>
    <div>
      <form class="browse-bar" role="search">
        <input name="q" type="search" class="form-control" placeholder="Search archival descriptions" aria-label="Search archival descriptions">
        <button class="btn btn-primary" type="submit">Search</button>
        <label class="ms-auto d-flex align-items-center gap-2 small">Sort by <select name="sort" class="form-select form-select-sm w-auto"></select></label>
      </form>
      <div class="browse-results" aria-live="polite"><noscript>This page needs JavaScript. The <a href="{{ '/finding-aid.html' | relative_url }}">finding aid</a> lists every description.</noscript></div>
    </div>
  </div>
</div>
{% include isadg/scripts.html %}
