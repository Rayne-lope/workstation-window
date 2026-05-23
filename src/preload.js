const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Folder pick & validate
  selectWorkspace: () => ipcRenderer.invoke('select-workspace'),

  // Beads CLI execution
  runBdCommand: (workspacePath, args) => 
    ipcRenderer.invoke('run-bd-command', { workspacePath, args }),

  // Sidecar file managers (Durable recurring task metadata)
  readRecurringSidecar: (workspacePath, issueId) =>
    ipcRenderer.invoke('read-recurring-sidecar', { workspacePath, issueId }),
  
  writeRecurringSidecar: (workspacePath, issueId, data) =>
    ipcRenderer.invoke('write-recurring-sidecar', { workspacePath, issueId, data }),

  // Debug log listener & retrieval
  getDebugLogs: () => ipcRenderer.invoke('get-debug-logs'),
  onDebugLogsUpdated: (callback) => {
    const subscription = (event, logs) => callback(logs);
    ipcRenderer.on('debug-logs-updated', subscription);
    return () => {
      ipcRenderer.removeListener('debug-logs-updated', subscription);
    };
  }
});
