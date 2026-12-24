"""python build.py → 打包 game.js、assets.js、index.html，同埋單檔版（全部包埋，雙擊即開）。
要有 esbuild 同 three：NODE_DIR 指住裝咗佢哋嘅資料夾（npm i three esbuild）"""
import base64,json,os,subprocess
os.chdir(os.path.dirname(os.path.abspath(__file__))); N=os.environ.get('NODE_DIR') or os.path.abspath('.')
r=subprocess.run([N+'/node_modules/@esbuild/win32-x64/esbuild.exe','src/main.js','--bundle','--format=iife','--minify','--target=es2020','--legal-comments=none','--outfile=game.js'],env={**os.environ,'NODE_PATH':N+'/node_modules'}); assert r.returncode==0
g={n[:-4]:base64.b64encode(open('assets/'+n,'rb').read()).decode() for n in sorted(os.listdir('assets')) if n.endswith('.glb')}
a='window.GLB='+json.dumps(g)+';'; open('assets.js','w',encoding='utf8').write(a); h=open('index.src.html',encoding='utf8').read(); open('index.html','w',encoding='utf8').write(h); js=open('game.js',encoding='utf8').read().replace('</script','<\\/script')
for t,c in(('assets.js',a),('game.js',js)):
    s=f'<script src="{t}"></script>'; assert h.count(s)==1; h=h.replace(s,'<script>'+c+'</script>')
open('../車廂追逐戰_單檔版.html','w',encoding='utf8').write(h); print('單檔版',round(len(h.encode())/1e6,2),'MB',list(g))
if os.path.exists('../.nojekyll'):      # GitHub Pages 首頁：同 遊戲/index.html 一樣，只改素材路徑
    p=open('index.src.html',encoding='utf8').read().replace('src="assets.js"','src="遊戲/assets.js"').replace('src="game.js"','src="遊戲/game.js"'); open('../index.html','w',encoding='utf8').write(p)
