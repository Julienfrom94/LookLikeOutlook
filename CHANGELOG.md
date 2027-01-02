# Changelog

## 3.20.0 (2027-01-02)

**New**
- Automatic links: type a web address (`https://…` or `www.…`) or an email address, then a space or Enter, and it becomes a link right away. Undo brings the plain text back. Until now, Thunderbird only made these links when the message was sent.
- A small button next to the link offers to undo it this time, or to stop creating links automatically. There is also a tick box on the add-on's page.
- The folder pane can have its own density, for example compact folders with normal spacing everywhere else. Choose it in View > Folder pane, or on the add-on's page. By default it follows the rest, as before. Suggested on GitHub: thank you!

## 3.19.0 (2027-01-02)

This version comes from feedback on Reddit. Thank you, and keep it coming!

**Improved, on Windows and Linux**
- The menu bar (File, Edit, View…) now sits in the title bar, to the right of the search box. It no longer takes a row of its own, above or below the ribbon.
- Press Alt to show the menus together with the ribbon's letters, and Alt or Esc to hide them. F10 moves into the menus.
- If you chose to always show the menu bar, it stays visible in its new place. In a narrow window it makes way for the search box: Alt or F10 brings it back, and the ≡ button is always there.

## 3.18.1 (2027-01-02)

**Fixed**
- On Windows and Linux, the menu bar (File, Edit, View…) was shown below the ribbon. It is now above it, just under the title bar.
- Its first menu, File, was hidden behind the column of icons on the left. It is back.

## 3.18.0 (2027-01-02)

**Improved**
- Undo send: the compose window now disappears as soon as you click Send. A small box at the bottom right of the main window counts down, with the subject of the message, Undo, and a button to send right away. Undo brings the message back as it was. Several messages can wait at once.
- The compose window comes back on its own if the message could not be sent, if Thunderbird has a question, or if you quit during the countdown. If the main window is closed or minimized, the compose window stays open and shows the box in its corner.

## 3.17.2 (2027-01-02)

**Fixed**
- Colors panel: when Thunderbird was set to the other mode, OK went back to the previous colors. What you see is now what you keep.

**Improved**
- The panel offers Light, Dark or Automatic (like your computer). It is the same setting as in Thunderbird's Add-ons and Themes, so the two always agree. Cancel puts it back too.

## 3.17.1 (2027-01-02)

**New**
- In dark mode, the compose window has a **White page** button at the top: see the message on white, as most recipients will. Only the display changes, never the message.

**Improved**
- The Colors panel is easier to spot: a short halo when it opens and, the first time, a tip while the rest of the window is dimmed.
- The add-on's page has two tabs: Appearance (colors, ribbon, density) and Messages (replies, sending, writing).

## 3.17.0 (2027-01-01)

**New**
- **Color themes.** Besides the Outlook colors: Mist and Sand in light mode, a little less white and with clearer panes, and Dracula and Nord in dark mode.
- **Your own colors.** Start from any theme and change 16 elements one by one, with the color picker or a color code, separately for light and dark. The panel tells you when a text becomes hard to read.
- **Live preview.** The Colors panel sits on top of your mail and Thunderbird changes at each click. You can set the dark colors while your computer is in light mode. Cancel puts everything back.
- Open it from the ribbon (View, Colors) or from the add-on's page.

**Improved**
- In dark mode, the compose area has the same background as the rest of the window.

## 3.16.1 (2027-01-01)

**Improved**
- Style sheets are written without nesting, as the add-ons catalogue's checker asks. Nothing changes on screen.

## 3.16.0 (2027-01-01)

**New**
- **Undo send.** After you click Send, a bar counts down for 10 seconds: undo, or send right away. Esc undoes too, and closing the window stops the send. Choose 5 to 30 seconds, or no delay, on the add-on's page.
- **Quick Steps.** One button marks as read or unread, adds a category and a follow-up, then moves, copies, archives or deletes. They are in the ribbon and the right-click menu.
- **Mentions.** Type `@` and the start of a name in a message: the person is added to the recipients.
- **Block a sender**, from the right-click menu or Rules. It creates one Thunderbird filter per account, which you can see in Message Filters. The same command unblocks.
- **Signature button** in the compose ribbon: pick the signature of any of your accounts, or save selected text as a new one.
- **Ribbon keys.** Alt shows a letter on each tab, then on each button. Off at first on a Mac, where Option is used for typing.
- **Welcome page** after the first installation: ribbon, density, and what changes in the messages you send. You can open it again from the add-on's page.

**Improved**
- A message without a subject now shows "(No subject)" in the list, the conversation and the reading pane.
- The reminders window has the style of the rest.

## 3.15.2 (2027-01-01)

**Improved**
- A message opened in its own window no longer shows a lone "Message" tab above the ribbon. It only comes back when the ribbon is set to "tabs only", where it opens the ribbon.

**Fixed**
- Message list: the bottom of letters such as g and p was cut off in the preview line.
- On Windows and Linux, a stray letter followed some labels: "To do (M)" in the Tasks tab, "End time (U)" in the event window.

## 3.15.1 (2027-01-01, released with 3.15.2)

**Improved**
- Search panel: the selected date and folder buttons are now solid blue, and a paperclip marks "With attachment".

**Fixed**
- Panels and menus had Thunderbird's grey background instead of white (or the dark tone of the theme): search panel, search help, task dates, compose palettes, right-click menus and their submenus.

## 3.15.0 (2027-01-01, released with 3.15.2)

**New**
- Click the search box to unfold a panel of ready-made choices: From and To, dates (today, yesterday, 7 days, 30 days, this year, or two dates picked in a calendar), unread, with attachment, flagged, high importance, sent to me, sent by me, this folder only, trash and junk included.
- Each choice writes its criterion in the search box, so both ways of searching can be mixed.
- The panel also lists your last four searches. One click runs a search again; another clears the list. They stay on your computer.

**Fixed**
- On Windows and Linux, and in German, the search box showed a stray "+" after "Search…".

## 3.14.1 (2027-01-01, released with 3.15.2)

**Fixed**
- Tasks tab: after the add-on was turned off and on again, the Today Pane no longer folded itself. It now does, as in the calendar.
- Tasks tab: right after typing a note, the first click on another task could be lost, and the date panel could close at once.
- Tasks tab: opening the full window within two seconds of typing a note showed the old note, and saving there erased the new one.

## 3.14.0 (2027-01-01, released with 3.15.2)

**New**
- The search box understands criteria: `from:`, `to:`, `cc:`, `bcc:`, `with:`, `subject:`, `body:`, `file:`, `tag:`, `in:`, `account:`, `date:`, `since:`, `after:`, `before:`, `size:`, `is:unread`… They work in the seven languages (`de:julien à:marie` in French), and the English words work everywhere.
- Criteria combine with AND, OR, NOT, a hyphen, parentheses and quotation marks.
- Above the results, the search is written out in plain words. The cross on a criterion removes it and searches again. A criterion that makes no sense is shown as "Not understood" instead of being silently ignored.
- A "?" button next to the search box lists everything you can type. Click an example to add it.

**Improved**
- Search goes through every folder and no longer stops at 1,000 results. It finds text in the middle of a name or an address, ignores accents, and also looks at the names in your address book.
- Trash and junk are left out, as before, but one click includes them.
- "Messages from the same sender" and the contacts suggested by the search box use the same search.

## 3.13.0 (2027-01-01, released with 3.15.2)

**New**
- The Tasks tab is laid out like the mail: filters with icons on the left, a list grouped by due date (Overdue, Today, Tomorrow, This week…) in the middle, and the selected task on the right.
- Add a task from the top of the list: type it, pick a due date, a category, the importance or the calendar if needed, and press Enter. The blue New Task button goes to the same field. In the Today list, a new task is due today.
- The pane on the right edits everything in place: title, due date, reminder, recurrence, category, importance, progress, calendar and notes. Each change can be undone.
- Sort tasks by due date, importance, category, title or creation date. Groups can be folded.
- Completing a task created by a follow-up flag also completes the flag on the message.

**Improved**
- Today and Next 7 days only list tasks that are due or started by then, and Overdue no longer includes tasks due later today.
- The Today Pane folds itself once in the Tasks tab, as it already did in the calendar. The small calendar, which did nothing there, is hidden in this tab.

## 3.12.1 (2027-01-01, released with 3.15.2)

**New**
- Folder pane: the "…" button next to Favorites or All accounts can hide that part. View > Folder pane brings it back, and so does adding a favorite.

**Fixed**
- Folder pane: All accounts went below the accounts when it was turned on from Thunderbird's own View > Folders menu. It now always appears between Favorites and the accounts.

## 3.12.0 (2027-01-01, released with 3.15.2)

**New**
- Live preview in the Font and Paragraph windows: every change shows in the message at once, before you confirm. OK, or a click outside the window, keeps the result as a single undo step. Cancel or Esc puts the message back exactly as it was.

**Fixed**
- Paragraph window, in a message written without paragraphs: a quotation in the selection is no longer removed, and empty lines now get the same settings as the lines around them.

## 3.11.0 (2027-01-01, released with 3.15.2)

**New**
- The folder pane has up to three parts, like Outlook: **Favorites** at the top, **All accounts** (one shared inbox, drafts, sent…), then each account. View > Folder pane shows or hides each part. Favorites is on from the start, All accounts is off.
- Right-click a folder > "Show in Favorites". Each favorite shows its account underneath.
- In a shared inbox, every message shows its account, with a colour: the one chosen in Thunderbird, or one of ours.
- Automatic bullets: type `- text` and press Enter, and the line becomes a bulleted list. Undo right afterwards brings the hyphen back. A tick box on the add-on's page turns this off.
- A small button next to an automatic list offers to bring the hyphens back this time, or to stop creating bullets automatically.

**Improved**
- Folder pane: slightly tighter rows, in the compact and normal densities.
- Event window: in the ribbon, icons, labels and lists now line up from one group to the next, and the empty space under them is gone. The Scheduling Assistant, Tracking and Format Text tabs follow the same layout.

## 3.9.1 (2027-01-01)

Prepared for the Thunderbird add-ons catalogue. No change in behaviour.

- Declared for Thunderbird 162 and 163. Earlier versions declared 162 to 165, but 164 and 165 could not be tested.
- The short description now says what the add-on does, not only how it looks.

## 3.9.0 (2026-12-31)

**Update recommended.** In 3.8.0 and earlier, if a message was being written while the add-on was updated or turned off, Thunderbird could then close it without offering to save it.

**New**
- A message opened in its own window has a ribbon.
- Forward shows the original message with a From / Sent / To / Subject block, like replies.
- "Reply with meeting" invites the sender and the recipients, and quotes the message in the description.
- Forward is offered when several messages are selected.
- The event card and the ribbon tabs work better from the keyboard.

**Fixed**
- Meeting window half styled after the add-on was turned off and on again.
- Duplicate tags in the right-click menu.
- Cmd+K / Ctrl+K opened a new tab instead of the search box.
- Ribbon not following changes made in Thunderbird's own menus or font size.
- Message cut off when zooming in a conversation.

## 3.8.0 (2026-12-31)

**New**
- Classic or simplified ribbon, with Home, Send / Receive, Folder and View tabs.
- Conversations, grouped or separate, in step with Thunderbird's own setting.
- Follow-up flags with a due date, colour categories and importance; new right-click menu.
- Calendar: drag to create an event, event card on click, availability types, categories on meetings.
- Meeting window with Scheduling Assistant and Tracking tabs.
- Invitations, replies and cancellations shown as a card, with time changes and conflicts.
- Font and Paragraph windows.
- Italian, German, Spanish, Russian and Simplified Chinese.

**Fixed**
- A "Tentative" meeting no longer changes the status that attendees see.
- The small Save button asks before sending an update to the attendees.

## 3.5.0 (2026-12-31)

First public version, in English and French: light and dark style, mail list with avatars and previews, compose ribbon, picture tools, emoji search, calendar and contacts style.
