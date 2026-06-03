const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const http = require('http');

let mainWindow;
let backendProcess;

// 自动更新：仅在打包后启用，更新服务器不可达时静默跳过，不影响正常使用。
function initAutoUpdater() {
  if (!app.isPackaged) {
    return;
  }

  // 默认禁用自动更新，避免未签名/测试发布源导致更新失败或回滚。
  // 仅当发布环境显式设置 STORYCRAFT_ENABLE_AUTO_UPDATE=1 时启用。
  if (process.env.STORYCRAFT_ENABLE_AUTO_UPDATE !== '1') {
    return;
  }

  let autoUpdater;
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch (err) {
    // electron-updater 未安装时跳过
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('error', () => {
    // 更新检查失败（如离线、更新服务器不可达）：静默忽略
  });

  autoUpdater.on('update-downloaded', async (info) => {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      buttons: ['立即重启更新', '稍后'],
      defaultId: 0,
      cancelId: 1,
      title: '发现新版本',
      message: `StoryCraft AI ${info.version} 已下载完成`,
      detail: '重启应用即可完成更新。',
    });
    if (result.response === 0) {
      app.isQuiting = true;
      autoUpdater.quitAndInstall();
    }
  });

  try {
    autoUpdater.checkForUpdates();
  } catch (err) {
    // 忽略更新检查异常
  }
}

function getBackendCommand() {
  if (app.isPackaged) {
    return {
      command: path.join(process.resourcesPath, 'backend', 'storycraft-backend.exe'),
      args: [],
    };
  }

  // 开发态优先使用仓库内 .venv，避免系统 Python 依赖不一致。
  const workspaceRoot = path.join(__dirname, '..');
  const venvCandidates = [
    path.join(workspaceRoot, '.venv', 'Scripts', 'python.exe'),
    path.join(workspaceRoot, 'backend', '.venv', 'Scripts', 'python.exe'),
  ];
  const venvPython = venvCandidates.find((p) => fs.existsSync(p));

  return {
    command: venvPython || 'python',
    args: [path.join(__dirname, '..', 'backend', 'desktop_server.py')],
  };
}

function waitForBackend(maxRetries = 60, intervalMs = 500) {
  return new Promise((resolve, reject) => {
    let retries = 0;

    const check = () => {
      const req = http.get('http://127.0.0.1:8000/api/health', (res) => {
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) {
          resolve(true);
          return;
        }
        res.resume();
        scheduleRetry();
      });

      req.on('error', scheduleRetry);
      req.setTimeout(1000, () => {
        req.destroy();
        scheduleRetry();
      });
    };

    const scheduleRetry = () => {
      retries += 1;
      if (retries >= maxRetries) {
        reject(new Error('Backend startup timed out'));
        return;
      }
      setTimeout(check, intervalMs);
    };

    check();
  });
}

function startBackend() {
  const { command, args } = getBackendCommand();

  backendProcess = spawn(command, args, {
    cwd: app.isPackaged ? process.resourcesPath : path.join(__dirname, '..'),
    env: {
      ...process.env,
      STORYCRAFT_HOST: '127.0.0.1',
      STORYCRAFT_PORT: '8000',
    },
    stdio: 'ignore',
    windowsHide: true,
  });

  backendProcess.on('error', (err) => {
    dialog.showErrorBox('后端启动失败', String(err));
    app.quit();
  });

  backendProcess.on('exit', (code) => {
    if (!app.isQuiting && code !== 0) {
      dialog.showErrorBox('后端异常退出', `退出码: ${code}`);
      app.quit();
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(process.resourcesPath, 'frontend', 'index.html'));
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'frontend', 'dist', 'index.html'));
  }
}

app.whenReady().then(async () => {
  startBackend();
  try {
    await waitForBackend();
    createWindow();
    initAutoUpdater();
  } catch (error) {
    dialog.showErrorBox('启动失败', '后端服务未就绪，请重试。');
    app.quit();
  }
});

app.on('before-quit', () => {
  app.isQuiting = true;
  if (backendProcess && !backendProcess.killed) {
    backendProcess.kill();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
