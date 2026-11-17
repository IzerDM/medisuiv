import type { Api, ApiEvents } from '../shared/api'

declare global {
  interface Window {
    api: Api
    apiEvents: ApiEvents
  }
}
export {}
