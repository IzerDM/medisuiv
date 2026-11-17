import { app, BrowserWindow, session } from 'electron'
import { join } from 'path'
import { registerIpc } from './ipc'
import { closeDb } from './db'
import { onDataChanged } from './events-bus'

let mainWindow: BrowserWindow | null = null

// Force French UI for Chromium widgets (date/time pickers show dd/mm/yyyy and 24 h).
app.commandLine.appendSwitch('lang', 'fr')

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'MédiSuivi',
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: !process.env['MEDISUIVI_SNAPSHOT']
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())
  if (!app.isPackaged && (process.env['MEDISUIVI_SNAPSHOT'] || process.env['MEDISUIVI_EVAL'])) devSnapshot(mainWindow)
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault())

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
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



if (!app.isPackaged && (process.env['MEDISUIVI_SNAPSHOT'] || process.env['MEDISUIVI_EVAL'])) app.disableHardwareAcceleration()
// Dev/test only: isolate data in another folder.
if (!app.isPackaged && process.env['MEDISUIVI_USERDATA']) app.setPath('userData', process.env['MEDISUIVI_USERDATA'])

app.whenReady().then(() => {
  blockNetwork()
  registerIpc()
  createWindow()
  // Tell the renderer to refresh whenever data changes (debounced).
  let pending: NodeJS.Timeout | null = null
  onDataChanged(() => {
    if (pending) return
    pending = setTimeout(() => {
      pending = null
      mainWindow?.webContents.send('data-changed')
    }, 150)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => closeDb())

/**
 * Dev-only helper used for automated visual checks:
 * MEDISUIVI_SNAPSHOT=<dir> MEDISUIVI_ROUTES="/,/patients" captures each route to a PNG then quits.
 */
function devSnapshot(win: BrowserWindow): void {
  const dir = process.env['MEDISUIVI_SNAPSHOT']
  const routes = dir ? (process.env['MEDISUIVI_ROUTES'] || '/').split(',') : []
  win.webContents.once('did-finish-load', async () => {
    const fs = await import('fs')
    const evalFile = process.env['MEDISUIVI_EVAL']
    if (evalFile) {
      try {
        const res = await win.webContents.executeJavaScript(fs.readFileSync(evalFile, 'utf8'))
        console.log('EVAL RESULT ' + JSON.stringify(res, null, 1))
      } catch (err) {
        console.log('EVAL ERROR ' + String(err))
      }
    }
    for (let i = 0; i < routes.length; i++) {
      if (routes[i] !== '=') await win.webContents.executeJavaScript(`window.location.hash = ${JSON.stringify(routes[i])}`)
      win.show()
      win.webContents.invalidate()
      await new Promise((r) => setTimeout(r, 1200))
      await win.webContents.executeJavaScript('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
      const img = await win.webContents.capturePage()
      fs.writeFileSync(join(dir!, `snap-${i}.png`), img.toPNG())
    }
    app.exit(0)
  })
}
