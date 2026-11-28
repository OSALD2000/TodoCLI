import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../dist/todo-cli.js", import.meta.url));

const run = (cwd, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
};
const read = (cwd) => JSON.parse(readFileSync(path.join(cwd, ".todo/todo.json"), "utf8"));

const directory = (t) => {
    const dir = mkdtempSync(path.join(tmpdir(), "todo-cli-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    return dir;
};

const json = (cwd, ...args) => {
    const result = run(cwd, "--json", ...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout).results;
};

test("todo list lifecycle", (t) => {
    const dir = mkdtempSync(path.join(tmpdir(), "todo-cli-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));

    assert.equal(run(dir, "--show").status, 1, "show without list fails");
    assert.equal(run(dir, "--create").status, 0);
    assert.equal(run(dir, "--create").status, 1, "second create fails");

    run(dir, "--add", "buy", "milk");
    run(dir, "--add", "write tests");
    assert.deepEqual(read(dir).todos.map(t => t.text), ["buy milk", "write tests"]);

    assert.equal(run(dir, "--done", "5").status, 1, "out-of-range done fails without crash");
    assert.equal(run(dir, "--delete", "-1").status, 1, "negative index is rejected");
    assert.equal(read(dir).todos.length, 2);

    assert.equal(run(dir, "--done", "0").status, 0);
    assert.deepEqual(read(dir).todos_done.map(t => t.text), ["buy milk"]);

    assert.equal(run(dir, "--hide", "0").status, 0);
    assert.equal(read(dir).todos_done[0].hidden, true, "hide keeps the todo");
    assert.doesNotMatch(run(dir, "--show", "-d").stdout, /buy milk/);
    assert.match(run(dir, "--show", "-hidden").stdout, /buy milk/);

    assert.equal(run(dir, "--delete", "-d", "0").status, 0);
    assert.equal(read(dir).todos_done.length, 0);

    assert.equal(run(dir, "--reset").status, 0);
    assert.equal(existsSync(path.join(dir, ".todo")), false);
});

test("gitignore handling", (t) => {
    const dir = mkdtempSync(path.join(tmpdir(), "todo-cli-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(path.join(dir, ".git"));
    const gitignore = () => readFileSync(path.join(dir, ".gitignore"), "utf8");

    run(dir, "--create", "-ig");
    assert.equal(gitignore(), ".todo\n.todo.lock\n");
    run(dir, "--ignore", "-n");
    assert.doesNotMatch(gitignore(), /\.todo/);
    run(dir, "--ignore");
    assert.match(gitignore(), /\.todo/);
    run(dir, "--reset");
    assert.doesNotMatch(gitignore(), /\.todo/);
});

test("no arguments shows help", () => {
    const result = run(tmpdir());
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Usage: todo-cli/);
});

test("IDs survive index shifts and changes return machine-readable results", (t) => {
    const dir = directory(t);
    json(dir, "--create");
    const [alpha, beta, gamma] = json(dir, "--add", "alpha", "--add", "beta", "--add", "gamma");
    assert.ok(beta.todo.id);
    assert.equal(json(dir, "--done", alpha.todo.id)[0].todo.status, "done");
    assert.equal(json(dir, "--done", beta.todo.id)[0].todo.id, beta.todo.id);
    assert.deepEqual(json(dir, "--show", "--open")[0].todos.map(t => t.id), [gamma.todo.id]);
    assert.equal(json(dir, "--hide", beta.todo.id)[0].todo.hidden, true);
    assert.equal(json(dir, "--delete", "-d", beta.todo.id)[0].todo.id, beta.todo.id);
    assert.deepEqual(read(dir).todos_done.map(t => t.id), [alpha.todo.id]);
});

test("blocked work records the reason and next action and can be reopened", (t) => {
    const dir = directory(t);
    json(dir, "--create");
    const id = json(dir, "--add", "Owner verifies native capture")[0].todo.id;
    const blocked = json(dir, "--block", id, "--reason", "Desktop access needed", "--next", "Owner checks the preview")[0].todo;
    assert.equal(blocked.status, "blocked");
    assert.equal(blocked.blocker, "Desktop access needed");
    assert.equal(blocked.nextAction, "Owner checks the preview");
    assert.equal(json(dir, "--show", "--blocked")[0].todos[0].id, id);
    assert.equal(json(dir, "--show", "--open")[0].todos[0].status, "blocked");
    assert.equal(json(dir, "--reopen", id)[0].todo.status, "open");
    assert.equal(json(dir, "--show", "--blocked")[0].todos.length, 0);
    json(dir, "--done", id);
    assert.equal(json(dir, "--reopen", id)[0].todo.status, "open");
    assert.equal(read(dir).todos_done.length, 0);
    assert.equal(read(dir).todos[0].blocker, undefined);
});

test("legacy lists are readable without changing their file until a mutation", (t) => {
    const dir = directory(t);
    run(dir, "--create");
    run(dir, "--add", "legacy task");
    const legacy = read(dir);
    delete legacy.todos[0].status;
    writeFileSync(path.join(dir, ".todo/todo.json"), JSON.stringify(legacy));
    const before = readFileSync(path.join(dir, ".todo/todo.json"), "utf8");
    const task = json(dir, "--show", "--open")[0].todos[0];
    assert.equal(task.id, legacy.todos[0].id);
    assert.equal(task.status, "open");
    assert.equal(readFileSync(path.join(dir, ".todo/todo.json"), "utf8"), before);
    json(dir, "--done", task.id);
    assert.equal(read(dir).todos_done[0].id, task.id);
});

test("invalid syntax and failed command chains leave existing data unchanged", (t) => {
    const dir = directory(t);
    run(dir, "--create");
    run(dir, "--add", "existing task");
    const file = path.join(dir, ".todo/todo.json");
    const before = readFileSync(file, "utf8");
    for (const args of [
        ["--done", "0", "--nonsense"],
        ["--add", "must not be saved", "--done", "999"],
        ["--done", "0", "--done", "999"],
        ["--done", "0", "extra argument"],
        ["--add", "new task", "--done"],
        ["--block", read(dir).todos[0].id, "--reason", "Missing next action"],
        ["--show", "--open", "-d"],
    ]) {
        const result = run(dir, "--json", ...args);
        assert.equal(result.status, 1, JSON.stringify(args));
        assert.equal(result.stdout, "", "failed transactions do not emit success results");
        assert.equal(typeof JSON.parse(result.stderr).error.message, "string");
        assert.equal(readFileSync(file, "utf8"), before, JSON.stringify(args));
    }
});

test("failed create chains do not create a list or change gitignore", (t) => {
    const dir = directory(t);
    mkdirSync(path.join(dir, ".git"));
    writeFileSync(path.join(dir, ".gitignore"), "existing\n");
    const result = run(dir, "--create", "-ig", "--add", "new task", "--done", "999");
    assert.equal(result.status, 1);
    assert.equal(existsSync(path.join(dir, ".todo")), false);
    assert.equal(readFileSync(path.join(dir, ".gitignore"), "utf8"), "existing\n");
});

test("literal option names can be used as task text", (t) => {
    const dir = directory(t);
    json(dir, "--create");
    const task = json(dir, "--add", "--", "Document", "--show", "and", "--json")[0].todo;
    assert.equal(task.text, "Document --show and --json");
});

test("a held lock rejects a writer without changing data and provides retry guidance", (t) => {
    const dir = directory(t);
    run(dir, "--create");
    const before = readFileSync(path.join(dir, ".todo/todo.json"), "utf8");
    writeFileSync(path.join(dir, ".todo.lock"), JSON.stringify({ pid: process.pid }));
    const result = run(dir, "--json", "--add", "must not overwrite");
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).error.code, "BUSY");
    assert.match(JSON.parse(result.stderr).error.message, /retry/i);
    assert.equal(readFileSync(path.join(dir, ".todo/todo.json"), "utf8"), before);
    assert.equal(json(dir, "--show", "--open")[0].todos.length, 0, "readers do not need the writer lock");
});

test("concurrent CLI writers either succeed or report BUSY without losing successful tasks", async (t) => {
    const dir = directory(t);
    run(dir, "--create");
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => new Promise((resolve, reject) => {
        const text = `parallel task ${i}`;
        const child = spawn(process.execPath, [cli, "--json", "--add", text], { cwd: dir });
        let stderr = "";
        child.stderr.on("data", chunk => { stderr += chunk; });
        child.on("error", reject);
        child.on("close", status => resolve({ text, status, stderr }));
    })));
    for (const result of results) {
        if (result.status === 0) assert.ok(read(dir).todos.some(t => t.text === result.text));
        else {
            assert.equal(result.status, 1);
            assert.equal(JSON.parse(result.stderr).error.code, "BUSY");
            assert.equal(run(dir, "--add", result.text).status, 0);
        }
    }
    assert.equal(read(dir).todos.length, 12);
    assert.equal(new Set(read(dir).todos.map(t => t.id)).size, 12);
    assert.equal(existsSync(path.join(dir, ".todo.lock")), false);
});

test("malformed task data is preserved when a write is attempted", (t) => {
    const dir = directory(t);
    run(dir, "--create");
    const file = path.join(dir, ".todo/todo.json");
    for (const corrupt of ['{"todos":[]}', '{"todos":', JSON.stringify({ ...read(dir), todos: [{ id: "bad", text: 4 }] })]) {
        writeFileSync(file, corrupt);
        const result = run(dir, "--json", "--add", "must not replace data");
        assert.equal(result.status, 1);
        assert.equal(JSON.parse(result.stderr).error.code, "INVALID_DATA");
        assert.equal(readFileSync(file, "utf8"), corrupt);
        assert.equal(existsSync(path.join(dir, ".todo.lock")), false);
    }
});

test("large JSON output is complete when captured through a pipe", (t) => {
    const dir = directory(t);
    run(dir, "--create");
    const data = read(dir);
    data.todos = Array.from({ length: 800 }, (_, i) => ({ id: `task-${i}`, text: `Task ${i} ${"details ".repeat(15)}`, date: new Date().toISOString(), hidden: false }));
    writeFileSync(path.join(dir, ".todo/todo.json"), JSON.stringify(data));
    assert.equal(json(dir, "--show", "--open")[0].todos.length, 800);
    assert.deepEqual(readdirSync(path.join(dir, ".todo")), ["todo.json"]);
});

test("a failed atomic replacement preserves the original tasks and releases the lock", (t) => {
    const dir = directory(t);
    run(dir, "--create");
    run(dir, "--add", "keep this task");
    const before = readFileSync(path.join(dir, ".todo/todo.json"), "utf8");
    const preload = path.join(dir, "fail-rename.cjs");
    writeFileSync(preload, `const fs = require('node:fs');
const rename = fs.renameSync;
fs.renameSync = (source, target) => {
  if (target.endsWith('todo.json')) throw new Error('Simulated replacement failure');
  return rename(source, target);
};`);
    const result = spawnSync(process.execPath, ["--require", preload, cli, "--json", "--add", "not committed"], { cwd: dir, encoding: "utf8" });
    if (result.error) throw result.error;
    assert.equal(result.status, 1);
    assert.match(JSON.parse(result.stderr).error.message, /replacement failure/);
    assert.equal(readFileSync(path.join(dir, ".todo/todo.json"), "utf8"), before);
    assert.deepEqual(readdirSync(path.join(dir, ".todo")), ["todo.json"]);
    assert.equal(existsSync(path.join(dir, ".todo.lock")), false);
    assert.equal(run(dir, "--add", "subsequent writer succeeds").status, 0);
});

test("version can be checked offline without a task list", (t) => {
    const dir = directory(t);
    assert.match(run(dir, "--version").stdout, /^\d+\.\d+\.\d+\n$/);
    assert.equal(typeof json(dir, "--version")[0].version, "string");
    assert.deepEqual(readdirSync(dir), []);
});

test("JSON is accepted after a command", (t) => {
    const dir = directory(t);
    const result = run(dir, "--create", "--json");
    assert.equal(result.status, 0, result.stderr);
    assert.ok(JSON.parse(result.stdout).results[0].listId);
});

test("missing task lists report the structured not-found code", (t) => {
    const dir = directory(t);
    const result = run(dir, "--json", "--show");
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).error.code, "NOT_FOUND");
    assert.deepEqual(readdirSync(dir), []);
});

test("duplicate list creation preserves the original list", (t) => {
    const dir = directory(t);
    const original = json(dir, "--create")[0];
    const result = run(dir, "--json", "--create");
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).error.code, "EXISTS");
    assert.equal(json(dir, "--show")[0].listId, original.listId);
});

test("short task text aborts a pending create", (t) => {
    const dir = directory(t);
    const result = run(dir, "--json", "--create", "--add", " x ");
    assert.equal(result.status, 1);
    assert.match(JSON.parse(result.stderr).error.message, /at least 2 characters/);
    assert.deepEqual(readdirSync(dir), []);
});

test("task counts include hidden work in the completed total", (t) => {
    const dir = directory(t);
    json(dir, "--create");
    const [, blocked, completed] = json(dir, "--add", "Open task", "--add", "Blocked task", "--add", "Completed task");
    json(dir, "--block", blocked.todo.id, "--reason", "Waiting", "--next", "Retry");
    json(dir, "--done", completed.todo.id, "--hide", completed.todo.id);
    const view = json(dir, "--show")[0];
    assert.deepEqual(view.counts, { open: 1, blocked: 1, done: 1 });
    assert.equal(view.todos.length, 2);
});

test("reopening a hidden task restores its visibility", (t) => {
    const dir = directory(t);
    json(dir, "--create");
    const { id } = json(dir, "--add", "Return to queue")[0].todo;
    json(dir, "--done", id, "--hide", id, "--reopen", id);
    const task = json(dir, "--show")[0].todos[0];
    assert.equal(task.id, id);
    assert.equal(task.status, "open");
    assert.equal(task.hidden, false);
});

test("completing blocked work clears stale blocker details", (t) => {
    const dir = directory(t);
    json(dir, "--create");
    const { id } = json(dir, "--add", "Await feedback")[0].todo;
    json(dir, "--block", id, "--reason", "Waiting", "--next", "Follow up");
    const task = json(dir, "--done", id)[0].todo;
    assert.equal(task.status, "done");
    assert.equal(task.blocker, undefined);
    assert.equal(task.nextAction, undefined);
});

test("duplicate stored task IDs are rejected without rewriting data", (t) => {
    const dir = directory(t);
    json(dir, "--create", "--add", "Unique task");
    const list = read(dir);
    list.todos.push({ ...list.todos[0] });
    const file = path.join(dir, ".todo/todo.json");
    const original = JSON.stringify(list);
    writeFileSync(file, original);
    const result = run(dir, "--json", "--add", "Extra task");
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).error.code, "INVALID_DATA");
    assert.equal(readFileSync(file, "utf8"), original);
});

test("invalid persisted dates produce a data error", (t) => {
    const dir = directory(t);
    json(dir, "--create", "--add", "Check date");
    const list = read(dir);
    list.todos[0].date = "invalid";
    writeFileSync(path.join(dir, ".todo/todo.json"), JSON.stringify(list));
    const result = run(dir, "--json", "--show");
    assert.equal(result.status, 1);
    assert.equal(JSON.parse(result.stderr).error.code, "INVALID_DATA");
});

test("nested task lists register ignore patterns at the Git root", (t) => {
    const dir = directory(t);
    mkdirSync(path.join(dir, ".git"));
    const nested = path.join(dir, "nested");
    mkdirSync(nested);
    json(nested, "--create", "-ig");
    assert.equal(readFileSync(path.join(dir, ".gitignore"), "utf8"), ".todo\n.todo.lock\n");
    assert.equal(existsSync(path.join(nested, ".gitignore")), false);
    assert.equal(existsSync(path.join(nested, ".todo", "todo.json")), true);
});

test("removing TodoCLI ignore entries preserves existing patterns", (t) => {
    const dir = directory(t);
    mkdirSync(path.join(dir, ".git"));
    const file = path.join(dir, ".gitignore");
    writeFileSync(file, "build/\n*.log\n");
    json(dir, "--create", "-ig");
    json(dir, "--ignore", "-n");
    assert.equal(readFileSync(file, "utf8"), "build/\n*.log\n");
});
