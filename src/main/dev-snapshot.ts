import { app, type BrowserWindow } from 'electron'
import { join } from 'path'

/**
 * Dev-only helper used for automated visual checks:
 * MEDISUIVI_SNAPSHOT=<dir> MEDISUIVI_ROUTES="/,/patients" captures each route to a PNG then quits.
 */
export function devSnapshot(win: BrowserWindow): void {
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
      await new Promise((r) => setTimeout(r, Number(process.env['MEDISUIVI_SNAP_WAIT'] || 1200)))
      await win.webContents.executeJavaScript('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
      const img = await win.webContents.capturePage()
      fs.writeFileSync(join(dir!, `snap-${i}.png`), img.toPNG())
    }
    const hold = Number(process.env['MEDISUIVI_HOLD'] || 0)
    if (hold) await new Promise((r) => setTimeout(r, hold))
    app.exit(0)
  })
}
