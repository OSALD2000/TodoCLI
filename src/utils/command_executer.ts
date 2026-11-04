import * as fs from "fs";
import path from "path";
import { Command, View } from "../model/Comand";
import { Todo, TodoList } from "../model/Todo";
import { fail } from "./fail";
import { findGitRoot } from "./gitignore";
import { getInfo } from "./help_info";
import { atomicWrite, withWriterLock } from "./storage";

export interface Result {
    command: string;
    todo?: Todo;
    listId?: string;
    listName?: string;
    todos?: (Todo & { index: number })[];
    counts?: { open: number; blocked: number; done: number };
    ignored?: boolean;
    message?: string;
    version?: string;
    help?: string;
}

export const executeCommands = (commands: Command[]): Result[] => {
    const execute = (): Result[] => {
        let list: TodoList | undefined;
        let loaded = false;
        let dirty = false;
        let ignoreWanted: boolean | undefined;
        const load = () => {
            if (!loaded) {
                list = fs.existsSync(path.resolve(".todo")) ? TodoList.load() : undefined;
                loaded = true;
            }
            return list;
        };
        const required = (): TodoList => load() ?? fail("No todo list in this directory. Run todo-cli --create first.", "NOT_FOUND");
        const results: Result[] = [];
        for (const command of commands) {
            const result: Result = { command: command.name.slice(2) };
            if (command.name === "--help") result.help = getInfo();
            else if (command.name === "--version") result.version = JSON.parse(fs.readFileSync(path.join(__dirname, "../../package.json"), "utf8")).version;
            else if (command.name === "--create") {
                if (load()) fail("A todo list already exists in this directory.", "EXISTS");
                list = TodoList.create("todo-list");
                dirty = true;
                result.listId = list.id;
                if (command.option) {
                    if (findGitRoot(process.cwd())) { list.gitignore = true; ignoreWanted = true; }
                    else result.message = "Not inside a git repository, .gitignore left unchanged.";
                }
            } else {
                const current = required();
                switch (command.name) {
                    case "--show": Object.assign(result, current.snapshot((command.option ?? "all") as View)); break;
                    case "--add": result.todo = current.addTodo(command.value!); dirty = true; break;
                    case "--done": result.todo = current.done(command.value!); dirty = true; break;
                    case "--delete": result.todo = current.deleteTodo(command.value!, command.option === "done"); dirty = true; break;
                    case "--hide": result.todo = current.hideTodo(command.value!); dirty = true; break;
                    case "--block": result.todo = current.block(command.value!, command.reason!, command.nextAction!); dirty = true; break;
                    case "--reopen": result.todo = current.reopen(command.value!); dirty = true; break;
                    case "--ignore":
                        if (!findGitRoot(process.cwd())) fail("Not inside a git repository, .gitignore left unchanged.", "NOT_FOUND");
                        current.gitignore = command.option !== "unignore";
                        ignoreWanted = current.gitignore;
                        result.ignored = current.gitignore;
                        dirty = true;
                        break;
                    case "--reset":
                        if (current.gitignore) ignoreWanted = false;
                        list = undefined;
                        dirty = true;
                        break;
                }
            }
            results.push(structuredClone(result));
        }

        // Stage all commands before publishing; failed chains leave task data untouched.
        if (dirty) {
            const gitRoot = ignoreWanted === undefined ? null : findGitRoot(process.cwd());
            const ignoreFile = gitRoot ? path.join(gitRoot, ".gitignore") : null;
            let before: string | undefined;
            let after: string | undefined;
            if (ignoreFile) {
                if (fs.existsSync(ignoreFile) && !fs.lstatSync(ignoreFile).isFile()) fail("Expected a real .gitignore file.", "INVALID_DATA");
                before = fs.existsSync(ignoreFile) ? fs.readFileSync(ignoreFile, "utf8") : undefined;
                const eol = before?.includes("\r\n") ? "\r\n" : "\n";
                const lines = (before ?? "").split(/\r?\n/).filter(line => ![".todo", ".todo.lock"].includes(line.trim()));
                after = lines.join(eol);
                if (ignoreWanted) after += `${after && !after.endsWith(eol) ? eol : ""}.todo${eol}.todo.lock${eol}`;
                if (after !== (before ?? "")) atomicWrite(ignoreFile, after);
            }
            try {
                if (list) list.save();
                else fs.rmSync(path.resolve(".todo"), { recursive: true, force: true });
            } catch (error) {
                if (ignoreFile && after !== (before ?? "")) {
                    if (before === undefined) fs.rmSync(ignoreFile, { force: true });
                    else atomicWrite(ignoreFile, before);
                }
                throw error;
            }
        }
        return results;
    };
    return commands.some(command => !["--show", "--help", "--version"].includes(command.name)) ? withWriterLock(execute) : execute();
};

export const printResults = (results: Result[]): void => {
    for (const result of results) {
        if (result.help) console.log(result.help);
        else if (result.version) console.log(result.version);
        else if (result.todos) {
            console.log("Todo list:", result.listName);
            for (const done of [false, true]) {
                const todos = result.todos.filter(todo => (todo.status === "done") === done);
                if (!todos.length) continue;
                console.log(done ? "Done todos:" : "Open todos:");
                console.table(Object.fromEntries(todos.map(todo => [todo.index, {
                    ID: todo.id, Status: todo.status, Todo: todo.text,
                    ...(todo.status === "blocked" ? { Reason: todo.blocker, Next: todo.nextAction } : {}),
                }])));
            }
        } else if (result.todo) console.log(`${result.command}: ${result.todo.id} (${result.todo.status})`);
        else if (result.command === "create") console.log("Todo list created.");
        else if (result.command === "reset") console.log("Todo list deleted.");
        if (result.message) console.log(result.message);
    }
};
