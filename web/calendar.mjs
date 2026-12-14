import {day} from './model.mjs';

// Only the source's public standard milestone is eligible. No inference
// from maintenance flags, app versions, paid coverage or backport policies.
export function calendarPlan(rows) {
  const entries = new Map(), review = [];
  for (const row of rows) {
    const product = row.productInfo, release = row.release;
    const date = release?.eolFrom, milestone = product?.labels?.eol;
    let reason;
    if (!product || !release) reason = 'No matching release';
    else if (day(date) === null) reason = 'No exact support date';
    else if (row.tone === 'unknown') reason = row.status;
    else if (!/^(?:security support|maintenance & security support|maintenance support|debian lts|community support|support status|supported)$/i.test(milestone))
      reason = 'Check the vendor coverage terms';
    if (reason) {
      review.push({label:row.asset, version:row.version, product:product?.name || row.product, reason});
      continue;
    }
    const key = product.id + '-' + encodeURIComponent(release.name);
    if (!entries.has(key)) entries.set(key, {
      key, date, title:product.name+' '+release.name, milestone,
      source:'https://endoflife.date/'+product.id, count:0,
    });
    entries.get(key).count++;
  }
  return {events:[...entries.values()].sort((a,b)=>a.date.localeCompare(b.date)), review};
}

function escapeText(text) {
  return text.replaceAll('\\','\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
}

// RFC 5545 folds at 75 bytes. Count the continuation space too.
function fold(text) {
  const utf8 = new TextEncoder();
  let result='', width=0;
  for (const char of text) {
    const size = utf8.encode(char).length;
    if (width+size>75) {result+='\r\n ';width=1;}
    result+=char;
    width+=size;
  }
  return result;
}

export function calendarFile(events, checkedAt, advance=0, now=new Date()) {
  if (!Number.isInteger(advance) || advance < 0 || advance > 365) throw Error('Invalid reminder');
  const iso=now.toISOString(), today=iso.slice(0,10);
  const stamp=iso.slice(0,19).replace(/[-:]/g,'')+'Z';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CoolCode.ca//Rack Expiry//EN','CALSCALE:GREGORIAN'];
  for (const e of events) {
    const summary = escapeText(e.title+' · Last day of '+e.milestone);
    const source = escapeText('Upstream schedule only. Verify your distribution and contract.\nSource: '+e.source+
      '\nCatalogue checked: '+checkedAt+'\nExported: '+today+' UTC');
    lines.push('BEGIN:VEVENT','UID:rackexpiry-'+e.key+'@coolcode.ca','DTSTAMP:'+stamp,
      'DTSTART;VALUE=DATE:'+e.date.replaceAll('-',''),'TRANSP:TRANSPARENT',
      'SUMMARY:'+summary,'DESCRIPTION:'+source,'URL:'+e.source);
    if (advance && day(e.date)-advance>day(today)) {
      lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-P'+advance+'D','DESCRIPTION:'+summary,'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
}
