"""真實操作測試：python test_game.py [測試名…]；冇寫就全部同時跑。用已安裝嘅 Chrome（無頭、獨立設定檔）"""
import os,sys,json,subprocess
from playwright.sync_api import sync_playwright
U='file:///'+os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','車廂追逐戰_單檔版.html')).replace('\\','/')
def page(p,q,size=(390,844),touch=False):
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']); c=b.new_context(viewport=dict(width=size[0],height=size[1]),has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1); g=c.new_page(); g.errs=[]
    g.on('console',lambda m:g.errs.append(m.text) if m.type in('error','warning') and 'GPU stall' not in m.text else None); g.on('pageerror',lambda e:g.errs.append(str(e))); g.goto(U+'?'+q); g.wait_for_function('window.__G&&__G.ready',timeout=30000); return b,g
def ok(c,m): 
    if not c: raise AssertionError(m)
st=lambda g,k:g.evaluate(f'__G.S.{k}')
def bots(p):            # 自動駕駛：多個種子都要零碰撞過到關（證明每局都有得避）
    b,g=page(p,'step=1&bot=1&seed=1'); out=[]
    r=g.evaluate('''()=>{const o=[];const R=__G.R.render;__G.R.render=()=>{};for(let s=1;s<=14;s++){__G.go();__G.S.lvl.r=(()=>{let a=s*7919;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();document.querySelector('#skip').click();let n=0;while(__G.S.mode!=='end'&&n++<900)__G.step(.1);o.push([s,__G.S.mode,+__G.S.t.toFixed(1),__G.S.hits,__G.S.score,__G.S.fin&&__G.S.fin.kind,JSON.stringify(__G.S.ev.filter(e=>e.e==='hit'))])}__G.R.render=R;return o}''')
    for x in r: print('   種子',x)
    ok(all(x[1]=='end' and x[3]==0 for x in r),'自動駕駛有碰撞或者未完成'); ok(not g.errs,g.errs); b.close()
def keyboard(p):
    b,g=page(p,'step=1&seed=5',(1280,720)); K=g.keyboard; s=lambda t:g.evaluate(f'__G.step({t})')
    ok(st(g,'mode')=='title','開頭'); K.press('Enter'); ok(st(g,'mode')=='intro','Enter 開始'); s(3); ok(g.is_visible('#tap'),'嘟掣'); g.click('#tap'); s(.1); ok(st(g,'intro.ph')==1,'拍卡'); s(3.6); ok(st(g,'mode')=='run','入車廂')
    K.press('ArrowLeft'); s(.4); ok(st(g,'lane')==0 and st(g,'x')<-.85,'左線'); K.press('ArrowLeft'); s(.1); ok(st(g,'lane')==0,'唔會出界'); K.press('d'); s(.3); K.press('ArrowRight'); s(.3); ok(st(g,'lane')==2,'右線'); K.press('ArrowUp'); s(.25); ok(st(g,'y')>.6,'跳'); K.press('ArrowDown'); s(.2); ok(st(g,'act')=='slide' and st(g,'y')==0,'空中撳落變滑低'); s(.9); ok(st(g,'act') in('run','stun'),'滑完起身')
    K.press('p'); ok(g.evaluate('__G.paused') and g.is_visible('#pause'),'暫停'); t=st(g,'t'); s(1); ok(st(g,'t')==t,'暫停唔郁'); g.click('#resume'); s(.2); ok(st(g,'t')>t,'繼續'); K.press('m'); ok(g.evaluate('localStorage.mtrrun_mute')=='1','靜音'); K.press('m'); g.click('#bP'); g.click('#home'); ok(st(g,'mode')=='title','返開頭'); ok(not g.errs,g.errs); b.close()
def touch(p):
    b,g=page(p,'step=1&seed=5',(390,844),True); c=g.context.new_cdp_session(g); s=lambda t:g.evaluate(f'__G.step({t})')
    def sw(dx,dy):
        c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=195,y=560)])); [c.send('Input.dispatchTouchEvent',dict(type='touchMove',touchPoints=[dict(x=195+dx*i/4,y=560+dy*i/4)])) for i in(1,2,3,4)]; c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    g.tap('#go'); s(.3); g.tap('#skip'); s(.2); ok(st(g,'mode')=='run','跳過開場'); sw(-90,5); s(.3); ok(st(g,'lane')==0,'掃左'); sw(90,0); s(.3); ok(st(g,'lane')==1,'掃右'); sw(0,-90); s(.2); ok(st(g,'act')=='air','掃上'); s(.8); sw(4,90); s(.15); ok(st(g,'act')=='slide','掃落')
    for z in((360,640),(390,844),(768,1024)):
        g.set_viewport_size(dict(width=z[0],height=z[1])); g.wait_for_timeout(250); s(.05); o=g.evaluate('[...document.querySelectorAll("#hud button,#row,#sb")].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.right,r.width,r.height,innerWidth]})'); ok(all(q[0]>=0 and q[1]<=q[4]+1 for q in o) and all(q[2]>=40 for q in o[-1:]+o[:1]),(z,o))
    ok(not g.errs,g.errs); b.close()
def crashes(p):         # 六種障礙逐種撞，睇反應同起身
    b,g=page(p,'step=1&seed=5'); s=lambda t:g.evaluate(f'__G.step({t})')
    for k in('pole','trolley','lowbar','bag','wet','steam'):
        g.evaluate('__G.go();document.querySelector("#skip").click()'); g.evaluate('''k=>{const L=__G.S.lvl;L.rows.length=0;L.items.length=0;L.crates.length=0;__G.S.spawned=0;const o=L.next.bind(L);L.n=9;L.next=()=>{const r=o();r.lanes=r.n===9?[null,k,null]:[null,null,null];L.items.length=0;L.crates.length=0;return r}}''',k); gap=st(g,'gap'); n=0
        while not st(g,'hits') and n<200: s(.05); n+=1
        ok(st(g,'hits')==1 and st(g,'ev')[0]['k']==k,'撞 '+k); heavy=k in('pole','trolley','lowbar'); ok(bool(st(g,'stun'))==heavy,'反應 '+k); s(1); a1=g.evaluate('__G.dad.name'); s(2.2); ok(not st(g,'stun') and st(g,'v')>5 and st(g,'hits')==1,'起身再跑 '+k+str(g.evaluate('[__G.S.v,__G.S.hits,__G.S.lane]'))); ok(st(g,'gap')>gap,'Quinney 走遠'); print('  ',k,'→',a1,'→',g.evaluate('__G.dad.name'))
    ok(not g.errs,g.errs); b.close()
def ends(p):            # 兩個結局、木箱兩種道具、再玩
    b,g=page(p,'step=1&seed=8&bot=1'); s=lambda t:g.evaluate(f'__G.step({t})')
    for kind,t,gap in(('arrive',59.5,9),('catch',46,2.8)):
        g.evaluate('__G.go();document.querySelector("#skip").click()'); s(1); g.evaluate(f'__G.S.t={t};__G.S.gap={gap}'); n=0
        while st(g,'mode')!='end' and n<150: s(.1); n+=1
        ok(st(g,'fin.kind')==kind,(kind,st(g,'fin'))); s(2.6); ok(g.is_visible('#end') and g.evaluate('__G.quin.duck.visible'),'結尾同鴨仔'); ok(g.evaluate('__G.quin.name')=='Win','Quinney 擺甫士'); print('  ',kind,g.inner_text('#eT'),g.evaluate('__G.dad.name')); g.wait_for_timeout(900); g.screenshot(path=os.environ.get('SHOT','.')+f'/end_{kind}.png') if os.environ.get('SHOT') else 0
    g.click('#again'); s(.2); ok(st(g,'mode')=='intro' and not g.is_visible('#end') and st(g,'score')==0,'再玩'); g.click('#skip'); pw=set(); n=0
    while len(pw)<2 and n<500: s(.1); n+=1; pw|={e['pow'] for e in st(g,'ev') if e['e']=='crate'}
    ok(pw=={'bolt','magnet'},'兩種道具'); ok(not g.errs,g.errs); b.close()
def anims(p):           # 引擎入面逐個動作郁一次，核實骨同表情有變
    b,g=page(p,'step=1'); r=g.evaluate('''()=>{const o={};for(const k of ['dad','quin']){const a=__G[k];o[k]={};for(const n in a.acts){a.play(n,{fade:0,restart:true});const f=new Set();let mv=0;const H=a.bones['hips'],p0=[];for(let i=0;i<24;i++){a.tick(a.acts[n].getClip().duration/24.01);let s='';for(const b in a.bones){const q=a.bones[b];if(b.startsWith('face_')){if(q.scale.x>.5)s+=b.slice(5)}else{if(i===0)p0.push(q.quaternion.clone());}}let j=0;for(const b in a.bones)if(!b.startsWith('face_')){mv=Math.max(mv,a.bones[b].quaternion.angleTo(p0[j++]))}f.add(s||'平時')}o[k][n]=[+mv.toFixed(2),[...f]]}}return o}''')
    for k in r:
        print('  ',k,len(r[k]),'個動作'); 
        for n,v in r[k].items(): print('     ',n,v); ok(v[0]>.05,(k,n,'冇郁'))
        ok(all(len([f for f in v[1] if f.count('_')==0])>0 for v in r[k].values()),'表情')
    ok(not g.errs,g.errs); b.close()
def sounds(p):          # 錄音全部解到碼、逐個播得出聲、開場真係有廣播同嘟聲
    b,g=page(p,'seed=5'); g.mouse.click(5,400); g.wait_for_function('__G.AU.ready()',timeout=15000)
    r=g.evaluate('''async()=>{const st=__G.AU.stream(),ac=new AudioContext(),an=ac.createAnalyser();ac.createMediaStreamSource(st).connect(an);an.fftSize=2048;const a=new Float32Array(2048),o={};__G.AU.setRumble(0);await new Promise(k=>setTimeout(k,1500));for(const n of ['step','beep','gate','warn','chime','gap','door','jump','land','slide','lane','whoosh','item','duck','crate','power','clang','crash','bump_bag','bump_wet','bump_steam','dizzy','giggle','go','ui','win','star']){__G.AU.play(n);let m=0;for(let i=0;i<14;i++){await new Promise(k=>setTimeout(k,25));an.getFloatTimeDomainData(a);for(const v of a)m=Math.max(m,Math.abs(v))}o[n]=+m.toFixed(3)}return o}'''); print('  ',r); ok(all(v>.03 for v in r.values()),{k:v for k,v in r.items() if v<=.03})
    ok(not g.errs,g.errs); b.close()
def announce(p):        # 搞笑報站：成局排程、字幕、撞柱插播、到站結局
    b,g=page(p,'step=1&seed=8&bot=1',(360,640)); g.mouse.click(5,400); g.wait_for_function('__G.AU.ready()',timeout=15000); s=lambda t:g.evaluate(f'__G.step({t})'); g.evaluate('__G.go();document.querySelector("#skip").click()'); seen=set(); n=0
    while st(g,'mode')=='run' and n<160 and st(g,'t')<48:
        s(.4); n+=1
        if g.is_visible('#pa'):
            x=g.inner_text('#pa'); w=g.evaluate('(()=>{const r=document.querySelector("#pa").getBoundingClientRect();return [r.left,r.right,innerWidth]})()'); ok(w[0]>=0 and w[1]<=w[2],(x,w)); seen.add(x)
        if st(g,'fin'): break
    print('  ',st(g,'pas'),seen); ok(len(st(g,'pas'))>=3,'播咗幾多段')
    g.evaluate('__G.go();document.querySelector("#skip").click();__G.setBot(false);__G.S.lvl.rows.length=0;__G.S.lvl.n=9;__G.S.spawned=0;(()=>{const L=__G.S.lvl,o=L.next.bind(L);L.next=()=>{const r=o();r.lanes=r.n===9?[null,"pole",null]:[null,null,null];return r}})()'); n=0
    while not st(g,'stun') and n<200: s(.05); n+=1
    s(1); ok(st(g,'pas')==['pole'] and '扶手' in g.inner_text('#pa'),st(g,'pas')); s(1.5); g.evaluate('__G.S.t=59.9;__G.S.gap=9'); n=0
    while st(g,'mode')!='end' and n<100: s(.1); n+=1
    s(1); g.wait_for_timeout(2800); s(.2); ok(st(g,'pas')[-1]=='end' and g.is_visible('#pa'),st(g,'pas')); g.wait_for_timeout(600)
    if os.environ.get('SHOT'): g.screenshot(path=os.environ['SHOT']+'/pa_end.png')
    ok(not g.errs,g.errs); b.close()
ALL=dict(announce=announce,sounds=sounds,bots=bots,keyboard=keyboard,touch=touch,crashes=crashes,ends=ends,anims=anims)
if __name__=='__main__':
    n=sys.argv[1:]
    if len(n)==1:
        with sync_playwright() as p: ALL[n[0]](p); print('PASS',n[0])
    else:
        ps=[(k,subprocess.Popen([sys.executable,__file__,k],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,env={**os.environ,'PYTHONIOENCODING':'utf8'})) for k in(n or ALL)]; bad=0
        for k,q in ps: o=q.communicate()[0].decode('utf8',errors='replace').strip(); bad+=q.returncode!=0; print('==',k,'過' if q.returncode==0 else '唔過'); print('\n'.join(o.split('\n')[-30:]))
        print('全部通過' if not bad else f'{bad} 項唔過'); sys.exit(bad>0)
