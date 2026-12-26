# PROTOTYPE: 버리는 시연. 빈 자리를 승인한 화풍으로 채운다. 저장소 어디서든 python 으로 돌린다.
import re,glob,os,colorsys,shutil
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')).replace('\\','/')+'/'
D=R+'prototype/standin-art/'
os.makedirs(D+'src/flowg',exist_ok=True)
def green(m):
    h=m.group(1); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    H,L,S=colorsys.rgb_to_hls(r,g,b)
    if S>.15 and .53<H<.72: r,g,b=colorsys.hls_to_rgb(.435,L*(.82 if L<.75 else 1),S*.85)
    return '#%02x%02x%02x'%tuple(round(v*255) for v in (r,g,b))
for f in glob.glob(D+'src/flow/*.svg'):
    open(D+'src/flowg/'+os.path.basename(f),'w',encoding='utf8').write(re.sub(r'#([0-9a-fA-F]{6})\b',green,open(f,encoding='utf8').read()))
for s in ('banksalad','nol'):
    h=open(R+f'public/preview/{s}/preview.html',encoding='utf8').read()
    h=h.replace('</body>',f'<script>window.DEMO="{s}"</script><script src="/demo.js"></script></body>')
    os.makedirs(D+'preview/'+s,exist_ok=True); open(D+f'preview/{s}/preview.html','w',encoding='utf8').write(h)
import json
art={f.replace('\\','/').split('/src/')[1][:-4]:open(f,encoding='utf8').read() for f in glob.glob(D+'src/*/*.svg') if '/flow/' not in f.replace('\\','/')}
open(D+'art.js','w',encoding='utf8').write('window.ART='+json.dumps(art,ensure_ascii=False).replace('</','<\\/'))
for s in ('banksalad','nol'):
    p=D+f'preview/{s}/preview.html'; h=open(p,encoding='utf8').read().replace('<script src="/demo.js">','<script src="/art.js"></script><script src="/demo.js">'); open(p,'w',encoding='utf8').write(h)
