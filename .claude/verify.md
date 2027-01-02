# Prüfanleitung

- **Quellen in `src/`, geladen wird `hooks/register.tsx`.** Nach jeder Änderung `npm run build`, sonst
  prüft man den alten Stand.
- **Schranken:** `npm run check` (Aktualität der gebauten Datei, Biome, tsc, `claude plugin validate`, `claude plugin test`).
- **Im echten Claude Code laden**, ohne eine zweite Fassung aus der Umgebung:
  `CLAUDE_CODE_PLUGIN_DIRS= claude --plugin-dir . --no-session-persistence -p "/turbo repos"`.
  Der Befehl liest nur. In Git Bash vorher `export MSYS_NO_PATHCONV=1`, sonst wird aus `/turbo`
  ein Windows-Pfad.
- **Gegenprobe:** `git archive main` in einen leeren Ordner entpacken, die neue Testdatei
  hineinkopieren und dort `claude plugin test .` laufen lassen. Neue Tests müssen scheitern.
- **Zwischenablage:** `src/platform.ts` lässt sich direkt mit Node importieren. Den alten Inhalt
  vorher merken und danach zurückschreiben.
- **Nicht auslösen:** `/turbo repos <Pfad>`, `theme`, `lang`, `feed`, `ticket` und `todo <Text>`
  schreiben in die echten Einstellungen oder die echte TODO-Liste. `[sync all]` zieht echte Repos.
- **Falle:** Wer den Mod aus diesem Klon lädt, bekommt in neuen Sitzungen den ausgecheckten Zweig.
