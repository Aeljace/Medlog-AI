
import React, { useState } from 'react';

interface HeaderProps {
  speechRate: number;
  onRateChange: (rate: number) => void;
  isHospitalMode?: boolean;
}

const Header: React.FC<HeaderProps> = ({ speechRate, onRateChange, isHospitalMode = false }) => {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <header className={`border-b transition-colors duration-500 sticky top-0 z-50 ${isHospitalMode ? 'bg-blue-900 border-blue-800' : 'bg-white border-slate-200'}`}>
      <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${isHospitalMode ? 'bg-blue-600' : 'bg-blue-600'}`}>
            <i className="fa-solid fa-notes-medical text-white text-lg"></i>
          </div>
          <h1 className={`text-lg md:text-xl font-bold transition-colors ${isHospitalMode ? 'text-white' : 'text-slate-900'}`}>MedLog AI</h1>
          {isHospitalMode && (
            <span className="ml-1 bg-blue-500 text-white text-[9px] md:text-[10px] font-black uppercase px-1.5 py-0.5 rounded animate-pulse">
              Hosp
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-2 md:gap-4">
          {!isHospitalMode && (
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">
              <i className="fa-solid fa-shield-halved text-blue-500"></i>
              <span>HIPAA-inspired privacy</span>
            </div>
          )}
          
          <div className="relative">
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-full transition-all ${showSettings ? 'bg-blue-50 text-blue-600' : (isHospitalMode ? 'text-white/70 hover:bg-white/10' : 'text-slate-400 hover:bg-slate-100')}`}
              title="Voice Settings"
            >
              <i className="fa-solid fa-sliders text-lg"></i>
            </button>

            {showSettings && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 p-5 animate-in fade-in zoom-in duration-200">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-slate-800">Voice Settings</h3>
                  <button onClick={() => setShowSettings(false)} className="text-slate-300 hover:text-slate-500">
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-tighter">Speech Rate</label>
                      <span className="text-xs font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                        {speechRate.toFixed(1)}x
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="0.5" 
                      max="2.0" 
                      step="0.1" 
                      value={speechRate}
                      onChange={(e) => onRateChange(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <div className="flex justify-between mt-1 text-[10px] text-slate-400 font-bold uppercase">
                      <span>Slow</span>
                      <span>Normal</span>
                      <span>Fast</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className={`${isHospitalMode ? 'bg-blue-950 text-blue-200' : 'bg-blue-50 text-blue-700'} py-1 px-4 text-center transition-colors duration-500`}>
        <p className="text-[9px] md:text-xs font-medium uppercase tracking-widest truncate">
          {isHospitalMode ? 'Hospital Sync Enabled • Pro Data Mode' : 'Disclaimer: AI logging tool. Not for medical diagnosis.'}
        </p>
      </div>
    </header>
  );
};

export default Header;
