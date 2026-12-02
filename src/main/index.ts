import { savedTheme, titleBarOverlay } from './window-theme'
import { app, BrowserWindow, Menu, Tray, dialog, nativeImage, session } from 'electron'
import { join, sep } from 'path'
import iconPath from '../../resources/icon.png?asset'
import trayPath from '../../resources/tray.png?asset'
import { registerIpc } from './ipc'
import { closeDb, getDb, getSetting, setSetting } from './db'
import { onDataChanged } from './events-bus'
import { HIDDEN_ARG, initAutoStart } from './app-settings'
import { startScheduler, stopScheduler } from './scheduler'
import { devSnapshot } from './dev-snapshot'

// Icons are unpacked from the asar archive: Windows needs real files for the tray and notifications.
const unpacked = (p: string): string => p.replace(`app.asar${sep}`, `app.asar.unpacked${sep}`)
const iconAsset = unpacked(iconPath)
const trayAsset = unpacked(trayPath)

const isTestRun = !app.isPackaged && !!(process.env['MEDISUIVI_SNAPSHOT'] || process.env['MEDISUIVI_EVAL'])

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false
let pendingPath: string | null = null

// Force French UI for Chromium widgets (date/time pickers show dd/mm/yyyy and 24 h).
app.commandLine.appendSwitch('lang', 'fr')
if (isTestRun) app.disableHardwareAcceleration()
// Dev/test only: isolate data in another folder.
if (!app.isPackaged && process.env['MEDISUIVI_USERDATA']) app.setPath('userData', process.env['MEDISUIVI_USERDATA'])

// Required for native notifications on Windows (must match electron-builder appId).
// In a dev checkout there is no Start Menu shortcut with this id, so Electron's own id is used.
app.setAppUserModelId(app.isPackaged ? 'ma.medisuivi.app' : process.execPath)

function createWindow(startHidden: boolean): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'MédiSuivi',
    icon: iconAsset,
    // No Windows title bar (icon + title): the page draws to the top edge and the
    // native minimise / maximise / close buttons float over it, recoloured per theme.
    titleBarStyle: 'hidden',
    titleBarOverlay: titleBarOverlay(savedTheme()),
    backgroundColor: savedTheme() === 'dark' ? '#0a1424' : '#d7e7f6',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: !isTestRun
    }
  })
  Menu.setApplicationMenu(null)

  mainWindow.on('ready-to-show', () => {
    if (!startHidden) mainWindow?.show()
  })
  if (isTestRun) devSnapshot(mainWindow)

  mainWindow.webContents.on('did-finish-load', () => {
    if (pendingPath) {
      mainWindow?.webContents.send('navigate', pendingPath)
      pendingPath = null
    }
  })

  // Closing the window keeps MédiSuivi running in the tray (reminders keep working).
  mainWindow.on('close', (e) => {
    if (isQuitting) return
    e.preventDefault()
    mainWindow?.hide()
    if (getSetting('tray_hint_shown') !== '1' && tray) {
      tray.displayBalloon({
        iconType: 'info',
        title: 'MédiSuivi reste actif',
        content: 'MédiSuivi continue de surveiller les rendez-vous ici. Clic droit sur l’icône puis « Quitter » pour le fermer.'
      })
      setSetting('tray_hint_shown', '1')
    }
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault())

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

/** Shows (and optionally navigates) the main window. */
function showWindow(path?: string): void {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
  if (path) {
    if (mainWindow.webContents.isLoading()) pendingPath = path
    else mainWindow.webContents.send('navigate', path)
  }
}

function createTray(): void {
  const image = nativeImage.createFromPath(trayAsset).resize({ width: 16, height: 16 })
  tray = new Tray(image)
  tray.setToolTip('MédiSuivi')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Ouvrir MédiSuivi', click: () => showWindow() },
      { type: 'separator' },
      {
        label: 'Quitter',
        click: () => {
          isQuitting = true
          app.quit()
        }
      }
    ])
  )
  tray.on('click', () => showWindow())
  tray.on('double-click', () => showWindow())
}

/** Hard offline guarantee: cancel every request that is not local. */
function blockNetwork(): void {
  const devUrl = !app.isPackaged ? process.env['ELECTRON_RENDERER_URL'] : undefined
  const devOrigin = devUrl ? new URL(devUrl).origin : null
  const devWs = devOrigin ? devOrigin.replace(/^http/, 'ws') : null
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url
    const local =
      url.startsWith('file:') ||
      url.startsWith('devtools:') ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('chrome-extension:') ||
      (devOrigin !== null && url.startsWith(devOrigin)) ||
      (devWs !== null && url.startsWith(devWs))
    callback({ cancel: !local })
  })
}

// Only one MédiSuivi at a time: a second launch just shows the existing window.
if (!isTestRun && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => showWindow())

  app.whenReady().then(() => {
    blockNetwork()
    try {
      getDb()
    } catch (err) {
      dialog.showErrorBox('MédiSuivi — base de données', `Impossible d’ouvrir la base de données.\n\n${err instanceof Error ? err.message : String(err)}`)
      app.exit(1)
      return
    }
    registerIpc()
    initAutoStart()

    const startHidden = process.argv.includes(HIDDEN_ARG) && !isTestRun
    createWindow(startHidden)
    if (!isTestRun) createTray()

    // Tell the renderer to refresh whenever data changes (debounced).
    let pending: NodeJS.Timeout | null = null
    onDataChanged(() => {
      if (pending) return
      pending = setTimeout(() => {
        pending = null
        mainWindow?.webContents.send('data-changed')
      }, 150)
    })

    startScheduler({ icon: iconAsset, getWindow: () => mainWindow, showWindow })
  })
}

// Keep running in the tray when the window is closed.
app.on('window-all-closed', () => {
  /* stay alive for reminders */
})

app.on('before-quit', () => {
  isQuitting = true
  stopScheduler()
})

app.on('will-quit', () => closeDb())
