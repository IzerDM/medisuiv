import { BrowserWindow } from 'electron'
import { getSetting, setSetting } from './db'

export type WindowTheme = 'light' | 'dark'

/** Height of the strip the window buttons sit in; the renderer reserves the same height. */
export const TITLE_BAR_HEIGHT = 40

export function savedTheme(): WindowTheme {
  try {
    return getSetting('ui_theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light' // database not open yet
  }
}

export function titleBarOverlay(theme: WindowTheme): Electron.TitleBarOverlayOptions {
  return {
    color: '#00000000', // transparent: the glass background shows through
    symbolColor: theme === 'dark' ? '#cdd6e2' : '#334155',
    height: TITLE_BAR_HEIGHT
  }
}

export function applyWindowTheme(theme: WindowTheme): void {
  setSetting('ui_theme', theme)
  for (const w of BrowserWindow.getAllWindows()) {
    w.setTitleBarOverlay(titleBarOverlay(theme))
    w.setBackgroundColor(theme === 'dark' ? '#0a1424' : '#d7e7f6')
  }
}
