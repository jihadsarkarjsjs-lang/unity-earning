import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import multer from 'multer';

const db = new Database('attendance.db');
db.exec('PRAGMA foreign_keys = ON');
const fkStatus = db.pragma('foreign_keys', { simple: true });
console.log('SQLite Foreign Keys status:', fkStatus);

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS stls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS team_leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stl_id INTEGER,
    name TEXT NOT NULL,
    FOREIGN KEY (stl_id) REFERENCES stls(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS trainers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    team_lead_id INTEGER,
    name TEXT NOT NULL,
    FOREIGN KEY (team_lead_id) REFERENCES team_leads(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trainer_id INTEGER NULL,
    team_lead_id INTEGER NULL,
    code TEXT,
    note TEXT,
    status TEXT, -- 'valid' or 'invalid'
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trainer_id) REFERENCES trainers(id) ON DELETE CASCADE,
    FOREIGN KEY (team_lead_id) REFERENCES team_leads(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS uploads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    filepath TEXT NOT NULL,
    mimetype TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Ensure attendance table has team_lead_id column
try {
  db.exec("ALTER TABLE attendance ADD COLUMN team_lead_id INTEGER NULL;");
} catch (e) {
  // Column likely already exists
}

// Seed default settings
const setSetting = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
const getSetting = db.prepare('SELECT value FROM settings WHERE key = ?');

if (!getSetting.get('admin_password')) {
  setSetting.run('admin_password', '909090');
}
if (!getSetting.get('attendance_code')) {
  setSetting.run('attendance_code', '0000');
}
if (!getSetting.get('timer_end')) {
  setSetting.run('timer_end', '0');
}
if (!getSetting.get('multi_submission')) {
  setSetting.run('multi_submission', 'false');
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  app.use(express.json());

  // Ensure all /api routes return JSON
  app.use('/api', (req, res, next) => {
    res.setHeader('Content-Type', 'application/json');
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // WebSocket broadcast helper
  const broadcast = (data: any) => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    });
  };

  // API Routes
  app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const adminPass = getSetting.get('admin_password') as any;
    if (username === 'Admin' && password === adminPass.value) {
      res.json({ success: true, token: 'mock-token' });
    } else {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
  });

  app.get('/api/initial-state', (req, res) => {
    try {
      const stls = db.prepare('SELECT * FROM stls').all();
      const teamLeads = db.prepare('SELECT * FROM team_leads').all();
      const trainers = db.prepare('SELECT * FROM trainers').all();
      const notices = db.prepare('SELECT * FROM notices ORDER BY timestamp DESC LIMIT 5').all();
      const timerEndSetting = getSetting.get('timer_end') as any;
      const multiSubmissionSetting = getSetting.get('multi_submission') as any;
      const uploads = db.prepare('SELECT * FROM uploads ORDER BY timestamp DESC').all();
      
      const timerEnd = timerEndSetting ? parseInt(timerEndSetting.value) : 0;
      const multiSubmission = multiSubmissionSetting ? multiSubmissionSetting.value === 'true' : false;

      // Summary stats
      const totalTrainers = trainers.length;
      const submittedToday = db.prepare(`
        SELECT COUNT(*) as count 
        FROM attendance 
        WHERE date(timestamp, '+6 hours') = date('now', '+6 hours') AND status = 'valid'
      `).get() as any;

      res.json({
        stls,
        teamLeads,
        trainers,
        notices,
        timerEnd,
        multiSubmission,
        uploads,
        stats: {
          totalTrainers,
          submittedToday: submittedToday?.count || 0,
          notSubmittedToday: totalTrainers - (submittedToday?.count || 0),
          percentage: totalTrainers > 0 ? Math.round(((submittedToday?.count || 0) / totalTrainers) * 100) : 0
        }
      });
    } catch (error) {
      console.error('API Error:', error);
      res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
  });

  app.post('/api/attendance', (req, res) => {
    try {
      const { trainerId, teamLeadId, code, note } = req.body;
      console.log('Attendance Submission:', { trainerId, teamLeadId, code, note });
      
      const timerEnd = getSetting.get('timer_end') as any;
      const activeCode = getSetting.get('attendance_code') as any;
      
      const now = Date.now();
      if (now > parseInt(timerEnd.value)) {
        return res.status(400).json({ success: false, message: 'Timer has expired' });
      }

      if (!trainerId && !teamLeadId) {
        return res.status(400).json({ success: false, message: 'Trainer or Leader selection is required' });
      }

      const tId = trainerId ? Number(trainerId) : null;
      const lId = teamLeadId ? Number(teamLeadId) : null;

      const status = code === activeCode.value ? 'valid' : 'invalid';
      db.prepare('INSERT INTO attendance (trainer_id, team_lead_id, code, note, status) VALUES (?, ?, ?, ?, ?)')
        .run(tId, lId, code, note || '', status);
      
      broadcast({ type: 'ATTENDANCE_UPDATE' });
      
      if (status === 'valid') {
        res.json({ success: true, message: 'Attendance submitted successfully!' });
      } else {
        res.status(400).json({ success: false, message: 'Invalid Attendance Code' });
      }
    } catch (error) {
      console.error('Attendance Submission Error:', error);
      res.status(500).json({ success: false, message: 'Internal Server Error: ' + (error as Error).message });
    }
  });

  // Admin Routes
  app.post('/api/admin/set-timer', (req, res) => {
    const { minutes } = req.body;
    let end;
    if (minutes <= 0) {
      end = 0;
    } else {
      end = Date.now() + minutes * 60 * 1000;
    }
    setSetting.run('timer_end', end.toString());
    broadcast({ type: 'TIMER_START', end });
    res.json({ success: true, end });
  });

  app.post('/api/admin/toggle-multi-submission', (req, res) => {
    const { enabled } = req.body;
    setSetting.run('multi_submission', enabled ? 'true' : 'false');
    broadcast({ type: 'DATA_UPDATE' });
    res.json({ success: true });
  });

  app.post('/api/admin/set-code', (req, res) => {
    const { code } = req.body;
    setSetting.run('attendance_code', code);
    res.json({ success: true });
  });

  app.post('/api/admin/add-stl', (req, res) => {
    const { name } = req.body;
    db.prepare('INSERT INTO stls (name) VALUES (?)').run(name);
    broadcast({ type: 'DATA_UPDATE' });
    res.json({ success: true });
  });

  app.post('/api/admin/add-team-lead', (req, res) => {
    const { stlId, name } = req.body;
    if (!stlId || !name) return res.status(400).json({ success: false, message: 'STL ID and Name are required' });
    try {
      db.prepare('INSERT INTO team_leads (stl_id, name) VALUES (?, ?)').run(stlId, name);
      broadcast({ type: 'DATA_UPDATE' });
      res.json({ success: true });
    } catch (error) {
      console.error('Add Team Lead Error:', error);
      res.status(500).json({ success: false, message: 'Database error' });
    }
  });

  app.post('/api/admin/remove-stl', (req, res) => {
    const { id } = req.body;
    const stlId = parseInt(id as string);
    console.log('Attempting to remove STL with ID:', stlId);
    if (isNaN(stlId)) return res.status(400).json({ success: false, message: 'Valid ID is required' });
    
    try {
      db.transaction(() => {
        // 1. Get all team leads for this STL
        const leads = db.prepare('SELECT id FROM team_leads WHERE stl_id = ?').all(stlId) as any[];
        
        for (const lead of leads) {
          // 2. Delete all trainers for each lead
          db.prepare('DELETE FROM trainers WHERE team_lead_id = ?').run(lead.id);
        }
        
        // 3. Delete all team leads for this STL
        db.prepare('DELETE FROM team_leads WHERE stl_id = ?').run(stlId);
        
        // 4. Finally delete the STL
        const result = db.prepare('DELETE FROM stls WHERE id = ?').run(stlId);
        console.log('STL Delete result:', result);
        
        if (result.changes === 0) {
          throw new Error('STL not found');
        }
      })();

      broadcast({ type: 'DATA_UPDATE' });
      res.json({ success: true });
    } catch (error) {
      console.error('Remove STL Error:', error);
      res.status(500).json({ success: false, message: 'Failed to delete STL: ' + (error as Error).message });
    }
  });

  app.post('/api/admin/remove-team-lead', (req, res) => {
    const { id } = req.body;
    const leadId = parseInt(id as string);
    console.log('Attempting to remove Team Lead with ID:', leadId);
    if (isNaN(leadId)) return res.status(400).json({ success: false, message: 'Valid ID is required' });

    try {
      db.transaction(() => {
        // 1. Delete all trainers for this lead
        db.prepare('DELETE FROM trainers WHERE team_lead_id = ?').run(leadId);
        
        // 2. Delete the lead
        const result = db.prepare('DELETE FROM team_leads WHERE id = ?').run(leadId);
        console.log('Team Lead Delete result:', result);
        
        if (result.changes === 0) {
          throw new Error('Leader not found');
        }
      })();
      
      broadcast({ type: 'DATA_UPDATE' });
      res.json({ success: true });
    } catch (error) {
      console.error('Remove Lead Error:', error);
      res.status(500).json({ success: false, message: 'Failed to delete Leader: ' + (error as Error).message });
    }
  });

  app.post('/api/admin/remove-trainer', (req, res) => {
    const { id } = req.body;
    const trainerId = parseInt(id as string);
    console.log('Attempting to remove Trainer with ID:', trainerId);
    if (isNaN(trainerId)) return res.status(400).json({ success: false, message: 'Valid ID is required' });

    try {
      const result = db.prepare('DELETE FROM trainers WHERE id = ?').run(trainerId);
      console.log('Trainer Delete result:', result);
      
      if (result.changes === 0) {
        return res.status(404).json({ success: false, message: 'Trainer not found' });
      }

      broadcast({ type: 'DATA_UPDATE' });
      res.json({ success: true });
    } catch (error) {
      console.error('Remove Trainer Error:', error);
      res.status(500).json({ success: false, message: 'Failed to delete Trainer: ' + (error as Error).message });
    }
  });

  app.post('/api/admin/add-trainer', (req, res) => {
    const { teamLeadId, name } = req.body;
    if (!teamLeadId || !name) return res.status(400).json({ success: false, message: 'Leader ID and Name are required' });
    try {
      db.prepare('INSERT INTO trainers (team_lead_id, name) VALUES (?, ?)').run(teamLeadId, name);
      broadcast({ type: 'DATA_UPDATE' });
      res.json({ success: true });
    } catch (error) {
      console.error('Add Trainer Error:', error);
      res.status(500).json({ success: false, message: 'Database error' });
    }
  });

  app.post('/api/admin/add-notice', (req, res) => {
    const { content } = req.body;
    db.prepare('INSERT INTO notices (content) VALUES (?)').run(content);
    broadcast({ type: 'NOTICE_UPDATE' });
    res.json({ success: true });
  });

  app.get('/api/admin/reports', (req, res) => {
    const reports = db.prepare(`
      SELECT 
        a.*, 
        t.name as trainer_name, 
        tl_direct.name as direct_team_lead_name,
        tl_from_trainer.name as trainer_team_lead_name,
        COALESCE(tl_direct.name, tl_from_trainer.name) as team_lead_name,
        COALESCE(a.team_lead_id, t.team_lead_id) as team_lead_id,
        s.name as stl_name
      FROM attendance a
      LEFT JOIN trainers t ON a.trainer_id = t.id
      LEFT JOIN team_leads tl_direct ON a.team_lead_id = tl_direct.id
      LEFT JOIN team_leads tl_from_trainer ON t.team_lead_id = tl_from_trainer.id
      LEFT JOIN stls s ON s.id = COALESCE(tl_direct.stl_id, tl_from_trainer.stl_id)
      ORDER BY a.timestamp DESC
    `).all();
    res.json(reports);
  });

  app.post('/api/admin/change-password', (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const adminPass = getSetting.get('admin_password') as any;
    if (currentPassword === adminPass.value) {
      setSetting.run('admin_password', newPassword);
      res.json({ success: true });
    } else {
      res.status(400).json({ success: false, message: 'Incorrect current password' });
    }
  });

  app.post('/api/admin/reset', (req, res) => {
    try {
      db.exec(`
        DELETE FROM attendance;
        DELETE FROM trainers;
        DELETE FROM team_leads;
        DELETE FROM stls;
        DELETE FROM notices;
        DELETE FROM uploads;
        DELETE FROM sqlite_sequence WHERE name IN ('attendance', 'trainers', 'team_leads', 'stls', 'notices', 'uploads');
      `);
      broadcast({ type: 'DATA_UPDATE' });
      res.json({ success: true });
    } catch (error) {
      console.error('Reset System Error:', error);
      res.status(500).json({ success: false, message: 'Failed to reset system' });
    }
  });

  app.post('/api/admin/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ success: false });
    
    db.prepare('INSERT INTO uploads (filename, filepath, mimetype) VALUES (?, ?, ?)')
      .run(req.file.originalname, `/uploads/${req.file.filename}`, req.file.mimetype);
    
    broadcast({ type: 'DATA_UPDATE' });
    res.json({ success: true });
  });

  // Serve static uploads
  app.use('/uploads', express.static(uploadDir));

  // Global error handler for API
  app.use('/api', (err: any, req: any, res: any, next: any) => {
    console.error('API Error:', err);
    res.status(500).json({ success: false, message: 'Server Error: ' + err.message });
  });

  // Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static('dist'));
  }

  server.listen(3000, '0.0.0.0', () => {
    console.log('Server running on http://localhost:3000');
  });
}

startServer();
