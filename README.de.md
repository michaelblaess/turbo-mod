# turbo-mod

<p align="center">
  <img src="docs/flags/gb.svg" height="13" alt=""> <a href="README.md">English</a> ·
  <img src="docs/flags/de.svg" height="13" alt=""> <b>Deutsch</b>
</p>

---

Dein Sidekick für [Claude Code](https://claude.com/claude-code). Er sitzt in einem Pane rechts neben
dem Gespräch, behält für Dich den Überblick und hilft auf Knopfdruck:

- **Dateien** - die Dateien, die Claude in dieser Sitzung geschrieben hat, auch per Shell-Kommando
  im Scratchpad, in einem temporären Ordner oder in einem anderen Repo, mit Knöpfen zum Öffnen und
  Kopieren
- **Terminal** - das Fenster teilen oder einen neuen Tab öffnen, im Ordner, in dem Du arbeitest
- **Repos** - welche Deiner Git-Repos offene Änderungen oder nicht gepushte Commits haben, mit
  einem Pull-Knopf an jedem
- **Claude** - wie viel von Deinen Limits verbraucht ist, wann sie zurückgesetzt werden und wie
  voll der Kontext ist
- **Neue Tickets** - optional, in der Vorgabe aus: neue Tickets aus Deinem Ticketsystem. Braucht
  ein zweites Programm auf Deinem Rechner, für Jira ist das [ticketprofiler-tui](https://github.com/michaelblaess/ticketprofiler-tui)
- **TODO** - eine einfache Liste für Ideen und Erinnerungen. Sie liegt als Markdown-Datei auf
  Deinem Rechner

Dazu kommen 41 Retro-Farbschemata, Englisch und Deutsch als Sprache und ein Titel, der einen
kleinen Texteffekt abspielt.

<p align="center">
  <img src="docs/screenshots/pane-bebox-de.png" width="520" alt="Das Pane von Turbo-MOD mit Beispieldaten, Farbschema bebox">
</p>

Die Bilder zeigen erfundene Beispieldaten, eingeschaltet mit `/turbo demo`.

Alles in eckigen Klammern ist ein Knopf, ebenso die einzelnen Pfeile und das Kreuz.

> turbo-mod ist ein *Mod*: ein Plugin für Claude Code, das eine eigene Fläche zeichnet. Die
> Mod-Schnittstelle von Claude Code ist "early access" und kann sich zwischen Versionen ändern.
> turbo-mod wurde mit Claude Code 2.1.358 gebaut und getestet.

## Was Du brauchst

- **Claude Code** in einem Terminal. Der Befehl zum Installieren geht nicht in der Desktop-App.
- **git**, für das Widget Repos.
- Für das Widget Terminal, den Editor-Knopf und `[>_]`: **Windows Terminal** unter Windows oder
  **tmux** oder **kitty** unter Linux und macOS. Ohne eines davon funktioniert der Rest des Panes
  trotzdem.

**kitty:** Es nimmt Kommandos von außen nur mit eingeschalteter Fernsteuerung an. Trage diese
Zeilen in die `~/.config/kitty/kitty.conf` ein und starte kitty neu, ein Neuladen reicht für
`listen_on` nicht:

```
allow_remote_control socket-only
listen_on unix:@kitty-{kitty_pid}
enabled_layouts splits,stack
```

Ohne das Layout `splits` öffnet kitty das neue Fenster trotzdem, ordnet es aber nach seinem
eigenen Layout an und nicht in Pfeilrichtung. Andere Terminals wie Ghostty oder das
Xfce-Terminal haben kein Kommando, das ein Fenster von außen teilt. Starte Claude darin in tmux.

**Git Bash unter Windows:** Starte sie als Profil in Windows Terminal. Im eigenständigen
Git-Bash-Fenster (mintty) startet Claude Code nicht interaktiv und endet mit `Input must be
provided either through stdin or as a prompt argument`. Das liegt an diesem Fenster, nicht am
Mod.

## Installieren

1. Claude Code in einem Terminal starten:

   ```
   claude
   ```

2. Diese Zeile in die Eingabe tippen und Enter drücken:

   ```
   /plugin install turbo-mod --marketplace michaelblaess/turbo-mod
   ```

3. Claude Code fragt drei Dinge:
   - `Add marketplace?` - mit `y` antworten. Das sagt Claude Code nur, woher der Mod kommt.
   - Den Scope - Enter für *user*. Der Mod lädt dann in jeder Sitzung, die Du startest.
   - Die Optionen (Theme, Repo-Ordner, Sprache und so weiter) - Enter übernimmt die Vorgaben.
     Alles davon lässt sich später im Pane oder mit `/turbo` ändern.

Danach steht dort `Installed turbo-mod. Plugin is now active.`, und das Pane erscheint rechts.
Ein Neustart ist nicht nötig.

**Das Pane erscheint nicht?** Von selbst öffnet es sich erst ab 144 Spalten Terminalbreite.
In einem schmaleren Fenster tippst Du `/turbo`.

**Lieber auf Deutsch?** Unter dem Titel steht neben dem Theme der Knopf `[EN]`. Ein Klick stellt
das Pane auf Deutsch.

## Erste Schritte

- Beim allerersten Start zeigt das Pane einen kurzen Disclaimer in einem Rahmen. Klick einmal auf `[Verstanden]`.
  Bis dahin bleiben `[pull]`, `[alle fetchen]`, `[alle syncen]` und der Ticket-Befehl gesperrt, alles andere
  läuft. Die Antwort merkt sich der Mod auf diesem Rechner.
- Lass Claude eine Datei schreiben. Sie erscheint unter **Dateien**, die jüngste oben.
- Der Pfeil vor einer Überschrift klappt das Widget ein und wieder aus.
- Die Pfeile neben **Theme** unter dem Titel schalten durch die Farbschemata.
- Unter **Repos** wählst Du mit `[Ordner wählen]` den Ordner, in dem Deine Git-Repos liegen.
  `[Ordner hinzufügen]` nimmt einen zweiten dazu, etwa einen für die Arbeit und einen für eigene
  Projekte.

## Die Widgets

### Dateien

Jede Datei, die Claude über `Write`, `Edit` oder `NotebookEdit` geschrieben hat, die jüngste oben.
Dazu kommen Dateien, die ein Shell-Kommando angelegt oder geändert hat, im Repo, im Scratchpad der
Sitzung und in anderen Ordnern, die das Kommando nennt:

- laufende Nummer in der Reihenfolge des ersten Schreibens
- `+` für neu angelegt, `~` für geändert, `-` für gelöscht
- eine gelöschte Datei bleibt durchgestrichen stehen. Ihr bleibt nur der Knopf `[Pfad]`.
- Dateiname und Ordner als Links
- Größe, Zeitpunkt des letzten Schreibens und wie oft die Datei geschrieben wurde
- ein Knopf mit dem Namen Deines Editors (Vorgabe `[nvim]`), der die Datei in einem neuen Split
  öffnet. Der Knopf erscheint nur, wenn der Editor auf Deinem Rechner gefunden wurde.
- `[öffnen]` öffnet die Datei mit der Standardanwendung des Systems
- `[Pfad]` legt den Pfad der Datei in die Zwischenablage, `[Inhalt]` ihren ganzen Text.
  Praktisch für einen Entwurf, den Du woanders einfügen willst.

Ist die Liste länger als ihr Platz im Pane, blättert eine Zeile mit zwei Pfeilen und dem Bereich
(`◂ 6-10 von 11 ▸`) durch die Seiten. Nach der letzten Seite kommt wieder die erste. Ein neuer
Schreibvorgang bringt die Liste zurück auf Seite 1, weil die gerade geschriebene Datei oben
steht. Drei Dateien bleiben immer sichtbar. Reicht der Platz dafür nicht, scrollt das Pane.

### Terminal

Eine Zeile mit den drei Splits, jeder ein Pfeil in die Richtung, in der das neue Pane aufgeht,
und eine Zeile mit `[Neuer Tab]` und `[Letztes Pane schließen]`. Alles startet im Arbeitsordner
der Sitzung. `[Letztes Pane schließen]` fragt einmal nach: Der Knopf wird zu
`[Wirklich schließen?]` und schließt erst beim zweiten Klick innerhalb von fünf Sekunden. Unter
Windows Terminal steht in der Kopfzeile der Link zu einem Spickzettel für dessen Tastenkürzel.

### Repos

Der Zustand aller Git-Repos direkt unter einem oder mehreren Ordnern. Gezeigt werden nur Repos
mit Handlungsbedarf. Hinter dem Namen steht, was offen ist:

| Zeichen | Bedeutung |
|---|---|
| `~3` | drei geänderte Dateien, die git schon kennt |
| `?1` | eine neue Datei, die git noch nicht kennt |
| `↑1` | ein Commit, der noch nicht gepusht ist |
| `↓2` | zwei Commits, die Dir lokal fehlen (Stand des letzten Fetch) |

Das Widget startet eingeklappt und liest beim Aufklappen, danach alle zwei Minuten, solange es
offen ist.

- `[pull]` neben einem Repo führt dort `git pull --ff-only` aus, das holt vorher vom Server.
  Es spult nur vor: kein Merge-Commit, kein Rebase. Geht das nicht, erscheint die Begründung
  von git, und es ändert sich nichts. Ein Pull räumt nur `↓` ab. Ein Repo mit `~` oder `?`
  bleibt danach in der Liste, weil Deine eigenen Änderungen noch da sind.
- `[>_]` öffnet einen Terminal-Split im Ordner dieses Repos.
- `[alle fetchen]` führt in jedem Repo `git fetch` aus und liest neu. Damit siehst Du, welche
  Repos zurückliegen, denn das Lesen allein fragt nie einen Server.
- `[alle syncen]` holt erst alles vom Server wie `[alle fetchen]` und zieht danach jedes Repo
  per `git pull --ff-only` nach, das zurückliegt und weder geänderte Dateien noch eigene
  Commits hat. Die übrigen bleiben unangetastet, die Meldung am Ende zählt nachgezogene,
  übersprungene und fehlgeschlagene Repos. Weil der Knopf viele Repos auf einmal ändert,
  braucht er einen zweiten Klick.
- Mehr als sechs Repos mit Änderungen stehen auf Seiten, `◂ 1-6 von 13 ▸` blättert wie bei den
  Dateien.
- `[Ordner hinzufügen]` nimmt einen weiteren Ordner dazu, das `×` vor einem Ordner nimmt ihn aus
  der Liste. Bei mehr als einem Ordner stehen die Repos nach Ordner gruppiert.
- Ist eine Ticket-Adresse gesetzt, wird die Ticketnummer im Branchnamen (`ABC-123` in
  `feature/ABC-123-fix`) zum Link auf das Ticket. Einmal setzen mit
  `/turbo ticket https://jira.example.com/browse/{id}`.

### Claude

Was Claude Code für die laufende Sitzung misst, als Balken wie bei `/usage`: jedes Limit-Fenster
mit dem verbrauchten Anteil und der Uhrzeit des Resets, danach das Kontextfenster mit den Kosten
bisher. Ein Balken ist grün, ab 80 % gelb und ab 95 % rot.

Die Werte kommen nach jeder Antwort und einmal je Minute, solange das Widget offen ist,
`[neu lesen]` holt sie sofort. Das Pane fragt dafür keinen Server: Claude Code kennt die Limits
aus seiner letzten Antwort, Verbrauch in einer anderen Sitzung erscheint hier also erst nach der
nächsten Antwort in dieser. In der Kopfzeile steht der Link zu einem Spickzettel für Claude Code.

Neben `[neu lesen]` stehen `[/compact]` und `[/clear]`. Sie tun, was die gleichnamigen Befehle
tun: das Gespräch zusammenfassen, um Kontext freizugeben, oder ein neues beginnen. Beides ändert
das Gespräch endgültig, deshalb wird der Knopf zu `[Wirklich?]` und läuft erst beim zweiten
Klick innerhalb von fünf Sekunden.

### Neue Tickets (optional)

**Braucht ein zweites Programm, das auf Deinem Rechner installiert ist.** Der Mod spricht nie
selbst mit einem Ticketsystem und kennt keine Zugangsdaten. Für Jira ist dieses Programm
[ticketprofiler-tui](https://github.com/michaelblaess/ticketprofiler-tui), ab Version 2.0.0. Ohne
ticketprofiler-tui oder einen eigenen Befehl, der dasselbe leistet, bleibt das Widget aus.

Ist ticketprofiler-tui installiert und eingerichtet, schaltest Du das Widget so ein:

```
/turbo feed ticketprofiler-tui --new-tickets-json
```

Liegt `ticketprofiler-tui` nicht im PATH, gib den vollen Pfad an. Ein Pfad mit Leerzeichen steht in
doppelten Anführungszeichen. `/turbo feed aus` schaltet das Widget wieder ab, auch wenn die Option
`ticketFeed` gesetzt ist.

Der Mod startet den Befehl beim Aufklappen des Widgets, bei `[neu lesen]` und alle zehn Minuten,
solange es offen ist, und listet, was zurückkommt: die Ticketnummer als Link, dahinter der
Titel, höchstens acht Tickets.

**Ein anderes Ticketsystem:** Es geht jeder Befehl, der ein JSON-Objekt in dieser Form ausgibt.
Du nennst ihn mit `/turbo feed <befehl>`. Je Ticket ist nur `key` Pflicht, weitere Felder werden
übergangen:

```json
{
  "since": "2026-10-07",
  "tickets": [{ "key": "ABC-123", "summary": "Zähler läuft über", "url": "https://jira.example.com/browse/ABC-123" }]
}
```

Eine `message` in diesem Objekt erscheint statt der Liste, etwa wenn der Befehl den Server nicht
erreicht hat.

### TODO

Eine einfache Liste für Ideen und für Dinge, die Du nicht vergessen willst.

- `+` blendet ein Textfeld ein. Enter speichert die Aufgabe, `[abbrechen]` verwirft sie.
- `[ ]` hakt eine Aufgabe ab, erledigte stehen durchgestrichen unten.
- Ein Doppelklick auf den Text holt ihn zum Bearbeiten ins Textfeld zurück.
- `✕` löscht die Aufgabe nach einer Rückfrage.
- `[N erledigte archivieren]` räumt alles Abgehakte nach einer Rückfrage in ein Archiv neben
  der Liste, unter einer Überschrift mit dem Tag. Lässt sich das Archiv nicht schreiben, bleibt
  alles in der Liste.
- `[kopieren]` legt die offenen Aufgaben als einfache Liste in die Zwischenablage.
- `/turbo todo <text>` legt eine Aufgabe an, ohne dass Du das Pane anfasst.
- `/turbo todo kopieren` macht dasselbe wie der Knopf, `/turbo todo export` schreibt die ganze
  Liste als JSON neben die Datei. Nur das Wort allein gilt als Befehl, `/turbo todo export für
  den Druck` ist eine Aufgabe.

Solange die Liste leer ist, bleibt der Abschnitt eingeklappt. Der Kopf zeigt die Zahl der
offenen Aufgaben auch dann.

Eine lange Aufgabe kürzt das Pane mit drei Punkten, im Textfeld steht der ganze Text. Eine
erledigte Aufgabe lässt sich erst bearbeiten, wenn der Haken wieder draußen ist. Der Cursor
springt nur dann von selbst ins Textfeld, wenn Deine Eingabezeile leer ist.

Die Aufgaben liegen in einer Markdown-Datei auf Deinem Rechner, als Vorgabe in
`~/.claude/turbo-mod-todo.md`. Du kannst sie in jedem Editor bearbeiten:

```markdown
- [ ] Release-Notizen schreiben <!-- 2026-10-16 -->
- [ ] Idee: dunkle Variante des Logos
- [x] Alte Branches aufräumen
```

Eine neue Aufgabe bekommt den Tag, an dem Du sie notiert hast, als Kommentar am Zeilenende.
Markdown zeigt ihn nicht an, Umbenennen und Abhaken lassen ihn stehen. Zeilen ohne Tag sind
genauso gültig.

Zeilen, die keine Aufgabe sind, lässt der Mod stehen. `/turbo todo datei <pfad>` legt die Liste
an einen anderen Ort. Ein Ordner in einem Git-Repo wird abgelehnt, damit die Aufgaben nie in
einer Historie landen. Archiv und Export liegen im selben Ordner wie die Liste
(`turbo-mod-todo-archive.md`, `turbo-mod-todo.json`), für sie gilt also derselbe Schutz.

### retro-amp (optional)

Wenn Du [retro-amp](https://github.com/michaelblaess/retro-amp) benutzt, den Musikplayer fürs
Terminal, zeigt das Pane, was gerade läuft, so ähnlich wie das Display einer Sportuhr:

- Interpret und Titel, die gespielte Zeit als Balken mit `1:03 / 5:00` dahinter.
- `[◂◂]` zurück, `[❚❚]` oder `[▶]` Pause und Wiedergabe, `[▸▸]` weiter, `[■]` Stopp.
- Ist retro-amp beendet, bleibt der letzte Titel gedimmt unter "zuletzt gespielt" stehen, ohne
  Knöpfe.

Ohne retro-amp erscheint der Abschnitt gar nicht. Der Mod sucht die Datei
`~/.retro-amp/now-playing.json`, die retro-amp schreibt, solange es läuft. Das kann retro-amp ab
Version 0.36.0. Ist der Abschnitt aufgeklappt, liest der Mod die Datei einmal pro Sekunde, sonst
alle zehn Sekunden.

### Befehle

Slash-Befehle, die Du oft brauchst, etwa `/daily` oder `/repo-sync`, als Knöpfe im Pane. Der
Knopf `[Befehle]` neben `/compact` und `/clear` öffnet einen Dialog mit allen Slash-Befehlen, die
Du gerade ausführen kannst. Die meistgetippten stehen oben, ein Filter grenzt die Liste ein. Ein
Häkchen legt den Befehl in den Abschnitt Befehle, ein Druck auf seinen Knopf führt ihn aus, als
hättest Du ihn getippt. Arbeitet Claude gerade, wartet er, bis die Antwort fertig ist.

Die Häkchen stehen in `~/.claude/turbo-mod-commands.md`, ein Befehl je Zeile:

```markdown
# Schnellbefehle von Turbo-MOD

- /daily
- /repo-sync
```

Du kannst die Datei auch von Hand bearbeiten. Ohne Häkchen gibt es den Abschnitt nicht, er nimmt
der Dateiliste also keinen Platz.

## Befehle

| Befehl | Wirkung |
|---|---|
| `/turbo` | Pane ein- oder ausblenden |
| `/turbo theme <name>` | Farbschema wählen, ohne Namen kommt die Liste |
| `/turbo repos <pfad>` | Repo-Ordner auf diesem Rechner hinzufügen, ohne Pfad neu lesen |
| `/turbo repos entfernen <pfad>` | Repo-Ordner aus der Liste nehmen |
| `/turbo ticket <adresse>` | Ticket-Adresse mit `{id}`, ohne Adresse: anzeigen |
| `/turbo feed <befehl>` | Widget Neue Tickets einschalten, `aus` schaltet es ab |
| `/turbo todo <text>` | Aufgabe in die TODO-Liste legen, ohne Text: offene zählen |
| `/turbo todo datei <pfad>` | Datei der TODO-Liste setzen, ohne Pfad: anzeigen |
| `/turbo todo kopieren` | offene Aufgaben in die Zwischenablage |
| `/turbo todo export` | ganze Liste als JSON neben die Datei schreiben |
| `/turbo befehle` | Dialog zum Wählen der Schnellbefehle öffnen |
| `/turbo sprache <de\|en>` | Sprache des Panes und der Antworten |
| `/turbo leeren` | Liste der Dateien zurücksetzen, die Nummern beginnen wieder bei 1 |
| `/turbo effekt` | Titeleffekt aus- oder einschalten |
| `/turbo demo` | erfundene Beispieldaten ein- oder ausblenden, für ein Bildschirmfoto ohne eigene Arbeit |

Die englischen Wörter `lang`, `clear`, `effect`, `remove` und `off` gehen genauso. Alles, was Du
so setzt, gilt je Rechner und übersteht den Neustart.
Das Schließen-Zeichen des Panes oder `ctrl+x x` blendet es ebenfalls aus.

## Farbschemata

41 Retro-Schemata aus [textual-themes](https://github.com/michaelblaess/textual-themes),
zum Beispiel `brotkasten`, `boing`, `synthwave`, `lenseflare` und `christophorus`. `standard`
folgt dem Theme, das in Claude Code eingestellt ist.

Vier davon:

<p align="center">
  <img src="docs/screenshots/pane-miami-de.png" width="24%" alt="Das Pane im Farbschema miami">
  <img src="docs/screenshots/pane-classic-navy-de.png" width="24%" alt="Das Pane im Farbschema classic-navy">
  <img src="docs/screenshots/pane-ascot-de.png" width="24%" alt="Das Pane im Farbschema ascot">
  <img src="docs/screenshots/pane-bunty-de.png" width="24%" alt="Das Pane im Farbschema bunty">
</p>

## Einstellungen

Unter `/config` oder in `~/.claude/settings.json` unter `pluginConfigs["turbo-mod"].options`.
Was Du auf einem Rechner im Pane oder mit `/turbo` gesetzt hast, geht dort vor.

| Feld | Vorgabe | Bedeutung |
|---|---|---|
| `theme` | `standard` | Farbschema |
| `reposRoot` | leer | Repo-Ordner, mehrere durch `;` getrennt |
| `language` | `en` | Sprache des Panes, `en` oder `de` |
| `ticketUrl` | leer | Ticket-Adresse mit `{id}` |
| `ticketFeed` | leer | Befehl für das Widget Neue Tickets |
| `editor` | `nvim` | Programm hinter dem Editor-Knopf, Name oder voller Pfad |

Ohne Ordner aus dem Pane und ohne `reposRoot` gilt die Umgebungsvariable `TURBO_MOD_REPOS`.

## Aktualisieren und entfernen

```
claude plugin update turbo-mod
claude plugin uninstall turbo-mod
```

Nach einer Aktualisierung in einer laufenden Sitzung `/reload-plugins` tippen.

## Was der Mod ausführt, schreibt und sendet

Turbo-MOD zeichnet ein Pane und startet Programme auf Deinem Rechner. Eigene Netzwerkaufrufe macht
er nicht, und an einen Server von mir geht nichts.

**Programme, die er startet**

- `git`, nur lesend, für die Repo-Liste und die Dateiliste: `status`, `rev-parse` und `diff`. Das
  läuft im Takt und nach jedem Shell-Kommando der Sitzung.
- `git fetch` und `git pull --ff-only`, nur wenn Du `[alle fetchen]`, `[alle syncen]` oder
  `[pull]` drückst. Diese beiden sprechen mit Deinem Git-Remote.
- Dein Terminal, für die Split-Knöpfe: `wt.exe` im Windows Terminal, `tmux` oder `kitty @`. Unter
  Windows startet `[Letztes Pane schließen]` ein kurzes PowerShell-Skript.
- Den eingestellten Editor, wenn Du den Editor-Knopf einer Datei drückst.
- `explorer.exe`, `open` oder `xdg-open`, wenn Du eine Datei mit ihrer Standardanwendung öffnest.
- Die Zwischenablage: PowerShell `Set-Clipboard` unter Windows, `pbcopy` unter macOS, `wl-copy`
  oder `xclip` unter Linux.
- Einen Ordnerdialog, wenn Du einen Repo-Ordner auswählst: PowerShell unter Windows, `osascript`
  unter macOS, `zenity` unter Linux.
- Das Kommando aus `/turbo feed`, genau so, wie Du es eingegeben hast. Der Mod liest seine Ausgabe
  als JSON. Ohne diese Einstellung läuft nichts. Was das Kommando tut, liegt bei Dir. Aus dem
  Gespräch gibt der Mod ihm nichts mit, keine zusätzlichen Argumente und keine Eingabe. Es läuft
  nur, was in der Einstellung steht.

Die PowerShell-Skripte zum Schließen eines Panes, für die Zwischenablage und den Ordnerdialog
stehen als fester Text in `src/platform.ts`. Kopierte Texte und Dateipfade bekommt das Skript
für die Zwischenablage in einer Umgebungsvariable, nie als Teil des Skripts. Heruntergeladen wird
nichts, und keines davon startet ein weiteres Skript.

**Was er liest**

- Die Dateipfade aus den Werkzeugaufrufen der Sitzung, für die Liste der Dateien, die Claude
  geschrieben hat.
- Kontextgröße und Limits, wie Claude Code sie meldet.
- Diese Umgebungsvariablen und keine anderen: `OS`, `WT_SESSION`, `TMUX`, `KITTY_WINDOW_ID`,
  `KITTY_LISTEN_ON` und `TERM_PROGRAM`, um das Terminal zu erkennen, `HOME` und `USERPROFILE` für
  den Benutzerordner, `TEMP` und `TMPDIR` für den temporären Ordner, den ein Shell-Kommando nennt,
  und `TURBO_MOD_REPOS` für den Repo-Ordner. `KITTY_LISTEN_ON` ist der Pfad
  zum Steuer-Socket von kitty, kein Geheimnis.
- `~/.retro-amp/now-playing.json`, wenn es sie gibt: Zustand, Interpret, Titel und Zeit des
  Stücks, das retro-amp spielt.
- Die Liste der Slash-Befehle und die Eingabehistorie `~/.claude/history.jsonl`, nur beim
  Öffnen des Dialogs für die Schnellbefehle, um die Befehle nach Nutzung zu sortieren. Es
  zählt nur der Name eines Befehls, nichts sonst von dem, was Du getippt hast.

**Was er schreibt**

- Die TODO-Liste, in der Vorgabe `~/.claude/turbo-mod-todo.md`, und daneben zwei Dateien, die
  nur auf Knopfdruck oder Befehl entstehen: das Archiv der erledigten Aufgaben
  (`turbo-mod-todo-archive.md`) und den Export (`turbo-mod-todo.json`).
- Die angehakten Schnellbefehle, `~/.claude/turbo-mod-commands.md`.
- `~/.retro-amp/control`, ein Wort wie `next`, nur wenn Du einen Knopf im Abschnitt retro-amp
  drückst. retro-amp liest die Datei und löscht sie. Das ist die einzige Datei, nach der ein
  anderes Programm handelt, und sie nimmt nur die Wörter `play_pause`, `next`, `previous` und
  `stop`.
- Seine Einstellungen, im Speicher, den Claude Code jedem Mod gibt.

Keine dieser Dateien ist eine Build-, Start-, Einstellungs- oder Anweisungsdatei, und Claude
Code liest sie nicht. Sie liegen in `~/.claude/`, weil es diesen Ordner auf jedem Rechner mit
Claude Code gibt. `/turbo todo datei <pfad>` legt die TODO-Liste woanders hin. Eine TODO-Liste,
die in einem Git-Repo liegt, schreibt der Mod nicht.

**Slash-Befehle, die er ausführt**

- `/compact` und `/clear`, jeweils erst nach dem zweiten Druck auf den Knopf innerhalb von fünf
  Sekunden.
- Die angehakten Schnellbefehle, jeder nur, wenn Du seinen Knopf drückst.

**Hooks, die er anmeldet**

- `session.start`: öffnet das Pane.
- `command.run`, nur für `/turbo`: beantwortet die eigenen Unterbefehle. Andere Slash-Befehle
  sieht er nicht und ändert sie nicht.
- `tool.call`: merkt sich den Pfad einer Datei, die Claude geschrieben hat, liest aus dem Text
  eines Shell-Kommandos die genannten Pfade und vergleicht vorher und nachher, welche Dateien sich
  geändert haben. Jeder Aufruf geht unverändert durch,
  blockiert wird keiner.
- `session.measure`, `ui.focus` und `ui.render`: die Kontextgröße für das Claude-Widget und das
  Zeichnen des Panes.

**Zugangsdaten**

Der Mod liest kein Token, keinen Schlüssel und kein Passwort, weder aus der Umgebung noch aus
einer Datei. Wo im Code `tokens` steht, ist die Kontextgröße der Sitzung gemeint. `git fetch` und
`git pull` nutzen den Zugang, den Dein git schon hat, der Mod sieht ihn nicht.

Die Links in der Kopfzeile zeigen auf dieses Repo und auf michaelblaess.de. Dein Terminal öffnet
sie beim Klick, der Mod lädt sie nicht.

## Grenzen

- Ein Shell-Kommando sagt nicht, welche Dateien es schreibt. Der Mod schaut deshalb vor und nach
  jedem Kommando an drei Stellen: über git im Repo der Sitzung und in Repos, in die das Kommando mit
  `cd` oder `git -C` geht, im Scratchpad samt Unterordnern und bei den Dateien, die das Kommando nennt.
- An anderen Orten sieht er keine Datei, deren Name erst in einem Skript entsteht, und auch nicht,
  was ein Kommando im Hintergrund später schreibt.
- Eine Datei, die git in einem dieser Repos ignoriert, erscheint nach einem Shell-Kommando nicht.
- Ändert ein Kommando an einer Stelle mehr als 25 Dateien, gilt es als Pull, Checkout oder Installation und
  wird nicht aufgelistet.
- Ein Shell-Kommando, das eine Datei löscht, wird nur erkannt, wenn die Datei schon in der Liste
  stand oder die Löschung committet wurde.
- Ob eine gelistete Datei noch existiert, prüft der Mod alle 15 Sekunden und nach jedem
  Shell-Kommando.
- In der Desktop-App gibt es keine `file:`-Links, dort steht der Pfad als Text.
- Windows Terminal hat kein Kommando zum Schließen eines Panes und keines für einen Split nach
  links. Der Split nach links teilt deshalb rechts und tauscht die beiden Panes.
  `[Letztes Pane schließen]` setzt den Fokus auf das zuvor aktive Pane und schickt dann
  Strg+Umschalt+W an das Fenster im Vordergrund. Gibt es kein anderes Pane, schließt das den
  Tab, in dem Claude läuft.
- Andere Terminals (WezTerm, GNOME Terminal, Ghostty) werden beim Teilen nicht unterstützt.
- Die Ordnerauswahl braucht unter Linux `zenity`, die Knöpfe für die Zwischenablage `wl-copy`
  oder `xclip`.
- `[Inhalt]` ist für Textdateien gedacht.
- Windows Terminal öffnet Links nur mit gedrückter Strg-Taste. Die Knöpfe reagieren auf einen
  einfachen Klick.
- Ein Knopf nimmt keine Farbe an, er zeichnet in der Schriftfarbe des Terminals. Auf hellen
  Schemata stehen die Knöpfe deshalb auf einem dunklen Grund. Bei einem hellen Terminal und
  einem dunklen Schema kann ein Knopf schlecht lesbar sein.
- Das Lesen der Repos fragt nie einen Server. "Voraus" und "zurück" stammen vom letzten Fetch,
  nur `[pull]`, `[alle fetchen]` und `[alle syncen]` sprechen mit dem Server. Sie warten höchstens
  eine Minute je Repo.
- Gelesen werden höchstens 80 Ordner unter jedem Repo-Ordner.

## Für Entwickler

Repo klonen und den Mod aus dem Ordner laden. Claude Code beobachtet den Ordner und lädt den
Mod beim Speichern einer Datei neu.

```
git clone https://github.com/michaelblaess/turbo-mod
claude --plugin-dir turbo-mod
```

Soll er in jeder Sitzung laden, gehört der absolute Pfad des Klons in die Umgebungsvariable
`CLAUDE_CODE_PLUGIN_DIRS`. Ein Terminal, das schon offen war, behält den alten Wert, starte es
also neu.

Beim Laden legt Claude Code die Typen der Mod-Schnittstelle nach `.claude-plugin/types/`
(von git ausgenommen). Damit laufen:

```
npm install        # einmal: Biome und TypeScript, nur für die Entwicklung
npm run build      # fügt src/ zu hooks/register.tsx zusammen, nach jeder Änderung
npm run check      # Biome, tsc, claude plugin validate, claude plugin test
npm run format     # Biome richtet die Formatierung und was sich gefahrlos beheben lässt
```

Biome prüft und formatiert `src/` und `types/`, die erzeugte `src/palettes.ts` bleibt außen
vor. `package-lock.json` wird nicht committet, es hängt an der Registry des Rechners.

Die Quellen liegen in `src/`. `src/register.tsx` meldet nur die Hooks an. Was der Mod tut, liegt in
`src/actions/`, was er zeichnet, in `src/widgets/`, je Thema oder Abschnitt eine Datei.

Claude Code lädt `hooks/register.tsx`. `tools/build.mjs` fügt alle Quellen zu dieser einen Datei
zusammen, mit Typen und Kommentaren, weil das Plugin-Verzeichnis von Anthropic die Schnittstelle nur
innerhalb einer Datei verfolgt. Bitte nicht von Hand ändern. `npm run check` schlägt fehl, wenn sie
veraltet ist.

Die Texte liegen in `src/texts.ts`, ein Block je Sprache. Die Paletten in
`src/palettes.ts` sind ein Schnappschuss, geschrieben von `tools/snapshot_palettes.py`.

## Lizenz

[Apache License 2.0](LICENSE) - (c) 2026 Michael Blaess
