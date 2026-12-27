const {chromium}=require('/home/claude/ko-design-md/node_modules/playwright')
const http=require('http'),fs=require('fs'),path=require('path')
const tag=process.argv[2]
const W=['.btn-brand','.btn-danger','.toast .ic','.dlg-btn.primary','.tt.brand','.bottom-info .bi-cta','.bubble.me','.pstep .node.done','.pstep .node.active','.phone .bottom-cta']
const root='/home/claude/ko-design-md/public'
const T={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'}
const s=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))})
s.listen(0,async()=>{
 const b=await chromium.launch();let bad=0
 for(const theme of ['light','dark'])for(const w of [375,768,976,1440]){
  const p=await b.newPage({viewport:{width:w,height:900},reducedMotion:'reduce'})
  await p.goto(`http://localhost:${s.address().port}/preview/toss/preview.html`,{waitUntil:'load'})
  await p.evaluate(t=>document.documentElement.setAttribute('data-theme',t),theme)
  await p.waitForTimeout(500)
  const res=await p.evaluate(W=>{const cv=document.createElement('canvas');cv.width=cv.height=1;const x=cv.getContext('2d',{willReadFrequently:true})
   const rgb=c=>{x.clearRect(0,0,1,1);x.fillStyle=c;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data].slice(0,3).join(',')}
   const o={};for(const q of [...W,'.chip.active','.chip.active .x']){const els=[...document.querySelectorAll(q)];const inner=els.flatMap(e=>[e,...e.querySelectorAll('*')].map(n=>rgb(getComputedStyle(n).color)));o[q]={n:els.length,fg:[...new Set(inner)].join(' '),bg:[...new Set(els.map(e=>rgb(getComputedStyle(e).backgroundColor)))].join(' ')}}
   const all=[...document.querySelectorAll('body *')].map(n=>{const c=getComputedStyle(n);return n.tagName+'|'+rgb(c.color)+'|'+rgb(c.backgroundColor)+'|'+rgb(c.borderTopColor)+'|'+rgb(c.fill)+'|'+rgb(c.stroke)})
   return {o,all}},W)
  for(const [q,v] of Object.entries(res.o)){const ok=W.includes(q)?(v.n>0&&v.fg==='255,255,255'):(theme==='light'?v.fg==='255,255,255':v.fg!=='255,255,255');if(!ok)bad++;if(w===375)console.log(theme,q,JSON.stringify(v),ok?'PASS':'FAIL')}
  fs.writeFileSync(`/tmp/w/${tag}-${theme}-${w}.json`,JSON.stringify(res.all))
  if(w===375||w===1440)await p.screenshot({path:`/tmp/w/shots/${tag}-${theme}-${w}.png`,fullPage:true})
  await p.close()}
 console.log('FAILS',bad);await b.close();s.close()})
