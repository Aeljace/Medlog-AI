
import React from 'react';
import { MedicalLog } from '../types';

interface StatsProps {
  logs: MedicalLog[];
  activeColor?: string;
  missedCount?: number;
}

const Stats: React.FC<StatsProps> = ({ logs, activeColor = 'bg-blue-600', missedCount = 0 }) => {
  const uniqueMeds = new Set(
    logs
      .filter(l => l.name)
      .map(l => l.name!.toLowerCase())
  ).size;
  
  const lastEntry = logs.length > 0 ? logs[0].timestamp : null;
  const textColor = activeColor.replace('bg-', 'text-');

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-2">
      <div className="text-center p-2 bg-slate-50/50 rounded-xl md:bg-transparent">
        <p className="text-2xl font-black text-slate-800">{logs.length}</p>
        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Total Logs</p>
      </div>
      <div className="text-center p-2 bg-slate-50/50 rounded-xl md:bg-transparent md:border-l md:border-slate-100">
        <p className={`text-2xl font-black ${textColor}`}>{uniqueMeds}</p>
        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Unique Items</p>
      </div>
      <div className="text-center p-2 bg-slate-50/50 rounded-xl md:bg-transparent md:border-l md:border-slate-100">
        <p className={`text-2xl font-black ${missedCount > 0 ? 'text-amber-500' : 'text-slate-200'}`}>{missedCount}</p>
        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Missed</p>
      </div>
      <div className="text-center p-2 bg-slate-50/50 rounded-xl md:bg-transparent md:border-l md:border-slate-100">
        <p className="text-sm md:text-base font-bold text-slate-800 h-8 flex items-center justify-center">
          {lastEntry ? new Date(lastEntry).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
        </p>
        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Latest</p>
      </div>
    </div>
  );
};

export default Stats;
