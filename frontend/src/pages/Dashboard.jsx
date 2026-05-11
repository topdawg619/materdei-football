import { useEffect, useState } from 'react';
import { GraduationCap, Phone, CheckSquare, User, TrendingUp, Plus, Trash2 } from 'lucide-react';
import API from '../lib/api.js';
import socket from '../lib/socket.js';

export default function Dashboard({ user, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newPro, setNewPro] = useState('');
  const [newCon, setNewCon] = useState('');

  const load = () => {
    API.get('/api/dashboard').then(r => setData(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    const h = () => load();
    socket.on('profile:updated', h);
    socket.on('checklist:updated', h);
    return () => { socket.off('profile:updated', h); socket.off('checklist:updated', h); };
  }, []);

  const addProCon = async (side, text, setter) => {
    if (!text.trim()) return;
    await API.post('/api/pros-cons', { side, text: text.trim() });
    setter('');
    load();
  };

  const deleteProCon = async (id) => {
    await API.delete(`/api/pros-cons/${id}`);
    load();
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading...</div>;

  const d = data || {};
  const pct = d.profileCompletion || 0;
  const checkPct = d.checklistProgress?.total > 0
    ? Math.round((d.checklistProgress.completed / d.checklistProgress.total) * 100)
    : 0;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      {/* Welcome */}
      <div className="rounded-2xl p-6" style={{ background: 'linear-gradient(135deg, #1a2744, #243560)', border: '1px solid rgba(201,168,76,0.3)' }}>
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm mb-1" style={{ color: '#c9a84c' }}>Welcome back,</p>
            <h1 className="text-2xl font-bold text-white">{d.profileName || user.name}</h1>
            {d.profilePosition && (
              <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold text-white" style={{ background: 'rgba(201,168,76,0.25)' }}>
                {d.profilePosition}
              </span>
            )}
          </div>
          <div className="text-4xl">🏈</div>
        </div>

        {/* Profile completion bar */}
        <div className="mt-5">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-400">Profile Completion</span>
            <span className="font-semibold" style={{ color: '#c9a84c' }}>{pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/10">
            <div
              className="h-2 rounded-full transition-all"
              style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #c9a84c, #e2c07a)' }}
            />
          </div>
          {pct < 100 && (
            <button onClick={() => onNavigate(1)} className="mt-2 text-xs hover:underline" style={{ color: '#c9a84c' }}>
              Complete your profile →
            </button>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: GraduationCap, label: 'Schools Saved', value: d.savedSchools || 0, tab: 2 },
          { icon: Phone, label: 'Contacts Made', value: d.schoolsContacted || 0, tab: 6 },
          { icon: CheckSquare, label: 'Tasks Done', value: `${d.checklistProgress?.completed || 0}/${d.checklistProgress?.total || 12}`, tab: 5 },
        ].map(({ icon: Icon, label, value, tab }) => (
          <button
            key={label}
            onClick={() => onNavigate(tab)}
            className="rounded-xl p-4 text-left transition-colors hover:opacity-90"
            style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <Icon size={18} style={{ color: '#c9a84c' }} className="mb-2" />
            <p className="text-xl font-bold text-white">{value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{label}</p>
          </button>
        ))}
      </div>

      {/* Checklist progress */}
      <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-white flex items-center gap-2"><CheckSquare size={16} style={{ color: '#c9a84c' }} /> Checklist Progress</h2>
          <button onClick={() => onNavigate(5)} className="text-xs hover:underline" style={{ color: '#c9a84c' }}>View all</button>
        </div>
        <div className="flex justify-between text-xs mb-2">
          <span className="text-slate-400">{d.checklistProgress?.completed || 0} of {d.checklistProgress?.total || 12} complete</span>
          <span style={{ color: '#c9a84c' }}>{checkPct}%</span>
        </div>
        <div className="h-2 rounded-full bg-white/10 mb-4">
          <div className="h-2 rounded-full transition-all" style={{ width: `${checkPct}%`, background: 'linear-gradient(90deg, #1a2744, #c9a84c)' }} />
        </div>
        {(d.recentChecklist || []).map(item => (
          <div key={item.id} className="flex items-center gap-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <div className={`w-4 h-4 rounded flex items-center justify-center flex-shrink-0 ${item.completed ? 'bg-green-500' : 'bg-white/10'}`}>
              {item.completed && <span className="text-white text-xs">✓</span>}
            </div>
            <span className={`text-sm ${item.completed ? 'line-through text-slate-500' : 'text-slate-300'}`}>{item.title}</span>
          </div>
        ))}
      </div>

      {/* Pros / Cons */}
      <div className="grid sm:grid-cols-2 gap-4">
        {/* Pros */}
        <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <h3 className="font-semibold text-green-400 mb-3 flex items-center gap-1.5">
            <TrendingUp size={15} /> Pros
          </h3>
          <div className="space-y-2 mb-3">
            {(d.pros || []).map(item => (
              <div key={item.id} className="flex items-start gap-2 group">
                <span className="text-green-500 mt-0.5 text-xs">✓</span>
                <span className="text-sm text-slate-300 flex-1">{item.text}</span>
                <button onClick={() => deleteProCon(item.id)} className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-all">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {(d.pros || []).length === 0 && <p className="text-xs text-slate-600">No pros added yet</p>}
          </div>
          <div className="flex gap-2">
            <input
              value={newPro}
              onChange={e => setNewPro(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addProCon('pro', newPro, setNewPro)}
              placeholder="Add a pro..."
              className="flex-1 px-2.5 py-1.5 rounded-lg text-xs text-white placeholder-slate-600 outline-none"
              style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.08)' }}
            />
            <button onClick={() => addProCon('pro', newPro, setNewPro)} className="p-1.5 rounded-lg hover:opacity-80" style={{ background: 'rgba(34,197,94,0.2)' }}>
              <Plus size={14} className="text-green-400" />
            </button>
          </div>
        </div>

        {/* Cons */}
        <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <h3 className="font-semibold text-red-400 mb-3 flex items-center gap-1.5">
            <TrendingUp size={15} className="rotate-180" /> Cons
          </h3>
          <div className="space-y-2 mb-3">
            {(d.cons || []).map(item => (
              <div key={item.id} className="flex items-start gap-2 group">
                <span className="text-red-500 mt-0.5 text-xs">✗</span>
                <span className="text-sm text-slate-300 flex-1">{item.text}</span>
                <button onClick={() => deleteProCon(item.id)} className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-all">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {(d.cons || []).length === 0 && <p className="text-xs text-slate-600">No cons added yet</p>}
          </div>
          <div className="flex gap-2">
            <input
              value={newCon}
              onChange={e => setNewCon(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addProCon('con', newCon, setNewCon)}
              placeholder="Add a con..."
              className="flex-1 px-2.5 py-1.5 rounded-lg text-xs text-white placeholder-slate-600 outline-none"
              style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.08)' }}
            />
            <button onClick={() => addProCon('con', newCon, setNewCon)} className="p-1.5 rounded-lg hover:opacity-80" style={{ background: 'rgba(239,68,68,0.15)' }}>
              <Plus size={14} className="text-red-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
