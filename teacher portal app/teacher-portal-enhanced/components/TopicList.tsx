'use client'

import { Trash2, Image } from 'lucide-react'
import type { Topic } from '@/lib/types'

interface Props {
  topics: Topic[]
  selectedTopic: Topic | null
  onSelectTopic: (t: Topic) => void
  onDeleteTopic: (id: string) => void
}

export default function TopicList({ topics, selectedTopic, onSelectTopic, onDeleteTopic }: Props) {
  if (topics.length === 0) {
    return <p className="text-xs text-gray-400 text-center py-4">No topics yet</p>
  }

  return (
    <ul className="space-y-1">
      {topics.map((topic, idx) => (
        <li
          key={topic.id}
          onClick={() => onSelectTopic(topic)}
          className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
            selectedTopic?.id === topic.id
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          <span className={`text-xs font-mono font-bold w-5 shrink-0 ${selectedTopic?.id === topic.id ? 'text-indigo-400' : 'text-gray-300'}`}>{idx + 1}</span>
          <span className="flex-1 text-sm leading-snug font-medium line-clamp-2">{topic.title}</span>
          <button
            onClick={e => { e.stopPropagation(); onDeleteTopic(topic.id) }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-red-100 hover:text-red-500 text-gray-300 transition-all shrink-0"
          >
            <Trash2 size={13} />
          </button>
        </li>
      ))}
    </ul>
  )
}
