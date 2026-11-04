import { randomUUID } from "crypto";
import * as fs from "fs";
import path from "path";
import { fail } from "../utils/fail";
import { atomicWrite } from "../utils/storage";
import { View } from "./Comand";

export interface Todo {
    id: string;
    text: string;
    date: string;
    hidden: boolean;
    status: "open" | "blocked" | "done";
    blocker?: string;
    nextAction?: string;
}
const todoFile = () => path.resolve(".todo/todo.json");

export class TodoList {
    private todos: Todo[] = [];
    private todos_done: Todo[] = [];
    public gitignore = false;
    constructor(public id: string, public list_name: string) { }

    public static load(): TodoList {
        try {
            if (!fs.lstatSync(path.resolve(".todo")).isDirectory() || !fs.lstatSync(todoFile()).isFile()) throw new Error("Expected a real .todo directory and todo.json file.");
            const data = JSON.parse(fs.readFileSync(todoFile(), "utf8"));
            if (!data || typeof data.id !== "string" || !data.id || typeof data.list_name !== "string" || typeof data.gitignore !== "boolean"
                || !Array.isArray(data.todos) || !Array.isArray(data.todos_done)) throw new Error("Invalid list fields.");
            const ids = new Set<string>();
            const normalize = (task: Todo, done: boolean): Todo => {
                if (!task || typeof task.id !== "string" || !task.id || ids.has(task.id) || typeof task.text !== "string"
                    || task.text.trim().length < 2 || typeof task.date !== "string" || !Number.isFinite(Date.parse(task.date))
                    || (task.hidden !== undefined && typeof task.hidden !== "boolean")
                    || (task.status !== undefined && !["open", "blocked", "done"].includes(task.status))
                    || (!done && task.status === "done")
                    || (task.status === "blocked" && (typeof task.blocker !== "string" || !task.blocker.trim() || typeof task.nextAction !== "string" || !task.nextAction.trim()))) throw new Error("Invalid or duplicate task fields.");
                ids.add(task.id);
                return { ...task, hidden: task.hidden ?? false, status: done ? "done" : task.status ?? "open" };
            };
            const list = new TodoList(data.id, data.list_name);
            list.gitignore = data.gitignore;
            list.todos = data.todos.map((task: Todo) => normalize(task, false));
            list.todos_done = data.todos_done.map((task: Todo) => normalize(task, true));
            return list;
        } catch (error) {
            return fail(`Cannot read todo data; file left unchanged: ${error instanceof Error ? error.message : error}`, "INVALID_DATA");
        }
    }
    public static create(name: string): TodoList { return new TodoList(randomUUID(), name); }

    private index(target: string, list: Todo[]): number {
        const index = /^\d+$/.test(target) ? Number(target) : list.findIndex(todo => todo.id === target);
        if (!Number.isSafeInteger(index) || index < 0 || index >= list.length) fail(`Task not found: ${target}`, "NOT_FOUND");
        return index;
    }
    public addTodo(text: string): Todo {
        if (text.trim().length < 2) fail("Todo text needs at least 2 characters.");
        const todo: Todo = { id: randomUUID(), text: text.trim(), date: new Date().toISOString(), hidden: false, status: "open" };
        this.todos.push(todo);
        return todo;
    }
    public deleteTodo(target: string, done = false): Todo {
        const list = done ? this.todos_done : this.todos;
        return list.splice(this.index(target, list), 1)[0];
    }
    public done(target: string): Todo {
        const todo = this.deleteTodo(target);
        todo.status = "done";
        todo.date = new Date().toISOString();
        delete todo.blocker;
        delete todo.nextAction;
        this.todos_done.push(todo);
        return todo;
    }
    public hideTodo(target: string): Todo {
        const todo = this.todos_done[this.index(target, this.todos_done)];
        todo.hidden = true;
        return todo;
    }
    public block(target: string, blocker: string, nextAction: string): Todo {
        const todo = this.todos[this.index(target, this.todos)];
        todo.status = "blocked";
        todo.blocker = blocker;
        todo.nextAction = nextAction;
        return todo;
    }
    public reopen(target: string): Todo {
        const todo = this.todos.find(todo => todo.id === target) ?? this.deleteTodo(target, true);
        if (!this.todos.includes(todo)) this.todos.push(todo);
        todo.status = "open";
        todo.hidden = false;
        delete todo.blocker;
        delete todo.nextAction;
        return todo;
    }
    public save(): void {
        const directory = path.resolve(".todo");
        const created = !fs.existsSync(directory);
        if (created) fs.mkdirSync(directory, { mode: 0o700 });
        try { atomicWrite(todoFile(), JSON.stringify(this, null, 2) + "\n"); }
        catch (error) {
            if (created && fs.readdirSync(directory).length === 0) fs.rmdirSync(directory);
            throw error;
        }
    }
    public snapshot(view: View = "all") {
        const done = this.todos_done.filter(todo => view === "hidden" || !todo.hidden);
        const todos = view === "open" ? this.todos : view === "blocked" ? this.todos.filter(todo => todo.status === "blocked")
            : view === "done" || view === "hidden" ? done : [...this.todos, ...done];
        return structuredClone({ listId: this.id, listName: this.list_name, todos: todos.map(todo => ({ ...todo, index: (todo.status === "done" ? this.todos_done : this.todos).indexOf(todo) })),
            counts: { open: this.todos.filter(todo => todo.status === "open").length, blocked: this.todos.filter(todo => todo.status === "blocked").length, done: this.todos_done.length } });
    }
}
