#!/usr/bin/env python3
"""Ajoute ou met à jour les textes du ruban et des réunions périodiques dans les 7 langues."""
import json
from pathlib import Path
D=Path(__file__).resolve().parent.parent/"extension/_locales"
L=["fr","en","it","de","es","ru","zh_CN"]
T="""
tabHome|Accueil|Home|Home|Start|Inicio|Главная|开始
tabSendReceive|Envoi/réception|Send / Receive|Invia/Ricevi|Senden/Empfangen|Enviar y recibir|Отправка и получение|发送/接收
tabFolder|Dossier|Folder|Cartella|Ordner|Carpeta|Папка|文件夹
tabView|Affichage|View|Visualizza|Ansicht|Vista|Вид|视图
grpNew|Nouveau|New|Nuovo|Neu|Nuevo|Создать|新建
grpDelete|Supprimer|Delete|Elimina|Löschen|Eliminar|Удалить|删除
grpReport|Signaler|Report|Segnala|Melden|Informar|Сообщить|报告
grpRespond|Répondre|Respond|Rispondi|Antworten|Responder|Ответить|答复
grpMove|Déplacer|Move|Sposta|Verschieben|Mover|Переместить|移动
grpFlags|Indicateurs|Tags|Contrassegni|Markierungen|Etiquetas|Теги|标记
grpFind|Rechercher|Find|Trova|Suchen|Buscar|Найти|查找
grpSendReceive|Envoyer et recevoir|Send & Receive|Invia e ricevi|Senden und Empfangen|Enviar y recibir|Отправка и получение|发送和接收
grpConnection|Connexion|Connection|Connessione|Verbindung|Conexión|Подключение|连接
grpActions|Actions|Actions|Azioni|Aktionen|Acciones|Действия|操作
grpProperties|Propriétés|Properties|Proprietà|Eigenschaften|Propiedades|Свойства|属性
grpMessages|Messages|Messages|Messaggi|Nachrichten|Mensajes|Сообщения|邮件
grpArrange|Réorganisation|Arrangement|Disposizione|Anordnung|Organización|Упорядочение|排列
grpLayout|Disposition|Layout|Layout|Layout|Diseño|Макет|布局
grpZoom|Zoom|Zoom|Zoom|Zoom|Zoom|Масштаб|缩放
newMail|Nouveau courrier|New email|Nuovo messaggio|Neue E-Mail|Nuevo correo|Новое сообщение|新建邮件
newItems|Nouveaux éléments|New items|Nuovi elementi|Neue Elemente|Nuevos elementos|Новые элементы|新建项目
newEvent|Rendez-vous ou réunion|Appointment or meeting|Appuntamento o riunione|Termin oder Besprechung|Cita o reunión|Встреча или собрание|约会或会议
newTask|Tâche|Task|Attività|Aufgabe|Tarea|Задача|任务
newContact|Contact|Contact|Contatto|Kontakt|Contacto|Контакт|联系人
clearFolder|Vider la corbeille|Empty trash|Svuota cestino|Papierkorb leeren|Vaciar papelera|Очистить корзину|清空已删除邮件
junk|Indésirable|Junk|Indesiderata|Junk|No deseado|Спам|垃圾邮件
replyMeeting|Répondre par une réunion|Reply with meeting|Rispondi con riunione|Mit Besprechung antworten|Responder con una reunión|Ответить собранием|答复并安排会议
forwardAttached|Transférer en pièce jointe|Forward as attachment|Inoltra come allegato|Als Anlage weiterleiten|Reenviar como datos adjuntos|Переслать как вложение|作为附件转发
redirect|Rediriger|Redirect|Reindirizza|Umleiten|Redirigir|Перенаправить|重定向
move|Déplacer|Move|Sposta|Verschieben|Mover|Переместить|移动
moveAgain|Déplacer à nouveau|Move again|Sposta di nuovo|Erneut verschieben|Mover otra vez|Переместить ещё раз|再次移动
readUnread|Non lu/Lu|Unread/Read|Da leggere/Letto|Ungelesen/Gelesen|No leído/Leído|Не прочитано/Прочитано|未读/已读
markMenu|Marquer|Mark|Segna|Markieren|Marcar|Пометить|标记为
filterMail|Filtrer le courrier|Filter email|Filtra posta|E-Mail filtern|Filtrar correo|Фильтр почты|筛选邮件
addressBook|Carnet d’adresses|Address book|Rubrica|Adressbuch|Libreta de direcciones|Адресная книга|通讯簿
getAll|Tout envoyer et recevoir|Send/Receive all|Invia/Ricevi tutto|Alle senden/empfangen|Enviar y recibir todo|Все папки|全部发送/接收
getAccount|Ce compte seulement|This account only|Solo questo account|Nur dieses Konto|Solo esta cuenta|Только эта учётная запись|仅此帐户
sendUnsent|Envoyer les messages en attente|Send unsent messages|Invia messaggi in attesa|Nicht gesendete senden|Enviar mensajes pendientes|Отправить неотправленные|发送未发邮件
markAllRead|Tout marquer comme lu|Mark all as read|Segna tutto come letto|Alle als gelesen markieren|Marcar todo como leído|Пометить все как прочитанные|全部标为已读
workOffline|Travailler hors connexion|Work offline|Lavora offline|Offline arbeiten|Trabajar sin conexión|Автономная работа|脱机工作
newFolder|Nouveau dossier|New folder|Nuova cartella|Neuer Ordner|Nueva carpeta|Новая папка|新建文件夹
newSearchFolder|Nouveau dossier de recherche|New search folder|Nuova cartella ricerche|Neuer Suchordner|Nueva carpeta de búsqueda|Новая папка поиска|新建搜索文件夹
renameFolder|Renommer le dossier|Rename folder|Rinomina cartella|Ordner umbenennen|Cambiar nombre de carpeta|Переименовать папку|重命名文件夹
deleteFolder|Supprimer le dossier|Delete folder|Elimina cartella|Ordner löschen|Eliminar carpeta|Удалить папку|删除文件夹
compactFolder|Compacter le dossier|Compact folder|Compatta cartella|Ordner komprimieren|Compactar carpeta|Сжать папку|压缩文件夹
folderProperties|Propriétés du dossier|Folder properties|Proprietà cartella|Ordnereigenschaften|Propiedades de la carpeta|Свойства папки|文件夹属性
showConversations|Afficher en tant que conversations|Show as conversations|Mostra come conversazioni|Als Unterhaltungen anzeigen|Mostrar como conversaciones|Показать как беседы|显示为对话
conversationSettings|Paramètres de conversation|Conversation settings|Impostazioni conversazione|Unterhaltungseinstellungen|Configuración de la conversación|Параметры беседы|对话设置
byDate|Date|Date|Data|Datum|Fecha|Дата|日期
bySender|De|From|Da|Von|De|От|发件人
bySubject|Objet|Subject|Oggetto|Betreff|Asunto|Тема|主题
byCategory|Catégories|Categories|Categorie|Kategorien|Categorías|Категории|类别
bySize|Taille|Size|Dimensione|Größe|Tamaño|Размер|大小
byFlag|Indicateur|Flag|Contrassegno|Kennzeichnung|Marca|Флажок|标志
reverseSort|Inverser le tri|Reverse sort|Inverti ordinamento|Umgekehrte Sortierung|Orden inverso|Обратный порядок|反向排序
expandAll|Tout développer|Expand all|Espandi tutto|Alle erweitern|Expandir todo|Развернуть все|全部展开
collapseAll|Tout réduire|Collapse all|Comprimi tutto|Alle reduzieren|Contraer todo|Свернуть все|全部折叠
tighter|Espacement plus étroit|Use tighter spacing|Spaziatura ridotta|Engerer Abstand|Espaciado más estrecho|Уменьшить интервалы|使用更紧凑的间距
folderPane|Volet Dossiers|Folder pane|Riquadro cartelle|Ordnerbereich|Panel de carpetas|Область папок|文件夹窗格
paneNormal|Normal|Normal|Normale|Normal|Normal|Обычный|普通
favorites|Favoris|Favorites|Preferiti|Favoriten|Favoritos|Избранное|收藏夹
allAccounts|Tous les comptes|All accounts|Tutti gli account|Alle Konten|Todas las cuentas|Все учётные записи|所有帐户
eachAccount|Chaque compte|Each account|Ogni account|Einzelne Konten|Cada cuenta|Каждая учётная запись|各个帐户
showInFavorites|Afficher dans les Favoris|Show in Favorites|Mostra nei Preferiti|In Favoriten anzeigen|Mostrar en Favoritos|Показывать в избранном|在收藏夹中显示
favoritesEmpty|Clic droit sur un dossier pour l’ajouter ici|Right-click a folder to add it here|Clic destro su una cartella per aggiungerla qui|Rechtsklick auf einen Ordner, um ihn hier hinzuzufügen|Clic derecho en una carpeta para añadirla aquí|Щёлкните папку правой кнопкой, чтобы добавить её сюда|右键单击文件夹可将其添加到此处
hideSection|Masquer ce bloc|Hide this section|Nascondi questa sezione|Diesen Abschnitt ausblenden|Ocultar esta sección|Скрыть этот раздел|隐藏此部分
readingPane|Volet de lecture|Reading pane|Riquadro di lettura|Lesebereich|Panel de lectura|Область чтения|阅读窗格
todayPane|Panneau « Aujourd’hui »|Today pane|Riquadro Oggi|Tagesplan|Panel de hoy|Панель «Сегодня»|今日窗格
paneRight|À droite|Right|A destra|Rechts|Derecha|Справа|靠右
paneBottom|En bas|Bottom|In basso|Unten|Abajo|Снизу|底部
paneOff|Désactivé|Off|Disattivato|Aus|Desactivado|Отключить|关闭
zoomIn|Agrandir|Zoom in|Ingrandisci|Vergrößern|Acercar|Увеличить|放大
zoomOut|Réduire|Zoom out|Riduci|Verkleinern|Alejar|Уменьшить|缩小
zoomReset|Taille normale|Actual size|Dimensioni reali|Originalgröße|Tamaño real|Обычный размер|实际大小
ribbonOptions|Options d’affichage du ruban|Ribbon display options|Opzioni di visualizzazione barra multifunzione|Menüband-Anzeigeoptionen|Opciones de presentación de la cinta|Параметры отображения ленты|功能区显示选项
ribbonLayout|Disposition du ruban|Ribbon layout|Layout barra multifunzione|Menübandlayout|Diseño de la cinta|Макет ленты|功能区布局
ribbonClassic|Ruban classique|Classic ribbon|Barra multifunzione classica|Klassisches Menüband|Cinta clásica|Классическая лента|经典功能区
ribbonSimplified|Ruban simplifié|Simplified ribbon|Barra multifunzione semplificata|Vereinfachtes Menüband|Cinta simplificada|Упрощённая лента|简化功能区
ribbonShow|Afficher le ruban|Show ribbon|Mostra barra multifunzione|Menüband anzeigen|Mostrar la cinta|Показывать ленту|显示功能区
ribbonFullScreen|Mode plein écran|Full-screen mode|Modalità schermo intero|Vollbildmodus|Modo de pantalla completa|Полноэкранный режим|全屏模式
ribbonTabsOnly|Afficher les onglets uniquement|Show tabs only|Mostra solo schede|Nur Registerkarten anzeigen|Mostrar solo pestañas|Показывать только вкладки|仅显示选项卡
ribbonAlways|Toujours afficher le ruban|Always show ribbon|Mostra sempre barra multifunzione|Menüband immer anzeigen|Mostrar siempre la cinta|Всегда показывать ленту|始终显示功能区
meetingOccurrence|Occurrence de réunion|Meeting occurrence|Occorrenza riunione|Besprechungsinstanz|Instancia de reunión|Экземпляр собрания|会议实例
meetingSeries|Série de réunions|Meeting series|Serie di riunioni|Besprechungsserie|Serie de reuniones|Ряд собраний|会议系列
appointmentOccurrence|Occurrence de rendez-vous|Appointment occurrence|Occorrenza appuntamento|Termininstanz|Instancia de cita|Экземпляр встречи|约会实例
appointmentSeries|Série de rendez-vous|Appointment series|Serie di appuntamenti|Terminserie|Serie de citas|Ряд встреч|约会系列
invAccepted|$1 a accepté l’invitation|$1 accepted the invitation|$1 ha accettato l’invito|$1 hat die Einladung angenommen|$1 ha aceptado la invitación|$1: приглашение принято|$1 已接受邀请
invTentative|$1 a répondu « Provisoire »|$1 replied “Tentative”|$1 ha risposto “Provvisorio”|$1 hat mit „Mit Vorbehalt“ geantwortet|$1 ha respondido «Provisional»|$1: ответ «Под вопросом»|$1 已答复“暂定”
invDeclined|$1 a refusé l’invitation|$1 declined the invitation|$1 ha rifiutato l’invito|$1 hat die Einladung abgelehnt|$1 ha rechazado la invitación|$1: приглашение отклонено|$1 已拒绝邀请
invDelegated|$1 a délégué l’invitation|$1 delegated the invitation|$1 ha delegato l’invito|$1 hat die Einladung delegiert|$1 ha delegado la invitación|$1: приглашение передано другому участнику|$1 已委派邀请
invCounter|$1 propose un autre horaire|$1 proposes a new time|$1 propone un nuovo orario|$1 schlägt eine andere Zeit vor|$1 propone otra hora|$1 предлагает другое время|$1 建议新时间
invCounterRefused|$1 n’a pas retenu l’horaire proposé|$1 declined the proposed time|$1 ha rifiutato l’orario proposto|$1 hat die vorgeschlagene Zeit abgelehnt|$1 ha rechazado la hora propuesta|$1: предложенное время отклонено|$1 已拒绝建议的时间
invCancelled|Cette réunion a été annulée|This meeting has been cancelled|Questa riunione è stata annullata|Diese Besprechung wurde abgesagt|Esta reunión se ha cancelado|Это собрание отменено|此会议已取消
invRequest|Invitation de $1|Invitation from $1|Invito da $1|Einladung von $1|Invitación de $1|Приглашение: $1|来自 $1 的邀请
joinMeeting|Rejoindre la réunion|Join the meeting|Partecipa alla riunione|An Besprechung teilnehmen|Unirse a la reunión|Присоединиться к собранию|加入会议
macContact|Ce contact vient du carnet d’adresses du Mac. Thunderbird peut le lire, pas le modifier.|This contact comes from the Mac address book. Thunderbird can read it but not change it.|Questo contatto proviene dalla rubrica del Mac. Thunderbird può leggerlo, non modificarlo.|Dieser Kontakt stammt aus dem Mac-Adressbuch. Thunderbird kann ihn lesen, aber nicht ändern.|Este contacto procede de la libreta de direcciones del Mac. Thunderbird puede leerlo, pero no modificarlo.|Этот контакт взят из адресной книги Mac. Thunderbird может его читать, но не изменять.|此联系人来自 Mac 通讯录。Thunderbird 可以读取，但无法修改。
readOnlyContact|Le carnet « $1 » est en lecture seule : ce contact ne peut pas y être modifié.|The address book “$1” is read-only: this contact cannot be changed there.|La rubrica “$1” è di sola lettura: questo contatto non può essere modificato.|Das Adressbuch „$1“ ist schreibgeschützt: Dieser Kontakt kann dort nicht geändert werden.|La libreta «$1» es de solo lectura: este contacto no se puede modificar en ella.|Адресная книга «$1» доступна только для чтения: изменить этот контакт в ней нельзя.|通讯簿“$1”为只读：无法在其中修改此联系人。
editInContacts|Modifier dans Contacts|Edit in Contacts|Modifica in Contatti|In „Kontakte“ bearbeiten|Editar en Contactos|Изменить в «Контактах»|在“通讯录”中编辑
copyToEdit|Copier dans Thunderbird et modifier|Copy to Thunderbird and edit|Copia in Thunderbird e modifica|In Thunderbird kopieren und bearbeiten|Copiar en Thunderbird y editar|Скопировать в Thunderbird и изменить|复制到 Thunderbird 并编辑
pickTitle|Choisir les participants et les salles|Select attendees and rooms|Seleziona partecipanti e sale|Teilnehmer und Räume auswählen|Seleccionar asistentes y salas|Выбор участников и помещений|选择与会者和会议室
pickSearch|Rechercher un nom ou une adresse|Search a name or address|Cerca un nome o un indirizzo|Name oder Adresse suchen|Buscar un nombre o una dirección|Поиск имени или адреса|搜索姓名或地址
pickEmpty|Aucun contact trouvé. Vous pouvez écrire l’adresse ci-dessous.|No contact found. You can type the address below.|Nessun contatto trovato. Puoi scrivere l’indirizzo qui sotto.|Kein Kontakt gefunden. Sie können die Adresse unten eingeben.|No se encontró ningún contacto. Puede escribir la dirección abajo.|Контакты не найдены. Адрес можно ввести ниже.|未找到联系人。您可以在下方输入地址。
convBySort|Grouper par critère de tri|Group by sort|Raggruppa per criterio di ordinamento|Nach Sortierung gruppieren|Agrupar por criterio de orden|Группировать по критерию сортировки|按排序方式分组
convSingle|Messages séparés|Separate messages|Messaggi separati|Getrennte Nachrichten|Mensajes separados|Отдельные письма|分开显示邮件
badAddressClose|« $1 » n’est pas une adresse connue : cette personne ne sera pas invitée. Fermer quand même ?|“$1” is not a known address: this person will not be invited. Close anyway?|“$1” non è un indirizzo conosciuto: questa persona non sarà invitata. Chiudere comunque?|„$1“ ist keine bekannte Adresse: Diese Person wird nicht eingeladen. Trotzdem schließen?|«$1» no es una dirección conocida: no se invitará a esta persona. ¿Cerrar de todos modos?|«$1» не является известным адресом: этот участник не будет приглашён. Всё равно закрыть?|“$1”不是已知地址：不会邀请此人。仍要关闭吗？
formatText|Format du texte|Format Text|Formato testo|Text formatieren|Formato de texto|Формат текста|设置文本格式
cancelInvite|Annuler l’invitation|Cancel invitation|Annulla invito|Einladung abbrechen|Cancelar invitación|Отменить приглашение|取消邀请
grpCategorize|Classer|Categorize|Categorizza|Kategorisieren|Clasificar|Категория|分类
beforeStart|$1 avant le début|$1 before the start|$1 prima dell’inizio|$1 vor Beginn|$1 antes del inicio|за $1 до начала|开始前 $1
accept|Accepter|Accept|Accetta|Zusagen|Aceptar|Принять|接受
decline|Refuser|Decline|Rifiuta|Ablehnen|Rechazar|Отклонить|拒绝
edit|Modifier|Edit|Modifica|Bearbeiten|Editar|Изменить|编辑
open|Ouvrir|Open|Apri|Öffnen|Abrir|Открыть|打开
close|Fermer|Close|Chiudi|Schließen|Cerrar|Закрыть|关闭
invUpdated|$1 a modifié cette réunion|$1 updated this meeting|$1 ha modificato questa riunione|$1 hat diese Besprechung geändert|$1 ha modificado esta reunión|$1: собрание изменено|$1 已更新此会议
conflictWith|En conflit avec : $1|Conflicts with: $1|In conflitto con: $1|Konflikt mit: $1|En conflicto con: $1|Пересекается с: $1|与以下事件冲突：$1
saveSends|Enregistrer enverra aussi un message aux participants.|Saving will also send a message to the attendees.|Il salvataggio invierà anche un messaggio ai partecipanti.|Beim Speichern wird auch eine Nachricht an die Teilnehmer gesendet.|Al guardar también se enviará un mensaje a los asistentes.|При сохранении участникам также будет отправлено сообщение.|保存时还会向与会者发送消息。
tabMessage|Message|Message|Messaggio|Nachricht|Mensaje|Сообщение|邮件
clearCategories|Effacer toutes les catégories|Clear all categories|Cancella tutte le categorie|Alle Kategorien löschen|Borrar todas las categorías|Очистить все категории|清除所有类别
calendar|Agenda|Calendar|Calendario|Kalender|Calendario|Календарь|日历
optWriting|Rédaction|Writing|Scrittura|Verfassen|Redacción|Создание писем|撰写
optBullets|Créer une liste à puces quand une ligne commence par un tiret et une espace (« - texte », puis Entrée)|Start a bulleted list when a line begins with a hyphen and a space (“- text”, then Enter)|Creare un elenco puntato quando una riga inizia con un trattino e uno spazio (“- testo”, poi Invio)|Eine Aufzählung beginnen, wenn eine Zeile mit Bindestrich und Leerzeichen anfängt („- Text“, dann Eingabetaste)|Crear una lista con viñetas cuando una línea empieza por un guion y un espacio («- texto» y luego Intro)|Начинать маркированный список, если строка начинается с дефиса и пробела («- текст», затем Enter)|当一行以连字符和空格开头时创建项目符号列表（输入“- 文本”后按 Enter）
bulletsMenu|Options des puces automatiques|Automatic bullets options|Opzioni degli elenchi puntati automatici|Optionen für automatische Aufzählungen|Opciones de viñetas automáticas|Параметры автоматических маркеров|自动项目符号选项
bulletsUndo|Annuler les puces automatiques|Undo automatic bullets|Annulla elenco puntato automatico|Automatische Aufzählung rückgängig machen|Deshacer viñetas automáticas|Отменить автоматические маркеры|撤消自动项目符号
bulletsNever|Ne plus créer de puces automatiquement|Stop automatically creating bulleted lists|Non creare più elenchi puntati automatici|Aufzählungen nicht mehr automatisch erstellen|Dejar de crear viñetas automáticamente|Больше не создавать маркированные списки автоматически|不再自动创建项目符号列表
optBulletsNote|Pour garder le tiret une seule fois, annulez juste après (Ctrl+Z, ou Cmd+Z sur Mac).|To keep the hyphen just once, undo right afterwards (Ctrl+Z, or Cmd+Z on a Mac).|Per mantenere il trattino una sola volta, annulla subito dopo (Ctrl+Z, o Cmd+Z su Mac).|Um den Bindestrich nur dieses Mal zu behalten, machen Sie den Schritt direkt danach rückgängig (Strg+Z, auf dem Mac Cmd+Z).|Para conservar el guion solo esta vez, deshaga justo después (Ctrl+Z, o Cmd+Z en Mac).|Чтобы оставить дефис только в этот раз, сразу отмените действие (Ctrl+Z или Cmd+Z на Mac).|如果只想这一次保留连字符，请立即撤销（Ctrl+Z，Mac 上为 Cmd+Z）。
optLinks|Transformer en lien une adresse de site ou de courriel, suivie d’une espace ou d’Entrée|Turn a web or email address into a link when it is followed by a space or Enter|Trasformare in collegamento un indirizzo web o e-mail seguito da uno spazio o da Invio|Web- und E-Mail-Adressen in Links umwandeln, wenn ein Leerzeichen oder die Eingabetaste folgt|Convertir en vínculo una dirección web o de correo seguida de un espacio o de Intro|Превращать адрес сайта или почты в ссылку после пробела или Enter|输入网址或邮箱地址后按空格或 Enter 时自动转为链接
optLinksNote|Sans cette option, l’adresse reste du texte pendant que vous écrivez. Thunderbird en fait tout de même un lien au moment de l’envoi.|Without this option, the address stays plain text while you write. Thunderbird still turns it into a link when the message is sent.|Senza questa opzione, l’indirizzo resta testo mentre scrivi. Thunderbird lo trasforma comunque in collegamento al momento dell’invio.|Ohne diese Option bleibt die Adresse beim Schreiben normaler Text. Thunderbird macht beim Senden trotzdem einen Link daraus.|Sin esta opción, la dirección sigue siendo texto mientras escribe. Thunderbird la convierte igualmente en vínculo al enviar el mensaje.|Без этого параметра адрес остаётся текстом, пока вы пишете. При отправке Thunderbird всё равно превращает его в ссылку.|关闭此选项后，撰写时地址保持为普通文本，但 Thunderbird 仍会在发送时将其转为链接。
linksMenu|Options des liens automatiques|Automatic links options|Opzioni dei collegamenti automatici|Optionen für automatische Links|Opciones de vínculos automáticos|Параметры автоматических ссылок|自动链接选项
linksUndo|Annuler le lien automatique|Undo automatic link|Annulla collegamento automatico|Automatischen Link rückgängig machen|Deshacer vínculo automático|Отменить автоматическую ссылку|撤消自动链接
linksNever|Ne plus créer de liens automatiquement|Stop automatically creating links|Non creare più collegamenti automatici|Links nicht mehr automatisch erstellen|Dejar de crear vínculos automáticamente|Больше не создавать ссылки автоматически|不再自动创建链接
taskAdd|Ajouter une tâche|Add a task|Aggiungi un’attività|Aufgabe hinzufügen|Agregar una tarea|Добавить задачу|添加任务
taskAddButton|Ajouter|Add|Aggiungi|Hinzufügen|Agregar|Добавить|添加
taskDue|Échéance|Due date|Scadenza|Fälligkeit|Vencimiento|Срок|截止日期
taskOverdue|En retard|Overdue|In ritardo|Überfällig|Con retraso|Просрочено|已逾期
taskLater|Plus tard|Later|Più avanti|Später|Más adelante|Позже|以后
taskCompleted|Terminées|Completed|Completate|Erledigt|Completadas|Завершённые|已完成
taskSort|Trier|Sort|Ordina|Sortieren|Ordenar|Сортировка|排序
taskImportance|Importance|Importance|Priorità|Wichtigkeit|Importancia|Важность|重要性
taskNormal|Importance normale|Normal importance|Priorità normale|Normale Wichtigkeit|Importancia normal|Обычная важность|普通重要性
taskTitle|Titre|Title|Titolo|Titel|Título|Название|标题
taskCreated|Date de création|Creation date|Data di creazione|Erstellungsdatum|Fecha de creación|Дата создания|创建日期
taskCreatedOn|Créée : $1|Created: $1|Creata: $1|Erstellt: $1|Creada: $1|Создано: $1|创建时间：$1
taskDoneOn|Terminée : $1|Completed: $1|Completata: $1|Erledigt: $1|Completada: $1|Завершено: $1|完成时间：$1
taskNotes|Notes|Notes|Note|Notizen|Notas|Заметки|备注
taskAddNote|Ajouter une note|Add a note|Aggiungi una nota|Notiz hinzufügen|Agregar una nota|Добавить заметку|添加备注
taskRichNote|Note mise en forme : ouvrir la tâche pour la modifier|Formatted note: open the task to edit it|Nota formattata: apri l’attività per modificarla|Formatierte Notiz: zum Bearbeiten die Aufgabe öffnen|Nota con formato: abra la tarea para editarla|Заметка с форматированием: откройте задачу, чтобы изменить её|带格式的备注：打开任务进行编辑
taskProgress|Avancement|Progress|Avanzamento|Fortschritt|Progreso|Выполнение|进度
taskNotStarted|Non commencée|Not started|Non iniziata|Nicht begonnen|No iniciada|Не начата|未开始
taskTime|Heure|Time|Ora|Uhrzeit|Hora|Время|时间
taskEmpty|Aucune tâche ici|No tasks here|Nessuna attività qui|Keine Aufgaben|No hay tareas aquí|Здесь нет задач|此处没有任务
taskNoResult|Aucune tâche ne correspond à la recherche|No task matches your search|Nessuna attività corrisponde alla ricerca|Keine Aufgabe entspricht der Suche|Ninguna tarea coincide con la búsqueda|Нет задач, соответствующих поиску|没有符合搜索条件的任务
taskSelect|Sélectionnez une tâche pour l’afficher|Select a task to view it|Seleziona un’attività per visualizzarla|Wählen Sie eine Aufgabe aus, um sie anzuzeigen|Seleccione una tarea para verla|Выберите задачу для просмотра|选择一个任务进行查看
taskSelected|Tâches sélectionnées : $1|Tasks selected: $1|Attività selezionate: $1|Ausgewählte Aufgaben: $1|Tareas seleccionadas: $1|Выбрано задач: $1|已选择任务：$1
taskOpenMail|Ouvrir le message|Open the message|Apri il messaggio|Nachricht öffnen|Abrir el mensaje|Открыть сообщение|打开邮件
taskFromMail|Liée à un message|Linked to a message|Collegata a un messaggio|Mit einer Nachricht verknüpft|Vinculada a un mensaje|Связана с сообщением|已关联邮件
taskReopen|Marquer comme non terminée|Mark as not completed|Segna come non completata|Als nicht erledigt markieren|Marcar como no completada|Отметить как незавершённую|标记为未完成
taskSeriesNote|Tâche périodique : vos changements valent pour cette occurrence.|Recurring task: your changes apply to this occurrence.|Attività ricorrente: le modifiche valgono per questa occorrenza.|Wiederkehrende Aufgabe: Änderungen gelten für diesen Termin.|Tarea periódica: los cambios se aplican a esta repetición.|Повторяющаяся задача: изменения относятся к этому повторению.|定期任务：更改仅应用于本次。
taskEditSeries|Tâche périodique : ouvrez-la pour la modifier|Recurring task: open it to change it|Attività ricorrente: aprila per modificarla|Wiederkehrende Aufgabe: zum Ändern öffnen|Tarea periódica: ábrala para modificarla|Повторяющаяся задача: откройте её для изменения|定期任务：打开以进行更改
taskFullForm|Ouvrir la fenêtre complète|Open the full window|Apri la finestra completa|Vollständiges Fenster öffnen|Abrir la ventana completa|Открыть полное окно|打开完整窗口
taskMore|Afficher plus|Show more|Mostra altro|Mehr anzeigen|Mostrar más|Показать ещё|显示更多
taskNoCategory|Sans catégorie|No category|Senza categoria|Ohne Kategorie|Sin categoría|Без категории|无类别
taskCurrent|En cours|Current|In corso|Aktuell|En curso|Текущие|当前
taskWeek|7 prochains jours|Next 7 days|Prossimi 7 giorni|Nächste 7 Tage|Próximos 7 días|Ближайшие 7 дней|未来 7 天
taskNotStartedAll|Non commencées|Not started|Non iniziate|Nicht begonnen|No iniciadas|Не начатые|未开始
taskOpen|À faire|To do|Da fare|Zu erledigen|Pendientes|К выполнению|待办
taskAll|Toutes|All|Tutte|Alle|Todas|Все|全部
taskUntitled|Sans titre|Untitled|Senza titolo|Ohne Titel|Sin título|Без названия|无标题
srTitle|Résultats|Results|Risultati|Ergebnisse|Resultados|Результаты|搜索结果
srRunning|Recherche…|Searching…|Ricerca…|Suche läuft…|Buscando…|Поиск…|正在搜索…
srNotUnderstood|Non compris : $1|Not understood: $1|Non riconosciuto: $1|Nicht verstanden: $1|No reconocido: $1|Не распознано: $1|无法识别：$1
srNotUnderstoodTip|Ce critère est laissé de côté. Le bouton « ? » montre ce que l’on peut écrire.|This criterion is left out. The “?” button shows what you can type.|Questo criterio viene ignorato. Il pulsante “?” mostra cosa si può scrivere.|Dieses Kriterium wird ausgelassen. Die Schaltfläche „?“ zeigt, was möglich ist.|Este criterio se ignora. El botón «?» muestra lo que se puede escribir.|Это условие не учитывается. Кнопка «?» показывает, что можно ввести.|此条件已忽略。“?”按钮显示可以输入的内容。
srRemove|Retirer ce critère|Remove this criterion|Rimuovi questo criterio|Kriterium entfernen|Quitar este criterio|Убрать это условие|移除此条件
srTrash|Inclure la corbeille et les indésirables|Include trash and junk|Includi cestino e indesiderata|Papierkorb und Junk einbeziehen|Incluir papelera y no deseado|Искать также в корзине и спаме|包括垃圾箱和垃圾邮件
srTrashOn|Corbeille et indésirables compris|Trash and junk included|Cestino e indesiderata inclusi|Papierkorb und Junk einbezogen|Papelera y no deseado incluidos|Включая корзину и спам|已包括垃圾箱和垃圾邮件
srAnd|et|and|e|und|y|и|且
srOr|ou|or|o|oder|o|или|或
srNot|sauf|except|tranne|außer|excepto|кроме|排除
srExcept|Sauf : $1|Except: $1|Tranne: $1|Außer: $1|Excepto: $1|Кроме: $1|排除：$1
srContains|$1 contient « $2 »|$1 contains “$2”|$1 contiene “$2”|$1 enthält „$2“|$1 contiene «$2»|$1 содержит «$2»|$1包含“$2”
srExactly|$1 contient exactement « $2 »|$1 contains exactly “$2”|$1 contiene esattamente “$2”|$1 enthält genau „$2“|$1 contiene exactamente «$2»|$1 содержит точно «$2»|$1精确包含“$2”
srAnything|Contient « $1 »|Contains “$1”|Contiene “$1”|Enthält „$1“|Contiene «$1»|Содержит «$1»|包含“$1”
srAnythingExactly|Contient exactement « $1 »|Contains exactly “$1”|Contiene esattamente “$1”|Enthält genau „$1“|Contiene exactamente «$1»|Содержит точно «$1»|精确包含“$1”
srMe|$1 : moi|$1: me|$1: io|$1: ich|$1: yo|$1: я|$1：我
srFilled|$1 : non vide|$1: not empty|$1: non vuoto|$1: nicht leer|$1: no vacío|$1: не пусто|$1：非空
srFrom|Expéditeur|Sender|Mittente|Absender|Remitente|Отправитель|发件人
srTo|Destinataire|Recipient|Destinatario|Empfänger|Destinatario|Получатель|收件人
srCc|Cc|Cc|Cc|Cc|Cc|Копия|抄送
srBcc|Cci|Bcc|Ccn|Bcc|Cco|Скрытая копия|密送
srWith|Expéditeur ou destinataire|Sender or recipient|Mittente o destinatario|Absender oder Empfänger|Remitente o destinatario|Отправитель или получатель|发件人或收件人
srSubject|Objet|Subject|Oggetto|Betreff|Asunto|Тема|主题
srBody|Texte du message|Message text|Testo del messaggio|Nachrichtentext|Texto del mensaje|Текст сообщения|邮件正文
srFile|Nom de pièce jointe|Attachment name|Nome dell’allegato|Anhangname|Nombre del adjunto|Имя вложения|附件名称
srTag|Étiquette|Tag|Etichetta|Schlagwort|Etiqueta|Метка|标签
srFolder|Dossier|Folder|Cartella|Ordner|Carpeta|Папка|文件夹
srAccount|Compte|Account|Account|Konto|Cuenta|Учётная запись|帐户
srOn|Date : $1|Date: $1|Data: $1|Datum: $1|Fecha: $1|Дата: $1|日期：$1
srBetween|Date : du $1 au $2|Date: $1 to $2|Data: dal $1 al $2|Datum: $1 bis $2|Fecha: del $1 al $2|Дата: с $1 по $2|日期：$1 至 $2
srSince|Date : depuis le $1|Date: since $1|Data: dal $1|Datum: seit $1|Fecha: desde el $1|Дата: начиная с $1|日期：自 $1 起
srBefore|Date : avant le $1|Date: before $1|Data: prima del $1|Datum: vor dem $1|Fecha: antes del $1|Дата: до $1|日期：$1 之前
srAtLeast|Taille : au moins $1|Size: at least $1|Dimensione: almeno $1|Größe: mindestens $1|Tamaño: al menos $1|Размер: не менее $1|大小：至少 $1
srLess|Taille : moins de $1|Size: less than $1|Dimensione: meno di $1|Größe: weniger als $1|Tamaño: menos de $1|Размер: менее $1|大小：小于 $1
srUnread|Non lu|Unread|Non letto|Ungelesen|No leído|Непрочитанное|未读
srRead|Lu|Read|Letto|Gelesen|Leído|Прочитанное|已读
srFlagged|Avec suivi|Flagged|Contrassegnato|Gekennzeichnet|Con seguimiento|С пометкой|已标记
srReplied|Répondu|Replied|Risposto|Beantwortet|Respondido|С ответом|已答复
srForwarded|Transféré|Forwarded|Inoltrato|Weitergeleitet|Reenviado|Пересланное|已转发
srHasFile|Avec pièce jointe|With attachment|Con allegato|Mit Anhang|Con adjunto|С вложением|有附件
srTagged|Avec une étiquette|With a tag|Con un’etichetta|Mit Schlagwort|Con etiqueta|С меткой|有标签
srNormal|Importance normale|Normal importance|Importanza normale|Normale Wichtigkeit|Importancia normal|Обычная важность|普通重要性
srHelp|Aide à la recherche|Search help|Guida alla ricerca|Hilfe zur Suche|Ayuda de búsqueda|Справка по поиску|搜索帮助
srHelpIntro|Cliquez sur un exemple pour l’ajouter au champ de recherche.|Click an example to add it to the search box.|Fai clic su un esempio per aggiungerlo al campo di ricerca.|Klicken Sie auf ein Beispiel, um es in das Suchfeld zu übernehmen.|Haga clic en un ejemplo para añadirlo al campo de búsqueda.|Нажмите на пример, чтобы добавить его в поле поиска.|点击示例即可将其添加到搜索框。
srHelpNote|$1, $2 et $3 s’écrivent en majuscules. Ailleurs, majuscules et accents ne comptent pas.|$1, $2 and $3 are typed in capitals. Elsewhere, capitals and accents do not matter.|$1, $2 e $3 si scrivono in maiuscolo. Altrove, maiuscole e accenti non contano.|$1, $2 und $3 werden großgeschrieben. Sonst spielen Groß-/Kleinschreibung und Akzente keine Rolle.|$1, $2 y $3 se escriben en mayúsculas. En el resto, las mayúsculas y los acentos no importan.|$1, $2 и $3 пишутся заглавными буквами. В остальном регистр не важен.|可使用 $1、$2、$3 组合条件，前后请留空格。不区分大小写。
shPeople|Personnes|People|Persone|Personen|Personas|Люди|人员
shContent|Contenu|Content|Contenuto|Inhalt|Contenido|Содержимое|内容
shState|État|Status|Stato|Status|Estado|Состояние|状态
shDate|Date et taille|Date and size|Data e dimensione|Datum und Größe|Fecha y tamaño|Дата и размер|日期和大小
shWhere|Où chercher|Where to look|Dove cercare|Suchort|Dónde buscar|Где искать|搜索范围
shCombine|Combiner|Combine|Combinare|Kombinieren|Combinar|Сочетания|组合
shFrom|Expéditeur, nom ou adresse|Sender, name or address|Mittente, nome o indirizzo|Absender, Name oder Adresse|Remitente, nombre o dirección|Отправитель, имя или адрес|发件人姓名或地址
shTo|Destinataire (À)|Recipient (To)|Destinatario (A)|Empfänger (An)|Destinatario (Para)|Получатель (Кому)|收件人
shCc|En copie (Cc)|In copy (Cc)|In copia (Cc)|In Kopie (Cc)|En copia (Cc)|В копии|抄送
shBcc|En copie cachée (Cci)|In blind copy (Bcc)|In copia nascosta (Ccn)|In Blindkopie (Bcc)|En copia oculta (Cco)|В скрытой копии|密送
shWith|Expéditeur, À, Cc ou Cci|Sender, To, Cc or Bcc|Mittente, A, Cc o Ccn|Absender, An, Cc oder Bcc|Remitente, Para, Cc o Cco|Отправитель или любой получатель|发件人或任一收件人
shMe|Une de vos adresses|One of your addresses|Uno dei tuoi indirizzi|Eine Ihrer Adressen|Una de sus direcciones|Один из ваших адресов|您的任一地址
shAny|Partout : objet, texte, noms, pièces jointes|Everywhere: subject, text, names, attachments|Ovunque: oggetto, testo, nomi, allegati|Überall: Betreff, Text, Namen, Anhänge|En todo: asunto, texto, nombres, adjuntos|Везде: тема, текст, имена, вложения|所有位置：主题、正文、姓名、附件
shPhrase|Le mot entier ou l’expression exacte|The whole word or exact phrase|La parola intera o la frase esatta|Ganzes Wort oder genaue Wortfolge|La palabra completa o la frase exacta|Целое слово или точная фраза|完整词语或精确短语
shSubject|Dans l’objet|In the subject|Nell’oggetto|Im Betreff|En el asunto|В теме|在主题中
shBody|Dans le texte du message|In the message text|Nel testo del messaggio|Im Nachrichtentext|En el texto del mensaje|В тексте сообщения|在正文中
shFileName|Dans le nom d’une pièce jointe|In an attachment name|Nel nome di un allegato|Im Namen eines Anhangs|En el nombre de un adjunto|В имени вложения|在附件名称中
shTag|Étiquette portant ce nom|Tag with this name|Etichetta con questo nome|Schlagwort mit diesem Namen|Etiqueta con este nombre|Метка с этим именем|具有此名称的标签
shYesterday|Aussi : aujourd’hui, semaine, mois, année, lundi…|Also: today, week, month, year, Monday…|Anche: oggi, settimana, mese, anno, lunedì…|Auch: heute, Woche, Monat, Jahr, Montag…|También: hoy, semana, mes, año, lunes…|Также: сегодня, неделя, месяц, год, понедельник…|也可用：今天、本周、本月、今年、星期一…
shMonth|Un jour, un mois ou une année|A day, a month or a year|Un giorno, un mese o un anno|Ein Tag, ein Monat oder ein Jahr|Un día, un mes o un año|День, месяц или год|某日、某月或某年
shRange|Entre deux dates|Between two dates|Tra due date|Zwischen zwei Daten|Entre dos fechas|Между двумя датами|两个日期之间
shSince|Ces 7 derniers jours (aussi : semaines, mois, ans)|The last 7 days (also: weeks, months, years)|Gli ultimi 7 giorni (anche: settimane, mesi, anni)|Die letzten 7 Tage (auch: Wochen, Monate, Jahre)|Los últimos 7 días (también: semanas, meses, años)|Последние 7 дней (также: недели, месяцы, годы)|最近 7 天（也可用：周、个月、年）
shAfter|Après cette date|After this date|Dopo questa data|Nach diesem Datum|Después de esta fecha|После этой даты|此日期之后
shBefore|Avant cette date|Before this date|Prima di questa data|Vor diesem Datum|Antes de esta fecha|До этой даты|此日期之前
shBigger|Plus gros que (< pour plus petit)|Larger than (< for smaller)|Più grande di (< per più piccolo)|Größer als (< für kleiner)|Mayor que (< para menor)|Больше указанного (< — меньше)|大于（用 < 表示小于）
shIn|Un dossier et ses sous-dossiers|A folder and its subfolders|Una cartella e le sue sottocartelle|Ein Ordner und seine Unterordner|Una carpeta y sus subcarpetas|Папка и её подпапки|文件夹及其子文件夹
shAccount|Un seul compte|A single account|Un solo account|Nur ein Konto|Una sola cuenta|Только одна учётная запись|仅一个帐户
shSpace|Les deux à la fois|Both at once|Entrambi insieme|Beides zugleich|Ambos a la vez|Оба условия сразу|同时满足
shOr|L’un ou l’autre|Either one|L’uno o l’altro|Eines von beiden|Uno u otro|Любое из двух|满足其一
shNot|Le premier, mais pas le second|The first, but not the second|Il primo, ma non il secondo|Das erste, aber nicht das zweite|El primero, pero no el segundo|Первое, но не второе|满足前者但不满足后者
shMinus|Pareil, avec un tiret collé au mot|Same, with a hyphen stuck to the word|Lo stesso, con un trattino attaccato alla parola|Dasselbe, mit Bindestrich direkt am Wort|Lo mismo, con un guion pegado a la palabra|То же, с дефисом вплотную к слову|效果相同：在词前加连字符
shGroup|Plusieurs valeurs pour un critère|Several values for one criterion|Più valori per un criterio|Mehrere Werte für ein Kriterium|Varios valores para un criterio|Несколько значений одного условия|一个条件的多个值
shParens|Les parenthèses passent d’abord|Parentheses come first|Le parentesi hanno la precedenza|Klammern haben Vorrang|Los paréntesis van primero|Скобки выполняются первыми|括号优先
spPanel|Options de recherche|Search options|Opzioni di ricerca|Suchoptionen|Opciones de búsqueda|Параметры поиска|搜索选项
spOnly|Afficher seulement|Show only|Mostra solo|Nur anzeigen|Mostrar solo|Показать только|仅显示
spUnread|Non lus|Unread|Non letti|Ungelesen|No leídos|Непрочитанные|未读
spFlagged|Avec suivi|Flagged|Contrassegnati|Gekennzeichnet|Con seguimiento|С пометкой|已标记
spToMe|Adressés à moi|Sent to me|Inviati a me|An mich gesendet|Dirigidos a mí|Адресованные мне|发给我的
spFromMe|Envoyés par moi|Sent by me|Inviati da me|Von mir gesendet|Enviados por mí|Отправленные мной|我发送的
sp7Days|7 jours|7 days|7 giorni|7 Tage|7 días|7 дней|7 天
sp30Days|30 jours|30 days|30 giorni|30 Tage|30 días|30 дней|30 天
spYear|Cette année|This year|Quest’anno|Dieses Jahr|Este año|Этот год|今年
spFromDate|Du|From|Dal|Von|Del|С|从
spToDate|Au|To|Al|Bis|Al|По|到
spName|Nom ou adresse|Name or address|Nome o indirizzo|Name oder Adresse|Nombre o dirección|Имя или адрес|姓名或地址
spAllFolders|Tous les dossiers|All folders|Tutte le cartelle|Alle Ordner|Todas las carpetas|Все папки|所有文件夹
spRecent|Recherches récentes|Recent searches|Ricerche recenti|Letzte Suchanfragen|Búsquedas recientes|Недавние запросы|最近的搜索
spForget|Effacer la liste|Clear list|Cancella elenco|Liste löschen|Borrar lista|Очистить список|清除列表
spReset|Réinitialiser|Reset|Reimposta|Zurücksetzen|Restablecer|Сбросить|重置
spGo|Rechercher|Search|Cerca|Suchen|Buscar|Найти|搜索
quickSteps|Actions rapides|Quick Steps|Passaggi rapidi|QuickSteps|Pasos rápidos|Быстрые действия|快速步骤
qsNew|Nouvelle action rapide…|New Quick Step…|Nuovo passaggio rapido…|Neuer QuickStep…|Nuevo paso rápido…|Новое быстрое действие…|新建快速步骤…
qsManage|Gérer les actions rapides…|Manage Quick Steps…|Gestisci passaggi rapidi…|QuickSteps verwalten…|Administrar pasos rápidos…|Управление быстрыми действиями…|管理快速步骤…
qsIntro|Un seul clic fait tout cela sur les messages choisis.|One click does all of this to the selected messages.|Un solo clic esegue tutto questo sui messaggi selezionati.|Ein Klick erledigt all das für die ausgewählten Nachrichten.|Un solo clic hace todo esto con los mensajes seleccionados.|Один щелчок выполняет всё это с выбранными сообщениями.|单击一次即可对所选邮件执行以下全部操作。
qsEmpty|Aucune action rapide pour l’instant.|No Quick Steps yet.|Ancora nessun passaggio rapido.|Noch keine QuickSteps.|Todavía no hay pasos rápidos.|Быстрых действий пока нет.|还没有快速步骤。
qsName|Nom|Name|Nome|Name|Nombre|Название|名称
qsRead|État de lecture|Read status|Stato di lettura|Lesestatus|Estado de lectura|Состояние прочтения|阅读状态
qsKeep|Ne rien changer|Leave as is|Non modificare|Nicht ändern|No cambiar|Не менять|保持不变
qsThen|Puis|Then|Poi|Dann|Después|Затем|然后
qsStay|Laisser le message à sa place|Leave the message where it is|Lascia il messaggio dov’è|Nachricht an ihrem Platz lassen|Dejar el mensaje en su sitio|Оставить сообщение на месте|将邮件留在原处
qsMoveTo|Déplacer vers un dossier|Move to a folder|Sposta in una cartella|In einen Ordner verschieben|Mover a una carpeta|Переместить в папку|移动到文件夹
qsCopyTo|Copier dans un dossier|Copy to a folder|Copia in una cartella|In einen Ordner kopieren|Copiar en una carpeta|Копировать в папку|复制到文件夹
qsFolder|Dossier|Folder|Cartella|Ordner|Carpeta|Папка|文件夹
qsSave|Enregistrer|Save|Salva|Speichern|Guardar|Сохранить|保存
qsMissing|Le dossier de cette action n’existe plus.|The folder for this Quick Step no longer exists.|La cartella di questo passaggio rapido non esiste più.|Der Ordner dieses QuickSteps ist nicht mehr vorhanden.|La carpeta de este paso rápido ya no existe.|Папка этого быстрого действия больше не существует.|此快速步骤的文件夹已不存在。
qsEdit|Modifier|Edit|Modifica|Bearbeiten|Editar|Изменить|编辑
qsUp|Monter|Move up|Sposta su|Nach oben|Subir|Вверх|上移
qsClose|Fermer|Close|Chiudi|Schließen|Cerrar|Закрыть|关闭
blockSender|Bloquer l’expéditeur…|Block sender…|Blocca mittente…|Absender blockieren…|Bloquear remitente…|Заблокировать отправителя…|阻止发件人…
unblockSender|Débloquer l’expéditeur|Unblock sender|Sblocca mittente|Absender nicht mehr blockieren|Desbloquear remitente|Разблокировать отправителя|取消阻止发件人
blockTitle|Bloquer l’expéditeur|Block sender|Blocca mittente|Absender blockieren|Bloquear remitente|Блокировка отправителя|阻止发件人
blockText|Les messages de $1, ceux choisis et les prochains, iront dans le dossier « $2 ».|Messages from $1, the selected ones and any new ones, will go to the “$2” folder.|I messaggi di $1, quelli selezionati e i prossimi, andranno nella cartella «$2».|Nachrichten von $1, die ausgewählten und alle künftigen, landen im Ordner „$2“.|Los mensajes de $1, los seleccionados y los próximos, irán a la carpeta «$2».|Сообщения от $1, выбранные и будущие, будут попадать в папку «$2».|来自 $1 的邮件（所选邮件及以后的邮件）将移至“$2”文件夹。
blockDo|Bloquer|Block|Blocca|Blockieren|Bloquear|Заблокировать|阻止
blockFilter|Expéditeurs bloqués|Blocked senders|Mittenti bloccati|Blockierte Absender|Remitentes bloqueados|Заблокированные отправители|已阻止的发件人
undoSending|Envoi dans $1 s|Sending in $1 s|Invio tra $1 s|Wird in $1 s gesendet|Se enviará en $1 s|Отправка через $1 с|将在 $1 秒后发送
undoSend|Annuler l’envoi|Undo send|Annulla invio|Senden rückgängig machen|Deshacer envío|Отменить отправку|撤销发送
optUndo|Temps pour annuler un envoi|Time to undo a send|Tempo per annullare un invio|Zeit, um das Senden rückgängig zu machen|Tiempo para deshacer un envío|Время на отмену отправки|撤销发送的时限
optUndoNone|Aucun : envoyer tout de suite|None: send right away|Nessuno: invia subito|Keine: sofort senden|Ninguno: enviar al momento|Нет: отправлять сразу|无：立即发送
optSeconds|$1 secondes|$1 seconds|$1 secondi|$1 Sekunden|$1 segundos|$1 секунд|$1 秒
optUndoNote|Le message part une fois ce temps écoulé. Gardez Thunderbird ouvert jusque-là.|The message leaves once this time is up. Keep Thunderbird open until then.|Il messaggio parte allo scadere del tempo. Fino ad allora tieni aperto Thunderbird.|Die Nachricht wird nach Ablauf dieser Zeit gesendet. Lassen Sie Thunderbird bis dahin geöffnet.|El mensaje sale cuando termina ese tiempo. Mantenga Thunderbird abierto hasta entonces.|Сообщение уйдёт по истечении этого времени. До тех пор не закрывайте Thunderbird.|时间到后邮件才会发出。在此之前请保持 Thunderbird 打开。
optMentions|Proposer des contacts quand on écrit @ suivi d’un nom, et ajouter la personne choisie aux destinataires|Suggest contacts after typing @ and a name, and add the chosen person to the recipients|Suggerisci contatti dopo aver digitato @ e un nome e aggiungi la persona scelta ai destinatari|Nach @ und einem Namen Kontakte vorschlagen und die gewählte Person zu den Empfängern hinzufügen|Sugerir contactos al escribir @ y un nombre, y añadir a la persona elegida a los destinatarios|Предлагать контакты после ввода @ и имени и добавлять выбранного человека в получатели|输入 @ 和姓名时推荐联系人，并将所选的人添加为收件人
mentionList|Contacts proposés|Suggested contacts|Contatti suggeriti|Vorgeschlagene Kontakte|Contactos sugeridos|Предлагаемые контакты|推荐的联系人
sigButton|Signature|Signature|Firma|Signatur|Firma|Подпись|签名
sigNone|Sans signature|No signature|Nessuna firma|Keine Signatur|Sin firma|Без подписи|无签名
sigSave|Enregistrer la sélection comme signature…|Save selection as signature…|Salva la selezione come firma…|Auswahl als Signatur speichern…|Guardar la selección como firma…|Сохранить выделенное как подпись…|将所选内容保存为签名…
sigName|Nom de la signature :|Signature name:|Nome della firma:|Name der Signatur:|Nombre de la firma:|Название подписи:|签名名称：
sigExists|« $1 » existe déjà. La remplacer ?|“$1” already exists. Replace it?|«$1» esiste già. Sostituirla?|„$1“ ist bereits vorhanden. Ersetzen?|«$1» ya existe. ¿Reemplazarla?|«$1» уже существует. Заменить?|“$1”已存在。是否替换？
sigDelete|Supprimer une signature|Delete a signature|Elimina una firma|Signatur löschen|Eliminar una firma|Удалить подпись|删除签名
sigAsk|Supprimer la signature « $1 » ?|Delete the signature “$1”?|Eliminare la firma «$1»?|Signatur „$1“ löschen?|¿Eliminar la firma «$1»?|Удалить подпись «$1»?|删除签名“$1”？
optKeys|Afficher les lettres du ruban quand on appuie sur Alt seul (Option sur Mac)|Show the ribbon’s letters when Alt is pressed on its own (Option on a Mac)|Mostra le lettere della barra multifunzione quando si preme solo Alt (Opzione su Mac)|Buchstaben im Menüband anzeigen, wenn nur Alt gedrückt wird (Option auf dem Mac)|Mostrar las letras de la cinta al pulsar solo Alt (Opción en Mac)|Показывать буквы на ленте при нажатии одной клавиши Alt (Option на Mac)|单独按 Alt（Mac 上为 Option）时显示功能区按键提示
optKeysNote|Sous Windows et Linux, Alt montre aussi les menus (Fichier, Édition…) à droite de la recherche, et F10 y entre. Alt et une lettre, comme Alt+F, marchent comme avant.|On Windows and Linux, Alt also shows the menus (File, Edit…) to the right of the search box, and F10 moves into them. Alt with a letter, such as Alt+F, works as before.|Su Windows e Linux, Alt mostra anche i menu (File, Modifica…) a destra della ricerca e F10 vi entra. Alt con una lettera, come Alt+F, funziona come prima.|Unter Windows und Linux zeigt Alt auch die Menüs (Datei, Bearbeiten…) rechts neben der Suche, und F10 wechselt dorthin. Alt mit einem Buchstaben, etwa Alt+F, funktioniert wie bisher.|En Windows y Linux, Alt también muestra los menús (Archivo, Editar…) a la derecha de la búsqueda y F10 entra en ellos. Alt con una letra, como Alt+F, funciona como antes.|В Windows и Linux Alt также показывает меню (Файл, Правка…) справа от поиска, а F10 переходит в них. Alt с буквой, например Alt+F, работает как прежде.|在 Windows 和 Linux 上，Alt 还会在搜索框右侧显示菜单（文件、编辑…），F10 可进入菜单。Alt 加字母（如 Alt+F）仍照常使用。
optKeyboard|Clavier|Keyboard|Tastiera|Tastatur|Teclado|Клавиатура|键盘
emptySubject|(Sans objet)|(No subject)|(Nessun oggetto)|(Kein Betreff)|(Sin asunto)|(Без темы)|(无主题)
welTitle|Bienvenue dans LookLikeOutlook|Welcome to LookLikeOutlook|Benvenuto in LookLikeOutlook|Willkommen bei LookLikeOutlook|Le damos la bienvenida a LookLikeOutlook|Добро пожаловать в LookLikeOutlook|欢迎使用 LookLikeOutlook
welIntro|Quelques choix pour commencer. Vous pourrez tout changer plus tard.|A few choices to get started. You can change everything later.|Alcune scelte per iniziare. Potrai cambiare tutto in seguito.|Ein paar Einstellungen für den Anfang. Sie können später alles ändern.|Algunas opciones para empezar. Podrá cambiarlo todo más tarde.|Несколько настроек для начала. Позже всё можно изменить.|先做几项选择。以后都可以更改。
welRibbon|Ruban|Ribbon|Barra multifunzione|Menüband|Cinta|Лента|功能区
welSend|Messages que vous envoyez|Messages you send|Messaggi inviati|Nachrichten, die Sie senden|Mensajes que envía|Отправляемые сообщения|您发送的邮件
welLater|Ces réglages sont dans Modules complémentaires et thèmes, LookLikeOutlook.|These settings are in Add-ons and Themes, LookLikeOutlook.|Queste impostazioni sono in Componenti aggiuntivi e temi, LookLikeOutlook.|Diese Einstellungen finden Sie unter Add-ons und Themes, LookLikeOutlook.|Estos ajustes están en Complementos y temas, LookLikeOutlook.|Эти настройки находятся в разделе «Дополнения и темы», LookLikeOutlook.|这些设置位于“附加组件和主题”中的 LookLikeOutlook。
welStart|Commencer|Get started|Inizia|Los geht’s|Empezar|Начать|开始使用
welAgain|Revoir la page d’accueil|Show the welcome page again|Mostra di nuovo la pagina di benvenuto|Willkommensseite erneut anzeigen|Volver a mostrar la página de bienvenida|Показать страницу приветствия ещё раз|再次显示欢迎页
optColors|Couleurs|Colors|Colori|Farben|Colores|Цвета|颜色
optColorsNote|Dans ce panneau, choisissez aussi le mode : clair, sombre, ou automatique pour suivre l’ordinateur. C’est le même réglage que dans Modules complémentaires et thèmes.|The panel also sets the mode: light, dark, or automatic to follow your computer. It is the same setting as in Add-ons and Themes.|Nel pannello si sceglie anche la modalità: chiara, scura o automatica per seguire il computer. È la stessa impostazione di Componenti aggiuntivi e temi.|Hier wählen Sie auch den Modus: hell, dunkel oder automatisch wie der Computer. Es ist dieselbe Einstellung wie unter Add-ons und Themes.|En el panel también se elige el modo: claro, oscuro o automático para seguir al equipo. Es el mismo ajuste que en Complementos y temas.|Там же выбирается режим: светлый, тёмный или авто, как на компьютере. Это та же настройка, что и в разделе «Дополнения и темы».|在该面板中还可以选择模式：浅色、深色，或自动跟随电脑。这与“附加组件和主题”中的设置相同。
themeMist|Brume|Mist|Nebbia|Nebel|Bruma|Туман|薄雾
themeSand|Sable|Sand|Sabbia|Sand|Arena|Песок|沙色
optColorsOpen|Choisir les couleurs…|Choose colors…|Scegli i colori…|Farben auswählen…|Elegir colores…|Выбрать цвета…|选择颜色…
colLight|En clair|Light|Chiaro|Hell|Claro|Светлый вид|浅色
colDark|En sombre|Dark|Scuro|Dunkel|Oscuro|Тёмный вид|深色
colAuto|Automatique|Automatic|Automatico|Automatisch|Automático|Авто|自动
colMine|Personnalisé|Custom|Colori propri|Eigene|Colores propios|Свои цвета|自定义
colFrom|Partir du thème|Start from|Parti dal tema|Ausgehen von|Partir del tema|Взять за основу|基于主题
colReset|Remettre la couleur du thème de départ|Restore the starting theme’s color|Ripristina il colore del tema di partenza|Farbe des Ausgangsthemas wiederherstellen|Restaurar el color del tema de partida|Вернуть цвет исходной темы|恢复所基于主题的颜色
colHard|Difficile à lire : $1|Hard to read: $1|Difficile da leggere: $1|Schwer lesbar: $1|Difícil de leer: $1|Плохо читается: $1|难以辨认：$1
colOn|« $1 » sur « $2 »|“$1” on “$2”|“$1” su “$2”|„$1“ auf „$2“|«$1» sobre «$2»|«$1» на фоне «$2»|“$1”位于“$2”上
colCode|Code de la couleur : $1|Color code: $1|Codice del colore: $1|Farbcode: $1|Código del color: $1|Код цвета: $1|颜色代码：$1
colBack|Fonds|Backgrounds|Sfondi|Hintergründe|Fondos|Фон|背景
colText|Textes et traits|Text and lines|Testo e linee|Text und Linien|Texto y líneas|Текст и линии|文本和线条
colAccent|Couleurs vives|Accents|Colori vivaci|Akzente|Colores vivos|Яркие цвета|强调色
colFrame|Haut de la fenêtre et barre de gauche|Top of the window and left bar|Parte superiore e barra a sinistra|Oberer Rand und linke Leiste|Parte superior y barra izquierda|Верх окна и левая панель|窗口顶部和左侧栏
colPanes|Dossiers et contour des volets|Folders and around the panes|Cartelle e contorno dei riquadri|Ordner und Umgebung der Bereiche|Carpetas y contorno de los paneles|Папки и фон вокруг областей|文件夹和窗格四周
colPaper|Ruban, liste, messages et menus|Ribbon, list, messages and menus|Barra multifunzione, elenco, messaggi e menu|Menüband, Liste, Nachrichten und Menüs|Cinta, lista, mensajes y menús|Лента, список, письма и меню|功能区、列表、邮件和菜单
colHover|Ligne sous la souris|Row under the pointer|Riga sotto il puntatore|Zeile unter dem Mauszeiger|Fila bajo el puntero|Строка под указателем|指针所在的行
colSelected|Ligne sélectionnée|Selected row|Riga selezionata|Ausgewählte Zeile|Fila seleccionada|Выбранная строка|选中的行
colFlagged|Message à suivre|Flagged message|Messaggio da completare|Nachricht zur Nachverfolgung|Mensaje con seguimiento|Письмо к исполнению|待跟进的邮件
colInk|Texte|Text|Testo|Text|Texto|Текст|文本
colGrey|Texte secondaire|Secondary text|Testo secondario|Nebentext|Texto secundario|Второстепенный текст|次要文本
colIcons|Icônes|Icons|Icone|Symbole|Iconos|Значки|图标
colLines|Traits et contours|Lines and borders|Linee e bordi|Linien und Rahmen|Líneas y bordes|Линии и границы|线条和边框
colMain|Liens, onglet actif, non lus|Links, active tab, unread|Link, scheda attiva, da leggere|Links, aktive Registerkarte, Ungelesenes|Vínculos, pestaña activa, no leídos|Ссылки, активная вкладка, непрочитанное|链接、活动选项卡、未读
colButton|Boutons pleins (Envoyer, OK)|Solid buttons (Send, OK)|Pulsanti pieni (Invia, OK)|Gefüllte Schaltflächen (Senden, OK)|Botones rellenos (Enviar, Aceptar)|Залитые кнопки (Отправить, ОК)|实心按钮（发送、确定）
colRed|Drapeau, retard, importance|Flag, overdue, importance|Contrassegno, scaduto, priorità|Kennzeichnung, überfällig, Wichtigkeit|Marca, atraso, importancia|Флажок, просрочено, важность|标志、逾期、重要性
colGreen|Archiver, terminé|Archive, done|Archivia, completato|Archivieren, erledigt|Archivar, completado|Архив, выполнено|存档、已完成
colViolet|Répondre|Reply|Rispondi|Antworten|Responder|Ответить|答复
colAmber|Avertissements|Warnings|Avvisi|Warnungen|Advertencias|Предупреждения|警告
colHelp|Choisissez un thème ici : derrière ce panneau, Thunderbird change aussitôt. Pour mieux voir, déplacez le panneau par son titre.|Pick a theme here: Thunderbird changes right away behind this panel. To see better, drag the panel by its title.|Scegli un tema qui: dietro questo riquadro Thunderbird cambia subito. Per vedere meglio, trascina il riquadro dal titolo.|Wählen Sie hier ein Design: Thunderbird ändert sich sofort hinter diesem Fenster. Ziehen Sie es an seinem Titel, um mehr zu sehen.|Elija un tema aquí: Thunderbird cambia al instante detrás de este panel. Para ver mejor, arrastre el panel por su título.|Выберите тему здесь: Thunderbird сразу изменится за этой панелью. Чтобы лучше видеть, перетащите панель за заголовок.|在此选择主题：此面板后面的 Thunderbird 会立即变化。若要看得更清楚，请拖动面板标题来移动它。
colGotIt|Compris|Got it|Ho capito|Verstanden|Entendido|Понятно|知道了
optFolderDensity|Densité du volet Dossiers|Folder pane density|Densità del riquadro cartelle|Dichte des Ordnerbereichs|Densidad del panel de carpetas|Плотность области папок|文件夹窗格密度
sameDensity|Comme le reste|Same as the rest|Come il resto|Wie der Rest|Igual que el resto|Как и всё остальное|与其他部分相同
optLook|Apparence|Appearance|Aspetto|Darstellung|Apariencia|Внешний вид|外观
whitePage|Fond blanc|White page|Sfondo bianco|Weißer Hintergrund|Fondo blanco|Белый фон|白色背景
whitePageTip|Voir le message sur fond blanc, comme chez la plupart des destinataires. Le message envoyé ne change pas.|See the message on a white background, as most recipients will. The message you send does not change.|Mostra il messaggio su sfondo bianco, come lo vedrà la maggior parte dei destinatari. Il messaggio inviato non cambia.|Die Nachricht auf weißem Hintergrund ansehen, wie die meisten Empfänger. Die gesendete Nachricht ändert sich nicht.|Ver el mensaje sobre fondo blanco, como la mayoría de los destinatarios. El mensaje enviado no cambia.|Показать письмо на белом фоне, как его увидит большинство получателей. Отправляемое письмо не меняется.|在白色背景上查看邮件，与大多数收件人看到的一样。发送的邮件不会改变。
darkPage|Fond sombre|Dark page|Sfondo scuro|Dunkler Hintergrund|Fondo oscuro|Тёмный фон|深色背景
darkPageTip|Revenir au fond sombre|Back to the dark background|Torna allo sfondo scuro|Zurück zum dunklen Hintergrund|Volver al fondo oscuro|Вернуть тёмный фон|恢复深色背景
"""
for i,l in enumerate(L):
    f=D/l/"messages.json"; d=json.loads(f.read_text())
    for ligne in T.strip().splitlines():
        c=ligne.split("|"); assert len(c)==8,ligne
        d[c[0]]={"message":c[i+1]}
    f.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n")
    print(l,len(d))
