
import React, { useState, useMemo } from 'react';
import { MedicalLog } from '../types';

interface LogListProps {
  logs: MedicalLog[];
  onDelete: (id: string) => void;
  onPlay?: (log: MedicalLog) => void;
  activeColor?: string;
  allLogs?: MedicalLog[];
}

interface GroupedLogs {
  type: 'stay' | 'standalone';
  stayId?: string;
  logs: MedicalLog[];
  latestTimestamp: string;
}

const LogList: React.FC<LogListProps> = ({ logs, onDelete, onPlay, activeColor = 'bg-blue-600', allLogs = [] }) => {
  const [expandedTrail, setExpandedTrail] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  // Group logs by Stay ID to synchronize hospital events
  const groups = useMemo(() => {
    const result: GroupedLogs[] = [];
    const stayMap = new Map<string, MedicalLog[]>();
    const standalones: MedicalLog[] = [];

    logs.forEach(log => {
      if (log.stayId) {
        if (!stayMap.has(log.stayId)) stayMap.set(log.stayId, []);
        stayMap.get(log.stayId)!.push(log);
      } else {
        standalones.push(log);
      }
    });

    stayMap.forEach((stayLogs, stayId) => {
      result.push({
        type: 'stay',
        stayId,
        logs: stayLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
        latestTimestamp: stayLogs[0].timestamp
      });
    });

    standalones.forEach(log => {
      result.push({
        type: 'standalone',
        logs: [log],
        latestTimestamp: log.timestamp
      });
    });

    return result.sort((a, b) => new Date(b.latestTimestamp).getTime() - new Date(a.latestTimestamp).getTime());
  }, [logs]);

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-4">
        <div className="w-16 h-16 md:w-20 md:h-20 bg-slate-100 rounded-full flex items-center justify-center">
          <i className="fa-solid fa-microphone-slash text-2xl md:text-3xl opacity-20"></i>
        </div>
        <p className="font-bold text-xs md:text-sm uppercase tracking-widest">No synchronized history yet</p>
        <p className="text-[10px] md:text-xs text-center max-w-xs leading-relaxed px-4">
          Logs from home, doctor visits, and hospital stays will be automatically reconciled here.
        </p>
      </div>
    );
  }

  const getTypeIcon = (type: string | null) => {
    switch (type) {
      case 'medication': return 'fa-pills';
      case 'vitamin': return 'fa-bottle-droplet';
      case 'treatment': return 'fa-hand-holding-medical';
      case 'observation': return 'fa-face-smile-beam';
      case 'doctor_visit': return 'fa-stethoscope';
      default: return 'fa-notes-medical';
    }
  };

  const toggleTrail = (id: string) => {
    setExpandedTrail(expandedTrail === id ? null : id);
  };

  const handlePlay = async (log: MedicalLog) => {
    if (!onPlay) return;
    setPlayingId(log.id);
    try {
      await onPlay(log);
    } finally {
      setPlayingId(null);
    }
  };

  const renderLogItem = (log: MedicalLog, isNested: boolean = false) => {
    const hasName = !!log.name;
    const isObservation = log.type === 'observation';
    const isDoctorVisit = log.type === 'doctor_visit';
    const hasAmount = !!log.dosage?.amount;
    const hasUnit = !!log.dosage?.unit;
    const hasTiming = !!(log.time_taken || log.frequency);
    const isActuallyComplete = hasName && (isObservation || isDoctorVisit || (hasAmount && hasUnit && hasTiming));
    const isPlaying = playingId === log.id;
    const linkedLog = log.linked_log_id ? allLogs.find(l => l.id === log.linked_log_id) : null;

    if (isObservation || isDoctorVisit) {
      return (
        <div 
          key={log.id} 
          className={`group bg-white rounded-2xl md:rounded-3xl shadow-sm border p-4 md:p-6 transition-all border-dashed ${isNested ? 'border-slate-100 bg-white/50' : (log.context === 'hospital' ? 'border-blue-200 bg-blue-50/10' : 'border-slate-200')}`}
        >
          <div className="flex flex-col md:flex-row md:justify-between items-start gap-4">
            <div className="flex gap-4">
              <div className={`w-10 h-10 rounded-full bg-white shadow-sm border border-slate-100 flex items-center justify-center flex-shrink-0 ${isPlaying ? 'text-blue-500' : (isDoctorVisit ? 'text-blue-600' : 'text-slate-400')}`}>
                <i className={`fa-solid ${isPlaying ? 'fa-volume-high animate-pulse' : getTypeIcon(log.type)} ${isDoctorVisit && !isPlaying ? 'text-xs' : 'text-[10px]'}`}></i>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                    {isDoctorVisit ? 'Professional Consult' : 'Clinical Observation'}
                  </h4>
                </div>
                <p className={`text-base md:text-lg font-bold leading-tight ${isDoctorVisit ? 'text-blue-900' : 'text-slate-800'}`}>
                  {isDoctorVisit ? log.name : `"${log.name}"`}
                </p>
                <p className="text-[9px] text-slate-400 mt-1 flex items-center gap-1 font-bold">
                  <i className="fa-regular fa-clock"></i>
                  {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
            <div className="flex md:flex-col gap-1 w-full md:w-auto justify-end">
              <button onClick={() => handlePlay(log)} className={`p-2 rounded-full transition-colors ${isPlaying ? 'text-blue-600 bg-blue-50' : 'text-slate-300 hover:text-blue-500'}`}>
                <i className={`fa-solid ${isPlaying ? 'fa-volume-high animate-pulse' : 'fa-volume-low'}`}></i>
              </button>
              <button onClick={() => onDelete(log.id)} className="text-slate-300 hover:text-red-500 p-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                <i className="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </div>
          {log.notes && (
            <div className={`mt-3 text-xs p-3 rounded-xl italic ${isDoctorVisit ? 'bg-blue-50 text-blue-800' : 'bg-slate-50 text-slate-600'}`}>
              {log.notes}
            </div>
          )}
          {linkedLog && (
            <div className="mt-3 flex items-center gap-2 px-2 py-1 bg-blue-50/50 rounded-lg border border-blue-100">
              <i className="fa-solid fa-link text-blue-400 text-[9px]"></i>
              <span className="text-[9px] font-black text-blue-600 uppercase tracking-tighter">Linked to {linkedLog.name}</span>
            </div>
          )}
        </div>
      );
    }

    return (
      <div 
        key={log.id} 
        className={`group bg-white rounded-xl md:rounded-2xl shadow-sm border p-4 transition-all ${isNested ? 'border-slate-100' : (log.context === 'hospital' ? 'border-l-4 border-l-blue-600 border-slate-200' : 'border-slate-100')}`}
      >
        <div className="flex justify-between items-start mb-3">
          <div className="flex gap-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${isPlaying ? 'bg-blue-600 text-white shadow-lg' : (log.context === 'hospital' ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-400')}`}>
              <i className={`fa-solid ${isPlaying ? 'fa-volume-high animate-pulse' : getTypeIcon(log.type)} text-xs`}></i>
            </div>
            <div>
              <h3 className={`text-sm md:text-base font-bold ${hasName ? 'text-slate-800' : 'text-amber-600 italic'}`}>{log.name || 'Missing Name'}</h3>
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">
                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
          <button onClick={() => handlePlay(log)} className={`p-2 rounded-full transition-colors ${isPlaying ? 'text-blue-600 bg-blue-50' : 'text-slate-300 hover:text-blue-500'}`}>
            <i className={`fa-solid ${isPlaying ? 'fa-volume-high animate-pulse' : 'fa-volume-low'} text-sm`}></i>
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div className="p-2 rounded-lg bg-slate-50/50">
            <span className="block text-[8px] text-slate-400 uppercase font-black">Dosage</span>
            <span className="text-[11px] font-bold text-slate-700 truncate">{log.dosage?.amount || '--'} {log.dosage?.unit || ''}</span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/50">
            <span className="block text-[8px] text-slate-400 uppercase font-black">Timing</span>
            <span className="text-[11px] font-bold text-slate-700 truncate">{log.time_taken || log.frequency || '--'}</span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/50">
            <span className="block text-[8px] text-slate-400 uppercase font-black">Route</span>
            <span className="text-[11px] font-bold text-slate-700 truncate capitalize">{log.route || 'Oral'}</span>
          </div>
          <div className="p-2 rounded-lg bg-slate-50/50">
            <span className="block text-[8px] text-slate-400 uppercase font-black">Context</span>
            <span className={`text-[11px] font-bold truncate ${log.context === 'hospital' ? 'text-blue-600' : 'text-slate-500'}`}>{log.context || 'Home'}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {groups.map((group, idx) => (
        <div key={group.type === 'stay' ? group.stayId : group.logs[0].id} className="animate-in fade-in slide-in-from-bottom-2 duration-500" style={{ animationDelay: `${idx * 50}ms` }}>
          {group.type === 'stay' ? (
            <div className="bg-blue-50/30 border-2 border-blue-100 rounded-[2rem] p-4 md:p-6 space-y-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-100">
                    <i className="fa-solid fa-square-h"></i>
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-blue-800 uppercase tracking-widest">Hospital Stay Group</h3>
                    <p className="text-[10px] text-blue-500 font-bold uppercase">{new Date(group.latestTimestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                  </div>
                </div>
                <div className="bg-blue-600 text-white text-[9px] font-black px-2 py-1 rounded-full">
                  {group.logs.length} EVENTS SYNCED
                </div>
              </div>
              <div className="space-y-3 pl-2 md:pl-4 border-l-2 border-blue-100">
                {group.logs.map(log => renderLogItem(log, true))}
              </div>
            </div>
          ) : (
            renderLogItem(group.logs[0])
          )}
        </div>
      ))}
    </div>
  );
};

export default LogList;
