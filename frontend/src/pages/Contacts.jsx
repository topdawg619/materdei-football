import { useEffect, useState } from 'react';
import { Phone, Plus, Trash2, Edit2, Save, X } from 'lucide-react';
import API from '../lib/api.js';

const METHODS = ['email', 'phone', 'visit', 'letter', 'social media'];
const STATUSES = ['sent', 'replied', 'scheduled visit', 'offered', 'declined', 'committed'];

const STATUS_COLORS = {
  'sent': '#94a3b8',
  'replied': '#3b82f6',
  'scheduled visit': '#c9a84c',
  'offered': '#22c55e',
  'declined': '#ef4444',
  'committed': '#8b5cf6',
};

const inputCls = "w-full px-3 py-2 rounded-lg text-sm text-white placeholder-slate-600 outline-none";
const inputStyle = { background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' };

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ school_name: '', coach_name: '', coach_title: '', date_contacted: '', method: 'email', status: 'sent', notes: '' });

  const load = () => API.get('/api/contacts').then(r => { setContacts(r.data); setLoading(false); });
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setForm({ school_name: '', coach_name: '', coach_title: '', date_contacted: '', method: 'email', status: 'sent', notes: '' });
    setEditId(null);
    setShowForm(false);
  };

  const save = async (e) => {
    e.preventDefault();
    if (editId) {
      await API.put(`/api/contacts/${editId}`, form);
    } else {
      await API.post('/api/contacts', form);
    }
    resetForm();
    load();
  };

  const del = async (id) => {
    if (!confirm('Delete this contact?')) return;
    await API.delete(`/api/contacts/${id}`);
    setContacts(c => c.filter(x => x.id !== id));
  };

  const startEdit = (c) => {
    setForm({ school_name: c.school_name, coach_name: c.coach_name, coach_title: c.coach_title || '', date_contacted: c.date_contacted || '', method: c.method || 'email', status: c.status || 'sent', notes: c.notes || '' });
    setEditId(c.id);
    setShowForm(true);
  };

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><Phone size={18} style={{ color: '#c9a84c' }} /> Contacts</h2>
          <p className="text-xs text-slate-500">{contacts.length} coach{contacts.length !== 1 ? 'es' : ''} contacted</p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setEditId(null); setForm({ school_name: '', coach_name: '', coach_title: '', date_contacted: '', method: 'email', status: 'sent', notes: '' }); }}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-opacity hover:opacity-80"
          style={{ background: '#1a2744', border: '1px solid rgba(201,168,76,0.4)', color: '#c9a84c' }}
        >
          <Plus size={15} /> Add Contact
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="rounded-2xl p-6" style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.3)' }}>
          <h3 className="font-semibold text-white mb-4">{editId ? 'Edit Contact' : 'New Contact'}</h3>
          <form onSubmit={save} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">School Name *</label>
                <input required value={form.school_name} onChange={set('school_name')} placeholder="University of..." className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Coach Name *</label>
                <input required value={form.coach_name} onChange={set('coach_name')} placeholder="Coach..." className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Coach Title</label>
                <input value={form.coach_title} onChange={set('coach_title')} placeholder="WR Coach" className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Date Contacted</label>
                <input type="date" value={form.date_contacted} onChange={set('date_contacted')} className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Method</label>
                <select value={form.method} onChange={set('method')} className={inputCls} style={inputStyle}>
                  {METHODS.map(m => <option key={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">Status</label>
                <select value={form.status} onChange={set('status')} className={inputCls} style={inputStyle}>
                  {STATUSES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Notes</label>
              <textarea value={form.notes} onChange={set('notes')} rows={2} placeholder="Any notes..." className={inputCls} style={inputStyle} />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: 'linear-gradient(135deg, #1a2744, #c9a84c)' }}>
                <Save size={14} /> {editId ? 'Update' : 'Add Contact'}
              </button>
              <button type="button" onClick={resetForm} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-slate-400 hover:text-white" style={{ background: 'rgba(255,255,255,0.05)' }}>
                <X size={14} /> Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Contacts list */}
      {contacts.length === 0 ? (
        <div className="rounded-xl p-8 text-center" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <p className="text-slate-400">No contacts yet</p>
          <p className="text-sm text-slate-600 mt-1">Track your coach outreach here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {contacts.map(c => (
            <div key={c.id} className="rounded-xl p-4" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-white text-sm">{c.coach_name}</span>
                    {c.coach_title && <span className="text-xs text-slate-500">{c.coach_title}</span>}
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: `${STATUS_COLORS[c.status] || '#888'}22`, color: STATUS_COLORS[c.status] || '#888', border: `1px solid ${STATUS_COLORS[c.status] || '#888'}44` }}>
                      {c.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-300 mt-0.5">{c.school_name}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {c.method} {c.date_contacted && `· ${c.date_contacted}`}
                  </p>
                  {c.notes && <p className="text-xs text-slate-500 mt-1 italic">"{c.notes}"</p>}
                </div>
                <div className="flex gap-1.5 flex-shrink-0">
                  <button onClick={() => startEdit(c)} className="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 transition-colors" style={{ background: 'rgba(255,255,255,0.05)' }}>
                    <Edit2 size={13} />
                  </button>
                  <button onClick={() => del(c.id)} className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 transition-colors" style={{ background: 'rgba(255,255,255,0.05)' }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
