import type { OmniShiftApi } from './index'

declare global {
  interface Window {
    omnishift: OmniShiftApi
  }
}

export {}

