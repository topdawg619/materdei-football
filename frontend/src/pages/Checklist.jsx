import { useEffect, useState } from 'react';
import { CheckSquare, Square, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import API from '../lib/api.js';
import socket from '../lib/socket.js';

export default function Checklist() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});

  const load = () => API.get('/api/checklist').then(r => { setItems(r.data); setLoading(false); });

  useEffect(() => {
    load();
    const h = (item) => setItems(prev => prev.map(i => i.id === item.id ? item : i));
    socket.on('checklist:updated', h);
    return () => socket.off('checklist:updated', h);
  }, []);

  const toggle = async (item) => {
    const res = await API.put(`/api/checklist/${item.id}`, { completed: !item.completed });
    setItems(prev => prev.map(i => i.id === item.id ? res.data : i));
  };

  const setDueDate = async (id, date) => {
    const res = await API.put(`/api/checklist/${id}`, { due_date: date });
    setItems(prev => prev.map(i => i.id === id ? res.data : i));
  };

  const completed = items.filter(i => i.completed).length;
  const total = items.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      {/* Progress header */}
      <div className="rounded-2xl p-5" style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.2)' }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-bold text-white flex items-center gap-2">
              <CheckSquare size={18} style={{ color: '#c9a84c' }} /> Recruiting Checklist
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{completed} of {total} steps complete</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold" style={{ color: '#c9a84c' }}>{pct}%</p>
          </div>
        </div>
        <div className="h-2.5 rounded-full bg-white/10">
          <div
            className="h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #1a2744, #c9a84c)' }}
          />
        </div>
      </div>

      {/* Items */}
      <div className="space-y-2">
        {items.map(item => (
          <div
            key={item.id}
            className="rounded-xl overflow-hidden"
            style={{ background: '#131f35', border: `1px solid ${item.completed ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.06)'}` }}
          >
            <div className="flex items-center gap-3 p-4">
              <button onClick={() => toggle(item)} className="flex-shrink-0 text-slate-400 hover:text-white transition-colors">
                {item.completed
                  ? <CheckSquare size={20} className="text-green-400" />
                  : <Square size={20} />}
              </button>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${item.completed ? 'line-through text-slate-500' : 'text-white'}`}>
                  {item.title}
                </p>
                {item.due_date && (
                  <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                    <Calendar size={11} /> Due: {item.due_date}
                  </p>
                )}
              </div>
              <button
                onClick={() => setExpanded(e => ({ ...e, [item.id]: !e[item.id] }))}
                className="text-slate-500 hover:text-slate-300 flex-shrink-0"
              >
                {expanded[item.id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>

            {expanded[item.id] && (
              <div className="px-4 pb-4" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                {item.description && (
                  <p className="text-sm text-slate-400 mb-3 pt-3">{item.description}</p>
                )}
                <div className="flex items-center gap-2">
                  <Calendar size={13} className="text-slate-500" />
                  <label className="text-xs text-slate-500">Due Date:</label>
                  <input
                    type="date"
                    value={item.due_date || ''}
                    onChange={e => setDueDate(item.id, e.target.value)}
                    className="flex-1 px-2 py-1 rounded text-xs text-white outline-none"
                    style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
