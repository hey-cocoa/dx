import { useState } from 'react'
import type { Dish } from '../types'

// 菜品缩略图：有 image_url 显示图片，加载失败或没有图时回退到 emoji
export default function DishThumb({ dish, className = '' }: { dish: Dish; className?: string }) {
  const [failed, setFailed] = useState(false)

  if (dish.image_url && !failed) {
    return (
      <img
        className={`dish-thumb ${className}`}
        src={dish.image_url}
        alt={dish.name}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    )
  }

  return <span className={`dish-thumb dish-thumb--emoji ${className}`}>{dish.emoji || '🍽️'}</span>
}
