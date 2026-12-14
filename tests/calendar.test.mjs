import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calendarFile, calendarPlan} from '../web/calendar.mjs';

const php={asset:'sensitive-name', version:'8.5.1', productInfo:{name:'PHP',id:'php',labels:{eol:'Security Support'}}, release:{name:'8.5',eolFrom:'2029-12-31'}};
test('the calendar includes each selected upstream cycle once and omits private details',()=>{
  const {events,review}=calendarPlan([php,{...php,version:'8.5.2'},{...php,release:null},
    {...php,release:{name:'8.6',eolFrom:'2027-02-31'}},
    {...php,tone:'unknown',status:'Not released at assessment date'},
    {...php,productInfo:{...php.productInfo,labels:{eol:'Extended Support'}}}]);
  assert.equal(review.length,4);
  assert.equal(events.length,1);
  assert.equal(events[0].count,2);
  const ics=calendarFile(events,'2026-12-13',30,new Date('2026-12-14T15:20:00Z'));
  assert.match(ics,/DTSTART;VALUE=DATE:20291231\r\n/);
  assert.match(ics,/DTSTAMP:20261214T152000Z/);
  assert.match(ics,/URL:https:\/\/endoflife.date\/php/);
  assert.match(ics,/TRIGGER:-P30D/);
  assert.doesNotMatch(ics,/sensitive-name|8\.5\.[12]/);
  assert.doesNotMatch(calendarFile(events,'2026-12-13',30,new Date('2029-12-15T12:00:00Z')),/VALARM/);
});
test('calendar text escapes and folds Unicode, no default reminders',()=>{
  const {events}=calendarPlan([{...php,productInfo:{...php.productInfo,name:'À'.repeat(79)+'\r\nX,;'}}]);
  const file=calendarFile(events,'2026-08-11');
  assert.doesNotMatch(file,/\r\nX|VALARM/);
  assert.ok(file.replaceAll('\r\n ','').includes('À'.repeat(79)+'\\nX\\,\\;'));
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
});
