import { useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { CheckCircle2, Circle, ListTodo, Plus, Trash2, X } from 'lucide-react'
import { useTodos } from '../hooks/useTodos'
import { matchesWords } from '../utils/search'
import Highlight from './Highlight'
import type { Todo, TodoList } from '../types'

interface TodoPanelProps {
  user: User
  searchWords: string[]
}

export default function TodoPanel({ user, searchWords }: TodoPanelProps) {
  const { lists, todos, loading, error, addList, removeList, addTodo, toggleTodo, removeTodo } =
    useTodos(user)
  const [newListName, setNewListName] = useState('')

  const searching = searchWords.length > 0

  // An item matches if the words are found across its text and its list's
  // name; a whole list matching by name keeps all its items visible.
  const visibleLists = lists
    .map((list) => ({
      list,
      todos: todos.filter(
        (t) => t.list_id === list.id && matchesWords(searchWords, t.text, list.name),
      ),
    }))
    .filter(({ list, todos: listTodos }) =>
      searching ? listTodos.length > 0 || matchesWords(searchWords, list.name) : true,
    )

  async function handleAddList(e: FormEvent) {
    e.preventDefault()
    const name = newListName.trim()
    if (!name) return
    if (await addList(name)) setNewListName('')
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-4 space-y-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <ListTodo className="w-4 h-4 text-indigo-600" /> To-do lists
      </h2>

      <form onSubmit={handleAddList} className="flex gap-2">
        <input
          value={newListName}
          onChange={(e) => setNewListName(e.target.value)}
          placeholder="New list name…"
          className="flex-1 min-w-0 rounded-lg border border-stone-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!newListName.trim()}
          title="Create list"
          className="rounded-lg bg-indigo-600 text-white px-3 hover:bg-indigo-700 disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-stone-400">Loading…</p>
      ) : visibleLists.length === 0 ? (
        <p className="text-sm text-stone-400">
          {searching ? 'No matching to-dos.' : 'Create a list to start adding to-dos.'}
        </p>
      ) : (
        visibleLists.map(({ list, todos: listTodos }) => (
          <ListBlock
            key={list.id}
            list={list}
            todos={listTodos}
            searchWords={searchWords}
            onAddTodo={addTodo}
            onToggle={toggleTodo}
            onRemoveTodo={removeTodo}
            onRemoveList={removeList}
          />
        ))
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

interface ListBlockProps {
  list: TodoList
  todos: Todo[]
  searchWords: string[]
  onAddTodo: (listId: string, text: string) => Promise<boolean>
  onToggle: (id: string, done: boolean) => Promise<boolean>
  onRemoveTodo: (id: string) => Promise<boolean>
  onRemoveList: (id: string) => Promise<boolean>
}

function ListBlock({
  list,
  todos,
  searchWords,
  onAddTodo,
  onToggle,
  onRemoveTodo,
  onRemoveList,
}: ListBlockProps) {
  const [text, setText] = useState('')
  const [confirming, setConfirming] = useState(false)

  const openTodos = todos.filter((t) => !t.done)
  const doneTodos = todos.filter((t) => t.done)

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    if (await onAddTodo(list.id, trimmed)) setText('')
  }

  return (
    <div className="border-t border-stone-100 pt-3">
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-sm font-semibold text-stone-700">
          <Highlight text={list.name} words={searchWords} />{' '}
          <span className="text-xs font-normal text-stone-400">{openTodos.length}</span>
        </h3>
        {confirming ? (
          <span className="flex items-center gap-2 text-xs">
            <button
              onClick={() => onRemoveList(list.id)}
              className="text-red-600 font-medium hover:underline"
            >
              Delete list
            </button>
            <button onClick={() => setConfirming(false)} className="text-stone-500 hover:underline">
              Cancel
            </button>
          </span>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            title="Delete list"
            className="p-1 rounded text-stone-300 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <ul className="space-y-1">
        {[...openTodos, ...doneTodos].map((todo) => (
          <li key={todo.id} className="group/todo flex items-start gap-2">
            <button
              onClick={() => onToggle(todo.id, !todo.done)}
              title={todo.done ? 'Mark as not done' : 'Mark as done'}
              className="mt-0.5 shrink-0 text-stone-300 hover:text-indigo-600"
            >
              {todo.done ? (
                <CheckCircle2 className="w-4 h-4 text-indigo-500" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
            </button>
            <span
              className={`min-w-0 flex-1 text-sm leading-snug break-words ${
                todo.done ? 'line-through text-stone-400' : 'text-stone-700'
              }`}
            >
              <Highlight text={todo.text} words={searchWords} />
            </span>
            <button
              onClick={() => onRemoveTodo(todo.id)}
              title="Delete item"
              className="opacity-0 group-hover/todo:opacity-100 shrink-0 p-0.5 rounded text-stone-300 hover:text-red-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={handleAdd} className="flex gap-2 mt-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add an item…"
          className="flex-1 min-w-0 rounded-lg border border-stone-200 px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          title="Add item"
          className="rounded-lg text-indigo-600 hover:bg-indigo-50 px-2 disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>
    </div>
  )
}
