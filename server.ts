import express from 'express';
import { createServer as createViteServer } from 'vite';
import { exec, execFile } from 'child_process';
import path from 'path';
import { promisify } from 'util';
import fs from 'fs';
import os from 'os';
import Database from 'better-sqlite3';
import multer from 'multer';
import { GoogleGenAI } from "@google/genai";

const execPromise = promisify(exec);
const execFilePromise = promisify(execFile);
const upload = multer({ storage: multer.memoryStorage() });

// AI Bridge: Keep keys on the server
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

// SQLite Database Setup
const db = new Database('diagnostic_logs.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY,
    type TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    output TEXT NOT NULL,
    status TEXT NOT NULL,
    is_alert INTEGER DEFAULT 0
  )
`);

// Environment / Runtime Validation
const validateRuntime = () => {
  console.log('--- STARTUP VALIDATION ---');
  const requiredDirs = ['diagnostics'];
  requiredDirs.forEach(dir => {
    if (!fs.existsSync(path.join(process.cwd(), dir))) {
      console.warn(`[CRITICAL] Missing directory: ${dir}`);
    } else {
      console.log(`[OK] Directory verified: ${dir}`);
    }
  });

  exec('g++ --version', (error) => {
    if (error) console.warn('[WARNING] g++ compiler not detected. C++ diagnostics will fail.');
  });

  if (!process.env.GEMINI_API_KEY) {
    console.warn('[WARNING] GEMINI_API_KEY is not defined. AI Analysis will fail.');
  } else {
    console.log('[OK] GEMINI_API_KEY detected.');
  }
};

validateRuntime();

const app = express();
const PORT = 3000;

app.use(express.json());

// Threshold Monitor: Flag alert if 3 errors occur within 2 minutes
const checkThresholds = () => {
  try {
    const twoMinutesAgo = new Date(Date.now() - 120000).toISOString();
    const recentErrors = db.prepare('SELECT COUNT(*) as count FROM logs WHERE status = "FAILED" AND timestamp > ?').get(twoMinutesAgo) as { count: number };
    
    if (recentErrors.count >= 3) {
      console.log('--- [ALERT] High Error Density Detected! ---');
      return true;
    }
  } catch (e) {
    console.error('Threshold check failed:', e);
  }
  return false;
};

// Persistent "database" utilities (SQLite)
const loadLogs = (): any[] => {
  try {
    return db.prepare('SELECT * FROM logs ORDER BY id DESC LIMIT 100').all();
  } catch (e) {
    console.error('Failed to query database:', e);
    return [];
  }
};

const saveLog = (entry: any) => {
  try {
    const isAlert = checkThresholds() ? 1 : 0;
    const insert = db.prepare('INSERT INTO logs (id, type, timestamp, output, status, is_alert) VALUES (?, ?, ?, ?, ?, ?)');
    insert.run(entry.id, entry.type, entry.timestamp, entry.output, entry.status, isAlert);
    return isAlert === 1;
  } catch (e) {
    console.error('Failed to insert log into SQLite:', e);
    return false;
  }
};

const clearLogs = () => {
  try {
    db.prepare('DELETE FROM logs').run();
  } catch (e) {
    console.error('Failed to clear SQLite logs:', e);
    throw e;
  }
};

// API: Clear all logs
app.delete('/api/logs', (req, res) => {
  try {
    clearLogs();
    res.json({ message: 'Diagnostic cache cleared successfully (SQLite)' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to clear cache' });
  }
});

// API: Get Real-time System Metrics
app.get('/api/metrics', (req, res) => {
  try {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const loadAvg = os.loadavg();

    res.json({
      cpuLoad: (loadAvg[0] * 10).toFixed(1),
      usedMemGB: (usedMem / 1024 / 1024 / 1024).toFixed(2),
      totalMemGB: (totalMem / 1024 / 1024 / 1024).toFixed(2),
      uptime: os.uptime()
    });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch hardware metrics' });
  }
});

// Helper: Ensure C++ binary is compiled
const ensureCompiled = async () => {
  const binaryPath = path.join(process.cwd(), 'diagnostics', 'uptime_memory');
  if (!fs.existsSync(binaryPath)) {
    console.log('Compiling C++ diagnostic script...');
    await execFilePromise('g++', [
      path.join(process.cwd(), 'diagnostics', 'uptime_memory.cpp'),
      '-o',
      binaryPath
    ]);
  }
};

// API: Run C++ Diagnostics
app.get('/api/diagnostics/system', async (req, res) => {
  try {
    await ensureCompiled();
    const binary = path.join(process.cwd(), 'diagnostics', 'uptime_memory');
    const { stdout } = await execFilePromise(binary);
    
    const logEntry = {
      id: Date.now(),
      type: 'SYSTEM',
      timestamp: new Date().toISOString(),
      output: stdout,
      status: 'SUCCESS'
    };
    
    const triggeredAlert = saveLog(logEntry);
    res.json({ ...logEntry, triggeredAlert });
  } catch (error: any) {
    res.status(500).json({ 
      error: 'C++ system monitor failed.',
      technical: error.message 
    });
  }
});

// API: Run Perl Log Analysis
app.get('/api/diagnostics/logs', async (req, res) => {
  try {
    const logPath = path.join(process.cwd(), 'diagnostics', 'sample_log.txt');
    const scriptPath = path.join(process.cwd(), 'diagnostics', 'error_finder.pl');
    
    const { stdout } = await execFilePromise('perl', [scriptPath, logPath]);
    
    const logEntry = {
      id: Date.now(),
      type: 'LOG_ANALYSIS',
      timestamp: new Date().toISOString(),
      output: stdout,
      status: stdout.includes('ERROR') ? 'FAILED' : 'SUCCESS'
    };
    
    const triggeredAlert = saveLog(logEntry);
    res.json({ ...logEntry, triggeredAlert });
  } catch (error: any) {
    res.status(500).json({ 
      error: 'Perl log analyzer failed.',
      technical: error.message 
    });
  }
});

// API: Upload custom log for analysis
app.post('/api/upload-log', upload.single('logfile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No log file provided.' });
    }

    const logContent = req.file.buffer.toString();
    const tempFile = path.join(os.tmpdir(), `upload_${Date.now()}.txt`);
    fs.writeFileSync(tempFile, logContent);

    const scriptPath = path.join(process.cwd(), 'diagnostics', 'error_finder.pl');
    const { stdout } = await execFilePromise('perl', [scriptPath, tempFile]);
    
    fs.unlinkSync(tempFile);

    const logEntry = {
      id: Date.now(),
      type: 'CUSTOM_UPLOAD',
      timestamp: new Date().toISOString(),
      output: `--- CUSTOM LOG ANALYSIS ---\n\nRAW CONTENT SUMMARY (First 500 chars):\n${logContent.slice(0, 500)}\n\n--- RESULTS ---\n${stdout}`,
      status: stdout.includes('ERROR') ? 'FAILED' : 'SUCCESS'
    };

    const triggeredAlert = saveLog(logEntry);
    res.json({ ...logEntry, triggeredAlert });
  } catch (error: any) {
    res.status(500).json({ error: 'Custom log analysis failed.' });
  }
});

// API: Run Node Pipeline Diagnostics
app.get('/api/diagnostics/node', (req, res) => {
  try {
    const nodeOutput = [
      `--- NODE.JS PIPELINE DIAGNOSTICS ---`,
      `Version: ${process.version}`,
      `Platform: ${process.platform}`,
      `Uptime: ${Math.floor(process.uptime())}s`,
      `Memory Usage: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      `Status: PIPELINE_HEALTHY`
    ].join('\n');

    const logEntry = {
      id: Date.now(),
      type: 'NODE_PIPELINE',
      timestamp: new Date().toISOString(),
      output: nodeOutput,
      status: 'SUCCESS'
    };

    const triggeredAlert = saveLog(logEntry);
    res.json({ ...logEntry, triggeredAlert });
  } catch (error: any) {
    res.status(500).json({ error: 'Node.js pipeline diagnostic failed.' });
  }
});

// API: Get all historical logs
app.get('/api/logs', (req, res) => {
  res.json(loadLogs());
});

// API: Secure AI Log Analysis (Delegated to Server)
app.post('/api/analyze-log', async (req, res) => {
  try {
    const { type, output, contextId } = req.body;
    if (!output) return res.status(400).json({ error: 'Log output required for analysis.' });

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const prompt = `Analyze the following technical log output and provide a user-friendly explanation of what might be wrong and how to fix it. Keep it concise (under 150 words). 
    Log Type: ${type}
    Output: ${output}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    const aiLog = {
      id: Date.now(),
      type: 'AI_EXPLANATION',
      timestamp: new Date().toISOString(),
      output: `--- AI INTELLIGENCE REPORT ---\n\n${text}\n\n[CONTEXT: Generated based on log #${contextId}]`,
      status: 'SUCCESS'
    };

    saveLog(aiLog);
    res.json(aiLog);
  } catch (error: any) {
    console.error('AI Analysis failed:', error);
    res.status(500).json({ error: 'AI diagnostic pipeline failed.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Diagnostic Server running on http://localhost:${PORT}`);
  });
}

startServer();
