export interface STL {
  id: number;
  name: string;
}

export interface TeamLead {
  id: number;
  stl_id: number;
  name: string;
}

export interface Trainer {
  id: number;
  team_lead_id: number;
  name: string;
}

export interface Notice {
  id: number;
  content: string;
  timestamp: string;
}

export interface AttendanceRecord {
  id: number;
  trainer_id: number;
  team_lead_id?: number;
  trainer_name?: string;
  team_lead_name?: string;
  stl_name?: string;
  code: string;
  note: string;
  status: 'valid' | 'invalid';
  timestamp: string;
}

export interface Stats {
  totalTrainers: number;
  submittedToday: number;
  notSubmittedToday: number;
  percentage: number;
}

export interface AppState {
  stls: STL[];
  teamLeads: TeamLead[];
  trainers: Trainer[];
  notices: Notice[];
  timerEnd: number;
  multiSubmission: boolean;
  uploads: any[];
  stats: Stats;
}
