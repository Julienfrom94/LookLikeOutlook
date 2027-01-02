#!/usr/bin/env python3
"""Refait les captures du README et du catalogue : python outils/captures.py <thunderbird> <xpi> <dossier> [numéros…]
Profil jetable, noms et messages inventés, 2400 × 1800 pixels. Avec des numéros (02 08), ne refait que celles-là.
Il faut un Thunderbird en anglais : dans une autre version, quelques mots restent dans sa langue."""
import base64, datetime, json, os, pathlib, sys

ICI = pathlib.Path(__file__).resolve().parent
VOULUES = sys.argv[4:]
sys.argv = [sys.argv[0], *sys.argv[1:4], "2"]  # « 2 » : l'échelle d'un écran Retina
os.environ.update(SANS_ECRAN="1", MOZ_HEADLESS_WIDTH="3200", MOZ_HEADLESS_HEIGHT="2400")
os.environ.setdefault("PORT", "28346")
source = (ICI.parent / "essais" / "systeme.py").read_text(encoding="utf-8")
PROFIL, MESSAGES, LANCER, ESSAIS = [source.index(x) for x in ("# ---------------------------------------------------------------- Profil", "MAILS = [", "def lancer():", "# ---------------------------------------------------------------- Essais")]
# Le profil de l'essai automatique, mais en ligne et au nom d'Alex Morgan.
exec(source[:MESSAGES].replace("Test User", "Alex Morgan").replace("me@example.test", "alex.morgan@example.test").replace('"offline.startup_state": 3, "network.online": False', '"offline.startup_state": 0, "extensions.modernribbon.accueil": "vu", "calendar.week.start": 1').replace('"mail.identity.id1.htmlSigText": "<b>Alex Morgan</b>", ', ""))

# ---------------------------------------------------------------- Messages
ALEX = "Alex Morgan <alex.morgan@example.test>"
QUI = {n: f"{n} <{n.split()[0].lower()}@example.test>" for n in ("Camille Laurent", "Hugo Petit", "Nadia Benali", "Harbour Studio", "Northwind Hosting", "City Hall", "Paul Girard", "Sofia Marin")}


def message(cle, qui, objet, texte, heures, parent="", cc="", piece="", lu=True, drapeau=False, cles="", invitation=""):
    d = maintenant - datetime.timedelta(hours=heures)
    statut = (1 if lu else 0) | (4 if drapeau else 0)
    e = f"From - {d:%a %b %d %H:%M:%S %Y}\nX-Mozilla-Status: {statut:04x}\nX-Mozilla-Status2: 00000000\n" + (f"X-Mozilla-Keys: {cles}\n" if cles else "")
    e += f"From: {QUI[qui]}\nTo: {ALEX}\n" + (f"Cc: {cc}\n" if cc else "") + f"Subject: {objet}\nDate: {d:%a, %d %b %Y %H:%M:%S} +0000\nMessage-ID: <{cle}@demo.example.test>\n"
    e += (f"In-Reply-To: <{parent}@demo.example.test>\nReferences: <{parent}@demo.example.test>\n" if parent else "") + "MIME-Version: 1.0\n"
    html = "".join(f"<p>{p}</p>" for p in texte.replace("\n- ", "<br>- ").split("\n\n")).replace("\n", "<br>")
    corps = f"Content-Type: text/html; charset=utf-8\n\n<html><body style=\"font-family:Arial\">{html}</body></html>\n"
    if invitation:
        corps = f"Content-Type: text/calendar; charset=utf-8; method=REQUEST\n\n{invitation}\n"
    if piece:
        faux = base64.encodebytes(b"x" * 184000).decode()
        corps = f"Content-Type: multipart/mixed; boundary=\"limite\"\n\n--limite\n{corps}\n--limite\nContent-Type: application/pdf; name=\"{piece}\"\nContent-Disposition: attachment; filename=\"{piece}\"\nContent-Transfer-Encoding: base64\n\n{faux}\n--limite--\n"
    return e + corps + "\n"


ici = datetime.datetime.now().astimezone()
lundi = (ici + datetime.timedelta(days=7 - ici.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)  # la semaine prochaine, entière
rdv = (lundi + datetime.timedelta(days=1, hours=14)).astimezone(datetime.timezone.utc)
INVITATION = "\n".join(["BEGIN:VCALENDAR", "PRODID:-//demo//EN", "VERSION:2.0", "METHOD:REQUEST", "BEGIN:VEVENT", "UID:demo-budget", f"DTSTAMP:{maintenant:%Y%m%dT%H%M%SZ}",
    "ORGANIZER;CN=Hugo Petit:mailto:hugo@example.test", "SUMMARY:Budget review", f"DTSTART:{rdv:%Y%m%dT%H%M%SZ}", f"DTEND:{rdv + datetime.timedelta(hours=1):%Y%m%dT%H%M%SZ}", "LOCATION:Room 4",
    "DESCRIPTION:Hello\\, please read the figures before the meeting.\\n\\n1. First quarter\\n2. Open questions",
    "ATTENDEE;CN=Alex Morgan;RSVP=TRUE;PARTSTAT=NEEDS-ACTION:mailto:alex.morgan@example.test", "ATTENDEE;CN=Camille Laurent;PARTSTAT=ACCEPTED:mailto:camille@example.test", "ATTENDEE;CN=Sofia Marin;PARTSTAT=TENTATIVE:mailto:sofia@example.test",
    "END:VEVENT", "END:VCALENDAR"])
RECUS = [
    message("a1", "Camille Laurent", "Website launch: schedule", "Hello Alex,\n\nHere is the schedule for the launch:\n\n- Monday: final texts\n- Tuesday: photos and home page\n- Thursday: tests with the whole team\n\nCould you check the dates and tell me if anything is missing?\n\nThanks,\nCamille", 74, piece="Launch plan.pdf"),
    message("a2", "Hugo Petit", "Re: Website launch: schedule", "The dates work for me. I can run the tests on Thursday morning.\n\nHugo", 50, "a1"),
    message("a3", "Nadia Benali", "Re: Website launch: schedule", "Perfect, I will send the last photos by Tuesday noon.\n\nNadia", 3, "a1", lu=False),
    message("b", "Harbour Studio", "Photos for the home page", "Hello,\n\nThe photos are ready. You will find the selection in the shared folder.\n\nKind regards,\nHarbour Studio", 5, cc=QUI["Camille Laurent"]),
    message("g", "Hugo Petit", "Invitation: Budget review", "", 7, invitation=INVITATION),
    message("c", "Northwind Hosting", "Your invoice is available", "Your invoice is available in your account.", 27, piece="Invoice.pdf"),
    message("d", "City Hall", "Business forum 2027", "Registration for the business forum is open until the end of the month.", 52, drapeau=True),
    message("e", "Paul Girard", "Thank you!", "Thank you for your help yesterday. The meeting went really well.", 76),
    message("f", "Sofia Marin", "Budget for the first quarter", "Hello Alex,\n\nPlease find the figures we discussed. The total stays within the limit.\n\nSofia", 98, cles="$label2", piece="Budget.pdf"),
]
(boite / "Inbox").write_text("".join(RECUS), encoding="utf-8")
for dossier in ("Drafts", "Sent", "Archives", "Clients", "Website"):
    (boite / dossier).write_text("", encoding="utf-8")
exec(source[LANCER:ESSAIS])

# ---------------------------------------------------------------- Agenda, tâches, dossiers
p, m = lancer()
dit = m.js("""const {AddonManager:A}=ChromeUtils.importESModule('resource://gre/modules/AddonManager.sys.mjs');const f=Cc['@mozilla.org/file/local;1'].createInstance(Ci.nsIFile);f.initWithPath(%s);
  const i=await A.getInstallForFile(f);await i.install();await z(1500);return i.addon.version+' '+i.addon.isActive""" % json.dumps(XPI))
print("extension", dit)
fermer(p, m)
p, m = lancer()
print("données", m.js("""const {cal}=ChromeUtils.importESModule('resource:///modules/calendar/calUtils.sys.mjs'),{CalEvent}=ChromeUtils.importESModule('resource:///modules/CalEvent.sys.mjs'),{CalTodo}=ChromeUtils.importESModule('resource:///modules/CalTodo.sys.mjs'),{CalAttendee}=ChromeUtils.importESModule('resource:///modules/CalAttendee.sys.mjs'),{MailServices:M}=ChromeUtils.importESModule('resource:///modules/MailServices.sys.mjs');
  const c=cal.manager.getCalendars()[0];c.name='Work';c.setProperty('disabled',false);c.setProperty('color','#0f6cbd');const ag={Work:c};
  for(const [n,k] of [['Team','#b146c2'],['Personal','#f7b500']]){const a=cal.manager.createCalendar('storage',Services.io.newURI('moz-storage-calendar://'));a.name=n;a.setProperty('color',k);cal.manager.registerCalendar(a);ag[n]=a}
  for(const a of Object.values(ag))a.setProperty('imip.identity.key',M.accounts.defaultAccount.defaultIdentity.key);
  const auj=cal.dtz.now(),lundi=auj.clone();lundi.day+=7-(auj.weekday+6)%7;const a=(base,j,h)=>{const d=base.clone();d.isDate=false;d.day+=j;d.hour=Math.floor(h);d.minute=(h%1)*60;d.second=0;return d};
  const E=[['Work',0,9,10,'Welcome new colleagues','Lobby'],['Work',0,14,15.5,'File review',''],['Work',1,11,12,'Catch-up with Nadia','Video call'],['Team',1,14,16,'Poster workshop','Harbour Studio'],['Work',2,9.5,10.5,'Budget, first quarter','Room 4'],['Personal',2,12,13.5,'Dentist',''],['Work',3,10,11.5,'Website launch: tests','https://meet.example.test/launch',1],['Team',3,15,16,'Team coffee','Kitchen'],['Work',4,9,10,'Weekly review','Room 4'],['Personal',4,13,16,'Quiet time','My office']];
  const pers=(n,e)=>{const x=new CalAttendee();x.id='mailto:'+(n=='Alex Morgan'?'alex.morgan':n.split(' ')[0].toLowerCase())+'@example.test';x.commonName=n;x.participationStatus=e;x.role='REQ-PARTICIPANT';return x};
  for(const [k,j,de,fin,titre,lieu,groupe] of E){const e=new CalEvent();e.title=titre;e.startDate=a(lundi,j,de);e.endDate=a(lundi,j,fin);if(lieu)e.setProperty('LOCATION',lieu);if(groupe){const o=pers('Alex Morgan','ACCEPTED');o.isOrganizer=true;e.organizer=o;for(const [n,s] of [['Camille Laurent','ACCEPTED'],['Hugo Petit','ACCEPTED'],['Nadia Benali','TENTATIVE'],['Sofia Marin','NEEDS-ACTION']])e.addAttendee(pers(n,s));e.setProperty('DESCRIPTION','Everyone tests one page and writes down what is unclear.')}await ag[k].addItem(e)}
  const T=[['Send the signed quote',-1,1],['Call the printer',0,0],['Check the home page photos',0,0,'Clients'],['Prepare the launch checklist',1,1,'Projects','Texts, photos, links and forms.\\n\\nShared folder: https://files.example.test/launch'],['Book the meeting room',1,0],['Write the newsletter',4,0,'Ideas'],['Renew the domain name',18,0]];
  for(const [titre,j,haute,categorie,notes] of T){const e=new CalTodo();e.title=titre;const d=a(auj,j,0);d.isDate=true;e.dueDate=d;if(haute)e.priority=1;if(categorie)e.setCategories([categorie]);if(notes)e.descriptionText=notes;await c.addItem(e)}
  // Les disponibilités qu'un serveur d'agenda donnerait.
  const pris={camille:[[9,10],[14,15.5]],hugo:[[8,9.5]],nadia:[[13,14]]};
  cal.freeBusyService.addProvider({QueryInterface:ChromeUtils.generateQI(['calIFreeBusyProvider']),getFreeBusyIntervals(qui,de,fin,types,suite){const n=qui.replace(/^mailto:|@.*/gi,'');const I=Ci.calIFreeBusyInterval,o=[];const un=(t,x,y)=>o.push({freeBusyType:t,calId:qui,interval:{start:x,end:y}});if(pris[n]){un(I.FREE,de,fin);for(const [x,y] of pris[n])un(n=='nadia'?I.BUSY_TENTATIVE:I.BUSY,a(lundi,3,x),a(lundi,3,y))}suite.onResult(null,o)}});
  const S=M.accounts.defaultAccount.incomingServer.rootFolder;for(const d of S.descendants)d.updateFolder(null);await z(1200);const A=tm.currentAbout3Pane,B=S.getChildNamed('Inbox');for(const n of ['Inbox','Clients'])S.getChildNamed(n).setFlag(Ci.nsMsgFolderFlags.Favorite);
  Services.prefs.setStringPref('extensions.modernribbon.recherches',JSON.stringify(['from:nadia is:unread','invoice date:2026','to:hugo subject:launch NOT budget']));
  w.resizeTo(1200,900);w.document.getElementById('today-pane-panel').setVisible(false);await z(500);for(const l of A.document.querySelectorAll('#folderTree li[data-server-type]'))if(l.querySelector('.name')?.textContent.startsWith('alex'))A.folderTree.expandRow(l);A.displayFolder(B);await z(1500);return [w.innerWidth,w.innerHeight,w.devicePixelRatio,B.getTotalMessages(false),S.descendants.map(x=>x.name)].join()"""))

# ---------------------------------------------------------------- Captures
BASE = "const {cal}=w;while(tm.tabInfo.length>1)tm.closeTab(tm.tabInfo.at(-1));tm.switchToTab(0);const A=tm.currentAbout3Pane;const lire=async re=>{const V=A.gDBView;A.threadTree.table.body.focus();A.threadTree.selectedIndex=-1;for(let i=0;i<V.rowCount;i++)if(re.test(V.getMsgHdrAt(i).mime2DecodedAuthor+V.getMsgHdrAt(i).mime2DecodedSubject)){A.threadTree.selectedIndex=i;break}await z(2200)};const theme=async n=>{if(Services.prefs.getIntPref('ui.systemUsesDarkTheme')!=n){Services.prefs.setIntPref('ui.systemUsesDarkTheme',n);await z(1200)}};"
FENETRE = "const f=await attendre(()=>Services.wm.getMostRecentWindow('%s'));"


def capture(nom, js, uri="messenger.xhtml", apres=""):
    if VOULUES and nom[:2] not in VOULUES:
        return
    print(nom, m.js(BASE + "await theme(%d);" % ("dark" in nom) + js), flush=True)
    photo(m, nom, uri)
    if apres:
        m.js(apres)


capture("01-mail", "await lire(/Harbour/)")
# Une fenêtre surgissante n'apparaît pas dans la photo : on en pose une copie au même endroit, avec sa vraie couleur de fond.
capture("02-search", """await lire(/Sofia/);const P=w.document.getElementById('ol-options-recherche'),C=w.document.querySelector('global-search-bar').shadowRoot.querySelector('input');
  C.focus();C.click();await attendre(()=>P.state=='open');const [de]=P.querySelectorAll('.ol-options-borne input');de.focus();de.value='sofia';de.dispatchEvent(new w.Event('input',{bubbles:true}));P.querySelectorAll('.ol-choix')[3].click();P.querySelectorAll('.ol-options-cases input')[1].click();C.focus();await z(300);
  const q=P.querySelector('.ol-palette-boite'),s=w.getComputedStyle(P.shadowRoot.querySelector('[part~=content]')),r=C.getBoundingClientRect(),d=w.document.createElementNS('http://www.w3.org/1999/xhtml','div'),k=q.cloneNode(true),cases=[...k.querySelectorAll('input')];
  [...q.querySelectorAll('input')].forEach((x,i)=>{cases[i].value=x.value;cases[i].checked=x.checked});d.className='ol-palette';d.style.cssText='position:fixed;z-index:99;left:'+r.left+'px;top:'+(r.bottom+4)+'px;background:'+s.backgroundColor+';border:1px solid '+s.borderTopColor+';border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.2)';
  P.hidePopup();await z(300);P.id='ol-autre';d.id='ol-options-recherche';d.append(k);w.document.documentElement.append(d);await z(400);return C.value+' '+s.backgroundColor""",
        apres="const d=w.document;d.querySelector('div#ol-options-recherche').remove();d.getElementById('ol-autre').id='ol-options-recherche';d.querySelector('global-search-bar').shadowRoot.querySelector('input').value='';await z(200)")
capture("03-conversation-dark", "await lire(/Website/);await z(1200);return A.document.querySelectorAll('.ol-fil article').length")
capture("04-compose", "w.MsgNewMessage(null);" + FENETRE % "msgcompose" + """await attendre(()=>f.gMsgCompose?.editor&&f.document.querySelector('.ol-envoyer'));await z(900);f.resizeTo(1200,900);const d=f.document,s=d.getElementById('msgSubject');s.value='Schedule for the launch';s.dispatchEvent(new f.Event('input'));f.addressRowAddRecipientsArray(d.getElementById('addressRowTo'),['Camille Laurent <camille@example.test>','Hugo Petit <hugo@example.test>']);
  const dossier=Services.dirsvc.get('ProfD',Ci.nsIFile);dossier.append('Launch plan.pdf');await IOUtils.write(dossier.path,new Uint8Array(184000));await f.AddAttachments([f.FileToAttachment(dossier)]);await z(500);
  const e=f.GetCurrentEditor(),b=e.document.body;b.innerHTML='<p>Hello both,</p><p>Here is the <b>final schedule</b> for the launch:</p><table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:70%"><tr style="background-color:#deecf9"><td><b>Day</b></td><td><b>Task</b></td><td><b>Who</b></td></tr><tr><td>Monday</td><td>Final texts</td><td>Camille</td></tr><tr><td>Tuesday</td><td>Photos and home page</td><td>Nadia</td></tr><tr><td>Thursday</td><td>Tests with the whole team</td><td>Hugo</td></tr></table><p><span style="background-color:#ffff00">Please confirm Thursday before noon.</span></p><ul><li>The plan is attached.</li><li>The photos are in the shared folder.</li></ul><p>Kind regards,<br>Alex</p>';
  d.getElementById('attachmentBucket').clearSelection();d.getElementById('messageEditor').focus();e.selection.collapse(b.querySelector('p').firstChild,5);await z(900);return f.innerWidth""", "messengercompose.xhtml", FENETRE % "msgcompose" + "f.gContentChanged=false;f.close();await z(400)")
capture("05-calendar", """tm.openTab('calendar');await z(1500);w.switchToView('week');const d=cal.dtz.now();d.day+=7-(d.weekday+6)%7;w.goToDate(d);const b=await attendre(()=>[...w.document.querySelectorAll('#view-box calendar-event-box')].find(x=>/tests/.test(x.mOccurrence?.title)&&x.getClientRects().length));await z(900);
  const r=b.getBoundingClientRect();for(const t of ['mousedown','mouseup','click'])b.dispatchEvent(new w.MouseEvent(t,{bubbles:true,cancelable:true,composed:true,view:w,button:0,detail:1,clientX:r.left+9,clientY:r.top+6}));await attendre(()=>w.document.getElementById('ol-fiche'));await z(600)""",
        apres="w.document.querySelector('#ol-fiche .ol-fi-tete').lastElementChild.click();await z(300)")
REUNION = """let e;for(const c of cal.manager.getCalendars())for(const x of await c.getItemsAsArray(Ci.calICalendar.ITEM_FILTER_ALL_ITEMS,0,null,null))if(/tests/.test(x.title))e=x;w.setTimeout(()=>w.modifyEventWithDialog(e,false),0);""" + FENETRE % "Calendar:EventDialog" + "const g=await attendre(()=>{const g=f.document.getElementById('calendar-item-panel-iframe')?.contentWindow;return g?.document.documentElement.hasAttribute('ol-onglet')&&g});f.resizeTo(1200,900);await z(1500);g.document.getElementById('item-title').setSelectionRange(0,0);"
FERMER = FENETRE % "Calendar:EventDialog" + "f.document.getElementById('calendar-item-panel-iframe').contentWindow.gConfirmCancel=false;f.close();await z(500)"
capture("06-meeting", REUNION + "return f.innerWidth", "event-dialog.xhtml", FERMER)
capture("07-scheduling", REUNION + "g.document.getElementById('ol-ev-o-planning').click();await z(2500);return g.document.querySelectorAll('.ol-ev-bloc').length", "event-dialog.xhtml", FERMER)
capture("08-tasks", """tm.openTab('tasks');await z(1500);w.taskViewUpdate('open');const l=await attendre(()=>[...w.document.querySelectorAll('.ol-ta-ligne')].find(x=>/checklist/.test(x.textContent)));l.click();await z(900);return w.document.querySelectorAll('.ol-ta-ligne').length""")
capture("09-invitation", "await lire(/Budget review/);await z(1500);return !!A.messageBrowser.contentDocument.getElementById('ol-invitation')")
capture("10-message", "await lire(/Sofia/);w.MsgOpenNewWindowForMessage(A.gDBView.getSelectedMsgHdrs()[0]);" + FENETRE % "mail:messageWindow" + "await attendre(()=>f.document.getElementById('ol-ruban'));f.resizeTo(1200,900);await z(2500);return f.innerWidth", "messageWindow.xhtml", FENETRE % "mail:messageWindow" + "f.close();await z(400)")
capture("11-undo-send", "await lire(/Harbour/);Services.prefs.setIntPref('extensions.modernribbon.delaiEnvoi',10);w.MsgNewMessage(null);" + FENETRE % "msgcompose" + """await attendre(()=>f.gMsgCompose?.editor&&f.document.querySelector('.ol-envoyer'));await z(900);const d=f.document,s=d.getElementById('msgSubject');s.value='Schedule for the launch';s.dispatchEvent(new f.Event('input'));
  f.addressRowAddRecipientsArray(d.getElementById('addressRowTo'),['Camille Laurent <camille@example.test>']);await z(500);d.querySelector('.ol-envoyer').click();await attendre(()=>w.document.querySelector('.ol-attente'));await z(2200);return w.document.querySelector('.ol-envoi-compte').textContent""",
        apres="w.document.querySelector('.ol-envoi-annuler').click();await z(400);" + FENETRE % "msgcompose" + "f.gContentChanged=false;f.gMsgCompose.bodyModified=false;f.close();await z(400)")
fermer(p, m)
shutil.rmtree(profil, ignore_errors=True)
