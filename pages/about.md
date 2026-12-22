---
title: About
layout: about
permalink: /about.html
# CollectionBuilder credits are in the footer and the "About this website" section below
credits: false
# Edit the text below to describe the collections. Contact details and access conditions
# come from _data/repository.yml, so change them there, not here.
---
{%- assign repo = site.data.repository -%}
{%- assign all = site.data[site.metadata] | where_exp: "i", "i.objectid" -%}
{%- assign fonds = all | where_exp: "i", "i.parentid == nil or i.parentid == empty" -%}
{%- assign auth = site.data[site.authorities] -%}
{%- assign anames = auth | where: "type", "name" -%}
{%- assign asubjects = auth | where: "type", "subject" -%}
{%- assign aplaces = auth | where: "type", "place" -%}

# About the collections
{: .about-h1 }

{: .about-lede }
This site publishes the finding aids for the collections of the {{ repo.name }}: records of trade unions, federations and labor organizations, and papers of the people in the Philippine labor movement, including correspondence, minutes, leaflets, posters, photographs and newspapers. Each collection is described from the whole collection down to individual files and items, following the international standard for archival description, ISAD(G).

<div class="about-stats">
  <a href="{{ '/browse.html' | relative_url }}"><b>{{ fonds.size }}</b> {% if fonds.size == 1 %}collection{% else %}collections{% endif %}</a>
  <a href="{{ '/browse.html?top=0' | relative_url }}"><b>{{ all.size }}</b> archival {% if all.size == 1 %}description{% else %}descriptions{% endif %}</a>
  <a href="{{ '/names.html' | relative_url }}"><b>{{ anames.size }}</b> authority {% if anames.size == 1 %}record{% else %}records{% endif %}</a>
  <a href="{{ '/subjects.html' | relative_url }}"><b>{{ asubjects.size | plus: aplaces.size }}</b> subjects and places</a>
</div>

{% if repo.history and repo.history != "" %}
## The archive

{{ repo.history }}
{% endif %}

## How collections are described

Archives are kept together by origin: everything one union, federation, organizer or labor leader created or gathered stays together as one collection, called a **fonds**. Inside a fonds, the material is described in levels, from the general to the specific:

{: .about-levels }
- <span class="pill lv-fonds">Fonds</span> the whole collection from one creator
- <span class="pill lv-sub-fonds">Sub-fonds</span> a major part, such as the records of one member union or one period
- <span class="pill lv-series">Series</span> material of the same kind, such as correspondence, leaflets or photographs
- <span class="pill lv-file">File</span> a folder or unit, such as the photographs of one rally
- <span class="pill lv-item">Item</span> a single document, such as one leaflet or poster

Every description is laid out in the seven ISAD(G) areas, from **3.1 Identity statement** (reference code, title, dates, level and extent) to **3.7 Description control**. A lower level only records what differs from the level above it, so read a file together with its series and fonds. The holdings tree on each description shows where you are.

## Finding your way

- **[Browse]({{ '/browse.html' | relative_url }})** searches all descriptions. Narrow the results by collection, level, creator, subject, place, language or digital object.
- **[Authority records]({{ '/names.html' | relative_url }})** describe the people, families and organizations who created the collections, with their dates, history and related descriptions.
- **[Subjects]({{ '/subjects.html' | relative_url }})** and **[Places]({{ '/places.html' | relative_url }})** list the access points used across the collections.
- **[Finding aids]({{ '/finding-aid.html' | relative_url }})** give a whole collection on one printable page.
- **[Clipboard]({{ '/clipboard.html' | relative_url }})** keeps the descriptions you mark with the star while you browse, so you can print them or send the list to the archivist when you request material.

Each description can also be downloaded as EAD 2002 XML or Dublin Core XML for use in other catalogues.

## Visiting and access

{% if repo.access_conditions and repo.access_conditions != "" %}{{ repo.access_conditions }}{% endif %}
{% if repo.reproduction_services and repo.reproduction_services != "" %}

**Reproduction services:** {{ repo.reproduction_services }}{% endif %}

{: .about-visit }
{% if repo.address and repo.address != "" %}- **Address:** {{ repo.address }}
{% endif %}{% if repo.opening_times and repo.opening_times != "" %}- **Opening times:** {{ repo.opening_times }}
{% endif %}{% if repo.email and repo.email != "" %}- **Email:** [{{ repo.email }}](mailto:{{ repo.email }})
{% endif %}{% if repo.telephone and repo.telephone != "" %}- **Telephone:** {{ repo.telephone }}
{% endif %}- **Institution record:** [{{ repo.name }}]({{ '/repository.html' | relative_url }})

When you write to request material, quote the **reference code** of each description, for example `{{ repo.identifier }}-F001/S01/F02`. It identifies the material exactly.

## Standards

{: .about-standards }
- **ISAD(G)**, 2nd edition: General International Standard Archival Description, for the descriptions.
- **ISAAR(CPF)**, 2nd edition: International Standard Archival Authority Record for Corporate Bodies, Persons and Families, for the authority records.
- **EAD 2002** and **Dublin Core**, for the XML downloads.
- Names, subjects and places come from controlled authority lists, so each is always written the same way.

## About this website

The site is modelled on [Access to Memory (AtoM)](https://www.accesstomemory.org/), the open-source archival description software, and built with [CollectionBuilder-CSV](https://collectionbuilder.github.io/). It is a static website: the descriptions live in a spreadsheet, and the site is rebuilt from it each time the archivists publish changes. The full metadata can be downloaded from the [data table]({{ '/data.html' | relative_url }}).
