"""真時間錄一局：由外部用鍵盤操作（唔用內置自動駕駛），錄畫面＋遊戲聲。python record_play.py 輸出資料夾 [種子] [幾多秒後故意撞柱]"""
import sys,os,time,base64,json,subprocess
from playwright.sync_api import sync_playwright
O=os.path.abspath(sys.argv[1]); seed=sys.argv[2] if len(sys.argv)>2 else '8'; crash=float(sys.argv[3]) if len(sys.argv)>3 else 14; os.makedirs(O,exist_ok=True)
U='file:///'+os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','車廂追逐戰_單檔版.html')).replace('\\','/'); W,H=540,960
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--disable-features=CalculateNativeWinOcclusion']); c=b.new_context(viewport=dict(width=W,height=H),record_video_dir=O+'/_tmp',record_video_size=dict(width=W,height=H)); t0=time.time(); g=c.new_page(); errs=[]
    g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None); g.on('pageerror',lambda e:errs.append(str(e))); g.goto(U+'?seed='+seed); g.wait_for_function('window.__G&&__G.ready'); g.wait_for_timeout(1500)
    g.mouse.click(5,H//2); g.wait_for_timeout(100); g.evaluate('''()=>{const r=new MediaRecorder(__G.AU.stream(),{mimeType:'audio/webm;codecs=opus'});window._ch=[];r.ondataavailable=e=>_ch.push(e.data);r.start(500);window._r=r}'''); ta=time.time()-t0
    g.keyboard.press('Enter'); g.wait_for_selector('#tap',state='visible',timeout=9000); g.wait_for_timeout(500); g.click('#tap'); K=g.keyboard; last=0; done=False; fps=[]; ends=None; crashed=False; shots={}
    JS='''()=>{const S=__G.S;if(S.mode!=='run')return {m:S.mode};const r=S.lvl.rows.find(w=>w.d>S.d-.1);const f=__G.frames.slice(-60);return {m:S.mode,t:S.t,v:S.v,lane:S.lane,act:S.act,stun:!!S.stun,fin:!!S.fin,dd:r?r.d-S.d:99,n:r&&r.n,g:r&&r.guide,L:r&&r.lanes,x:S.x,dash:S.dash,mag:S.magnet,fps:f.length/f.reduce((a,b)=>a+b,0)}}'''; act=set(); KIND=dict(pole='block',trolley='block',bag='jump',wet='jump',steam='jump',lowbar='slide'); want=None
    while True:
        s=g.evaluate(JS)
        if s['m']=='end': break
        if s['m']!='run' or s['stun'] or s['fin']:
            if s.get('stun') and 'stun' not in shots and time.time()-last>.5: g.wait_for_timeout(450); g.screenshot(path=O+'/撞柱.png'); shots['stun']=1; crashed=True
            time.sleep(.02); continue
        last=time.time(); fps.append(s['fps']); tt=s['dd']/max(3,s['v']); goal=s['g']
        if not crashed and s['t']>crash and s['L'] and 'pole' in s['L'] and s['dash']<=0: goal=s['L'].index('pole')
        if s['lane']!=goal and tt<.95 and abs(s['x']-(s['lane']-1)*.95)<.25: K.press('ArrowLeft' if goal<s['lane'] else 'ArrowRight')
        elif s['lane']==goal and s['L'][goal]:
            k=KIND[s['L'][goal]]
            if k=='jump' and tt<.32 and s['act']=='run' and s['n'] not in act: K.press('ArrowUp'); act.add(s['n'])
            if k=='slide' and tt<.30 and s['act']=='run' and s['n'] not in act: K.press('ArrowDown'); act.add(s['n'])
        for n,c_ in(('追逐',s['t']>8 and s['dd']>5),('跳躍',s['act']=='air' and s['t']>9),('滑低',s['act']=='slide' and s['t']>9),('加速',s['dash']>1.5),('磁石',s['mag']>4)):
            if c_ and n not in shots: shots[n]=1; g.screenshot(path=O+f'/{n}.png'); break
        time.sleep(.008)
    g.wait_for_timeout(5200); g.screenshot(path=O+'/結尾.png'); r=g.evaluate('(()=>{const S=__G.S;return {t:S.t,hits:S.hits,score:S.score,kind:S.fin.kind}})()'); g.wait_for_timeout(1500)
    a=g.evaluate('''()=>new Promise(k=>{_r.onstop=async()=>{const u=new Uint8Array(await new Blob(_ch).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));k(btoa(s))};_r.stop()})'''); open(O+'/_tmp/a.webm','wb').write(base64.b64decode(a)); v=g.video.path(); c.close(); b.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',v,'-i',O+'/_tmp/a.webm','-filter_complex',f'[1:a]adelay={int(ta*1000)}:all=1[a]','-map','0:v','-map','[a]','-ss',str(max(0,ta-1.0)),'-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k',O+'/遊玩錄影.mp4'])
    fps.sort(); print(json.dumps(dict(result=r,errors=errs,fps_median=round(fps[len(fps)//2]),fps_p5=round(fps[len(fps)//20]),shots=list(shots)),ensure_ascii=False))
