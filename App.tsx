
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { MedicalLog, QueryResponse, UserProfile, MissedDose, QualityAssessment, AuditEntry, GeminiExtractionResponse, HandoverSummary } from './types';
import { 
  processVoiceCommand, 
  processTextLog,
  queryMedicalLogs, 
  synthesizeSpeech, 
  decodeBase64Audio, 
  decodeAudioData,
  assessLogQuality,
  generateAuditEntry,
  generateClinicalHandover
} from './services/geminiService';
import Header from './components/Header';
import LogList from './components/LogList';
import VoiceAction from './components/VoiceAction';
import Stats from './components/Stats';
import QueryResults from './components/QueryResults';
import FilterPanel from './components/FilterPanel';
import ProfileSwitcher from './components/ProfileSwitcher';
import DoctorHandover from './components/DoctorHandover';
import { v4 as uuidv4 } from 'uuid';

const DEFAULT_PROFILE: UserProfile = {
  id: 'default',
  name: 'Myself',
  color: 'bg-blue-500'
};

const App: React.FC = () => {
  const [logs, setLogs] = useState<MedicalLog[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([DEFAULT_PROFILE]);
  const [activeProfileId, setActiveProfileId] = useState<string>(DEFAULT_PROFILE.id);
  const [isHospitalMode, setIsHospitalMode] = useState(false);
  const [currentStayId, setCurrentStayId] = useState<string | null>(null);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clarification, setClarification] = useState<string | null>(null);
  const [safetyNotice, setSafetyNotice] = useState<string | null>(null);
  
  // Handover State
  const [handoverSummary, setHandoverSummary] = useState<HandoverSummary | null>(null);
  const [isGeneratingHandover, setIsGeneratingHandover] = useState(false);

  // Filter states
  const [filterType, setFilterType] = useState<string | null>(null);
  const [filterContext, setFilterContext] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  // Chat Log Input
  const [chatInput, setChatInput] = useState('');

  // Speech rate state
  const [speechRate, setSpeechRate] = useState(() => {
    const saved = localStorage.getItem('medlog_speech_rate');
    return saved ? parseFloat(saved) : 1.0;
  });

  const audioContextRef = useRef<AudioContext | null>(null);

  // Search state
  const [queryInput, setQueryInput] = useState('');
  const [queryResult, setQueryResult] = useState<QueryResponse | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Load Initial State
  useEffect(() => {
    const savedLogs = localStorage.getItem('medlog_data_v2');
    const savedProfiles = localStorage.getItem('medlog_profiles');
    const savedActiveId = localStorage.getItem('medlog_active_id');
    const savedHospitalMode = localStorage.getItem('medlog_hospital_mode');
    const savedStayId = localStorage.getItem('medlog_stay_id');

    if (savedLogs) try { setLogs(JSON.parse(savedLogs)); } catch (e) {}
    if (savedProfiles) try { setProfiles(JSON.parse(savedProfiles)); } catch (e) {}
    if (savedActiveId) setActiveProfileId(savedActiveId);
    if (savedHospitalMode) setIsHospitalMode(savedHospitalMode === 'true');
    if (savedStayId) setCurrentStayId(savedStayId);
  }, []);

  // Save State
  useEffect(() => {
    localStorage.setItem('medlog_data_v2', JSON.stringify(logs));
    localStorage.setItem('medlog_profiles', JSON.stringify(profiles));
    localStorage.setItem('medlog_active_id', activeProfileId);
    localStorage.setItem('medlog_hospital_mode', isHospitalMode.toString());
    localStorage.setItem('medlog_stay_id', currentStayId || '');
  }, [logs, profiles, activeProfileId, isHospitalMode, currentStayId]);

  useEffect(() => {
    localStorage.setItem('medlog_speech_rate', speechRate.toString());
  }, [speechRate]);

  const activeProfile = useMemo(() => 
    profiles.find(p => p.id === activeProfileId) || profiles[0]
  , [profiles, activeProfileId]);

  // Scoped Logs for current profile
  const profileScopedLogs = useMemo(() => 
    logs.filter(l => l.profileId === activeProfileId)
  , [logs, activeProfileId]);

  // Missed Dose Detection Logic
  const missedDoses = useMemo(() => {
    const missed: MissedDose[] = [];
    const now = new Date();
    
    // Group by medication name
    const medGroups: { [name: string]: MedicalLog[] } = {};
    profileScopedLogs.forEach(log => {
      if (!log.name || log.type === 'observation') return;
      const name = log.name.toLowerCase();
      if (!medGroups[name]) medGroups[name] = [];
      medGroups[name].push(log);
    });

    Object.keys(medGroups).forEach(name => {
      const logsForMed = medGroups[name].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      const latestLog = logsForMed[0];

      if (latestLog.reminder?.needs_reminder && latestLog.reminder_timestamp) {
        const expectedTime = new Date(latestLog.reminder_timestamp);
        // If the expected time is more than 30 mins in the past and no newer log exists
        if (now.getTime() > expectedTime.getTime() + (30 * 60 * 1000)) {
           missed.push({
             medicationName: latestLog.name!,
             expectedTimestamp: latestLog.reminder_timestamp,
             dosage: latestLog.dosage
           });
        }
      }
    });

    return missed;
  }, [profileScopedLogs]);

  // Filtering Logic (applied to scoped logs)
  const filteredLogs = useMemo(() => {
    return profileScopedLogs.filter(log => {
      if (filterType && log.type !== filterType) return false;
      if (filterContext && log.context !== filterContext) return false;
      const logDate = new Date(log.timestamp);
      if (startDate && logDate < new Date(startDate)) return false;
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (logDate > end) return false;
      }
      return true;
    });
  }, [profileScopedLogs, filterType, filterContext, startDate, endDate]);

  const filteredSearchResults = useMemo(() => {
    if (!queryResult) return null;
    return {
      ...queryResult,
      results: queryResult.results.filter(item => {
        if (filterType && item.type !== filterType) return false;
        if (filterContext && item.context !== filterContext) return false;
        if (startDate || endDate) {
          const itemDate = new Date(item.date);
          if (isNaN(itemDate.getTime())) return true;
          if (startDate && itemDate < new Date(startDate)) return false;
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            if (itemDate > end) return false;
          }
        }
        return true;
      })
    };
  }, [queryResult, filterType, filterContext, startDate, endDate]);

  const playFeedback = async (text: string) => {
    try {
      setIsSpeaking(true);
      const audioBase64 = await synthesizeSpeech(text);
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const audioData = decodeBase64Audio(audioBase64);
      const audioBuffer = await decodeAudioData(audioData, audioContextRef.current);
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = speechRate;
      source.connect(audioContextRef.current.destination);
      source.onended = () => setIsSpeaking(false);
      source.start();
    } catch (err) {
      console.error("Audio playback error:", err);
      setIsSpeaking(false);
    }
  };

  const handlePlayLog = async (log: MedicalLog | any) => {
    let text = "";
    if (log.type === 'observation') {
      text = `Caregiver observation for ${activeProfile.name}: ${log.name}. Recorded at ${new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    } else {
      const dosageText = log.dosage?.amount ? `${log.dosage.amount} ${log.dosage.unit || ''}` : "unknown dosage";
      const timingText = log.time_taken || log.frequency || "unknown time";
      text = `${log.name}, ${dosageText}, recorded at ${timingText} for ${activeProfile.name}.`;
    }
    await playFeedback(text);
  };

  const handleCreateHandover = async () => {
    if (profileScopedLogs.length === 0) {
      setError("No medical history available to summarize for the doctor.");
      return;
    }
    setIsGeneratingHandover(true);
    setError(null);
    try {
      const summary = await generateClinicalHandover(activeProfile.name, profileScopedLogs);
      setHandoverSummary(summary);
    } catch (err: any) {
      setError("Failed to generate clinical summary.");
    } finally {
      setIsGeneratingHandover(false);
    }
  };

  const calculateReminderTimestamp = (reminderTimeStr: string | null): string | undefined => {
    if (!reminderTimeStr) return undefined;
    
    const now = new Date();
    // Try simple "HH:mm"
    const timeMatch = reminderTimeStr.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      const hours = parseInt(timeMatch[1]);
      const mins = parseInt(timeMatch[2]);
      const target = new Date();
      target.setHours(hours, mins, 0, 0);
      if (target.getTime() <= now.getTime()) {
        target.setDate(target.getDate() + 1); // Tomorrow
      }
      return target.toISOString();
    }

    // Try "in X hours"
    const hoursMatch = reminderTimeStr.match(/in (\d+)\s*hours?/i);
    if (hoursMatch) {
      const h = parseInt(hoursMatch[1]);
      return new Date(now.getTime() + h * 60 * 60 * 1000).toISOString();
    }

    return undefined;
  };

  /**
   * Core logic to handle a generated extraction response (from voice or text)
   */
  const handleExtractedLog = useCallback(async (result: GeminiExtractionResponse, transcript: string, source: "voice" | "text") => {
    if (result.hospital_mode_command) {
      if (result.hospital_mode_command === 'start') {
        setIsHospitalMode(true);
        setCurrentStayId(uuidv4());
        await playFeedback(`Hospital Mode activated for ${activeProfile.name}.`);
      } else {
        setIsHospitalMode(false);
        setCurrentStayId(null);
        await playFeedback("Hospital Mode deactivated.");
      }
      return;
    }

    if (result.switch_profile_to) {
      const targetProfile = profiles.find(p => p.name.toLowerCase() === result.switch_profile_to!.toLowerCase());
      if (targetProfile) {
        setActiveProfileId(targetProfile.id);
        await playFeedback(`Switched to ${targetProfile.name}'s profile.`);
        return;
      } else {
        setError(`I couldn't find a profile for "${result.switch_profile_to}".`);
      }
    }

    if (result.safety_disclaimer) {
      setSafetyNotice(result.safety_disclaimer);
      await playFeedback(result.safety_disclaimer);
      return;
    }

    if (!result.validation.is_complete && result.validation.follow_up_question) {
      setClarification(result.validation.follow_up_question);
    }

    if (result.name) {
      const latestLog = profileScopedLogs[0];
      let quality: QualityAssessment | undefined;
      let auditTrail: AuditEntry[] = [];
      
      try {
        quality = await assessLogQuality(result);
      } catch (qErr) {
        console.error("Quality assessment failed", qErr);
      }

      try {
         const auditEntry = await generateAuditEntry(result, transcript, latestLog || null, source);
         auditTrail.push(auditEntry);
      } catch (aErr) {
        auditTrail.push({
          timestamp: new Date().toISOString(),
          action: "created",
          source: source,
          details: "Created record."
        });
      }

      const reminderTimestamp = calculateReminderTimestamp(result.reminder?.time || null);
      const newLog: MedicalLog = {
        ...result,
        id: uuidv4(),
        profileId: activeProfileId,
        timestamp: new Date().toISOString(),
        originalText: transcript,
        stayId: isHospitalMode ? currentStayId || undefined : undefined,
        reminder_timestamp: reminderTimestamp,
        quality: quality,
        audit_trail: auditTrail
      };
      setLogs(prev => [newLog, ...prev]);
    }
    setQueryResult(null);
    setIsSearching(false);
    if (result.confirmation_message) {
      const personalizedConfirmation = result.confirmation_message
        .replace(/recorded/i, `Recorded for ${activeProfile.name}`)
        .replace(/done/i, `Done for ${activeProfile.name}`);
      await playFeedback(personalizedConfirmation);
    }
  }, [profileScopedLogs, profiles, activeProfileId, activeProfile.name, isHospitalMode, currentStayId]);

  const handleVoiceCommand = useCallback(async (audioBase64: string, transcript: string) => {
    setIsProcessing(true);
    setError(null);
    setClarification(null);
    setSafetyNotice(null);
    
    try {
      const isQuestion = transcript.toLowerCase().match(/\b(when|what|how|should|can|is)\b/i);

      if (isQuestion && profileScopedLogs.length > 0) {
        const result = await queryMedicalLogs(transcript, profileScopedLogs);
        if (result.safety_disclaimer) {
          setSafetyNotice(result.safety_disclaimer);
          await playFeedback(result.safety_disclaimer);
        } else {
          setQueryResult(result);
          setIsSearching(true);
          const count = result.results.length;
          await playFeedback(`I found ${count === 0 ? 'no' : count} matching records for ${activeProfile.name}.`);
        }
      } else {
        const latestLog = profileScopedLogs[0];
        const context = latestLog ? { id: latestLog.id, name: latestLog.name || 'Unknown', type: latestLog.type || 'medication' } : null;
        const result = await processVoiceCommand(audioBase64, transcript, isHospitalMode, context);
        await handleExtractedLog(result, transcript, "voice");
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while processing your voice input.');
    } finally {
      setIsProcessing(false);
    }
  }, [profileScopedLogs, activeProfile.name, handleExtractedLog, isHospitalMode]);

  const handleChatSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const input = chatInput.trim();
    setChatInput('');
    setIsProcessing(true);
    setError(null);
    setClarification(null);
    setSafetyNotice(null);

    try {
      // Intelligently decide if it's a query or a log
      const isQuestion = input.toLowerCase().match(/\b(when|what|how|should|can|is)\b/i);

      if (isQuestion && profileScopedLogs.length > 0) {
        const result = await queryMedicalLogs(input, profileScopedLogs);
        if (result.safety_disclaimer) {
          setSafetyNotice(result.safety_disclaimer);
        } else {
          setQueryResult(result);
          setIsSearching(true);
        }
      } else {
        const latestLog = profileScopedLogs[0];
        const context = latestLog ? { id: latestLog.id, name: latestLog.name || 'Unknown', type: latestLog.type || 'medication' } : null;
        const result = await processTextLog(input, isHospitalMode, context);
        await handleExtractedLog(result, input, "text");
      }
    } catch (err: any) {
      setError(err.message || 'Failed to process chat input.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim()) return;
    setIsProcessing(true);
    setError(null);
    setSafetyNotice(null);
    try {
      const result = await queryMedicalLogs(queryInput, profileScopedLogs);
      if (result.safety_disclaimer) {
        setSafetyNotice(result.safety_disclaimer);
      } else {
        setQueryResult(result);
        setIsSearching(true);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to query logs.');
    } finally {
      setIsProcessing(false);
    }
  };

  const addProfile = (name: string, color: string) => {
    const newProfile: UserProfile = { id: uuidv4(), name, color };
    setProfiles(prev => [...prev, newProfile]);
    setActiveProfileId(newProfile.id);
  };

  const updateProfile = (id: string, name: string, color: string) => {
    setProfiles(prev => prev.map(p => p.id === id ? { ...p, name, color } : p));
  };

  const deleteProfile = (id: string) => {
    if (profiles.length <= 1) return;
    if (window.confirm(`Are you sure you want to delete ${profiles.find(p => p.id === id)?.name}'s profile? All their records will be lost.`)) {
      setProfiles(prev => prev.filter(p => p.id !== id));
      setLogs(prev => prev.filter(l => l.profileId !== id));
      if (activeProfileId === id) {
        setActiveProfileId(profiles.find(p => p.id !== id)?.id || '');
      }
    }
  };

  const deleteLog = (id: string) => {
    setLogs(prev => prev.filter(log => log.id !== id));
  };

  const clearFilters = () => {
    setFilterType(null);
    setFilterContext(null);
    setStartDate('');
    setEndDate('');
  };

  const clearSearch = () => {
    setQueryResult(null);
    setIsSearching(false);
    setQueryInput('');
    setSafetyNotice(null);
  };

  const toggleHospitalMode = () => {
    if (!isHospitalMode) {
      setCurrentStayId(uuidv4());
    } else {
      setCurrentStayId(null);
    }
    setIsHospitalMode(!isHospitalMode);
  };

  const accentColorClass = activeProfile.color.replace('bg-', 'text-');
  const accentBorderClass = activeProfile.color.replace('bg-', 'border-');

  return (
    <div className={`min-h-screen pb-48 transition-colors duration-700 ${isHospitalMode ? 'bg-slate-100' : 'bg-slate-50'}`}>
      <Header speechRate={speechRate} onRateChange={setSpeechRate} isHospitalMode={isHospitalMode} />
      
      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-6 md:space-y-8">
        {missedDoses.length > 0 && !isSearching && (
          <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-xl shadow-sm animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="flex items-center gap-2 mb-2">
              <i className="fa-solid fa-triangle-exclamation text-amber-600 text-sm"></i>
              <h4 className="text-[10px] md:text-sm font-black text-amber-800 uppercase tracking-widest">Missed Awareness</h4>
            </div>
            <div className="space-y-2">
              {missedDoses.map((dose, idx) => (
                <div key={idx} className="flex justify-between items-center bg-white/50 p-2 rounded-lg border border-amber-100">
                  <span className="text-xs md:text-sm font-bold text-slate-700 truncate mr-2">{dose.medicationName}</span>
                  <span className="text-[10px] md:text-xs text-amber-700 font-medium whitespace-nowrap">{new Date(dose.expectedTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {isHospitalMode && (
          <div className="bg-white border-b-4 border-b-blue-600 rounded-2xl shadow-lg p-4 md:p-5 flex items-center justify-between animate-in slide-in-from-top-4 duration-500">
            <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 shadow-inner flex-shrink-0">
                <i className="fa-solid fa-hospital-user text-lg md:text-xl"></i>
              </div>
              <div className="overflow-hidden">
                <h3 className="text-[9px] md:text-sm font-black text-blue-600 uppercase tracking-widest">Active Stay</h3>
                <p className="text-slate-700 font-bold text-xs md:text-base truncate">Logging for {activeProfile.name}</p>
              </div>
            </div>
            <button 
              onClick={toggleHospitalMode}
              className="bg-slate-800 text-white px-3 py-1.5 md:px-4 md:py-2 rounded-xl text-[10px] md:text-xs font-bold hover:bg-slate-900 transition-colors flex-shrink-0"
            >
              End Stay
            </button>
          </div>
        )}

        <section className="bg-white rounded-2xl shadow-sm p-4 md:p-6 border border-slate-100 transition-all hover:shadow-md">
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-6">
            <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
              <i className={`fa-solid fa-people-roof ${accentColorClass}`}></i>
              Care Dashboard
            </h2>
            <div className="flex items-center gap-2">
              <button 
                onClick={handleCreateHandover}
                disabled={isGeneratingHandover}
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-3 py-2 rounded-full text-[10px] md:text-xs font-bold transition-all border border-blue-100 bg-blue-50 text-blue-600 hover:bg-blue-100 disabled:opacity-50`}
              >
                {isGeneratingHandover ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-stethoscope"></i>}
                Handover
              </button>
              <button 
                onClick={toggleHospitalMode}
                className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-3 py-2 rounded-full text-[10px] md:text-xs font-bold transition-all border ${isHospitalMode ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-400 border-slate-200 hover:border-blue-200'}`}
              >
                <i className="fa-solid fa-square-h"></i>
                Hosp Mode
              </button>
            </div>
          </div>
          
          <div className="space-y-6">
            <ProfileSwitcher 
              profiles={profiles}
              activeProfileId={activeProfileId}
              onSwitch={setActiveProfileId}
              onAdd={addProfile}
              onUpdate={updateProfile}
              onDelete={deleteProfile}
            />
            <div className="pt-6 border-t border-slate-50">
              <Stats logs={profileScopedLogs} activeColor={activeProfile.color} missedCount={missedDoses.length} />
            </div>
          </div>
        </section>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input 
                type="text"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder={`Search history...`}
                className={`w-full bg-white border border-slate-200 rounded-2xl py-3.5 md:py-4 pl-10 md:pl-12 pr-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-opacity-20 transition-all text-sm text-slate-700 ${activeProfile.color.replace('bg-', 'focus:ring-').replace('bg-', 'focus:border-')}`}
                onKeyDown={(e) => e.key === 'Enter' && handleTextQuery(e as any)}
              />
              <i className={`fa-solid fa-magnifying-glass absolute left-3.5 md:left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm`}></i>
              {(queryInput || isSearching) && (
                <button 
                  type="button" 
                  onClick={clearSearch}
                  className="absolute right-3 md:right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 p-2"
                >
                  <i className="fa-solid fa-circle-xmark text-lg"></i>
                </button>
              )}
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={`p-3.5 md:p-4 rounded-2xl border transition-all ${showFilters ? `${activeProfile.color} text-white ${accentBorderClass}` : 'bg-white text-slate-400 border-slate-200 hover:border-blue-300'}`}
            >
              <i className="fa-solid fa-sliders"></i>
            </button>
          </div>

          {showFilters && (
            <div className="animate-in fade-in slide-in-from-top-2 duration-200">
              <FilterPanel 
                filterType={filterType} setFilterType={setFilterType}
                filterContext={filterContext} setFilterContext={setFilterContext}
                startDate={startDate} setStartDate={setStartDate}
                endDate={endDate} setEndDate={setEndDate}
                onClear={clearFilters}
              />
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
            <i className="fa-solid fa-triangle-exclamation mt-1"></i>
            <span className="flex-1 font-medium text-sm">{error}</span>
            <button onClick={() => setError(null)} className="hover:opacity-70 p-1">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )}

        {safetyNotice && (
          <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xl flex items-start gap-4 animate-in fade-in zoom-in duration-300 z-10 border border-slate-700">
            <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-amber-500 flex items-center justify-center flex-shrink-0">
              <i className="fa-solid fa-user-doctor text-slate-900 text-sm md:text-base"></i>
            </div>
            <div className="flex-1 pt-0.5">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-1">Safety Notice</h4>
              <p className="text-sm md:text-lg font-medium leading-snug">{safetyNotice}</p>
            </div>
            <button onClick={() => setSafetyNotice(null)} className="hover:bg-slate-800 p-2 rounded-full transition-colors self-start">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )}

        {isSearching && filteredSearchResults ? (
          <QueryResults result={filteredSearchResults} onExit={clearSearch} onPlay={handlePlayLog} />
        ) : (
          <section className="space-y-4">
            <div className="flex justify-between items-center px-2">
              <h2 className="text-base md:text-xl font-bold text-slate-800">
                Recent Log
              </h2>
              <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold text-white ${activeProfile.color}`}>
                <span className="uppercase tracking-widest">{filteredLogs.length} Records</span>
              </div>
            </div>
            <LogList logs={filteredLogs} onDelete={deleteLog} onPlay={handlePlayLog} activeColor={activeProfile.color} allLogs={logs} />
          </section>
        )}
      </main>

      {/* Handover Modal */}
      {handoverSummary && (
        <DoctorHandover summary={handoverSummary} onClose={() => setHandoverSummary(null)} />
      )}

      {/* Bottom Action Area - Sticky Responsive */}
      <div className="fixed bottom-0 left-0 right-0 p-3 md:p-8 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent pointer-events-none z-40">
        <div className="max-w-2xl mx-auto pointer-events-auto">
          <div className="mb-2 md:mb-4 flex flex-col items-center">
            <div className={`px-4 py-1.5 rounded-full ${isHospitalMode ? 'bg-blue-600' : activeProfile.color} text-white text-[9px] md:text-[10px] font-black shadow-lg flex items-center gap-2 animate-bounce uppercase`}>
              {isHospitalMode ? <i className="fa-solid fa-house-medical-pulse"></i> : <i className="fa-solid fa-microphone-lines"></i>}
              {isHospitalMode ? 'Hospital Mode' : activeProfile.name}
            </div>
          </div>

          <div className="flex items-end gap-2 md:gap-3">
            <form onSubmit={handleChatSubmission} className="flex-1 relative">
              <div className={`bg-white rounded-[1.5rem] md:rounded-[2rem] shadow-2xl border-2 transition-all p-1 flex items-center ${isProcessing ? 'border-blue-400 opacity-80' : 'border-slate-100 focus-within:border-blue-500'}`}>
                <input 
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={isProcessing ? "Thinking..." : "What happened?"}
                  className="flex-1 bg-transparent border-none focus:ring-0 px-4 py-3 text-sm text-slate-700 font-medium placeholder:text-slate-400"
                  disabled={isProcessing}
                />
                
                {chatInput.trim() ? (
                  <button 
                    type="submit"
                    className={`${activeProfile.color} w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center text-white shadow-lg mr-1`}
                  >
                    <i className="fa-solid fa-paper-plane text-xs"></i>
                  </button>
                ) : (
                  <div className="mr-1">
                    <VoiceAction 
                      onVoiceCapture={handleVoiceCommand} 
                      isProcessing={isProcessing || isSpeaking} 
                      activeColor={isHospitalMode ? 'bg-blue-600' : activeProfile.color}
                    />
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
