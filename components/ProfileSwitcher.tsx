
import React, { useState } from 'react';
import { UserProfile } from '../types';

interface ProfileSwitcherProps {
  profiles: UserProfile[];
  activeProfileId: string;
  onSwitch: (id: string) => void;
  onAdd: (name: string, color: string) => void;
  onUpdate: (id: string, name: string, color: string) => void;
  onDelete: (id: string) => void;
}

const COLORS = [
  'bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 
  'bg-rose-500', 'bg-amber-500', 'bg-indigo-500'
];

const ProfileSwitcher: React.FC<ProfileSwitcherProps> = ({ 
  profiles, 
  activeProfileId, 
  onSwitch, 
  onAdd,
  onUpdate,
  onDelete 
}) => {
  const [mode, setMode] = useState<'view' | 'add' | 'edit'>('view');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);

  const resetForm = () => {
    setMode('view');
    setName('');
    setEditingId(null);
    setSelectedColor(COLORS[0]);
  };

  const handleEdit = (profile: UserProfile) => {
    setEditingId(profile.id);
    setName(profile.name);
    setSelectedColor(profile.color);
    setMode('edit');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (mode === 'add') {
      onAdd(name.trim(), selectedColor);
    } else if (mode === 'edit' && editingId) {
      onUpdate(editingId, name.trim(), selectedColor);
    }
    resetForm();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <i className="fa-solid fa-users text-slate-400"></i>
          Family Profiles
        </h3>
        {mode === 'view' ? (
          <button 
            onClick={() => setMode('add')}
            className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full hover:bg-blue-100 transition-colors"
          >
            + Add Person
          </button>
        ) : (
          <button 
            onClick={resetForm}
            className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full hover:bg-slate-200 transition-colors"
          >
            Cancel
          </button>
        )}
      </div>

      {mode !== 'view' ? (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 animate-in fade-in slide-in-from-top-2">
          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">
                {mode === 'add' ? 'Add New Person' : 'Edit Profile'}
              </label>
              <input 
                autoFocus
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sarah, Dad, Patient A"
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-2">Theme Color</label>
              <div className="flex gap-3">
                {COLORS.map(color => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`w-8 h-8 rounded-full ${color} transition-all ${selectedColor === color ? 'ring-4 ring-slate-200 scale-110' : 'opacity-60 hover:opacity-100'}`}
                  />
                ))}
              </div>
            </div>
            <button 
              type="submit"
              className="w-full bg-blue-600 text-white font-bold py-2.5 rounded-xl text-sm shadow-lg shadow-blue-100 hover:bg-blue-700 transition-colors"
            >
              {mode === 'add' ? 'Save Profile' : 'Update Profile'}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
          {profiles.map(profile => (
            <div key={profile.id} className="relative group">
              <button
                onClick={() => onSwitch(profile.id)}
                className={`flex flex-col items-center gap-2 px-4 py-3 rounded-2xl transition-all border shrink-0 ${
                  activeProfileId === profile.id 
                  ? 'bg-white border-blue-200 shadow-md ring-1 ring-blue-100' 
                  : 'bg-transparent border-transparent grayscale opacity-60 hover:opacity-100 hover:grayscale-0'
                }`}
              >
                <div className={`w-10 h-10 rounded-full ${profile.color} flex items-center justify-center text-white shadow-inner relative`}>
                  <span className="font-black text-sm uppercase">{profile.name.charAt(0)}</span>
                  {activeProfileId === profile.id && (
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center shadow-sm">
                      <i className="fa-solid fa-check text-[8px] text-blue-600"></i>
                    </div>
                  )}
                </div>
                <span className={`text-xs font-bold ${activeProfileId === profile.id ? 'text-slate-800' : 'text-slate-500'}`}>
                  {profile.name}
                </span>
              </button>
              
              <div className="absolute top-0 right-0 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={(e) => { e.stopPropagation(); handleEdit(profile); }}
                  className="w-5 h-5 bg-white border border-slate-100 text-slate-400 hover:text-blue-500 rounded-full flex items-center justify-center text-[8px] shadow-sm"
                  title="Edit"
                >
                  <i className="fa-solid fa-pen"></i>
                </button>
                {profiles.length > 1 && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); onDelete(profile.id); }}
                    className="w-5 h-5 bg-white border border-slate-100 text-slate-400 hover:text-red-500 rounded-full flex items-center justify-center text-[8px] shadow-sm"
                    title="Delete"
                  >
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProfileSwitcher;
