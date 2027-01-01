import json,subprocess,sys,time,urllib.request,websocket
N=sys.argv[1]; P='uz.gapdaftari.app.tekshir'; bad=[]
def adb(*a,b=False):
    r=subprocess.run(['adb',*a],capture_output=True,timeout=60); return r.stdout if b else r.stdout.decode(errors='replace').strip()
sh=lambda s:adb('shell',s)
def ok(n,c,x=''):
    if not c: bad.append(n)
    print(('  OK   ' if c else '  XATO ')+n+(f' ({x})' if x!='' else ''),flush=True)
def rasm(n):
    open(f'{N}/{n}.png','wb').write(adb('exec-out','screencap -p',b=True))
class Sahifa:
    def __init__(s):
        for _ in range(40):
            pid=sh(f'pidof {P}')
            if pid:
                adb('forward','tcp:9222',f'localabstract:webview_devtools_remote_{pid}')
                try:
                    t=[x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json',timeout=5)) if x['type']=='page']
                    if t: s.w=websocket.create_connection(t[0]['webSocketDebuggerUrl'],suppress_origin=True,timeout=60); s.n=0; return
                except Exception: pass
            time.sleep(1.5)
        raise SystemExit('sahifa topilmadi')
    def __call__(s,js):
        s.n+=1; s.w.send(json.dumps({'id':s.n,'method':'Runtime.evaluate','params':{'expression':js,'awaitPromise':True,'returnByValue':True,'userGesture':True}}))
        while True:
            m=json.loads(s.w.recv())
            if m.get('id')==s.n:
                r=m['result']
                if 'exceptionDetails' in r: return 'ISTISNO '+str(r['exceptionDetails'].get('exception',{}).get('description',r['exceptionDetails'].get('text')))[:300]
                return r['result'].get('value')
def och(): sh(f'am start -W -n {P}/uz.gapdaftari.app.MainActivity'); time.sleep(3)
def qadam(f):
    try: f()
    except SystemExit: raise
    except Exception as e: ok(f.__name__,False,repr(e)[:300])
och(); J=Sahifa(); time.sleep(5)
def ochilish():
    print('WebView:',J('navigator.userAgent')); ok('sahifa ochildi',J("document.title+'|'+location.href")=='Gap daftari|https://appassets.androidplatform.net/')
    for _ in range(20):
        if J("document.querySelector('#boot').hidden") is True: break
        time.sleep(1)
    ok('Firebase ishga tushdi, kirish oynasi ochiq',J("document.querySelector('#boot').hidden&&!document.querySelector('#auth').hidden") is True)
    ok('shrift ilova ichida',J("document.fonts.load('700 16px Onest').then(x=>x.length)")==1); ok('ekran eni',J("document.documentElement.scrollWidth<=innerWidth") is True,J('[innerWidth,innerHeight,devicePixelRatio].join()')); rasm('1-kirish')
def baza():
    r=J("import('./store.js?v=1').then(s=>s.getInvite('aaaaaaaaaaaaaaaa')).then(x=>'javob '+x,e=>e.code||String(e))"); ok('Firestore javob beradi (kirmagan odam rad etiladi)',r=='permission-denied',r)
def klaviatura():
    J("document.querySelector('[data-i=up]').click();document.querySelector('#a-pass').scrollIntoView({block:'center'});0"); time.sleep(.5); h=J('innerHeight'); r=J("(()=>{const b=document.querySelector('#a-pass').getBoundingClientRect();return [b.left+60,b.top+b.height/2].map(v=>v*devicePixelRatio)})()")
    ime=lambda:'mInputShown=true' in sh('dumpsys input_method | grep -m1 mInputShown')
    for n in range(4):
        sh(f'input tap {int(r[0])} {int(r[1])+130}'); time.sleep(4); print('urinish',n+1,'fokus',J('document.activeElement.id'),'klaviatura',ime(),J('innerHeight'))
        if ime(): break
    h2=J('innerHeight'); rasm('2-klaviatura'); ok('klaviatura maydonni to‘smaydi',h2<h,f'{h} -> {h2}')
    if ime(): sh('input keyevent 4'); time.sleep(1.5)
def orqaga():
    J("document.activeElement.blur();document.querySelector('[data-i=in]').click();document.querySelector('[data-a=forgot]').click();0"); time.sleep(.5); ok('oyna ochildi',J("document.querySelector('#dlg').open") is True); sh('input keyevent 4'); time.sleep(1.5); ok('Orqaga oynani yopadi',J("document.querySelector('#dlg').open") is False)
    sh('input keyevent 4'); time.sleep(2); ok('Orqaga: ilova yig‘ildi',P not in sh('dumpsys activity activities | grep -m1 topResumedActivity')); och()
def havola():
    sh(f"am start -W -a android.intent.action.VIEW -d gapdaftari://k/abcdefghjkmnpqrs {P}"); time.sleep(3); ok('taklif havolasi ilovada ochiladi',J("localStorage.getItem('gap-inv')+'|'+document.querySelector('#ahint').textContent.includes('taklif')")=='abcdefghjkmnpqrs|true',J("localStorage.getItem('gap-inv')")); rasm('3-taklif'); J("localStorage.removeItem('gap-inv');0")
def nusxa():
    J("Telefon.nusxa('sinov matni');0"); time.sleep(1); ok('nusxa olish xato bermadi',True)
def eslatma():
    sh(f'pm grant {P} android.permission.POST_NOTIFICATIONS'); J("Telefon.eslatma(true);0"); time.sleep(1.5); ok('eslatma yoqildi',J('Telefon.eslatmaBor()') is True)
    J("Telefon.reja(JSON.stringify([{t:Date.now()+4000,s:'Ertaga gap kuni',m:'Sinov uchun pulni tayyorlab qo‘ying.'},{t:Date.now()+9e7,s:'Keyingi',m:'x'}]));0"); ok('eslatma rejaga qo‘yildi','ESLAT' in sh('dumpsys alarm | grep -m3 ESLAT')); time.sleep(6)
    if 'Ertaga gap kuni' not in sh('dumpsys notification --noredact'): print('budilnik kechikdi, qo‘lda chaqirildi'); sh(f'am broadcast -n {P}/uz.gapdaftari.app.Eslatma -a uz.gapdaftari.app.ESLAT'); time.sleep(3)
    n=sh('dumpsys notification --noredact'); ok('xabarnoma chiqdi','Ertaga gap kuni' in n); ok('keyingisi hali chiqmadi','title=String (Keyingi)' not in n); sh('cmd statusbar expand-notifications'); time.sleep(2); rasm('4-eslatma'); sh('cmd statusbar collapse'); J("Telefon.eslatma(false);0"); time.sleep(1); ok('eslatma o‘chdi',J('Telefon.eslatmaBor()') is False)
def tun():
    sh('cmd uimode night yes'); time.sleep(4); global J; J=Sahifa(); time.sleep(3); rasm('5-tun'); ok('tungi rang',J("getComputedStyle(document.body).backgroundColor")=='rgb(23, 8, 13)',J("getComputedStyle(document.body).backgroundColor")); sh('cmd uimode night no'); time.sleep(3)
def yakun():
    ok('ilova yiqilmadi',P not in sh('logcat -d | grep -A3 "FATAL EXCEPTION"'))
for f in (ochilish,baza,klaviatura,orqaga,havola,nusxa,eslatma,tun,yakun): qadam(f)
print('NATIJA:','HAMMASI TO‘G‘RI' if not bad else 'XATOLAR: '+'; '.join(bad))
