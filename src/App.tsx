import React, { useState, useEffect, useMemo } from 'react';
import { 
  Bell, Clock, UserCheck, Users, Shield, LogIn, 
  Plus, List, FileText, Key, RefreshCw, Upload, 
  MoreVertical, Calendar, CheckCircle2, XCircle,
  LogOut, ChevronRight, Menu, X, Camera, Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AppState, TeamLead, Trainer, Notice, AttendanceRecord } from './types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Header = ({ onAdminClick, logoUrl }: { onAdminClick: () => void, logoUrl?: string }) => (
  <header className="gradient-blue text-white py-8 px-4 shadow-lg relative overflow-hidden">
    <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl" />
    <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6 relative z-10">
      <div className="flex items-center gap-4 text-center md:text-left">
        {logoUrl && (
          <img 
            src={logoUrl} 
            alt="Platform Logo" 
            className="w-16 h-16 md:w-20 md:h-20 object-contain bg-white/10 p-2 rounded-2xl border border-white/20 shadow-inner"
            referrerPolicy="no-referrer"
          />
        )}
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-gold">Unity Earning E-Learning Platform</h1>
          <p className="text-lg md:text-xl text-white/80 mt-1">Attendance Management System</p>
        </div>
      </div>
      <button 
        onClick={onAdminClick}
        className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-full transition-all border border-white/20"
      >
        <Shield size={18} />
        <span>Admin Portal</span>
      </button>
    </div>
  </header>
);

const NoticeBoard = ({ notices }: { notices: Notice[] }) => (
  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
    <div className="bg-royal-blue p-4 flex items-center gap-2 text-white">
      <Bell size={20} className="text-gold" />
      <h2 className="font-bold uppercase tracking-wider text-sm">Notice Board</h2>
    </div>
    <div className="p-4 space-y-4">
      {notices.length > 0 ? (
        notices.map((notice) => (
          <div key={notice.id} className="border-l-4 border-gold bg-slate-50 p-3 rounded-r-lg">
            <p className="text-slate-700">{notice.content}</p>
            <span className="text-[10px] text-slate-400 mt-2 block uppercase font-mono">
              {format(new Date(notice.timestamp), 'MMM d, h:mm a')}
            </span>
          </div>
        ))
      ) : (
        <p className="text-slate-400 text-center py-4 italic">No active notices</p>
      )}
    </div>
  </div>
);

const TimerSection = ({ endTime }: { endTime: number }) => {
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      setTimeLeft(remaining);
    }, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  if (timeLeft <= 0) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-red-50 border-2 border-red-500/20 rounded-2xl p-6 text-center shadow-sm"
    >
      <div className="flex items-center justify-center gap-2 text-red-600 mb-2">
        <Clock className="animate-pulse" />
        <span className="font-bold uppercase tracking-widest text-sm">Live Timer Active</span>
      </div>
      <div className="text-5xl font-mono font-bold text-red-600 tabular-nums">
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </div>
      <p className="text-red-500/70 text-xs mt-2">Submit your code before the timer ends!</p>
    </motion.div>
  );
};

const AttendanceForm = ({ 
  stls,
  teamLeads, 
  trainers, 
  timerActive, 
  multiSubmission,
  onSubmit 
}: { 
  stls: any[],
  teamLeads: TeamLead[], 
  trainers: Trainer[], 
  timerActive: boolean,
  multiSubmission: boolean,
  onSubmit: (trainerId: number | null, teamLeadId: number | null, code: string, note: string) => Promise<void>
}) => {
  const [selectedStl, setSelectedStl] = useState<string>('');
  const [selectedLead, setSelectedLead] = useState<string>('');
  const [selectedTrainer, setSelectedTrainer] = useState<string>('');
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  useEffect(() => {
    if (multiSubmission) {
      setHasSubmitted(false);
      return;
    }
    const lastSubmission = localStorage.getItem('last_submission_date');
    const today = new Date().toLocaleDateString('en-CA');
    if (lastSubmission === today) {
      setHasSubmitted(true);
    }
  }, []);

  const filteredLeads = useMemo(() => {
    return teamLeads.filter(l => l.stl_id === parseInt(selectedStl));
  }, [selectedStl, teamLeads]);

  const filteredTrainers = useMemo(() => {
    if (selectedLead) {
      return trainers.filter(t => t.team_lead_id === parseInt(selectedLead));
    }
    if (selectedStl) {
      const stlLeadIds = teamLeads
        .filter(l => l.stl_id === parseInt(selectedStl))
        .map(l => l.id);
      return trainers.filter(t => stlLeadIds.includes(t.team_lead_id));
    }
    return [];
  }, [selectedStl, selectedLead, teamLeads, trainers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!selectedTrainer && !selectedLead) || code.length !== 4 || hasSubmitted) return;
    
    setLoading(true);
    setMessage(null);
    try {
      await onSubmit(
        selectedTrainer ? parseInt(selectedTrainer) : null, 
        selectedLead ? parseInt(selectedLead) : null, 
        code, 
        note
      );
      setMessage({ type: 'success', text: 'Attendance submitted successfully!' });
      setCode('');
      setNote('');
      if (!multiSubmission) {
        const today = new Date().toLocaleDateString('en-CA');
        localStorage.setItem('last_submission_date', today);
        setHasSubmitted(true);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Invalid Code' });
    } finally {
      setLoading(false);
    }
  };

  if (hasSubmitted) {
    return (
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center">
        <CheckCircle2 className="text-green-500 mx-auto mb-4" size={64} />
        <h2 className="text-2xl font-bold text-royal-blue mb-2">Already Submitted</h2>
        <p className="text-slate-600">You have already submitted attendance for today from this device. Multiple submissions are not allowed.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
      <h2 className="text-2xl font-bold text-royal-blue mb-6 flex items-center gap-2">
        <UserCheck className="text-gold" />
        Attendance Submission
      </h2>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select STL</label>
          <select 
            value={selectedStl}
            onChange={(e) => { setSelectedStl(e.target.value); setSelectedLead(''); setSelectedTrainer(''); }}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-royal-blue outline-none transition-all"
            required
          >
            <option value="">Choose an STL...</option>
            {stls.map(stl => <option key={stl.id} value={stl.id}>{stl.name}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select Team Leader (Optional if Trainer selected)</label>
          <select 
            value={selectedLead}
            onChange={(e) => { 
              setSelectedLead(e.target.value); 
              setSelectedTrainer(''); 
            }}
            disabled={!selectedStl}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-royal-blue outline-none transition-all disabled:opacity-50"
          >
            <option value="">Choose a Leader...</option>
            {filteredLeads.map(lead => <option key={lead.id} value={lead.id}>{lead.name}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select Team Trainer (Optional if Leader selected)</label>
          <select 
            value={selectedTrainer}
            onChange={(e) => {
              const trainerId = e.target.value;
              setSelectedTrainer(trainerId);
            }}
            disabled={!selectedStl}
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-royal-blue outline-none transition-all disabled:opacity-50"
          >
            <option value="">Choose a Trainer...</option>
            {filteredTrainers.map(t => {
              const lead = teamLeads.find(l => l.id === t.team_lead_id);
              return (
                <option key={t.id} value={t.id}>
                  {t.name} {!selectedLead && lead ? `(${lead.name})` : ''}
                </option>
              );
            })}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">4-Digit Attendance Code</label>
          <input 
            type="text"
            maxLength={4}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="e.g. 4589"
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-royal-blue outline-none transition-all text-center text-2xl tracking-widest font-mono"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Note (Optional)</label>
          <textarea 
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note if needed..."
            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-royal-blue outline-none transition-all h-20 resize-none"
          />
        </div>

        <button 
          type="submit"
          disabled={!timerActive || loading}
          className={cn(
            "w-full py-4 rounded-xl font-bold text-white transition-all shadow-lg flex items-center justify-center gap-2",
            timerActive ? "gradient-blue hover:scale-[1.02] active:scale-95" : "bg-slate-300 cursor-not-allowed"
          )}
        >
          {loading ? <RefreshCw className="animate-spin" /> : "Submit Attendance"}
        </button>

        {!timerActive && (
          <p className="text-center text-red-500 text-sm font-medium">
            Timer is not active. Submission disabled.
          </p>
        )}

        <AnimatePresence>
          {message && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={cn(
                "p-4 rounded-xl text-center font-medium",
                message.type === 'success' ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"
              )}
            >
              {message.text}
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
};

const SummaryCard = ({ title, value, icon: Icon, color }: { title: string, value: string | number, icon: any, color: string }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex items-center gap-4">
    <div className={cn("p-4 rounded-xl", color)}>
      <Icon className="text-white" size={24} />
    </div>
    <div>
      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{title}</p>
      <p className="text-2xl font-bold text-slate-800">{value}</p>
    </div>
  </div>
);

// --- Admin Components ---

const AdminLogin = ({ onLogin }: { onLogin: (pass: string) => Promise<void> }) => {
  const [username, setUsername] = useState('Admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onLogin(password);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-dark-navy p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="gradient-blue p-8 text-center">
          <Shield size={48} className="text-gold mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white">Admin Access</h2>
          <p className="text-white/60">Enter credentials to manage system</p>
        </div>
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase">Username</label>
            <input 
              type="text"
              value={username}
              readOnly
              className="w-full p-3 bg-slate-100 border border-slate-200 rounded-xl outline-none text-slate-500"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase">Password</label>
            <input 
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-royal-blue outline-none"
              required
            />
          </div>
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}
          <button type="submit" className="w-full py-4 gradient-blue text-white rounded-xl font-bold shadow-lg hover:opacity-90 transition-all">
            Login to Dashboard
          </button>
        </form>
      </motion.div>
    </div>
  );
};

const VSModal = ({ data, reports, onClose }: { data: { type: 'trainer' | 'lead', id: number, name: string }, reports: AttendanceRecord[], onClose: () => void }) => {
  const filtered = useMemo(() => {
    if (data.type === 'trainer') {
      return reports.filter(r => r.trainer_id === data.id);
    } else {
      return reports.filter(r => r.team_lead_id === data.id);
    }
  }, [data, reports]);

  const currentMonthStats = useMemo(() => {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();
    
    const monthRecords = filtered.filter(r => {
      const d = new Date(r.timestamp);
      return d.getMonth() === month && d.getFullYear() === year && r.status === 'valid';
    });
    
    return monthRecords.length;
  }, [filtered]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-6 gradient-blue text-white flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold">VS (View Submission)</h3>
            <p className="text-white/70 text-sm">{data.name} • {data.type === 'trainer' ? 'Trainer' : 'Leader'}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-all">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 bg-slate-50 border-b flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-100 rounded-xl">
              <Calendar className="text-emerald-600" size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Current Month Submissions</p>
              <p className="text-2xl font-bold text-slate-800">{currentMonthStats} Courses</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <FileText size={48} className="mx-auto mb-4 opacity-20" />
              <p>No submission records found.</p>
            </div>
          ) : (
            filtered.map((r, idx) => (
              <div key={idx} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      r.status === 'valid' ? "bg-green-500" : "bg-red-500"
                    )} />
                    <span className={cn(
                      "text-xs font-bold uppercase tracking-wider",
                      r.status === 'valid' ? "text-green-600" : "text-red-600"
                    )}>
                      {r.status === 'valid' ? 'Correct Code' : 'Invalid Code'}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 font-medium">
                    {format(new Date(r.timestamp), 'MMM dd, yyyy • hh:mm a')}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-3 rounded-xl">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Submitted Code</p>
                    <p className="text-lg font-mono font-bold text-slate-700 tracking-widest">{r.code}</p>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Note</p>
                    <p className="text-sm text-slate-600 italic truncate">{r.note || 'No note provided'}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
};

const NewDetailsModal = ({ 
  person, 
  reports, 
  onClose 
}: { 
  person: { type: 'trainer' | 'lead', id: number, name: string, stlName: string }, 
  reports: AttendanceRecord[], 
  onClose: () => void 
}) => {
  const filteredReports = reports.filter(r => 
    person.type === 'trainer' ? r.trainer_id === person.id : r.team_lead_id === person.id
  );

  const currentMonth = format(new Date(), 'MMMM');

  const monthlyStats = useMemo(() => {
    const stats: Record<string, number> = {};
    filteredReports.forEach(r => {
      const month = format(new Date(r.timestamp), 'MMMM');
      stats[month] = (stats[month] || 0) + 1;
    });
    return stats;
  }, [filteredReports]);

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="bg-royal-blue p-6 text-white flex justify-between items-center relative">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 blur-2xl" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <Shield size={14} className="text-gold" />
              <p className="text-xs text-white/60 uppercase tracking-widest">STL: {person.stlName}</p>
            </div>
            <h3 className="text-2xl font-bold">{person.name}</h3>
            <p className="text-sm text-white/80">{person.type === 'trainer' ? 'Team Trainer' : 'Team Leader'} Submission Data</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-all relative z-10">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-8 bg-slate-50/30">
          {/* Monthly Summary */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Monthly Submissions</h4>
              <div className="bg-gold/10 text-gold px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider">
                {currentMonth} Stats
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(monthlyStats).map(([month, count]) => (
                <div 
                  key={month} 
                  className={cn(
                    "p-4 rounded-2xl border text-center transition-all",
                    month === currentMonth 
                      ? "bg-white border-gold shadow-md scale-105 ring-2 ring-gold/20" 
                      : "bg-white border-slate-100"
                  )}
                >
                  <p className={cn(
                    "text-xs mb-1",
                    month === currentMonth ? "text-gold font-bold" : "text-slate-500"
                  )}>{month}</p>
                  <p className={cn(
                    "text-2xl font-bold",
                    month === currentMonth ? "text-slate-900" : "text-royal-blue"
                  )}>{count}</p>
                </div>
              ))}
              {Object.keys(monthlyStats).length === 0 && (
                <p className="col-span-full text-slate-400 italic text-center py-4">No submissions recorded this year</p>
              )}
            </div>
          </div>

          {/* Detailed History */}
          <div>
            <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Submission History</h4>
            <div className="space-y-3">
              {filteredReports.map((r, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-100 shadow-sm hover:border-royal-blue/30 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100">
                      <Calendar size={18} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-700">{format(new Date(r.timestamp), 'EEEE')}</p>
                      <p className="text-xs text-slate-500">{format(new Date(r.timestamp), 'MMMM d, yyyy')}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-royal-blue text-lg">{format(new Date(r.timestamp), 'h:mm a')}</p>
                    <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Code: {r.code}</p>
                  </div>
                </div>
              ))}
              {filteredReports.length === 0 && (
                <p className="text-slate-400 italic text-center py-8">No submission history found</p>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 border-t bg-white flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <p className="text-sm text-slate-500">Total Submissions: <span className="font-bold text-slate-800">{filteredReports.length}</span></p>
          </div>
          <button 
            onClick={onClose}
            className="px-8 py-2 bg-royal-blue text-white rounded-xl font-bold shadow-lg hover:opacity-90 transition-all"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminView, setAdminView] = useState<'dashboard' | 'reports' | 'teams' | 'settings'>('dashboard');
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [viewingData, setViewingData] = useState<{ type: 'trainer' | 'lead', id: number, name: string, stlName: string } | null>(null);
  const [viewingVS, setViewingVS] = useState<{ type: 'trainer' | 'lead', id: number, name: string } | null>(null);
  const [reports, setReports] = useState<AttendanceRecord[]>([]);

  const [error, setError] = useState<string | null>(null);
  
  // Team Management State
  const [newStlName, setNewStlName] = useState('');
  const [newLeadName, setNewLeadName] = useState('');
  const [newTrainerName, setNewTrainerName] = useState('');
  const [selectedStlForLead, setSelectedStlForLead] = useState('');
  const [selectedLeadForTrainer, setSelectedLeadForTrainer] = useState('');
  const [activeMenu, setActiveMenu] = useState<{type: 'stl' | 'lead' | 'trainer', id: number} | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{type: 'stl' | 'lead' | 'trainer', id: number} | null>(null);

  useEffect(() => {
    fetchInitialState().catch(err => {
      console.error('Failed to fetch initial state:', err);
      setError('Failed to connect to server. Please refresh.');
    });

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket;
    
    try {
      ws = new WebSocket(`${protocol}//${window.location.host}`);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ATTENDANCE_UPDATE' || data.type === 'DATA_UPDATE' || data.type === 'NOTICE_UPDATE' || data.type === 'TIMER_START') {
            fetchInitialState();
            if (isAdmin) fetchReports();
          }
        } catch (e) {
          console.error('WS message parse error:', e);
        }
      };
      ws.onerror = (e) => console.error('WS Error:', e);
    } catch (e) {
      console.error('WS Connection error:', e);
    }

    return () => {
      if (ws) ws.close();
    };
  }, [isAdmin]);

  const fetchInitialState = async () => {
    try {
      const res = await fetch('/api/initial-state');
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const data = await res.json();
      setState(data);
      setError(null);
    } catch (err) {
      console.error('Fetch error:', err);
      throw err;
    }
  };

  const fetchReports = async () => {
    const res = await fetch('/api/admin/reports');
    const data = await res.json();
    setReports(data);
  };

  const handleLogin = async (password: string) => {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Admin', password })
    });
    if (res.ok) {
      setIsAdmin(true);
      setShowAdminLogin(false);
      fetchReports();
    } else {
      throw new Error('Invalid Password');
    }
  };

  const submitAttendance = async (trainerId: number | null, teamLeadId: number | null, code: string, note: string) => {
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trainerId, teamLeadId, code, note })
    });
    
    if (!res.ok) {
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await res.json();
        throw new Error(data.message || 'Submission failed');
      } else {
        const text = await res.text();
        console.error('Server error (non-JSON):', text);
        // If it's a 404, it might be the Vite fallback page
        if (res.status === 404) {
          throw new Error('API route not found. Please check if the server is running correctly.');
        }
        throw new Error(`Server error (${res.status}). Please try again later.`);
      }
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <XCircle size={48} className="text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-800 mb-2">Connection Error</h2>
        <p className="text-slate-600 mb-6">{error}</p>
        <button 
          onClick={() => window.location.reload()}
          className="px-6 py-2 gradient-blue text-white rounded-xl font-bold shadow-lg"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <RefreshCw size={48} className="text-royal-blue animate-spin mb-4" />
        <p className="text-slate-500 font-medium animate-pulse">Connecting to Unity Earning System...</p>
      </div>
    );
  }

  if (showAdminLogin) return <AdminLogin onLogin={handleLogin} />;

  if (isAdmin) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
        {/* Sidebar */}
        <aside className="w-full md:w-64 bg-dark-navy text-white flex flex-col">
          <div className="p-6 border-b border-white/10">
            <h2 className="text-xl font-bold text-gold">Admin Panel</h2>
            <p className="text-xs text-white/50">Unity Earning System</p>
          </div>
          <nav className="flex-1 p-4 space-y-2">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: List },
              { id: 'teams', label: 'Team Management', icon: Users },
              { id: 'reports', label: 'Attendance Reports', icon: FileText },
              { id: 'settings', label: 'System Settings', icon: Shield },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setAdminView(item.id as any)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                  adminView === item.id ? "bg-royal-blue text-white shadow-lg" : "text-white/60 hover:bg-white/5"
                )}
              >
                <item.icon size={20} />
                <span className="font-medium">{item.label}</span>
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-white/10">
            <button 
              onClick={() => setIsAdmin(false)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-all font-medium"
            >
              <LogOut size={20} />
              <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 md:p-8 overflow-y-auto">
          <header className="mb-8 flex justify-between items-center">
            <h2 className="text-2xl font-bold text-slate-800 capitalize">{adminView}</h2>
            <div className="text-sm text-slate-500 font-medium">
              {format(new Date(), 'EEEE, MMMM do yyyy')}
            </div>
          </header>

          <AnimatePresence mode="wait">
            {adminView === 'dashboard' && (
              <motion.div 
                key="dash"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <SummaryCard title="Total Trainers" value={state.stats.totalTrainers} icon={Users} color="bg-blue-600" />
                  <SummaryCard title="Submitted Today" value={state.stats.submittedToday} icon={CheckCircle2} color="bg-green-600" />
                  <SummaryCard title="Not Submitted" value={state.stats.notSubmittedToday} icon={XCircle} color="bg-red-600" />
                  <SummaryCard title="Attendance Rate" value={`${state.stats.percentage}%`} icon={Calendar} color="bg-gold" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Controls */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                    <h3 className="text-lg font-bold text-slate-800 border-b pb-4">Quick Actions</h3>
                    
                    <div className="space-y-4">
                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                        <p className="font-bold text-slate-800">Attendance Timer</p>
                        <div className="flex flex-col gap-3">
                          <div className="flex gap-2">
                            <input 
                              type="number" 
                              id="customTimerInput"
                              placeholder="Minutes"
                              className="flex-1 p-2 border rounded-lg outline-none focus:ring-2 ring-royal-blue bg-white"
                              defaultValue={5}
                            />
                            <button 
                              onClick={() => {
                                const input = document.getElementById('customTimerInput') as HTMLInputElement;
                                const mins = parseInt(input.value);
                                if (mins > 0) {
                                  fetch('/api/admin/set-timer', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ minutes: mins })
                                  });
                                }
                              }}
                              className="px-6 py-2 gradient-blue text-white rounded-lg font-bold shadow-md hover:scale-105 transition-all"
                            >
                              Start Timer
                            </button>
                          </div>
                          <button 
                            onClick={() => {
                              fetch('/api/admin/set-timer', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ minutes: -1 }) // Use -1 or 0 to stop
                              });
                            }}
                            className="w-full py-2 bg-red-100 text-red-600 rounded-lg font-bold hover:bg-red-200 transition-all border border-red-200"
                          >
                            Stop Timer Now
                          </button>
                        </div>
                      </div>


                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                        <p className="font-bold text-slate-800">Set Attendance Code</p>
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            id="adminCodeInput"
                            maxLength={4}
                            placeholder="New Code"
                            className="flex-1 p-2 border rounded-lg outline-none focus:ring-2 ring-royal-blue"
                          />
                          <button 
                            onClick={() => {
                              const input = document.getElementById('adminCodeInput') as HTMLInputElement;
                              if (input.value.length === 4) {
                                fetch('/api/admin/set-code', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ code: input.value })
                                });
                                input.value = '';
                              }
                            }}
                            className="bg-royal-blue text-white px-4 py-2 rounded-lg font-bold hover:bg-blue-700 transition-all"
                          >
                            Update
                          </button>
                        </div>
                      </div>

                      <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                        <p className="font-bold text-slate-800">Post Notice</p>
                        <textarea 
                          id="adminNoticeInput"
                          placeholder="Write important notice here..."
                          className="w-full p-3 border rounded-lg outline-none focus:ring-2 ring-royal-blue h-24 resize-none"
                        />
                        <button 
                          onClick={() => {
                            const input = document.getElementById('adminNoticeInput') as HTMLTextAreaElement;
                            if (input.value) {
                              fetch('/api/admin/add-notice', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ content: input.value })
                              });
                              input.value = '';
                            }
                          }}
                          className="w-full bg-royal-blue text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-all"
                        >
                          Post Notice
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Recent Activity */}
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                    <h3 className="text-lg font-bold text-slate-800 border-b pb-4 mb-4">Recent Submissions</h3>
                    <div className="space-y-4">
                      {reports.slice(0, 5).map(report => (
                        <div key={report.id} className="flex items-center justify-between p-3 hover:bg-slate-50 rounded-lg transition-all border-b last:border-0">
                          <div>
                            <p className="font-bold text-slate-800">{report.trainer_name}</p>
                            <p className="text-xs text-slate-500">{report.team_lead_name}</p>
                          </div>
                          <div className="text-right">
                            <span className={cn(
                              "text-[10px] font-bold uppercase px-2 py-1 rounded-full",
                              report.status === 'valid' ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                            )}>
                              {report.status}
                            </span>
                            <p className="text-[10px] text-slate-400 mt-1">{format(new Date(report.timestamp.replace(' ', 'T') + 'Z'), 'h:mm a')}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {adminView === 'teams' && (
              <motion.div 
                key="teams"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                {/* STL Section */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                    <h3 className="text-xl font-bold text-slate-800">Manage STLs</h3>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={newStlName}
                        onChange={(e) => setNewStlName(e.target.value)}
                        placeholder="New STL Name"
                        className="p-3 border rounded-xl outline-none focus:ring-2 ring-royal-blue w-full md:w-64 bg-white"
                      />
                      <button 
                        onClick={async () => {
                          if (newStlName) {
                            try {
                              const res = await fetch('/api/admin/add-stl', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ name: newStlName })
                              });
                              if (res.ok) {
                                setNewStlName('');
                                await fetchInitialState();
                              } else {
                                alert('Failed to add STL');
                              }
                            } catch (e) {
                              alert('Error adding STL');
                            }
                          }
                        }}
                        className="bg-royal-blue text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-md whitespace-nowrap"
                      >
                        Add STL
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {state.stls.map(stl => (
                      <div key={stl.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex justify-between items-center relative">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-royal-blue flex items-center justify-center text-white font-bold shadow-sm">
                            S
                          </div>
                          <span className="font-bold text-slate-700">{stl.name}</span>
                        </div>
                        
                        <div className="relative">
                          <button 
                            onClick={() => {
                              const isOpen = activeMenu?.id === stl.id && activeMenu?.type === 'stl';
                              setActiveMenu(isOpen ? null : {type: 'stl', id: stl.id});
                              setConfirmDelete(null);
                            }}
                            className="p-2 hover:bg-slate-200 rounded-full transition-all text-slate-400"
                          >
                            <MoreVertical size={20} />
                          </button>
                          
                          {activeMenu?.type === 'stl' && activeMenu?.id === stl.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-white border rounded-xl shadow-xl z-50 overflow-hidden">
                              <div className="p-2 border-b bg-slate-50">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">STL Options</p>
                              </div>
                              
                              {confirmDelete?.type === 'stl' && confirmDelete?.id === stl.id ? (
                                <button 
                                  onClick={async () => {
                                    setActiveMenu(null);
                                    setConfirmDelete(null);
                                    console.log('Frontend: Requesting removal of STL ID:', stl.id);
                                    try {
                                      const res = await fetch('/api/admin/remove-stl', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ id: stl.id })
                                      });
                                      if (res.ok) {
                                        await fetchInitialState();
                                      } else {
                                        const data = await res.json();
                                        alert(data.message || 'Delete failed');
                                      }
                                    } catch (e) {
                                      alert('Error deleting STL');
                                    }
                                  }}
                                  className="w-full text-left px-4 py-3 bg-red-600 text-white flex items-center gap-2 text-sm font-bold animate-pulse"
                                >
                                  <Check size={16} />
                                  Confirm Delete?
                                </button>
                              ) : (
                                <button 
                                  onClick={() => setConfirmDelete({ type: 'stl', id: stl.id })}
                                  className="w-full text-left px-4 py-3 text-red-500 hover:bg-red-50 flex items-center gap-2 text-sm font-bold"
                                >
                                  <X size={16} />
                                  Remove STL
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Team Leader Section */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                    <h3 className="text-xl font-bold text-slate-800">Manage Team Leaders</h3>
                    <div className="flex flex-col md:flex-row gap-2">
                      <select 
                        className="p-3 border rounded-xl outline-none focus:ring-2 ring-royal-blue bg-white"
                        value={selectedStlForLead}
                        onChange={(e) => setSelectedStlForLead(e.target.value)}
                      >
                        <option value="">Select STL</option>
                        {state.stls.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                      <input 
                        type="text" 
                        value={newLeadName}
                        onChange={(e) => setNewLeadName(e.target.value)}
                        placeholder="New Leader Name"
                        className="p-3 border rounded-xl outline-none focus:ring-2 ring-royal-blue w-full md:w-64 bg-white"
                      />
                      <button 
                        onClick={async () => {
                          if (selectedStlForLead && newLeadName) {
                            try {
                              const res = await fetch('/api/admin/add-team-lead', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ stlId: parseInt(selectedStlForLead), name: newLeadName })
                              });
                              if (res.ok) {
                                setNewLeadName('');
                                await fetchInitialState();
                              } else {
                                alert('Failed to add Leader');
                              }
                            } catch (e) {
                              alert('Error adding Leader');
                            }
                          } else {
                            alert('Please select STL and enter name');
                          }
                        }}
                        className="bg-royal-blue text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-md whitespace-nowrap"
                      >
                        Add Leader
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {state.teamLeads.map(lead => {
                      const stl = state.stls.find(s => s.id === lead.stl_id);
                      return (
                        <div key={lead.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 relative">
                          <div className="flex justify-between items-start">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold shadow-sm">
                                L
                              </div>
                              <div>
                                <p className="font-bold text-slate-700">{lead.name}</p>
                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">STL: {stl?.name || 'Unknown'}</p>
                              </div>
                            </div>
                            
                            <div className="relative">
                              <button 
                                onClick={() => {
                                  const isOpen = activeMenu?.id === lead.id && activeMenu?.type === 'lead';
                                  setActiveMenu(isOpen ? null : {type: 'lead', id: lead.id});
                                  setConfirmDelete(null);
                                }}
                                className="p-2 hover:bg-slate-200 rounded-full transition-all text-slate-400"
                              >
                                <MoreVertical size={20} />
                              </button>
                              
                              {activeMenu?.type === 'lead' && activeMenu?.id === lead.id && (
                                <div className="absolute right-0 top-full mt-1 w-56 bg-white border rounded-xl shadow-xl z-50 overflow-hidden">
                                  <div className="p-2 border-b bg-slate-50">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">Leader Options</p>
                                  </div>
                                  <button 
                                    onClick={() => {
                                      setActiveMenu(null);
                                      setViewingData({ type: 'lead', id: lead.id, name: lead.name, stlName: stl?.name || 'Unknown' });
                                    }}
                                    className="w-full text-left px-4 py-3 text-royal-blue hover:bg-blue-50 flex items-center gap-2 text-sm font-bold border-b"
                                  >
                                    <FileText size={16} />
                                    New Details
                                  </button>
                                  <button 
                                    onClick={() => {
                                      setActiveMenu(null);
                                      setViewingVS({ type: 'lead', id: lead.id, name: lead.name });
                                    }}
                                    className="w-full text-left px-4 py-3 text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 text-sm font-bold border-b"
                                  >
                                    <CheckCircle2 size={16} />
                                    VS (View Submission)
                                  </button>
                                  
                                  {confirmDelete?.type === 'lead' && confirmDelete?.id === lead.id ? (
                                    <button 
                                      onClick={async () => {
                                        setActiveMenu(null);
                                        setConfirmDelete(null);
                                        try {
                                          const res = await fetch('/api/admin/remove-team-lead', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({ id: lead.id })
                                          });
                                          if (res.ok) {
                                            await fetchInitialState();
                                          } else {
                                            const data = await res.json();
                                            alert(data.message || 'Delete failed');
                                          }
                                        } catch (e) {
                                          alert('Error deleting Leader');
                                        }
                                      }}
                                      className="w-full text-left px-4 py-3 bg-red-600 text-white flex items-center gap-2 text-sm font-bold animate-pulse"
                                    >
                                      <Check size={16} />
                                      Confirm Delete?
                                    </button>
                                  ) : (
                                    <button 
                                      onClick={() => setConfirmDelete({ type: 'lead', id: lead.id })}
                                      className="w-full text-left px-4 py-3 text-red-500 hover:bg-red-50 flex items-center gap-2 text-sm font-bold"
                                    >
                                      <X size={16} />
                                      Remove Leader
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Team Trainer Section */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                    <h3 className="text-xl font-bold text-slate-800">Manage Team Trainers</h3>
                    <div className="flex flex-col md:flex-row gap-2">
                      <select 
                        className="p-3 border rounded-xl outline-none focus:ring-2 ring-royal-blue bg-white"
                        value={selectedLeadForTrainer}
                        onChange={(e) => setSelectedLeadForTrainer(e.target.value)}
                      >
                        <option value="">Select Leader</option>
                        {state.teamLeads.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                      </select>
                      <input 
                        type="text" 
                        value={newTrainerName}
                        onChange={(e) => setNewTrainerName(e.target.value)}
                        placeholder="New Trainer Name"
                        className="p-3 border rounded-xl outline-none focus:ring-2 ring-royal-blue w-full md:w-64 bg-white"
                      />
                      <button 
                        onClick={async () => {
                          if (selectedLeadForTrainer && newTrainerName) {
                            try {
                              const res = await fetch('/api/admin/add-trainer', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ teamLeadId: parseInt(selectedLeadForTrainer), name: newTrainerName })
                              });
                              if (res.ok) {
                                setNewTrainerName('');
                                await fetchInitialState();
                              } else {
                                alert('Failed to add Trainer');
                              }
                            } catch (e) {
                              alert('Error adding Trainer');
                            }
                          } else {
                            alert('Please select Leader and enter name');
                          }
                        }}
                        className="bg-royal-blue text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-md whitespace-nowrap"
                      >
                        Add Trainer
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {state.trainers.map(t => {
                      const lead = state.teamLeads.find(l => l.id === t.team_lead_id);
                      const stl = state.stls.find(s => s.id === lead?.stl_id);
                      return (
                        <div key={t.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 relative">
                          <div className="flex justify-between items-start">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 shadow-sm">
                                <Camera size={18} />
                              </div>
                              <div>
                                <p className="font-bold text-slate-700">{t.name}</p>
                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Lead: {lead?.name || 'Unknown'}</p>
                              </div>
                            </div>
                            
                            <div className="relative">
                              <button 
                                onClick={() => {
                                  const isOpen = activeMenu?.id === t.id && activeMenu?.type === 'trainer';
                                  setActiveMenu(isOpen ? null : {type: 'trainer', id: t.id});
                                  setConfirmDelete(null);
                                }}
                                className="p-2 hover:bg-slate-200 rounded-full transition-all text-slate-400"
                              >
                                <MoreVertical size={20} />
                              </button>
                              
                              {activeMenu?.type === 'trainer' && activeMenu?.id === t.id && (
                                <div className="absolute right-0 top-full mt-1 w-56 bg-white border rounded-xl shadow-xl z-50 overflow-hidden">
                                  <div className="p-2 border-b bg-slate-50">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">Trainer Options</p>
                                  </div>
                                  <button 
                                    onClick={() => {
                                      setActiveMenu(null);
                                      setViewingData({ type: 'trainer', id: t.id, name: t.name, stlName: stl?.name || 'Unknown' });
                                    }}
                                    className="w-full text-left px-4 py-3 text-royal-blue hover:bg-blue-50 flex items-center gap-2 text-sm font-bold border-b"
                                  >
                                    <FileText size={16} />
                                    New Details
                                  </button>
                                  <button 
                                    onClick={() => {
                                      setActiveMenu(null);
                                      setViewingVS({ type: 'trainer', id: t.id, name: t.name });
                                    }}
                                    className="w-full text-left px-4 py-3 text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 text-sm font-bold border-b"
                                  >
                                    <CheckCircle2 size={16} />
                                    VS (View Submission)
                                  </button>
                                  
                                  {confirmDelete?.type === 'trainer' && confirmDelete?.id === t.id ? (
                                    <button 
                                      onClick={async () => {
                                        setActiveMenu(null);
                                        setConfirmDelete(null);
                                        try {
                                          const res = await fetch('/api/admin/remove-trainer', {
                                            method: 'POST',
                                            headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify({ id: t.id })
                                          });
                                          if (res.ok) {
                                            await fetchInitialState();
                                          } else {
                                            const data = await res.json();
                                            alert(data.message || 'Delete failed');
                                          }
                                        } catch (e) {
                                          alert('Error deleting Trainer');
                                        }
                                      }}
                                      className="w-full text-left px-4 py-3 bg-red-600 text-white flex items-center gap-2 text-sm font-bold animate-pulse"
                                    >
                                      <Check size={16} />
                                      Confirm Delete?
                                    </button>
                                  ) : (
                                    <button 
                                      onClick={() => setConfirmDelete({ type: 'trainer', id: t.id })}
                                      className="w-full text-left px-4 py-3 text-red-500 hover:bg-red-50 flex items-center gap-2 text-sm font-bold"
                                    >
                                      <X size={16} />
                                      Remove Trainer
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {adminView === 'reports' && (
              <motion.div 
                key="reports"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">Trainer</th>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">Team Leader</th>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">STL</th>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">Date/Time</th>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">Code</th>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">Note</th>
                        <th className="p-4 font-bold text-xs uppercase text-slate-500">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.map(report => (
                        <tr key={report.id} className="border-b last:border-0 hover:bg-slate-50 transition-all">
                          <td className="p-4 font-medium text-slate-800">{report.trainer_name}</td>
                          <td className="p-4 text-slate-600">{report.team_lead_name}</td>
                          <td className="p-4 text-slate-600">{report.stl_name}</td>
                          <td className="p-4 text-slate-500 text-sm">
                            {format(new Date(report.timestamp.replace(' ', 'T') + 'Z'), 'MMM d, yyyy h:mm a')}
                          </td>
                          <td className="p-4 font-mono text-slate-600">{report.code}</td>
                          <td className="p-4 text-slate-600 text-sm max-w-xs truncate">{report.note}</td>
                          <td className="p-4">
                            <span className={cn(
                              "px-3 py-1 rounded-full text-[10px] font-bold uppercase",
                              report.status === 'valid' ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                            )}>
                              {report.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {adminView === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="max-w-2xl space-y-8"
              >
                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                  <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <RefreshCw className="text-gold" />
                    Submission Settings
                  </h3>
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <p className="font-bold text-slate-700">Multi-Submission Mode</p>
                      <p className="text-xs text-slate-500">Allow users to submit multiple times from the same device</p>
                    </div>
                    <button 
                      onClick={async () => {
                        const res = await fetch('/api/admin/toggle-multi-submission', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ enabled: !state.multiSubmission })
                        });
                        if (res.ok) fetchInitialState();
                      }}
                      className={cn(
                        "w-14 h-8 rounded-full relative transition-all duration-300",
                        state.multiSubmission ? "bg-emerald-500" : "bg-slate-300"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-6 h-6 bg-white rounded-full shadow-sm transition-all duration-300",
                        state.multiSubmission ? "left-7" : "left-1"
                      )} />
                    </button>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                  <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <Key className="text-gold" />
                    Change Admin Password
                  </h3>
                  <div className="grid grid-cols-1 gap-4">
                    <input type="password" id="currPass" placeholder="Current Password" className="p-3 border rounded-xl outline-none" />
                    <input type="password" id="newPass" placeholder="New Password" className="p-3 border rounded-xl outline-none" />
                    <button 
                      onClick={async () => {
                        const curr = (document.getElementById('currPass') as HTMLInputElement).value;
                        const next = (document.getElementById('newPass') as HTMLInputElement).value;
                        const res = await fetch('/api/admin/change-password', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ currentPassword: curr, newPassword: next })
                        });
                        if (res.ok) alert('Password updated!');
                        else alert('Failed to update password');
                      }}
                      className="py-3 gradient-blue text-white rounded-xl font-bold shadow-lg"
                    >
                      Update Password
                    </button>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 space-y-6">
                  <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <Upload className="text-gold" />
                    Upload Resources
                  </h3>
                  <div className="space-y-4">
                    <input 
                      type="file" 
                      id="fileUpload"
                      className="w-full p-2 border rounded-xl"
                    />
                    <button 
                      onClick={async () => {
                        const fileInput = document.getElementById('fileUpload') as HTMLInputElement;
                        if (fileInput.files?.[0]) {
                          const formData = new FormData();
                          formData.append('file', fileInput.files[0]);
                          const res = await fetch('/api/admin/upload', {
                            method: 'POST',
                            body: formData
                          });
                          if (res.ok) {
                            alert('File uploaded!');
                            fileInput.value = '';
                            fetchInitialState();
                          }
                        }
                      }}
                      className="w-full py-3 gradient-blue text-white rounded-xl font-bold"
                    >
                      Upload File
                    </button>
                  </div>
                </div>

                <div className="bg-red-50 p-8 rounded-2xl border border-red-200 space-y-6">
                  <h3 className="text-xl font-bold text-red-800 flex items-center gap-2">
                    <RefreshCw className="text-red-600" />
                    System Reset
                  </h3>
                  <p className="text-red-700/70 text-sm">
                    Warning: This will permanently delete all team leads, trainers, attendance history, and notices. This action cannot be undone.
                  </p>
                  <button 
                    onClick={async () => {
                      if (confirm('Are you absolutely sure you want to reset the entire system? This will delete ALL data including STLs.')) {
                        try {
                          const res = await fetch('/api/admin/reset', { method: 'POST' });
                          if (res.ok) {
                            await fetchInitialState();
                            alert('System reset successfully');
                          } else {
                            alert('Failed to reset system');
                          }
                        } catch (e) {
                          alert('Error resetting system');
                        }
                      }
                    }}
                    className="w-full py-4 bg-red-600 text-white rounded-xl font-bold shadow-lg hover:bg-red-700 transition-all"
                  >
                    Reset System Now
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {viewingData && (
          <NewDetailsModal 
            person={viewingData} 
            reports={reports} 
            onClose={() => setViewingData(null)} 
          />
        )}

        {viewingVS && (
          <VSModal 
            data={viewingVS} 
            reports={reports} 
            onClose={() => setViewingVS(null)} 
          />
        )}
      </div>
    );
  }

  const latestLogo = state.uploads?.[0]?.filepath;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header onAdminClick={() => setShowAdminLogin(true)} logoUrl={latestLogo} />
      
      <main className="flex-1 max-w-6xl mx-auto w-full p-4 md:p-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Notices & Timer */}
          <div className="lg:col-span-1 space-y-8">
            <TimerSection endTime={state.timerEnd} />
            <NoticeBoard notices={state.notices} />
            
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Upload size={18} className="text-gold" />
                Shared Resources
              </h3>
              <div className="space-y-3">
                {state.uploads.length > 0 ? (
                  state.uploads.map(u => (
                    <a key={u.id} href={u.filepath} className="flex items-center gap-3 p-3 hover:bg-slate-50 rounded-xl border border-slate-100 transition-all group">
                      <FileText className="text-slate-400 group-hover:text-royal-blue" />
                      <span className="text-sm font-medium text-slate-600 truncate">{u.filename}</span>
                    </a>
                  ))
                ) : (
                  <p className="text-slate-400 text-xs text-center py-4 italic">No files uploaded yet</p>
                )}
              </div>
            </div>
          </div>

          {/* Middle Column: Form */}
          <div className="lg:col-span-2 space-y-8">
            <AttendanceForm 
              stls={state.stls}
              teamLeads={state.teamLeads} 
              trainers={state.trainers} 
              timerActive={Date.now() < state.timerEnd}
              multiSubmission={state.multiSubmission}
              onSubmit={submitAttendance}
            />

            {/* Stats Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SummaryCard title="Total Trainers" value={state.stats.totalTrainers} icon={Users} color="bg-royal-blue" />
              <SummaryCard title="Submitted Today" value={state.stats.submittedToday} icon={CheckCircle2} color="bg-green-600" />
              <SummaryCard title="Not Submitted" value={state.stats.notSubmittedToday} icon={XCircle} color="bg-red-600" />
              <SummaryCard title="Attendance %" value={`${state.stats.percentage}%`} icon={Calendar} color="bg-gold" />
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 px-4 mt-12">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-slate-400 text-sm">© {new Date().getFullYear()} Unity Earning E-Learning Platform. All rights reserved.</p>
          <div className="mt-4 flex justify-center gap-6">
            <a href="#" className="text-slate-400 hover:text-royal-blue transition-all text-xs font-bold uppercase tracking-widest">Privacy Policy</a>
            <a href="#" className="text-slate-400 hover:text-royal-blue transition-all text-xs font-bold uppercase tracking-widest">Terms of Service</a>
            <a href="#" className="text-slate-400 hover:text-royal-blue transition-all text-xs font-bold uppercase tracking-widest">Support</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
