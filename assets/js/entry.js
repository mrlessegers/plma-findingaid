/*
 * Archivist data entry form for /entry.html.
 * Config arrives in window.ARCHIVE_ENTRY (see pages/entry.html):
 *   published    the records currently on the site (metadata CSV)
 *   areas        ISAD(G) areas and fields from _data/isadg-areas.yml
 *   authorities  the authority lists (names, subjects, places) from _data/<authorities>.csv
 * Edits are kept as a draft in this browser until the archivist downloads the CSV files.
 */
(function(){
var CFG = window.ARCHIVE_ENTRY || {};
var PUBLISHED = CFG.published || [];
var PUBLISHED_AUTH = CFG.authorities || [];
var FILE = CFG.filename || 'metadata.csv';
var AUTH_FILE = CFG.authFile || 'authorities.csv';
var KEY = 'plma-entry-draft-v1';
var COLS = ['objectid','parentid','title','reference_code','level_of_description','date','extent','creator','admin_bio_history','archival_history','immediate_source','scope_content','appraisal','accruals','arrangement','access_conditions','reproduction_conditions','language','physical_characteristics','finding_aids','location_of_originals','location_of_copies','related_units','publication_note','notes','archivists_note','description_rules','description_date','subject','location','format','display_template','object_location','image_small','image_thumb','image_alt_text'];
var LEVELS = ['Fonds','Sub-fonds','Series','Sub-series','File','Item'];
var CHILD = {'Fonds':['Sub-fonds','Series','File'],'Sub-fonds':['Sub-fonds','Series','File'],'Series':['Sub-series','File','Item'],'Sub-series':['Sub-series','File','Item'],'File':['Item'],'Item':[]};
var CODE = {'Sub-fonds':'SF','Series':'S','Sub-series':'SS','File':'F','Item':'I'};

/* authority lists: one CSV, one row per term; names follow ISAAR(CPF) */
var AUTH_COLS = ['type','term','identifier','entity_type','dates_of_existence','other_forms','history','places','occupations','related_names','sources','scope_note','vocabulary'];
var AUTH_PREFIX = 'PLMA-AR-';
var AUTH_TYPES = {
  name:    {label:'Names', what:'people, families and organizations (creators)', extra:[['identifier','Identifier (ISAAR 5.4.1)','',true],['entity_type','Type of entity (5.1.1)','entity',true],['dates_of_existence','Dates of existence (5.2.1)','',true],['other_forms','Other forms of name (5.1.5)'],['history','History (5.2.2)','t'],['places','Places (5.2.3)'],['occupations','Occupations, functions (5.2.5)'],['related_names','Related names (5.3)','t'],['sources','Sources (5.4.8)','t']]},
  subject: {label:'Subjects', what:'topics', extra:[['scope_note','Scope note'],['vocabulary','Source vocabulary (e.g. LCSH, Local)']]},
  place:   {label:'Places', what:'geographic names', extra:[['scope_note','Scope note'],['vocabulary','Source vocabulary (e.g. LCSH, Local)']]}
};
var ENTITY_TYPES = ['Person','Family','Corporate body'];

/* areas and fields come from _data/isadg-areas.yml */
var AREAS = (CFG.areas || []).map(function(a){ return {title:a.title, note:a.note||'', fields:(a.fields||[]).map(function(f){
  return {key:f.key, label:f.label, isad:f.isad||'', type:f.type||'text', help:f.help||'', wide:!!f.wide, essential:!!f.essential, authority:f.authority||''};
})}; });
var FIELDS = []; AREAS.forEach(function(a){ FIELDS = FIELDS.concat(a.fields) });
FIELDS.forEach(function(f){ if(COLS.indexOf(f.key)<0) COLS.push(f.key) });
var ESSENTIAL = FIELDS.filter(function(f){return f.essential});
var AUTH_FIELDS = FIELDS.filter(function(f){return f.type==='terms' && AUTH_TYPES[f.authority]});

var $ = function(id){return document.getElementById(id)};
var esc = function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var R = [], A = [], sel = null, tab = 'form', dirty = false, authDirty = false, header = COLS.slice(), pendingDel = false;

function norm(rows){
  header = COLS.slice();
  if(rows[0]) Object.keys(rows[0]).forEach(function(k){ if(header.indexOf(k)<0) header.push(k) });
  return rows.map(function(r){var o={};header.forEach(function(k){o[k]=r[k]==null?'':String(r[k])});return o});
}
function normAuth(rows){
  return rows.filter(function(a){return a && a.term && AUTH_TYPES[String(a.type||'').trim().toLowerCase()]}).map(function(a){
    var o={}; AUTH_COLS.forEach(function(k){o[k]=a[k]==null?'':String(a[k]).trim()}); o.type=o.type.toLowerCase();
    if(!o.vocabulary && a.source) o.vocabulary=String(a.source).trim(); /* older lists used a "source" column */
    return o;
  });
}
function load(){
  var d = null; try{ d = JSON.parse(localStorage.getItem(KEY)||'null') }catch(e){}
  if(d && d.rows){ R = norm(d.rows); dirty = true; msg('Restored your unsaved draft from this browser. Use “Discard draft” to go back to the published records.','warn') }
  else { R = norm(Array.isArray(PUBLISHED)?PUBLISHED:[]) }
  if(d && d.auth){ A = normAuth(d.auth); authDirty = !!d.authDirty } else { A = normAuth(PUBLISHED_AUTH) }
  sel = R[0] ? R[0].objectid : null;
}
function save(){ dirty = true; try{ localStorage.setItem(KEY, JSON.stringify({rows:R, auth:A, authDirty:authDirty})) }catch(e){} stat() }
function saveAuth(){ authDirty = true; save() }
function msg(t,c){ $('msg').innerHTML = t ? '<div class="box '+(c||'ok')+'">'+t+'</div>' : '' }
function get(id){ for(var i=0;i<R.length;i++) if(R[i].objectid===id) return R[i]; return null }
function kids(id){ return R.filter(function(r){return r.parentid===id}) }
function desc(id){ var out=[]; kids(id).forEach(function(k){out.push(k.objectid); out=out.concat(desc(k.objectid))}); return out }
function slug(s){ return String(s).toLowerCase().replace(/^ph\s+/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') }
function today(){ return new Date().toISOString().slice(0,10) }
function stat(){ $('stat').textContent = R.length+' records · '+A.length+' authority terms'+(dirty?' · unsaved changes (draft kept in this browser)':' · matches the published site') }

/* ---------- authority helpers ---------- */
function split(v){ return String(v||'').split(';').map(function(t){return t.trim()}).filter(Boolean) }
function authOf(type){ return A.filter(function(a){return a.type===type}) }
function findAuth(type,t){ t=String(t).trim().toLowerCase(); for(var i=0;i<A.length;i++) if(A[i].type===type && A[i].term.toLowerCase()===t) return A[i]; return null }
function nextAuthId(){ var n=0; A.forEach(function(a){ var m=String(a.identifier||'').match(/(\d+)\s*$/); if(a.type==='name' && m) n=Math.max(n,+m[1]) }); n++; return AUTH_PREFIX+('000'+n).slice(-4) }
function authIssues(){
  var out=[], ids={};
  authOf('name').forEach(function(a){
    var miss=AUTH_TYPES.name.extra.filter(function(x){return x[3] && !a[x[0]]}).map(function(x){return x[1].replace(/ \(.*$/,'').toLowerCase()});
    if(miss.length) out.push('“'+esc(a.term)+'” is missing ISAAR(CPF) essential elements: '+esc(miss.join(', '))+'.');
    if(a.identifier){ if(ids[a.identifier]) out.push('Identifier '+esc(a.identifier)+' is used by both “'+esc(ids[a.identifier])+'” and “'+esc(a.term)+'”.'); ids[a.identifier]=a.term }
  });
  return out;
}
function authFieldsOf(type){ return AUTH_FIELDS.filter(function(f){return f.authority===type}) }
function usage(type,term){ var n=0, fs=authFieldsOf(type); R.forEach(function(r){ if(fs.some(function(f){return split(r[f.key]).indexOf(term)>=0})) n++ }); return n }
function unlisted(type){ var seen={}; authFieldsOf(type).forEach(function(f){ R.forEach(function(r){ split(r[f.key]).forEach(function(t){ if(!findAuth(type,t)) seen[t]=(seen[t]||0)+1 }) }) }); return seen }
function replaceTerm(type,from,to){
  var n=0;
  R.forEach(function(r){ var hit=false; authFieldsOf(type).forEach(function(f){
    var ts=split(r[f.key]), i=ts.indexOf(from); if(i<0) return;
    hit=true; ts.splice(i,1); if(to && ts.indexOf(to)<0) ts.splice(i,0,to); r[f.key]=ts.join('; ');
  }); if(hit) n++ });
  return n;
}
function datalists(){
  return Object.keys(AUTH_TYPES).map(function(type){
    return '<datalist id="dl-'+type+'">'+authOf(type).map(function(a){
      var hint = type==='name' ? [a.entity_type,a.dates_of_existence].filter(Boolean).join(', ') : a.scope_note;
      return '<option value="'+esc(a.term)+'"'+(hint?' label="'+esc(hint)+'"':'')+'></option>';
    }).join('')+'</datalist>';
  }).join('');
}

/* ---------- tree ---------- */
function treeHtml(pid,depth){
  var rows = R.filter(function(r){return (r.parentid||'')===(pid||'') && (pid||get(r.objectid))});
  return rows.map(function(r){
    return '<div class="tn'+(r.objectid===sel?' on':'')+'" data-id="'+esc(r.objectid)+'" style="padding-left:'+(8+depth*16)+'px" title="'+esc(r.title)+'">'+esc(r.title||'(untitled)')+'<small>'+esc(r.level_of_description)+'</small></div>'+treeHtml(r.objectid,depth+1);
  }).join('');
}
function roots(){ return R.filter(function(r){return !r.parentid || !get(r.parentid)}) }
function treeAll(){
  return roots().map(function(r){
    return '<div class="tn'+(r.objectid===sel?' on':'')+'" data-id="'+esc(r.objectid)+'" title="'+esc(r.title)+'">'+esc(r.title||'(untitled)')+'<small>'+esc(r.level_of_description)+(r.parentid&&!get(r.parentid)?' · missing parent':'')+'</small></div>'+treeHtml(r.objectid,1);
  }).join('') || '<div class="tn">No records yet. Use “Add collection”.</div>';
}

/* ---------- form ---------- */
function labelHtml(f){
  return '<label>'+esc(f.label)+(f.isad?' <span class="isad">'+esc(f.isad)+'</span>':'')+(f.essential?' <span class="ess" title="ISAD(G) essential element">essential</span>':'')+'</label>';
}
function picker(r,f){
  var ts = split(r[f.key]), name = AUTH_TYPES[f.authority].label.toLowerCase();
  var chips = ts.map(function(t,i){
    var ok = !!findAuth(f.authority,t);
    return '<span class="term'+(ok?'':' unlisted')+'"'+(ok?'':' title="Not in the '+name+' authority list"')+'>'+esc(t)+
      (ok?'':'<button type="button" class="term-add" data-addauth="'+f.authority+'" data-term="'+esc(t)+'">add to list</button>')+
      '<button type="button" class="term-x" data-rmterm="'+f.key+'" data-i="'+i+'" aria-label="Remove '+esc(t)+'">×</button></span>';
  }).join('');
  return '<div class="picker">'+chips+'<input class="pk-in" data-pkin="'+f.key+'" data-auth="'+f.authority+'" list="dl-'+f.authority+'" placeholder="Choose from the '+name+' list…" autocomplete="off"></div>';
}
function field(r,f){
  var v=r[f.key]||'', inner;
  if(f.type==='textarea') inner='<textarea rows="3" data-k="'+f.key+'">'+esc(v)+'</textarea>';
  else if(f.type==='level') inner='<select data-k="'+f.key+'">'+LEVELS.map(function(l){return '<option'+(l===v?' selected':'')+'>'+l+'</option>'}).join('')+(LEVELS.indexOf(v)<0&&v?'<option selected>'+esc(v)+'</option>':'')+'</select>';
  else if(f.type==='terms' && AUTH_TYPES[f.authority]) inner=picker(r,f);
  else inner='<input data-k="'+f.key+'" value="'+esc(v)+'">';
  var empty = f.essential && !v && !(f.key==='creator' && inheritedCreator(r));
  return '<div class="fld'+(f.wide?' w':'')+(empty?' missing':'')+'">'+labelHtml(f)+inner+(f.help?'<div class="help">'+esc(f.help)+'</div>':'')+'</div>';
}
function parentOptions(r){
  var bad = desc(r.objectid); bad.push(r.objectid);
  var o = '<option value="">(none: top level, fonds)</option>';
  R.forEach(function(x){ if(bad.indexOf(x.objectid)<0 && x.level_of_description!=='Item') o+='<option value="'+esc(x.objectid)+'"'+(x.objectid===r.parentid?' selected':'')+'>'+esc(x.level_of_description+': '+(x.reference_code?x.reference_code+' ':'')+x.title)+'</option>' });
  return o;
}
function formHtml(){
  var r = get(sel);
  if(!r) return '<div class="box">Select a record on the left, or add a collection.</div>';
  var lv = r.level_of_description, ch = CHILD[lv]||[];
  var h = '<h3 id="rtitle">'+esc(r.title||'(untitled)')+'</h3>';
  h += '<div class="bar">'+(ch.length?'<label style="margin:0">Add under this record:</label><select id="addlv" style="width:auto">'+ch.map(function(l){return '<option>'+l+'</option>'}).join('')+'</select><button class="pri" id="b-add">＋ Add</button>':'<span class="help">Items are the lowest level.</span>')+'<button class="dng" id="b-del" style="margin-left:auto">Delete this record</button></div>';
  if(pendingDel){ var n=desc(r.objectid).length; h+='<div class="box err"><b>Delete “'+esc(r.title)+'”?</b> '+(n?'This also deletes '+n+' record'+(n>1?'s':'')+' below it.':'It has no records below it.')+' Nothing changes on the site until you upload a CSV. <div class="bar" style="margin-top:8px"><button class="dng" id="b-delok">Yes, delete</button><button id="b-delno">Cancel</button></div></div>'; }
  h += '<p class="help mb-2"><span class="ess">essential</span> marks the six elements ISAD(G) treats as essential for the exchange of descriptions; empty ones are outlined.</p>';
  h += '<fieldset><legend>Place in the hierarchy</legend><div class="g"><div class="w"><label>Parent record</label><select data-k="parentid">'+parentOptions(r)+'</select><div class="help">Change this to move the record, with everything below it, to another place.</div></div></div></fieldset>';
  AREAS.forEach(function(a){
    h += '<fieldset><legend>'+esc(a.title)+'</legend>'+(a.note?'<p class="help area-note">'+esc(a.note)+'</p>':'')+'<div class="g">'+a.fields.map(function(f){return field(r,f)}).join('')+'</div></fieldset>';
  });
  h += '<fieldset><legend>Technical (set automatically)</legend><div class="g"><div><label>Record ID (objectid)</label><input id="oid" value="'+esc(r.objectid)+'"><div class="help">Unique, lower case, no spaces. Changing it updates the records below it.</div></div><div><label>Page template (display_template)</label><input readonly value="'+(kids(r.objectid).length?'compound_object':'record')+'"><div class="help">compound_object when the record has records below it, otherwise record.</div></div></div></fieldset>';
  return h;
}

/* ---------- authority lists tab ---------- */
function authHtml(){
  var h = '<div class="box"><b>Authority lists</b> keep access points consistent: each name, subject and place is written one way, and the form suggests only these terms. '+
    'Names follow ISAAR(CPF) and appear as authority record pages on the public site. Columns marked <span class="ess">essential</span> are ISAAR(CPF) essential elements; new names get the next identifier automatically. '+
    'Separate several places, occupations or related names with a semicolon; write a related name as <i>Name (relationship)</i>, e.g. <i>Example Studios (employer)</i>. '+
    'Changes here are kept in this browser with your draft. When done, click <b>Download authority list</b> and replace <code>_data/'+esc(AUTH_FILE)+'</code> in the repository.'+
    '<div class="bar" style="margin:10px 0 0"><button class="pri" id="b-adl">Download authority list</button><button id="b-aopen">Open authority CSV…</button>'+
    (authDirty?'<span class="help">Authority lists changed since the last download.</span>':'')+'</div></div>';
  Object.keys(AUTH_TYPES).forEach(function(type){
    var T = AUTH_TYPES[type], rows = [];
    A.forEach(function(a,i){ if(a.type===type) rows.push([a,i]) });
    rows.sort(function(x,y){return x[0].term.localeCompare(y[0].term)});
    var un = unlisted(type), unk = Object.keys(un).sort();
    h += '<fieldset><legend>'+T.label+' <span class="isad">'+rows.length+'</span></legend><p class="help area-note">'+esc(T.what.charAt(0).toUpperCase()+T.what.slice(1))+'. Used in: '+authFieldsOf(type).map(function(f){return esc(f.label)}).join(', ')+'. Renaming a term updates every record that uses it; renaming it to an existing term merges the two.</p>';
    h += '<div class="gridwrap auth-table"><table><thead><tr><th>Authorized term</th>'+T.extra.map(function(x){return '<th>'+esc(x[1])+(x[3]?' <span class="ess">essential</span>':'')+'</th>'}).join('')+'<th>Records</th><th></th></tr></thead><tbody>';
    h += rows.map(function(p){ var a=p[0], i=p[1], n=usage(type,a.term);
      return '<tr><td><input data-ai="'+i+'" data-ac="term" value="'+esc(a.term)+'"></td>'+T.extra.map(function(x){
        if(x[2]==='entity') return '<td><select data-ai="'+i+'" data-ac="'+x[0]+'"><option value=""></option>'+ENTITY_TYPES.map(function(e){return '<option'+(a[x[0]]===e?' selected':'')+'>'+e+'</option>'}).join('')+'</select></td>';
        if(x[2]==='t') return '<td><textarea rows="1" data-ai="'+i+'" data-ac="'+x[0]+'">'+esc(a[x[0]])+'</textarea></td>';
        return '<td><input data-ai="'+i+'" data-ac="'+x[0]+'" value="'+esc(a[x[0]])+'"></td>';
      }).join('')+'<td class="num">'+n+'</td><td><button type="button" class="dng sm" data-adel="'+i+'">Delete</button></td></tr>';
    }).join('') || '<tr><td colspan="'+(T.extra.length+3)+'" class="help">No terms yet.</td></tr>';
    h += '</tbody></table></div>';
    h += '<div class="bar" style="margin:10px 0 0"><input class="add-term" data-anew="'+type+'" placeholder="New '+T.label.toLowerCase().replace(/s$/,'')+'…" style="max-width:320px"><button type="button" data-aadd="'+type+'">＋ Add term</button></div>';
    var iss = type==='name' ? authIssues() : [];
    if(iss.length) h += '<div class="box warn" style="margin:12px 0 0"><b>ISAAR(CPF) check:</b><ul style="margin:4px 0 0">'+iss.map(function(t){return '<li>'+t+'</li>'}).join('')+'</ul></div>';
    if(unk.length) h += '<div class="box warn" style="margin:12px 0 0"><b>In use but not in the list:</b> '+unk.map(function(t){return '<span class="term unlisted">'+esc(t)+' <small>('+un[t]+')</small><button type="button" class="term-add" data-addauth="'+type+'" data-term="'+esc(t)+'">add to list</button></span>'}).join(' ')+'</div>';
    h += '</fieldset>';
  });
  return h;
}
function renameAuth(i,to){
  var a=A[i]; to=String(to).trim(); if(!a) return;
  if(!to){ msg('A term cannot be empty.','err'); render(); return }
  if(to===a.term) return;
  var other = findAuth(a.type,to);
  if(other && other!==a){
    var n=replaceTerm(a.type,a.term,other.term); A.splice(i,1);
    msg('Merged “'+esc(a.term)+'” into “'+esc(other.term)+'”'+(n?' and updated '+n+' record'+(n>1?'s':''):'')+'.');
  } else {
    var m=replaceTerm(a.type,a.term,to); msg('Renamed “'+esc(a.term)+'” to “'+esc(to)+'”'+(m?' in '+m+' record'+(m>1?'s':''):'')+'.'); a.term=to;
  }
  saveAuth(); render();
}
function addAuth(type,term){
  term=String(term||'').trim(); if(!term) return false;
  if(findAuth(type,term)){ msg('“'+esc(term)+'” is already in the '+AUTH_TYPES[type].label.toLowerCase()+' list.','warn'); return false }
  var o={}; AUTH_COLS.forEach(function(k){o[k]=''}); o.type=type; o.term=term; if(type==='name') o.identifier=nextAuthId(); else o.vocabulary='Local';
  A.push(o); saveAuth(); return true;
}

/* ---------- render ---------- */
function render(){
  stat();
  if(tab==='form'){
    $('view').innerHTML = datalists()+'<div class="cols"><div class="tree" id="tree">'+treeAll()+'</div><div id="form">'+formHtml()+'</div></div>';
  } else if(tab==='auth'){
    $('view').innerHTML = authHtml();
  } else {
    var h='<p class="help">One row per record, one column per field. Click a cell to edit. Change <b>parentid</b> to move a record. Click a row number to select that record.</p><div class="gridwrap"><table><thead><tr><th>#</th>'+header.map(function(k){return '<th>'+esc(k)+'</th>'}).join('')+'</tr></thead><tbody>';
    R.forEach(function(r,i){ h+='<tr><th data-row="'+esc(r.objectid)+'" style="cursor:pointer">'+(i+1)+'</th>'+header.map(function(k){return '<td'+(r.objectid===sel?' class="sel"':'')+'><input data-r="'+i+'" data-c="'+esc(k)+'" value="'+esc(r[k])+'"></td>'}).join('')+'</tr>' });
    $('view').innerHTML = h+'</tbody></table></div>';
  }
  $('t-form').className = tab==='form'?'on':''; $('t-grid').className = tab==='grid'?'on':''; $('t-auth').className = tab==='auth'?'on':'';
}
function refreshTree(){ var t=$('tree'); if(t) t.innerHTML = treeAll() }
function rerenderKeepFocus(sel){ var y=window.scrollY; render(); window.scrollTo(0,y); var el=sel&&document.querySelector(sel); if(el) el.focus() }

/* ---------- editing ---------- */
function cleanLevel(r){ r.display_template = kids(r.objectid).length?'compound_object':'record'; if(!r.format) r.format='text/html' }
function fixTemplates(){ R.forEach(cleanLevel) }
function nextChild(parent, level){
  var code = CODE[level]||'X', n = kids(parent.objectid).filter(function(k){return k.level_of_description===level}).length+1, id, ref;
  do { var nn = (n<10?'0':'')+n; id = parent.objectid+'-'+code.toLowerCase()+nn; ref = (parent.reference_code||parent.objectid)+'/'+code+nn; n++ } while(get(id));
  return {id:id,ref:ref};
}
function blank(){ var o={}; header.forEach(function(k){o[k]=''}); return o }
function addChild(parent, level){
  var n = nextChild(parent, level), r = blank();
  r.objectid=n.id; r.parentid=parent.objectid; r.reference_code=n.ref; r.level_of_description=level; r.title='New '+level.toLowerCase(); r.format='text/html'; r.description_date=today();
  R.push(r); fixTemplates(); sel=r.objectid; save(); render();
  var t=document.querySelector('[data-k="title"]'); if(t){t.focus();t.select()}
}
function touch(r){ r.description_date = today(); var d=document.querySelector('[data-k="description_date"]'); if(d) d.value = r.description_date }
function onField(el){
  var r=get(sel); if(!r) return; var k=el.getAttribute('data-k'); r[k]=el.value;
  if(k!=='description_date') touch(r);
  if(k==='parentid'){ fixTemplates(); save(); render(); return }
  if(k==='level_of_description'||k==='title') refreshTree();
  if(k==='title'&&$('rtitle')) $('rtitle').textContent=r.title||'(untitled)';
  save();
}
function addTerm(key, type, value){
  var r=get(sel); if(!r) return; var t=String(value||'').trim(); if(!t) return;
  var a=findAuth(type,t); if(a) t=a.term;
  var ts=split(r[key]); if(ts.indexOf(t)<0) ts.push(t); r[key]=ts.join('; '); touch(r); save();
  if(!a) msg('“'+esc(t)+'” is not in the '+AUTH_TYPES[type].label.toLowerCase()+' authority list. Use “add to list” on the term if it is correct, or remove it and choose an existing term.','warn');
  rerenderKeepFocus('[data-pkin="'+key+'"]');
}
function renameId(from,to){
  to = slug(to);
  if(!to||to===from) return from;
  if(get(to)){ msg('The ID “'+esc(to)+'” is already used by another record.','err'); return from }
  get(from).objectid = to; R.forEach(function(r){ if(r.parentid===from) r.parentid=to }); sel=to; return to;
}
function del(){
  var r=get(sel); if(!r) return; var gone = desc(sel).concat([sel]), p=r.parentid;
  R = R.filter(function(x){return gone.indexOf(x.objectid)<0});
  fixTemplates(); sel = (p&&get(p))?p:(R[0]?R[0].objectid:null); pendingDel=false; save(); render();
}

/* ---------- add collection wizard ---------- */
function wizard(){
  $('view').innerHTML = datalists()+'<div class="box"><h3 style="margin-top:0">Add collection (fonds)</h3><p class="help">Fill in the ISAD(G) essential elements. You can add series and files afterwards and complete the other elements in the entry form.</p><div class="g">'+
   '<div><label>Reference code(s) <span class="isad">3.1.1</span></label><input id="w-ref" placeholder="PH PLMA-F002"></div><div><label>Date(s) <span class="isad">3.1.3</span></label><input id="w-date" placeholder="1950-1985"></div>'+
   '<div class="w"><label>Title <span class="isad">3.1.2</span></label><input id="w-title" placeholder="Juan Cruz Papers"></div>'+
   '<div><label>Name of creator(s) <span class="isad">3.2.1</span></label><input id="w-cr" list="dl-name" autocomplete="off" placeholder="Choose from the names list"><div class="help">Not in the list yet? Type the name; you can add it to the authority list afterwards.</div></div>'+
   '<div><label>Extent and medium <span class="isad">3.1.5</span></label><input id="w-ext" placeholder="3 boxes (0.5 linear metres) of textual records"></div>'+
   '<div class="w"><label>Immediate source of acquisition or transfer <span class="isad">3.2.4</span></label><input id="w-src" placeholder="Donation by Maria Cruz, 2020"></div>'+
   '<div class="w"><label>Scope and content <span class="isad">3.3.1</span></label><textarea id="w-sc" rows="3"></textarea></div><div class="w"><label>Administrative / Biographical history <span class="isad">3.2.2</span></label><textarea id="w-bio" rows="4"></textarea></div>'+
   '<div><label>Conditions governing access <span class="isad">3.4.1</span></label><input id="w-ac" value="Open to researchers."></div><div><label>Language/scripts of material <span class="isad">3.4.3</span></label><input id="w-lang" placeholder="Filipino; English"></div></div>'+
   '<div class="bar" style="margin-top:12px"><button class="pri" id="w-ok">Create collection</button><button id="w-no">Cancel</button></div></div>';
  $('w-ok').onclick = function(){
    var v=function(i){return $(i).value.trim()};
    if(!v('w-title')||!v('w-ref')){ msg('Reference code and title are required.','err'); return }
    var miss=[]; if(!v('w-date'))miss.push('date(s)'); if(!v('w-cr'))miss.push('name of creator'); if(!v('w-ext'))miss.push('extent and medium'); miss = miss.length ? ' Still missing (ISAD(G) essential): '+miss.join(', ')+'.' : '';
    var id = slug(v('w-ref')); if(get(id)){ msg('A record with the ID “'+esc(id)+'” already exists. Use a different reference code.','err'); return }
    var cr = v('w-cr'), ca = cr && findAuth('name',cr);
    var r=blank(); r.objectid=id; r.reference_code=v('w-ref'); r.title=v('w-title'); r.date=v('w-date'); r.creator=ca?ca.term:cr; r.immediate_source=v('w-src'); r.extent=v('w-ext'); r.scope_content=v('w-sc'); r.admin_bio_history=v('w-bio'); r.access_conditions=v('w-ac'); r.language=v('w-lang'); r.level_of_description='Fonds'; r.format='text/html'; r.description_date=today(); r.description_rules='ISAD(G) 2nd ed.';
    R.push(r); fixTemplates(); sel=id; tab='form';
    var note = cr && !ca ? ' The creator “'+esc(cr)+'” is not in the names authority list yet: use “add to list” next to it.' : '';
    msg('Collection created.'+miss+note+' Now add series or files under it, then download the CSV.',(miss||note)?'warn':'ok'); save(); render();
  };
  $('w-no').onclick = function(){ msg(''); render() };
}

/* ---------- CSV ---------- */
function csvOf(cols, rows){
  var q=function(s){ s=String(s==null?'':s); return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s };
  return cols.join(',')+'\n'+rows.map(function(r){return cols.map(function(k){return q(r[k])}).join(',')}).join('\n')+'\n';
}
function toCSV(){ fixTemplates(); return csvOf(header, R) }
function authCSV(){
  var order={name:0,subject:1,place:2};
  return csvOf(AUTH_COLS, A.slice().sort(function(x,y){return order[x.type]-order[y.type] || x.term.localeCompare(y.term)}));
}
function parseCSV(t){
  t=t.replace(/^\uFEFF/,''); var rows=[],row=[],f='',inq=false,i=0,c;
  for(;i<t.length;i++){ c=t[i];
    if(inq){ if(c==='"'){ if(t[i+1]==='"'){f+='"';i++} else inq=false } else f+=c }
    else if(c==='"') inq=true;
    else if(c===','){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&t[i+1]==='\n')i++; row.push(f);f=''; rows.push(row);row=[] }
    else f+=c;
  }
  if(f!==''||row.length){row.push(f);rows.push(row)}
  rows=rows.filter(function(r){return r.some(function(x){return x!==''})});
  var h=rows.shift()||[]; return rows.map(function(r){var o={};h.forEach(function(k,j){o[k.trim()]=r[j]||''});return o});
}
function saveFile(name, text){
  var blob=new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href)},1000);
}
function inheritedCreator(r){ var p=r.parentid, seen={}; while(p&&get(p)&&!seen[p]){ seen[p]=1; if(get(p).creator) return true; p=get(p).parentid } return false }
function validate(){
  var errs=[],warns=[],ids={};
  R.forEach(function(r){
    var n=(r.title||r.objectid);
    if(!r.objectid) errs.push('A record has no objectid ('+esc(n)+').');
    else if(ids[r.objectid]) errs.push('Duplicate objectid “'+esc(r.objectid)+'”.'); ids[r.objectid]=1;
    if(/\s/.test(r.objectid)) errs.push('objectid “'+esc(r.objectid)+'” contains spaces.');
    if(!r.title) errs.push('Record “'+esc(r.objectid)+'” has no title.');
    if(r.parentid && !get(r.parentid)) errs.push('“'+esc(n)+'” points to a parent that does not exist ('+esc(r.parentid)+').');
    var miss = ESSENTIAL.filter(function(f){ return !r[f.key] && !(f.key==='creator' && inheritedCreator(r)) }).map(function(f){return f.isad+' '+f.label.toLowerCase()});
    if(miss.length) warns.push('“'+esc(n)+'” is missing ISAD(G) essential elements: '+esc(miss.join(', '))+'.');
    AUTH_FIELDS.forEach(function(f){ var bad=split(r[f.key]).filter(function(t){return !findAuth(f.authority,t)}); if(bad.length) warns.push('“'+esc(n)+'” uses '+esc(f.label.toLowerCase())+' not in the authority list: '+esc(bad.join('; '))+'.') });
    if(/^SAMPLE/.test(r.title)) warns.push('“'+esc(n)+'” is still a SAMPLE record.');
    if(/^New (series|file|item|sub-series|sub-fonds)$/.test(r.title)) warns.push('“'+esc(n)+'” still has the placeholder title.');
  });
  R.forEach(function(r){ var seen={},p=r.objectid; while(p&&get(p)){ if(seen[p]){errs.push('Loop in the hierarchy at “'+esc(r.title)+'”.');break} seen[p]=1; p=get(p).parentid } });
  return {errs:errs,warns:warns};
}
function download(){
  var v=validate();
  if(v.errs.length){ msg('<b>Fix these before downloading:</b><ul><li>'+v.errs.slice(0,15).join('</li><li>')+'</li></ul>','err'); return }
  saveFile(FILE, toCSV());
  var authNote = authDirty ? ' <b>You also changed the authority lists:</b> download them from the Authority lists tab and replace <code>_data/'+esc(AUTH_FILE)+'</code> too.' : '';
  msg((v.warns.length?'<b>Downloaded. Unfinished records are fine to publish, but these still need attention:</b><ul><li>'+v.warns.slice(0,15).join('</li><li>')+'</li></ul>':'<b>Downloaded.</b> ')+'Now copy <code>'+esc(FILE)+'</code> over <code>_data/'+esc(FILE)+'</code> in the repository, commit and push. The site updates in a few minutes.'+authNote,(v.warns.length||authDirty)?'warn':'ok');
}

/* ---------- wiring ---------- */
$('help-toggle').onclick=function(e){e.preventDefault();var h=$('help');h.style.display=h.style.display==='none'?'block':'none'};
$('b-wiz').onclick=function(){tab='form';wizard()};
$('b-child').onclick=function(){ var r=get(sel); if(!r){msg('Select a record first.','warn');return} var ch=CHILD[r.level_of_description]||[]; if(!ch.length){msg('Items are the lowest level.','warn');return} tab='form'; addChild(r,ch[0]) };
$('b-dl').onclick=download;
$('b-copy').onclick=function(){ var t=toCSV(); (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){msg('CSV copied to the clipboard.')},function(){msg('Copy failed. Use Download CSV instead.','warn')}) };
$('b-open').onclick=function(){$('f-open').click()};
$('f-open').onchange=function(e){ var f=e.target.files[0]; if(!f) return; var fr=new FileReader(); fr.onload=function(){
  var rows=parseCSV(fr.result);
  if(rows.length && 'term' in rows[0] && 'type' in rows[0]){ A=normAuth(rows); saveAuth(); tab='auth'; msg('Loaded '+A.length+' authority terms from '+esc(f.name)+'.'); render(); return }
  if(!rows.length||!('objectid' in rows[0])){msg('That file has no objectid column, so it was not loaded.','err');return}
  R=norm(rows); sel=R[0]?R[0].objectid:null; fixTemplates(); save(); msg('Loaded '+R.length+' records from '+esc(f.name)+'.'); render() }; fr.readAsText(f,'utf-8'); e.target.value='' };
$('b-reset').onclick=function(){ if(!dirty){msg('No draft to discard.','warn');return} try{localStorage.removeItem(KEY)}catch(e){} dirty=false; authDirty=false; R=norm(Array.isArray(PUBLISHED)?PUBLISHED:[]); A=normAuth(PUBLISHED_AUTH); sel=R[0]?R[0].objectid:null; msg('Draft discarded. Showing the published records and authority lists.'); render() };
$('t-form').onclick=function(){tab='form';render()}; $('t-grid').onclick=function(){tab='grid';render()}; $('t-auth').onclick=function(){tab='auth';render()};

$('view').addEventListener('click',function(e){
  var b;
  if((b=e.target.closest('[data-rmterm]'))){ var r=get(sel), k=b.getAttribute('data-rmterm'), ts=split(r[k]); ts.splice(+b.getAttribute('data-i'),1); r[k]=ts.join('; '); touch(r); save(); rerenderKeepFocus(); return }
  if((b=e.target.closest('[data-addauth]'))){ var type=b.getAttribute('data-addauth'), term=b.getAttribute('data-term'); if(addAuth(type,term)) msg('Added “'+esc(term)+'” to the '+AUTH_TYPES[type].label.toLowerCase()+' authority list.'+(type==='name'?' Fill in its type of entity, dates of existence and history in the Authority lists tab.':'')); rerenderKeepFocus(); return }
  if((b=e.target.closest('[data-aadd]'))){ var ty=b.getAttribute('data-aadd'), inp=document.querySelector('[data-anew="'+ty+'"]'); if(addAuth(ty,inp.value)) msg('Added “'+esc(inp.value.trim())+'”.'); rerenderKeepFocus('[data-anew="'+ty+'"]'); return }
  if((b=e.target.closest('[data-adel]'))){ var i=+b.getAttribute('data-adel'), a=A[i], n=usage(a.type,a.term);
    if(n){ msg('“'+esc(a.term)+'” is used in '+n+' record'+(n>1?'s':'')+'. Rename it to another term to merge them, or remove it from those records first.','warn'); return }
    A.splice(i,1); saveAuth(); msg('Deleted “'+esc(a.term)+'”.'); rerenderKeepFocus(); return }
  if(e.target.id==='b-adl'){ saveFile(AUTH_FILE, authCSV()); authDirty=false; save(); var iss=authIssues(); render(); msg('Downloaded <code>'+esc(AUTH_FILE)+'</code>. Copy it over <code>_data/'+esc(AUTH_FILE)+'</code> in the repository, commit and push.'+(iss.length?'<br><b>Check before publishing:</b><ul style="margin:4px 0 0">'+iss.map(function(t){return '<li>'+t+'</li>'}).join('')+'</ul>':''), iss.length?'warn':'ok'); return }
  if(e.target.id==='b-aopen'){ $('f-open').click(); return }
  var t=e.target.closest('[data-id]'); if(t){ sel=t.getAttribute('data-id'); pendingDel=false; render(); return }
  var rw=e.target.closest('[data-row]'); if(rw){ sel=rw.getAttribute('data-row'); tab='form'; render(); return }
  var id=e.target.id;
  if(id==='b-add'){ addChild(get(sel),$('addlv').value) }
  else if(id==='b-del'){ pendingDel=true; render() }
  else if(id==='b-delno'){ pendingDel=false; render() }
  else if(id==='b-delok'){ del() }
});
$('view').addEventListener('keydown',function(e){
  if(e.key!=='Enter') return;
  var el=e.target;
  if(el.hasAttribute('data-pkin')){ e.preventDefault(); addTerm(el.getAttribute('data-pkin'), el.getAttribute('data-auth'), el.value) }
  else if(el.hasAttribute('data-anew')){ e.preventDefault(); var ty=el.getAttribute('data-anew'); if(addAuth(ty,el.value)) msg('Added “'+esc(el.value.trim())+'”.'); rerenderKeepFocus('[data-anew="'+ty+'"]') }
});
$('view').addEventListener('input',function(e){ var el=e.target;
  if(el.hasAttribute('data-pkin')){
    /* choosing a suggestion from the list adds it straight away */
    if(e.inputType==='insertReplacementText' || (!e.inputType && findAuth(el.getAttribute('data-auth'),el.value))) addTerm(el.getAttribute('data-pkin'), el.getAttribute('data-auth'), el.value);
    return;
  }
  if(el.hasAttribute('data-ai')){ var a=A[+el.getAttribute('data-ai')], c=el.getAttribute('data-ac'); if(a && c!=='term'){ a[c]=el.value; saveAuth() } return }
  if(el.hasAttribute('data-k') && el.tagName!=='SELECT') onField(el);
  else if(el.hasAttribute('data-r')){ var r=R[+el.getAttribute('data-r')], k=el.getAttribute('data-c'); if(r){ if(k==='objectid'){ var old=r.objectid; r.objectid=el.value; R.forEach(function(x){ if(x!==r&&x.parentid===old) x.parentid=el.value }); if(sel===old) sel=el.value } else r[k]=el.value; save() } }
});
$('view').addEventListener('change',function(e){ var el=e.target;
  if(el.hasAttribute('data-ai')){ var i=+el.getAttribute('data-ai'), c=el.getAttribute('data-ac'); if(c==='term') renameAuth(i,el.value); else { A[i][c]=el.value; saveAuth() } return }
  if(el.hasAttribute('data-k') && el.tagName==='SELECT') onField(el);
  else if(el.id==='oid'){ renameId(sel,el.value); save(); render() }
  else if(el.hasAttribute('data-r')){ fixTemplates(); stat() }
});

load(); fixTemplates(); render();
})();
