# TodoCLI

[English](#english) · [Deutsch](#deutsch)

## English

Project-local tasks for humans and coding agents, stored in `.todo/todo.json`.
No runtime dependencies. Requires Node.js 18 or newer.

### Install and run offline

Install a released version once with `npm install -g ts_todo_cli@1.2.0`, then use
`todo-cli` directly. Commands never contact a registry or start a package manager.
From a source checkout:

```sh
npm ci
npm run build
node /absolute/path/to/TodoCLI/dist/todo-cli.js --version
```

Keep every writer on the same version. Run commands in the directory whose list
you want to use; TodoCLI does not search parent directories for a task list.

### Commands

| Command | Behavior |
| --- | --- |
| `--create [-ig]` | Create a list; `-ig` adds `.todo` and `.todo.lock` to Git ignore rules |
| `--show` | Open and visible completed tasks |
| `--show --open` | All unfinished tasks, including blocked tasks |
| `--show --blocked` | Blocked tasks only |
| `--show -d` / `--show -hidden` | Completed tasks / including hidden tasks |
| `--add <text>` | Add a task and return its ID |
| `--add -- <text>` | Treat every remaining argument as literal task text |
| `--done <ID\|index>` | Complete an unfinished task |
| `--delete [-d] <ID\|index>` | Delete an unfinished task; `-d` selects completed tasks |
| `--hide <ID\|index>` | Hide a completed task |
| `--block <ID> --reason <text> --next <text>` | Record the blocker and the concrete next action |
| `--reopen <ID>` | Reopen a blocked or completed task and clear its blocker |
| `--ignore [-n]` | Add ignore entries; `-n` removes them |
| `-r`, `--reset` | Delete this directory's list |
| `-h`, `--help` | Command reference |
| `--version` | Installed version, without network access |

Use full IDs in automation. Numeric indexes remain supported for manual use and
change whenever an earlier task moves or is removed. Quote task text containing
option names; use `--add --` for text starting with an option.

### Coding agents and JSON

Add `--json` before or after commands, before any literal `--` separator:

```sh
todo-cli --json --create -ig
todo-cli --json --show --open
todo-cli --json --add "Verify the migration"
```

Success writes one JSON object to stdout: `{"results":[...]}`. Results appear in
command order. An add/change result contains `command` and `todo`; capture
`results[0].todo.id` from an add result and use it for subsequent changes.
A show result contains `listId`, `listName`, `todos`, and counts for `open`,
`blocked`, and `done`. Task fields are `id`, `text`, `date`, `hidden`, and `status`;
blocked tasks also have `blocker` and `nextAction`. Show results include the current
numeric `index` for manual use. `--show --open` omits completed task details.

Errors write `{"error":{"code":"...","message":"..."}}` to stderr, leave stdout
empty, and exit with code 1. Codes include `INVALID_ARGUMENT`, `NOT_FOUND`,
`EXISTS`, `INVALID_DATA`, `BUSY`, and `IO_ERROR`. Success exits with code 0.

The [development skill](skills/todocli-development/SKILL.md) covers starting,
resuming, and handing off coding work. It is also included in the npm package.
For GitHub-based skill installation:

```sh
npx skills add OSALD2000/TodoCLI --skill todocli-development -g
```

Configure an installed binary or an approved local launcher for daily work.
Separate implementation/automated checks from owner acceptance. A blocked task
records what is missing and who must do what next; it is not completed work.

### Data safety

Commands can be chained. The entire request is parsed and task operations are
staged in memory before saving task data once. An invalid command or missing task
aborts the chain without saving earlier task changes or emitting success results.

Writers hold an exclusive `.todo.lock` from load through save. A competing writer
fails with `BUSY` without changing data; retry after the active writer finishes.
Read-only commands need no lock. If a process is killed, its lock may remain:
inspect the PID in the lock and remove it only after confirming that writer is no
longer running. Locks are never reclaimed automatically. Old versions and manual
JSON edits do not honor the lock and must not run alongside current writers.

Saves use a temporary file in the same directory, flush it, and rename it over
the original. A failed replacement preserves the previous task file. This is not
a multi-file transaction or a guarantee against power loss or network-filesystem
behavior. Git ignore updates are restored if task publication fails; a forced
process termination between those files can require reconciling ignore entries.
Lists and task files must be real directories/files, not symlinks.

Legacy lists load without rewriting. On the next successful mutation their IDs,
texts, and existing dates are retained, and missing status fields are populated.
For legacy completed tasks, `date` is the original completion timestamp; no
missing creation timestamp is invented. Completing a task sets its `date` to the
completion time, matching earlier releases. Invalid data is rejected and preserved.
Back up local task data separately; reset/delete are intentional deletions.

### Development

```sh
npm ci
npm test             # TypeScript build and real CLI tests in temporary directories
npm pack --dry-run   # Inspect the distributable without publishing
```

CI runs the tests on Linux, Windows, and macOS with Node.js 24, plus Node.js 18 on
Linux. Tests cover legacy lists, stable IDs, blocked work, invalid chains,
concurrent writers, replacement failures, and complete JSON output through pipes.

## Deutsch

Projektbezogene Aufgaben für Menschen und Coding-Agenten in `.todo/todo.json`.
Keine Laufzeit-Abhängigkeiten; benötigt Node.js ab Version 18.

### Installation und Offline-Nutzung

Eine veröffentlichte Version einmal mit `npm install -g ts_todo_cli@1.2.0`
installieren, danach direkt `todo-cli` aufrufen. Die Befehle verwenden weder
Registry noch Paketmanager. Aus einem lokalen Checkout einmal `npm ci` und
`npm run build` ausführen; anschließend `node /absoluter/Pfad/TodoCLI/dist/todo-cli.js`
verwenden. Alle Schreiber müssen dieselbe Version nutzen.

Befehle laufen im Ordner der gewünschten Liste. Übergeordnete Ordner werden nicht
nach Aufgabenlisten durchsucht.

### Befehle

| Befehl | Verhalten |
| --- | --- |
| `--create [-ig]` | Liste anlegen; `-ig` ignoriert `.todo` und `.todo.lock` in Git |
| `--show` | Offene und sichtbare erledigte Aufgaben |
| `--show --open` | Unerledigte Aufgaben einschließlich blockierter Aufgaben |
| `--show --blocked` | Nur blockierte Aufgaben |
| `--show -d` / `--show -hidden` | Erledigte Aufgaben / einschließlich ausgeblendeter |
| `--add <Text>` | Aufgabe anlegen und ID zurückgeben |
| `--add -- <Text>` | Alle verbleibenden Argumente als Aufgabentext behandeln |
| `--done <ID\|Index>` | Unerledigte Aufgabe abschließen |
| `--delete [-d] <ID\|Index>` | Unerledigte Aufgabe löschen; `-d` wählt erledigte Aufgaben |
| `--hide <ID\|Index>` | Erledigte Aufgabe ausblenden |
| `--block <ID> --reason <Text> --next <Text>` | Blockade und konkrete nächste Aktion festhalten |
| `--reopen <ID>` | Blockierte oder erledigte Aufgabe wieder öffnen; Blockade entfernen |
| `--ignore [-n]` | Ignore-Einträge ergänzen; `-n` entfernt sie |
| `-r`, `--reset` | Liste im aktuellen Ordner löschen |
| `-h`, `--help`, `--version` | Hilfe bzw. installierte Version ohne Netzwerkzugriff |

Agenten verwenden vollständige IDs. Numerische Indizes bleiben für manuelle
Nutzung erhalten, verschieben sich jedoch beim Entfernen vorheriger Aufgaben.
Text mit Optionsnamen in Anführungszeichen setzen; für Text, der mit einer Option
beginnt, `--add --` verwenden.

### Agenten und JSON

`--json` vor oder nach Befehlen ergänzen, vor einem wörtlichen `--`-Trenner.
Die Beispiele im englischen Abschnitt zeigen Anlegen, Abfragen und Hinzufügen.
Erfolg: ein Objekt `{"results":[...]}` auf stdout, Exit-Code 0. Änderungen liefern
`command` und `todo`; beim Anlegen die ID aus `results[0].todo.id` übernehmen.
Abfragen liefern `listId`, `listName`, `todos` und Statusanzahlen. Aufgaben enthalten
`id`, `text`, `date`, `hidden`, `status`, bei Blockaden außerdem `blocker` und
`nextAction`; Abfragen ergänzen den aktuellen `index`. `--show --open` lässt
Details erledigter Aufgaben aus.

Fehler: `{"error":{"code":"...","message":"..."}}` auf stderr, leeres stdout und
Exit-Code 1. Fehlercodes: `INVALID_ARGUMENT`, `NOT_FOUND`, `EXISTS`, `INVALID_DATA`,
`BUSY`, `IO_ERROR`.

Der [Entwicklungsskill](skills/todocli-development/SKILL.md) behandelt Start,
Fortsetzung und Übergabe. Er liegt auch im npm-Paket. Die GitHub-Installation steht
oben. Für die tägliche Arbeit eine installierte Version oder einen freigegebenen
lokalen Starter konfigurieren. Umsetzung und automatische Prüfungen getrennt von
manueller Abnahme planen; Blockaden mit Grund, zuständiger Person und nächster
Aktion offenhalten.

### Datensicherheit und Entwicklung

Befehlsketten werden vollständig geparst und im Speicher geprüft, bevor die
Aufgabendatei einmal gespeichert wird. Ungültige Befehle oder fehlende Aufgaben
verwerfen die gesamte Änderung ohne vorherige Erfolgsmeldungen.

`.todo.lock` schützt Laden, Ändern und Speichern gegen parallele Schreiber.
`BUSY` bedeutet: keine Änderung, nach Ende des anderen Schreibers erneut versuchen.
Lesen benötigt keine Sperre. Nach einem Prozessabbruch kann die Sperre liegen
bleiben: PID prüfen und erst entfernen, wenn der Schreiber sicher beendet ist.
Keine automatische Übernahme alter Sperren. Ältere CLI-Versionen und direkte
JSON-Änderungen beachten diese Sperre nicht.

Speichern schreibt und synchronisiert eine temporäre Datei im selben Ordner und
ersetzt dann die Zieldatei per Rename. Schlägt das Ersetzen fehl, bleibt die alte
Aufgabendatei erhalten. Keine Garantie für Stromausfälle oder Netzwerkdateisysteme;
mehrere Dateien bilden keine gemeinsame Transaktion. Bei fehlgeschlagener
Aufgabenveröffentlichung werden Ignore-Änderungen zurückgesetzt; ein erzwungener
Prozessabbruch dazwischen kann eine Korrektur der Ignore-Einträge erfordern.
Listenordner und Aufgabendatei dürfen keine Symlinks sein.

Alte Listen werden beim Lesen nicht verändert. Erst eine erfolgreiche Änderung
ergänzt fehlende Statusfelder; IDs, Texte und vorhandene Zeitstempel bleiben
erhalten. Bei alten erledigten Aufgaben ist `date` der Abschlusszeitpunkt;
fehlende Erstellungszeiten werden nicht erfunden. Abschließen aktualisiert `date`
wie bisher auf den Abschlusszeitpunkt. Ungültige Daten bleiben erhalten.
Lokale Aufgaben gesondert sichern; Reset und Löschen sind bewusste Löschungen.

`npm test` baut TypeScript und prüft echte CLI-Aufrufe in temporären Ordnern;
`npm pack --dry-run` kontrolliert den Paketinhalt ohne Veröffentlichung.
CI: Node.js 24 auf Linux/Windows/macOS sowie Node.js 18 auf Linux. Abgedeckt sind
Altdaten, IDs, Blockaden, ungültige Ketten, parallele Schreiber, Speicherfehler und
vollständige JSON-Ausgabe über Pipes.

## License

MIT, see [LICENSE](LICENSE).
