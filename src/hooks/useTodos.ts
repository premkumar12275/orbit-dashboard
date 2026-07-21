import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  getTodoLists,
  insertTodoList,
  deleteTodoList,
  getTodos,
  insertTodo,
  updateTodo,
  deleteTodo,
} from '../services/storageService'
import type { Todo, TodoList } from '../types'

// Lists and their items, in creation order (new entries append at the end,
// like writing on paper). Mutations return true on success.
export function useTodos(user: User) {
  const [lists, setLists] = useState<TodoList[]>([])
  const [todos, setTodos] = useState<Todo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [listsRes, todosRes] = await Promise.all([getTodoLists(), getTodos()])
      if (cancelled) return
      const firstError = listsRes.error ?? todosRes.error
      if (firstError) setError(firstError.message)
      setLists(listsRes.data ?? [])
      setTodos(todosRes.data ?? [])
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [user])

  const addList = useCallback(
    async (name: string) => {
      const { data, error } = await insertTodoList({ name, user_id: user.id })
      if (error || !data) {
        setError(error?.message ?? 'Could not create list')
        return false
      }
      setLists((prev) => [...prev, data])
      return true
    },
    [user],
  )

  const removeList = useCallback(async (id: string) => {
    const { error } = await deleteTodoList(id)
    if (error) {
      setError(error.message)
      return false
    }
    setLists((prev) => prev.filter((l) => l.id !== id))
    setTodos((prev) => prev.filter((t) => t.list_id !== id))
    return true
  }, [])

  const addTodo = useCallback(
    async (listId: string, text: string) => {
      const { data, error } = await insertTodo({ text, list_id: listId, user_id: user.id })
      if (error || !data) {
        setError(error?.message ?? 'Could not add item')
        return false
      }
      setTodos((prev) => [...prev, data])
      return true
    },
    [user],
  )

  const toggleTodo = useCallback(async (id: string, done: boolean) => {
    const { data, error } = await updateTodo(id, { done })
    if (error || !data) {
      setError(error?.message ?? 'Could not update item')
      return false
    }
    setTodos((prev) => prev.map((t) => (t.id === id ? data : t)))
    return true
  }, [])

  const removeTodo = useCallback(async (id: string) => {
    const { error } = await deleteTodo(id)
    if (error) {
      setError(error.message)
      return false
    }
    setTodos((prev) => prev.filter((t) => t.id !== id))
    return true
  }, [])

  return { lists, todos, loading, error, addList, removeList, addTodo, toggleTodo, removeTodo }
}
