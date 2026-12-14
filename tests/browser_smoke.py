from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import os,tempfile,shutil,threading,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with tempfile.TemporaryDirectory() as d:
 shutil.copytree(ROOT/'dist',Path(d)/'rackexpiry')
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=d));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"));page=browser.new_page(viewport={'width':1440,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/rackexpiry/');page.wait_for_function("document.querySelector('#product').options.length > 10")
   page.set_viewport_size({'width':390,'height':844});assert page.locator('#example').bounding_box()['y']<600
   page.set_viewport_size({'width':320,'height':800})
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
   assert 'PHP 8.5' in page.locator('#preview').inner_text()
   page.get_by_role('button',name='Ubuntu 22.04').click()
   assert page.locator('#browse').input_value()=='ubuntu'
   assert '22.04' in page.locator('#short-result').inner_text()
   page.locator('#product').select_option('php')
   page.locator('#cycle').select_option('8.5')
   assert page.locator('#version').input_value()=='8.5'
   page.locator('#version').fill('8.5.1')
   assert page.locator('#cycle').input_value()=='8.5'
   page.locator('#asof').fill('2040-01-01')
   assert 'Support ended' in page.locator('#preview').inner_text()
   page.locator('#version').fill('unknown')
   assert 'No matching release' in page.locator('#preview').inner_text()
   assert page.locator('#total').inner_text()=='0'
   page.locator('#example').click();assert page.locator('#total').inner_text()=='5'
   assert page.locator('#queue-title').evaluate('node => node === document.activeElement')
   page.locator('#deadline-panel summary').click()
   assert 'unknown-appliance' in page.locator('#deadline-list').inner_text()
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
   checks=page.locator('#deadline-items input')
   assert checks.count()>=2
   checks.first.uncheck()
   page.locator('#advance').select_option('7')
   with page.expect_download() as calendar:page.locator('#download-calendar').click()
   content=Path(calendar.value.path()).read_text()
   assert content.count('BEGIN:VEVENT')==checks.count()-1
   assert 'Example' not in content and 'unknown-appliance' not in content
   assert 'URL:https://endoflife.date/' in content
   page.locator('#filter').select_option('unknown')
   assert page.locator('#download-calendar').is_disabled()
   page.locator('#filter').select_option('all')
   page.set_viewport_size({'width':1440,'height':1000})
   page.locator('#asset').fill('<img src=x onerror=alert(1)>');page.locator('#product').select_option('php');page.locator('#version').fill('8.5');page.locator('#add button').click();assert page.locator('.item').count()==6;assert page.locator('img').count()==0
   page.locator('#asset').fill('@rack, \"one\"');page.locator('#add button').click();assert page.locator('#total').inner_text()=='7'
   page.locator('#save').click();page.reload();page.wait_for_function("document.querySelector('#total').textContent === '7'")
   page.locator('#example').click();assert page.locator('#total').inner_text()=='7'
   with page.expect_download() as download:page.locator('#export').click()
   assert download.value.suggested_filename.endswith('.csv')
   with page.expect_download() as backup:page.locator('#export-json').click()
   assert backup.value.suggested_filename.endswith('.json');payload=Path(backup.value.path()).read_text();assert any(r['asset']=='@rack, \"one\"' for r in json.loads(payload))
   page.locator('#clear').click();page.locator('.editor summary').click();page.locator('#bulk').fill(payload);page.locator('#import').click();assert page.locator('#total').inner_text()=='7'
   page.locator('#asof').fill('2040-01-01');page.locator('#asset').fill('Date-free branch');page.locator('#product').select_option('proxmox-ve');page.locator('#version').fill('9');page.locator('#add button').click();assert 'Support status unknown at assessment date' in page.locator('#inventory').inner_text()
   page.wait_for_function("document.querySelectorAll('#release-rows tr').length >= 6")
   release_input=page.locator('#release-rows input').first
   zero='.'.join('0' for _ in page.locator('#release-rows tr').first.locator('td').nth(1).inner_text().lstrip('v').split('.'))
   release_input.fill(zero)
   assert 'Newer recorded release available' in page.locator('#release-rows tr').first.inner_text()
   page.locator('#release-save').click();page.reload();page.wait_for_function("document.querySelectorAll('#release-rows input').length >= 6")
   assert page.locator('#release-rows input').first.input_value()==zero
   with page.expect_download() as release_export:page.locator('#release-export').click()
   assert 'release-watch' in release_export.value.suggested_filename
   assert page.request.get(f'http://127.0.0.1:{server.server_port}/rackexpiry/releases.xml').ok
   page.locator('#release-forget').click()
   (ROOT/'browser-checks').mkdir(exist_ok=True);page.screenshot(path=str(ROOT/'browser-checks/desktop.png'),full_page=True)
   page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');page.screenshot(path=str(ROOT/'browser-checks/mobile.png'),full_page=True)
   page.locator('#clear').click();assert page.locator('#total').inner_text()=='0';page.locator('#forget').click();assert not errors,errors;browser.close()
 finally:server.shutdown()
