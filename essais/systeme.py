#!/usr/bin/env python3
"""Essaie l'extension dans un vrai Thunderbird : python essais/systeme.py <thunderbird> <xpi> <dossier des photos> [échelle].
Profil jetable, messages et agendas inventés, hors ligne. Se termine en erreur si un contrôle échoue."""
import atexit, base64, datetime, json, os, pathlib, shutil, socket, socketserver, subprocess, sys, tempfile, threading, time

TB, XPI, PHOTOS = sys.argv[1], os.path.abspath(sys.argv[2]), pathlib.Path(sys.argv[3])
ECHELLE = sys.argv[4] if len(sys.argv) > 4 else ""
PHOTOS.mkdir(parents=True, exist_ok=True)
PORT = int(os.environ.get("PORT", 28345))
ID = "{d8e65d9c-6ffd-4b2f-a50a-6d0e471448e7}"
if sys.platform == "darwin" and ".app/" in TB:
    # Sur Mac, ouvrir une application déjà lancée la ramène devant : l'essai, invisible, empêcherait d'ouvrir le vrai Thunderbird. On essaie donc une copie.
    app, dedans = TB.split(".app/", 1)
    copie = tempfile.mkdtemp(prefix="llo-app-")
    atexit.register(shutil.rmtree, copie, ignore_errors=True)
    subprocess.run(["cp", "-Rc", app + ".app", copie], check=True)
    TB = os.path.join(copie, os.path.basename(app) + ".app", dedans)
rates = []


class Marionette:
    def __init__(s):
        for _ in range(240):
            try:
                s.k = socket.create_connection(("127.0.0.1", PORT), 5)
                break
            except OSError:
                time.sleep(0.5)
        else:
            sys.exit("Thunderbird ne répond pas")
        s.k.settimeout(90); s.b = b""; s.n = 0; s.lire()
        s.c("WebDriver:NewSession", capabilities={"unhandledPromptBehavior": "ignore"}); s.c("Marionette:SetContext", value="chrome")
        s.c("WebDriver:SetTimeouts", script=80000)

    def lire(s):
        while b":" not in s.b:
            s.b += s.k.recv(65536)
        l, r = s.b.split(b":", 1); l = int(l)
        while len(r) < l:
            r += s.k.recv(1 << 20)
        s.b = r[l:]
        return json.loads(r[:l])

    def c(s, nom, **p):
        s.n += 1; d = json.dumps([0, s.n, nom, p]).encode(); s.k.sendall(str(len(d)).encode() + b":" + d)
        while True:
            r = s.lire()
            if r[1] == s.n:
                if r[2]:
                    raise RuntimeError(r[2]["message"][:400])
                return r[3]

    def js(s, src):
        return s.c("WebDriver:ExecuteAsyncScript", newSandbox=False, args=[], script="""const done=arguments[arguments.length-1];
          (async()=>{const w=Services.wm.getMostRecentWindow('mail:3pane'),tm=w.document.getElementById('tabmail'),z=t=>new Promise(r=>w.setTimeout(r,t));
          const attendre=async f=>{for(let i=0;i<150;i++){try{const r=await f();if(r)return r}catch(e){}await z(100)}throw new Error('attente : '+f)};
          """ + src + """})().then(r=>done(r??null),e=>done('ERR '+e+' '+e.stack))""")["value"]


def controle(nom, vrai, detail=""):
    print(("ok   " if vrai else "RATÉ ") + nom, detail, flush=True)
    if not vrai:
        rates.append(nom)


# Une touche d'accès absente de son libellé s'affiche entre parenthèses sous Windows et Linux : « To do (M) ».
ORPHELINES = "const orphelines=d=>[...d.querySelectorAll('[accesskey]')].filter(x=>{const l=x.getAttribute('label')??x.getAttribute('value');return l&&x.getClientRects().length&&!l.toLowerCase().includes(x.getAttribute('accesskey').toLowerCase())}).map(x=>(x.getAttribute('label')??x.getAttribute('value'))+' ('+x.getAttribute('accesskey')+')');"


def photo(m, nom, uri):
    m.js("""const f=[...Services.wm.getEnumerator(null)].find(x=>x.document.documentURI.includes('%s'));
      const b=await f.browsingContext.currentWindowGlobal.drawSnapshot(null,f.devicePixelRatio,'white');
      const k=w.document.createElementNS('http://www.w3.org/1999/xhtml','canvas');k.width=b.width;k.height=b.height;k.getContext('2d').drawImage(b,0,0);
      const u=await new Promise(r=>k.toBlob(r));w.olPhoto=[...new Uint8Array(await u.arrayBuffer())].map(x=>String.fromCharCode(x)).join('')""" % uri)
    r = m.js("const s=w.btoa(w.olPhoto);delete w.olPhoto;return s")
    if r and not r.startswith("ERR"):
        (PHOTOS / f"{nom}.png").write_bytes(base64.b64decode(r))
    else:
        print("photo impossible", nom, r)


# ---------------------------------------------------------------- Faux serveur d'envoi
recus = []


class Smtp(socketserver.StreamRequestHandler):
    def handle(s):
        dire = lambda x: s.wfile.write(x + b"\r\n")
        dire(b"220 essai")
        corps = None
        while l := s.rfile.readline():
            if corps is not None:
                if l == b".\r\n":
                    recus.append(b"".join(corps).decode("utf-8", "replace")); corps = None; dire(b"250 ok")
                else:
                    corps.append(l)
            elif l[:4].upper() == b"DATA":
                corps = []; dire(b"354 ok")
            elif l[:4].upper() == b"QUIT":
                dire(b"221 ok")
                return
            else:
                dire(b"250 ok")


smtp = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Smtp)
smtp.daemon_threads = True
threading.Thread(target=smtp.serve_forever, daemon=True).start()


# ---------------------------------------------------------------- Profil
profil = pathlib.Path(tempfile.mkdtemp(prefix="llo-"))
prefs = {
    "mail.accountmanager.accounts": "account1,account2", "mail.accountmanager.defaultaccount": "account1", "mail.accountmanager.localfoldersserver": "server2",
    "mail.account.account1.server": "server1", "mail.account.account1.identities": "id1", "mail.account.account2.server": "server2",
    "mail.identity.id1.fullName": "Test User", "mail.identity.id1.useremail": "me@example.test", "mail.identity.id1.valid": True, "mail.identity.id1.smtpServer": "smtp1", "mail.identity.id1.htmlSigText": "<b>Test User</b>", "mail.identity.id1.htmlSigFormat": True,
    "mail.smtpservers": "smtp1", "mail.smtpserver.smtp1.hostname": "127.0.0.1", "mail.smtpserver.smtp1.port": smtp.server_address[1], "mail.smtpserver.smtp1.authMethod": 1, "mail.smtpserver.smtp1.try_ssl": 0, "mail.smtp.defaultserver": "smtp1",
    "mail.server.server1.type": "pop3", "mail.server.server1.hostname": "pop.example.test", "mail.server.server1.userName": "me", "mail.server.server1.name": "me@example.test",
    "mail.server.server1.directory-rel": "[ProfD]Mail/pop.example.test", "mail.server.server1.login_at_startup": False, "mail.server.server1.check_new_mail": False,
    "mail.server.server2.type": "none", "mail.server.server2.hostname": "Local Folders", "mail.server.server2.userName": "nobody", "mail.server.server2.name": "Local Folders",
    "mail.server.server2.directory-rel": "[ProfD]Mail/Local Folders",
    "offline.startup_state": 3, "network.online": False, "mailnews.start_page.enabled": False, "mail.rights.version": 1, "mail.provider.suppress_dialog_on_startup": True,
    "app.update.enabled": False, "app.donation.eoy.version.viewed": 999, "datareporting.policy.dataSubmissionEnabled": False, "toolkit.telemetry.enabled": False,
    "extensions.autoDisableScopes": 0, "extensions.update.enabled": False, "extensions.getAddons.cache.enabled": False, "mail.shell.checkDefaultClient": False,
    "calendar.alarms.playsound": False,
    "mail.inappnotifications.enabled": False, "mail.pane_config.dynamic": 2, "mail.winsearch.firstRunDone": True, "marionette.port": PORT, "ui.systemUsesDarkTheme": 0, "intl.locale.requested": "en-US",
}
if ECHELLE:
    prefs["layout.css.devPixelsPerPx"] = ECHELLE
(profil / "user.js").write_text("".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in prefs.items()), encoding="utf-8")
boite = profil / "Mail" / "pop.example.test"; boite.mkdir(parents=True)
maintenant = datetime.datetime.now(datetime.timezone.utc)
MAILS = [("Camille Laurent", "Website schedule", 50, ""), ("Hugo Petit", "Re: Website schedule", 26, "1"), ("Nadia Benali", "Re: Website schedule", 3, "1"), ("Harbour Studio", "Photos for the home page", 5, ""), ("City Hall", "Business forum 2027", 80, ""), ("Spam Shop", "", 90, "")]
texte = ""
for i, (nom, objet, heures, parent) in enumerate(MAILS, 1):
    d = maintenant - datetime.timedelta(hours=heures)
    suite = f"In-Reply-To: <{parent}@example.test>\nReferences: <{parent}@example.test>\n" if parent else ""
    texte += f"From - {d:%a %b %d %H:%M:%S %Y}\nX-Mozilla-Status: 0001\nX-Mozilla-Status2: 00000000\nFrom: {nom} <{i}@example.test>\nTo: Test User <me@example.test>\nSubject: {objet}\nDate: {d:%a, %d %b %Y %H:%M:%S} +0000\nMessage-ID: <{i}@example.test>\n{suite}MIME-Version: 1.0\nContent-Type: text/html; charset=utf-8\n\n<p>Hello,</p><p>This is the message about <b>{objet}</b>.</p>\n\n"
(boite / "Inbox").write_bytes(texte.encode())


def lancer():
    env = {**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1"}
    p = subprocess.Popen([TB, *(["--headless"] if os.environ.get("SANS_ECRAN") else []), "--no-remote", "--profile", str(profil), "--marionette", "--remote-allow-system-access"], env=env)
    m = Marionette()
    m.js("await attendre(()=>tm.currentAbout3Pane?.document.readyState=='complete');await z(2500)")
    return p, m


def fermer(p, m):
    try:
        m.js("w.setTimeout(()=>Services.startup.quit(Services.startup.eForceQuit),200)")
    except Exception:
        pass
    m.k.close()
    try:
        p.wait(40)
    except subprocess.TimeoutExpired:
        p.kill()
    time.sleep(3)


# ---------------------------------------------------------------- Essais
p, m = lancer()
r = m.js("""const {AddonManager:A}=ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');const f=Cc['@mozilla.org/file/local;1'].createInstance(Ci.nsIFile);f.initWithPath(%s);
  const i=await A.getInstallForFile(f);await i.install();await z(1500);return i.addon.version+' '+i.addon.isActive+' '+Services.appinfo.OS+' '+Services.appinfo.version""" % json.dumps(XPI))
controle("installation", " true " in str(r), r)
r = m.js("""const P=Services.prefs,d=await attendre(()=>w.document.getElementById('ol-accueil')),s=d.querySelector('select'),c=d.querySelectorAll('[type=radio]'),q=d.getBoundingClientRect(),dedans=x=>{const r=x.getBoundingClientRect();return r.top>=q.top&&r.bottom<=q.bottom},o=[dedans(d.querySelector('h2')),dedans(d.querySelector('.ol-d-ok'))];c[1].click();o.push(P.getStringPref('extensions.modernribbon.ruban'));c[0].click();
  s.value='5';s.dispatchEvent(new w.Event('change'));o.push(P.getIntPref('extensions.modernribbon.delaiEnvoi'));return o.join()""")
photo(m, "0-accueil", "messenger.xhtml")
r += m.js("w.document.querySelector('#ol-accueil .ol-d-ok').click();await z(300);return ','+!!w.document.getElementById('ol-accueil')+','+Services.prefs.getStringPref('extensions.modernribbon.accueil')")
controle("page d'accueil à la première installation", r == "true,true,simplifie,5,false,vu", r)
fermer(p, m)
p, m = lancer()

r = json.loads(m.js("""w.resizeTo(1280,820);const A=tm.currentAbout3Pane;A.displayFolder(w.MailServices?.accounts.defaultAccount?.incomingServer.rootFolder.getChildNamed('Inbox')??A.gFolder);await z(1500);A.gViewWrapper.showThreaded=false;await z(600);A.threadTree.selectedIndex=0;await z(2500);
  const d=w.document,q=d.getElementById('unifiedToolbarContainer').getBoundingClientRect(),bt=[...d.querySelectorAll('.titlebar-button')].map(b=>b.getBoundingClientRect()).filter(b=>b.width);
  const outils=[...d.querySelectorAll('#unifiedToolbarContent li')].map(b=>b.getBoundingClientRect()).filter(b=>b.width);
  const sur=bt.some(a=>outils.some(b=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1));
  return JSON.stringify({ratio:w.devicePixelRatio,l:w.innerWidth,pastilles:A.document.querySelectorAll('.ol-pastille').length,onglets:A.document.querySelectorAll('.ol-onglet').length,boutons:bt.map(b=>[Math.round(b.left),Math.round(b.top)]),chevauche:sur,rogne:[...A.document.querySelectorAll('#threadTree :is(.sender,.subject,.ol-apercu)')].filter(x=>{const g=A.document.createRange();g.selectNodeContents(x);return x.textContent&&g.getBoundingClientRect().height>x.getBoundingClientRect().height+1}).map(x=>x.className),police:w.getComputedStyle(d.documentElement).fontFamily,deborde:outils.some(b=>b.right>w.innerWidth+1)})""")
  .replace("\n", " "))
controle("boîte de réception", r["pastilles"] >= 5 and r["onglets"] >= 2 and not r["rogne"], r)
controle("boutons de fenêtre dégagés", not r["chevauche"] and not r["deborde"])
photo(m, "1-mail", "messenger.xhtml")
r = m.js("""const A=tm.currentAbout3Pane;A.gViewWrapper.showThreaded=true;await z(500);A.gDBView.doCommand(Ci.nsMsgViewCommandType.collapseAll);await z(700);A.threadTree.selectedIndex=-1;await z(200);
  const k=[...Array(A.gDBView.rowCount).keys()].find(i=>/schedule/.test(A.gDBView.getMsgHdrAt(i).mime2DecodedSubject));A.threadTree.selectedIndex=k;await z(3500);return A.document.querySelectorAll('.ol-fil article').length""")
controle("conversation", r == 3, r)
photo(m, "2-conversation", "messenger.xhtml")
r = m.js("""const A=tm.currentAbout3Pane,D=A.document,B=w.document.querySelector('global-search-bar').shadowRoot,c=B.querySelector('input'),o=[];const fini=()=>attendre(()=>D.getElementById('threadPaneFolderName').textContent=='Results');const dire=()=>o.push(parseInt(D.getElementById('threadPaneFolderCount').textContent)+' '+[...D.querySelectorAll('#ol-requete > :not(.ol-critere-rebut)')].map(x=>x.textContent).join(' '));
  const chercher=async q=>{c.value=q;B.querySelector('form').requestSubmit();await z(50);await fini();dire()};
  await chercher('from:(camille OR hugo OR "City Hall") to:me -subject:forum');D.querySelector('#ol-requete > .ol-critere.non > button').click();await z(50);await fini();dire();o.push(c.value);await chercher('cc:* OR date:nonsense');await chercher('from:camille or from:hugo');return o.join('|')""")
controle("recherche : critères combinés", r == "2 Sender contains “camille”orSender contains “hugo”orSender contains exactly “City Hall” and Recipient: me Except: Subject contains “forum”|3 Sender contains “camille”orSender contains “hugo”orSender contains exactly “City Hall” and Recipient: me|from:(camille OR hugo OR \"City Hall\") to:me|0 Cc: not empty Not understood: date:nonsense|2 Sender contains “camille” or Sender contains “hugo”", r)
photo(m, "2b-recherche", "messenger.xhtml")
r = m.js("""const A=tm.currentAbout3Pane,c=w.document.querySelector('global-search-bar').shadowRoot.querySelector('input'),P=w.document.getElementById('ol-aide-recherche'),o=[];A.document.querySelector('.ol-quitter').click();await z(800);o.push(c.value,A.gFolder.URI.split('/').at(-1),A.document.getElementById('ol-requete').hidden);
  w.document.getElementById('ol-aide-bouton').click();await attendre(()=>P.state=='open');P.querySelector('.ol-aide-ligne').click();await attendre(()=>P.state=='closed');o.push(c.value,c.value.slice(c.selectionStart,c.selectionEnd));c.value='';return o.join('|')""")
controle("recherche : sortie et aide", r == "|Inbox|true|from:julia|julia", r)
r = m.js("""const c=w.document.querySelector('global-search-bar').shadowRoot.querySelector('input'),P=w.document.getElementById('ol-options-recherche'),A=tm.currentAbout3Pane,o=[];
  c.focus();c.click();await attendre(()=>P.state=='open');o.push(w.getComputedStyle(P.shadowRoot.querySelector('[part~=content]')).backgroundColor);const [de]=P.querySelectorAll('.ol-options-borne input');de.focus();de.value='camille';de.dispatchEvent(new w.Event('input',{bubbles:true}));
  P.querySelectorAll('.ol-choix')[3].click();P.querySelector('.ol-options-cases input').click();o.push(c.value);P.querySelector('.ol-options-cases input').click();o.push(c.value);
  P.querySelector('.ol-valider').click();await attendre(()=>P.state=='closed'&&!A.document.getElementById('ol-requete').hidden);await z(800);o.push(A.gDBView.rowCount>0,A.document.querySelectorAll('#ol-requete .ol-critere-croix').length);
  c.click();await attendre(()=>P.state=='open');o.push(P.querySelector('.ol-recente').textContent,de.value);P.querySelector('.ol-options-lien').click();P.hidePopup();A.document.querySelector('.ol-quitter').click();await z(600);o.push(c.value);return o.join('|')""")
controle("recherche : panneau sous le champ", r == "rgb(255, 255, 255)|from:camille since:30d is:unread|from:camille since:30d|true|2|from:camille since:30d|camille|", r)
m.js("Services.prefs.setIntPref('ui.systemUsesDarkTheme',1);await z(1500)")
photo(m, "3-sombre", "messenger.xhtml")
m.js("Services.prefs.setIntPref('ui.systemUsesDarkTheme',0);await z(800)")
COULEURS = """const P=Services.prefs,A=tm.currentAbout3Pane,d=w.document,ouvrir=async()=>{d.querySelector('#ol-ruban [data-nom=optColors]').click();return attendre(()=>d.getElementById('ol-couleurs'))},cliquer=(D,g,v)=>D.querySelector('[name=ol-couleurs-'+g+'][value='+v+']').click();
  const voir=()=>{const s=A.getComputedStyle(A.document.documentElement);return [s.getPropertyValue('--ol-papier'),s.getPropertyValue('--ol-bleu'),w.matchMedia('(prefers-color-scheme: dark)').matches].join()},o=[];"""
PAGE = """const P=Services.prefs,d=w.document,trouver=r=>{for(const e of r.querySelectorAll('*')){if(e.localName=='browser')return e;const x=e.shadowRoot&&trouver(e.shadowRoot);if(x)return x}};
  const page=()=>trouver(tm.currentTabInfo.browser.contentDocument),agir=async s=>{page().messageManager.loadFrameScript('data:,'+encodeURIComponent('{const d=content.document;'+s+'}'),false);await z(500)};"""
r = m.js(PAGE + """const o=[],dire=()=>agir("sendAsyncMessage('llo',[...d.querySelectorAll('[role=tabpanel]')].map(x=>x.id+!x.hidden).join())");tm.openTab('contentTab',{url:'about:addons'});const W=tm.currentTabInfo.browser.contentWindow;await attendre(()=>W.loadView);await z(800);
  await W.loadView('addons://detail/'+encodeURIComponent('%s')+'/preferences');await attendre(()=>page()?.currentURI?.spec.endsWith('options.html'));await z(1200);page().messageManager.addMessageListener('llo',x=>o.push(x.data));
  await dire();await agir("d.querySelector('[name=ruban][value=simplifie]').click();d.querySelectorAll('[name=densite]')[2].click()");o.push(P.getStringPref('extensions.modernribbon.ruban'),P.getIntPref('mail.uidensity'));
  await agir("d.querySelector('[name=ruban][value=classique]').click();d.querySelectorAll('[name=densite]')[1].click();d.getElementById('o-messages').click()");o.push(P.getStringPref('extensions.modernribbon.ruban'),P.getIntPref('mail.uidensity'));await dire();
  for(const i of [3,0]){await agir("d.querySelectorAll('[name=densiteDossiers]')["+i+"].click()");o.push(P.getIntPref('extensions.modernribbon.densiteDossiers',-1))}o.push(P.getIntPref('mail.uidensity'));return o.join('|')""" % ID)
controle("page de l'extension : onglets, ruban, densité", r == "apparencetrue,messagesfalse|simplifie|0|classique|1|apparencefalse,messagestrue|0|-1|1", r)
m.js(PAGE + "await agir(\"d.getElementById('o-apparence').click()\")")
photo(m, "3a-page", "messenger.xhtml")
r = m.js(PAGE + """await agir("d.getElementById('couleurs').click()");const D=await attendre(()=>d.getElementById('ol-couleurs')),o=[tm.tabInfo.indexOf(tm.currentTabInfo),D.open];D.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await z(500);P.clearUserPref('extensions.modernribbon.aideCouleurs');
  while(tm.tabInfo.length>1)tm.closeTab(tm.tabInfo.at(-1));await z(500);return o.join('|')""")
controle("page de l'extension : Couleurs s'ouvre sur le courrier", r == "0|true", r)
r = m.js(COULEURS + """const D=await ouvrir(),v=()=>!!d.getElementById('ol-couleurs-voile');o.push(v(),d.activeElement==D.querySelector('.ol-co-aide button'));await z(300);return o.join('|')""")
photo(m, "3c-couleurs-aide", "messenger.xhtml")
r += m.js(COULEURS + """const D=d.getElementById('ol-couleurs'),v=()=>!!d.getElementById('ol-couleurs-voile');o.push('');D.querySelector('.ol-co-aide button').click();o.push(v(),!!D.querySelector('.ol-co-aide'),d.activeElement.value);D.querySelector('.ol-d-ok').click();await z(200);const E=await ouvrir();o.push(v(),!!E.querySelector('.ol-co-aide'));E.querySelector('.ol-d-ok').click();return o.join('|')""")
controle("couleurs : aide de la première fois", r == "true|true|false|false|outlook|false|false", r)
r = m.js(COULEURS + """const D=await ouvrir();cliquer(D,'theme','sable');await z(400);o.push(voir());cliquer(D,'mode','sombre');await z(400);cliquer(D,'theme','dracula');await z(400);o.push(voir());
  D.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await z(400);o.push(voir(),P.prefHasUserValue('extensions.modernribbon.themeClair'));return o.join('|')""")
controle("couleurs : thèmes en direct, puis annuler", r == "#fcfaf5,#0f5ea8,false|#282a36,#bd93f9,true|#ffffff,#0f6cbd,false|false", r)
r = m.js(COULEURS + """const D=await ouvrir();cliquer(D,'theme','perso');const x=D.querySelector('#ol-co-bleu'),y=D.querySelector('#ol-co-encre');for(let i=0;i<20;i++){x.value='#10'+(50+i)+'41';x.dispatchEvent(new w.Event('input'));await z(10)}await z(300);o.push(voir(),D.querySelector('.ol-co-alerte').hidden);
  y.value='#eeeeee';y.dispatchEvent(new w.Event('input'));await z(300);o.push(D.querySelector('.ol-co-alerte').hidden,w.getComputedStyle(D).color);y.parentNode.querySelector('button').click();await z(300);o.push(D.querySelector('.ol-co-alerte').hidden)""" + """;return o.join('|')""")
photo(m, "3b-couleurs", "messenger.xhtml")
r += m.js(COULEURS + """d.querySelector('#ol-couleurs .ol-d-ok').click();await z(300);o.push('',voir(),P.getStringPref('extensions.modernribbon.paletteClair'));P.clearUserPref('extensions.modernribbon.themeClair');P.clearUserPref('extensions.modernribbon.paletteClair');await z(400);o.push(voir(),d.documentElement.hasAttribute('ol-clair'));return o.join('|')""")
controle("couleurs : palette personnelle", r == '#ffffff,#106941,false|true|false|rgb(27, 27, 27)|true|#ffffff,#106941,false|{"base":"outlook","couleurs":{"bleu":"#106941"}}|#ffffff,#0f6cbd,false|false', r)
# Le mode du panneau est celui de Thunderbird : OK le garde, Annuler le remet, même avec les thèmes « Clair » et « Sombre » de Thunderbird. En automatique, le résultat dépend de l'ordinateur.
r = m.js(COULEURS + """const U='ui.systemUsesDarkTheme',T='extensions.activeThemeID',{AddonManager:M}=ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs'),activer=async n=>{await (await M.getAddonByID(n+'@mozilla.org')).enable();await z(1000)};
  const regler=async(mode,nom,bouton)=>{const D=await ouvrir();o.push(D.querySelector('[name=ol-couleurs-mode]:checked').value);cliquer(D,'mode',mode);await z(700);nom&&cliquer(D,'theme',nom);await z(300);D.querySelector(bouton).click();await attendre(()=>!d.getElementById('ol-couleurs'));await z(1200);o.push(nom?voir():'',P.getIntPref(U,-1),P.getStringPref(T).split('@')[0])},OK='.ol-d-ok',NON='.ol-d-bas button:not(.ol-d-ok)';
  await regler('sombre','nord',NON);await regler('sombre','dracula',OK);await regler('auto','',OK);await regler('clair','sable',OK);
  await activer('thunderbird-compact-light');await regler('sombre','nord',NON);await regler('sombre','dracula',OK);
  for(const n of ['themeClair','themeSombre'])P.clearUserPref('extensions.modernribbon.'+n);P.setIntPref(U,0);await z(1000);o.push(voir());return o.join('|')""")
controle("couleurs : même mode que Thunderbird", r == "clair|#ffffff,#0f6cbd,false|0|default-theme|clair|#282a36,#bd93f9,true|1|default-theme|sombre||-1|default-theme|auto|#fcfaf5,#0f5ea8,false|0|default-theme|clair|#fcfaf5,#0f5ea8,false|0|thunderbird-compact-light|clair|#282a36,#bd93f9,true|1|default-theme|#ffffff,#0f6cbd,false", r)

r = m.js("""w.goDoCommand('cmd_reply');const c=await attendre(()=>{const c=Services.wm.getMostRecentWindow('msgcompose');return c?.gMsgCompose?.editor&&c.document.querySelector('.ol-envoyer')&&c});await z(1500);const o=[];const f=c.document.getElementById('FormatToolbar');
  for(const l of [1300,1100,950,800]){c.resizeTo(l,720);await z(500);const v=[...f.querySelectorAll('.toolbarbutton-1,.formatting-button,.ol-r')].filter(x=>x.id!='ol-r-fold'&&x.getBoundingClientRect().width);
  const fin=Math.max(...v.map(x=>x.getBoundingClientRect().right)),pl=c.document.getElementById('ol-r-fold').getBoundingClientRect().left;o.push([c.innerWidth,Math.round(pl-fin)])}c.resizeTo(1200,720);await z(500);
  return JSON.stringify({o,cite:/Sent:/.test(c.gMsgCompose.editor.document.body.textContent)})""")
v = json.loads(r) if not r.startswith("ERR") else {"o": [[0, -99]], "cite": False}
controle("rédaction : ruban sans chevauchement", all(x[1] >= -1 for x in v["o"]), r)
controle("rédaction : bloc De / Envoyé / À", v["cite"])
photo(m, "4-redaction", "messengercompose.xhtml")
r = m.js("""const P=Services.prefs,c=Services.wm.getMostRecentWindow('msgcompose'),B=c.document.getElementById('ol-fond-blanc'),b=()=>c.GetCurrentEditor().document.body,o=[],html=()=>b().outerHTML,voir=()=>{const s=c.getComputedStyle(b()),a=b().ownerDocument.createElement('a');a.href='https://example.test';b().append(a);const l=c.getComputedStyle(a).color;a.remove();return [!!B.getClientRects().length,s.backgroundColor,s.color,l=='rgb(0, 0, 238)'].join()};
  o.push(!!B.getClientRects().length);P.setIntPref('ui.systemUsesDarkTheme',1);await z(1200);const avant=html();c.gContentChanged=false;o.push(voir());B.click();await z(400);o.push(voir(),c.gContentChanged==c.gMsgCompose.bodyModified,html()==avant);return o.join('|')""")
photo(m, "4e-fond-blanc", "messengercompose.xhtml")
r += m.js("""const P=Services.prefs,c=Services.wm.getMostRecentWindow('msgcompose'),B=c.document.getElementById('ol-fond-blanc'),b=c.GetCurrentEditor().document.body;B.click();await z(300);const s=c.getComputedStyle(b).backgroundColor;P.setIntPref('ui.systemUsesDarkTheme',0);await z(900);return '|'+s""")
controle("rédaction : fond blanc en sombre", r == "false|true,rgb(41, 41, 41),rgb(249, 249, 250),false|true,rgb(255, 255, 255),rgb(0, 0, 0),true|true|true|rgb(41, 41, 41)", r)
r = m.js("""const c=Services.wm.getMostRecentWindow('msgcompose'),e=c.GetCurrentEditor(),b=e.document.body,o=[];const tip=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);
  const taper=async s=>{for(const x of s){tip.beginInputTransactionForTests(c);const k=new c.KeyboardEvent('',x=='\\n'?{key:'Enter',code:'Enter',keyCode:13}:{key:x});tip.keydown(k);tip.keyup(k);await z(5)}};
  c.document.getElementById('messageEditor').focus();const debut=()=>{const p=e.document.createElement('p');p.append(e.document.createElement('br'));e.insertNode(p,b,0);e.selection.collapse(p,0)};const puces=()=>[...b.querySelectorAll('li')].map(x=>x.textContent).join();
  debut();await taper('- un\\ndeux\\n\\nfin');o.push(puces(),b.querySelector('ul').nextElementSibling.textContent);b.querySelector('ul').remove();
  debut();await taper('- un\\n');e.undo(1);await taper('suite');o.push(puces(),b.firstElementChild.textContent,b.children[1].textContent);
  Services.prefs.setBoolPref('extensions.modernribbon.pucesAuto',false);debut();await taper('- un\\ndeux');o.push(puces());Services.prefs.clearUserPref('extensions.modernribbon.pucesAuto');return o.join('|')""")
controle("rédaction : puces automatiques", r == "un,deux|fin||- un|suite|", r)
r = m.js("""const c=Services.wm.getMostRecentWindow('msgcompose'),e=c.GetCurrentEditor(),b=e.document.body,o=[],B=c.document.getElementById('ol-puces-bouton'),M=c.document.getElementById('ol-puces-menu');const tip=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);
  const taper=async s=>{for(const x of s){tip.beginInputTransactionForTests(c);const k=new c.KeyboardEvent('',x=='\\n'?{key:'Enter',code:'Enter',keyCode:13}:{key:x});tip.keydown(k);tip.keyup(k);await z(5)}};
  for(const k of [0,1]){const p=e.document.createElement('p');p.append(e.document.createElement('br'));e.insertNode(p,b,0);e.selection.collapse(p,0);await taper('- un\\ndeux');o.push(!B.hidden);B.click();await attendre(()=>M.state=='open');M.children[k].doCommand();M.hidePopup();await z(50);o.push(b.firstElementChild.textContent,b.children[1].textContent,B.hidden)}
  o.push(Services.prefs.getBoolPref('extensions.modernribbon.pucesAuto',true),/ol-puces/.test(b.innerHTML));Services.prefs.clearUserPref('extensions.modernribbon.pucesAuto');return o.join('|')""")
controle("rédaction : bouton des puces automatiques", r == "true|- un|- deux|true|true|- un|- deux|true|false|false", r)
# Liens automatiques : espace ou Entrée, ponctuation laissée dehors, curseur hors du lien, une annulation le retire sans rien effacer.
LIENS = """const P='extensions.modernribbon.liensAuto',c=Services.wm.getMostRecentWindow('msgcompose'),e=c.GetCurrentEditor(),b=e.document.body,o=[],B=c.document.getElementById('ol-liens-bouton'),M=c.document.getElementById('ol-liens-menu');const tip=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);
  const taper=async s=>{for(const x of s){tip.beginInputTransactionForTests(c);const k=new c.KeyboardEvent('',x=='\\n'?{key:'Enter',code:'Enter',keyCode:13}:{key:x});tip.keydown(k);tip.keyup(k);await z(5)}};
  c.document.getElementById('messageEditor').focus();const debut=()=>{const p=e.document.createElement('p');p.append(e.document.createElement('br'));e.insertNode(p,b,0);e.selection.collapse(p,0)};
  const L=p=>p.textContent.replace(/\\u00a0/g,' ')+' ['+[...p.querySelectorAll('a')].map(x=>x.textContent+(x.getAttribute('href')==x.textContent?'':'>'+x.getAttribute('href'))).join()+']';"""
r = m.js(LIENS + """debut();await taper('voir https://a.example/v_ puis www.b.example, ok');o.push(L(b.children[0]));await taper('\\n(moi@c.example).\\nfin @d exemple.fr ');o.push(L(b.children[1]),L(b.children[2]),B.hidden);
  debut();await taper('- https://e.example\\nf');o.push(L(b.querySelector('ul')),!B.hidden);b.querySelector('ul').remove();return o.join('|')""")
controle("rédaction : liens automatiques", r == "voir https://a.example/v_ puis www.b.example, ok [https://a.example/v_,www.b.example>http://www.b.example]|(moi@c.example). [moi@c.example>mailto:moi@c.example]|fin @d exemple.fr  []|false|https://e.examplef [https://e.example]|true", r)
r = m.js(LIENS + """debut();await taper('un https://a.example ');e.undo(1);o.push(e.selection.isCollapsed);await taper('deux ');o.push(L(b.children[0]));
  debut();await taper('un https://a.example ');e.undo(1);e.redo(1);await taper('deux');o.push(L(b.children[0]));
  for(const k of [0,1]){debut();await taper('un https://a.example ');o.push(!B.hidden);B.click();await attendre(()=>M.state=='open');M.children[k].doCommand();M.hidePopup();await z(50);await taper('deux ');o.push(L(b.children[0]),B.hidden)}
  o.push(Services.prefs.getBoolPref(P,true));debut();await taper('https://a.example ');o.push(L(b.children[0]),/ol-liens|ol-auto/.test(b.innerHTML));Services.prefs.clearUserPref(P);debut();await taper('Le site : https://www.exemple.example/page ');return o.join('|')""")
controle("rédaction : bouton des liens automatiques", r == "true|un https://a.example deux  []|un https://a.example deux [https://a.example]|true|un https://a.example deux  []|true|true|un https://a.example deux  []|true|false|https://a.example  []|false", r)
photo(m, "4f-lien-automatique", "messengercompose.xhtml")
r = m.js("""const c=Services.wm.getMostRecentWindow('msgcompose');c.document.getElementById('messageEditor').focus();c.document.getElementById('ol-r-police').doCommand();const p=c.document.getElementById('ol-palette-police');for(let i=0;i<60&&p.state!='open';i++)await z(100);const s=p.state;p.hidePopup();return s""")
controle("fenêtre Police", r == "open", r)
r = m.js("""const c=Services.wm.getMostRecentWindow('msgcompose'),e=c.GetCurrentEditor(),b=e.document.body,o=[],P=c.document.getElementById('ol-palette-police');
  const p=e.document.createElement('p');p.append('essai');e.insertNode(p,b,0);const avant=b.innerHTML;
  for(const k of ['.ol-secondaire','.ol-valider']){e.selection.selectAllChildren(b.firstChild);c.document.getElementById('messageEditor').focus();c.document.getElementById('ol-r-police').doCommand();await attendre(()=>P.state=='open');P.querySelector(".ol-f-taille [data-valeur='24']").click();await attendre(()=>b.innerHTML!=avant);o.push(/24pt/.test(b.innerHTML));P.querySelector(k).click();await attendre(()=>P.state=='closed');o.push(b.innerHTML==avant)}
  e.undo(1);o.push(b.innerHTML==avant);c.gContentChanged=false;c.close();return o.join()""")
controle("fenêtre Police : aperçu direct", r == "true,true,true,false,true", r)

r = m.js("""const A=tm.currentAbout3Pane;A.gViewWrapper.showThreaded=false;await z(500);A.threadTree.selectedIndex=1;await z(1200);const M=A.document.getElementById('mailContext');
  const ouvrir=async()=>{A.mailContextMenu.setAsThreadPaneContextMenu();M.openPopup(A.threadTree.getRowAtIndex(1),'after_start',60,0,true);await z(500)};
  await ouvrir();const visibles=[...M.children].filter(e=>!e.hidden&&!e.collapsed).length;const b=M.getBoundingClientRect();
  const et=M.querySelector('.ol-categorie');et.toggleAttribute('checked',true);et.doCommand();M.hidePopup();await z(500);
  await ouvrir();M.querySelector('#ol-suivi-menu menuitem').doCommand();M.hidePopup();await z(900);
  A.gDBView.getMsgHdrAt(1).priority=6;A.threadTree.selectedIndex=2;await z(300);A.threadTree.selectedIndex=1;A.threadTree.invalidate();await z(1500);const l=A.threadTree.getRowAtIndex(1);
  return JSON.stringify({visibles,menu:[Math.round(b.width),Math.round(b.height)],carres:l.querySelectorAll('.ol-categories span').length,suivi:l.classList.contains('ol-suivi'),importance:l.querySelector('.ol-importance').className})""")
controle("clic droit : étiquette, suivi, importance", not r.startswith("ERR") and json.loads(r)["carres"] == 1 and json.loads(r)["suivi"] and "haute" in json.loads(r)["importance"], r)
photo(m, "4b-signes", "messenger.xhtml")

r = m.js("""const A=tm.currentAbout3Pane;w.MsgOpenNewWindowForMessage(A.gDBView.getMsgHdrAt(1));const f=await attendre(()=>{const f=Services.wm.getMostRecentWindow('mail:messageWindow');return f?.document.getElementById('ol-ruban')&&f});f.resizeTo(1200,760);await z(2000);
  const R=f.document.getElementById('ol-ruban'),O=R.querySelector('.ol-ruban-onglets'),C=R.querySelector('.ol-ruban-corps'),o=[],dire=()=>o.push(O.getClientRects().length,C.getClientRects().length),P='extensions.modernribbon.rubanOnglets';dire();
  Services.prefs.setBoolPref(P,true);await z(300);dire();O.firstChild.click();await z(200);dire();Services.prefs.clearUserPref(P);await z(300);dire();return o.join()""")
controle("message dans sa fenêtre : ruban sans onglet inutile", r == "0,1,1,0,1,1,0,1", r)
photo(m, "4c-message", "messageWindow.xhtml")
m.js("Services.wm.getMostRecentWindow('mail:messageWindow').close();await z(400)")

# Thunderbird désactive l'agenda d'un profil neuf jusqu'à la première utilisation.
m.js("const {cal}=ChromeUtils.importESModule('resource:///modules/calendar/calUtils.sys.mjs');for(const c of cal.manager.getCalendars())c.setProperty('disabled',false);await z(500)")
r = m.js("""tm.openTab('calendar');await z(1800);w.switchToView('week');await z(1500);const vue=w.currentView(),vv=vue.getBoundingClientRect();let x=0,y=0;for(const col of [...vue.querySelectorAll('calendar-event-column')].reverse()){const l=col.getBoundingClientRect();x=l.left+l.width/2;
  for(let k=vv.top+100;k<vv.bottom-110;k+=10)if([0,35,70].every(q=>w.document.elementFromPoint(x,k+q)?.className=='multiday-hour-box')){y=k;break}if(y)break}
  const ev=(t,yy,b)=>w.synthesizeMouseEvent(t,x,yy,{button:0,clickCount:t=='mousemove'?0:1,buttons:b},{isDOMEventSynthesized:true});ev('mousemove',y,0);ev('mousedown',y,1);for(let i=1;i<8;i++){ev('mousemove',y+i*10,1);await z(40)}ev('mouseup',y+70,0);
  const g=await attendre(()=>{const c=Services.wm.getMostRecentWindow('Calendar:EventDialog');const g=c?.document.getElementById('calendar-item-panel-iframe')?.contentWindow;return g?.document.documentElement.hasAttribute('ol-onglet')&&g});await z(1500);
  return g.calendarItem.startDate.icalString+' '+g.calendarItem.endDate.icalString+' '+g.innerWidth""")
controle("glisser dans l'agenda ouvre la création", not r.startswith("ERR"), r)
G = "const c=Services.wm.getMostRecentWindow('Calendar:EventDialog'),g=c.document.getElementById('calendar-item-panel-iframe').contentWindow,D=g.document,e=n=>D.getElementById(n);"
r = m.js(G + ORPHELINES + """const s=e('ol-ev-champ-req');s.value='Camille Laurent <camille@example.test>, Hugo Petit <hugo@example.test>';s.valider();e('item-title').value='Website launch';g.updateTitle();await z(800);const b=D.querySelector('.ol-ev-ruban:not([hidden])');
  return JSON.stringify([g.attendees.length,e('ol-ev-envoi').textContent,b.scrollWidth-b.clientWidth,orphelines(D)])""")
controle("évènement : participants", not r.startswith("ERR") and json.loads(r)[0] >= 2 and not json.loads(r)[3], r)
photo(m, "5-evenement", "event-dialog.xhtml")
r = m.js(G + "e('ol-ev-o-planning').click();await z(2000);return D.querySelectorAll('.ol-ev-bloc').length+' '+D.querySelector('.ol-ev-plage').getBoundingClientRect().width")
controle("évènement : assistant de planification", not r.startswith("ERR") and int(r.split()[0]) > 0, r)
photo(m, "6-planification", "event-dialog.xhtml")
r = m.js(G + """e('ol-ev-o-reunion').click();g.setTimeout(()=>e('ol-ev-periode').click(),0);const R=await attendre(()=>[...Services.wm.getEnumerator(null)].find(x=>x.document.documentURI.includes('dialog-recurrence')&&x.document.querySelector('#ol-pe-types input:checked')));await z(1000);return R.document.title""")
controle("périodicité", r == "Appointment recurrence", r)
photo(m, "7-periodicite", "dialog-recurrence")
m.js("[...Services.wm.getEnumerator(null)].find(x=>x.document.documentURI.includes('dialog-recurrence')).document.querySelector('dialog').cancelDialog();await z(600);")
m.js(G + "g.gConfirmCancel=false;c.close();await z(500)")
photo(m, "8-agenda", "messenger.xhtml")

# Série privée, écrite sans passer par nos écrans : la fiche dit la bonne heure, l'enregistrement ne perd rien.
r = m.js("""const {cal}=w,{CalEvent}=ChromeUtils.importESModule('resource:///modules/CalEvent.sys.mjs');const c=cal.manager.getCalendars()[0];
  const d=cal.dtz.now();d.hour=10;d.minute=0;d.second=0;const f=x=>x.getInTimezone(cal.dtz.UTC).icalString;const v=d.clone();v.day-=7;const h=v.clone();h.minute=90;
  const e=new CalEvent('BEGIN:VCALENDAR\\nVERSION:2.0\\nBEGIN:VEVENT\\nUID:serie-essai\\nSUMMARY:Weekly sync\\nLOCATION:https://meet.google.com/abc-defg-hij\\nCLASS:PRIVATE\\nPRIORITY:1\\nRRULE:FREQ=WEEKLY;COUNT=5\\nDTSTART:'+f(v)+'\\nDTEND:'+f(h)+'\\nEND:VEVENT\\nEND:VCALENDAR');
  await c.addItem(e);w.goToDate(d);const b=await attendre(()=>[...w.document.querySelectorAll('#view-box calendar-event-box')].find(x=>x.mOccurrence?.title=='Weekly sync'&&x.getClientRects().length));await z(500);
  const q=b.getBoundingClientRect();for(const t of ['mousedown','mouseup','click'])b.dispatchEvent(new w.MouseEvent(t,{bubbles:true,cancelable:true,composed:true,view:w,button:0,detail:1,clientX:q.left+9,clientY:q.top+6}));
  const F=await attendre(()=>w.document.getElementById('ol-fiche'));return JSON.stringify([F.querySelector('.ol-fi-ligne').innerText.split('\\n')[0],!!F.querySelector('.ol-fi-plein')])""")
controle("fiche de l'évènement", not r.startswith("ERR") and "11:30" in json.loads(r)[0] and json.loads(r)[1], r)
photo(m, "9-fiche", "messenger.xhtml")
r = m.js("""w.document.querySelector('#ol-fiche .ol-fi-tete').lastElementChild.click();const {cal}=w,c=cal.manager.getCalendars()[0];w.setTimeout(async()=>w.modifyEventWithDialog(await c.getItem('serie-essai'),false),0);
  const g=await attendre(()=>{const g=Services.wm.getMostRecentWindow('Calendar:EventDialog')?.document.getElementById('calendar-item-panel-iframe')?.contentWindow;return g?.document.documentElement.hasAttribute('ol-onglet')&&g});await z(1200);
  g.document.getElementById('item-title').value='Weekly sync 2';g.updateTitle();g.document.getElementById('ol-ev-envoi').click();const e=await attendre(async()=>{const e=await c.getItem('serie-essai');return e.title=='Weekly sync 2'&&e});
  return [e.getProperty('CLASS'),e.getProperty('PRIORITY'),/COUNT=5/.test(e.icalString)].join()""")
controle("évènement : une série garde ses données", r == "PRIVATE,1,true", r)

# Onglet Tâches : ajouter, cocher, modifier, filtrer, sans que rien de caché reste choisi.
TACHES = """const D=w.document,T=D.getElementById('calendar-task-tree'),q=s=>D.querySelector(s),de=n=>[...D.querySelectorAll('.ol-ta-ligne')].find(x=>x.textContent.includes(n)),c=w.cal.manager.getCalendars()[0],lire=async n=>c.getItem(T.mTaskArray.find(x=>x.title==n).id);"""
r = m.js(TACHES + ORPHELINES + """tm.openTab('tasks');await z(1200);w.taskViewUpdate('throughtoday');await z(400);
  const ajouter=async n=>{q('#sidePanelNewTask').click();const i=q('#ol-ta-nouvelle');i.value=n;i.dispatchEvent(new w.Event('input'));i.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await attendre(()=>de(n));await z(500)};
  await ajouter('Call the printer');const o=[q('.ol-ta-groupe').dataset.cle,q('.ol-ta-detail-titre').value];
  w.taskViewUpdate('completed');await z(400);await ajouter('Sort the photos');o.push(T.getAttribute('filterValue'),q('.ol-ta-groupe:has([aria-selected=true])').dataset.cle);
  const n=q('.ol-ta-notes');n.value='See https://example.test/a.';n.dispatchEvent(new w.Event('input'));n.dispatchEvent(new w.Event('blur'));await attendre(async()=>(await lire('Sort the photos')).descriptionText);o.push(q('.ol-ta-lien').textContent);
  q('.ol-ta-champs [data-nom=echeance]').click();const V=D.getElementById('ol-ta-date');await attendre(()=>V.state=='open');V.querySelectorAll('.ol-ta-rapide')[1].click();await attendre(async()=>(await lire('Sort the photos')).dueDate);await z(300);o.push(q('.ol-ta-groupe:has([aria-selected=true])').dataset.cle,orphelines(D).join());return o.join('|')""")
controle("tâches : ajouter et modifier", r == "jour|Call the printer|open|sans|https://example.test/a|demain|", r)
photo(m, "9b-taches", "messenger.xhtml")
r = m.js(TACHES + """const o=[];w.taskViewUpdate('throughtoday');await z(500);T.view.selection.selectAll();await z(200);o.push(T.mTaskArray.length>T.selectedTasks.length,!!de('Sort'));
  const r=de('Call the printer');r.dispatchEvent(new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,screenX:400,screenY:400}));const M=D.getElementById('taskitem-context-menu');await attendre(()=>M.state=='open');o.push(M.children[0].disabled);M.hidePopup();
  de('Call the printer').querySelector('.ol-ta-rond').click();await attendre(async()=>(await lire('Call the printer')).isCompleted);await z(300);o.push(!!de('Call'),T.selectedTasks.length);return o.join()""")
controle("tâches : filtre, clic droit, cocher", r == "true,false,false,false,0", r)
m.js("tm.switchToTab(tm.tabInfo.find(x=>x.mode.name=='calendar'));await z(500)")

r = m.js("""tm.switchToTab(0);const A=tm.currentAbout3Pane,F=A.folderPane,o=[F.activeModes.join('+')];const menu=async n=>{w.document.querySelector('[data-nom=folderPane]').click();await z(400);const k=w.document.getElementById('ol-menu-bouton');k.children[n].doCommand();k.hidePopup();await z(900)};
  A.gFolder.setFlag(Ci.nsMsgFolderFlags.Favorite);await z(300);o.push(F._modes.favorite.containerList.children.length);const u=A.gFolder.URI;await menu(4);o.push(F.activeModes.join('+'),F._modes.smart.containerList.querySelectorAll(':scope>li[data-server-type]').length);
  A.folderTree.updateSelection(F._modes.smart.containerList.firstElementChild);await attendre(()=>A.document.querySelector('.ol-commun .ol-dossier')?.textContent=='me@example.test');A.displayFolder(u);await z(900);await menu(4);o.push(F.activeModes.join('+'),A.gFolder.URI==u);A.gFolder.clearFlag(Ci.nsMsgFolderFlags.Favorite);
  const k=w.document.getElementById('menu_smartFolders');k.toggleAttribute('checked',true);w.PanelUI.folderViewMenuOnCommand({target:k});await z(900);o.push(F.activeModes.join('+'));
  const ote=async m=>{F._modes[m].container.querySelector('.mode-button').click();await z(500);A.document.getElementById('ol-masquer-partie').doCommand();F.folderPaneModeContext.hidePopup();await z(700);o.push(F.activeModes.join('+'))};await ote('smart');await ote('favorite');F.activeModes=['favorite','all'];await z(500);return o.join()""")
controle("volet des dossiers : favoris, tous les comptes", r == "favorite+all,1,favorite+smart+all,0,favorite+all,true,favorite+smart+all,favorite+all,all", r)
# Densité du volet : la sienne, ou celle du reste. La liste des messages ne bouge pas.
r = m.js("""const A=tm.currentAbout3Pane,P=Services.prefs,o=[],dire=()=>o.push(A.document.querySelector('#folderTree li[data-mode=all] .container').getBoundingClientRect().height+'/'+A.document.documentElement.getAttribute('uidensity'));
  const menu=async n=>{w.document.querySelector('[data-nom=folderPane]').click();await z(400);const k=w.document.getElementById('ol-menu-bouton');if(n)k.children[n].doCommand();else o.push([...k.children].slice(7).map(x=>x.getAttribute('label')+(x.hasAttribute('checked')?'*':'')).join('+'));k.hidePopup();await z(500)};
  dire();await menu(11);dire();await menu();P.setIntPref('mail.uidensity',2);await z(500);dire();await menu(8);dire();P.setIntPref('mail.uidensity',0);await z(500);dire();await menu(9);dire();P.setIntPref('mail.uidensity',1);await menu(11);return o.join()""")
photo(m, "1g-dossiers-compacts", "messenger.xhtml")
r += m.js("Services.prefs.clearUserPref('extensions.modernribbon.densiteDossiers');await z(400);return ','+tm.currentAbout3Pane.document.querySelector('#folderTree li[data-mode=all] .container').getBoundingClientRect().height")
controle("volet des dossiers : sa propre densité", r == "30/null,26/null,Density+Same as the rest+Roomy+Cozy+Compact*,26/touch,42/touch,26/compact,42/compact,30", r)

r = m.js("""tm.switchToTab(0);const o=[];const P=Services.prefs;for(const n of [1,64,0]){P.setIntPref('mailnews.default_view_flags',n);await z(700);o.push(P.getStringPref('extensions.modernribbon.conversations','').split(':')[0])}P.clearUserPref('mailnews.default_view_flags');await z(400);return o.join()""")
controle("regroupement accordé au réglage de Thunderbird", len(set(str(r).split(","))) == 3, r)

# Rédaction : mentions, signatures, annuler l'envoi (le faux serveur dit ce qui est vraiment parti).
m.js("""const B=w.MailServices.ab.directories.find(d=>!d.readOnly);for(const [n,a] of [['Camille Laurent','camille@example.test'],['Hugo Petit','hugo@example.test']]){const k=Cc['@mozilla.org/addressbook/cardproperty;1'].createInstance(Ci.nsIAbCard);k.displayName=n;k.primaryEmail=a;B.addCard(k)}
  Services.io.offline=false;Services.prefs.setIntPref('extensions.modernribbon.delaiEnvoi',3);w.MsgNewMessage();const c=await attendre(()=>{const c=Services.wm.getMostRecentWindow('msgcompose');return c?.gMsgCompose?.editor&&c.document.querySelector('.ol-envoyer')&&c});await z(1500);c.resizeTo(1200,760)""")
C = """const c=Services.wm.getMostRecentWindow('msgcompose'),D=c.document,e=c.GetCurrentEditor(),b=e.document.body,o=[];const tip=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);
  const touche=async(key,keyCode=0,f=c)=>{tip.beginInputTransactionForTests(f);const k=new f.KeyboardEvent('',{key,keyCode});tip.keydown(k);tip.keyup(k);await z(30)};
  const signature=async()=>{D.getElementById('ol-r-signature').doCommand();return attendre(()=>{const M=D.getElementById('ol-menu-signature');return M?.state=='open'&&M})};"""
# Une question de Thunderbird suspend le script en cours : on y répond d'ailleurs, et on regarde la suite ensuite.
REPONDRE = """const repondre=texte=>{const T=ChromeUtils.importESModule('resource://gre/modules/Timer.sys.mjs');const k=T.setInterval(()=>{const q=[...Services.wm.getEnumerator(null)].find(x=>x.document.documentURI.includes('commonDialog'))?.document;
  if(q?.querySelector('dialog')?.getButton('accept')){T.clearInterval(k);if(texte)q.getElementById('loginTextbox').value=texte;q.querySelector('dialog').getButton('accept').click()}},150)};"""
r = m.js(C + """const P=D.getElementById('ol-mentions');D.getElementById('messageEditor').focus();for(const x of 'Hi @cam')await touche(x);await attendre(()=>P.state=='open');o.push(c.getComputedStyle(P.shadowRoot.querySelector('[part~=content]')).backgroundColor);
  await touche('Enter',13);await z(300);o.push(P.state,b.querySelector('a').href,b.querySelector('a').textContent,[...D.querySelectorAll('#addressRowTo mail-address-pill')].map(x=>x.emailAddress).join());return o.join('|')""")
controle("rédaction : @Nom ajoute le destinataire", r == "rgb(255, 255, 255)|closed|mailto:camille@example.test|@Camille Laurent|camille@example.test", r)
m.js(C + REPONDRE + "e.selection.selectAllChildren(b.querySelector('a'));const M=await signature();repondre('Short');[...M.children].find(x=>/^Save/.test(x.getAttribute('label'))).doCommand();M.hidePopup()")
time.sleep(2)
r = m.js(C + """e.selection.collapse(b,0);let M=await signature();o.push([...M.children].filter(x=>!x.hidden).map(x=>x.getAttribute('label')??'-').join('/'));const s=()=>[...b.querySelectorAll('.moz-signature')].map(x=>x.textContent).join();o.push(s());M.children[0].doCommand();M.hidePopup();await z(100);o.push(s());e.undo(1);o.push(s());e.redo(1);
  M=await signature();[...M.children].find(x=>/^No sig/.test(x.getAttribute('label'))).doCommand();M.hidePopup();await z(100);o.push(s());return o.join('|')""")
controle("rédaction : choisir et enregistrer une signature", r == "Short/-/Test User <me@example.test>/-/No signature/-/Save selection as signature…/Delete a signature|Test User|@Camille Laurent|Test User|", r)
# Thunderbird ne sait pas dire de façon fiable qu'une fenêtre est cachée : on lit la marque posée par l'extension.
ENVOI = C + """const visible=f=>!f.document.documentElement.hasAttribute('ol-cachee'),cases=(f=w)=>[...f.document.querySelectorAll('.ol-attente')],envoyer=async()=>{D.querySelector('.ol-envoyer').click();await attendre(()=>cases().length);await z(400)};"""
r = m.js(ENVOI + """const s=D.getElementById('msgSubject');s.value='Undo me';s.dispatchEvent(new c.Event('input'));await z(300);await envoyer();const q=cases()[0].getBoundingClientRect();
  o.push(visible(c),c.gWindowLocked,w.document.activeElement.className,q.right>w.innerWidth-30&&q.bottom>w.innerHeight-60&&q.width<=320&&q.height<70);return o.join()""")
photo(m, "4d-envoi", "messenger.xhtml")
r += m.js(ENVOI + "await touche('Escape',27,w);await z(4000);return ','+[cases().length,visible(c),c.gWindowLocked,c.closed].join()")
controle("annuler l'envoi : la fenêtre revient, rien ne part", r == "false,true,ol-envoi-annuler,true,0,true,false,false" and not recus, [r, len(recus)])
# Un serveur injoignable : la fenêtre doit revenir, et l'erreur s'afficher devant elle.
m.js(ENVOI + REPONDRE + "const S='mail.smtpserver.smtp1.port';w.olPort=Services.prefs.getIntPref(S);Services.prefs.setIntPref(S,1);await envoyer();repondre()")
time.sleep(7)
r = m.js(ENVOI + "Services.prefs.setIntPref('mail.smtpserver.smtp1.port',w.olPort);return [visible(c),c.gWindowLocked,c.closed,cases().length].join()")
controle("envoi raté : la fenêtre revient", r == "true,false,false,0" and not recus, [r, len(recus)])
# Quitter pendant l'attente : Thunderbird demande quoi faire du message. On répond « Annuler », il reste ouvert.
m.js(ENVOI + REPONDRE.replace("'accept'", "'cancel'") + "await envoyer();repondre();w.setTimeout(()=>{const k=Cc['@mozilla.org/supports-PRBool;1'].createInstance(Ci.nsISupportsPRBool);Services.obs.notifyObservers(k,'quit-application-requested');w.olVeto=k.data},0)")
time.sleep(5)
r = m.js(ENVOI + "return [w.olVeto,visible(c),c.gWindowLocked,c.closed,cases().length].join()")
controle("quitter pendant l'attente : le message revient, rien ne part", r == "true,true,false,false,0" and not recus, [r, len(recus)])
r = m.js(ENVOI + "const t=Date.now();let vue=0;await envoyer();await attendre(()=>{if(c.closed)return true;vue+=visible(c)});return [Date.now()-t>=2900,vue].join()")
controle("envoi après le délai, fenêtre cachée jusqu'au bout", r == "true,0" and len(recus) == 1 and "Subject: Undo me" in recus[0], [r, len(recus)])

# Message sans objet, touches du ruban, action rapide, expéditeur bloqué.
LISTE = """const A=tm.currentAbout3Pane,D=w.document,R=A.MailServices.accounts.defaultAccount.incomingServer.rootFolder,I=R.getChildNamed('Inbox'),o=[];const choisir=async n=>{for(let i=0;i<A.gDBView.rowCount;i++)if(A.gDBView.getMsgHdrAt(i).mime2DecodedAuthor.includes(n))A.threadTree.selectedIndex=i;await z(1200)};
  const menu=async()=>{const M=A.document.getElementById('mailContext');A.mailContextMenu.setAsThreadPaneContextMenu();M.openPopup(A.threadTree.getRowAtIndex(A.threadTree.selectedIndex),'after_start',60,0,true);await z(500);return [M,[...M.children].find(x=>/lock sender/.test(x.getAttribute('label')))]};"""
r = m.js(LISTE + """tm.switchToTab(0);w.resizeTo(1280,820);R.createSubfolder('Done',null);await z(400);A.displayFolder(I);await z(1000);A.gViewWrapper.showThreaded=false;await z(500);await choisir('Spam');o.push(A.document.querySelector('.ol-sans-objet')?.textContent);
  const v=A.messageBrowser.contentWindow;o.push(v.getComputedStyle(v.document.querySelector('#expandedsubjectBox > .header-row-value'),'::before').content);return o.join('|')""")
controle("message sans objet", r == '(No subject)|"(No subject)"', r)
r = m.js(LISTE + """const tip=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);const touche=async key=>{tip.beginInputTransactionForTests(w);const k=new w.KeyboardEvent('',{key,keyCode:{Alt:18,Escape:27}[key]??0});tip.keydown(k);tip.keyup(k);await z(200)};
  const P='extensions.modernribbon.touches',n=()=>D.querySelectorAll('#ol-touches > span').length;w.olMenus=0;w.addEventListener('DOMMenuBarActive',()=>w.olMenus++);Services.prefs.setBoolPref(P,true);await touche('Alt');o.push(n());await touche('v');o.push(D.querySelector('.ol-ruban-onglet[aria-selected=true]').textContent,n()>9);await touche('Escape');await touche('h');o.push(n()>20);w.olT=touche;return o.join()""")
photo(m, "1b-touches", "messenger.xhtml")
# Fonction éteinte : Alt ouvre la barre de menus de Thunderbird sous Windows et Linux. Allumée, jamais.
r += m.js("await w.olT('Escape');await w.olT('Escape');const o=[!!w.document.getElementById('ol-touches'),w.olMenus];Services.prefs.setBoolPref('extensions.modernribbon.touches',false);await w.olT('Alt');o.push(!!w.document.getElementById('ol-touches'),w.olMenus==(Services.appinfo.OS=='Darwin'?0:1));if(w.olMenus)await w.olT('Alt');delete w.olT;Services.prefs.clearUserPref('extensions.modernribbon.touches');return ','+o.join()")
controle("touches du ruban", r == "4,View,true,true,false,0,false,true", r)
# Barre de menus, sous Windows et Linux : dans le bandeau, entre l'aide et le bouton ≡, sans rien décaler. Sur Mac, elle est en haut de l'écran.
MENUS = """const D=w.document,B=D.getElementById('toolbar-menubar'),F=D.getElementById('menu_File'),q=x=>D.getElementById(x).getBoundingClientRect(),etat=()=>D.documentElement.getAttribute('ol-menus'),haut=()=>Math.round(q('ol-ruban').top-q('unifiedToolbarContainer').top),o=[];
  const tip=Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor),touche=async(key,keyCode)=>{tip.beginInputTransactionForTests(w);const k=new w.KeyboardEvent('',{key,keyCode});tip.keydown(k);tip.keyup(k);await z(400)};
  const sous=x=>D.elementFromPoint(x.left+x.width/2,x.top+x.height/2)?.closest('menu')?.id,bien=()=>{const f=q('menu_File'),h=q('helpMenu'),b=q('unifiedToolbarContainer');return f.left>=q('ol-aide-bouton').right&&h.right<=q('button-appmenu').left&&f.top>=b.top&&f.bottom<=b.top+44&&sous(f)=='menu_File'&&sous(h)=='helpMenu'};"""
MAC = sys.platform == "darwin"
r = m.js(MENUS + "o.push(haut(),etat());B.removeAttribute('autohide');await z(500);o.push(haut(),etat());if(Services.appinfo.OS!='Darwin')o.push(bien(),Math.round(D.querySelector('li[item-id=search-bar]').getBoundingClientRect().width)>=230);return o.join()")
photo(m, "1d-menus-toujours", "messenger.xhtml")
controle("barre de menus dans le bandeau", r == ("44,,44," if MAC else "44,,44,bandeau,true,true"), r)
if not MAC:
    # Alt montre les menus avec les lettres du ruban ; Alt encore les cache ; un clic sur File les garde le temps du menu.
    r = m.js(MENUS + "Services.prefs.setBoolPref('extensions.modernribbon.touches',true);B.setAttribute('autohide','true');B.setAttribute('inactive','true');await z(300);o.push(etat());await touche('Alt',18);o.push(etat(),!!D.getElementById('ol-touches'),bien());return o.join()")
    photo(m, "1e-menus-alt", "messenger.xhtml")
    m.js("Services.prefs.setIntPref('ui.systemUsesDarkTheme',1);await z(1200)")
    photo(m, "1e-menus-alt-sombre", "messenger.xhtml")
    m.js("Services.prefs.setIntPref('ui.systemUsesDarkTheme',0);await z(800)")
    r += m.js(MENUS + """await touche('Alt',18);o.push(etat(),!!D.getElementById('ol-touches'));await touche('Alt',18);await touche('Escape',27);o.push(etat());await touche('Alt',18);
      const f=q('menu_File'),clic=t=>w.synthesizeMouseEvent(t,f.left+f.width/2,f.top+f.height/2,{button:0,clickCount:1,buttons:t=='mousedown'?1:0},{isDOMEventSynthesized:true});clic('mousedown');clic('mouseup');await z(700);o.push(etat(),F.menupopup.state,!!D.getElementById('ol-touches'));return ','+o.join()""")
    photo(m, "1f-menu-ouvert", "messenger.xhtml")
    r += m.js(MENUS + "F.menupopup.hidePopup();await z(500);o.push(etat());return ','+o.join()")
    controle("menus avec Alt, puis un clic", r == ",bandeau,true,true,,false,,bandeau,open,false,", r)
    # Fenêtre étroite : la barre fixe s'efface, F10 l'amène par-dessus la recherche. Des noms longs, comme en français, sont comptés.
    r = m.js(MENUS + """B.removeAttribute('autohide');B.removeAttribute('inactive');w.resizeTo(940,820);await z(900);o.push(etat());await touche('F10',121);const h=q('helpMenu');o.push(etat(),sous(q('menu_File')),sous(h),h.right<=q('button-appmenu').left);return o.join()""")
    photo(m, "1g-menus-etroit", "messenger.xhtml")
    r += m.js(MENUS + """await touche('F10',121);o.push(etat());w.resizeTo(1400,820);const M=[...D.querySelectorAll('#mail-menubar > menu')].filter(x=>x.getClientRects().length),avant=M.map(x=>x.label);['Fichier','Édition','Affichage','Aller à','Message','Événements et tâches','Outils','Aide'].forEach((n,i)=>{if(M[i])M[i].label=n});await z(900);o.push(etat(),bien());w.olAvant=avant;return ','+o.join()""")
    photo(m, "1h-menus-longs", "messenger.xhtml")
    m.js(MENUS + "const M=[...D.querySelectorAll('#mail-menubar > menu')].filter(x=>x.getClientRects().length);w.olAvant.forEach((n,i)=>M[i].label=n);delete w.olAvant;Services.prefs.clearUserPref('extensions.modernribbon.touches');w.resizeTo(1280,820);await z(600)")
    controle("menus dans une fenêtre étroite", r == "etroit,dessus,menu_File,helpMenu,true,etroit,bandeau,true", r)
m.js(MENUS + "B.setAttribute('autohide','true');B.setAttribute('inactive','true');await z(300)")
r = m.js(LISTE + """D.querySelector('#ol-panneau-tabHome .ol-b-grand[data-nom=quickSteps]:not(.ol-ruban-resume)').click();const M=await attendre(()=>D.getElementById('ol-menu-bouton'));await z(300);M.children[0].doCommand();M.hidePopup();const d=await attendre(()=>D.querySelector('#ol-rapide .ol-d-ok')?.closest('dialog')),s=[...d.querySelectorAll('select')];
  ['nonlu','$label1','demain','deplacer'].forEach((v,i)=>{s[i].value=v;s[i].dispatchEvent(new w.Event('change'))});s[4].value=R.getChildNamed('Done').URI;s[4].dispatchEvent(new w.Event('change'));await z(300)""")
photo(m, "1c-action-rapide", "messenger.xhtml")
r = m.js(LISTE + """D.querySelector('#ol-rapide .ol-d-ok').click();await z(400);await choisir('Harbour');const n=A.gDBView.rowCount;D.querySelector('#ol-panneau-tabHome .ol-rapides .ol-b').click();await attendre(()=>[...R.getChildNamed('Done').messages].length);await z(700);const [h]=R.getChildNamed('Done').messages;o.push(n-A.gDBView.rowCount,h.mime2DecodedAuthor.split(' ')[0],h.isRead,/\\$label1/.test(h.getStringProperty('keywords')),h.isFlagged);return o.join()""")
controle("action rapide : non lu, catégorie, suivi, déplacer", r == "1,Harbour,false,true,true", r)
m.js(LISTE + REPONDRE + "await choisir('Spam');const [M,l]=await menu();repondre();w.setTimeout(()=>l.doCommand(),0);M.hidePopup();await z(50)")
time.sleep(3)
r = m.js(LISTE + """const L=A.MailServices.accounts.defaultAccount.incomingServer.getFilterList(null),T=R.getFolderWithFlags(Ci.nsMsgFolderFlags.Junk)??R.getFolderWithFlags(Ci.nsMsgFolderFlags.Trash);o.push(L.filterCount,L.getFilterAt(0)?.searchTerms.map(x=>x.termAsString).join(),[...T.messages].some(x=>/Spam/.test(x.author)));
  A.displayFolder(T);await z(1000);await choisir('Spam');const [M,l]=await menu();o.push(l.getAttribute('label'));l.doCommand();M.hidePopup();await z(300);o.push(L.filterCount);A.displayFolder(I);await z(700);return o.join('|')""")
controle("bloquer puis débloquer un expéditeur", r == "1|from,is,6@example.test|true|Unblock sender|0", r)
r = m.js("""const {cal}=w,{CalEvent}=ChromeUtils.importESModule('resource:///modules/CalEvent.sys.mjs'),c=cal.manager.getCalendars()[0],u=x=>x.getInTimezone(cal.dtz.UTC).icalString;const d=cal.dtz.now();d.minute+=10;const f=d.clone();f.minute+=30;
  await c.addItem(new CalEvent('BEGIN:VCALENDAR\\nVERSION:2.0\\nBEGIN:VEVENT\\nUID:rappel-essai\\nSUMMARY:Website launch\\nLOCATION:Meeting room 2\\nDTSTART:'+u(d)+'\\nDTEND:'+u(f)+'\\nBEGIN:VALARM\\nACTION:DISPLAY\\nTRIGGER:-PT60M\\nDESCRIPTION:x\\nEND:VALARM\\nEND:VEVENT\\nEND:VCALENDAR'));
  const a=await attendre(()=>[...Services.wm.getEnumerator(null)].find(x=>x.document.documentURI.includes('alarm-dialog')));await attendre(()=>a.document.querySelector('richlistitem'));await z(1000);return a.document.documentElement.scrollWidth-Math.ceil(a.innerWidth)""")
controle("fenêtre des rappels", isinstance(r, int) and r <= 1, r)  # 1 : arrondi, à 150 %
photo(m, "9c-rappels", "alarm-dialog")
m.js("[...Services.wm.getEnumerator(null)].find(x=>x.document.documentURI.includes('alarm-dialog')).close();await z(400)")

r = m.js("""const {AddonManager:A}=ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');const x=await A.getAddonByID('%s');await x.disable();await z(2000);const V=tm.currentAbout3Pane,n=w.document.querySelectorAll('[id^=ol-],[class^=ol-]').length+V.document.querySelectorAll('#folderTree [class^=ol-]').length,v=V.folderPane.activeModes.join();const replie=()=>w.document.getElementById('today-pane-panel').getAttribute('collapsedinmodes').split(',').includes('task'),o=[n,v,replie()];await x.enable();await z(2500);tm.switchToTab(tm.tabInfo.find(x=>x.mode.name=='tasks'));await z(800);o.push(replie());tm.switchToTab(0);return o.join(' ')""" % ID)
controle("désactivation sans trace", r == "0 all false true", r)
r = m.js("""return Services.console.getMessageArray().map(x=>{try{x.QueryInterface(Ci.nsIScriptError);return x.errorMessage+' @'+x.sourceName+':'+x.lineNumber}catch(e){return String(x.message||x)}}).filter(x=>/LookLikeOutlook|modern-ribbon/i.test(x)&&!/Layout was forced/.test(x)).slice(0,8).join('\\n')""")
controle("aucune erreur de l'extension", not r, r)
fermer(p, m)
shutil.rmtree(profil, ignore_errors=True)
print("\n" + (f"{len(rates)} contrôle(s) raté(s) : " + ", ".join(rates) if rates else "Tout est bon"))
sys.exit(bool(rates))
