export const getInfo = () => `Usage: todo-cli [commands] [--json]

Commands (run in the directory containing the list):
  --create [-ig]             Create a list; -ig also ignores .todo and .todo.lock
  --show                    Show open and visible completed tasks
  --show --open              Show unfinished tasks, including blocked work
  --show --blocked           Show only blocked tasks
  --show -d | -hidden        Show completed tasks; -hidden includes hidden ones
  --add <text>               Add a task and return its stable ID
  --add -- <literal text>    Treat all remaining arguments as task text
  --done <ID|index>          Complete an unfinished task
  --delete [-d] <ID|index>   Delete an unfinished task; -d selects completed tasks
  --hide <ID|index>          Hide a completed task
  --block <ID> --reason <text> --next <text>
                            Record a blocker and the next action needed
  --reopen <ID>              Reopen a blocked or completed task
  --ignore [-n]              Add ignore entries; -n removes them
  -r, --reset                Delete the current list
  -h, --help                 Show help
  --version                 Show the installed version without network access

--json works before or after commands (before literal --):
  stdout: {"results":[...]} on success
  stderr: {"error":{"code":"...","message":"..."}} and exit code 1 on failure

Use full IDs in automation: numeric indexes change when tasks move.
Commands can be chained. Arguments and task operations are validated before
publishing task data once. A failed chain emits no success results.
Writers use .todo.lock; BUSY means no changes were made. Retry when the writer
finishes. Remove an abandoned lock only after checking its PID is no longer running.
Read-only commands do not take the writer lock. Use one CLI version for all writers.

Examples:
  todo-cli --json --show --open
  todo-cli --json --add "Verify the migration"
  todo-cli --json --done <ID>
`;
