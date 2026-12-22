---
layout: page
title: Archival institution
permalink: /repository.html
---
{%- assign repo = site.data.repository -%}
{%- assign all = site.data[site.metadata] -%}
{%- assign fonds = all | where_exp: "i", "i.parentid == nil or i.parentid == empty" -%}
<nav class="crumbs">Archival institution</nav>
<div class="card-flat page-card">
<h1 class="record-title mb-2">{{ repo.name }}</h1>
{% assign rows = "identifier:Identifier|address:Address|telephone:Telephone|email:Email|website:Website|history:History|opening_times:Opening times|access_conditions:Conditions and requirements|reproduction_services:Reproduction services" | split: "|" %}
<details class="area" open><summary><h2>Institution</h2></summary><div class="area-body">
{% for r in rows %}{% assign b = r | split: ":" %}{% assign key = b | first %}{% assign label = b | last %}{% assign v = repo[key] %}{% if v and v != "" %}
<div class="field"><h3>{{ label }}</h3><div class="field-v">{% if key == "email" %}<a href="mailto:{{ v }}">{{ v }}</a>{% elsif key == "website" %}<a href="{{ v }}">{{ v }}</a>{% else %}{{ v | escape | newline_to_br }}{% endif %}</div></div>
{% endif %}{% endfor %}
</div></details>
<details class="area" open><summary><h2>Holdings <small>({{ fonds.size }})</small></h2></summary><div class="area-body">
<ul class="ctx-list">{% for f in fonds %}<li><span class="pill lv-fonds">{{ f.level_of_description }}</span> <a href="{{ '/items/' | append: f.objectid | append: '.html' | relative_url }}">{{ f.title | escape }}</a> <small class="muted">{{ f.reference_code }}{% if f.date %} · {{ f.date }}{% endif %}</small></li>{% endfor %}</ul>
</div></details>
</div>
