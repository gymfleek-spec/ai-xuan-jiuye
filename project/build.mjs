import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { EXAMPLE, makeBook, bookPreviews } from './scroll/book.mjs';
import { getBirthDateError } from './content.js';
import { growthConnections, growthRoute, WAITLIST_ROUTE, EVENTS_ROUTE } from './growth-config.mjs';
const root=fileURLToPath(new URL('./',import.meta.url)), src=join(root,'scroll');
const output=join(root,'public-preview'), single=join(root,'玄與九爺-港島夜話.html');
const read=(...path)=>readFileSync(join(...path),'utf8');
const {version}=JSON.parse(read(root,'package.json'));
const waitlist= growthRoute(process.env.WAITLIST_ENDPOINT, WAITLIST_ROUTE), events= growthRoute(process.env.EVENTS_ENDPOINT, EVENTS_ROUTE);
const bindEndpoint=(page,waitlist='',events='')=>page.replace('@@WAITLIST_ENDPOINT@@',esc(waitlist)).replace('@@EVENTS_ENDPOINT@@',esc(events));
const out=(path,data)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,data);};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sha=data=>createHash('sha256').update(data).digest('hex');
const engine=read(root,'vendor/iztro-v2.6.5.min.js'), notices=read(root,'vendor/THIRD_PARTY_NOTICES.txt'), box={self:{}};
assert.equal(sha(engine),'6d7993c30d76b4720ccd6c981893738e1c5d3d8c925115ea910c1a161c41882b');
runInNewContext(engine,box);
const book=makeBook(EXAMPLE,box.self.iztro,{asOf:'2026-11-21'}), exampleTopic='官祿';
const bind=(key,value,tag='p')=>'<'+tag+' data-field="'+key+'"'+(value?'':' hidden')+'>'+esc(value)+'</'+tag+'>';
const paragraphs=lines=>lines.map(v=>'<p>'+esc(v)+'</p>').join('');
const chapters=bookPreviews(book,exampleTopic).map(c=>'<section class="chapter-preview"><h3>'+esc(c.title)+'</h3>'+paragraphs(c.lines)+'</section>').join('\n');
const icon = 'data:image/svg+xml,' + encodeURIComponent(read(root,'assets/favicon.svg').trim());
const badge = read(root,'assets/brand-mark.svg').trim()
  .replace(' xmlns="http://www.w3.org/2000/svg"', '')
  .replace(/role="img" aria-label="[^"]+"/, 'aria-hidden="true" focusable="false"');
function branded(template) {
  return read(src, template).replace('@@ICON@@',icon)
    .replace(/@@(COVER|RESULT|ERROR)_MARK@@/g, (_,slot)=>{
      const size = slot==='ERROR' ? 44 : 26;
      return badge.replaceAll('xj-gold','xj-gold-'+slot.toLowerCase())
        .replace('<svg ', '<svg class="brand-mark" width="'+size+'" height="'+size+'" ');
    });
}
let html=branded('page.html').replaceAll('@@VERSION@@',version).replace('@@ELEMENT@@',esc(book.element)).replace('@@CHAPTERS@@',()=>chapters);
const withoutModules=s=>s.replace(/^import [^\n]+;\n/gm,'').replace(/^export \{[^\n]+ from [^\n]+;\n/gm,'').replace(/^export /gm,'');
const app="(()=>{\n'use strict';\n"+getBirthDateError.toString()+'\n'+['scroll/empathy-copy.mjs','scroll/chart.mjs','scroll/book.mjs','motion/motion.mjs','scroll/rpg-dialogue.mjs','ziwei.js','growth-config.mjs','scroll/analytics.mjs','scroll/share-art.mjs','shareCard.js','scroll/waitlist.mjs','scroll/result.mjs','scroll/reader.mjs'].map(f=>withoutModules(read(root,f))).join('\n')+'\n})();';
assert.doesNotMatch(app,/^import |^export |<\/script/mi);assert.doesNotMatch(engine,/<\/script/i);
const css=['style.css','visit.css','growth.css'].map(name=>read(src,name)).join('\n');
const common="; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'";
const hashSrc=s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'";
const policy=(offline)=>"default-src 'none'; script-src "+(offline?[hashSrc(engine),hashSrc(app)].join(' '):"'self'")+"; style-src "+(offline?hashSrc(css):"'self'")+"; img-src "+(offline?"data:":"'self' data:")+"; media-src "+(offline?"data:":"'self'")+"; connect-src "+growthConnections(offline ? [] : [waitlist,events])+common;
let inline=bindEndpoint(html).replace('@@POLICY@@',policy(true)).replace('<head>',()=>'<head>\n<!-- '+notices.replaceAll('-->','-- >')+' -->').replace('@@STYLE@@',()=>'<style>'+css+'</style>').replace('@@SCRIPTS@@',()=>'<script>'+engine+'</script><script>'+app+'</script>');
const files=new Map([['reading.css',css],['reading.js',app],['iztro-2.6.5.js',engine],['THIRD_PARTY_NOTICES.txt',notices]]);
let pub=bindEndpoint(html,waitlist,events).replace('@@POLICY@@',policy(false)).replace('@@STYLE@@','<link rel="stylesheet" href="reading.css?v='+sha(css).slice(0,9)+'">').replace('@@SCRIPTS@@','<script defer src="iztro-2.6.5.js"></script><script defer src="reading.js?v='+sha(app).slice(0,9)+'"></script>');
const media={TEA_DOOR_VIDEO:['cover-tea-fan-loop.mp4','video/mp4'],TEA_ENTRY_VIDEO:['entry-push-tea.mp4','video/mp4'],TEA_SEAT_LOOP_VIDEO:['seat-watching-loop.mp4','video/mp4'],TEA_RITUAL_VIDEO:['tea-ritual-spell.mp4','video/mp4'],TEA_DOOR:['cover-tea-fan-poster.jpg','image/jpeg'],TEA_SEAT:['seat-push-tea-end.jpg','image/jpeg'],RESULT_SEAT:['seat-hd.webp','image/webp'],DESK:['brass-hd.webp','image/webp'],SHARE_PORTRAIT:['jiuye-hd.webp','image/webp'],BOOK_ART:['cover-tea-fan-poster.jpg','image/jpeg']};
for(const [key,[name,mime]] of Object.entries(media)){
  const path='assets/'+name, bytes=readFileSync(join(root,path)), marker='@@'+key+'@@';
  assert.ok(html.includes(marker)); files.set(path,bytes);
  pub=pub.replaceAll(marker,path+'?v='+sha(bytes).slice(0,9));
  inline=inline.replaceAll(marker,()=> 'data:'+mime+';base64,'+bytes.toString('base64'));
}
const notFoundCss='*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:#0d1211;color:#f3eee4;font:16px/1.75 "PingFang HK","Noto Sans TC","Microsoft JhengHei",sans-serif;display:grid;place-items:center}main.not-found{width:min(92vw,420px);padding:32px 24px;text-align:center;border:1px solid rgba(214,178,100,.42);border-radius:12px;background:radial-gradient(ellipse at top,#17261f,#0d1211 72%);box-shadow:0 18px 48px rgba(0,0,0,.65)}.eyebrow{margin:0;font-size:12px;letter-spacing:.18em;color:#e6c98e}h1{margin:10px 0 12px;font:700 clamp(18px,5.6vw,22px)/1.4 "Songti TC","Noto Serif TC",Georgia,serif;color:#fcf3dd}.lead{margin:0 0 22px;font-size:14.5px;color:#d6ccb8}.home-link{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;border:1px solid rgba(244,223,158,.78);background:linear-gradient(180deg,#ecd093,#d4b064);color:#211c12;font-weight:700;text-decoration:none;letter-spacing:.08em}.home-link:focus-visible{outline:3px solid #f4df9e;outline-offset:3px}';
const notFoundPolicy="default-src 'none'; style-src "+hashSrc(notFoundCss)+common;
const notFoundPage=branded('404.html').replaceAll('@@VERSION@@',version).replace('@@POLICY@@',notFoundPolicy).replace('@@STYLE@@',()=>'<style>'+notFoundCss+'</style>');
files.set('index.html',pub);
files.set('404.html',notFoundPage);
for(const page of [pub,inline,notFoundPage])assert.doesNotMatch(page,/@@[A-Z_]+@@|韓國範山|HK\$248/);
assert.doesNotMatch(inline,/<script[^>]+src=|(?:src|href)="(?:art\/|reading\.|iztro-)/i);
rmSync(output,{recursive:true,force:true});
for(const [name,value] of files) out(join(output,name),value);
const disk=readdirSync(output,{recursive:true,withFileTypes:true}).filter(x=>x.isFile()).map(e=>join(e.parentPath,e.name).slice(output.length+1)).sort();
assert.deepEqual(disk,[...files.keys()].sort(),'unexpected file in publish directory');
const info={version,artwork:new Set(Object.values(media).map(([file])=>file)).size,views:5,bytes:[...files.values()].reduce((n,s)=>n+Buffer.byteLength(s),0),files:Object.fromEntries([...files].map(([p,v])=>[p,sha(v)])),portable_sha256:sha(inline)};
out(single,inline);
out(join(root,'index.html'),inline);out(join(root,'release-manifest.json'),JSON.stringify(info,null,2)+'\n');
console.log(JSON.stringify({version:info.version,mode:'release',files:files.size,publicBytes:info.bytes,singleFileBytes:Buffer.byteLength(inline),portable_sha256:info.portable_sha256}));
