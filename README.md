# turbo-mod

<p align="center">
  <img src="docs/flags/gb.svg" height="13" alt=""> <b>English</b> ·
  <img src="docs/flags/de.svg" height="13" alt=""> <a href="README.de.md">Deutsch</a>
</p>

---

Your sidekick for [Claude Code](https://claude.com/claude-code). It sits in a pane to the right of
the conversation, keeps an eye on things for you and lends a hand at the push of a button:

- **Files** - the files Claude wrote in this session, also those from a shell command in the
  scratchpad, a temporary folder or another repo, with buttons to open or copy them
- **Terminal** - split the window or open a new tab, in the folder you are working in
- **Repos** - which of your git repos have uncommitted changes or unpushed commits, with a
  pull button next to each
- **Claude** - how much of your limits is used, when they reset and how full the context is
- **New tickets** - optional, off by default: new tickets from your ticket system. Needs a second
  program on your machine, for Jira that is [ticketprofiler-tui](https://github.com/michaelblaess/ticketprofiler-tui)
- **TODO** - a plain list for ideas and reminders. It is kept as a Markdown file on your
  machine

It comes with 41 retro color schemes, speaks English and German, and plays a small text effect
in its title.

<p align="center">
  <img src="docs/screenshots/pane-lenseflare-en.png" width="520" alt="The Turbo-MOD pane with sample data, color scheme lenseflare">
</p>

The pictures show made-up sample data, switched on with `/turbo demo`.

Everything in square brackets is a button, and so are the single arrows and the cross.

> turbo-mod is a *mod*: a Claude Code plugin that draws its own surface. The mod interface of
> Claude Code is early access and may change between releases. turbo-mod was built and tested
> with Claude Code 2.1.358.

## What you need

- **Claude Code** in a terminal. The install command below does not work in the desktop app.
- **git**, for the Repos widget.
- For the Terminal widget, the editor button and `[>_]`: **Windows Terminal** on Windows, or
  **tmux** or **kitty** on Linux and macOS. Without one of them the rest of the pane still works.

**kitty:** it only takes commands from outside with remote control switched on. Put these lines
into `~/.config/kitty/kitty.conf` and restart kitty, a reload is not enough for `listen_on`:

```
allow_remote_control socket-only
listen_on unix:@kitty-{kitty_pid}
enabled_layouts splits,stack
```

Without the layout `splits` kitty still opens the new window, but places it by its own layout
and not in the direction of the arrow. Other terminals such as Ghostty or the Xfce terminal
have no command to split a window from outside. Start Claude in tmux inside them.

**Git Bash on Windows:** start it as a profile inside Windows Terminal. In the standalone Git
Bash window (mintty) Claude Code does not start interactively and ends with `Input must be
provided either through stdin or as a prompt argument`. That is a limit of that window, not of
the mod.

## Install

1. Start Claude Code in a terminal:

   ```
   claude
   ```

2. Type this line at the prompt and press Enter:

   ```
   /plugin install turbo-mod --marketplace michaelblaess/turbo-mod
   ```

3. Claude Code asks three things:
   - `Add marketplace?` - answer `y`. This only tells Claude Code where to fetch the mod from.
   - The scope - press Enter for *user*. The mod then loads in every session you start.
   - The options (theme, repo folder, language and so on) - press Enter to keep the defaults.
     You can change all of them later inside the pane or with `/turbo`.

You then see `Installed turbo-mod. Plugin is now active.` and the pane appears on the right.
No restart is needed.

**The pane does not show up?** It opens by itself only when the terminal is at least 144
columns wide. In a narrower window, type `/turbo`.

## First steps

- On the very first start the pane shows a short disclaimer in a frame. Click `[Understood]` once. Until then
  `[pull]`, `[fetch all]`, `[sync all]` and the ticket command stay locked, everything else works. The
  answer is remembered on this machine.
- Ask Claude to write a file. It shows up under **Files**, newest on top.
- Click the arrow in front of a heading to fold a widget away.
- Click the arrows next to **Theme** below the title to try the color schemes.
- Click `[EN]` next to it to switch the pane to German, and again to switch back.
- Open **Repos** and click `[choose folder]` to pick the folder your git repos live in.
  `[add folder]` adds a second one, for example one for work and one for your own projects.

## The widgets

### Files

Every file Claude wrote through `Write`, `Edit` or `NotebookEdit`, newest on top. Files a shell
command created or changed are listed as well, in the repo, in the scratchpad of the session and
in other folders the command names:

- a running number, in the order the files were first written
- `+` for a new file, `~` for a changed one, `-` for a deleted one
- a deleted file stays in the list, struck through. Only its `[path]` button remains.
- the file name and its folder as links
- size, time of the last write and how often it was written
- a button with the name of your editor (`[nvim]` by default) that opens the file in a new
  split. The button only appears when the editor was found on your machine.
- `[open]` opens the file with the default application of your system
- `[path]` puts the path of the file on the clipboard, `[content]` its whole text. Handy for
  a draft you want to paste somewhere else.

When the list is longer than its room in the pane, a row with two arrows and the range
(`◂ 6-10 of 11 ▸`) pages through it. After the last page the first one follows. A new write
takes the list back to page one, because the file just written is on top. Three files always
stay visible. If there is no room for them, the pane scrolls.

### Terminal

One row with the three splits, each an arrow in the direction the new pane opens, and one row
with `[New tab]` and `[Close last pane]`. Everything starts in the working folder of the
session. `[Close last pane]` asks once: the button turns into `[Really close?]` and only closes
on a second click within five seconds. Under Windows Terminal the heading carries a link to a
cheat sheet for its shortcuts.

### Repos

The state of all git repos directly below one or more folders. Only repos that need attention
are listed. Behind the name is what is open:

| Sign | Meaning |
|---|---|
| `~3` | three changed files git already knows |
| `?1` | one new file git does not know yet |
| `↑1` | one commit you have not pushed |
| `↓2` | two commits you do not have yet (as of your last fetch) |

The widget starts folded and reads when you open it, then every two minutes while it stays
open.

- `[pull]` next to a repo runs `git pull --ff-only` there, which fetches first. It only ever
  fast-forwards: no merge commit, no rebase. If that is not possible, git's reason is shown
  and nothing is changed. A pull only clears `↓`. A repo with `~` or `?` stays in the list
  afterwards, because your own changes are still there.
- `[>_]` opens a terminal split in the folder of that repo.
- `[fetch all]` runs `git fetch` in every repo and reads again. Use it to see which repos are
  behind, since reading alone never contacts a server.
- `[sync all]` first fetches everything like `[fetch all]`, then runs `git pull --ff-only` in
  every repo that is behind and has neither changed files nor own commits. The others stay
  untouched, the message at the end counts pulled, skipped and failed repos and those whose fetch
  failed. Since the button changes many repos at once, it needs a second press.
- More than six repos with changes stand on pages, `◂ 1-6 of 13 ▸` pages through them like the
  files.
- `[add folder]` adds another folder, the `×` in front of a folder removes it from the list.
  With more than one folder, the repos are grouped by folder.
- With a ticket address set, a ticket key in a branch name (`ABC-123` in
  `feature/ABC-123-fix`) becomes a link to that ticket. Set it once with
  `/turbo ticket https://jira.example.com/browse/{id}`.

### Claude

What Claude Code measures for the running session, drawn as bars like `/usage` does: each
rate-limit window with the share used and the time it resets, then the context window with the
cost so far. A bar is green, yellow from 80 % and red from 95 %.

The figures arrive after every answer and once a minute while the widget is open, `[refresh]`
reads them right away. The pane never asks a server for them: Claude Code learns the limits
from its last answer, so use in another session shows up only after the next answer in this
one. The heading carries a link to a Claude Code cheat sheet.

Next to `[refresh]` are `[/compact]` and `[/clear]`. They do what the commands of the same name
do: summarize the conversation to free context, or start a fresh one. Both change the
conversation for good, so the button turns into `[Really?]` and only runs on a second click
within five seconds.

### New tickets (optional)

**Needs a second program that is installed on your machine.** The mod never talks to a ticket
system itself and knows no credentials. For Jira that program is [ticketprofiler-tui](https://github.com/michaelblaess/ticketprofiler-tui),
version 2.0.0 or newer. Without it, or a command of your own that does the same, the widget
stays off.

With ticketprofiler-tui installed and set up, switch the widget on:

```
/turbo feed ticketprofiler-tui --new-tickets-json
```

If `ticketprofiler-tui` is not on the PATH, give the full path. A path with blanks goes in double
quotes. `/turbo feed off` switches the widget off again, also when the option `ticketFeed` is set.

The mod runs the command when you open the widget, on `[refresh]` and every ten minutes while
it is open, and lists what comes back: the ticket key as a link, the title behind it, eight
tickets at most.

**Another ticket system:** any command works that prints one JSON object in this form. Name it
with `/turbo feed <command>`. Only `key` is required per ticket, other fields are ignored:

```json
{
  "since": "2026-10-07",
  "tickets": [{ "key": "ABC-123", "summary": "Counter overflows", "url": "https://jira.example.com/browse/ABC-123" }]
}
```

A `message` in that object is shown instead of the list, for example when the command could
not reach the server.

### TODO

A plain list for ideas and for things you do not want to forget.

- `+` shows a text field. Enter saves the task, `[cancel]` drops it.
- `[ ]` ticks a task off, done ones are struck through at the bottom.
- A double click on the text brings it back into the field for editing.
- `✕` removes the task after asking once.
- `[archive N done]` moves everything that is ticked off into an archive next to the list,
  under a heading with the day, after asking once. If the archive cannot be written, everything
  stays in the list.
- `[copy]` puts the open tasks on the clipboard as a plain list.
- `/turbo todo <text>` adds a task without touching the pane.
- `/turbo todo copy` does the same as the button, `/turbo todo export` writes the whole list as
  JSON next to the file. Only the bare word counts as a command, `/turbo todo export the logo
  for print` is a task.

While the list is empty the section stays collapsed. Its head shows the number of open tasks
even then.

The pane cuts a long task with three dots, the text field holds the whole text. A done task
can only be edited once its tick is removed. The cursor jumps into the text field by itself
only while your prompt is empty.

The tasks are kept in a Markdown file on your machine, by default
`~/.claude/turbo-mod-todo.md`. You can edit it in any editor:

```markdown
- [ ] Write the release notes <!-- 2026-10-16 -->
- [ ] Idea: a dark variant of the logo
- [x] Tidy up the old branches
```

A new task gets the day you noted it as a comment at the end of its line. Markdown does not
show it, renaming and ticking keep it. Lines without a day are just as valid.

Lines that are no task stay as they are. `/turbo todo file <path>` moves the list somewhere
else. A folder inside a git repo is refused, so the tasks never end up in a history. The archive
and the export lie in the same folder as the list (`turbo-mod-todo-archive.md`,
`turbo-mod-todo.json`), so the same protection holds for them.

### retro-amp (optional)

If you use [retro-amp](https://github.com/michaelblaess/retro-amp), the terminal music player,
the pane shows what it plays, like the display of a sports watch:

- Artist and title, the elapsed time as a bar with `1:03 / 5:00` behind it.
- `[◂◂]` back, `[❚❚]` or `[▶]` pause and play, `[▸▸]` next, `[■]` stop.
- Once retro-amp has ended, the last track stays dimmed under "last played", without buttons.

Without retro-amp the section does not appear at all. The mod looks for the file
`~/.retro-amp/now-playing.json`, which retro-amp writes while it runs. This needs retro-amp 0.36.0 or
later. While the section is open the mod reads the file once a second, otherwise every ten
seconds.

### Commands

Slash commands you use often, such as `/daily` or `/repo-sync`, as buttons in the pane. The
button `[Commands]` next to `/compact` and `/clear` opens a dialog with every slash command you
can run now. The ones you typed most often are on top, a filter narrows the list. A tick puts
the command into the section Commands, a press on its button runs it as if you had typed it.
While Claude is still working it waits until the answer is done.

The ticks are kept in `~/.claude/turbo-mod-commands.md`, one command per line:

```markdown
# Quick commands of Turbo-MOD

- /daily
- /repo-sync
```

You can edit the file by hand as well. Without a tick there is no section, so it takes no room
from the files.

## Commands

| Command | What it does |
|---|---|
| `/turbo` | show or hide the pane |
| `/turbo theme <name>` | pick a color scheme, without a name you get the list |
| `/turbo repos <path>` | add a repo folder on this machine, without a path: refresh |
| `/turbo repos remove <path>` | remove a repo folder from the list |
| `/turbo ticket <address>` | ticket address with `{id}`, without an address: show it |
| `/turbo feed <command>` | switch on the widget New tickets, `off` switches it off |
| `/turbo todo <text>` | add a task to the TODO list, without text: count the open ones |
| `/turbo todo file <path>` | set the file of the TODO list, without path: show it |
| `/turbo todo copy` | the open tasks to the clipboard |
| `/turbo todo export` | write the whole list as JSON next to the file |
| `/turbo commands` | open the dialog to pick the quick commands |
| `/turbo lang <de\|en>` | language of the pane and of the answers |
| `/turbo clear` | reset the list of files, numbering starts again at 1 |
| `/turbo effect` | switch the title effect off or on |
| `/turbo demo` | show or hide made-up sample data, for a screenshot that shows nothing of your work |

Everything you set this way is remembered per machine and survives a restart.
The close mark of the pane or `ctrl+x x` hides it as well.

## Color schemes

41 retro schemes, taken from [textual-themes](https://github.com/michaelblaess/textual-themes),
for example `brotkasten`, `boing`, `synthwave`, `lenseflare` and `christophorus`. `standard`
follows the theme you set in Claude Code.

Three of them:

<p align="center">
  <img src="docs/screenshots/pane-christophorus-en.png" width="24%" alt="The pane in the color scheme christophorus">
  <img src="docs/screenshots/pane-brotkasten-en.png" width="24%" alt="The pane in the color scheme brotkasten">
  <img src="docs/screenshots/pane-cupertino-en.png" width="24%" alt="The pane in the color scheme cupertino">
</p>

## Settings

Under `/config`, or in `~/.claude/settings.json` under `pluginConfigs["turbo-mod"].options`.
A value set in the pane or with `/turbo` on a machine takes precedence there.

| Field | Default | Meaning |
|---|---|---|
| `theme` | `standard` | color scheme |
| `reposRoot` | empty | repo folder, several separated by `;` |
| `language` | `en` | language of the pane, `en` or `de` |
| `ticketUrl` | empty | ticket address with `{id}` |
| `ticketFeed` | empty | command for the widget New tickets |
| `editor` | `nvim` | program behind the editor button, a name or a full path |

Without a folder from the pane or from `reposRoot`, the environment variable
`TURBO_MOD_REPOS` is used.

## Update and uninstall

```
claude plugin update turbo-mod
claude plugin uninstall turbo-mod
```

After an update, type `/reload-plugins` in a running session.

## What the mod runs, writes and sends

Turbo-MOD draws a pane and starts programs on your machine. It makes no network request of its
own and sends nothing to a server of mine.

**Programs it starts**

- `git`, read-only, for the repo list and the file list: `status`, `rev-parse` and `diff`. This
  runs on a timer and after every shell command of the session.
- `git fetch` and `git pull --ff-only`, only when you press `[fetch all]`, `[sync all]` or
  `[pull]`. These two talk to your git remote.
- Your terminal, for the split buttons: `wt.exe` on Windows Terminal, `tmux`, or `kitty @`. On
  Windows, `[Close last pane]` runs a short PowerShell script.
- The editor you set, when you press the editor button of a file.
- `explorer.exe`, `open` or `xdg-open`, when you open a file with its default application.
- The clipboard: PowerShell `Set-Clipboard` on Windows, `pbcopy` on macOS, `wl-copy` or `xclip`
  on Linux.
- A folder dialog when you pick a repo folder: PowerShell on Windows, `osascript` on macOS,
  `zenity` on Linux.
- The command you set with `/turbo feed`, exactly as you typed it. The mod reads its output as
  JSON. Without that setting nothing runs. What this command does is up to you. The mod hands it
  nothing from the conversation: no extra arguments, no input. Only the words of the setting run.

The PowerShell scripts for closing a pane, the clipboard and the folder dialog are fixed text in
`src/platform.ts`. Text to copy and file paths reach the clipboard script in an environment
variable, never as part of the script. Nothing is downloaded, and none of them runs another script.

**What it reads**

- The file paths from the tool calls of the session, to list the files Claude wrote.
- Context size and plan limits as Claude Code reports them.
- These environment variables and no others: `OS`, `WT_SESSION`, `TMUX`, `KITTY_WINDOW_ID`,
  `KITTY_LISTEN_ON` and `TERM_PROGRAM` to find your terminal, `HOME` and `USERPROFILE` to find
  your home folder, `TEMP` and `TMPDIR` for the temporary folder a shell command names, and
  `TURBO_MOD_REPOS` for the repo folder. `KITTY_LISTEN_ON` is the path of
  kitty's control socket, not a secret.
- `~/.retro-amp/now-playing.json`, if it exists: state, artist, title and time of the track
  retro-amp plays.
- The list of slash commands and the input history `~/.claude/history.jsonl`, only while
  the dialog for the quick commands opens, to sort the commands by use. Only the name of a
  command counts, nothing else of what you typed.

**What it writes**

- The TODO list, by default `~/.claude/turbo-mod-todo.md`, and next to it two files that are
  only made on a button or a command: the archive of the done tasks
  (`turbo-mod-todo-archive.md`) and the export (`turbo-mod-todo.json`).
- The ticked quick commands, `~/.claude/turbo-mod-commands.md`.
- `~/.retro-amp/control`, one word such as `next`, only when you press a button of the
  retro-amp section. retro-amp reads it and deletes it. This is the only file another program
  acts on, and it only takes the words `play_pause`, `next`, `previous` and `stop`.
- Its settings, in the store Claude Code gives every mod.

None of these files is a build, start-up, settings or instructions file, and Claude Code does
not read them. They lie in `~/.claude/` because that folder exists on every machine with Claude
Code. `/turbo todo file <path>` moves the TODO list elsewhere. The mod does not write a TODO
list that lies inside a git repo.

**Slash commands it runs**

- `/compact` and `/clear`, each only after you press its button twice within five seconds.
- The quick commands you ticked, each only when you press its button.

**Hooks it registers**

- `session.start`: opens the pane.
- `command.run`, only for `/turbo`: answers its own subcommands. It does not see other slash
  commands and does not change them.
- `tool.call`: notes the path of a file Claude wrote, and reads the text of a shell command for the paths
  it names and compares before and after which files changed. It lets every call through unchanged and never blocks one.
- `session.measure`, `ui.focus` and `ui.render`: the context size for the Claude widget, and
  drawing the pane.

**Credentials**

The mod reads no token, key or password, neither from the environment nor from a file. Where
the code says `tokens`, it means the context size of the session. `git fetch` and `git pull` use
the access your git already has, the mod does not see it.

The links in the header point to this repo and to michaelblaess.de. Your terminal opens them
when you click, the mod does not load them.

## Limits

- A shell command does not say which files it writes. The mod therefore looks in three places,
  before and after each command: git in the repo of the session and in repos the command goes to
  with `cd` or `git -C`, the scratchpad with its subfolders, and the files the command names.
- Outside those places it does not see a file whose name only comes up inside a script, nor what a
  command in the background writes later.
- A file git ignores in one of these repos does not show up after a shell command.
- A command that changes more than 25 files in one place counts as a pull, a checkout or an install and is
  not listed.
- A shell command that deletes a file is only noticed if the file was already in the list or
  the deletion was committed.
- Whether a listed file still exists is checked every 15 seconds and after every shell command.
- The desktop app gets no `file:` links, the path is shown as text there.
- Windows Terminal has no command to close a pane and none to split to the left. The split to
  the left therefore splits to the right and swaps the two panes. `[Close last pane]` moves the
  focus to the pane that was active before and then sends Ctrl+Shift+W to the window in the
  foreground. If there is no other pane, that closes the tab Claude runs in.
- Other terminals (WezTerm, GNOME Terminal, Ghostty) are not supported for splitting.
- The folder dialog needs `zenity` on Linux, the clipboard buttons `wl-copy` or `xclip`.
- `[content]` is meant for text files.
- Windows Terminal opens links only with Ctrl held down. The buttons react to a plain click.
- A button cannot take a color, it is drawn in the text color of your terminal. On light
  schemes the buttons therefore sit on a dark patch. With a light terminal and a dark scheme
  a button can be hard to read.
- Reading the repos never contacts a server. "Ahead" and "behind" reflect your last fetch,
  only `[pull]`, `[fetch all]` and `[sync all]` talk to the server. They wait at most a minute
  per repo.
- At most 80 folders below each repo folder are read.

## For developers

Clone the repo and load the mod from the folder. Claude Code watches the folder and reloads
the mod when you save a file.

```
git clone https://github.com/michaelblaess/turbo-mod
claude --plugin-dir turbo-mod
```

To load it in every session, put the absolute path of the clone into the environment variable
`CLAUDE_CODE_PLUGIN_DIRS`. A terminal that was already open keeps the old value, so restart it.

On load, Claude Code writes the types of the mod interface to `.claude-plugin/types/`
(ignored by git). With them in place:

```
npm install        # once: Biome and TypeScript, only for development
npm run build      # join src/ into hooks/register.tsx, after every change
npm run check      # Biome, tsc, claude plugin validate, claude plugin test
npm run format     # let Biome fix formatting and what it can fix safely
```

Biome lints and formats `src/` and `types/`, the generated `src/palettes.ts` is left out.
`package-lock.json` is not committed, it depends on the registry of the machine.

The sources lie in `src/`. `src/register.tsx` only registers the hooks. What the mod does lies in
`src/actions/`, what it draws in `src/widgets/`, one file per topic or section.

Claude Code loads `hooks/register.tsx`. `tools/build.mjs` joins all sources into that one file, with
types and comments, because the plugin directory of Anthropic follows the host interface only within
a single file. Do not edit it by hand. `npm run check` fails if it is out of date.

Texts live in `src/texts.ts`, one block per language. The palettes in `src/palettes.ts`
are a snapshot written by `tools/snapshot_palettes.py`.

## License

[Apache License 2.0](LICENSE) - (c) 2026 Michael Blaess
