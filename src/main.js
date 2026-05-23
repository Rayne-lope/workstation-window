const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');

let mainWindow;
let commandHistory = [];

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 720,
    backgroundColor: '#0F0F0F',
    show: false,
    titleBarStyle: 'default', // Standard titlebar on Windows
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // In production, load the built index.html. In dev, load Vite server
  if (app.isPackaged || process.env.NODE_ENV === 'production') {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ==========================================
// IPC HANDLERS
// ==========================================

// 1. Workspace Selection (Folder Picker)
ipcMain.handle('select-workspace', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Beads Project Folder',
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const selectedPath = result.filePaths[0];

  // Perform quick structural validations
  const hasGit = fs.existsSync(path.join(selectedPath, '.git'));
  const hasBeads = fs.existsSync(path.join(selectedPath, '.beads'));
  const hasAgentsFile = fs.existsSync(path.join(selectedPath, 'AGENTS.md'));

  // Verify if bd CLI is accessible by running bd --version
  const bdCheck = await executeShellCommand(selectedPath, 'bd --version', 5000);

  return {
    canceled: false,
    path: selectedPath,
    name: path.basename(selectedPath),
    hasGit,
    hasBeads,
    hasAgentsFile,
    bdAvailable: bdCheck.exitCode === 0,
    bdVersion: bdCheck.stdout.trim() || 'Unknown',
  };
});

// 2. Safe Shell Command Executor with Timeout
ipcMain.handle('run-bd-command', async (event, { workspacePath, args }) => {
  const command = `bd ${args.join(' ')}`;
  const timeoutMs = 15000; // 15s safety limit
  const result = await executeShellCommand(workspacePath, command, timeoutMs);

  // Append to debug log history
  const logEntry = {
    id: '_' + Math.random().toString(36).substr(2, 9),
    timestamp: new Date().toLocaleTimeString(),
    command,
    exitCode: result.exitCode,
    durationMs: result.durationMs,
    workingDirectory: workspacePath,
    stdout: result.stdout,
    stderr: result.stderr,
  };

  commandHistory.unshift(logEntry);
  if (commandHistory.length > 50) commandHistory.pop(); // Cap at 50 logs

  // Notify renderer of updated logs
  if (mainWindow) {
    mainWindow.webContents.send('debug-logs-updated', commandHistory);
  }

  return result;
});

// 3. Get Debug Command History
ipcMain.handle('get-debug-logs', () => {
  return commandHistory;
});

// 4. Read Sidecar Recurring Task JSON File
ipcMain.handle('read-recurring-sidecar', async (event, { workspacePath, issueId }) => {
  const sidecarPath = path.join(workspacePath, '.beads', 'recurring', `${issueId}.json`);
  try {
    if (fs.existsSync(sidecarPath)) {
      const data = fs.readFileSync(sidecarPath, 'utf8');
      return { success: true, data: JSON.parse(data) };
    }
    return { success: false, error: 'No sidecar file found' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 5. Write/Update Sidecar Recurring Task JSON File
ipcMain.handle('write-recurring-sidecar', async (event, { workspacePath, issueId, data }) => {
  const recurringDir = path.join(workspacePath, '.beads', 'recurring');
  const sidecarPath = path.join(recurringDir, `${issueId}.json`);
  try {
    if (!fs.existsSync(recurringDir)) {
      fs.mkdirSync(recurringDir, { recursive: true });
    }
    fs.writeFileSync(sidecarPath, JSON.stringify(data, null, 2), 'utf8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Helper function to execute shell command safely
function executeShellCommand(cwd, command, timeoutMs) {
  const startTime = Date.now();
  return new Promise((resolve) => {
    // Standard environment configuration (suppress paging PAGER=cat)
    const options = {
      cwd,
      timeout: timeoutMs,
      env: { ...process.env, PAGER: 'cat' }
    };

    exec(command, options, (error, stdout, stderr) => {
      const durationMs = Date.now() - startTime;
      const exitCode = error ? (error.code || 1) : 0;

      if (error && error.killed) {
        resolve({
          stdout: '',
          stderr: `[TIMEOUT ERROR]: Command execution exceeded the limit of ${timeoutMs / 1000}s and was terminated.`,
          exitCode: -1,
          durationMs,
        });
      } else {
        resolve({
          stdout: stdout.toString(),
          stderr: stderr.toString(),
          exitCode,
          durationMs,
        });
      }
    });
  });
}
