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
"""
for i,l in enumerate(L):
    f=D/l/"messages.json"; d=json.loads(f.read_text())
    for ligne in T.strip().splitlines():
        c=ligne.split("|"); assert len(c)==8,ligne
        d[c[0]]={"message":c[i+1]}
    f.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n")
    print(l,len(d))
