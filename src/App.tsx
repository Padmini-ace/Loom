/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { 
  Activity, 
  Terminal, 
  FileSearch, 
  Database, 
  Settings, 
  ShieldCheck, 
  RefreshCw,
  Trash2,
  Cpu,
  Layers,
  Container,
  History,
  Upload,
  BrainCircuit,
  AlertTriangle,
  ChevronRight,
  Bell,
  X
} from 'lucide-react';

interface DiagnosticLog {
  id: number;
  type: 'SYSTEM' | 'LOG_ANALYSIS' | 'NODE_PIPELINE' | 'CUSTOM_UPLOAD' | 'AI_EXPLANATION';
  timestamp: string;
  output: string;
  status: 'SUCCESS' | 'FAILED';
  is_alert?: number;
}

interface Metrics {
  cpuLoad: string;
  usedMemGB: string;
  totalMemGB: string;
  uptime: number;
}

export default function App() {
  const [logs, setLogs] = useState<DiagnosticLog[]>([]);
  const [loading, setLoading] = useState<string | null>(null);
  const [activeLog, setActiveLog] = useState<DiagnosticLog | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    try {
      const [logsRes, metricsRes] = await Promise.all([
        fetch('/api/logs'),
        fetch('/api/metrics')
      ]);
      const [logsData, metricsData] = await Promise.all([
        logsRes.json(),
        metricsRes.json()
      ]);
      setLogs(logsData.reverse());
      setMetrics(metricsData);
    } catch (err) {
      console.error('Failed to sync system data', err);
    } finally {
      setIsInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(async () => {
      try {
        const res = await fetch('/api/metrics');
        const data = await res.json();
        setMetrics(data);
      } catch (err) {
        console.error('Metrics sync failed', err);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const runDiagnostic = async (type: 'system' | 'logs' | 'node') => {
    setLoading(type);
    try {
      const res = await fetch(`/api/diagnostics/${type}`);
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Diagnostic execution failed');
      }

      setLogs((prev) => [data, ...prev]);
      setActiveLog(data);
      if (data.triggeredAlert) setShowAlert(true);
    } catch (err: any) {
      console.error(`Failed to run ${type} diagnostic`, err);
      const errorLog: DiagnosticLog = {
        id: Date.now(),
        type: type === 'system' ? 'SYSTEM' : type === 'logs' ? 'LOG_ANALYSIS' : 'NODE_PIPELINE',
        timestamp: new Date().toISOString(),
        output: `[SYSTEM_ALERT]\n${err.message}\nAction Required: Verify the associated runtime interpreter is correctly installed.`,
        status: 'FAILED'
      };
      setLogs((prev) => [errorLog, ...prev]);
      setActiveLog(errorLog);
    } finally {
      setLoading(null);
    }
  };

  const explainWithAi = async () => {
    if (!activeLog || isAiAnalyzing) return;
    setIsAiAnalyzing(true);
    
    try {
      const res = await fetch('/api/analyze-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: activeLog.type,
          output: activeLog.output,
          contextId: activeLog.id
        })
      });

      const aiLog = await res.json();
      if (!res.ok) throw new Error(aiLog.error);

      setLogs(prev => [aiLog, ...prev]);
      setActiveLog(aiLog);
    } catch (err) {
      console.error('AI Analysis failed', err);
    } finally {
      setIsAiAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading('upload');
    const formData = new FormData();
    formData.append('logfile', file);

    try {
      const res = await fetch('/api/upload-log', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setLogs(prev => [data, ...prev]);
        setActiveLog(data);
        if (data.triggeredAlert) setShowAlert(true);
      } else {
        throw new Error(data.error);
      }
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setLoading(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const clearLogs = async () => {
    if (!window.confirm('Are you sure you want to purge the diagnostic vault?')) return;
    try {
      const res = await fetch('/api/logs', { method: 'DELETE' });
      if (res.ok) {
        setLogs([]);
        setActiveLog(null);
      }
    } catch (err) {
      console.error('Failed to clear logs', err);
    }
  };

  if (isInitialLoading) {
    return (
      <div className="h-screen w-full bg-[#0f1115] flex items-center justify-center">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-6"
        >
          <div className="relative">
            <div className="w-16 h-16 border-4 border-blue-500/20 rounded-full animate-ping absolute inset-0" />
            <RefreshCw className="text-blue-500 animate-spin" size={64} strokeWidth={1} />
          </div>
          <div className="text-center">
            <h2 className="text-blue-500 font-mono text-sm tracking-[0.4em] uppercase mb-2">Initializing Core</h2>
            <p className="text-slate-600 font-mono text-[9px] uppercase tracking-widest">Bridging Legacy Interpreters...</p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#0f1115] text-slate-200 font-sans flex flex-col lg:flex-row p-4 lg:p-6 gap-6 overflow-x-hidden relative">
      
      {/* ALERT OVERLAY */}
      <AnimatePresence>
        {showAlert && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed top-6 right-6 z-50 bg-red-950 border border-red-500 rounded-lg p-5 shadow-2xl flex items-center gap-4 max-w-sm"
          >
            <div className="bg-red-500/20 p-2 rounded-full text-red-500 animate-pulse">
              <Bell size={24} />
            </div>
            <div className="flex-grow">
              <h4 className="text-red-400 font-bold uppercase text-xs tracking-widest">Impact Alert</h4>
              <p className="text-[10px] text-red-200/70 mt-1 leading-relaxed">High error density detected in the last 2 minutes. Systems may be unstable.</p>
            </div>
            <button onClick={() => setShowAlert(false)} className="text-white hover:text-slate-300">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SIDEBAR */}
      <aside className="w-full lg:w-72 flex flex-col gap-6 flex-shrink-0">
        <div className="p-4 border-panel bg-panel rounded-lg shadow-xl shadow-black/20">
          <h1 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 mb-4 flex items-center gap-2">
            <Settings size={12} className="text-blue-500" /> System Control
          </h1>
          <nav className="space-y-1">
            <div 
              onClick={() => runDiagnostic('system')}
              className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${loading === 'system' ? 'bg-blue-600/20 text-blue-400' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <div className="flex items-center gap-3 text-sm">
                <div className={`w-2 h-2 rounded-full ${loading === 'system' ? 'bg-blue-500 animate-pulse' : 'bg-slate-600'}`}></div>
                Diagnostics (C++)
              </div>
              {loading === 'system' && <RefreshCw size={12} className="animate-spin" />}
            </div>
            
            <div 
              onClick={() => runDiagnostic('logs')}
              className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${loading === 'logs' ? 'bg-green-600/20 text-green-400' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <div className="flex items-center gap-3 text-sm">
                <div className={`w-2 h-2 rounded-full ${loading === 'logs' ? 'bg-green-500 animate-pulse' : 'bg-slate-600'}`}></div>
                Log Analysis (Perl)
              </div>
              {loading === 'logs' && <RefreshCw size={12} className="animate-spin" />}
            </div>

            <div 
              onClick={() => runDiagnostic('node')}
              className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${loading === 'node' ? 'bg-purple-600/20 text-purple-400' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <div className="flex items-center gap-3 text-sm">
                <div className={`w-2 h-2 rounded-full ${loading === 'node' ? 'bg-purple-500 animate-pulse' : 'bg-slate-600'}`}></div>
                Node Pipeline
              </div>
              {loading === 'node' && <RefreshCw size={12} className="animate-spin" />}
            </div>

            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`flex items-center justify-between p-2 rounded cursor-pointer transition-all ${loading === 'upload' ? 'bg-yellow-600/20 text-yellow-400' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <div className="flex items-center gap-3 text-sm">
                <div className={`w-2 h-2 rounded-full ${loading === 'upload' ? 'bg-yellow-500 animate-pulse' : 'bg-slate-600'}`}></div>
                Upload Log
              </div>
              <Upload size={12} className={loading === 'upload' ? 'animate-bounce' : ''} />
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                className="hidden" 
                accept=".txt,.log"
              />
            </div>
          </nav>
        </div>

        <div className="lg:flex-grow border-panel bg-panel rounded-lg p-5 flex flex-col justify-end">
          <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-3">Runtime Environment</div>
          <div className="font-mono text-[10px] text-slate-400 space-y-2">
            <p className="flex items-center gap-2 transition-colors hover:text-blue-400 cursor-default">
              <span className="text-blue-500/50">&gt;</span> Node.js {process.version}
            </p>
            <p className="flex items-center gap-2 transition-colors hover:text-green-400 cursor-default">
              <span className="text-green-500/50">&gt;</span> G++ 12.0.0 (x86_64)
            </p>
            <p className="flex items-center gap-2 transition-colors hover:text-purple-400 cursor-default">
              <span className="text-purple-500/50">&gt;</span> Perl 5.38.0 (Regex)
            </p>
            <p className="flex items-center gap-2 transition-colors hover:text-yellow-400 cursor-default">
              <span className="text-yellow-500/50">&gt;</span> Express 4.21 (API)
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-3">
            <button 
              onClick={clearLogs}
              className="w-full py-2 border border-red-500/20 text-red-400/60 hover:text-red-400 hover:bg-red-500/10 text-[9px] uppercase tracking-widest transition-all flex items-center justify-center gap-2 rounded"
            >
              <Trash2 size={10} /> Purge Vault Cache
            </button>
            <div className="pt-3 border-t border-slate-800">
              <button 
                onClick={() => runDiagnostic('system')}
                disabled={!!loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded shadow-lg shadow-blue-900/40 active:scale-[0.98] transition-all text-xs uppercase tracking-widest flex items-center justify-center gap-2"
              >
                <Activity size={14} /> Run Global Check
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-grow flex flex-col gap-6 overflow-hidden">
        
        {/* HEADER */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-panel border-panel p-6 rounded-lg shadow-2xl relative overflow-hidden group gap-6 sm:gap-0">
          <div className="absolute top-0 right-0 p-1 opacity-5 mix-blend-overlay">
             <ShieldCheck size={120} />
          </div>
          <div className="flex flex-col relative z-10">
            <div className="text-[10px] uppercase tracking-[0.3em] text-blue-500 font-bold mb-1">Technical Support Interface</div>
            <h2 className="text-xl sm:text-2xl font-light text-slate-100">System <span className="font-bold text-white">Diagnostic Suite</span></h2>
          </div>
          <div className="flex gap-6 sm:gap-10 relative z-10">
            <div className="text-right">
              <div className="text-[10px] uppercase text-slate-500 font-bold tracking-widest mb-1">CPU Load (Native)</div>
              <div className="font-mono text-lg sm:text-xl text-green-400 glow-green">{metrics?.cpuLoad || '0.0'}%</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase text-slate-500 font-bold tracking-widest mb-1">Memory Matrix</div>
              <div className="font-mono text-lg sm:text-xl text-blue-400">
                {metrics?.usedMemGB || '0.00'} <span className="text-xs text-slate-600 px-1">/</span> {metrics?.totalMemGB || '0.00'} GB
              </div>
            </div>
          </div>
        </header>

        <div className="flex flex-col xl:grid xl:grid-cols-12 flex-grow gap-6 overflow-y-auto lg:overflow-hidden pb-6">
          
          {/* TERMINAL / ISSUE ANALYSIS */}
          <section className="col-span-12 xl:col-span-7 flex flex-col gap-4 border-panel bg-panel rounded-lg p-5 min-h-[400px] xl:h-full overflow-hidden">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                 <Terminal size={12} className="text-slate-500" /> Diagnostic Stream
              </h3>
              <div className="flex items-center gap-2">
                {activeLog && activeLog.status === 'FAILED' && (
                  <button 
                    onClick={explainWithAi}
                    disabled={isAiAnalyzing}
                    className="flex items-center gap-2 px-3 py-1 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white rounded text-[10px] font-bold uppercase tracking-wider transition-all shadow-lg shadow-blue-900/20"
                  >
                    {isAiAnalyzing ? <RefreshCw size={10} className="animate-spin" /> : <BrainCircuit size={10} />}
                    AI Analysis
                  </button>
                )}
                {activeLog && (
                  <span className={`text-[9px] px-2 py-0.5 rounded border font-bold uppercase tracking-tighter ${activeLog.status === 'FAILED' ? 'bg-red-500/10 text-red-400 border-red-500/30 glow-red' : 'bg-blue-500/10 text-blue-400 border-blue-500/30'}`}>
                    {activeLog.status === 'FAILED' ? 'CRITICAL PATTERNS FOUND' : 'CORE METRICS ACTIVE'}
                  </span>
                )}
              </div>
            </div>
            
            <div className="flex-grow overflow-y-auto border border-slate-800 rounded bg-black/60 p-5 font-mono text-[11px] leading-relaxed custom-scrollbar relative">
              <AnimatePresence mode="wait">
                {activeLog ? (
                  <motion.div
                    key={activeLog.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="whitespace-pre-wrap"
                  >
                    {(activeLog.output || '').split('\n').map((line, i) => (
                      <p key={i} className={line.includes('ERROR') || line.includes('Disk') || line.includes('failed') || line.includes('[SYSTEM_ALERT]') ? 'text-red-400 glow-red underline decoration-red-900/50' : 'text-slate-300'}>
                        {line}
                      </p>
                    ))}
                    <motion.div 
                      className="inline-block w-1.5 h-3 bg-blue-500 ml-1 translate-y-0.5" 
                      animate={{ opacity: [1, 0] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                    />
                  </motion.div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-700 opacity-30 select-none">
                    <Activity size={40} className="mb-4 animate-pulse" />
                    <p className="uppercase tracking-[0.4em] text-[9px]">Awaiting Core Input</p>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </section>

          {/* INTEGRATION & DATABASE */}
          <section className="col-span-12 xl:col-span-5 flex flex-col gap-6 overflow-visible xl:overflow-hidden min-h-[400px]">
            
            {/* Integration Bridge */}
            <div className="border-panel bg-panel rounded-lg p-5 flex-shrink-0">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-5 flex items-center gap-2">
                <Layers size={12} className="text-blue-500" /> Integration Bridge
              </h3>
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">child_process.spawn(native)</span>
                    <span className="text-[10px] text-green-400 font-mono glow-green">ACTIVE</span>
                  </div>
                  <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                    <motion.div 
                      className="bg-green-500 h-full w-full" 
                      initial={{ width: 0 }} 
                      animate={{ width: metrics ? `${Math.min(95, parseFloat(metrics.cpuLoad) + 10)}%` : "10%" }}
                      transition={{ duration: 1.5, ease: "easeOut" }}
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">child_process.exec(script)</span>
                    <span className="text-[10px] text-blue-400 font-mono">
                      {loading ? 'RUNNING' : 'AWAIT_TRIGGER'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                    <motion.div 
                      className="bg-blue-500 h-full w-full" 
                      initial={{ width: 0 }} 
                      animate={{ width: loading ? "100%" : "25%" }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Persistence Status */}
            <div className="border-panel bg-panel rounded-lg p-5 flex-grow flex flex-col overflow-hidden">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History size={12} className="text-slate-500" /> Diagnostic Cache
                </div>
                <div className="text-[9px] text-slate-600 font-mono">DB_STABLE_01</div>
              </h3>
              
              <div className="flex-grow overflow-y-auto custom-scrollbar">
                 <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-[9px] uppercase tracking-widest text-slate-500 sticky top-0 bg-[#1e2026] z-10">
                      <th className="pb-2">RECENCY</th>
                      <th className="pb-2">TYPE</th>
                      <th className="pb-2 text-right">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="text-[10px] font-mono divide-y divide-slate-800/30">
                    {logs.map((log) => (
                      <tr 
                        key={log.id} 
                        onClick={() => setActiveLog(log)}
                        className={`hover:bg-blue-500/5 cursor-pointer group transition-colors ${activeLog?.id === log.id ? 'bg-blue-500/10' : ''}`}
                      >
                        <td className="py-2 text-slate-500 group-hover:text-slate-300">
                          <div className="flex items-center gap-2">
                            {log.is_alert ? <AlertTriangle size={10} className="text-red-500 animate-pulse" /> : <ChevronRight size={10} className="opacity-20" />}
                            {formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}
                          </div>
                        </td>
                        <td className={`py-2 ${log.type === 'LOG_ANALYSIS' ? 'text-red-400/80' : 'text-blue-400/80'}`}>
                          {log.type}
                        </td>
                        <td className={`py-2 text-right ${log.status === 'FAILED' ? 'text-red-500' : 'text-slate-400'}`}>
                           {log.status}
                        </td>
                      </tr>
                    ))}
                    {logs.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-600 italic uppercase tracking-[0.3em] text-[8px]">
                          Cache Empty
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex items-center justify-between text-[9px] text-slate-500 font-mono border-t border-slate-800 pt-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></div> 
                  Diagnostic Vault Active
                </div>
                <div className="flex items-center gap-2">
                  <span className="opacity-50">Polling</span>
                  <span className="text-blue-400 text-[10px]">5.0s</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.1);
        }
      `}</style>
    </div>
  );
}
