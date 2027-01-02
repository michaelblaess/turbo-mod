// Generated from src/ by tools/build.mjs, do not edit. Changes belong in src/.

import type { EngineInterface, PluginOptions, Register, RenderInput } from 'claude-code'
import { atom, read, update } from 'claude-code'
import type { FeedState, FeedTicket, FileEntry, HostInfo, MusicState, NowPlaying, RepoEntry, ReposState, TodoItem, TodoState, UsageState } from '../types'

// ---- src/about.ts ----

// Name, version and addresses of the mod.

// Must match the version in .claude-plugin/plugin.json
const VERSION = '0.18.1'

const PANE = 'turbo-mod'

const PANE_TITLE = 'Turbo-MOD'

// U+265E is the knight from the chess symbols
const TITLE = '♞ Turbo-MOD'

const AUTHOR = '(c) 2026 Michael Blaess'

const AUTHOR_URL = 'https://www.michaelblaess.de'

const TAGLINE = ' · Open Source @ 16 MHz'

const REPO_URL = 'https://github.com/michaelblaess/turbo-mod'

// ---- src/state.ts ----

// The state of the mod: what the host keeps for the session, and what holds per module load.
// Claude Code reads from the source which values a file uses. Each file therefore names its own with
// `atom`, the values they start with stand here once.

const NO_REPOS: ReposState = {
  roots: [],
  list: [],
  checkedAt: 0,
  isBusy: false,
  isFetching: false,
  pulling: '',
  note: '',
}

const NO_HOST: HostInfo = { os: 'linux', terminal: 'none' }

const NO_FEED: FeedState = { command: '', list: [], since: '', checkedAt: 0, isBusy: false, note: '' }

const NO_USAGE: UsageState = { measuredAt: 0, tokens: 0, window: 0, limits: [], usd: -1 }

const NO_TODO: TodoState = { path: '', list: [], editing: -2, checkedAt: 0, note: '' }

const NO_MUSIC: MusicState = { statusPath: '', controlPath: '', checkedAt: 0 }

const NO_FILES: FileEntry[] = []

// The repo overview starts collapsed so that git does not run unasked
const FIRST_FOLDED: Record<string, boolean> = { repos: true }

type PickState = {
  commands: CommandEntry[]
  picked: string[]
  path: string
  placed: string
  filter: string
  page: number
}

const NO_PICKS: PickState = { commands: [], picked: [], path: '', placed: '', filter: '', page: 0 }

/**
 * What applies per module load and not per session: after a reload the timers are gone and the
 * start runs again. One object, since an importing file cannot assign to a variable.
 */
const memory: {
  isStarted: boolean
  isRestoring: boolean
  isTitleLooping: boolean
  /** The last press on the text of a task, for the double click that opens the field. */
  lastTextPress: { key: string; at: number }
  /** While sample data is shown, nothing real may be read or written into the pane. */
  isDemo: boolean
  /** True while [sync all] works through the repos, so its button shows the dots and [pull] does not. */
  isSyncingAll: boolean
  /** What the pane showed before the sample data. */
  beforeDemo:
    | {
        files: FileEntry[]
        repos: ReposState
        feed: FeedState
        usage: UsageState
        todo: TodoState
        collapsed: Record<string, boolean>
      }
    | undefined
  /** The language from the options, it applies until the start has read the remembered choice. */
  optionLanguage: Lang
} = {
  isStarted: false,
  isRestoring: false,
  isTitleLooping: true,
  lastTextPress: { key: '', at: 0 },
  isDemo: false,
  isSyncingAll: false,
  beforeDemo: undefined,
  optionLanguage: 'en',
}

const files = atom({ plugin: 'turbo-mod', key: 'files' } as const, NO_FILES)
const repos = atom({ plugin: 'turbo-mod', key: 'repos' } as const, NO_REPOS)
const feed = atom({ plugin: 'turbo-mod', key: 'feed' } as const, NO_FEED)

/**
 * Changes the repos, feed or files from work that may still run when the sample data comes up. Its
 * result then goes to what is kept for later and never into the sample.
 */
async function putRepos($: EngineInterface, change: (now: ReposState) => ReposState): Promise<void> {
  if (memory.isDemo && memory.beforeDemo !== undefined) memory.beforeDemo.repos = change(memory.beforeDemo.repos)
  else await update($, repos, change)
}

async function putFeed($: EngineInterface, change: (now: FeedState) => FeedState): Promise<void> {
  if (memory.isDemo && memory.beforeDemo !== undefined) memory.beforeDemo.feed = change(memory.beforeDemo.feed)
  else await update($, feed, change)
}

async function putFiles($: EngineInterface, change: (now: FileEntry[]) => FileEntry[]): Promise<void> {
  if (memory.isDemo && memory.beforeDemo !== undefined) memory.beforeDemo.files = change(memory.beforeDemo.files)
  else await update($, files, change)
}

// ---- src/texts.ts ----

// All texts shown in the pane and in the answers of /turbo, per language - without $ and therefore directly testable.

const LANGUAGES = ['de', 'en'] as const
type Lang = (typeof LANGUAGES)[number]

type Texts = {
  files: string
  fileCount: (count: number) => string
  nothingWritten: string
  gone: string
  more: (count: number) => string
  range: (from: number, to: number, total: number) => string
  clearList: string
  open: string
  terminal: string
  noTerminal: string
  terminalHints: Record<string, string>
  sheet: string
  confirmClose: string
  confirmRun: string
  compacted: string
  hostFailed: (what: string) => string
  /** Label per terminal command, keys as in platform.ts. */
  actions: Record<string, string>
  repos: string
  reposCount: (dirty: number, total: number) => string
  noFolder: string
  pickFolder: string
  addFolder: string
  fetchAll: string
  fetching: string
  syncAll: string
  syncing: string
  synced: (pulled: number, skipped: number, failed: number, unreached: number) => string
  /** Repos whose server gave no answer to a fetch. */
  unreached: (count: number) => string
  reposBusy: string
  pull: string
  pulled: (name: string) => string
  rootRemoved: (root: string) => string
  rootUnknown: (root: string) => string
  session: string
  context: string
  of: string
  resets: string
  cost: string
  /** Label per rate-limit window, keys as the host reports them. */
  limits: Record<string, string>
  noReading: string
  copyPath: string
  copyContent: string
  copied: (what: string) => string
  ticketSet: (url: string) => string
  ticketNone: string
  feed: string
  feedCount: (count: number, since: string) => string
  feedEmpty: string
  feedSet: (command: string) => string
  feedOff: string
  demoOn: string
  demoOff: string
  feedNone: string
  /** Notes of the feed, keys as in feed.ts and register.tsx. */
  feedNotes: Record<string, string>
  todo: string
  todoOpen: (open: number) => string
  music: string
  /** What retro-amp does right now, by the state of its status file. */
  musicStates: Record<string, string>
  /** retro-amp has ended or no longer writes. The track shown is the last one. */
  musicLast: string
  /** retro-amp runs, but no track is loaded yet. */
  musicNoTrack: string
  musicUnwritable: string
  /** The widget with the ticked slash commands. */
  commands: string
  commandsPick: string
  commandsUnwritable: string
  /** The heading of the Markdown file that holds the ticks. */
  commandsFileHeading: string
  commandsTitle: string
  pickSummary: (all: number, ticked: number) => string
  pickFilter: string
  pickFilterSubmit: string
  pickBack: string
  pickNext: string
  pickPage: (page: number, pages: number) => string
  pickClose: string
  pickOpened: (all: number) => string
  pickNotPlaced: (reason: string) => string
  todoCount: (open: number) => string
  todoEmpty: string
  todoPlaceholder: string
  todoSave: string
  todoCancel: string
  todoTidy: (done: number) => string
  todoAdded: (text: string) => string
  todoFailed: string
  todoFile: (path: string) => string
  todoFileSet: (path: string) => string
  todoInRepo: (path: string) => string
  todoNotes: Record<string, string>
  todoCopy: string
  todoCopied: (open: number) => string
  todoNothingOpen: string
  todoExported: (path: string, count: number) => string
  todoExportFailed: (path: string) => string
  todoArchiveFailed: (path: string) => string
  noticeTitle: string
  notice: string
  accept: string
  acceptFirst: string
  reread: string
  reading: string
  allClean: string
  unreadable: string
  /** Notes of the repo overview, keys as in ReposState.note. */
  notes: Record<string, string>
  /** Title of the folder dialog. No apostrophe, it sits inside a PowerShell string. */
  pickTitle: string
  colors: string
  commandDescription: string
  help: string
  hidden: string
  shown: (version: string) => string
  cleared: string
  effectOn: string
  effectOff: string
  themeList: (names: string) => string
  themeUnknown: (name: string) => string
  themeSet: (name: string) => string
  rootMissing: string
  reposResult: (total: number, root: string, dirty: number) => string
  languageSet: string
  languageUnknown: (name: string) => string
  runFailed: (what: string, program: string) => string
  pickFailed: (program: string) => string
}

const DE: Texts = {
  files: 'Dateien',
  fileCount: count => (count === 1 ? '1 Datei' : `${count} Dateien`),
  nothingWritten: 'Noch nichts geschrieben. Hier erscheint jede Datei, die Claude anlegt oder ändert.',
  gone: 'gelöscht',
  more: count => `... und ${count} weitere`,
  range: (from, to, total) => `${from}-${to} von ${total}`,
  clearList: 'Liste leeren',
  open: 'öffnen',
  terminal: 'Terminal',
  noTerminal: 'Kein teilbares Terminal erkannt. Unterstützt sind Windows Terminal, tmux und kitty.',
  terminalHints: {
    'kitty-remote-off':
      'kitty erkannt, die Fernsteuerung ist aber aus. Setze allow_remote_control und listen_on in der kitty.conf und starte kitty neu.',
    ghostty: 'Ghostty erkannt. Es lässt sich von außen nicht teilen, starte Claude darin in tmux.',
  },
  sheet: 'Spickzettel',
  confirmClose: 'Wirklich schließen?',
  confirmRun: 'Wirklich?',
  compacted: 'Gespräch zusammengefasst.',
  hostFailed: what => `${what} ließ sich von hier aus nicht starten. Tippe den Befehl in die Eingabe.`,
  actions: {
    'split-left': 'Split links',
    'split-right': 'Split rechts',
    'split-down': 'Split unten',
    'new-tab': 'Neuer Tab',
    'close-last': 'Letztes Pane schließen',
  },
  repos: 'Repos',
  reposCount: (dirty, total) => `${dirty} von ${total} mit Änderungen`,
  noFolder: 'Noch kein Ordner gesetzt.',
  pickFolder: 'Ordner wählen',
  addFolder: 'Ordner hinzufügen',
  fetchAll: 'alle fetchen',
  fetching: 'fetcht ...',
  unreached: count => `git fetch fehlgeschlagen bei ${count} ${count === 1 ? 'Repo' : 'Repos'}.`,
  reposBusy: 'Die Repos werden gerade gelesen, bitte gleich noch einmal.',
  syncAll: 'alle syncen',
  syncing: 'synct ...',
  synced: (pulled, skipped, failed, unreached) =>
    [
      `${pulled} nachgezogen`,
      skipped > 0 ? `${skipped} übersprungen (eigene Änderungen oder Commits)` : '',
      failed > 0 ? `${failed} fehlgeschlagen, [pull] am Repo nennt den Grund` : '',
      unreached > 0 ? `${unreached} nicht gefetcht` : '',
    ]
      .filter(part => part.length > 0)
      .join(', ')
      .concat('.'),
  pull: 'pull',
  pulled: name => `${name}: auf dem Stand des Servers.`,
  rootRemoved: root => `Repo-Ordner entfernt: ${root}`,
  rootUnknown: root => `Kein Repo-Ordner "${root}" gesetzt.`,
  session: 'Claude',
  context: 'Kontext',
  of: 'von',
  resets: 'Reset',
  cost: 'Kosten',
  limits: { five_hour: 'Aktuelle Sitzung', seven_day: 'Aktuelle Woche', spend_limit: 'Budget' },
  noReading: 'Noch keine Werte. Sie kommen nach der ersten Antwort.',
  copyPath: 'Pfad',
  copyContent: 'Inhalt',
  copied: what => `${what} liegt in der Zwischenablage.`,
  ticketSet: url => `Ticket-Adresse: ${url}`,
  ticketNone: 'Keine Ticket-Adresse gesetzt. Beispiel: /turbo ticket https://jira.example.com/browse/{id}',
  feed: 'Neue Tickets',
  feedCount: (count, since) => (since.length > 0 ? `${count} seit ${since}` : String(count)),
  feedEmpty: 'Keine neuen Tickets.',
  feedSet: command => `Neue Tickets kommen von: ${command}`,
  feedOff: 'Neue Tickets abgeschaltet.',
  demoOn: 'Beispieldaten eingeblendet, nichts davon ist echt. /turbo demo blendet sie wieder aus.',
  demoOff: 'Beispieldaten ausgeblendet.',
  feedNone: 'Kein Befehl gesetzt. /turbo feed <befehl> schaltet das Widget ein, /turbo feed aus schaltet es ab.',
  feedNotes: {
    'no-json': 'Der Befehl hat kein JSON ausgegeben.',
    'no-start': 'Der Befehl ließ sich nicht starten oder hat nicht geantwortet.',
  },
  todo: 'TODO',
  todoOpen: open => (open === 0 ? '' : `${open} offen`),
  music: 'retro-amp',
  musicStates: { playing: '▶ läuft', paused: '❚❚ Pause', stopped: '■ gestoppt' },
  musicLast: 'zuletzt gespielt',
  musicNoTrack: 'kein Titel geladen',
  musicUnwritable: 'Der Befehl für retro-amp ließ sich nicht schreiben.',
  commands: 'Befehle',
  commandsPick: 'wählen',
  commandsUnwritable: 'Die Auswahl der Befehle ließ sich nicht speichern.',
  commandsFileHeading: 'Schnellbefehle von Turbo-MOD',
  commandsTitle: 'Befehle wählen',
  pickSummary: (all, ticked) => `${all} Befehle, ${ticked} angehakt. Esc schließt.`,
  pickFilter: 'Filter',
  pickFilterSubmit: 'filtern',
  pickBack: '[zurück]',
  pickNext: '[weiter]',
  pickPage: (page, pages) => `Seite ${page} von ${pages}`,
  pickClose: '[schließen]',
  pickOpened: all => `${all} Befehle gelesen, der Dialog ist offen.`,
  pickNotPlaced: reason => `Der Dialog ließ sich nicht öffnen: ${reason}`,
  todoCount: open => (open === 1 ? '1 Aufgabe offen.' : `${open} Aufgaben offen.`),
  todoEmpty: 'Noch keine Aufgaben.',
  todoPlaceholder: 'Neue Aufgabe',
  todoSave: 'speichern',
  todoCancel: 'abbrechen',
  todoTidy: done => `${done} erledigte archivieren`,
  todoAdded: text => `Aufgabe angelegt: ${text}`,
  todoFailed: 'Die Datei der TODO-Liste ließ sich nicht schreiben.',
  todoFile: path => `Die TODO-Liste liegt in: ${path}`,
  todoFileSet: path => `Die TODO-Liste liegt jetzt in: ${path}`,
  todoInRepo: path =>
    `${path} liegt in einem Git-Repo. Die TODO-Liste gehört nicht in eine Historie, /turbo todo datei <pfad> setzt einen anderen Ort.`,
  todoNotes: {
    'in-repo': 'Die Datei liegt in einem Git-Repo. /turbo todo datei <pfad> setzt einen anderen Ort.',
    unreadable: 'Die Datei ließ sich nicht lesen oder schreiben.',
  },
  todoCopy: 'kopieren',
  todoCopied: open =>
    open === 1
      ? '1 offene Aufgabe liegt in der Zwischenablage.'
      : `${open} offene Aufgaben liegen in der Zwischenablage.`,
  todoNothingOpen: 'Keine offene Aufgabe zum Kopieren.',
  todoExported: (path, count) =>
    `${count === 1 ? '1 Aufgabe' : `${count} Aufgaben`} als JSON geschrieben nach: ${path}`,
  todoExportFailed: path => `Der Export ließ sich nicht schreiben: ${path}`,
  todoArchiveFailed: path =>
    `Das Archiv ließ sich nicht schreiben, die erledigten Aufgaben bleiben in der Liste: ${path}`,
  noticeTitle: 'Disclaimer',
  notice:
    'Turbo-MOD startet Programme auf Deinem Rechner, führt auf Knopfdruck git fetch und git pull in Deinen Repos aus und kann einen von Dir eingestellten Befehl starten. Du nutzt den Mod auf eigene Verantwortung und ohne Gewähr, siehe Lizenz (Apache 2.0).',
  accept: 'Verstanden',
  acceptFirst: 'Bitte zuerst den Hinweis oben im Pane bestätigen.',
  reread: 'neu lesen',
  reading: 'liest ...',
  allClean: 'Alles sauber.',
  unreadable: 'nicht lesbar',
  notes: {
    unreadable: 'Der Ordner ist nicht lesbar.',
    empty: 'Keine Git-Repos in diesem Ordner.',
    capped: 'Es sind zu viele Ordner, nicht alle Repos sind gelesen.',
  },
  pickTitle: 'Ordner mit den Git-Repos',
  colors: 'Theme',
  commandDescription: 'Turbo-MOD: Pane ein- oder ausblenden, Farbschema, Sprache und Repo-Ordner setzen',
  help: [
    '/turbo                 Pane ein- oder ausblenden',
    '/turbo todo <text>     Aufgabe anlegen, ohne Text: offene zählen',
    '/turbo todo datei <pfad>  Datei der TODO-Liste setzen, ohne Pfad: anzeigen',
    '/turbo todo kopieren   offene Aufgaben in die Zwischenablage',
    '/turbo todo export     ganze Liste als JSON neben die Datei schreiben',
    '/turbo theme <name>    Farbschema wählen, ohne Namen: Liste',
    '/turbo repos <pfad>    Repo-Ordner hinzufügen, ohne Pfad: neu lesen',
    '/turbo repos entfernen <pfad>  Repo-Ordner wieder entfernen',
    '/turbo ticket <adresse>  Ticket-Adresse mit {id}, macht die Ticketnummer im Branch zum Link',
    '/turbo feed <befehl>   Widget Neue Tickets: Befehl, der die Tickets als JSON ausgibt, "aus" schaltet ab',
    '/turbo demo            Beispieldaten für ein Bildschirmfoto ein- oder ausblenden',
    '/turbo sprache <de|en> Sprache des Panes',
    '/turbo leeren          Liste der Dateien zurücksetzen',
    '/turbo effekt          Titeleffekt aus- oder einschalten',
  ].join('\n'),
  hidden: 'Turbo-MOD ausgeblendet. /turbo blendet ihn wieder ein.',
  shown: version => `Turbo-MOD ${version} eingeblendet.`,
  cleared: 'Liste der Dateien geleert.',
  effectOn: 'Titeleffekt läuft.',
  effectOff: 'Titeleffekt aus.',
  themeList: names => `Farbschemata: ${names}`,
  themeUnknown: name => `Kein Farbschema "${name}". /turbo theme zeigt die Liste.`,
  themeSet: name => `Farbschema: ${name}`,
  rootMissing: 'Kein Repo-Ordner gesetzt. /turbo repos <pfad> fügt einen hinzu.',
  reposResult: (total, root, dirty) => `${total} Repos unter ${root}, ${dirty} mit Änderungen.`,
  languageSet: 'Sprache: Deutsch',
  languageUnknown: name => `Keine Sprache "${name}". Es gibt de und en.`,
  runFailed: (what, program) => `${what}: ${program} ließ sich nicht starten oder hat nicht geantwortet.`,
  pickFailed: program =>
    `Ordnerauswahl: ${program} ließ sich nicht starten. /turbo repos <pfad> setzt den Ordner von Hand.`,
}

const EN: Texts = {
  files: 'Files',
  fileCount: count => (count === 1 ? '1 file' : `${count} files`),
  nothingWritten: 'Nothing written yet. Every file Claude creates or changes shows up here.',
  gone: 'deleted',
  more: count => `... and ${count} more`,
  range: (from, to, total) => `${from}-${to} of ${total}`,
  clearList: 'clear list',
  open: 'open',
  terminal: 'Terminal',
  noTerminal: 'No splittable terminal found. Windows Terminal, tmux and kitty are supported.',
  terminalHints: {
    'kitty-remote-off':
      'kitty found, but remote control is off. Set allow_remote_control and listen_on in kitty.conf and restart kitty.',
    ghostty: 'Ghostty found. It cannot be split from outside, start Claude in tmux inside it.',
  },
  sheet: 'cheat sheet',
  confirmClose: 'Really close?',
  confirmRun: 'Really?',
  compacted: 'Conversation compacted.',
  hostFailed: what => `${what} could not be started from here. Type the command at the prompt.`,
  actions: {
    'split-left': 'Split left',
    'split-right': 'Split right',
    'split-down': 'Split down',
    'new-tab': 'New tab',
    'close-last': 'Close last pane',
  },
  repos: 'Repos',
  reposCount: (dirty, total) => `${dirty} of ${total} with changes`,
  noFolder: 'No folder set yet.',
  pickFolder: 'choose folder',
  addFolder: 'add folder',
  fetchAll: 'fetch all',
  fetching: 'fetching ...',
  unreached: count => `git fetch failed for ${count} ${count === 1 ? 'repo' : 'repos'}.`,
  reposBusy: 'The repos are being read right now, please try again in a moment.',
  syncAll: 'sync all',
  syncing: 'syncing ...',
  synced: (pulled, skipped, failed, unreached) =>
    [
      `${pulled} pulled`,
      skipped > 0 ? `${skipped} skipped (own changes or commits)` : '',
      failed > 0 ? `${failed} failed, [pull] at the repo names the reason` : '',
      unreached > 0 ? `${unreached} not fetched` : '',
    ]
      .filter(part => part.length > 0)
      .join(', ')
      .concat('.'),
  pull: 'pull',
  pulled: name => `${name}: up to date with the server.`,
  rootRemoved: root => `Repo folder removed: ${root}`,
  rootUnknown: root => `No repo folder "${root}" set.`,
  session: 'Claude',
  context: 'Context',
  of: 'of',
  resets: 'Resets',
  cost: 'Cost',
  limits: { five_hour: 'Current session', seven_day: 'Current week', spend_limit: 'Budget' },
  noReading: 'No figures yet. They arrive after the first answer.',
  copyPath: 'path',
  copyContent: 'content',
  copied: what => `${what} is on the clipboard.`,
  ticketSet: url => `Ticket address: ${url}`,
  ticketNone: 'No ticket address set. Example: /turbo ticket https://jira.example.com/browse/{id}',
  feed: 'New tickets',
  feedCount: (count, since) => (since.length > 0 ? `${count} since ${since}` : String(count)),
  feedEmpty: 'No new tickets.',
  feedSet: command => `New tickets come from: ${command}`,
  feedOff: 'New tickets switched off.',
  demoOn: 'Sample data shown, none of it is real. /turbo demo hides it again.',
  demoOff: 'Sample data hidden.',
  feedNone: 'No command set. /turbo feed <command> switches the widget on, /turbo feed off switches it off.',
  feedNotes: {
    'no-json': 'The command did not print JSON.',
    'no-start': 'The command could not be started or did not answer.',
  },
  todo: 'TODO',
  todoOpen: open => (open === 0 ? '' : `${open} open`),
  music: 'retro-amp',
  musicStates: { playing: '▶ playing', paused: '❚❚ paused', stopped: '■ stopped' },
  musicLast: 'last played',
  musicNoTrack: 'no track loaded',
  musicUnwritable: 'The command for retro-amp could not be written.',
  commands: 'Commands',
  commandsPick: 'pick',
  commandsUnwritable: 'The choice of commands could not be saved.',
  commandsFileHeading: 'Quick commands of Turbo-MOD',
  commandsTitle: 'Pick commands',
  pickSummary: (all, ticked) => `${all} commands, ${ticked} ticked. Esc closes.`,
  pickFilter: 'Filter',
  pickFilterSubmit: 'filter',
  pickBack: '[back]',
  pickNext: '[next]',
  pickPage: (page, pages) => `Page ${page} of ${pages}`,
  pickClose: '[close]',
  pickOpened: all => `${all} commands read, the dialog is open.`,
  pickNotPlaced: reason => `The dialog could not be opened: ${reason}`,
  todoCount: open => (open === 1 ? '1 task open.' : `${open} tasks open.`),
  todoEmpty: 'No tasks yet.',
  todoPlaceholder: 'New task',
  todoSave: 'save',
  todoCancel: 'cancel',
  todoTidy: done => `archive ${done} done`,
  todoAdded: text => `Task added: ${text}`,
  todoFailed: 'The file of the TODO list could not be written.',
  todoFile: path => `The TODO list is kept in: ${path}`,
  todoFileSet: path => `The TODO list is now kept in: ${path}`,
  todoInRepo: path =>
    `${path} lies inside a git repo. The TODO list does not belong in a history, /turbo todo file <path> sets another place.`,
  todoNotes: {
    'in-repo': 'The file lies inside a git repo. /turbo todo file <path> sets another place.',
    unreadable: 'The file could not be read or written.',
  },
  todoCopy: 'copy',
  todoCopied: open => (open === 1 ? '1 open task is on the clipboard.' : `${open} open tasks are on the clipboard.`),
  todoNothingOpen: 'No open task to copy.',
  todoExported: (path, count) => `${count === 1 ? '1 task' : `${count} tasks`} written as JSON to: ${path}`,
  todoExportFailed: path => `The export could not be written: ${path}`,
  todoArchiveFailed: path => `The archive could not be written, the done tasks stay in the list: ${path}`,
  noticeTitle: 'Disclaimer',
  notice:
    'Turbo-MOD starts programs on your machine, runs git fetch and git pull in your repos when you press the buttons, and can start a command you have set. You use the mod at your own risk and without warranty, see the license (Apache 2.0).',
  accept: 'Understood',
  acceptFirst: 'Please confirm the notice at the top of the pane first.',
  reread: 'refresh',
  reading: 'reading ...',
  allClean: 'All clean.',
  unreadable: 'unreadable',
  notes: {
    unreadable: 'The folder cannot be read.',
    empty: 'No git repos in this folder.',
    capped: 'There are too many folders, not every repo is read.',
  },
  pickTitle: 'Folder with the git repos',
  colors: 'Theme',
  commandDescription: 'Turbo-MOD: show or hide the pane, set color scheme, language and repo folder',
  help: [
    '/turbo                  show or hide the pane',
    '/turbo todo <text>      add a task, without text: count the open ones',
    '/turbo todo file <path> set the file of the TODO list, without path: show it',
    '/turbo todo copy        the open tasks to the clipboard',
    '/turbo todo export      the whole list as JSON next to the file',
    '/turbo theme <name>     pick a color scheme, without a name: the list',
    '/turbo repos <path>     add a repo folder, without a path: refresh',
    '/turbo repos remove <path>  remove a repo folder again',
    '/turbo ticket <address>  ticket address with {id}, turns the ticket key in a branch into a link',
    '/turbo feed <command>   widget New tickets: command that prints the tickets as JSON, "off" switches it off',
    '/turbo demo             show or hide sample data for a screenshot',
    '/turbo lang <de|en>     language of the pane',
    '/turbo clear            reset the list of files',
    '/turbo effect           switch the title effect off or on',
  ].join('\n'),
  hidden: 'Turbo-MOD hidden. /turbo shows it again.',
  shown: version => `Turbo-MOD ${version} shown.`,
  cleared: 'List of files cleared.',
  effectOn: 'Title effect is running.',
  effectOff: 'Title effect is off.',
  themeList: names => `Color schemes: ${names}`,
  themeUnknown: name => `No color scheme "${name}". /turbo theme shows the list.`,
  themeSet: name => `Color scheme: ${name}`,
  rootMissing: 'No repo folder set. /turbo repos <path> adds one.',
  reposResult: (total, root, dirty) => `${total} repos under ${root}, ${dirty} with changes.`,
  languageSet: 'Language: English',
  languageUnknown: name => `No language "${name}". There are de and en.`,
  runFailed: (what, program) => `${what}: ${program} could not be started or did not answer.`,
  pickFailed: program => `Folder dialog: ${program} could not be started. /turbo repos <path> sets the folder by hand.`,
}

const ALL: Record<Lang, Texts> = { de: DE, en: EN }

/** Finds a language by its code, ignoring case. */
const findLanguage = (name: string): Lang | undefined => {
  const wanted = name.trim().toLowerCase()

  return LANGUAGES.find(one => one === wanted)
}

const textsFor = (lang: string): Texts => ALL[findLanguage(lang) ?? 'en']

// ---- src/actions/common.ts ----

// What several actions share: language, confirmation, starting a program, reading a file.

const accepted = atom({ plugin: 'turbo-mod', key: 'accepted' } as const, false)
const armed = atom({ plugin: 'turbo-mod', key: 'armed' } as const, '')
const lang = atom({ plugin: 'turbo-mod', key: 'lang' } as const, '')

const RUN_TIMEOUT_MS = 10000

// Fetch and pull talk to a server
const NET_TIMEOUT_MS = 60000

const ARMED_MS = 5000

async function languageNow($: EngineInterface): Promise<Lang> {
  return findLanguage(await read($, lang)) ?? memory.optionLanguage
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

async function isPaneUp($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some(pane => pane.id === PANE && pane.isPlaced)
}

/** True once the notice of the first start is confirmed, otherwise says so in a toast. */
async function isAccepted($: EngineInterface): Promise<boolean> {
  if ((await read($, accepted)) === true) return true
  $.ui.toast(textsFor(await languageNow($)).acceptFirst)

  return false
}

/**
 * True on the second press of a button within a few seconds, the first press only arms it.
 * For everything that cannot be undone.
 */
async function isSecondPress($: EngineInterface, key: string): Promise<boolean> {
  if ((await read($, armed)) === key) {
    await update($, armed, () => '')

    return true
  }

  await update($, armed, () => key)
  $.clock.after(ARMED_MS, () => {
    void update($, armed, now => (now === key ? '' : now))
  })

  return false
}

/** One write after the other: each reads its file first, so two at once would lose the first. */
const queued = () => {
  let last: Promise<unknown> = Promise.resolve()

  return function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = last.then(work)
    last = result.catch(() => undefined)

    return result
  }
}

/** The text of a file. A missing file is empty text, `undefined` a file that cannot be read. */
async function loadText($: EngineInterface, path: string): Promise<string | undefined> {
  if (!(await $.fs.exists(path).catch(() => false))) return ''

  return $.fs
    .read(path)
    .then(content => (typeof content === 'string' ? content : undefined))
    .catch(() => undefined)
}

/** Starts a program on the machine and shows a toast if that fails. True if it ran without complaint. */
async function run(
  $: EngineInterface,
  argv: readonly string[],
  what: string,
  env: Record<string, string> = {},
): Promise<boolean> {
  const result = await $.process.run(argv, { env, timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(textsFor(await languageNow($)).runFailed(what, argv[0] ?? ''))

    return false
  }

  // explorer.exe returns 1 even on success, so only an error message counts
  const complaint = result.stderr.trim().split('\n')[0] ?? ''
  if (result.exitCode !== 0 && complaint.length > 0) {
    $.ui.toast(`${what}: ${complaint}`)

    return false
  }

  return true
}

/** Runs a command that brings its own variables, as the clipboard does. */
function runHost($: EngineInterface, command: HostCommand, what: string): Promise<boolean> {
  return run($, command.argv, what, command.env)
}

// ---- src/git.ts ----

// Reads the output of `git status --porcelain=v2 --branch` - without $ and therefore directly testable.

// A status in the background must not lock the index, a commit running at the same time would fail
const GIT_ENV = { GIT_OPTIONAL_LOCKS: '0' }
const STATUS_ARGV = ['git', 'status', '--porcelain=v2', '--branch'] as const
const FETCH_ARGV = ['git', 'fetch', '--quiet'] as const
// Fast-forward only: a pull never creates a merge commit and never rewrites local work
const PULL_ARGV = ['git', 'pull', '--ff-only', '--quiet'] as const

/** State of a repo from the status output: branch, ahead, behind, number of changes. */
const parseStatus = (name: string, stdout: string, root = '', dir = ''): RepoEntry => {
  const entry: RepoEntry = { root, dir, name, branch: '?', ahead: 0, behind: 0, changed: 0, untracked: 0, isRead: true }

  for (const line of stdout.split('\n')) {
    if (line.startsWith('# branch.head ')) {
      entry.branch = line.slice('# branch.head '.length).trim()
      continue
    }

    if (line.startsWith('# branch.ab ')) {
      const match = /\+(\d+) -(\d+)/.exec(line)
      if (match !== null) {
        entry.ahead = Number(match[1])
        entry.behind = Number(match[2])
      }
      continue
    }

    // 1 = changed, 2 = renamed, u = conflict
    if (/^[12u] /.test(line)) entry.changed += 1
    // ? = a file git does not know yet
    if (line.startsWith('? ')) entry.untracked += 1
  }

  return entry
}

/** True if there is nothing to do in the repo: nothing changed, nothing ahead, nothing behind. */
const isClean = (repo: RepoEntry): boolean =>
  repo.isRead && repo.changed === 0 && (repo.untracked ?? 0) === 0 && repo.ahead === 0 && repo.behind === 0

/** Repos that need attention first, within the groups by name. */
const sortRepos = (list: RepoEntry[]): RepoEntry[] =>
  [...list].sort((a, b) => Number(isClean(a)) - Number(isClean(b)) || a.name.localeCompare(b.name))

/** Short form of the counters for one line: "~3 ?1 ↑1 ↓2", empty for a clean repo. */
const repoCounts = (repo: RepoEntry): string =>
  [
    repo.changed > 0 ? `~${repo.changed}` : '',
    (repo.untracked ?? 0) > 0 ? `?${repo.untracked}` : '',
    repo.ahead > 0 ? `↑${repo.ahead}` : '',
    repo.behind > 0 ? `↓${repo.behind}` : '',
  ]
    .filter(part => part.length > 0)
    .join(' ')

// One call for both: the top folder of the repo and the commit it stands on. Fails outside a repo.
const TOP_HEAD_ARGV = ['git', 'rev-parse', '--show-toplevel', 'HEAD'] as const
// Every untracked file by name instead of one line per folder
// quotePath off: names with umlauts come as they are instead of quoted
const CHANGES_ARGV = [
  'git',
  '-c',
  'core.quotePath=false',
  'status',
  '--porcelain=v2',
  '--branch',
  '--untracked-files=all',
] as const

/** A file a shell command touched, as git names it: relative to the top folder, forward slashes. */
type ChangeEntry = { path: string; isNew: boolean; isGone: boolean }

/** Files changed between two commits, without rename detection: a rename is one gone and one new. */
const diffArgv = (before: string, after: string): string[] => [
  'git',
  '-c',
  'core.quotePath=false',
  'diff',
  '--name-status',
  '--no-renames',
  before,
  after,
]

// The part of a line behind its first `count` fields. Paths may contain spaces, fields may not.
const afterFields = (line: string, count: number): string => {
  let at = 0
  for (let field = 0; field < count; field += 1) {
    const space = line.indexOf(' ', at)
    if (space < 0) return ''
    at = space + 1
  }

  return line.slice(at)
}

// git quotes a path with special characters. Such a path is left out instead of guessed.
const isPlain = (path: string): boolean => path.length > 0 && !path.startsWith('"')

/** The commit and the changed files from `git status --porcelain=v2 --branch`. */
const parseChanges = (stdout: string): { head: string; list: ChangeEntry[] } => {
  let head = ''
  const list: ChangeEntry[] = []

  for (const line of stdout.split('\n')) {
    if (line.startsWith('# branch.oid ')) {
      head = line.slice('# branch.oid '.length).trim()
      continue
    }

    if (line.startsWith('? ')) {
      const path = line.slice(2).trim()
      if (isPlain(path)) list.push({ path, isNew: true, isGone: false })
      continue
    }

    // 1 = changed (8 fields before the path), 2 = renamed (9, then a tab and the old path), u = conflict (10)
    const fields = line.startsWith('1 ') ? 8 : line.startsWith('2 ') ? 9 : line.startsWith('u ') ? 10 : 0
    if (fields === 0) continue

    const path = (afterFields(line, fields).split('\t')[0] ?? '').trim()
    // XY: X is the index, Y the working tree
    const index = line.charAt(2)
    const tree = line.charAt(3)
    if (isPlain(path))
      list.push({ path, isNew: index === 'A', isGone: tree === 'D' || (index === 'D' && tree === '.') })
  }

  return { head, list }
}

/** The files from `git diff --name-status --no-renames`. */
const parseDiff = (stdout: string): ChangeEntry[] => {
  const list: ChangeEntry[] = []

  for (const line of stdout.split('\n')) {
    const [status = '', path = ''] = line.split('\t')
    if (status.length === 0 || !isPlain(path.trim())) continue

    list.push({ path: path.trim(), isNew: status.startsWith('A'), isGone: status.startsWith('D') })
  }

  return list
}

/** Absolute path of a file in a repo. On a Windows drive with backslashes, as the write tools name it. */
const repoPath = (top: string, relative: string): string => {
  const joined = `${top.replace(/[\\/]+$/, '')}/${relative}`

  return /^[A-Za-z]:[\\/]/.test(top) ? joined.replaceAll('/', '\\') : joined
}

/** Two spellings of one Windows path compare equal: slashes and case do not count there. */
const pathKey = (path: string): string =>
  /^[A-Za-z]:[\\/]/.test(path) ? path.replaceAll('/', '\\').toLowerCase() : path

/**
 * Which repos a sync pulls: behind the server, read, without changes of files git knows and
 * without own commits. Those would stop a fast-forward or need a decision, so they are skipped.
 * Untracked files stay allowed, git refuses the pull by itself if one would be overwritten.
 */
const syncCandidates = (list: readonly RepoEntry[]): { pull: RepoEntry[]; skipped: RepoEntry[] } => {
  const behind = list.filter(one => one.behind > 0)
  const canPull = (one: RepoEntry): boolean => one.isRead && one.changed === 0 && one.ahead === 0

  return { pull: behind.filter(canPull), skipped: behind.filter(one => !canPull(one)) }
}

// ---- src/platform.ts ----

// Which commands the given operating system and terminal need - without $ and therefore directly testable.

type TerminalAction = {
  /** Key of the command, also the key of its label in texts.ts. */
  key: string
  argv: string[]
  /** True for commands that close something: the button then asks once. */
  needsConfirm?: true
}

/** A program with the variables it gets on top of the environment. */
type HostCommand = { argv: string[]; env?: Record<string, string> }

const CHEAT_SHEET = 'https://www.michaelblaess.de/helfer/windows-terminal.html'

/** Detects operating system and terminal from environment variables and the output of `uname -s`. */
const detectHost = (
  env: {
    os?: string
    wtSession?: string
    tmux?: string
    kittyWindowId?: string
    kittyListenOn?: string
    termProgram?: string
  },
  uname?: string,
): HostInfo => {
  const isWindows = (env.os ?? '').toLowerCase() === 'windows_nt'
  const os = isWindows ? 'windows' : (uname ?? '').trim().toLowerCase() === 'darwin' ? 'mac' : 'linux'
  const isSet = (value?: string): boolean => value !== undefined && value.trim().length > 0
  // tmux first: if it runs inside Windows Terminal (WSL), tmux splits the window
  if (isSet(env.tmux)) return { os, terminal: 'tmux' }
  if (isSet(env.wtSession)) return { os, terminal: 'wt' }
  // kitty only takes commands from outside over its socket, the window alone is not enough
  if (isSet(env.kittyWindowId)) {
    return isSet(env.kittyListenOn) ? { os, terminal: 'kitty' } : { os, terminal: 'none', hint: 'kitty-remote-off' }
  }
  // Ghostty has no command that splits a window from outside
  if ((env.termProgram ?? '').trim().toLowerCase() === 'ghostty') return { os, terminal: 'none', hint: 'ghostty' }

  return { os, terminal: 'none' }
}

/** Command that opens a file or folder with the default application. */
const openDefaultArgv = (host: HostInfo, path: string): string[] => {
  // explorer.exe only understands backslashes, in return it needs no shell and no quoting
  if (host.os === 'windows') return ['explorer.exe', path.replace(/\//g, '\\')]

  return host.os === 'mac' ? ['open', path] : ['xdg-open', path]
}

// Windows Terminal starts a new command at every semicolon, even inside an argument. Without the
// backslash a file or folder name could therefore start a program.
const forWt = (value: string): string => value.replaceAll(';', '\\;')

/** Command that opens the file in the editor in a new split, or undefined without a splittable terminal. */
const openEditorArgv = (host: HostInfo, editor: string, path: string, cwd: string): string[] | undefined => {
  if (host.terminal === 'wt') {
    return ['wt.exe', '-w', '0', 'split-pane', '-V', '-d', forWt(cwd), forWt(editor), forWt(path)]
  }
  if (host.terminal === 'tmux') return ['tmux', 'split-window', '-h', '-c', cwd, editor, path]
  if (host.terminal === 'kitty') return [...KITTY_LAUNCH, '--location=vsplit', '--cwd', cwd, editor, path]

  return undefined
}

// Windows Terminal has no command for closing. So: focus the last active pane,
// then send the key combination for "close pane" to the foreground window.
const WT_CLOSE_LAST =
  "wt.exe -w 0 move-focus previous; Start-Sleep -Milliseconds 400; (New-Object -ComObject WScript.Shell).SendKeys('^+w')"

// kitty finds its socket through KITTY_LISTEN_ON. The directions only count in the layout "splits".
const KITTY_LAUNCH = ['kitty', '@', 'launch']

// kitty has no split to the left either: split right, the new window is the active one, move it left.
// The folder travels as an argument and never as part of the script.
const KITTY_SPLIT_LEFT = 'kitty @ launch --location=vsplit --cwd "$1" && kitty @ action move_window left'

/** The window commands of the terminal, empty without a splittable terminal. */
const terminalActions = (host: HostInfo, cwd: string): TerminalAction[] => {
  if (host.terminal === 'wt') {
    const split = ['wt.exe', '-w', '0', 'split-pane']
    const dir = forWt(cwd)

    return [
      // A split to the left is missing on the command line: split right and swap the two panes
      { key: 'split-left', argv: [...split, '-V', '-d', dir, ';', 'swap-pane', 'left'] },
      { key: 'split-right', argv: [...split, '-V', '-d', dir] },
      { key: 'split-down', argv: [...split, '-H', '-d', dir] },
      { key: 'new-tab', argv: ['wt.exe', '-w', '0', 'new-tab', '-d', dir] },
      { key: 'close-last', argv: ['powershell.exe', '-NoProfile', '-Command', WT_CLOSE_LAST], needsConfirm: true },
    ]
  }

  if (host.terminal === 'tmux') {
    return [
      { key: 'split-left', argv: ['tmux', 'split-window', '-h', '-b', '-c', cwd] },
      { key: 'split-right', argv: ['tmux', 'split-window', '-h', '-c', cwd] },
      { key: 'split-down', argv: ['tmux', 'split-window', '-v', '-c', cwd] },
      { key: 'new-tab', argv: ['tmux', 'new-window', '-c', cwd] },
      // The active pane is Claude's own, so the last used other one
      { key: 'close-last', argv: ['tmux', 'kill-pane', '-t', '{last}'], needsConfirm: true },
    ]
  }

  if (host.terminal === 'kitty') {
    return [
      { key: 'split-left', argv: ['sh', '-c', KITTY_SPLIT_LEFT, 'sh', cwd] },
      { key: 'split-right', argv: [...KITTY_LAUNCH, '--location=vsplit', '--cwd', cwd] },
      { key: 'split-down', argv: [...KITTY_LAUNCH, '--location=hsplit', '--cwd', cwd] },
      { key: 'new-tab', argv: [...KITTY_LAUNCH, '--type=tab', '--cwd', cwd] },
      // recent:0 is the active window and with it Claude's own, recent:1 the one used before
      { key: 'close-last', argv: ['kitty', '@', 'close-window', '--match', 'recent:1'], needsConfirm: true },
    ]
  }

  return []
}

const windowsPicker = (title: string): string =>
  [
    '[Console]::OutputEncoding = [Text.Encoding]::UTF8',
    'Add-Type -AssemblyName System.Windows.Forms',
    '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
    `$dialog.Description = '${title}'`,
    // Without a window in the foreground the dialog opens behind the terminal
    '$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }',
    "if ($dialog.ShowDialog($owner) -eq 'OK') { [Console]::Out.Write($dialog.SelectedPath) }",
  ].join('; ')

/**
 * Command that shows a folder dialog and prints the chosen path.
 * The title ends up in a command text, so quotes in it are removed.
 */
const pickFolderArgv = (host: HostInfo, title: string): string[] => {
  const safe = title.replace(/['"`$]/g, '')
  if (host.os === 'windows') return ['powershell.exe', '-NoProfile', '-STA', '-Command', windowsPicker(safe)]
  if (host.os === 'mac') return ['osascript', '-e', `POSIX path of (choose folder with prompt "${safe}")`]

  return ['zenity', '--file-selection', '--directory', `--title=${safe}`]
}

/**
 * Command that prints the full path of a program. A new pane inherits the environment of the
 * terminal and not that of Claude Code, so the bare name is not always enough there.
 * `$PATH:` keeps where.exe out of the current folder, a repo could bring its own nvim.cmd.
 */
const whereArgv = (host: HostInfo, program: string): string[] =>
  host.os === 'windows' ? ['where.exe', `$PATH:${program}`] : ['which', program]

/** Splits a list of folders written with ; or line breaks, without blanks and without duplicates. */
const splitRoots = (text: string): string[] => [
  ...new Set(
    text
      .split(/[;\n]/)
      .map(one => one.trim())
      .filter(one => one.length > 0),
  ),
]

/** True if the name is already a path and does not have to be looked up first. */
const isPath = (program: string): boolean => /[\\/]/.test(program)

/** Appends a name to a folder, with the separator the folder itself uses. */
const joinPath = (dir: string, name: string): string => {
  const separator = dir.includes('\\') ? '\\' : '/'

  return dir.endsWith('/') || dir.endsWith('\\') ? `${dir}${name}` : `${dir}${separator}${name}`
}

const CLAUDE_SHEET = 'https://www.michaelblaess.de/helfer/claude-code.html'

// The text travels as an argument and never as part of the script, so nothing in it is run
const POSIX_COPY = 'if command -v wl-copy >/dev/null 2>&1; then wl-copy; else xclip -selection clipboard; fi'

// PowerShell ends a string at typographic quotes as well, so quoting a text is not safe. The value
// travels in a variable instead, the script itself is fixed text.
const COPY_VARIABLE = 'TURBO_MOD_COPY'

const powershell = (script: string, value: string): HostCommand => ({
  argv: ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', script],
  env: { [COPY_VARIABLE]: value },
})

/** Command that puts a text on the clipboard. */
const copyTextArgv = (host: HostInfo, text: string): HostCommand => {
  if (host.os === 'windows') return powershell(`Set-Clipboard -Value $env:${COPY_VARIABLE}`, text)
  if (host.os === 'mac') return { argv: ['sh', '-c', 'printf %s "$1" | pbcopy', 'sh', text] }

  return { argv: ['sh', '-c', `printf %s "$1" | { ${POSIX_COPY}; }`, 'sh', text] }
}

/** Command that puts the content of a text file on the clipboard. */
const copyFileArgv = (host: HostInfo, path: string): HostCommand => {
  if (host.os === 'windows') {
    return powershell(`Get-Content -Raw -Encoding UTF8 -LiteralPath $env:${COPY_VARIABLE} | Set-Clipboard`, path)
  }
  if (host.os === 'mac') return { argv: ['sh', '-c', 'pbcopy < "$1"', 'sh', path] }

  return { argv: ['sh', '-c', `{ ${POSIX_COPY}; } < "$1"`, 'sh', path] }
}

/** Splits a command line into program and arguments. Double quotes keep blanks together. */
const splitCommand = (line: string): string[] =>
  (line.match(/"[^"]*"|\S+/g) ?? []).map(part => part.replace(/^"(.*)"$/, '$1'))

// ---- src/format.ts ----

// Pure helper functions for the display - without $ and therefore directly testable.

const pad = (n: number): string => (n < 10 ? `0${n}` : `${n}`)

/** Bytes as a size: 512 B, 12,3 KB, 4,0 MB. English with a dot instead of a comma. */
const formatSize = (bytes: number, lang = 'de'): string => {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  return `${value.toFixed(1).replace('.', lang === 'en' ? '.' : ',')} ${units[unit]}`
}

/** Timestamp as dd.MM. HH:mm:ss, in English as MM-dd HH:mm:ss. */
const formatStamp = (mtimeMs: number, lang = 'de'): string => {
  const d = new Date(mtimeMs)
  const day =
    lang === 'en' ? `${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`

  return `${day} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** Time of day as HH:mm. */
const formatClock = (ms: number): string => {
  const d = new Date(ms)

  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Splits a path into folder and file name, whether \ or /. */
const splitPath = (path: string): { dir: string; name: string } => {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))

  return cut < 0 ? { dir: '', name: path } : { dir: path.slice(0, cut), name: path.slice(cut + 1) }
}

/** file: URL for an absolute path, also for Windows drives. */
const fileHref = (path: string): string => {
  const forward = path.replace(/\\/g, '/')
  const encoded = forward
    .split('/')
    .map((part, i) => (i === 0 && /^[A-Za-z]:$/.test(part) ? part : encodeURIComponent(part)))
    .join('/')

  return encoded.startsWith('/') ? `file://${encoded}` : `file:///${encoded}`
}

/** Shortens the folder from the front so that the end (the telling part) stays. */
const shortenDir = (dir: string, room: number): string =>
  dir.length <= room ? dir : `...${dir.slice(dir.length - Math.max(1, room - 3))}`

/** Tokens in short form: 950, 84k, 1.2M. */
const formatContextSize = (tokens: number): string =>
  tokens >= 1000000
    ? `${(tokens / 1000000).toFixed(1)}M`
    : tokens >= 1000
      ? `${Math.round(tokens / 1000)}k`
      : String(Math.round(tokens))

/** Time of a reset: HH:mm on the same day as `nowMs`, otherwise with the date in front. */
const formatReset = (iso: string, nowMs: number, lang = 'de'): string => {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return ''

  const d = new Date(ms)
  const now = new Date(nowMs)
  const isSameDay =
    d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (isSameDay) return formatClock(ms)

  const date =
    lang === 'en' ? `${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`

  return `${date} ${formatClock(ms)}`
}

/** US dollars: 3,21 $ in German, $3.21 in English. */
const formatUsd = (usd: number, lang = 'de'): string =>
  lang === 'en' ? `$${usd.toFixed(2)}` : `${usd.toFixed(2).replace('.', ',')} $`

/** The first ticket key in a branch name, for example ABC-123 in feature/ABC-123-fix. */
const ticketOf = (branch: string): string | undefined => /[A-Z][A-Z0-9]+-\d+/.exec(branch)?.[0]

/** Address of a ticket: the key replaces {id}, without a placeholder it is appended. */
const ticketHref = (pattern: string, id: string): string =>
  pattern.includes('{id}') ? pattern.replace('{id}', id) : `${pattern.replace(/\/+$/, '')}/${id}`

/** How many of `width` cells of a bar are filled at `percent`. Anything above zero shows at least one. */
const barCells = (percent: number, width: number): number => {
  const share = Math.min(100, Math.max(0, percent)) / 100

  return share > 0 ? Math.max(1, Math.round(share * width)) : 0
}

/** An ISO date as dd.MM. or, in English, MM-dd. Empty for anything else. */
const formatDay = (iso: string, lang = 'de'): string => {
  const match = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso)
  if (match === null) return ''

  return lang === 'en' ? `${match[2]}-${match[3]}` : `${match[3]}.${match[2]}.`
}

/** One to three dots in a fixed width of three cells, so a label does not change its size. */
const dotsFor = (step: number): string => '.'.repeat((Math.max(0, Math.trunc(step)) % 3) + 1).padEnd(3)

/** A busy label with moving dots in place of its own three: "reading ..." becomes "reading .  ". */
const workingLabel = (label: string, step: number): string =>
  `${label.replace(/ ?\.{3}$/, '')} ${dotsFor(step)}`.trimStart()

// ---- src/shell.ts ----

// What a shell command says about the files it writes: the paths it names and the folders it goes to.

/** What a path in a command can stand on. `vars` are the variables whose value is known beforehand. */
type ShellGround = { cwd: string; home: string; temp: string; vars: Record<string, string> }

type ShellPaths = {
  /** Absolute paths the command names, files and folders alike. */
  named: string[]
  /** Folders the command changes into or points git at. */
  folders: string[]
}

// A long script holds many words that only look like a path
const MAX_NAMED = 150

const MAX_GUESSED_FOLDERS = 3

const isDrive = (path: string): boolean => /^[A-Za-z]:[\\/]/.test(path)

const isAbsolute = (path: string): boolean => isDrive(path) || path.startsWith('/')

/** True for the folder itself and everything below it. */
const isInside = (path: string, folder: string): boolean => {
  const inner = pathKey(path)
  const outer = pathKey(folder).replace(/[\\/]+$/, '')

  return inner === outer || inner.startsWith(`${outer}/`) || inner.startsWith(`${outer}\\`)
}

// Resolves . and .. so that one file has one spelling
const folded = (path: string): string => {
  const drive = isDrive(path) ? path.slice(0, 2).toUpperCase() : ''
  const parts: string[] = []
  for (const part of path.slice(drive.length).split(/[\\/]+/)) {
    if (part === '' || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }

  return drive === '' ? `/${parts.join('/')}` : `${drive}\\${parts.join('\\')}`
}

/** The absolute path a word of a command means, undefined if it cannot be one. */
const resolved = (word: string, base: string, ground: ShellGround): string | undefined => {
  // What is still a variable, a pattern, an address or a network share is not looked up
  if (/[$*?<>|"\n]|:\/\//.test(word) || /^(\\\\|\/\/)/.test(word)) return undefined

  let path = word
  if (/^~(?=[\\/]|$)/.test(path)) {
    if (ground.home === '') return undefined
    path = `${ground.home}${path.slice(1)}`
  }

  if (isDrive(ground.cwd)) {
    // Git Bash writes C:\ as /c/ and the temporary folder as /tmp
    path = path.replace(/^\/([A-Za-z])(?=\/|$)/, '$1:/')
    if (/^\/tmp(?=\/|$)/.test(path) && ground.temp !== '') path = `${ground.temp}${path.slice(4)}`
    if (path.startsWith('/')) return undefined
  }

  // C:name without a separator is relative to a drive, and anything else with a colon is no path
  if (path.indexOf(':') !== (isDrive(path) ? 1 : -1) || path.lastIndexOf(':') > 1) return undefined

  return folded(isAbsolute(path) ? path : repoPath(base, path))
}

const unquoted = (word: string): string => word.replace(/^(["'])(.*)\1$/s, '$2')

// A word in quotes or a bare one
const WORD = String.raw`("[^"\n]*"|'[^'\n]*'|[^\s"';&|()]+)`

/** Puts in the variables whose value is known, from the environment or set by the command itself. */
const withVariables = (command: string, ground: ShellGround): string => {
  const vars = new Map(Object.entries(ground.vars).filter(([, value]) => value !== ''))
  const filled = (text: string): string =>
    text.replace(/\$(?:env:)?(?:\{(\w+)\}|(\w+))/g, (whole, braced?: string, bare?: string) => {
      return vars.get(braced ?? bare ?? '') ?? whole
    })

  for (const match of command.matchAll(new RegExp(String.raw`(?:^|[\s;&(])\$?(\w+)\s?=\s?${WORD}`, 'g'))) {
    const value = filled(unquoted(match[2] ?? ''))
    if (match[1] !== undefined && !value.includes('$')) vars.set(match[1], value)
  }

  return filled(command)
}

/**
 * Reads the paths out of a command. This is a reading of the text and not a shell: a path that only
 * comes about while the command runs stays unseen, and a word that is no path does no harm, as
 * only files that really changed get listed.
 */
const shellPaths = (command: string, ground: ShellGround): ShellPaths => {
  // Inside quotes a Windows path is often written with doubled backslashes
  const text = withVariables(command, ground).replace(/(?<=\w|:)\\\\(?=\w)/g, '\\')

  const folders: string[] = []
  const goes = new RegExp(String.raw`(?:^|[\n;&|(])\s*(?:cd|pushd|Set-Location|git\s+-C)\s+${WORD}`, 'gi')
  for (const match of text.matchAll(goes)) {
    const folder = resolved(unquoted(match[1] ?? ''), folders.at(-1) ?? ground.cwd, ground)
    if (folder !== undefined && !folders.includes(folder)) folders.push(folder)
  }

  const words = [
    ...[...text.matchAll(/"([^"\n]{1,300})"|'([^'\n]{1,300})'/g)].map(match => match[1] ?? match[2] ?? ''),
    ...text.split(/[\s"'`;|&<>(){}[\],=]+/),
  ].filter(word => /[\\/]|\.\w{1,8}$/.test(word))

  const named = new Map<string, string>()
  // Absolute paths first, they count even when the many words of a script fill the list
  const isFixed = (word: string): boolean => isAbsolute(word) || word.startsWith('~')
  for (const word of [...words.filter(isFixed), ...words.filter(one => !isFixed(one))]) {
    for (const base of isFixed(word) ? [ground.cwd] : [ground.cwd, ...folders.slice(0, MAX_GUESSED_FOLDERS)]) {
      const path = resolved(word, base, ground)
      if (path !== undefined && named.size < MAX_NAMED) named.set(pathKey(path), path)
    }
  }

  return { named: [...named.values()], folders: folders.slice(0, MAX_GUESSED_FOLDERS) }
}

/** The file names among paths, for a copy that only names the folder it goes to. */
const fileNames = (paths: readonly string[]): string[] => [
  ...new Set(paths.map(path => splitPath(path).name).filter(name => /\.\w+$/.test(name))),
]

// ---- src/actions/files.ts ----

// The files Claude wrote: noticing shell changes and looking at the list again.

const filePage = atom({ plugin: 'turbo-mod', key: 'filePage' } as const, 0)

const MAX_FILES = 200

// Tools that write a file and carry its path in the call
const WRITERS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']

// A shell changes files without carrying their path in the call, they are found by comparing
const SHELLS = ['Bash', 'PowerShell']

// More files than this from one call is a pull, a checkout or an install, nothing to list
const MAX_SHELL_FILES = 25

// A repo with more changed files than this is not looked through after every call
const MAX_SHELL_CANDIDATES = 400

// The scratchpad is looked through before and after every shell call, so the look has an end
const MAX_WALK_FOLDERS = 150

const SKIPPED_FOLDERS = ['.git', 'node_modules', '.venv', '__pycache__']

const MAX_COPIED = 100

const pathOf = (e: unknown): string | undefined => {
  const input = e as { file_path?: unknown; notebook_path?: unknown }
  const path = input.file_path ?? input.notebook_path

  return typeof path === 'string' && path.length > 0 ? path : undefined
}

/** Looks at every listed file again: a deleted one is marked, a changed one gets its new size and time. */
async function checkFiles($: EngineInterface): Promise<void> {
  const list = await read($, files)
  if (memory.isDemo || list.length === 0) return

  const stats = await Promise.all(list.map(one => $.fs.stat(one.path).catch(() => undefined)))
  const changed = new Map<string, FileEntry>()
  list.forEach((one, index) => {
    const stat = stats[index]
    const wasGone = one.isGone === true
    if (stat === undefined || stat.kind !== 'file') {
      if (!wasGone) changed.set(one.path, { ...one, isGone: true })

      return
    }

    if (wasGone || stat.size !== one.size || stat.mtimeMs !== one.mtimeMs) {
      changed.set(one.path, { ...one, size: stat.size, mtimeMs: stat.mtimeMs, isGone: false })
    }
  })

  if (changed.size > 0) await update($, files, now => now.map(one => changed.get(one.path) ?? one))
}

type RepoPoint = { top: string; head: string }

/** Top folder and commit of the repo a folder lies in, undefined outside a repo. */
async function readTopHead($: EngineInterface, cwd: string): Promise<RepoPoint | undefined> {
  const result = await $.process.run(TOP_HEAD_ARGV, { cwd, timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined || result.exitCode !== 0) return undefined

  const [top = '', head = ''] = result.stdout.split('\n').map(line => line.trim())

  return top.length > 0 && head.length > 0 ? { top, head } : undefined
}

type Stamps = Map<string, Stamp>

type Stamp = { path: string; size: number; mtimeMs: number }

/** Size and time of the files that exist among the paths, and which of the paths are folders. */
async function stampsOf($: EngineInterface, paths: readonly string[]): Promise<{ files: Stamps; folders: string[] }> {
  const found: Stamps = new Map()
  const folders: string[] = []
  const stats = await Promise.all(paths.map(path => $.fs.stat(path).catch(() => undefined)))
  paths.forEach((path, index) => {
    const stat = stats[index]
    if (stat?.kind === 'dir') folders.push(path)
    if (stat?.kind === 'file') found.set(pathKey(path), { path, size: stat.size, mtimeMs: stat.mtimeMs })
  })

  return { files: found, folders }
}

/** The files in a folder and below it. `isWhole` is false if there was more than one look may take. */
async function walk($: EngineInterface, root: string): Promise<{ files: Stamps; isWhole: boolean }> {
  const found: Stamps = new Map()
  let level = [root]
  let seen = 0
  while (level.length > 0) {
    if (seen + level.length > MAX_WALK_FOLDERS) return { files: found, isWhole: false }

    seen += level.length
    const lists = await Promise.all(level.map(async dir => ({ dir, list: await $.fs.list(dir).catch(() => []) })))
    level = []
    for (const { dir, list } of lists) {
      for (const one of list) {
        const path = joinPath(dir, one.name)
        if (one.kind === 'dir' && !SKIPPED_FOLDERS.includes(one.name)) level.push(path)
        if (one.kind === 'file') found.set(pathKey(path), { path, size: one.size, mtimeMs: one.mtimeMs })
      }
    }
  }

  return { files: found, isWhole: true }
}

type ShellPoint = {
  startedAt: number
  repos: RepoPoint[]
  /** Paths the command names outside those repos, and what lay there before the call. */
  named: string[]
  namedFiles: Stamps
  scratchpad: string
  scratchFiles: Stamps
  isScratchWhole: boolean
}

/**
 * What a shell call can change, looked at before it runs: the repo of the session and those the
 * command goes to, the files it names outside of them, and the scratchpad of the session.
 */
async function readShellPoint($: EngineInterface, e: unknown): Promise<ShellPoint> {
  const { command } = e as { command?: unknown }
  const cwd = textOf(await $.session.cwd().catch(() => undefined))
  const home =
    textOf(await $.env.get('USERPROFILE').catch(() => undefined)) ||
    textOf(await $.env.get('HOME').catch(() => undefined))
  const temp =
    textOf(await $.env.get('TEMP').catch(() => undefined)) || textOf(await $.env.get('TMPDIR').catch(() => undefined))
  const vars = { HOME: home, USERPROFILE: home, TEMP: temp, TMP: temp, TMPDIR: temp }
  const paths = shellPaths(textOf(command), { cwd, home, temp, vars })
  const scratchpad = textOf((await $.session.info().catch(() => undefined))?.scratchpadDir)

  const [points, scratch] = await Promise.all([
    Promise.all([cwd, ...paths.folders].filter(dir => dir !== '').map(dir => readTopHead($, dir))),
    scratchpad === '' ? { files: new Map(), isWhole: true } : walk($, scratchpad),
  ])
  const repos = new Map<string, RepoPoint>()
  for (const point of points) if (point !== undefined) repos.set(pathKey(point.top), point)

  // Inside a repo git answers, and it knows what is ignored
  const isOutside = (path: string): boolean =>
    ![...repos.values()].some(repo => isInside(path, repo.top)) && !/[\\/]\.git([\\/]|$)/.test(path)
  const named = paths.named.filter(isOutside)
  const direct = await stampsOf($, named)
  // A copy often names only the folder it goes to, the file name stands with the source
  const names = fileNames(paths.named)
  const copied = direct.folders.flatMap(dir => names.map(name => joinPath(dir, name))).slice(0, MAX_COPIED)
  const below = await stampsOf($, copied)

  return {
    startedAt: await $.clock.now(),
    repos: [...repos.values()],
    named: [...named, ...copied],
    namedFiles: new Map([...direct.files, ...below.files]),
    scratchpad,
    scratchFiles: scratch.files,
    isScratchWhole: scratch.isWhole,
  }
}

type Written = Stamp & { isNew: boolean }

type ShellFind = { written: Written[]; gone: string[] }

const NOTHING: ShellFind = { written: [], gone: [] }

/**
 * The files of a repo a shell call changed: what differs from the last commit, and what a new
 * commit brought along. Only files written since the call started count.
 */
async function changedInRepo($: EngineInterface, before: RepoPoint, startedAt: number): Promise<ShellFind> {
  const options = { cwd: before.top, env: GIT_ENV, timeoutMs: RUN_TIMEOUT_MS }
  const status = await $.process.run(CHANGES_ARGV, options).catch(() => undefined)
  if (status === undefined || status.exitCode !== 0) return NOTHING

  const now = parseChanges(status.stdout)
  // A chain that commits leaves a clean tree, its files are only in the new commit
  const isMoved = now.head.length > 0 && now.head !== before.head
  const diff = isMoved
    ? await $.process.run(diffArgv(before.head, now.head), options).catch(() => undefined)
    : undefined
  const committed = diff === undefined || diff.exitCode !== 0 ? [] : parseDiff(diff.stdout)

  // A deletion counts only from a commit: the status also lists what was deleted long before this call
  const candidates = new Map<string, ChangeEntry>()
  for (const one of committed) candidates.set(one.path, one)
  for (const one of now.list.filter(each => !each.isGone)) candidates.set(one.path, one)
  if (candidates.size === 0 || candidates.size > MAX_SHELL_CANDIDATES) return NOTHING

  // A file system with a coarse clock rounds the time down to the second
  const since = Math.floor(startedAt / 1000) * 1000
  const all = [...candidates.values()].map(one => ({ ...one, path: repoPath(before.top, one.path) }))
  const { files: there } = await stampsOf(
    $,
    all.map(one => one.path),
  )

  return {
    written: all.flatMap(one => {
      const stamp = there.get(pathKey(one.path))

      return stamp !== undefined && stamp.mtimeMs >= since ? [{ ...stamp, isNew: one.isNew }] : []
    }),
    gone: all.filter(one => one.isGone && !there.has(pathKey(one.path))).map(one => one.path),
  }
}

/** The files that are new or different after a call. If the look before was cut short, the time decides. */
const changedSince = (before: Stamps, after: Stamps, startedAt: number, isWhole = true): Written[] =>
  [...after].flatMap(([key, now]): Written[] => {
    const old = before.get(key)
    if (old === undefined) return isWhole || now.mtimeMs >= startedAt ? [{ ...now, isNew: true }] : []

    return old.size !== now.size || old.mtimeMs !== now.mtimeMs ? [{ ...now, isNew: false }] : []
  })

/**
 * Puts the files into the list that a shell command changed. A shell call names no file as the
 * write tools do, so the places it can have written to are compared with what they held before.
 */
async function noteShellChanges($: EngineInterface, before: ShellPoint): Promise<void> {
  const [inRepos, named, scratch] = await Promise.all([
    Promise.all(before.repos.map(repo => changedInRepo($, repo, before.startedAt))),
    stampsOf($, before.named),
    before.scratchpad === '' ? { files: new Map(), isWhole: true } : walk($, before.scratchpad),
  ])
  const finds: ShellFind[] = [
    ...inRepos,
    {
      written: changedSince(
        before.scratchFiles,
        scratch.files,
        before.startedAt,
        before.isScratchWhole && scratch.isWhole,
      ),
      gone: [],
    },
  ].filter(one => one.written.length + one.gone.length <= MAX_SHELL_FILES)
  // What the command names itself counts even where it wrote many files besides
  finds.push({ written: changedSince(before.namedFiles, named.files, before.startedAt), gone: [] })

  // One place can lie inside another, a file still counts once
  const written = new Map(finds.flatMap(one => one.written).map(one => [pathKey(one.path), one]))
  const gone = finds.flatMap(one => one.gone)
  if (written.size + gone.length === 0) return

  await putFiles($, list => {
    let next = list
    const nextNo = (): number => next.reduce((highest, each) => Math.max(highest, each.no), 0) + 1

    for (const [key, one] of written) {
      const known = next.find(each => pathKey(each.path) === key)
      const entry: FileEntry = {
        path: known?.path ?? one.path,
        size: one.size,
        mtimeMs: one.mtimeMs,
        isNew: known?.isNew ?? one.isNew,
        writes: (known?.writes ?? 0) + 1,
        no: known?.no ?? nextNo(),
      }
      next = [entry, ...next.filter(each => pathKey(each.path) !== key)]
    }

    for (const path of gone) {
      const key = pathKey(path)
      next = next.some(each => pathKey(each.path) === key)
        ? next.map(each => (pathKey(each.path) === key ? { ...each, isGone: true } : each))
        : [{ path, size: 0, mtimeMs: before.startedAt, isNew: false, writes: 1, no: nextNo(), isGone: true }, ...next]
    }

    return next.slice(0, MAX_FILES)
  })
  // What the shell wrote is on top, so the list goes back to the first page
  if (written.size > 0) await update($, filePage, () => 0)
}

// ---- src/actions/session.ts ----

// The Claude session: its figures, /compact and /clear.

const usage = atom({ plugin: 'turbo-mod', key: 'usage' } as const, NO_USAGE)

type Reading = {
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]
  cost?: { usd: number }
}

/** Keeps what the host measured: context window, rate-limit windows and cost. */
async function keepUsage($: EngineInterface, reading: Reading): Promise<void> {
  if (memory.isDemo) return

  const measuredAt = await $.clock.now()
  const window = reading.context.window
  // Some hosts report only the share, some only the tokens
  const tokens = reading.context.tokens ?? Math.round(((reading.context.percent ?? 0) / 100) * window)
  await update($, usage, () => ({
    measuredAt,
    tokens,
    window,
    limits: reading.rateLimits.map(one => ({
      kind: one.kind,
      percentUsed: one.percentUsed,
      resetsAt: one.resetsAt ?? '',
    })),
    usd: reading.cost?.usd ?? -1,
  }))
}

/** Asks the host for its current figures. Costs no request, the host has them at hand. */
async function readUsage($: EngineInterface): Promise<void> {
  const reading = await $.session.usage().catch(() => undefined)
  if (reading !== undefined) await keepUsage($, reading).catch(() => undefined)
}

/** Compacts the conversation as /compact does, then reads the figures again. */
async function compactSession($: EngineInterface): Promise<void> {
  const t = textsFor(await languageNow($))
  const result = await $.session.compact().catch(() => undefined)
  if (result === undefined) $.ui.toast(t.hostFailed('/compact'))
  // The host says why it did not compact, for example when there is nothing to compact yet
  else $.ui.toast(typeof result.skip === 'string' ? `/compact: ${result.skip}` : t.compacted)
  await readUsage($)
}

/** Starts a fresh conversation as /clear does. */
async function clearSession($: EngineInterface): Promise<void> {
  const result = await $.command.run({ command: 'clear' }).catch(() => undefined)
  if (result === undefined) $.ui.toast(textsFor(await languageNow($)).hostFailed('/clear'))
}

// ---- src/todo.ts ----

// The TODO list as a Markdown file - without $ and therefore directly testable.
// One task per line: "- [ ] text". Every other line of the file stays as it is.

/** Name of the list below the home folder. It lies outside every git repo on purpose. */
const TODO_FILE = '.claude/turbo-mod-todo.md'

// The \r is the rest of a Windows line ending when a file was split at \n
const ROW = /^\s*[-*]\s+\[( |x|X)\]\s+(.*?)\r?$/
// The day a task was noted, as an HTML comment at the end of its line. Markdown does not show it,
// so the file stays readable by hand.
const STAMP = /\s*<!--\s*(\d{4}-\d{2}-\d{2})\s*-->\s*$/

/** One line of text without line breaks and without spaces at the ends. */
const cleanTodoText = (text: string): string => text.replace(/\s+/g, ' ').trim()

const parseRow = (row: string, line: number): TodoItem | undefined => {
  const found = ROW.exec(row)
  if (found === null) return undefined

  const raw = found[2] ?? ''
  const stamp = STAMP.exec(raw)
  const text = cleanTodoText(stamp === null ? raw : raw.slice(0, stamp.index))
  if (text.length === 0) return undefined

  return { line, text, isDone: found[1] !== ' ', addedOn: stamp?.[1] ?? '' }
}

/** The text cut to the room it has, three dots mark the cut. A button does not shorten its label by itself. */
const fitTodoText = (text: string, room: number): string => {
  const width = Math.max(4, room)

  return text.length <= width ? text : `${text.slice(0, width - 3).trimEnd()}...`
}

/** Reads the tasks of the file in the order of their lines. Lines that are no task are skipped. */
const parseTodos = (content: string): TodoItem[] => {
  const items: TodoItem[] = []
  const rows = content.split(/\r?\n/)
  for (let line = 0; line < rows.length; line += 1) {
    const item = parseRow(rows[line] ?? '', line)
    if (item !== undefined) items.push(item)
  }

  return items
}

/** What a line of the file holds. The day it was noted is optional. */
type TodoRow = Pick<TodoItem, 'text' | 'isDone'> & { addedOn?: string }

/** A task as its line in the file. */
const formatTodo = (item: TodoRow): string => {
  const stamp = item.addedOn !== undefined && item.addedOn.length > 0 ? ` <!-- ${item.addedOn} -->` : ''

  return `- [${item.isDone ? 'x' : ' '}] ${cleanTodoText(item.text)}${stamp}`
}

/** The local day of a point in time as YYYY-MM-DD. */
const dayStamp = (at: number): string => {
  const day = new Date(at)
  const two = (value: number): string => String(value).padStart(2, '0')

  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`
}

/** Open tasks first in the order of the file, the done ones below. */
const sortTodos = (items: readonly TodoItem[]): TodoItem[] =>
  [...items].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? 1 : -1

    return a.line - b.line
  })

/** Appends a task, with the day it was noted if one is given. An empty text changes nothing. */
const addTodo = (content: string, text: string, addedOn = ''): string => {
  const clean = cleanTodoText(text)
  if (clean.length === 0) return content

  const end = content.includes('\r\n') ? '\r\n' : '\n'
  const body = content.length === 0 || content.endsWith('\n') ? content : `${content}${end}`

  return `${body}${formatTodo({ text: clean, isDone: false, addedOn })}${end}`
}

// The file may have been edited by hand since the pane drew it. The task is therefore found by
// its line and its text, and by its text alone if the line moved.
const findRow = (rows: readonly string[], item: TodoItem): number => {
  const atLine = parseRow(rows[item.line] ?? '', item.line)
  if (atLine !== undefined && atLine.text === item.text) return item.line

  return rows.findIndex((row, line) => parseRow(row, line)?.text === item.text)
}

/**
 * Rewrites the line of one task, `undefined` removes it. A task that is no longer in the file
 * changes nothing.
 */
const changeTodo = (content: string, item: TodoItem, change: (now: TodoItem) => TodoRow | undefined): string => {
  const rows = content.split('\n')
  const at = findRow(rows, item)
  if (at < 0) return content

  const row = rows[at] ?? ''
  const now = parseRow(row, at)
  if (now === undefined) return content

  const next = change(now)
  if (next === undefined) rows.splice(at, 1)
  else if (cleanTodoText(next.text).length > 0) rows[at] = `${formatTodo(next)}${row.endsWith('\r') ? '\r' : ''}`

  return rows.join('\n')
}

/**
 * Removes the tasks that are ticked off. With `only` just those with one of these texts, so a
 * task ticked off after the archive was written stays in the list.
 */
const clearDoneTodos = (content: string, only?: readonly string[]): string =>
  content
    .split('\n')
    .filter((row, line) => {
      const item = parseRow(row, line)

      return item?.isDone !== true || (only !== undefined && !only.includes(item.text))
    })
    .join('\n')

/** A file next to the list: the same name without `.md` and the given ending. */
const besideList = (path: string, ending: string): string => `${path.replace(/\.md$/i, '')}${ending}`

/** The archive of the done tasks, next to the list. */
const archivePathOf = (path: string): string => besideList(path, '-archive.md')

/** The JSON export, next to the list. */
const exportPathOf = (path: string): string => besideList(path, '.json')

/**
 * Appends the done tasks to the archive under a heading of the day. A second tidying on the same
 * day adds to the heading that is already there.
 */
const archiveTodos = (archive: string, items: readonly TodoItem[], day: string): string => {
  if (items.length === 0) return archive

  const rows = items.map(item => `${formatTodo(item)}\n`).join('')
  const heading = `## ${day}`
  const body = archive.length === 0 || archive.endsWith('\n') ? archive : `${archive}\n`
  const headings = body.split('\n').filter(row => row.startsWith('## '))
  if (headings[headings.length - 1]?.trimEnd() === heading) return `${body}${rows}`

  return `${body}${body.length === 0 ? '' : '\n'}${heading}\n\n${rows}`
}

/** The open tasks as a plain list, one per line, for the clipboard. */
const todosAsText = (items: readonly TodoItem[]): string =>
  items
    .filter(item => !item.isDone)
    .map(item => `- ${item.text}`)
    .join('\n')

/** Every task of the list as JSON. `addedOn` is null for a task without a day. */
const todosAsJson = (items: readonly TodoItem[], file: string, exportedAt: string): string =>
  `${JSON.stringify(
    {
      exportedAt,
      file,
      tasks: items.map(item => ({
        text: item.text,
        isDone: item.isDone,
        addedOn: item.addedOn.length > 0 ? item.addedOn : null,
      })),
    },
    null,
    2,
  )}\n`

/** Full path of the list below the home folder, with the slashes of that folder. */
const todoPathIn = (home: string): string => {
  const base = home.replace(/[\\/]+$/, '')
  const slash = base.includes('\\') ? '\\' : '/'

  return `${base}${slash}${TODO_FILE.replace(/\//g, slash)}`
}

// ---- src/actions/todo.ts ----

// The TODO list: reading, writing, archiving and exporting its file.

const collapsed = atom({ plugin: 'turbo-mod', key: 'collapsed' } as const, FIRST_FOLDED)
const host = atom({ plugin: 'turbo-mod', key: 'host' } as const, NO_HOST)
const todo = atom({ plugin: 'turbo-mod', key: 'todo' } as const, NO_TODO)

// Key of the text field of the TODO list, there is never more than one
const TODO_INPUT = 'todo:input'

// A second press on the same text within this time counts as a double click
const DOUBLE_PRESS_MS = 600

const inTodoQueue = queued()

/** True if the folder of the file belongs to a git repo. The tasks must never end up in a history. */
async function isInRepo($: EngineInterface, path: string): Promise<boolean> {
  const dir = splitPath(path).dir
  if (dir.length === 0) return false

  const answer = await $.process
    .run(['git', '-C', dir, 'rev-parse', '--is-inside-work-tree'], { timeoutMs: RUN_TIMEOUT_MS })
    .then(result => result.stdout)
    .catch(() => '')

  return answer.trim() === 'true'
}

/** Reads the TODO list from its file. */
async function readTodos($: EngineInterface): Promise<void> {
  if (memory.isDemo) return

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return

  const content = await loadText($, state.path)
  const checkedAt = await $.clock.now()
  if (memory.isDemo) return

  await update($, todo, now => ({
    ...now,
    list: content === undefined ? [] : parseTodos(content),
    note: content === undefined ? 'unreadable' : '',
    checkedAt,
  }))
}

/** Reads the file, applies the change and writes it back. The file is read anew every time. */
function writeTodos($: EngineInterface, change: (content: string) => string): Promise<boolean> {
  return inTodoQueue(() => writeTodosNow($, change))
}

/** The writing itself, only for work that already stands in the queue. */
async function writeTodosNow($: EngineInterface, change: (content: string) => string): Promise<boolean> {
  if (memory.isDemo) return false

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return false

  const content = await loadText($, state.path)
  if (content === undefined) {
    await update($, todo, now => ({ ...now, note: 'unreadable' }))

    return false
  }

  const next = change(content)
  const isWritten =
    next === content ||
    (await $.fs
      .write(state.path, next)
      .then(() => true)
      .catch(() => false))
  if (!isWritten) await update($, todo, now => ({ ...now, note: 'unreadable' }))
  else await readTodos($)

  return isWritten
}

/** Sets the file of the TODO list for this machine. A folder inside a git repo is refused. */
async function setTodoPath($: EngineInterface, path: string): Promise<boolean> {
  if (await isInRepo($, path)) return false

  await $.store.set('todoPath', path)
  await update($, todo, now => ({ ...now, path, note: '', editing: -2 }))
  await update($, collapsed, now => ({ ...now, todo: false }))
  await readTodos($)

  return true
}

/** True on the second press on the same text in quick succession. The interface has no double click of its own. */
async function isDoublePress($: EngineInterface, key: string): Promise<boolean> {
  const at = await $.clock.now()
  const isDouble = memory.lastTextPress.key === key && at - memory.lastTextPress.at <= DOUBLE_PRESS_MS
  memory.lastTextPress = isDouble ? { key: '', at: 0 } : { key, at }

  return isDouble
}

/** Shows the text field for a new task (-1) or for the task of a line, -2 hides it. */
async function editTodo($: EngineInterface, line: number): Promise<void> {
  await update($, todo, now => ({ ...now, editing: line }))
  if (line === -2) return

  // A click on a button does not hand the keyboard to the pane, so the pane asks for it. The
  // field is drawn with the next rendering, the focus waits for it and tries once more if refused.
  await $.ui.open({ id: PANE, title: PANE_TITLE, focus: true }).catch(() => undefined)
  const toField = () => $.ui.focus({ requestId: PANE, key: TODO_INPUT }).catch(() => ({ deny: 'failed' }))
  const first = await toField()
  if ('deny' in first) {
    $.clock.after(60, () => {
      void toField()
    })
  }
}

/** Enter in the text field: a new task without `item`, otherwise the new text of that task. */
async function saveTodo($: EngineInterface, item: TodoItem | undefined, value: string): Promise<void> {
  await update($, todo, now => ({ ...now, editing: -2 }))
  if (value.trim().length === 0) return

  const day = dayStamp(await $.clock.now())
  await writeTodos($, content =>
    item === undefined ? addTodo(content, value, day) : changeTodo(content, item, now => ({ ...now, text: value })),
  )
}

/** The list as it is in the file right now, `undefined` if there is none to work with. */
async function todosNow($: EngineInterface): Promise<{ path: string; items: TodoItem[] } | undefined> {
  if (memory.isDemo) return undefined

  const state = (await read($, todo)) ?? NO_TODO
  if (state.path.length === 0 || state.note === 'in-repo') return undefined

  const content = await loadText($, state.path)
  if (content === undefined) {
    await update($, todo, now => ({ ...now, note: 'unreadable' }))

    return undefined
  }

  return { path: state.path, items: parseTodos(content) }
}

/**
 * Moves the ticked off tasks into the archive next to the list. The list loses them only once the
 * archive is written, so a failed write loses nothing.
 */
function archiveDoneTodos($: EngineInterface): Promise<boolean> {
  return inTodoQueue(() => archiveDoneTodosNow($))
}

async function archiveDoneTodosNow($: EngineInterface): Promise<boolean> {
  const now = await todosNow($)
  const done = now?.items.filter(one => one.isDone) ?? []
  if (now === undefined || done.length === 0) return false

  const archivePath = archivePathOf(now.path)
  const archive = await loadText($, archivePath)
  const day = dayStamp(await $.clock.now())
  const isArchived =
    archive !== undefined &&
    (await $.fs
      .write(archivePath, archiveTodos(archive, done, day))
      .then(() => true)
      .catch(() => false))
  if (!isArchived) {
    $.ui.toast(textsFor(await languageNow($)).todoArchiveFailed(archivePath))

    return false
  }

  return writeTodosNow($, content =>
    clearDoneTodos(
      content,
      done.map(one => one.text),
    ),
  )
}

/** Puts the open tasks on the clipboard and returns the message for it. */
async function copyTodos($: EngineInterface): Promise<string> {
  const t = textsFor(await languageNow($))
  const now = await todosNow($)
  if (now === undefined) return memory.isDemo ? t.demoOn : (t.todoNotes.unreadable ?? '')

  const open = now.items.filter(one => !one.isDone).length
  if (open === 0) return t.todoNothingOpen

  const hostInfo = await read($, host)

  return (await runHost($, copyTextArgv(hostInfo, todosAsText(now.items)), t.todoCopy)) ? t.todoCopied(open) : ''
}

/** Writes the whole list as JSON next to its file and returns the message for it. */
async function exportTodos($: EngineInterface): Promise<string> {
  const t = textsFor(await languageNow($))
  const now = await todosNow($)
  if (now === undefined) return memory.isDemo ? t.demoOn : (t.todoNotes.unreadable ?? '')

  const path = exportPathOf(now.path)
  const json = todosAsJson(now.items, now.path, new Date(await $.clock.now()).toISOString())
  const isWritten = await $.fs
    .write(path, json)
    .then(() => true)
    .catch(() => false)

  return isWritten ? t.todoExported(path, now.items.length) : t.todoExportFailed(path)
}

// ---- src/commands.ts ----

// The quick commands - without $ and therefore directly testable.
// Which slash commands there are comes from the host, how often they were used from the input
// history Claude Code keeps below the home folder.

/** The input history below the home folder. Only the first word of a line counts, and only if it starts with a slash. */
const HISTORY_FILE = '.claude/history.jsonl'

/** The ticked commands, a Markdown list below the home folder like the TODO list. */
const COMMANDS_FILE = '.claude/turbo-mod-commands.md'

/** A slash command as the dialog lists it. */
type CommandEntry = { name: string; description: string; count: number }

const SLASH = /^\/([A-Za-z0-9:_-]+)/
// One command per list item, the slash may be missing when the file was written by hand
const LISTED = /^\s*[-*]\s+\/?([A-Za-z0-9:_-]+)/

/**
 * Counts how often each slash command was typed. A line that is no JSON or has no text is
 * skipped, so a change of the format leaves an empty count instead of an error.
 */
const countSlashCommands = (history: string): Record<string, number> => {
  const counts: Record<string, number> = {}
  for (const row of history.split('\n')) {
    if (row.trim().length === 0) continue

    let parsed: unknown
    try {
      parsed = JSON.parse(row)
    } catch {
      continue
    }
    const text = typeof parsed === 'object' && parsed !== null ? (parsed as { display?: unknown }).display : undefined
    if (typeof text !== 'string') continue

    const found = SLASH.exec(text.trim())
    if (found?.[1] !== undefined) counts[found[1]] = (counts[found[1]] ?? 0) + 1
  }

  return counts
}

/**
 * The order of the dialog: ticked commands first, then the used ones by their count, the rest by
 * name. Commands in `hidden` are left out, they have a place of their own in the pane.
 */
const sortCommands = (
  commands: readonly CommandEntry[],
  picked: readonly string[],
  hidden: readonly string[],
): CommandEntry[] => {
  const rank = (entry: CommandEntry): number => (picked.includes(entry.name) ? 0 : entry.count > 0 ? 1 : 2)

  return commands
    .filter(entry => !hidden.includes(entry.name))
    .sort((a, b) => rank(a) - rank(b) || b.count - a.count || a.name.localeCompare(b.name))
}

/** The commands whose name or description holds the filter, regardless of case. An empty filter keeps all. */
const filterCommands = (commands: readonly CommandEntry[], filter: string): CommandEntry[] => {
  const wanted = filter.trim().toLowerCase()
  if (wanted.length === 0) return [...commands]

  return commands.filter(
    entry => entry.name.toLowerCase().includes(wanted) || entry.description.toLowerCase().includes(wanted),
  )
}

/** The names in the file of ticked commands, in its order and each once. Other lines are ignored. */
const parseCommandFile = (content: string): string[] => {
  const names: string[] = []
  for (const row of content.split('\n')) {
    const found = LISTED.exec(row)
    if (found?.[1] !== undefined && !names.includes(found[1])) names.push(found[1])
  }

  return names
}

/** The names with one ticked or unticked, a new one goes to the end. */
const withPick = (names: readonly string[], name: string, isPicked: boolean): string[] =>
  isPicked ? [...names.filter(one => one !== name), name] : names.filter(one => one !== name)

/** The file of ticked commands: a heading and one list item per command. */
const formatCommandFile = (names: readonly string[], heading: string): string =>
  `# ${heading}\n\n${names.map(name => `- /${name}\n`).join('')}`

/** How many lines a row of buttons takes when it wraps at `width` columns, one column between two. */
const buttonLines = (labels: readonly string[], width: number): number => {
  let lines = 1
  let used = 0
  for (const label of labels) {
    if (used > 0 && used + 1 + label.length > width) {
      lines += 1
      used = label.length
    } else {
      used += (used > 0 ? 1 : 0) + label.length
    }
  }

  return lines
}

const inHome = (home: string, file: string): string => {
  const base = home.replace(/[\\/]+$/, '')
  const slash = base.includes('\\') ? '\\' : '/'

  return `${base}${slash}${file.replace(/\//g, slash)}`
}

/** Full path of the input history below the home folder, with the slashes of that folder. */
const historyPathIn = (home: string): string => inHome(home, HISTORY_FILE)

/** Full path of the file of ticked commands below the home folder. */
const commandsPathIn = (home: string): string => inHome(home, COMMANDS_FILE)

// ---- src/actions/commands.ts ----

// The quick commands: the dialog, the ticks and running one.

const pick = atom({ plugin: 'turbo-mod', key: 'pick' } as const, NO_PICKS)

// The quick commands are ticked in a second pane, a dialog. The ticks live in a Markdown file.
const PICK_PANE = 'turbo-befehle'

const inPickQueue = queued()

/** Reads the ticked commands from their file. A missing or unreadable file keeps what is known. */
async function readPicks($: EngineInterface): Promise<void> {
  const state = await read($, pick)
  if (state.path.length === 0) return

  const content = await loadText($, state.path)
  if (content === undefined) return

  await update($, pick, now => ({ ...now, picked: parseCommandFile(content) }))
}

/**
 * Ticks or unticks a command and writes the choice to its file. The file is read anew, another
 * session may have changed it. A file that cannot be read stays as it is, like a failed write this
 * shows a toast.
 */
function togglePick($: EngineInterface, name: string): Promise<void> {
  return inPickQueue(() => togglePickNow($, name))
}

async function togglePickNow($: EngineInterface, name: string): Promise<void> {
  const before = await read($, pick)
  const isPicked = !before.picked.includes(name)
  const content = before.path.length === 0 ? undefined : await loadText($, before.path)
  const picked = withPick(content === undefined ? before.picked : parseCommandFile(content), name, isPicked)
  await update($, pick, now => ({ ...now, picked }))
  if (before.path.length === 0) return

  const t = textsFor(await languageNow($))
  const isWritten =
    content !== undefined &&
    (await $.fs
      .write(before.path, formatCommandFile(picked, t.commandsFileHeading))
      .then(() => true)
      .catch(() => false))
  if (!isWritten) $.ui.toast(t.commandsUnwritable)
}

/** Reads the slash commands and how often they were typed, then opens the dialog to tick them. */
async function openCommandDialog(
  $: EngineInterface,
): Promise<{ count: number; isPlaced: boolean; reason: string }> {
  const home =
    textOf(await $.env.get('USERPROFILE').catch(() => undefined)) ||
    textOf(await $.env.get('HOME').catch(() => undefined))
  // A missing or unreadable history only loses the order, the dialog falls back to the names
  const history =
    home.length === 0
      ? ''
      : await $.fs
          .read(historyPathIn(home))
          .then(content => (typeof content === 'string' ? content : ''))
          .catch(() => '')
  const counts = countSlashCommands(history)
  const commands = (await $.command.list()).map(one => ({
    name: one.name,
    description: one.description,
    count: counts[one.name] ?? 0,
  }))
  await update($, pick, now => ({ ...now, commands, filter: '', page: 0 }))
  await readPicks($)
  const opened = await $.ui.open({
    id: PICK_PANE,
    title: textsFor(await languageNow($)).commandsTitle,
    focus: true,
    closeOnEscape: true,
    holdToasts: true,
  })
  const reason = opened.isPlaced ? '' : String(opened.reason)
  await update($, pick, now => ({ ...now, placed: reason }))

  return { count: commands.length, isPlaced: opened.isPlaced, reason }
}

/** Runs a ticked command as if it was typed. It waits until Claude is idle. */
async function runQuickCommand($: EngineInterface, name: string): Promise<void> {
  const result = await $.command.run({ command: name }).catch(() => undefined)
  if (result === undefined) $.ui.toast(textsFor(await languageNow($)).hostFailed(`/${name}`))
}

// ---- src/feed.ts ----

// Reads what a ticket feed prints - without $ and therefore directly testable.
// A feed is any command that prints one JSON object: { tickets: [{ key, summary, url }], since?, message? }.

type FeedResult = { list: FeedTicket[]; since: string; note: string }

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Tickets, first day and a note from the output of a feed. Never throws: broken output becomes a note. */
const parseFeed = (stdout: string): FeedResult => {
  let data: unknown
  try {
    data = JSON.parse(stdout)
  } catch {
    return { list: [], since: '', note: 'no-json' }
  }

  if (typeof data !== 'object' || data === null) return { list: [], since: '', note: 'no-json' }

  const feed = data as { tickets?: unknown; since?: unknown; message?: unknown; error?: unknown }
  const rows = Array.isArray(feed.tickets) ? feed.tickets : []
  const list = rows
    .filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null)
    .map(row => ({ key: text(row.key), summary: text(row.summary), url: text(row.url) }))
    .filter(row => row.key.length > 0)

  return { list, since: text(feed.since), note: text(feed.message) || text(feed.error) }
}

// ---- src/actions/feed.ts ----

// The ticket feed: running its command.

const FEED_TIMEOUT_MS = 30000

/** Runs the feed command and keeps the tickets it prints. */
async function refreshFeed($: EngineInterface): Promise<void> {
  if (memory.isDemo) return

  const before = (await read($, feed)) ?? NO_FEED
  const argv = splitCommand(before.command)
  if (argv.length === 0 || before.isBusy) return
  if (!(await isAccepted($))) return

  await putFeed($, now => ({ ...now, isBusy: true }))
  const result = await $.process.run(argv, { timeoutMs: FEED_TIMEOUT_MS }).catch(() => undefined)
  const checkedAt = await $.clock.now()
  // A feed may end with an error code and still say why in its JSON
  const parsed = result === undefined ? { list: [], since: '', note: 'no-start' } : parseFeed(result.stdout)
  await putFeed($, now => ({ ...now, ...parsed, checkedAt, isBusy: false }))
}

/** Sets the feed command for this machine. An empty command switches the widget off. */
async function setFeed($: EngineInterface, command: string): Promise<void> {
  await update($, feed, () => ({ ...NO_FEED, command }))
  await $.store.set('feedCommand', command)
  if (command.length > 0) {
    await update($, collapsed, now => ({ ...now, feed: false }))
    await refreshFeed($)
  }
}

// ---- src/retroamp.ts ----

// The bridge to retro-amp - without $ and therefore directly testable.
// retro-amp writes what it plays to a status file below the home folder and takes one command
// word from a second file. Without that status file the widget does not appear at all.

/** Written by retro-amp since it has the remote control. */
const STATUS_FILE = '.retro-amp/now-playing.json'
/** Read by retro-amp every half second, then deleted. */
const CONTROL_FILE = '.retro-amp/control'

/** retro-amp writes at least every 5 seconds while it runs. Older than this means it is gone. */
const STALE_MS = 20000

type MusicCommand = 'play_pause' | 'next' | 'previous' | 'stop'

const STATES = ['playing', 'paused', 'stopped'] as const

const textIn = (data: Record<string, unknown>, key: string): string =>
  typeof data[key] === 'string' ? (data[key] as string) : ''

const numberIn = (data: Record<string, unknown>, key: string): number => {
  const value = data[key]

  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

/** Reads the status file. Another format or a broken file gives `undefined`, never an error. */
const parseNowPlaying = (content: string): NowPlaying | undefined => {
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    return undefined
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined

  const data = parsed as Record<string, unknown>
  if (data.app !== 'retro-amp' || data.version !== 1) return undefined

  const state = STATES.find(one => one === data.state) ?? 'stopped'

  return {
    state,
    title: textIn(data, 'title'),
    artist: textIn(data, 'artist'),
    album: textIn(data, 'album'),
    displayName: textIn(data, 'display_name'),
    positionSeconds: numberIn(data, 'position_seconds'),
    durationSeconds: numberIn(data, 'duration_seconds'),
    updatedMs: numberIn(data, 'updated') * 1000,
    isRunning: data.running === true,
    commands: Array.isArray(data.commands) ? data.commands.filter(one => typeof one === 'string') : [],
  }
}

/** True while retro-amp runs: it says so and has written lately. A crash leaves `running` true, the time tells. */
const isLive = (now: NowPlaying, at: number): boolean => now.isRunning && at - now.updatedMs < STALE_MS

/** The position at a moment. While a track plays, the time since the writing is added, up to its end. */
const positionAt = (now: NowPlaying, at: number): number => {
  if (now.state !== 'playing' || !isLive(now, at)) return now.positionSeconds

  const moved = now.positionSeconds + Math.max(0, at - now.updatedMs) / 1000

  return now.durationSeconds > 0 ? Math.min(now.durationSeconds, moved) : moved
}

/** Seconds as the watch shows them: 3:07, from an hour on 1:02:07. */
const formatPlayTime = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = String(whole % 60).padStart(2, '0')

  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

/** Artist and title if both are known, otherwise what retro-amp shows itself. */
const trackName = (now: NowPlaying): string =>
  now.artist.length > 0 && now.title.length > 0 ? `${now.artist} - ${now.title}` : now.displayName

const inRetroAmpHome = (home: string, file: string): string => {
  const base = home.replace(/[\\/]+$/, '')
  const slash = base.includes('\\') ? '\\' : '/'

  return `${base}${slash}${file.replace(/\//g, slash)}`
}

/** Full path of the status file below the home folder, with the slashes of that folder. */
const statusPathIn = (home: string): string => inRetroAmpHome(home, STATUS_FILE)

/** Full path of the control file next to it. */
const controlPathIn = (home: string): string => inRetroAmpHome(home, CONTROL_FILE)

// ---- src/actions/music.ts ----

// retro-amp: reading its status and leaving a command.

const music = atom({ plugin: 'turbo-mod', key: 'music' } as const, NO_MUSIC)

// retro-amp looks for a command every half second, the reading after that shows the result
const MUSIC_AFTER_COMMAND_MS = 800

/** Reads the status file of retro-amp. Without the file the widget disappears. */
async function readMusic($: EngineInterface): Promise<void> {
  if (memory.isDemo) return

  const state = (await read($, music)) ?? NO_MUSIC
  if (state.statusPath.length === 0) return

  const isThere = await $.fs.exists(state.statusPath).catch(() => false)
  const content = isThere
    ? await $.fs
        .read(state.statusPath)
        .then(text => (typeof text === 'string' ? text : undefined))
        .catch(() => undefined)
    : undefined
  const found = content === undefined ? undefined : parseNowPlaying(content)
  // A file being rewritten that moment keeps the last reading instead of letting the widget flicker
  if (isThere && found === undefined && state.now !== undefined) return

  const checkedAt = await $.clock.now()
  await update($, music, now => ({ ...now, now: found, checkedAt }))
}

/** Leaves one command word for retro-amp and reads again once it had time to act on it. */
async function sendMusic($: EngineInterface, command: MusicCommand): Promise<void> {
  const state = (await read($, music)) ?? NO_MUSIC
  if (state.controlPath.length === 0) return

  const isWritten = await $.fs
    .write(state.controlPath, command)
    .then(() => true)
    .catch(() => false)
  if (!isWritten) {
    $.ui.toast(textsFor(await languageNow($)).musicUnwritable)

    return
  }

  $.clock.after(MUSIC_AFTER_COMMAND_MS, () => {
    void readMusic($).catch(() => undefined)
  })
}

// ---- src/actions/repos.ts ----

// The git repos: reading, fetching, pulling and the folders they lie in.

// Per root folder: repos that are read, and folders that are looked at to find them
const MAX_REPOS = 200

const MAX_FOLDERS = 1000

const PICK_TIMEOUT_MS = 300000

/** The root folders of a state. A state kept from before 0.6.0 has one `root` and no `roots`. */
const rootsOf = (state: ReposState): string[] => {
  const old = (state as { root?: unknown }).root

  return Array.isArray(state.roots) ? state.roots : typeof old === 'string' && old.length > 0 ? [old] : []
}

/** Reads the state of one repo from `git status`. */
async function readRepo($: EngineInterface, root: string, dir: string, name: string): Promise<RepoEntry> {
  const status = await $.process
    .run(STATUS_ARGV, { cwd: dir, env: GIT_ENV, timeoutMs: RUN_TIMEOUT_MS })
    .catch(() => undefined)

  return status === undefined || status.exitCode !== 0
    ? { root, dir, name, branch: '?', ahead: 0, behind: 0, changed: 0, untracked: 0, isRead: false }
    : parseStatus(name, status.stdout, root, dir)
}

/**
 * Reads the state of all git repos under the root folders. Contacts no server, unless `isFetching`
 * asks for a `git fetch` in every repo first. Returns how many fetches failed, `undefined` if the
 * run did not take place.
 */
async function refreshRepos($: EngineInterface, isFetching = false): Promise<number | undefined> {
  if (memory.isDemo) return undefined

  const before = await read($, repos)
  const roots = rootsOf(before)
  // A pull reads its repo itself, a run next to it would bring back the state from before
  if (roots.length === 0 || before.isBusy || (before.pulling ?? '').length > 0) return undefined
  // Reading the local state is plain display, only the fetch talks to a server
  if (isFetching && !(await isAccepted($))) return undefined

  await putRepos($, now => ({ ...now, isBusy: true, isFetching, note: '' }))
  const list: RepoEntry[] = []
  let unreadable = 0
  let unreached = 0
  let isCapped = false
  for (const root of roots) {
    const entries = await $.fs.list(root).catch(() => undefined)
    if (entries === undefined) {
      unreadable += 1
      continue
    }

    const folders = entries.filter(one => one.kind === 'dir')
    if (folders.length > MAX_FOLDERS) isCapped = true
    let found = 0
    for (const entry of folders.slice(0, MAX_FOLDERS)) {
      const dir = joinPath(root, entry.name)
      // .git is a file in a worktree, otherwise a folder
      const marker = await $.fs.stat(joinPath(dir, '.git')).catch(() => undefined)
      if (marker === undefined || marker.kind === 'other') continue

      if (found >= MAX_REPOS) {
        isCapped = true
        break
      }
      found += 1

      // A failed fetch leaves the counters as they were. Without a remote git has nothing to do and succeeds.
      if (isFetching) {
        const fetched = await $.process.run(FETCH_ARGV, { cwd: dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
        if (fetched?.exitCode !== 0) unreached += 1
      }
      list.push(await readRepo($, root, dir, entry.name))
    }
  }

  const checkedAt = await $.clock.now()
  await putRepos($, now => ({
    ...now,
    isBusy: false,
    isFetching: false,
    list: sortRepos(list),
    checkedAt,
    note: unreadable === roots.length ? 'unreadable' : list.length === 0 ? 'empty' : isCapped ? 'capped' : '',
  }))

  return unreached
}

/** Fetches every repo and says in a toast if some servers gave no answer. */
async function fetchAllRepos($: EngineInterface): Promise<void> {
  const unreached = (await refreshRepos($, true)) ?? 0
  if (unreached > 0) $.ui.toast(textsFor(await languageNow($)).unreached(unreached))
}

/** Fetches one repo and pulls it fast-forward only, then reads its state again. */
async function pullRepo($: EngineInterface, repo: RepoEntry): Promise<void> {
  if (memory.isDemo) return

  const before = await read($, repos)
  if (before.isBusy || (before.pulling ?? '').length > 0) return
  if (!(await isAccepted($))) return

  await putRepos($, now => ({ ...now, pulling: repo.dir }))
  const t = textsFor(await languageNow($))
  const result = await $.process.run(PULL_ARGV, { cwd: repo.dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(t.runFailed(`${repo.name}: pull`, 'git'))
  } else if (result.exitCode !== 0) {
    // git says why: diverged branches, local changes in the way, no upstream
    $.ui.toast(`${repo.name}: ${result.stderr.trim().split('\n')[0] ?? 'git pull'}`)
  } else {
    $.ui.toast(t.pulled(repo.name))
  }

  const after = await readRepo($, repo.root, repo.dir, repo.name)
  await putRepos($, now => ({
    ...now,
    pulling: '',
    list: sortRepos(now.list.map(one => (one.dir === repo.dir ? after : one))),
  }))
}

/**
 * Fetches every repo, then pulls fast-forward only those that are behind and clean, one after the
 * other. A repo with own changes or own commits is skipped, the toast at the end counts all three.
 */
async function syncAllRepos($: EngineInterface): Promise<void> {
  if (memory.isDemo) return
  if (!(await isAccepted($))) return

  const t = textsFor(await languageNow($))
  const unreached = await refreshRepos($, true)
  // The sample data may have come up during the run, its repos are not real
  if (memory.isDemo) return

  const before = await read($, repos)
  if (unreached === undefined || before.isBusy || (before.pulling ?? '').length > 0) {
    $.ui.toast(t.reposBusy)

    return
  }

  const { pull, skipped } = syncCandidates(before.list)
  memory.isSyncingAll = true
  let pulled = 0
  let failed = 0
  for (const repo of pull) {
    await putRepos($, now => ({ ...now, pulling: repo.dir }))
    const result = await $.process.run(PULL_ARGV, { cwd: repo.dir, timeoutMs: NET_TIMEOUT_MS }).catch(() => undefined)
    if (result?.exitCode === 0) pulled += 1
    else failed += 1

    const after = await readRepo($, repo.root, repo.dir, repo.name)
    await putRepos($, now => ({
      ...now,
      list: sortRepos(now.list.map(one => (one.dir === repo.dir ? after : one))),
    }))
  }

  memory.isSyncingAll = false
  await putRepos($, now => ({ ...now, pulling: '' }))
  $.ui.toast(t.synced(pulled, skipped.length, failed, unreached))
}

/** Sets the repo folders for this machine, expands the widget and reads. The sample folder is never kept. */
async function setReposRoots($: EngineInterface, roots: string[]): Promise<void> {
  if (memory.isDemo) {
    $.ui.toast(textsFor(await languageNow($)).demoOn)

    return
  }

  await update($, repos, now => ({ ...now, roots, list: [], checkedAt: 0, note: '' }))
  await $.store.set('reposRoots', roots)
  await update($, collapsed, now => ({ ...now, repos: false }))
  await refreshRepos($)
}

async function addReposRoot($: EngineInterface, root: string): Promise<void> {
  const roots = rootsOf(await read($, repos))
  await setReposRoots($, roots.includes(root) ? roots : [...roots, root])
}

/** Shows the folder dialog and takes the choice as the repo folder. */
async function pickReposRoot($: EngineInterface): Promise<void> {
  const t = textsFor(await languageNow($))
  const argv = pickFolderArgv(await read($, host), t.pickTitle)
  const result = await $.process.run(argv, { timeoutMs: PICK_TIMEOUT_MS }).catch(() => undefined)
  if (result === undefined) {
    $.ui.toast(t.pickFailed(argv[0] ?? ''))

    return
  }

  // Cancelled means: nothing printed
  const root = result.stdout.trim()
  if (root.length > 0) await addReposRoot($, root)
}

// ---- src/effects.ts ----

// Text effects for the title line - without $ and therefore directly testable.
// Three effects from retro-text-effects.js are rebuilt here as small functions: decrypt,
// wipe and errorcorrect. The library itself needs the DOM and requestAnimationFrame,
// neither exists in a mod. Each function returns ONE frame, the host sets the pace.

const GLYPHS = Array.from('#%&$@*+=<>/\\|[]{}0123456789')
// U+2588, the full block as the cursor
const CURSOR = '█'

const EFFECTS = ['decrypt', 'wipe', 'errorcorrect'] as const
type EffectName = (typeof EFFECTS)[number]

/** Random numbers in [0, 1) from a seed (mulberry32): same seed, same sequence. */
const seeded = (seed: number): (() => number) => {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * decrypt: the first characters are already in place, the rest flickers through random characters.
 *
 * @param text The finished text.
 * @param frame Number of the frame, from 0.
 * @param frames Number of frames, at `frame >= frames` the whole text is shown.
 * @param random Random number in [0, 1), fixed in tests.
 */
const decryptFrame = (text: string, frame: number, frames: number, random: () => number): string => {
  const cells = Array.from(text)
  if (frame >= frames || frames <= 0) return text

  const settled = Math.floor((cells.length * Math.max(0, frame)) / frames)

  return cells
    .map((ch, i) => {
      // Spaces stay in place so that the line does not jump
      if (i < settled || ch === ' ') return ch

      return GLYPHS[Math.floor(random() * GLYPHS.length) % GLYPHS.length]
    })
    .join('')
}

/** wipe: the text is written from the left, with a cursor running ahead of it. */
const wipeFrame = (text: string, frame: number, frames: number): string => {
  const cells = Array.from(text)
  if (frame >= frames || frames <= 0) return text

  const written = Math.floor((cells.length * Math.max(0, frame)) / frames)

  return cells.map((ch, i) => (i < written ? ch : i === written ? CURSOR : ' ')).join('')
}

/** errorcorrect: letters are swapped and move pair by pair to their place. */
const errorcorrectFrame = (text: string, frame: number, frames: number, seed: number): string => {
  const cells = Array.from(text)
  if (frame >= frames || frames <= 0) return text

  // The pairs depend only on the seed, so that every frame of the same run knows the same pairs
  const random = seeded(seed)
  const places = cells.map((ch, i) => (ch === ' ' ? -1 : i)).filter(i => i >= 0)
  for (let i = places.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const held = places[i] as number
    places[i] = places[j] as number
    places[j] = held
  }

  const pairs = Math.floor(places.length / 2)
  const corrected = Math.floor((pairs * Math.max(0, frame)) / frames)
  for (let pair = corrected; pair < pairs; pair += 1) {
    const a = places[pair * 2] as number
    const b = places[pair * 2 + 1] as number
    const held = cells[a] as string
    cells[a] = cells[b] as string
    cells[b] = held
  }

  return cells.join('')
}

/** One frame of the named effect. The same seed gives the same result for the same frame. */
const effectFrame = (name: EffectName, text: string, frame: number, frames: number, seed: number): string => {
  if (name === 'wipe') return wipeFrame(text, frame, frames)
  if (name === 'errorcorrect') return errorcorrectFrame(text, frame, frames, seed)

  return decryptFrame(text, frame, frames, seeded(seed * 31 + frame))
}

// ---- src/palettes.ts ----

// Snapshot of textual-themes 0.15.2 (Apache-2.0, Michael Blaess).
// Generated by tools/snapshot_palettes.py - do not edit by hand.

type Palette = {
  name: string
  title: string
  dark: boolean
  primary: string
  secondary: string
  accent: string
  foreground: string
  background: string
  surface: string
  panel: string
  warning: string
  error: string
  success: string
}

const PALETTES: readonly Palette[] = [
  { name: 'brotkasten', title: 'Brotkasten', dark: true, primary: '#7C70DA', secondary: '#3A2B8A', accent: '#EDF171', foreground: '#D0CCFF', background: '#3A2B8A', surface: '#5446B8', panel: '#241870', warning: '#EDF171', error: '#C46C71', success: '#A9FF9F' },
  { name: 'boing', title: 'Boing', dark: true, primary: '#FF8800', secondary: '#0055AA', accent: '#FF8800', foreground: '#FFFFFF', background: '#0055AA', surface: '#0066BB', panel: '#004499', warning: '#FFAA00', error: '#FF4444', success: '#44BB44' },
  { name: 'gemstone', title: 'Gemstone', dark: false, primary: '#007700', secondary: '#555555', accent: '#009900', foreground: '#111111', background: '#E8E8E8', surface: '#F2F2F2', panel: '#DDDDDD', warning: '#AA8800', error: '#CC0000', success: '#007700' },
  { name: 'classic-terminal', title: 'Classic Terminal', dark: true, primary: '#33FF33', secondary: '#2A7A2A', accent: '#88FF88', foreground: '#33FF33', background: '#0A0A0A', surface: '#162616', panel: '#0F1B0F', warning: '#FFAA00', error: '#FF4444', success: '#33FF33' },
  { name: 'next', title: 'Next', dark: true, primary: '#9966CC', secondary: '#555555', accent: '#9966CC', foreground: '#E0E0E0', background: '#2A2A2A', surface: '#3A3A3A', panel: '#222222', warning: '#CC9933', error: '#CC4444', success: '#44AA44' },
  { name: 'bebox', title: 'BeBox', dark: true, primary: '#FFD800', secondary: '#5F5F5F', accent: '#FFD800', foreground: '#E8E8E8', background: '#3A3A4A', surface: '#4A4A5A', panel: '#333344', warning: '#FF9900', error: '#DD3333', success: '#33BB33' },
  { name: 'bunty', title: 'Bunty', dark: true, primary: '#DD4814', secondary: '#77216F', accent: '#E18B5C', foreground: '#F2EAEA', background: '#2C001E', surface: '#4A2540', panel: '#1F0014', warning: '#F99B11', error: '#DF382C', success: '#38B44A' },
  { name: 'cupertino', title: 'Cupertino', dark: false, primary: '#007AFF', secondary: '#5856D6', accent: '#007AFF', foreground: '#1D1D1F', background: '#F5F5F7', surface: '#FFFFFF', panel: '#E8E8ED', warning: '#FF9500', error: '#FF3B30', success: '#34C759' },
  { name: 'luna', title: 'Luna', dark: true, primary: '#0054E3', secondary: '#21A121', accent: '#0054E3', foreground: '#FFFFFF', background: '#003399', surface: '#0044AA', panel: '#002D8A', warning: '#FFCC00', error: '#E81123', success: '#21A121' },
  { name: 'commandr', title: 'Commandr', dark: true, primary: '#FFFF55', secondary: '#55FFFF', accent: '#FFFF55', foreground: '#FFFFFF', background: '#0000AA', surface: '#1A1ACC', panel: '#000077', warning: '#FFAA00', error: '#FF5555', success: '#55FF55' },
  { name: 'plan9', title: 'Plan 9', dark: false, primary: '#228844', secondary: '#4488AA', accent: '#228844', foreground: '#111111', background: '#FFFFEA', surface: '#EAFFFF', panel: '#D5E8D0', warning: '#BB8800', error: '#CC2222', success: '#228844' },
  { name: 'motif', title: 'Motif', dark: true, primary: '#CC9966', secondary: '#5F7B8A', accent: '#CC9966', foreground: '#D8D0C8', background: '#3A4A5A', surface: '#455565', panel: '#303F4F', warning: '#CCAA44', error: '#CC5544', success: '#55AA66' },
  { name: 'warp', title: 'Warp', dark: true, primary: '#00BBBB', secondary: '#3333AA', accent: '#00BBBB', foreground: '#D0D0D0', background: '#1A1A4E', surface: '#25255E', panel: '#141442', warning: '#DDAA22', error: '#DD4444', success: '#44BB66' },
  { name: 'geeko', title: 'Geeko', dark: true, primary: '#73BA25', secondary: '#35B9AB', accent: '#73BA25', foreground: '#EEEEEE', background: '#173F0F', surface: '#1E4D15', panel: '#12330B', warning: '#F0A30A', error: '#DD3333', success: '#73BA25' },
  { name: 'minty', title: 'Minty', dark: true, primary: '#8BB158', secondary: '#6DAB76', accent: '#8BB158', foreground: '#E8E8E8', background: '#2B2B2B', surface: '#363636', panel: '#232323', warning: '#E5A50A', error: '#CC3333', success: '#8BB158' },
  { name: 'crimson', title: 'Crimson', dark: true, primary: '#CC0000', secondary: '#A30000', accent: '#EE0000', foreground: '#E0E0E0', background: '#1A0A0A', surface: '#2A1515', panel: '#140808', warning: '#EEA500', error: '#FF4444', success: '#44AA44' },
  { name: 'razzy', title: 'Razzy', dark: true, primary: '#C51A4A', secondary: '#6CC24A', accent: '#C51A4A', foreground: '#EEEEEE', background: '#1E1E2E', surface: '#2A2A3A', panel: '#181828', warning: '#E5A50A', error: '#DD3333', success: '#6CC24A' },
  { name: 'beastie', title: 'Beastie', dark: true, primary: '#AB2B28', secondary: '#5E8AAA', accent: '#AB2B28', foreground: '#D4D4D4', background: '#1C2028', surface: '#262A32', panel: '#161A20', warning: '#CC9933', error: '#DD4444', success: '#55AA66' },
  { name: 'fifty-eight', title: 'Fifty-Eight', dark: true, primary: '#C9A96E', secondary: '#6A6A6A', accent: '#9E1B25', foreground: '#E8C985', background: '#100C08', surface: '#1E1914', panel: '#080605', warning: '#C9A048', error: '#B8252E', success: '#6A9A5A' },
  { name: 'bluesy', title: 'Bluesy', dark: true, primary: '#D4AF37', secondary: '#1E4FA0', accent: '#F0C85A', foreground: '#F5D76E', background: '#081F54', surface: '#0E2E6E', panel: '#04133A', warning: '#E8A838', error: '#DD3344', success: '#48B870' },
  { name: 'goldfinder', title: 'Goldfinder', dark: true, primary: '#E6B800', secondary: '#8A6E20', accent: '#FFD740', foreground: '#E8DFC0', background: '#080705', surface: '#18140A', panel: '#040302', warning: '#E8A838', error: '#CC4040', success: '#5AAA5A' },
  { name: 'goldrunner', title: 'Goldrunner', dark: true, primary: '#C8A93A', secondary: '#C788CE', accent: '#E8C547', foreground: '#EEEECA', background: '#080520', surface: '#1A0F3D', panel: '#120A2E', warning: '#B06400', error: '#D6456A', success: '#5FA82E' },
  { name: 'hercules', title: 'Hercules', dark: true, primary: '#FF9A2E', secondary: '#A85F12', accent: '#FFC470', foreground: '#F5A742', background: '#0B0A09', surface: '#1D1B19', panel: '#12110F', warning: '#FFC470', error: '#FF4A1F', success: '#F5A742' },
  { name: 'hulkula', title: 'Hulkula', dark: true, primary: '#2BA841', secondary: '#BCC4CA', accent: '#4DC962', foreground: '#F0F2EE', background: '#083C14', surface: '#104B1B', panel: '#042608', warning: '#D4A040', error: '#CC2222', success: '#4DC962' },
  { name: 'flughund', title: 'Flughund', dark: true, primary: '#244B85', secondary: '#BCC4CA', accent: '#3D6FB8', foreground: '#F0F2F5', background: '#060810', surface: '#0E1422', panel: '#030509', warning: '#D4A040', error: '#CC3030', success: '#50AA50' },
  { name: 'classic-navy', title: 'Classic Navy', dark: true, primary: '#C0C5CC', secondary: '#1E4585', accent: '#9E3A42', foreground: '#EEF0F5', background: '#0C2B5C', surface: '#143465', panel: '#061A3A', warning: '#D4A040', error: '#B04048', success: '#50AA50' },
  { name: 'brick', title: 'Brick', dark: false, primary: '#8E2A5E', secondary: '#5A4858', accent: '#D63B68', foreground: '#241F28', background: '#D4CEBC', surface: '#E2DCCA', panel: '#B2AC9A', warning: '#C85820', error: '#A0203A', success: '#4A7A3A' },
  { name: 'clipper', title: 'Clipper', dark: false, primary: '#1A4FA0', secondary: '#C61F2C', accent: '#D4222F', foreground: '#1A1A1A', background: '#F6F3E8', surface: '#FCFAF0', panel: '#EBE6D4', warning: '#C88A20', error: '#C61F2C', success: '#2E8B3D' },
  { name: 'synthwave', title: 'Synthwave', dark: true, primary: '#FF2E93', secondary: '#7B2D8E', accent: '#05D9E8', foreground: '#F5E9FF', background: '#1A0B3D', surface: '#261553', panel: '#0E0524', warning: '#FFD319', error: '#FF3860', success: '#39FF14' },
  { name: 'miami', title: 'Miami', dark: true, primary: '#FF6FAB', secondary: '#1FB8BC', accent: '#FFA06A', foreground: '#FFE8E0', background: '#0B2F3F', surface: '#124050', panel: '#051825', warning: '#FFD76B', error: '#E63970', success: '#4ECDA8' },
  { name: 'racing', title: 'Racing', dark: true, primary: '#1A5CC8', secondary: '#C0C6D0', accent: '#E42030', foreground: '#EEF0F5', background: '#14161E', surface: '#1F232E', panel: '#080A10', warning: '#E8A838', error: '#E42030', success: '#3AAA4A' },
  { name: 'metropolis', title: 'Metropolis', dark: true, primary: '#E02030', secondary: '#1A5CC8', accent: '#FFD53B', foreground: '#F0F2F8', background: '#0A2A5E', surface: '#123876', panel: '#051838', warning: '#FFD53B', error: '#C80A18', success: '#3AAA4A' },
  { name: 'spiderized', title: 'Spiderized', dark: true, primary: '#D71920', secondary: '#1F75FE', accent: '#1F75FE', foreground: '#FFFFFF', background: '#0E1A3A', surface: '#1A2C5F', panel: '#070D24', warning: '#FFA830', error: '#C80A18', success: '#4AA85A' },
  { name: 'ascot', title: 'Ascot', dark: true, primary: '#F2C200', secondary: '#C0C5CC', accent: '#F2C200', foreground: '#F5EBD2', background: '#173E2D', surface: '#1F4E3A', panel: '#0E2C1E', warning: '#F2C200', error: '#C81E2A', success: '#2E7D52' },
  { name: 'joker', title: 'Joker', dark: true, primary: '#7B3FB2', secondary: '#2FCC2F', accent: '#FFC72C', foreground: '#F5F0E5', background: '#0E0824', surface: '#1F0F3F', panel: '#2D1758', warning: '#FFC72C', error: '#DC4040', success: '#2FCC2F' },
  { name: 'marley', title: 'Marley', dark: true, primary: '#078930', secondary: '#DA121A', accent: '#FCDD09', foreground: '#F5EFD8', background: '#0C0A06', surface: '#181818', panel: '#050505', warning: '#FCDD09', error: '#DA121A', success: '#078930' },
  { name: 'lenseflare', title: 'Lenseflare', dark: true, primary: '#FF8C42', secondary: '#2BD0E0', accent: '#E5283A', foreground: '#F0E5D2', background: '#0A1226', surface: '#14213D', panel: '#060B18', warning: '#FFB838', error: '#E5283A', success: '#2BD0E0' },
  { name: 'platoon', title: 'Platoon', dark: true, primary: '#9AA04A', secondary: '#6F8A3C', accent: '#C7B06A', foreground: '#E4E0CF', background: '#12130B', surface: '#22241A', panel: '#3A3D22', warning: '#E0B330', error: '#BF3B2A', success: '#6F9A4A' },
  { name: 'corleone', title: 'Corleone', dark: true, primary: '#A88B52', secondary: '#4A4E58', accent: '#9A8147', foreground: '#C3C0B4', background: '#0B0C0E', surface: '#16181C', panel: '#1F2228', warning: '#B89043', error: '#8C2F2F', success: '#5E7355' },
  { name: 'golden-brown', title: 'Golden Brown', dark: true, primary: '#A8843F', secondary: '#6E4E36', accent: '#C29A4E', foreground: '#D5C5A4', background: '#0F0B07', surface: '#1C1611', panel: '#2B2018', warning: '#BE8F39', error: '#9A2B2B', success: '#5F6B42' },
  { name: 'christophorus', title: 'Christophorus', dark: true, primary: '#D4A15A', secondary: '#50698A', accent: '#E0B574', foreground: '#E6E9EE', background: '#102640', surface: '#132D4B', panel: '#1A3A5E', warning: '#E8B45A', error: '#FF6B8B', success: '#8FD16A' },
]

// ---- src/theme.ts ----

// Translates a color scheme into the colors the pane needs - without $ and therefore directly testable.

const STANDARD = 'standard'

type Look = {
  /** Title line. */
  title: string
  /** Header lines of the widgets. */
  accent: string
  /** Body text, undefined means: color of the terminal. */
  text: string | undefined
  ok: string
  warn: string
  bad: string
  /** Area behind the pane, undefined means: background of the terminal. */
  background: string | undefined
  /**
   * Area behind a button. A button takes no color, it draws in the text color
   * of the terminal. On a light scheme that would be light on light, so there it gets
   * the dark text color of the scheme as its ground.
   */
  chip: string | undefined
}

/** The colors of the host: they follow the theme set in Claude Code. */
const HOST_LOOK: Look = {
  title: 'claude',
  accent: 'suggestion',
  text: undefined,
  ok: 'success',
  warn: 'warning',
  bad: 'error',
  background: undefined,
  chip: undefined,
}

const themeNames = (): string[] => [STANDARD, ...PALETTES.map(palette => palette.name)]

/** Finds a scheme by name, ignoring case. */
const findTheme = (name: string): string | undefined => {
  const wanted = name.trim().toLowerCase()

  return themeNames().find(one => one === wanted)
}

const lookFor = (name: string): Look => {
  const palette = PALETTES.find(one => one.name === name)
  if (palette === undefined) return HOST_LOOK

  return {
    title: palette.primary,
    accent: palette.accent,
    text: palette.foreground,
    ok: palette.success,
    warn: palette.warning,
    bad: palette.error,
    background: palette.background,
    chip: palette.dark ? undefined : palette.foreground,
  }
}

// ---- src/start.ts ----

// The start of the mod: bringing the state back and running the timers.

const theme = atom({ plugin: 'turbo-mod', key: 'theme' } as const, STANDARD)
const title = atom({ plugin: 'turbo-mod', key: 'title' } as const, TITLE)
const pulse = atom({ plugin: 'turbo-mod', key: 'pulse' } as const, 0)
const ready = atom({ plugin: 'turbo-mod', key: 'ready' } as const, false)
const editorPath = atom({ plugin: 'turbo-mod', key: 'editorPath' } as const, '')
const ticketUrl = atom({ plugin: 'turbo-mod', key: 'ticketUrl' } as const, '')

const TITLE_FRAMES = 14

const TITLE_FRAME_MS = 70

// One second of rest between two runs
const TITLE_PAUSE_TICKS = Math.round(1000 / TITLE_FRAME_MS)

const FILES_EVERY_MS = 15000

const REPOS_EVERY_MS = 120000

const PULSE_EVERY_MS = 350

const USAGE_EVERY_MS = 60000

// The feed asks a ticket system, so it runs rarely
const FEED_EVERY_MS = 600000

// Once a second while the widget is open, so the time runs like on a watch
const MUSIC_EVERY_MS = 1000

// Folded or without retro-amp only every tenth time, enough to notice it starting
const MUSIC_IDLE_TICKS = 10

/**
 * Looks up the full path of the editor. A new pane inherits the environment of the terminal, where
 * the editor's folder is sometimes missing from PATH even though Claude Code knows it.
 */
async function findEditor($: EngineInterface, hostInfo: HostInfo, editor: string): Promise<string> {
  if (isPath(editor)) {
    const stat = await $.fs.stat(editor).catch(() => undefined)

    return stat !== undefined && stat.kind === 'file' ? editor : ''
  }

  const found = await $.process.run(whereArgv(hostInfo, editor), { timeoutMs: RUN_TIMEOUT_MS }).catch(() => undefined)
  if (found === undefined || found.exitCode !== 0) return ''

  return (found.stdout.split('\n')[0] ?? '').trim()
}

/**
 * Brings the session state back from the store, the options and the environment. Runs again
 * whenever the host has dropped the state, which a /clear does without loading the mod anew.
 */
async function restore($: EngineInterface, options: PluginOptions): Promise<void> {
  // A /clear drops the sample data together with the rest of the state
  memory.isDemo = false
  memory.beforeDemo = undefined
  // Each step may fail on its own, the rest of the start still runs
  const stored = async (key: string): Promise<string> => textOf(await $.store.get(key).catch(() => undefined))
  const language = findLanguage(await stored('lang')) ?? memory.optionLanguage
  await update($, lang, () => language)

  await $.command
    .register({
      name: 'turbo',
      description: textsFor(language).commandDescription,
      argumentHint:
        '[todo <text> | commands | theme <name> | repos [remove] <path> | ticket <url> | feed <command> | lang <de|en> | clear | effect | demo]',
    })
    .catch(() => undefined)

  const os = await $.env.get('OS').catch(() => undefined)
  const wtSession = await $.env.get('WT_SESSION').catch(() => undefined)
  const tmux = await $.env.get('TMUX').catch(() => undefined)
  const kittyWindowId = await $.env.get('KITTY_WINDOW_ID').catch(() => undefined)
  const kittyListenOn = await $.env.get('KITTY_LISTEN_ON').catch(() => undefined)
  const termProgram = await $.env.get('TERM_PROGRAM').catch(() => undefined)
  const uname =
    (os ?? '').toLowerCase() === 'windows_nt'
      ? undefined
      : await $.process
          .run(['uname', '-s'])
          .then(result => result.stdout)
          .catch(() => undefined)
  const detected = detectHost({ os, wtSession, tmux, kittyWindowId, kittyListenOn, termProgram }, uname)
  await update($, host, () => detected)

  const found = await findEditor($, detected, textOf(options.editor) || 'nvim').catch(() => '')
  await update($, editorPath, () => found)

  // What /turbo has set on this machine takes precedence over the options and the environment
  const chosen = findTheme(await stored('theme')) ?? findTheme(textOf(options.theme)) ?? STANDARD
  await update($, theme, () => chosen)
  const kept = await $.store.get('reposRoots').catch(() => undefined)
  const roots = Array.isArray(kept)
    ? kept.filter((one): one is string => typeof one === 'string' && one.length > 0)
    : splitRoots(
        // Before 0.6.0 there was one folder under the key reposRoot
        (await stored('reposRoot')) ||
          textOf(options.reposRoot) ||
          textOf(await $.env.get('TURBO_MOD_REPOS').catch(() => undefined)),
      )
  await update($, repos, now => ({ ...now, roots, isBusy: false, isFetching: false, pulling: '' }))
  const tickets = (await stored('ticketUrl')) || textOf(options.ticketUrl)
  await update($, ticketUrl, () => tickets)
  // An empty command in the store is a choice too: /turbo feed off, even with a feed in the options
  const keptFeed = await $.store.get('feedCommand').catch(() => undefined)
  const feedCommand = typeof keptFeed === 'string' ? keptFeed.trim() : textOf(options.ticketFeed)
  await update($, feed, now => ({ ...NO_FEED, ...now, command: feedCommand, isBusy: false }))
  const home =
    textOf(await $.env.get('USERPROFILE').catch(() => undefined)) ||
    textOf(await $.env.get('HOME').catch(() => undefined))
  const todoPath = (await stored('todoPath')) || (home.length > 0 ? todoPathIn(home) : '')
  const isTracked = todoPath.length > 0 && (await isInRepo($, todoPath).catch(() => false))
  await update($, todo, now => ({
    ...NO_TODO,
    list: now.list ?? [],
    path: todoPath,
    note: isTracked ? 'in-repo' : '',
  }))
  await readTodos($).catch(() => undefined)
  await update($, music, now => ({
    ...NO_MUSIC,
    now: now.now,
    statusPath: home.length > 0 ? statusPathIn(home) : '',
    controlPath: home.length > 0 ? controlPathIn(home) : '',
  }))
  await readMusic($).catch(() => undefined)
  await update($, pick, now => ({ ...now, path: home.length > 0 ? commandsPathIn(home) : '' }))
  await readPicks($).catch(() => undefined)
  // Only ever switches on: a click that came before the end of the start must not be undone
  if ((await stored('accepted')) === 'yes') await update($, accepted, () => true)
  await readUsage($)
  memory.isTitleLooping = (await stored('effect')) !== 'aus'
  await update($, armed, () => '')
  await update($, title, () => TITLE)
  await update($, ready, () => true)
}

/**
 * Runs the title through an effect at intervals: effect, one second of rest, next effect.
 * While the pane is not visible, the loop rests.
 */
function startTitleLoop($: EngineInterface): void {
  let tick = 0
  let seed = 1
  let effect: EffectName = 'decrypt'
  let isVisible = false
  // Writes one frame after the other so that no late frame overtakes an earlier one
  let queue: Promise<unknown> = Promise.resolve()
  const show = (text: string): void => {
    queue = queue.then(() => update($, title, () => text)).catch(() => undefined)
  }

  $.clock.every(TITLE_FRAME_MS, () => {
    const position = tick % (TITLE_FRAMES + TITLE_PAUSE_TICKS)
    tick += 1

    if (position === 0) {
      seed += 1
      // Never the same effect twice in a row
      const others = EFFECTS.filter(one => one !== effect)
      effect = others[Math.floor(Math.random() * others.length)] ?? 'decrypt'
      void isPaneUp($)
        .then(isUp => {
          isVisible = isUp
        })
        .catch(() => undefined)
    }

    if (!memory.isTitleLooping || !isVisible || position > TITLE_FRAMES) return

    show(position === TITLE_FRAMES ? TITLE : effectFrame(effect, TITLE, position, TITLE_FRAMES, seed))
  })
}

/** The timers of the mod. They survive a /clear, so they start once per module load. */
function startTimers($: EngineInterface): void {
  startTitleLoop($)
  // The dots behind a busy label move only while something is being read
  $.clock.every(PULSE_EVERY_MS, () => {
    void (async () => {
      const repoState = await read($, repos)
      const feedState = (await read($, feed)) ?? NO_FEED
      const isWorking = repoState.isBusy || (repoState.pulling ?? '').length > 0 || feedState.isBusy
      if (isWorking) await update($, pulse, now => (now + 1) % 3)
    })().catch(() => undefined)
  })
  $.clock.every(FEED_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).feed ?? true
      // Without the confirmation the timer stays quiet instead of raising a toast every time
      const isConfirmed = (await read($, accepted)) === true
      if (isConfirmed && !isFolded && (await isPaneUp($))) await refreshFeed($)
    })().catch(() => undefined)
  })
  // The host reports after every answer. In between, a look once a minute keeps the reset times fresh.
  $.clock.every(USAGE_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).session ?? false
      if (!isFolded && (await isPaneUp($))) await readUsage($)
    })().catch(() => undefined)
  })
  // A file deleted or changed outside the write tools shows up after a few seconds
  $.clock.every(FILES_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).files ?? false
      if (!isFolded && (await isPaneUp($))) await checkFiles($)
    })().catch(() => undefined)
  })
  let musicTicks = 0
  $.clock.every(MUSIC_EVERY_MS, () => {
    void (async () => {
      musicTicks = (musicTicks + 1) % MUSIC_IDLE_TICKS
      const state = (await read($, music)) ?? NO_MUSIC
      const isFolded = (await read($, collapsed)).music ?? false
      const isWatched = state.now !== undefined && !isFolded
      if ((isWatched || musicTicks === 0) && (await isPaneUp($))) await readMusic($)
    })().catch(() => undefined)
  })
  $.clock.every(REPOS_EVERY_MS, () => {
    void (async () => {
      const isFolded = (await read($, collapsed)).repos ?? false
      if (!isFolded && (await isPaneUp($))) await refreshRepos($)
    })().catch(() => undefined)
  })
}

/**
 * Runs on session.start and, because that does not fire after reloading the mod, resuming a
 * session or a /clear, also on every render and before every command. Does nothing while the
 * state is in place.
 */
async function start($: EngineInterface, options: PluginOptions): Promise<void> {
  if (memory.isRestoring) return
  if (memory.isStarted && (await read($, ready)) === true) return

  memory.isRestoring = true
  try {
    await restore($, options)
    if (!memory.isStarted) {
      memory.isStarted = true
      startTimers($)
    }
  } finally {
    memory.isRestoring = false
  }
}

// ---- src/demo.ts ----

// Invented data for screenshots - without $ and therefore directly testable.
// Nothing here comes from a real machine: the paths, repos and tickets are made up.

const HOME = '/home/sam/projects'
const MINUTE = 60000
const HOUR = 60 * MINUTE

type DemoState = {
  files: FileEntry[]
  repos: ReposState
  feed: FeedState
  usage: UsageState
  todos: TodoItem[]
}

/** Everything the pane shows, filled with made-up content around the moment `now`. */
const demoState = (now: number): DemoState => {
  const file = (no: number, path: string, size: number, minutesAgo: number, isNew: boolean, writes = 1): FileEntry => ({
    path: `${HOME}/${path}`,
    size,
    mtimeMs: now - minutesAgo * MINUTE,
    isNew,
    writes,
    no,
  })
  const repo = (name: string, branch: string, changed: number, untracked: number, ahead: number, behind: number) => ({
    root: HOME,
    dir: `${HOME}/${name}`,
    name,
    branch,
    ahead,
    behind,
    changed,
    untracked,
    isRead: true,
  })
  const ticket = (id: string, summary: string) => ({
    key: id,
    summary,
    url: `https://tickets.example.com/browse/${id}`,
  })

  return {
    files: [
      file(4, 'shop/docs/release-notes.md', 2150, 1, true),
      file(3, 'shop/src/cart/checkout.ts', 12595, 3, false, 3),
      file(2, 'shop/src/cart/checkout.test.ts', 5420, 4, true),
      file(1, 'shop/package.json', 1002, 9, false),
    ],
    repos: {
      roots: [HOME],
      list: [
        repo('shop', 'feature/ABC-123-checkout', 3, 1, 1, 0),
        repo('website', 'main', 0, 0, 0, 2),
        repo('design-system', 'main', 0, 2, 0, 0),
        repo('api', 'main', 0, 0, 0, 0),
        repo('docs', 'main', 0, 0, 0, 0),
        repo('infra', 'main', 0, 0, 0, 0),
      ],
      checkedAt: now,
      isBusy: false,
      isFetching: false,
      pulling: '',
      note: '',
    },
    feed: {
      command: 'demo',
      list: [
        ticket('ABC-131', 'Checkout: total is wrong with two vouchers'),
        ticket('ABC-130', 'Add dark mode to the order history'),
        ticket('ABC-129', 'Search returns nothing for umlauts'),
        ticket('ABC-128', 'Update the payment provider SDK'),
      ],
      since: new Date(now - 24 * HOUR).toISOString().slice(0, 10),
      checkedAt: now,
      isBusy: false,
      note: '',
    },
    todos: [
      { line: 0, text: 'Write the release notes', isDone: false, addedOn: '' },
      { line: 1, text: 'Idea: a dark variant of the logo', isDone: false, addedOn: '' },
      { line: 2, text: 'Tidy up the old branches', isDone: false, addedOn: '' },
      { line: 3, text: 'Update the README screenshots', isDone: true, addedOn: '' },
    ],
    usage: {
      measuredAt: now,
      tokens: 42000,
      window: 200000,
      limits: [
        { kind: 'five_hour', percentUsed: 48, resetsAt: new Date(now + 2 * HOUR + 20 * MINUTE).toISOString() },
        { kind: 'seven_day', percentUsed: 10, resetsAt: new Date(now + 6 * 24 * HOUR).toISOString() },
      ],
      usd: 1.37,
    },
  }
}

// ---- src/actions/demo.ts ----

// Sample data for screenshots.

/**
 * Shows or hides sample data. What the pane showed before is kept and comes back, the
 * figures of the session are read again right away.
 */
async function toggleDemo($: EngineInterface): Promise<boolean> {
  if (memory.isDemo) {
    memory.isDemo = false
    const kept = memory.beforeDemo
    memory.beforeDemo = undefined
    if (kept !== undefined) {
      await update($, files, () => kept.files)
      await update($, repos, () => kept.repos)
      await update($, feed, () => kept.feed)
      await update($, usage, () => kept.usage)
      await update($, todo, () => kept.todo)
      await update($, collapsed, () => kept.collapsed)
    }
    await readUsage($)

    return false
  }

  const sample = demoState(await $.clock.now())
  memory.beforeDemo = {
    usage: (await read($, usage)) ?? NO_USAGE,
    todo: (await read($, todo)) ?? NO_TODO,
    collapsed: await read($, collapsed),
    files: await read($, files),
    feed: (await read($, feed)) ?? NO_FEED,
    repos: await read($, repos),
  }
  memory.isDemo = true
  await update($, files, () => sample.files)
  await update($, repos, () => sample.repos)
  await update($, feed, () => sample.feed)
  await update($, usage, () => sample.usage)
  await update($, todo, now => ({ ...NO_TODO, path: now.path, list: sample.todos, checkedAt: sample.usage.measuredAt }))
  // Everything open, so one screenshot shows every widget
  await update($, collapsed, () => ({
    files: false,
    terminal: false,
    repos: false,
    feed: false,
    todo: false,
    session: false,
  }))

  return true
}

// ---- src/actions/look.ts ----

// Color scheme and language.

/** Switches to the next or previous color scheme and remembers it for this machine. */
async function stepTheme($: EngineInterface, step: number): Promise<void> {
  const names = themeNames()
  const current = Math.max(0, names.indexOf(await read($, theme)))
  const next = names[(current + step + names.length) % names.length] ?? STANDARD
  await update($, theme, () => next)
  await $.store.set('theme', next)
}

/** Changes the language and remembers it for this machine. */
async function setLanguage($: EngineInterface, language: Lang): Promise<void> {
  await update($, lang, () => language)
  await $.store.set('lang', language)
}

/** Switches to the next language. */
async function stepLanguage($: EngineInterface): Promise<void> {
  const current = Math.max(0, LANGUAGES.indexOf(await languageNow($)))
  await setLanguage($, LANGUAGES[(current + 1) % LANGUAGES.length] ?? 'en')
}

// ---- src/turbo.ts ----

// The command /turbo.

// Share of the terminal width the pane gets (Claude 80 %, pane 20 %)
const SHARE = 0.2

const MIN_COLUMNS = 30

const wantedColumns = (terminalColumns: number): number => Math.max(MIN_COLUMNS, Math.round(terminalColumns * SHARE))

/** Answers one call of /turbo. Without words it shows or hides the pane. */
async function runTurbo(
  $: EngineInterface,
  e: { args: string; presentation: { columns: number } },
  options: PluginOptions,
): Promise<{ text: string }> {
  await start($, options)
  const t = textsFor(await languageNow($))
  const args = e.args.trim()
  const verb = (args.split(/\s+/)[0] ?? '').toLowerCase()
  const argument = args.slice(verb.length).trim()

  if (verb === '') {
    if (await isPaneUp($)) {
      await $.ui.close({ id: PANE })

      return { text: t.hidden }
    }

    await $.ui.open({ id: PANE, title: PANE_TITLE, columns: wantedColumns(e.presentation.columns) })

    return { text: t.shown(VERSION) }
  }

  if (verb === 'befehle' || verb === 'commands') {
    const opened = await openCommandDialog($)

    return { text: opened.isPlaced ? t.pickOpened(opened.count) : t.pickNotPlaced(opened.reason) }
  }

  if (verb === 'demo') {
    return { text: (await toggleDemo($)) ? t.demoOn : t.demoOff }
  }

  if (verb === 'leeren' || verb === 'clear') {
    await update($, files, () => [])

    return { text: t.cleared }
  }

  if (verb === 'effekt' || verb === 'effect') {
    memory.isTitleLooping = !memory.isTitleLooping
    await $.store.set('effect', memory.isTitleLooping ? 'an' : 'aus')
    await update($, title, () => TITLE)

    return { text: memory.isTitleLooping ? t.effectOn : t.effectOff }
  }

  if (verb === 'theme' || verb === 'farben' || verb === 'colors') {
    if (argument.length === 0) return { text: t.themeList(themeNames().join(', ')) }

    const found = findTheme(argument)
    if (found === undefined) return { text: t.themeUnknown(argument) }

    await update($, theme, () => found)
    await $.store.set('theme', found)

    return { text: t.themeSet(found) }
  }

  if (verb === 'sprache' || verb === 'lang' || verb === 'language') {
    const found = findLanguage(argument)
    if (found === undefined) return { text: t.languageUnknown(argument) }

    await setLanguage($, found)

    return { text: textsFor(found).languageSet }
  }

  if (verb === 'feed') {
    if (argument.length === 0) {
      const now = ((await read($, feed)) ?? NO_FEED).command

      return { text: now.length > 0 ? t.feedSet(now) : t.feedNone }
    }

    if (memory.isDemo) return { text: t.demoOn }

    if (argument === 'aus' || argument === 'off') {
      await setFeed($, '')

      return { text: t.feedOff }
    }

    await setFeed($, argument)
    const after = (await read($, feed)) ?? NO_FEED
    const note = t.feedNotes[after.note] ?? after.note

    return { text: note.length > 0 ? note : t.feedSet(argument) }
  }

  if (verb === 'ticket') {
    if (argument.length === 0) {
      const now = await read($, ticketUrl)

      return { text: now.length > 0 ? t.ticketSet(now) : t.ticketNone }
    }

    await update($, ticketUrl, () => argument)
    await $.store.set('ticketUrl', argument)

    return { text: t.ticketSet(argument) }
  }

  if (verb === 'todo') {
    const state = (await read($, todo)) ?? NO_TODO
    const file = /^(datei|file)(?:\s+(.+))?$/i.exec(argument)
    if (file !== null) {
      const path = (file[2] ?? '').trim()
      if (path.length === 0) return { text: t.todoFile(state.path) }
      if (memory.isDemo) return { text: t.demoOn }

      return { text: (await setTodoPath($, path)) ? t.todoFileSet(path) : t.todoInRepo(path) }
    }

    if (memory.isDemo) return { text: t.demoOn }
    if (state.note === 'in-repo') return { text: t.todoInRepo(state.path) }
    // Only the bare word counts, a task that starts with it is still a task
    if (/^(kopieren|copy)$/i.test(argument)) return { text: await copyTodos($) }
    if (/^export$/i.test(argument)) return { text: await exportTodos($) }

    await update($, collapsed, now => ({ ...now, todo: false }))
    if (argument.length === 0) {
      await readTodos($)
      const list = ((await read($, todo)) ?? NO_TODO).list

      return { text: t.todoCount(list.filter(one => !one.isDone).length) }
    }

    const day = dayStamp(await $.clock.now())

    return {
      text: (await writeTodos($, content => addTodo(content, argument, day))) ? t.todoAdded(argument) : t.todoFailed,
    }
  }

  if (verb === 'repos') {
    // The sample folder is not real, nothing of it may be kept
    if (memory.isDemo) return { text: t.demoOn }

    const roots = rootsOf(await read($, repos))
    const removal = /^(remove|entfernen)\s+(.+)$/i.exec(argument)
    if (removal !== null) {
      const root = (removal[2] ?? '').trim()
      if (!roots.includes(root)) return { text: t.rootUnknown(root) }

      await setReposRoots(
        $,
        roots.filter(one => one !== root),
      )

      return { text: t.rootRemoved(root) }
    }

    if (argument.length === 0 && roots.length === 0) return { text: t.rootMissing }

    if (argument.length > 0) await addReposRoot($, argument)
    else await refreshRepos($)
    const after = await read($, repos)
    const dirty = after.list.filter(one => !isClean(one)).length

    return { text: t.notes[after.note] ?? t.reposResult(after.list.length, rootsOf(after).join(', '), dirty) }
  }

  return { text: t.help }
}

// ---- src/widgets/dialog.tsx ----

// The dialog to tick quick commands.

// Lines of the dialog that are no command: the count, the filter, the paging and the close button
const PICK_FRAME_ROWS = 5

// They have buttons of their own in the Claude widget, /turbo is this mod itself
const PICK_HIDDEN = ['compact', 'clear', 'turbo']

/** Draws the dialog: a filter, one page of commands and the paging. */
async function drawDialog($: EngineInterface, e: RenderInput<'Pane'>) {
  const elements = $.ui.resolve(e)
  const { Box, Text, Button } = elements
  const Input = 'Input' in elements ? elements.Input : undefined
  const state = await read($, pick)
  const t = textsFor(await languageNow($))
  // The height of the pane body, in tests the value is missing
  const rows = e.props.scroll?.bodyRows ?? e.viewport?.rows ?? 30
  const room = Math.max(3, rows - PICK_FRAME_ROWS)
  const sorted = filterCommands(sortCommands(state.commands, state.picked, PICK_HIDDEN), state.filter)
  const pages = Math.max(1, Math.ceil(sorted.length / room))
  const page = Math.min(state.page, pages - 1)
  const shown = sorted.slice(page * room, (page + 1) * room)
  const turn = (to: number) => update($, pick, now => ({ ...now, page: to }))

  return (
    <Box flexDirection="column">
      <Text dimColor wrap="truncate-end">
        {t.pickSummary(sorted.length, state.picked.length)}
      </Text>
      {Input !== undefined && (
        <Input
          key="pick:filter"
          placeholder={t.pickFilter}
          value={state.filter}
          submitLabel={t.pickFilterSubmit}
          onInput={value => update($, pick, now => ({ ...now, filter: value, page: 0 }))}
          onSubmit={value => update($, pick, now => ({ ...now, filter: value, page: 0 }))}
        />
      )}
      {shown.map(command => {
        const isPicked = state.picked.includes(command.name)

        return (
          <Box flexDirection="row" columnGap={1}>
            <Box flexShrink={0}>
              <Button key={`pick:${command.name}`} plain onPress={() => togglePick($, command.name)}>
                {isPicked ? '[x]' : '[ ]'}
              </Button>
            </Box>
            <Box flexShrink={0} width={5}>
              <Text dimColor>{command.count > 0 ? `${command.count}×` : ''}</Text>
            </Box>
            <Text wrap="truncate-end">{`/${command.name}  ${command.description}`}</Text>
          </Box>
        )
      })}
      <Box flexDirection="row" columnGap={2}>
        {page > 0 && (
          <Button key="pick:back" plain onPress={() => turn(page - 1)}>
            {t.pickBack}
          </Button>
        )}
        {pages > 1 && <Text dimColor>{t.pickPage(page + 1, pages)}</Text>}
        {page < pages - 1 && (
          <Button key="pick:next" plain onPress={() => turn(page + 1)}>
            {t.pickNext}
          </Button>
        )}
        <Button key="pick:close" plain dimColor onPress={() => $.ui.close({ id: PICK_PANE })}>
          {t.pickClose}
        </Button>
      </Box>
    </Box>
  )
}

// ---- src/widgets/commands.tsx ----

// Widget: the ticked quick commands.

function commandsWidget($: EngineInterface, view: View) {
  const { Box, t, pickState, hasPicks, isCommandsFolded, press, head, rule } = view

  return [
    hasPicks && rule,
    hasPicks && head('commands', t.commands, ''),
    hasPicks && !isCommandsFolded && (
      <Box flexDirection="column" marginLeft={2}>
        <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
          {pickState.picked.map(name => press(`quick:${name}`, `/${name}`, () => runQuickCommand($, name)))}
          {press('quick:pick', t.commandsPick, () => openCommandDialog($), true)}
        </Box>
      </Box>
    ),
  ]
}

// ---- src/widgets/feed.tsx ----

// Widget: new tickets.

function feedWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    Link,
    look,
    language,
    t,
    feedState,
    ink,
    working,
    isFeedOn,
    isFeedFolded,
    shownTickets,
    feedNote,
    press,
    head,
    rule,
  } = view

  return [
    isFeedOn && rule,
    isFeedOn &&
      head(
        'feed',
        t.feed,
        feedState.checkedAt > 0 && feedNote.length === 0
          ? t.feedCount(feedState.list.length, formatDay(feedState.since, language))
          : '',
      ),
    isFeedOn && !isFeedFolded && (
      <Box flexDirection="column" marginLeft={2}>
        {feedNote.length > 0 && (
          <Text color={look.warn} wrap="wrap">
            {feedNote}
          </Text>
        )}
        {feedNote.length === 0 && feedState.checkedAt > 0 && feedState.list.length === 0 && (
          <Text color={look.ok}>{t.feedEmpty}</Text>
        )}
        {shownTickets.map(ticket => (
          <Text wrap="truncate-end" {...ink}>
            {ticket.url.length > 0 ? <Link href={ticket.url}>{ticket.key}</Link> : <Text bold>{ticket.key}</Text>}
            <Text dimColor>{` ${ticket.summary}`}</Text>
          </Text>
        ))}
        {feedState.list.length > shownTickets.length && (
          <Text dimColor {...ink}>
            {t.more(feedState.list.length - shownTickets.length)}
          </Text>
        )}
        <Box flexDirection="row" gap={2}>
          {press('feed:refresh', feedState.isBusy ? working(t.reading) : t.reread, () => refreshFeed($), true)}
          <Text dimColor {...ink}>
            {feedState.checkedAt > 0 ? formatClock(feedState.checkedAt) : ''}
          </Text>
        </Box>
      </Box>
    ),
  ]
}

// ---- src/widgets/files.tsx ----

// Widget: the files Claude wrote.

function filesWidget($: EngineInterface, view: View) {
  const {
    editorName,
    Box,
    Text,
    Link,
    list,
    hostInfo,
    look,
    language,
    t,
    editor,
    columns,
    ink,
    isFolded,
    total,
    fileRoom,
    pageCount,
    page,
    shownFiles,
    numberWidth,
    press,
    head,
    rule,
  } = view

  return [
    rule,
    head('files', t.files, list.length > 0 ? `${t.fileCount(list.length)} · ${formatSize(total, language)}` : ''),
    !isFolded('files') && list.length === 0 && (
      <Box marginLeft={2}>
        <Text dimColor wrap="wrap" {...ink}>
          {t.nothingWritten}
        </Text>
      </Box>
    ),
    !isFolded('files') &&
      shownFiles.map(file => {
        const { dir, name } = splitPath(file.path)
        // The number is right-aligned, the lines below are indented by its width
        const number = `${String(file.no).padStart(numberWidth)} `
        const indent = ' '.repeat(number.length + 2)
        const isGone = file.isGone === true

        return (
          <Box flexDirection="column">
            <Text wrap="truncate-middle" {...ink}>
              <Text dimColor>{number}</Text>
              <Text color={isGone ? look.bad : file.isNew ? look.ok : look.warn}>
                {isGone ? '- ' : file.isNew ? '+ ' : '~ '}
              </Text>
              {isGone ? (
                <Text bold strikethrough>
                  {name}
                </Text>
              ) : (
                <Link href={fileHref(file.path)}>
                  <Text bold>{name}</Text>
                </Link>
              )}
            </Text>
            <Text dimColor wrap="truncate-start" {...ink}>
              {indent}
              <Link href={fileHref(dir)}>{shortenDir(dir, columns - indent.length)}</Link>
            </Text>
            <Text dimColor wrap="truncate-end" {...ink}>
              {indent}
              {isGone ? t.gone : `${formatSize(file.size, language)} · ${formatStamp(file.mtimeMs, language)}`}
              {file.writes > 1 ? ` · ${file.writes}x` : ''}
            </Text>
            <Box flexDirection="row" flexWrap="wrap" columnGap={1} marginLeft={indent.length}>
              {!isGone &&
                hostInfo.terminal !== 'none' &&
                editor.length > 0 &&
                press(
                  `edit:${file.path}`,
                  editorName,
                  async () => {
                    const argv = openEditorArgv(hostInfo, editor, file.path, await $.session.cwd())
                    if (argv !== undefined) await run($, argv, editorName)
                  },
                  true,
                )}
              {!isGone &&
                press(`open:${file.path}`, t.open, () => run($, openDefaultArgv(hostInfo, file.path), t.open), true)}
              {press(
                `copy-path:${file.path}`,
                t.copyPath,
                async () => {
                  if (await runHost($, copyTextArgv(hostInfo, file.path), t.copyPath)) $.ui.toast(t.copied(t.copyPath))
                },
                true,
              )}
              {!isGone &&
                press(
                  `copy-content:${file.path}`,
                  t.copyContent,
                  async () => {
                    if (await runHost($, copyFileArgv(hostInfo, file.path), t.copyContent)) $.ui.toast(t.copied(name))
                  },
                  true,
                )}
            </Box>
          </Box>
        )
      }),
    !isFolded('files') && pageCount > 1 && (
      <Box flexDirection="row" columnGap={1} marginLeft={2}>
        {press('files:prev', '◂', () => update($, filePage, () => (page + pageCount - 1) % pageCount))}
        <Text dimColor {...ink}>
          {t.range(page * fileRoom + 1, page * fileRoom + shownFiles.length, list.length)}
        </Text>
        {press('files:next', '▸', () => update($, filePage, () => (page + 1) % pageCount))}
      </Box>
    ),
    !isFolded('files') && list.length > 0 && (
      <Box flexDirection="row" marginLeft={2}>
        {press(
          'leeren',
          t.clearList,
          async () => {
            await update($, files, () => [])
            await update($, filePage, () => 0)
          },
          true,
        )}
      </Box>
    ),
  ]
}

// ---- src/widgets/header.tsx ----

// Title, color scheme, language and the notice of the first start.

function headerWidget($: EngineInterface, view: View) {
  const { Box, Text, Link, themeName, look, heading, isConfirmed, language, t, ink, press } = view

  return [
    <Text wrap="truncate-end">
      <Text bold color={look.title}>
        {heading}
      </Text>
      <Text dimColor {...ink}>
        {` v${VERSION} · `}
        <Link href={AUTHOR_URL}>{AUTHOR}</Link>
        {TAGLINE}
      </Text>
    </Text>,
    <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
      <Text bold color={look.accent}>
        {t.colors}
      </Text>
      {press('theme:prev', '◂', () => stepTheme($, -1))}
      <Text {...ink}>{themeName}</Text>
      {press('theme:next', '▸', () => stepTheme($, 1))}
      <Text dimColor {...ink}>
        ·
      </Text>
      {press('lang:next', language.toUpperCase(), () => stepLanguage($))}
      <Text dimColor {...ink}>
        ·
      </Text>
      <Text {...ink}>
        <Link href={REPO_URL}>GitHub</Link>
      </Text>
    </Box>,
    !isConfirmed && (
      <Box flexDirection="column">
        <Text> </Text>
        <Box flexDirection="column" borderStyle="round" borderColor={look.warn} paddingX={1}>
          <Text bold color={look.warn}>
            {t.noticeTitle}
          </Text>
          <Text wrap="wrap" {...ink}>
            {t.notice}
          </Text>
          <Box flexDirection="row">
            {press('notice:accept', t.accept, async () => {
              await update($, accepted, () => true)
              await $.store.set('accepted', 'yes')
            })}
          </Box>
        </Box>
      </Box>
    ),
  ]
}

// ---- src/widgets/music.tsx ----

// Widget: what retro-amp plays.

function musicWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    look,
    t,
    musicState,
    columns,
    ink,
    playing,
    isMusicFolded,
    isMusicLive,
    hasTrack,
    press,
    head,
    rule,
  } = view

  // The elapsed time as a bar with the figures behind it, like the display of a sports watch
  const musicClock = (now: NonNullable<MusicState['now']>) => {
    const position = positionAt(now, musicState.checkedAt)
    const suffix =
      now.durationSeconds > 0
        ? ` ${formatPlayTime(position)} / ${formatPlayTime(now.durationSeconds)}`
        : ` ${formatPlayTime(position)}`
    const width = Math.max(4, columns - 3 - suffix.length)
    const filled = now.durationSeconds > 0 ? barCells((position / now.durationSeconds) * 100, width) : 0

    return (
      <Text wrap="truncate-end" {...ink}>
        <Text color={look.accent}>{'█'.repeat(filled)}</Text>
        <Text dimColor>{'█'.repeat(width - filled)}</Text>
        {suffix}
      </Text>
    )
  }

  return [
    playing !== undefined && rule,
    playing !== undefined && head('music', t.music, isMusicLive ? (t.musicStates[playing.state] ?? '') : t.musicLast),
    playing !== undefined && !isMusicFolded && (
      <Box flexDirection="column" marginLeft={2}>
        {isMusicLive && hasTrack ? (
          <Text bold wrap="truncate-end" {...ink}>
            {trackName(playing)}
          </Text>
        ) : (
          <Text dimColor wrap="truncate-end" {...ink}>
            {hasTrack ? trackName(playing) : t.musicNoTrack}
          </Text>
        )}
        {isMusicLive && hasTrack && musicClock(playing)}
        {isMusicLive && (
          <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
            {playing.commands.includes('previous') && press('music:previous', '[◂◂]', () => sendMusic($, 'previous'))}
            {playing.commands.includes('play_pause') &&
              press('music:play_pause', playing.state === 'playing' ? '[❚❚]' : '[▶]', () => sendMusic($, 'play_pause'))}
            {playing.commands.includes('next') && press('music:next', '[▸▸]', () => sendMusic($, 'next'))}
            {playing.commands.includes('stop') &&
              playing.state !== 'stopped' &&
              press('music:stop', '[■]', () => sendMusic($, 'stop'), true)}
          </Box>
        )}
      </Box>
    ),
  ]
}

// ---- src/widgets/repos.tsx ----

// Widget: the state of the git repos.

const repoPage = atom({ plugin: 'turbo-mod', key: 'repoPage' } as const, 0)

function reposWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    Link,
    repoState,
    hostInfo,
    look,
    armedKey,
    t,
    ticketPattern,
    columns,
    ink,
    isFolded,
    dirty,
    note,
    repoRoom,
    repoPageCount,
    shownRepoPage,
    roots,
    pulling,
    dots,
    working,
    shownRepos,
    press,
    head,
    rule,
  } = view

  // A ticket key in the branch name becomes a link once a ticket address is set
  const branchText = (branch: string) => {
    const ticket = ticketPattern.length > 0 ? ticketOf(branch) : undefined
    if (ticket === undefined) {
      return (
        <Text dimColor wrap="truncate-end" {...ink}>
          {branch}
        </Text>
      )
    }

    const at = branch.indexOf(ticket)

    return (
      <Text dimColor wrap="truncate-end" {...ink}>
        {branch.slice(0, at)}
        <Link href={ticketHref(ticketPattern, ticket)}>{ticket}</Link>
        {branch.slice(at + ticket.length)}
      </Text>
    )
  }

  return [
    rule,
    head('repos', t.repos, repoState.list.length > 0 ? t.reposCount(dirty.length, repoState.list.length) : ''),
    !isFolded('repos') && roots.length === 0 && (
      <Box flexDirection="column" alignItems="flex-start" marginLeft={2}>
        <Text dimColor wrap="wrap" {...ink}>
          {t.noFolder}
        </Text>
        {press('repos:pick', t.pickFolder, () => pickReposRoot($))}
      </Box>
    ),
    !isFolded('repos') && note.length > 0 && (
      <Text color={look.warn} wrap="wrap">
        {'  '}
        {note}
      </Text>
    ),
    !isFolded('repos') &&
      roots.map(root => {
        const here = shownRepos.filter(repo => (repo.root ?? root) === root)
        if (here.length === 0) return null

        return (
          <Box flexDirection="column">
            {roots.length > 1 && (
              <Text dimColor wrap="truncate-start" {...ink}>
                {'  '}
                {shortenDir(root, columns - 2)}
              </Text>
            )}
            {here.map(repo => (
              <Box flexDirection="row" gap={1}>
                <Box flexShrink={0}>
                  <Text {...ink}>
                    <Text color={!repo.isRead || repo.behind > 0 ? look.bad : look.warn}>{'  ● '}</Text>
                    <Text bold>{repo.name}</Text>
                    <Text color={look.warn}>{` ${repo.isRead ? repoCounts(repo) : t.unreadable}`}</Text>
                  </Text>
                </Box>
                {/* The button stands before the branch: a long branch name is cut, the button never is */}
                {repo.isRead && (repo.dir ?? '').length > 0 && (
                  <Box flexShrink={0}>
                    {press(`pull:${repo.dir}`, pulling === repo.dir ? dots : t.pull, () => pullRepo($, repo))}
                  </Box>
                )}
                {hostInfo.terminal !== 'none' && (repo.dir ?? '').length > 0 && (
                  <Box flexShrink={0}>
                    {press(`shell:${repo.dir}`, '>_', async () => {
                      const split = terminalActions(hostInfo, repo.dir).find(one => one.key === 'split-right')
                      if (split !== undefined) await run($, split.argv, repo.name)
                    })}
                  </Box>
                )}
                <Box flexShrink={1}>{branchText(repo.branch)}</Box>
              </Box>
            ))}
          </Box>
        )
      }),
    !isFolded('repos') && repoPageCount > 1 && (
      <Box flexDirection="row" columnGap={1} marginLeft={2}>
        {press('repos:prev', '◂', () => update($, repoPage, () => (shownRepoPage + repoPageCount - 1) % repoPageCount))}
        <Text dimColor {...ink}>
          {t.range(shownRepoPage * repoRoom + 1, shownRepoPage * repoRoom + shownRepos.length, dirty.length)}
        </Text>
        {press('repos:next', '▸', () => update($, repoPage, () => (shownRepoPage + 1) % repoPageCount))}
      </Box>
    ),
    !isFolded('repos') && repoState.list.length > 0 && dirty.length === 0 && (
      <Text color={look.ok}>
        {'  '}
        {t.allClean}
      </Text>
    ),
    !isFolded('repos') && roots.length > 0 && (
      <Box flexDirection="column" marginLeft={2}>
        {roots.map(root => (
          <Box flexDirection="row" gap={1}>
            {press(
              `repos:remove:${root}`,
              '×',
              async () =>
                setReposRoots(
                  $,
                  rootsOf(await read($, repos)).filter(one => one !== root),
                ),
              true,
            )}
            <Text dimColor wrap="truncate-start" {...ink}>
              {shortenDir(root, columns - 6)}
            </Text>
          </Box>
        ))}
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {press(
            'repos:refresh',
            repoState.isBusy && !repoState.isFetching ? working(t.reading) : t.reread,
            () => refreshRepos($),
            true,
          )}
          {press('repos:fetch', repoState.isFetching ? working(t.fetching) : t.fetchAll, () => fetchAllRepos($), true)}
          {/* Pulling changes the working trees of many repos at once, so it needs a second press */}
          {press(
            'repos:sync',
            memory.isSyncingAll ? working(t.syncing) : armedKey === 'repos:sync' ? t.confirmRun : t.syncAll,
            async () => {
              if (await isSecondPress($, 'repos:sync')) await syncAllRepos($)
            },
            true,
          )}
          {press('repos:pick', t.addFolder, () => pickReposRoot($), true)}
          <Text dimColor {...ink}>
            {repoState.checkedAt > 0 ? formatClock(repoState.checkedAt) : ''}
          </Text>
        </Box>
      </Box>
    ),
  ]
}

// ---- src/widgets/session.tsx ----

// Widget: limits, context and cost of the session.

function sessionWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    look,
    armedKey,
    language,
    t,
    usageState,
    contextPercent,
    columns,
    ink,
    isFolded,
    hasPicks,
    press,
    head,
    rule,
  } = view

  // Green while there is room, then the warning and the error color of the scheme
  const gauge = (percent: number) => (percent >= 95 ? look.bad : percent >= 80 ? look.warn : look.ok)

  // A bar as /usage draws it: the used share in color, the rest dimmed, the figure behind it
  const meter = (label: string, percent: number, footer: string) => {
    // The figure has a fixed width so that all bars end in the same column
    const suffix = `${String(Math.round(percent)).padStart(4)} %`
    const width = Math.max(6, columns - 4 - suffix.length)
    const filled = barCells(percent, width)

    return (
      <Box flexDirection="column">
        <Text bold wrap="truncate-end" {...ink}>
          {label}
        </Text>
        <Text wrap="truncate-end" {...ink}>
          <Text color={gauge(percent)}>{'█'.repeat(filled)}</Text>
          <Text dimColor>{'█'.repeat(width - filled)}</Text>
          {suffix}
        </Text>
        {footer.length > 0 && (
          <Text dimColor wrap="truncate-end" {...ink}>
            {footer}
          </Text>
        )}
      </Box>
    )
  }

  return [
    rule,
    head('session', t.session, '', CLAUDE_SHEET),
    !isFolded('session') && (
      <Box flexDirection="column" marginLeft={2}>
        {usageState.measuredAt === 0 && (
          <Text dimColor wrap="wrap" {...ink}>
            {t.noReading}
          </Text>
        )}
        {usageState.limits.map(limit =>
          meter(
            t.limits[limit.kind] ?? limit.kind,
            limit.percentUsed,
            formatReset(limit.resetsAt, usageState.measuredAt, language).replace(/^(?=.)/, `${t.resets} `),
          ),
        )}
        {usageState.measuredAt > 0 &&
          meter(
            t.context,
            contextPercent,
            `${formatContextSize(usageState.tokens)} ${t.of} ${formatContextSize(usageState.window)}${
              usageState.usd >= 0 ? ` · ${t.cost} ${formatUsd(usageState.usd, language)}` : ''
            }`,
          )}
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {press('session:refresh', t.reread, () => readUsage($), true)}
          <Text dimColor {...ink}>
            {usageState.measuredAt > 0 ? formatClock(usageState.measuredAt) : ''}
          </Text>
          {/* Both change the conversation for good, so each needs a second press */}
          {press('session:compact', armedKey === 'session:compact' ? t.confirmRun : '/compact', async () => {
            if (await isSecondPress($, 'session:compact')) await compactSession($)
          })}
          {press('session:clear', armedKey === 'session:clear' ? t.confirmRun : '/clear', async () => {
            if (await isSecondPress($, 'session:clear')) await clearSession($)
          })}
          {!hasPicks && press('session:commands', t.commands, () => openCommandDialog($), true)}
        </Box>
      </Box>
    ),
  ]
}

// ---- src/widgets/terminal.tsx ----

// Widget: splitting and closing panes of the terminal.

// The three splits share one row, each as an arrow in the direction the new pane opens
const SPLIT_SYMBOLS: Record<string, string> = {
  'split-left': '[←]',
  'split-right': '[→]',
  'split-down': '[↓]',
}

function terminalWidget($: EngineInterface, view: View) {
  const { Box, Text, hostInfo, armedKey, t, ink, isFolded, actions, press, head, rule } = view

  const splits = actions.filter(action => action.key in SPLIT_SYMBOLS)
  const others = actions.filter(action => !(action.key in SPLIT_SYMBOLS))
  const termButton = (action: (typeof actions)[number]) =>
    press(
      `term:${action.key}`,
      armedKey === action.key && action.needsConfirm === true
        ? t.confirmClose
        : (SPLIT_SYMBOLS[action.key] ?? t.actions[action.key] ?? action.key),
      async () => {
        // A command that closes something needs two presses within a few seconds
        if (action.needsConfirm === true && (await read($, armed)) !== action.key) {
          await update($, armed, () => action.key)
          $.clock.after(ARMED_MS, () => {
            void update($, armed, now => (now === action.key ? '' : now))
          })

          return
        }

        await update($, armed, () => '')
        const cwd = await $.session.cwd()
        const now = terminalActions(hostInfo, cwd).find(one => one.key === action.key)
        if (now !== undefined) await run($, now.argv, t.actions[now.key] ?? now.key)
      },
    )

  return [
    rule,
    head(
      'terminal',
      t.terminal,
      hostInfo.terminal === 'wt' ? 'Windows Terminal' : hostInfo.terminal === 'none' ? '' : hostInfo.terminal,
      hostInfo.terminal === 'wt' ? CHEAT_SHEET : '',
    ),
    !isFolded('terminal') && actions.length === 0 && (
      <Box marginLeft={2}>
        <Text dimColor wrap="wrap" {...ink}>
          {t.terminalHints[hostInfo.hint ?? ''] ?? t.noTerminal}
        </Text>
      </Box>
    ),
    !isFolded('terminal') && actions.length > 0 && (
      <Box flexDirection="column" alignItems="flex-start" marginLeft={2}>
        <Box flexDirection="row" gap={1}>
          <Text {...ink}>Split</Text>
          {splits.map(termButton)}
        </Box>
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {others.map(termButton)}
        </Box>
      </Box>
    ),
  ]
}

// ---- src/widgets/todo.tsx ----

// Widget: the TODO list.

function todoWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    Button,
    Input,
    look,
    armedKey,
    t,
    todoState,
    columns,
    ink,
    chip,
    isTodoFolded,
    sortedTodos,
    shownTodos,
    openTodos,
    doneTodos,
    todoNote,
    press,
    head,
    rule,
  } = view

  return [
    rule,
    head('todo', t.todo, todoNote.length > 0 ? '' : t.todoOpen(openTodos)),
    !isTodoFolded && (
      <Box flexDirection="column" marginLeft={2}>
        {todoNote.length > 0 && (
          <Text color={look.warn} wrap="wrap">
            {todoNote}
          </Text>
        )}
        {todoNote.length === 0 && todoState.list.length === 0 && todoState.editing === -2 && (
          <Text dimColor {...ink}>
            {t.todoEmpty}
          </Text>
        )}
        {shownTodos.map(item =>
          todoState.editing === item.line && Input !== undefined ? (
            <Input
              key={TODO_INPUT}
              value={item.text}
              submitLabel={t.todoSave}
              autoFocus
              onSubmit={value => saveTodo($, item, value)}
            />
          ) : (
            <Box flexDirection="row" columnGap={1}>
              <Box flexShrink={0} flexDirection="row" columnGap={1}>
                {press(`todo:done:${item.line}`, item.isDone ? '[x]' : '[ ]', () =>
                  writeTodos($, content => changeTodo(content, item, now => ({ ...now, isDone: !now.isDone }))),
                )}
                {press(
                  `todo:remove:${item.line}`,
                  armedKey === `todo:remove:${item.line}` ? t.confirmRun : '✕',
                  async () => {
                    if (await isSecondPress($, `todo:remove:${item.line}`)) {
                      await writeTodos($, content => changeTodo(content, item, () => undefined))
                    }
                  },
                  true,
                )}
              </Box>
              <Box flexShrink={1}>
                {item.isDone ? (
                  <Text dimColor strikethrough wrap="truncate-end">
                    {item.text}
                  </Text>
                ) : (
                  // The text is a button, so it can be pressed: twice in a row opens the field
                  <Box {...chip}>
                    <Button
                      key={`todo:text:${item.line}`}
                      plain
                      onPress={async () => {
                        if (await isDoublePress($, `todo:text:${item.line}`)) await editTodo($, item.line)
                      }}
                    >
                      {fitTodoText(item.text, columns - 9)}
                    </Button>
                  </Box>
                )}
              </Box>
            </Box>
          ),
        )}
        {sortedTodos.length > shownTodos.length && (
          <Text dimColor {...ink}>
            {t.more(sortedTodos.length - shownTodos.length)}
          </Text>
        )}
        {todoState.editing === -1 && Input !== undefined && (
          <Input
            key={TODO_INPUT}
            placeholder={t.todoPlaceholder}
            submitLabel={t.todoSave}
            autoFocus
            onSubmit={value => saveTodo($, undefined, value)}
          />
        )}
        {todoNote !== t.todoNotes['in-repo'] && (
          <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
            {Input !== undefined && todoState.editing === -2 && press('todo:add', '+', () => editTodo($, -1))}
            {todoState.editing !== -2 && press('todo:cancel', t.todoCancel, () => editTodo($, -2), true)}
            {doneTodos > 0 &&
              press(
                'todo:tidy',
                armedKey === 'todo:tidy' ? t.confirmRun : t.todoTidy(doneTodos),
                async () => {
                  if (await isSecondPress($, 'todo:tidy')) await archiveDoneTodos($)
                },
                true,
              )}
            {openTodos > 0 &&
              todoState.editing === -2 &&
              press(
                'todo:copy',
                t.todoCopy,
                async () => {
                  const message = await copyTodos($)
                  if (message.length > 0) $.ui.toast(message)
                },
                true,
              )}
            {press('todo:refresh', t.reread, () => readTodos($), true)}
          </Box>
        )}
      </Box>
    ),
  ]
}

// ---- src/widgets/view.tsx ----

// What every widget draws with: the state read once per rendering, the layout and the shared parts.

// Dirty repos per page and files that always stay visible, the host scrolls the pane beyond that
type View = Awaited<ReturnType<typeof readView>>

const REPO_PAGE = 6

const MIN_FILES = 3

const MAX_FEED_ROWS = 8

const MAX_TODO_ROWS = 12

/** Reads the state once and works out the layout. The files get the rows the other widgets leave. */
async function readView($: EngineInterface, e: RenderInput<'Pane'>, editorName: string) {
  const elements = $.ui.resolve(e)
  const { Box, Text, Link, Button } = elements
  // The mobile app draws no text field, there a task comes in with /turbo todo
  const Input = 'Input' in elements ? elements.Input : undefined
  const list = await read($, files)
  const folded = await read($, collapsed)
  const repoState = await read($, repos)
  const hostInfo = await read($, host)
  const themeName = await read($, theme)
  const look = lookFor(themeName)
  const heading = await read($, title)
  const armedKey = await read($, armed)
  const isConfirmed = (await read($, accepted)) === true
  const language = await languageNow($)
  const t = textsFor(language)
  const editor = await read($, editorPath)
  const usageState = (await read($, usage)) ?? NO_USAGE
  const feedState = (await read($, feed)) ?? NO_FEED
  const todoState = (await read($, todo)) ?? NO_TODO
  const ticketPattern = (await read($, ticketUrl)) ?? ''
  const musicState = (await read($, music)) ?? NO_MUSIC
  const contextPercent = usageState.window > 0 ? Math.round((usageState.tokens / usageState.window) * 100) : 0

  const columns = Math.max(16, e.props.bodyColumns)
  // The height of the pane body, in tests and on other surfaces the value is missing
  const bodyRows = e.props.scroll?.bodyRows
  const rows = bodyRows ?? e.viewport?.rows ?? 30
  // A prop with the value undefined counts as invalid, so it is left out entirely then
  const ink = look.text === undefined ? {} : { color: look.text }
  const ground = look.background === undefined ? {} : { backgroundColor: look.background }
  // Without a minimum height the area of the color scheme ends below the last line
  const tall = look.background === undefined || bodyRows === undefined ? {} : { minHeight: bodyRows }
  const chip = look.chip === undefined ? {} : { backgroundColor: look.chip }
  const isFolded = (id: string): boolean => folded[id] ?? false
  // The TODO list starts collapsed while it is empty, so it takes no room from the files
  const isTodoFolded = folded.todo ?? todoState.list.length === 0
  const foldedNow = (id: string): boolean =>
    id === 'todo' ? isTodoFolded : id === 'commands' ? isCommandsFolded : (folded[id] ?? id === 'feed')
  const actions = terminalActions(hostInfo, '')
  const dirty = repoState.list.filter(one => !isClean(one))
  const total = list.reduce((sum, one) => sum + (one.isGone === true ? 0 : one.size), 0)
  const note = t.notes[repoState.note] ?? ''

  // How many rows the other widgets need, the rest belongs to the files (four rows per file)
  const terminalRows = isFolded('terminal') ? 1 : 3
  const repoRoom = Math.min(REPO_PAGE, Math.max(3, Math.floor(rows / 4)))
  const repoPageCount = Math.max(1, Math.ceil(dirty.length / repoRoom))
  const shownRepoPage = Math.min(Math.max(0, await read($, repoPage)), repoPageCount - 1)
  const roots = rootsOf(repoState)
  const pulling = repoState.pulling ?? ''
  // One to three dots in a fixed width, so the button does not change its size
  const step = (await read($, pulse)) ?? 0
  const dots = dotsFor(step)
  const working = (label: string): string => workingLabel(label, step)
  const repoRows = isFolded('repos')
    ? 1
    : 2 + 2 * roots.length + Math.min(dirty.length, repoRoom) + (repoPageCount > 1 ? 1 : 0)
  const sessionRows = isFolded('session') ? 1 : 5 + 3 * usageState.limits.length
  // The feed widget exists only with a command and starts collapsed
  const isFeedOn = feedState.command.length > 0
  const isFeedFolded = folded.feed ?? true
  const shownTickets = feedState.list.slice(0, MAX_FEED_ROWS)
  const feedNote = t.feedNotes[feedState.note] ?? feedState.note
  const feedRows = !isFeedOn ? 0 : isFeedFolded ? 2 : 4 + shownTickets.length
  const sortedTodos = sortTodos(todoState.list)
  const shownTodos = sortedTodos.slice(0, MAX_TODO_ROWS)
  const openTodos = todoState.list.filter(one => !one.isDone).length
  const doneTodos = todoState.list.length - openTodos
  const todoNote = t.todoNotes[todoState.note] ?? ''
  const todoRows = isTodoFolded ? 2 : 3 + shownTodos.length + (todoState.list.length === 0 ? 1 : 0)
  // The widget retro-amp exists only where its status file lies
  const playing = musicState.now
  const isMusicFolded = folded.music ?? false
  const isMusicLive = playing !== undefined && isLive(playing, musicState.checkedAt)
  // Right after its start retro-amp runs without a track, then there is no time to show
  const hasTrack = playing !== undefined && trackName(playing).length > 0
  const musicRows = playing === undefined ? 0 : isMusicFolded ? 2 : isMusicLive ? (hasTrack ? 5 : 4) : 3
  const pickState = await read($, pick)
  // Without a tick there is no section, the button to pick sits next to /compact and /clear
  const hasPicks = pickState.picked.length > 0
  const isCommandsFolded = folded.commands ?? false
  const quickLabels = [...pickState.picked.map(name => `[/${name}]`), `[${t.commandsPick}]`]
  const commandRows = !hasPicks ? 0 : isCommandsFolded ? 2 : 2 + buttonLines(quickLabels, Math.max(8, columns - 2))
  const fileRoom = Math.max(
    MIN_FILES,
    Math.floor(
      (rows - 4 - terminalRows - repoRows - sessionRows - feedRows - todoRows - musicRows - commandRows - 7) / 4,
    ),
  )
  // The list is paged instead of scrolled, so the other widgets stay where they are
  const pageCount = Math.max(1, Math.ceil(list.length / fileRoom))
  const page = Math.min(Math.max(0, await read($, filePage)), pageCount - 1)
  const shownFiles = list.slice(page * fileRoom, (page + 1) * fileRoom)
  const numberWidth = String(list.reduce((highest, one) => Math.max(highest, one.no), 1)).length
  const shownRepos = dirty.slice(shownRepoPage * repoRoom, (shownRepoPage + 1) * repoRoom)

  // A button takes no color. On light schemes it therefore sits on a dark ground.
  // Square brackets mark what can be clicked. A single glyph (an arrow, the cross) stays bare.
  const press = (key: string, label: string, onPress: () => unknown, isQuiet = false) => {
    const shown = label.length > 1 && !label.startsWith('[') ? `[${label}]` : label

    return (
      <Box {...chip}>
        {isQuiet ? (
          <Button key={key} plain dimColor onPress={onPress}>
            {shown}
          </Button>
        ) : (
          <Button key={key} plain onPress={onPress}>
            {shown}
          </Button>
        )}
      </Box>
    )
  }

  const head = (id: string, label: string, count: string, sheet = '') => (
    <Box flexDirection="row" gap={1}>
      {press(`fold:${id}`, foldedNow(id) ? '▸' : '▾', async () => {
        const wasFolded = (await read($, collapsed))[id] ?? foldedNow(id)
        await update($, collapsed, now => ({ ...now, [id]: !wasFolded }))
        // Read right away when the repos are expanded for the first time
        if (id === 'repos' && wasFolded && (await read($, repos)).checkedAt === 0) await refreshRepos($)
        if (id === 'feed' && wasFolded && ((await read($, feed)) ?? NO_FEED).checkedAt === 0) await refreshFeed($)
        // The file may have been edited by hand in the meantime
        if (id === 'todo' && wasFolded) await readTodos($)
        if (id === 'music' && wasFolded) await readMusic($)
        if (id === 'commands' && wasFolded) await readPicks($)
      })}
      <Text bold color={look.accent}>
        {label}
      </Text>
      <Text dimColor wrap="truncate-end" {...ink}>
        {count}
        {sheet.length > 0 ? `${count.length > 0 ? ' ' : ''}· ` : ''}
        {sheet.length > 0 && <Link href={sheet}>{t.sheet}</Link>}
      </Text>
    </Box>
  )

  // Separates two widgets. It takes the row the empty line had, so the pane grows no taller.
  const rule = (
    <Text dimColor wrap="truncate-end" {...ink}>
      {'─'.repeat(Math.max(4, columns - 1))}
    </Text>
  )

  return {
    editorName,
    Box,
    Text,
    Link,
    Button,
    Input,
    list,
    repoState,
    hostInfo,
    themeName,
    look,
    heading,
    armedKey,
    isConfirmed,
    language,
    t,
    editor,
    usageState,
    feedState,
    todoState,
    ticketPattern,
    musicState,
    contextPercent,
    columns,
    ink,
    ground,
    tall,
    chip,
    isFolded,
    isTodoFolded,
    actions,
    dirty,
    total,
    note,
    repoRoom,
    repoPageCount,
    shownRepoPage,
    roots,
    pulling,
    dots,
    working,
    isFeedOn,
    isFeedFolded,
    shownTickets,
    feedNote,
    sortedTodos,
    shownTodos,
    openTodos,
    doneTodos,
    todoNote,
    playing,
    isMusicFolded,
    isMusicLive,
    hasTrack,
    pickState,
    hasPicks,
    isCommandsFolded,
    fileRoom,
    pageCount,
    page,
    shownFiles,
    numberWidth,
    shownRepos,
    press,
    head,
    rule,
  }
}

// ---- src/widgets/pane.tsx ----

// The pane as a whole: the order of the widgets.

/** Draws the pane. Nothing is written here, the start runs beforehand or right after. */
async function drawPane($: EngineInterface, e: RenderInput<'Pane'>, editorName: string) {
  const view = await readView($, e, editorName)
  const { Box, ground, tall } = view

  return (
    <Box flexDirection="column" flexGrow={1} {...ground} {...tall}>
      {headerWidget($, view)}
      {filesWidget($, view)}
      {terminalWidget($, view)}
      {reposWidget($, view)}
      {feedWidget($, view)}
      {todoWidget($, view)}
      {musicWidget($, view)}
      {commandsWidget($, view)}
      {sessionWidget($, view)}
    </Box>
  )
}

// ---- src/register.tsx ----

// The hooks of the mod. What they do lies in actions/, what they draw in widgets/.

// The matchers spell their names out: Claude Code reads them from the source of this file, an imported
// constant shows up there as a question mark. They match PANE in about.ts and PICK_PANE in actions/commands.ts.
export const register: Register = (on, options) => {
  memory.optionLanguage = findLanguage(textOf(options.language)) ?? 'en'
  const editorName = splitPath(textOf(options.editor) || 'nvim').name.replace(/\.exe$/i, '')

  on('session.start', async ($, e, next) => {
    await start($, options)
    // Opened unasked, the pane only appears from 144 columns on, below that via /turbo
    void $.ui.open({ id: PANE, title: PANE_TITLE })

    return next(e)
  })

  on('command.run', { command: 'turbo' }, ($, e) => runTurbo($, e, options))

  on('ui.focus', { component: 'Pane', requestId: 'turbo-mod' }, async ($, e, next) => {
    const result = await next(e)
    // The ring left the text field, by Esc or by a click elsewhere: the field closes unsaved
    if (e.element !== TODO_INPUT && ((await read($, todo)) ?? NO_TODO).editing !== -2) {
      await update($, todo, now => ({ ...now, editing: -2 }))
    }

    return result
  })

  on('session.measure', async ($, e, next) => {
    await keepUsage($, e).catch(() => undefined)

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    if (SHELLS.includes(String(e.tool)) && !memory.isDemo) {
      const before = await readShellPoint($, e).catch(() => undefined)
      const ran = await next(e)
      if (ran.deny !== undefined) return ran

      if (before !== undefined) await noteShellChanges($, before).catch(() => undefined)
      await checkFiles($).catch(() => undefined)

      return ran
    }

    const path = WRITERS.includes(String(e.tool)) ? pathOf(e) : undefined
    if (path === undefined || memory.isDemo) return next(e)

    // Check before writing whether the file already existed: new or changed
    const before = await $.fs.stat(path).catch(() => undefined)
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const after = await $.fs.stat(path).catch(() => undefined)
    if (after === undefined || after.kind !== 'file') return ran

    await putFiles($, list => {
      const key = pathKey(path)
      const known = list.find(one => pathKey(one.path) === key)
      const entry: FileEntry = {
        path: known?.path ?? path,
        size: after.size,
        mtimeMs: after.mtimeMs,
        isNew: known !== undefined ? known.isNew : before === undefined || before.kind !== 'file',
        writes: (known?.writes ?? 0) + 1,
        no: known?.no ?? list.reduce((highest, one) => Math.max(highest, one.no), 0) + 1,
      }

      return [entry, ...list.filter(one => pathKey(one.path) !== key)].slice(0, MAX_FILES)
    })
    // The written file is on top, so the list goes back to the first page
    await update($, filePage, () => 0)

    return ran
  })

  on('ui.render', { component: 'Pane', requestId: 'turbo-mod' }, async ($, e) => {
    // Nothing may be written while rendering, so the start runs right after
    if (!memory.isStarted || (await read($, ready)) !== true) {
      $.clock.after(1, () => {
        void start($, options).catch(() => undefined)
      })
    }

    return drawPane($, e, editorName)
  })

  on('ui.render', { component: 'Pane', requestId: 'turbo-befehle' }, ($, e) => drawDialog($, e))
}
