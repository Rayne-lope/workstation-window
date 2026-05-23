import React, { useState, useEffect } from 'react';
import { 
  Folder, RefreshCw, AlertCircle, CheckCircle, 
  Terminal, Shield, Play, Copy, X, 
  Clock, CheckSquare, Award, HelpCircle, CornerDownRight
} from 'lucide-react';

export default function App() {
  const [workspace, setWorkspace] = useState(null);
  const [issues, setIssues] = useState([]);
  const [readyIssueIds, setReadyIssueIds] = useState(new Set());
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [recurringData, setRecurringData] = useState(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [debugLogs, setDebugLogs] = useState([]);
  const [isCopied, setIsCopied] = useState(false);

  // Load initial logs
  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.getDebugLogs().then(setDebugLogs);
      
      const unsubscribe = window.electronAPI.onDebugLogsUpdated((updatedLogs) => {
        setDebugLogs(updatedLogs);
      });
      return unsubscribe;
    }
  }, []);

  const handleSelectFolder = async () => {
    if (!window.electronAPI) {
      alert("Running in browser mockup - select folder is macOS/Windows native only.");
      return;
    }

    try {
      setIsLoading(true);
      const res = await window.electronAPI.selectWorkspace();
      if (!res.canceled) {
        setWorkspace(res);
        if (res.bdAvailable && res.hasBeads) {
          await reloadIssues(res.path);
        } else {
          setIssues([]);
          setReadyIssueIds(new Set());
          setError(res.hasBeads ? "bd CLI is not installed or accessible." : "This is not a Beads project workspace (.beads/ folder missing).");
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const reloadIssues = async (path = workspace?.path) => {
    if (!path || !window.electronAPI) return;

    try {
      setIsLoading(true);
      setError(null);

      // Run `bd list --json`
      const listRes = await window.electronAPI.runBdCommand(path, ['list', '--json']);
      if (listRes.exitCode === 0) {
        const decodedIssues = JSON.parse(listRes.stdout);
        setIssues(decodedIssues);
      } else {
        throw new Error(listRes.stderr || "Failed to load issues");
      }

      // Run `bd ready --json`
      const readyRes = await window.electronAPI.runBdCommand(path, ['ready', '--json']);
      if (readyRes.exitCode === 0) {
        const decodedReady = JSON.parse(readyRes.stdout);
        const readyIds = new Set(decodedReady.map(issue => issue.id));
        setReadyIssueIds(readyIds);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Safe mutations via bd CLI wrapper
  const handleClaimIssue = async (issueId) => {
    if (!workspace?.path) return;
    setIsLoading(true);
    const res = await window.electronAPI.runBdCommand(workspace.path, ['update', issueId, '--claim']);
    if (res.exitCode === 0) {
      await reloadIssues();
      // Update selected issue detail
      const updated = issues.find(i => i.id === issueId);
      if (updated) setSelectedIssue({ ...updated, status: 'in_progress' });
    } else {
      alert(`Claim failed: ${res.stderr}`);
    }
    setIsLoading(false);
  };

  const handleCloseIssue = async (issueId, reason) => {
    if (!workspace?.path || !reason) return;
    setIsLoading(true);
    const res = await window.electronAPI.runBdCommand(workspace.path, ['close', issueId, '--reason', reason]);
    if (res.exitCode === 0) {
      await reloadIssues();
      setSelectedIssue(null);
    } else {
      alert(`Close failed: ${res.stderr}`);
    }
    setIsLoading(false);
  };

  const handleSelectIssue = async (issue) => {
    setSelectedIssue(issue);
    setRecurringData(null);
    
    // Check if sidecar recurring file exists
    if (window.electronAPI && workspace?.path) {
      const sidecar = await window.electronAPI.readRecurringSidecar(workspace.path, issue.id);
      if (sidecar.success) {
        setRecurringData(sidecar.data);
      }
    }
  };

  // Prompt Generator Context Copy (Agent Integration helper)
  const copyAgentPrompt = (issue) => {
    const prompt = `--- AI AGENT RUNTIME TASK CONTEXT ---
Issue ID: ${issue.id}
Title: ${issue.title}
Status: ${issue.status || 'open'}
Priority: P${issue.priority ?? 2}
Type: ${issue.issueType || 'task'}
Description: ${issue.description || 'No description provided.'}

INSTRUCTION: Please review the active worktree and execute the changes necessary to fulfill this issue. Once complete, make sure to compile the changes and run all local tests to ensure maximum software stability.
--------------------------------------`;
    navigator.clipboard.writeText(prompt);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Helper for rendering tags/chips matching Priority
  const renderPriorityTag = (prio) => {
    const pVal = prio ?? 2;
    if (pVal === 0 || pVal === 1) {
      return <span className="bg-[#1A1108] text-craft-gold border border-[#3A2F0A] px-2 py-0.5 rounded-sm text-xxs font-bold uppercase">P{pVal} High</span>;
    }
    if (pVal === 2) {
      return <span className="bg-craft-card text-craft-secondary border border-craft-border px-2 py-0.5 rounded-sm text-xxs font-bold uppercase">P2 Medium</span>;
    }
    return <span className="bg-[#111111] text-[#555555] border border-craft-border px-2 py-0.5 rounded-sm text-xxs font-bold uppercase">P{pVal} Low</span>;
  };

  // Helper for rendering task type
  const renderTypeTag = (type) => {
    const t = type?.toLowerCase() || 'task';
    const styles = {
      feature: 'bg-[#0F1A1F] text-craft-info border-[#0F2535]',
      bug: 'bg-[#1F0F0F] text-craft-danger border-[#3A0A0A]',
      chore: 'bg-[#1A0F1A] text-craft-purple border-[#2E1A40]'
    };
    const style = styles[t] || 'bg-craft-surface text-craft-secondary border-craft-border';
    return (
      <span className={`px-2 py-0.5 rounded-sm text-xxs font-bold border uppercase ${style}`}>
        {t}
      </span>
    );
  };

  // Kanban Column State Mapper (Section 5 of prd)
  const columns = [
    { id: 'backlog', title: 'Backlog', color: '#555555' },
    { id: 'ready', title: 'Ready', color: '#ECC864' },
    { id: 'inProgress', title: 'In Progress', color: '#D8B4FE' },
    { id: 'blocked', title: 'Blocked', color: '#FB923C' },
    { id: 'done', title: 'Done', color: '#86EFAC' }
  ];

  const getIssuesForColumn = (colId) => {
    return issues.filter(issue => {
      const isClosed = issue.status === 'closed';
      if (isClosed) return colId === 'done';

      const isBlocked = issue.status === 'blocked';
      if (isBlocked) return colId === 'blocked';

      const isInProgress = issue.status === 'in_progress';
      if (isInProgress) return colId === 'inProgress';

      const isReady = readyIssueIds.has(issue.id);
      if (isReady) return colId === 'ready';

      // Fallback to backlog for any other open / default tasks
      return colId === 'backlog';
    }).sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2));
  };

  return (
    <div className="flex h-screen flex-col bg-craft-bg overflow-hidden font-body text-craft-primary">
      
      {/* 1. Header (Estetika Premium Craftboard) */}
      <header className="flex h-16 items-center justify-between border-b border-craft-borderSoft bg-craft-surface px-6">
        <div className="flex items-center gap-4">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-craft-gold">
            Workstation <span className="text-[#F0ECE4] font-medium font-body text-lg">Beads</span>
          </h1>
          {workspace && (
            <div className="flex items-center gap-2 rounded-md bg-craft-bg border border-craft-border px-3 py-1 text-sm text-craft-secondary">
              <span className="h-2 w-2 rounded-full bg-craft-success"></span>
              <span className="font-semibold text-[#F0ECE4]">{workspace.name}</span>
              <span className="text-xxs text-[#555555] font-mono">{workspace.path}</span>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={handleSelectFolder}
            className="flex items-center gap-2 rounded-md bg-craft-gold text-craft-bg px-4 py-1.5 text-sm font-semibold hover:bg-craft-goldHover transition duration-150 transform hover:-translate-y-px"
          >
            <Folder size={16} />
            {workspace ? 'Switch Folder' : 'Open Project Folder'}
          </button>
          
          {workspace && (
            <button 
              onClick={() => reloadIssues()}
              disabled={isLoading}
              className="flex items-center justify-center p-2 rounded-md border border-craft-border text-craft-secondary hover:text-[#F0ECE4] hover:bg-craft-borderSoft transition duration-150"
            >
              <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            </button>
          )}
        </div>
      </header>

      {/* 2. Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Sidebar Nav */}
        <aside className="w-60 border-r border-craft-borderSoft bg-craft-surface flex flex-col justify-between p-4">
          <div className="space-y-6">
            <div>
              <label className="text-xxs uppercase tracking-wider text-[#555555] font-bold">System Status</label>
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between text-xs p-2 rounded-sm bg-craft-bg border border-craft-border">
                  <span className="text-craft-secondary">Git Integration</span>
                  {workspace?.hasGit ? <CheckCircle size={14} className="text-craft-success" /> : <AlertCircle size={14} className="text-[#333]" />}
                </div>
                <div className="flex items-center justify-between text-xs p-2 rounded-sm bg-craft-bg border border-craft-border">
                  <span className="text-craft-secondary">Beads Workspace</span>
                  {workspace?.hasBeads ? <CheckCircle size={14} className="text-craft-success" /> : <AlertCircle size={14} className="text-[#333]" />}
                </div>
                <div className="flex items-center justify-between text-xs p-2 rounded-sm bg-craft-bg border border-craft-border">
                  <span className="text-craft-secondary">Beads CLI</span>
                  {workspace?.bdAvailable ? <CheckCircle size={14} className="text-craft-success" /> : <AlertCircle size={14} className="text-[#333]" />}
                </div>
              </div>
            </div>

            <div>
              <label className="text-xxs uppercase tracking-wider text-[#555555] font-bold">Quick Overview</label>
              <div className="mt-2 space-y-1">
                <div className="flex justify-between text-sm py-1 border-b border-craft-borderSoft text-craft-secondary">
                  <span>Total Issues</span>
                  <span className="font-semibold text-[#F0ECE4]">{issues.length}</span>
                </div>
                <div className="flex justify-between text-sm py-1 border-b border-craft-borderSoft text-craft-secondary">
                  <span>Ready Actions</span>
                  <span className="font-semibold text-craft-gold">{readyIssueIds.size}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 bg-craft-bg border border-craft-border rounded-lg text-xxs text-[#555555] font-mono leading-relaxed">
            <span className="text-craft-secondary font-bold block mb-1">BEADS WINDOW PORT</span>
            Source: gastownhall/beads<br/>
            Engine: Dolt Engine<br/>
            Platform: Electron & React
          </div>
        </aside>

        {/* 3. Main Board (Dot Pattern background) */}
        <main className="flex-1 dot-pattern overflow-x-auto overflow-y-hidden flex p-6 gap-6 items-start">
          
          {error && (
            <div className="w-full flex items-center justify-center p-8 bg-[#1F0F0F] border border-craft-danger text-craft-danger rounded-lg gap-3">
              <AlertCircle size={20} />
              <div className="text-sm font-semibold">{error}</div>
            </div>
          )}

          {!workspace && !error && (
            <div className="w-full flex flex-col items-center justify-center h-full text-center p-8">
              <Folder size={64} className="text-[#333] mb-4" />
              <h2 className="font-display text-xl font-bold text-[#F0ECE4]">No Project Loaded</h2>
              <p className="text-sm text-craft-secondary mt-1 max-w-sm">
                Buka folder project yang mempunyai Beads local database (.beads/) untuk menampilkan Kanban board.
              </p>
              <button 
                onClick={handleSelectFolder}
                className="mt-4 rounded-md border border-craft-gold text-craft-gold px-4 py-2 text-sm hover:bg-craft-gold hover:text-craft-bg font-semibold transition"
              >
                Choose Project
              </button>
            </div>
          )}

          {workspace && !error && columns.map(col => {
            const colIssues = getIssuesForColumn(col.id);
            return (
              <div key={col.id} className="w-[300px] flex-shrink-0 flex flex-col max-h-full">
                {/* Column Header */}
                <div className="flex items-center justify-between mb-4 px-1">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: col.color }}></span>
                    <span className="font-display text-md font-bold text-[#F0ECE4]">{col.title}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-sm bg-craft-surface border border-craft-border text-xxs font-bold text-craft-secondary">
                    {colIssues.length}
                  </span>
                </div>

                {/* Cards List container */}
                <div className="flex-1 overflow-y-auto space-y-3 pr-1 pb-4">
                  {colIssues.map(issue => {
                    const isSelected = selectedIssue?.id === issue.id;
                    return (
                      <div 
                        key={issue.id}
                        onClick={() => handleSelectIssue(issue)}
                        className={`bg-craft-card border rounded-lg p-4 cursor-pointer hover:border-craft-borderStrong hover:shadow-lg transition duration-200 relative group ${isSelected ? 'active-ring border-craft-gold' : 'border-craft-border'}`}
                      >
                        {isSelected && <div className="absolute top-0 left-0 right-0 h-0.5 bg-craft-gold rounded-t-lg"></div>}
                        
                        <div className="flex justify-between items-start gap-2 mb-2">
                          <span className="font-mono text-xxs text-[#555555] font-semibold">{issue.id}</span>
                          <div className="flex items-center gap-1.5">
                            {renderTypeTag(issue.issueType)}
                          </div>
                        </div>

                        <h4 className="text-sm font-semibold text-[#F0ECE4] group-hover:text-craft-gold transition-colors leading-snug">
                          {issue.title}
                        </h4>

                        {issue.description && (
                          <p className="text-xxs text-craft-muted mt-2 line-clamp-2 leading-relaxed">
                            {issue.description}
                          </p>
                        )}

                        <div className="mt-4 pt-3 border-t border-craft-borderSoft flex items-center justify-between">
                          {renderPriorityTag(issue.priority)}
                          
                          {issue.assignee && (
                            <span className="h-5 px-1.5 rounded-full bg-craft-surface border border-craft-border text-xxxs font-extrabold flex items-center justify-center text-craft-purple">
                              {issue.assignee.substring(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  
                  {colIssues.length === 0 && (
                    <div className="border border-dashed border-craft-borderSoft rounded-lg p-6 text-center text-xxs text-craft-muted">
                      No tasks in this state
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </main>

        {/* 4. Detail Panel / Right Drawer (Craftboard Section 8.5) */}
        {selectedIssue && (
          <aside className="w-[460px] border-l border-craft-border bg-craft-surface flex flex-col justify-between relative shadow-2xl z-20">
            {/* Header Drawer */}
            <div className="flex h-16 items-center justify-between border-b border-craft-borderSoft px-6">
              <span className="font-mono text-xxs text-[#555555] font-bold uppercase">Detail panel — {selectedIssue.id}</span>
              <button 
                onClick={() => setSelectedIssue(null)}
                className="text-craft-muted hover:text-[#F0ECE4] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Content Body Drawer */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div>
                {recurringData && (
                  <div className="mb-4 bg-[#1A180F] border border-craft-gold text-craft-gold px-3 py-2 rounded-md text-xxs font-bold flex items-center gap-2 animate-pulse">
                    <Clock size={12} />
                    RECURRING TASK: repeats every {recurringData.cadenceDays ?? 30} days
                  </div>
                )}
                <h2 className="font-display text-xl font-bold leading-tight text-[#F0ECE4]">
                  {selectedIssue.title}
                </h2>
              </div>

              {/* Properties Grid (Craftboard style grid layout) */}
              <div className="grid grid-cols-2 gap-4 p-4 rounded-lg bg-craft-bg border border-craft-border text-sm">
                <div>
                  <span className="text-xxs text-craft-muted uppercase font-bold block mb-1">Status</span>
                  <span className="font-semibold text-[#F0ECE4] uppercase text-xs">{selectedIssue.status || 'open'}</span>
                </div>
                <div>
                  <span className="text-xxs text-craft-muted uppercase font-bold block mb-1">Assignee</span>
                  <span className="font-semibold text-craft-purple uppercase text-xs">{selectedIssue.assignee || 'Unassigned'}</span>
                </div>
                <div>
                  <span className="text-xxs text-craft-muted uppercase font-bold block mb-1">Priority</span>
                  <div>{renderPriorityTag(selectedIssue.priority)}</div>
                </div>
                <div>
                  <span className="text-xxs text-craft-muted uppercase font-bold block mb-1">Issue Type</span>
                  <div>{renderTypeTag(selectedIssue.issueType)}</div>
                </div>
              </div>

              {selectedIssue.description && (
                <div>
                  <span className="text-xxs text-craft-muted uppercase font-bold block mb-2">Description</span>
                  <div className="text-sm text-craft-secondary bg-craft-card p-4 border border-craft-borderSoft rounded-lg leading-relaxed whitespace-pre-line font-light">
                    {selectedIssue.description}
                  </div>
                </div>
              )}

              {/* Copilot Action Context (Agent Helper Prompt copy) */}
              <div className="bg-craft-card border border-craft-border p-4 rounded-lg">
                <span className="text-xxs text-craft-gold uppercase font-bold block mb-2">Workflow Copilot Integration</span>
                <p className="text-xxs text-craft-secondary leading-relaxed mb-3">
                  Salin prompt terstandarisasi untuk memandu Claude Code / AI agent agar langsung mengerjakan issue ini pada worktree lokal secara otomatis.
                </p>
                <button
                  onClick={() => copyAgentPrompt(selectedIssue)}
                  className="w-full flex items-center justify-center gap-2 rounded-md bg-craft-bg border border-[#2A2A2A] hover:border-craft-gold hover:text-craft-gold px-4 py-2 text-xs font-bold transition duration-200"
                >
                  <Copy size={12} />
                  {isCopied ? 'Copied to Clipboard!' : 'Copy Agent Work Prompt'}
                </button>
              </div>
            </div>

            {/* Footer Drawer Action Bar */}
            <div className="p-6 border-t border-craft-borderSoft bg-craft-surface space-y-3">
              {selectedIssue.status !== 'closed' && (
                <>
                  {selectedIssue.status !== 'in_progress' && (
                    <button 
                      onClick={() => handleClaimIssue(selectedIssue.id)}
                      className="w-full bg-[#1A1A1A] hover:bg-[#252525] border border-craft-border text-[#F0ECE4] rounded-md py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition"
                    >
                      <Shield size={14} className="text-craft-gold" />
                      Claim Issue
                    </button>
                  )}
                  
                  {recurringData ? (
                    <button 
                      onClick={async () => {
                        const notes = prompt("Enter run notes (optional):") || "";
                        const newHistoryEntry = {
                          id: Math.random().toString(36).substr(2, 9),
                          completedAt: new Date().toISOString(),
                          completedBy: 'human',
                          notes
                        };
                        const updatedSidecar = {
                          ...recurringData,
                          history: [newHistoryEntry, ...(recurringData.history || [])]
                        };
                        await window.electronAPI.writeRecurringSidecar(workspace.path, selectedIssue.id, updatedSidecar);
                        setRecurringData(updatedSidecar);
                        
                        // Run CLI update status to open to cycle it
                        await window.electronAPI.runBdCommand(workspace.path, ['update', selectedIssue.id, '--status', 'open']);
                        await reloadIssues();
                        alert("Recurring run recorded, task cycled back to open.");
                      }}
                      className="w-full bg-craft-gold hover:bg-craft-goldHover text-craft-bg rounded-md py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition"
                    >
                      <Clock size={14} />
                      Mark Run Complete
                    </button>
                  ) : (
                    <button 
                      onClick={() => {
                        const reason = prompt("Enter closing reason:") || "";
                        if (reason.trim()) {
                          handleCloseIssue(selectedIssue.id, reason);
                        }
                      }}
                      className="w-full bg-craft-gold hover:bg-craft-goldHover text-craft-bg rounded-md py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition"
                    >
                      <CheckCircle size={14} />
                      Mark Issue Done
                    </button>
                  )}
                </>
              )}
              {selectedIssue.status === 'closed' && (
                <button 
                  onClick={async () => {
                    setIsLoading(true);
                    await window.electronAPI.runBdCommand(workspace.path, ['reopen', selectedIssue.id]);
                    await reloadIssues();
                    setSelectedIssue({ ...selectedIssue, status: 'open' });
                    setIsLoading(false);
                  }}
                  className="w-full bg-[#1A1108] border border-[#3A2F0A] hover:bg-[#2A2010] text-craft-gold rounded-md py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition"
                >
                  <RefreshCw size={14} />
                  Reopen Issue
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* 5. Debug Panel Terminal (Bottom Log Area) */}
      <footer className="h-44 bg-craft-surface border-t border-craft-borderSoft flex flex-col">
        <div className="flex h-8 items-center gap-2 px-6 border-b border-craft-borderSoft bg-[#151515]">
          <Terminal size={12} className="text-craft-gold" />
          <span className="text-xxs font-bold uppercase tracking-wider text-craft-secondary">
            Shell Exec Log History (Beads CLI Commands)
          </span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xxs text-craft-secondary space-y-1.5 select-text selection:bg-craft-gold selection:text-craft-bg">
          {debugLogs.map((log) => (
            <div key={log.id} className="flex items-start gap-2 hover:bg-[#151515] p-1 rounded-sm">
              <span className="text-[#555555] flex-shrink-0">{log.timestamp}</span>
              <span className="text-craft-gold font-bold flex-shrink-0">{log.exitCode === 0 ? '✓' : '✗'}</span>
              <div className="flex-1">
                <span className="text-[#F0ECE4] font-semibold">{log.command}</span>
                <span className="text-craft-muted ml-3">[cwd: .../{log.workingDirectory.split('/').pop()}]</span>
                <span className="text-craft-muted ml-3">({log.durationMs}ms)</span>
                {log.exitCode !== 0 && (
                  <div className="text-craft-danger mt-1 p-2 bg-[#1A0A0A] rounded-md border border-[#3A0A0A] whitespace-pre-wrap">
                    {log.stderr}
                  </div>
                )}
              </div>
            </div>
          ))}
          {debugLogs.length === 0 && (
            <div className="text-[#444] text-center italic mt-4">
              No CLI actions logged yet. Select a workspace folder and run commands to capture shell output history.
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
