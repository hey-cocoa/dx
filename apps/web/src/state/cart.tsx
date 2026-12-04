import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Dish } from '../types'

export interface CartLine {
  dish: Dish
  quantity: number
}

interface CartContextValue {
  lines: CartLine[]
  add: (dish: Dish) => void
  decrease: (dishId: string) => void
  setQuantity: (dishId: string, quantity: number) => void
  clear: () => void
  totalCount: number
  totalKinds: number
}

const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = 'kitchen_cart_v1'

function loadCart(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CartLine[]) : []
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(loadCart)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines])

  const add = (dish: Dish) => {
    setLines((prev) => {
      const found = prev.find((l) => l.dish.id === dish.id)
      if (found) {
        return prev.map((l) => (l.dish.id === dish.id ? { ...l, quantity: l.quantity + 1 } : l))
      }
      return [...prev, { dish, quantity: 1 }]
    })
  }

  const decrease = (dishId: string) => {
    setLines((prev) =>
      prev.flatMap((l) => {
        if (l.dish.id !== dishId) return [l]
        return l.quantity <= 1 ? [] : [{ ...l, quantity: l.quantity - 1 }]
      }),
    )
  }

  const setQuantity = (dishId: string, quantity: number) => {
    setLines((prev) =>
      quantity <= 0
        ? prev.filter((l) => l.dish.id !== dishId)
        : prev.map((l) => (l.dish.id === dishId ? { ...l, quantity } : l)),
    )
  }

  const clear = () => setLines([])

  const totalCount = useMemo(() => lines.reduce((sum, l) => sum + l.quantity, 0), [lines])
  const totalKinds = lines.length

  const value: CartContextValue = { lines, add, decrease, setQuantity, clear, totalCount, totalKinds }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart 必须在 CartProvider 内使用')
  return ctx
}
