import type { QbTodoApi } from '../../preload'

declare global {
  interface Window {
    qbtodo: QbTodoApi
  }
}

export {}

