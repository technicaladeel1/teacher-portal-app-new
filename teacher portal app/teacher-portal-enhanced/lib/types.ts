export interface Teacher {
  id: string
  email: string
  name: string
  created_at: string
}

export interface Book {
  id: string
  teacher_id: string
  title: string
  pdf_url: string
  pdf_pathname: string | null
  created_at: string
}

export interface Topic {
  id: string
  book_id: string
  title: string
  order_index: number
  created_at: string
}

export interface Infographic {
  id: string
  topic_id: string
  image_url: string
  image_pathname: string | null
  created_at: string
  updated_at: string
}
