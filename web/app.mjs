import {calendarPlan,calendarFile} from './calendar.mjs';
import {validateRows,assess,parseInventory,csv,inventoryJson,releaseStatus} from './model.mjs';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const key='coolcode:rackexpiry:inventory';let records=[],inventory=[];
$('asof').value=new Date().toISOString().slice(0,10);
function notice(t){$('notice').textContent=t;}
function download(name,type,text){const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
function scored(){return inventory.map((r,i)=>({...r,index:i,productInfo:records.find(p=>p.id===r.product),...assess(records.find(p=>p.id===r.product),r.version,$('asof').value,window.checkedAt)})).sort((a,b)=>a.rank-b.rank||(a.days??Infinity)-(b.days??Infinity));}
function datum(parent,label,value){const d=el('div');d.append(el('span',label),el('b',value));parent.append(d);}
function renderCalendar(visible) {
  const {events,review}=calendarPlan(visible);
  $('deadline-panel').hidden=!visible.length;
  $('deadline-items').replaceChildren();
  $('deadline-list').replaceChildren();
  $('deadline-review').hidden=!review.length;
  const selected=new Set(events);
  const update=()=>{
    $('deadline-count').textContent='· '+selected.size+' of '+events.length+' dates'+(review.length?' · '+review.length+' to review':'');
    $('download-calendar').disabled=!selected.size;
  };
  for (const item of events) {
    const label=el('label'),box=el('input');
    box.type='checkbox';box.checked=true;
    box.onchange=()=>{if(box.checked)selected.add(item);else selected.delete(item);update();};
    label.append(box,el('span',item.date+' · '+item.title+(item.count>1?' ('+item.count+' entries)':'')));
    $('deadline-items').append(label);
  }
  for (const entry of review) {
    $('deadline-list').append(el('li',entry.label+' · '+entry.product+' '+entry.version+' — '+entry.reason));
  }
  update();
  $('download-calendar').onclick=()=>{
    const includes=events.filter(e=>selected.has(e));
    if (includes.length) download('support-deadlines.ics','text/calendar;charset=utf-8',
      calendarFile(includes,window.checkedAt,Number($('advance').value)));
  };
}
function render(){const rows=scored();$('queue-title').textContent='Your inventory deadlines'+($('asof').value?' · '+$('asof').value:' · choose a date above');$('example').textContent=rows.length?'View your inventory ('+rows.length+')':'Try a five-system example';$('total').textContent=rows.length;for(const k of ['ended','due','unknown'])$(k).textContent=rows.filter(r=>r.tone===k).length;$('inventory').replaceChildren();const visible=rows.filter(r=>$('filter').value==='all'||r.tone===$('filter').value);$('empty').hidden=visible.length>0;$('empty').textContent=rows.length?'No systems match this filter.':'Add a system, import an inventory, or load the example stack to see your upgrade queue.';renderCalendar(visible);for(const r of visible){const article=el('article',undefined,'item'),body=el('div'),remove=el('button','×','remove');remove.setAttribute('aria-label','Remove '+r.asset+' '+r.product);remove.onclick=()=>{inventory.splice(r.index,1);render();};body.append(el('span',r.status,'badge '+r.tone),el('h3',r.asset),el('p',(r.productInfo?.name||r.product)+' · '+r.version));const data=el('div',undefined,'item-data');datum(data,'MATCHED CYCLE',r.release?.name||'Not found');datum(data,'STANDARD SUPPORT THROUGH',r.release?.eolFrom?.slice(0,10)||'Date not published');datum(data,'LATEST ON BRANCH',r.release?.latest?.name||'Unknown');datum(data,'VERSION COMPARISON',releaseStatus(r.version,r.release?.latest?.name));body.append(data);body.append(el('p','Release comparison uses the recorded catalogue, checked '+window.checkedAt.slice(0,10)+', independently of the support assessment date. A cycle such as 8.5 is not an exact installed version.','small'));if(r.release&&!r.release.eolFrom){body.append(el('p','No standard-support deadline is published. A date-free status applies only to the catalogue check date: '+window.checkedAt.slice(0,10)+'.','small'));}if(r.release?.eoesFrom){body.append(el('p','Extended support date: '+r.release.eoesFrom.slice(0,10)+' — entitlement not checked.','small'));}if(r.productInfo){const a=el('a','Source & vendor policy ↗');a.href='https://endoflife.date/'+r.product;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}article.append(body,remove);$('inventory').append(article);}}
function catalogue(){const p=records.find(p=>p.id===$('browse').value);$('cycles').replaceChildren();if(!p)return;$('catalogue-info').textContent=(p.labels.eoas||'Active support')+' and '+(p.labels.eol||'standard end of life')+' are source-defined milestones. Latest branch version is not automatically a compatible upgrade.';for(const r of p.releases){const tr=el('tr');for(const text of [r.name+(r.isLts?' · LTS':''),r.releaseDate||'Unknown',r.eoasFrom?.slice(0,10)||'Not published',r.eolFrom?.slice(0,10)||(r.isEol===true?'Ended · date unknown':'Not published'),r.latest?.name||'Unknown'])tr.append(el('td',text));$('cycles').append(tr);}}
function preview(){
  const p=records.find(p=>p.id===$('product').value);
  if(!p)return;
  const version=$('version').value.trim(),date=$('asof').value;
  const {release:r,status,tone,days}=assess(p,version,date,window.checkedAt);
  $('cycle').value=r?.name||'';
  const out=$('preview');
  out.replaceChildren(el('b',p.name+(r?' '+r.name:'')+(date?' · '+date:'')),el('strong',version?status:'Choose a release or enter your version',tone));
  $('short-result').textContent=p.name+(r?' '+r.name:'')+' · '+(version?status:'Choose a release')+' ↓';
  if(!r){
    if(version)out.append(el('p','No matching release in this catalogue. Pick a listed family or check the version with the publisher.'));
    return;
  }
  if(days!==null&&tone!=='unknown'){
    const remaining=Math.abs(days)+' day'+(Math.abs(days)===1?'':'s');
    out.append(el('p',days===0?'This is the last day of standard support.':days>0?remaining+' until standard support ends.':'Standard support ended '+remaining+' before the selected date.'));
  }
  const dates=el('div',undefined,'dates');
  datum(dates,'Standard support through',r.eolFrom?.slice(0,10)||'Date unavailable');
  datum(dates,'Active support through',r.eoasFrom?.slice(0,10)||'Date unavailable');
  datum(dates,'Latest in this family at catalogue check',r.latest?.name||'Unknown');
  out.append(dates,el('p','Active support can include general bug fixes. A publisher may limit later updates to important fixes until standard support ends.'));
  const source=el('a','Check '+p.name+' policy and sources ↗');
  source.href='https://endoflife.date/'+p.id;
  source.rel='noreferrer';out.append(source);
}
function selectProduct(id,version){
  const p=records.find(p=>p.id===id);if(!p)return;
  $('product').value=$('browse').value=id;
  $('cycle').replaceChildren(new Option('Choose a release or type below',''),...p.releases.map(r=>new Option(r.name+(r.isLts?' · LTS':''),r.name)));
  $('version').value=version||'';
  catalogue();preview();
}
function initLookup(){
  const examples=[['php','8.5'],['ubuntu','22.04'],['almalinux','10'],['mariadb','10.11'],['nodejs','18']];
  $('samples').replaceChildren(el('b','Try a version'));
  for(const [id,v] of examples){
    const p=records.find(p=>p.id===id);
    if(!p?.releases.some(r=>r.name===v))continue;
    const b=el('button',p.name+' '+v);b.type='button';b.onclick=()=>selectProduct(id,v);$('samples').append(b);
  }
  selectProduct('php','8.5');
}
$('product').onchange=()=>selectProduct($('product').value);
$('cycle').onchange=()=>{$('version').value=$('cycle').value;preview();};
$('version').oninput=preview;
$('add').onsubmit=e=>{
  e.preventDefault();
  if(!records.length){$('add-notice').textContent='Wait for the support catalogue to load.';return;}
  for(const id of ['product','version','asof'])if(!$(id).reportValidity())return;
  $('add-notice').textContent='';
  try{inventory=validateRows([...inventory,{asset:$('asset').value,product:$('product').value,version:$('version').value}]);}
  catch(error){$('add-notice').textContent=error.message;return;}
  $('filter').value='all';
  notice('Added locally. Save again if you want to retain these changes.');
  render();$('queue-title').focus();
};
function loadExample(){inventory=[{asset:'Example web server',product:'ubuntu',version:'22.04'},{asset:'Example application',product:'php',version:'8.2'},{asset:'Example database',product:'mariadb',version:'10.11'},{asset:'Example old worker',product:'nodejs',version:'18.20'},{asset:'Example unidentified appliance',product:'unknown-appliance',version:'1.0'}];$('filter').value='all';notice('Loaded five example systems.');render();$('queue-title').focus();}
$('example').onclick=()=>{if(inventory.length)$('queue-title').focus();else loadExample();};
$('replace-example').onclick=loadExample;
$('clear').onclick=()=>{inventory=[];render();notice('Temporary inventory cleared. Use Forget to remove a saved copy.');};
$('save').onclick=()=>{try{localStorage.setItem(key,JSON.stringify(inventory));$('storage').textContent='Saved on this browser. Later edits are not saved automatically.';notice('Local copy saved.');}catch{notice('Storage is unavailable. Export your inventory instead.');}};
$('forget').onclick=()=>{try{localStorage.removeItem(key);$('storage').textContent='Saved copy removed. Current inventory remains temporary.';}catch{notice('Storage is unavailable.');}};
function importText(t){try{inventory=parseInventory(t);notice('Imported locally. Nothing was uploaded.');render();}catch(e){notice(e.message);}}
$('import').onclick=()=>importText($('bulk').value);$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;if(f.size>200000)return notice('Keep imports under 200 KB.');importText(await f.text());};
$('export').onclick=()=>download('rack-expiry-'+$('asof').value+'.csv','text/csv',csv([['asset','product','version','status','matched_cycle','support_end','assessed_on','catalogue_checked_at','latest_on_branch','version_comparison'],...scored().map(r=>[r.asset,r.product,r.version,r.status,r.release?.name,r.release?.eolFrom,$('asof').value,window.checkedAt,r.release?.latest?.name,releaseStatus(r.version,r.release?.latest?.name)])]));
$('export-json').onclick=()=>download('rack-expiry-inventory.json','application/json',inventoryJson(inventory));
$('filter').onchange=render;$('asof').oninput=()=>{preview();render();};$('browse').onchange=catalogue;
try{const data=await fetch('./data/current.json').then(r=>{if(!r.ok)throw Error();return r.json();});records=data.records;window.checkedAt=data.checked_at;for(const id of ['product','browse'])for(const r of records){const option=el('option',r.name);option.value=r.id;$(id).append(option);}initLookup();const age=Math.floor((Date.now()-Date.parse(data.checked_at))/86400000);$('freshness').textContent=records.length+' products · checked '+data.checked_at.slice(0,10)+(age>10?' · Catalogue is stale; verify with the source.':' · updated weekly');try{const saved=localStorage.getItem(key);if(saved){inventory=parseInventory(saved);$('storage').textContent='Restored your saved local inventory. Edits are not saved automatically.';}}catch{notice('Saved inventory could not be restored.');}render();$('example').disabled=false;$('replace-example').disabled=false;catalogue();const history=await fetch('./data/history.json').then(r=>r.json());for(const h of history.slice(-8).reverse()){const li=el('li'),a=el('a',h.captured_at.slice(0,10)+' · '+(h.initial?'initial baseline':h.changed+' products changed'));a.href='./'+h.file;li.append(a);$('history').append(li);}}catch{$('freshness').textContent='Support catalogue unavailable. Try reloading; inventory is still private.';notice('Could not load the saved support catalogue.');}
