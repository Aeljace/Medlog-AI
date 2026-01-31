
import React from 'react';

interface FilterPanelProps {
  filterType: string | null;
  setFilterType: (type: string | null) => void;
  filterContext: string | null;
  setFilterContext: (context: string | null) => void;
  startDate: string;
  setStartDate: (date: string) => void;
  endDate: string;
  setEndDate: (date: string) => void;
  onClear: () => void;
}

const FilterPanel: React.FC<FilterPanelProps> = ({
  filterType, setFilterType,
  filterContext, setFilterContext,
  startDate, setStartDate,
  endDate, setEndDate,
  onClear
}) => {
  const types = ['medication', 'vitamin', 'treatment'];
  const contexts = ['home', 'hospital', 'clinic', 'emergency'];

  const isAnyFilterActive = filterType || filterContext || startDate || endDate;

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
          <i className="fa-solid fa-filter text-blue-500"></i>
          Filter History
        </h3>
        {isAnyFilterActive && (
          <button 
            onClick={onClear}
            className="text-[10px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 px-2 py-1 rounded-full transition-colors"
          >
            Clear All
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Type Filter */}
        <div className="space-y-3">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Log Type</label>
          <div className="flex flex-wrap gap-2">
            {types.map(t => (
              <button
                key={t}
                onClick={() => setFilterType(filterType === t ? null : t)}
                className={`px-4 py-2 md:px-3 md:py-1.5 rounded-full text-xs font-medium transition-all border ${
                  filterType === t 
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                }`}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Context Filter */}
        <div className="space-y-3">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Context</label>
          <div className="flex flex-wrap gap-2">
            {contexts.map(c => (
              <button
                key={c}
                onClick={() => setFilterContext(filterContext === c ? null : c)}
                className={`px-4 py-2 md:px-3 md:py-1.5 rounded-full text-xs font-medium transition-all border ${
                  filterContext === c 
                  ? 'bg-slate-800 text-white border-slate-800 shadow-sm' 
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Date Filter */}
        <div className="space-y-3">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Date Range</label>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <input 
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full sm:flex-1 bg-slate-50 border-none rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-blue-500/20"
            />
            <span className="text-slate-300 hidden sm:inline">to</span>
            <input 
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full sm:flex-1 bg-slate-50 border-none rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FilterPanel;
