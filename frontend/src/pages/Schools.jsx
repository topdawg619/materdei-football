import { useEffect, useState } from 'react';
import { Search, BookmarkPlus, Bookmark, ExternalLink, Filter, X } from 'lucide-react';
import API from '../lib/api.js';
import socket from '../lib/socket.js';

const DIVISION_COLORS = {
  'D1-FBS': '#c9a84c',
  'D1-FCS': '#8b6fc6',
  'D2': '#3b82f6',
  'D3': '#22c55e',
  'NAIA': '#f97316',
};

export default function Schools() {
  const [schools, setSchools] = useState([]);
  const [filters, setFilters] = useState({ state: '', conference: '', division: '', search: '', saved: false });
  const [meta, setMeta] = useState({ states: [], conferences: [], divisions: [] });
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const loadSchools = async () => {
    const params = new URLSearchParams();
    if (filters.state) params.set('state', filters.state);
    if (filters.conference) params.set('conference', filters.conference);
    if (filters.division) params.set('division', filters.division);
    if (filters.search) params.set('search', filters.search);
    if (filters.saved) params.set('saved', 'true');
    const res = await API.get(`/api/schools?${params}`);
    setSchools(res.data);
    setLoading(false);
  };

  useEffect(() => {
    API.get('/api/schools/meta/filters').then(r => setMeta(r.data));
  }, []);

  useEffect(() => { loadSchools(); }, [filters]);

  useEffect(() => {
    const h = () => loadSchools();
    socket.on('school:saved', h);
    socket.on('school:unsaved', h);
    return () => { socket.off('school:saved', h); socket.off('school:unsaved', h); };
  }, [filters]);

  const toggleSave = async (id, e) => {
    e.stopPropagation();
    await API.post(`/api/schools/${id}/save`);
    setSchools(ss => ss.map(s => s.id === id ? { ...s, is_saved: s.is_saved ? 0 : 1 } : s));
  };

  const savedCount = schools.filter(s => s.is_saved).length;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Schools</h2>
          <p className="text-xs text-slate-500">{schools.length.toLocaleString()} schools · {savedCount} saved</p>
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${showFilters ? 'text-white' : 'text-slate-400 hover:text-white'}`}
          style={{ background: showFilters ? 'rgba(201,168,76,0.2)' : '#131f35', border: '1px solid rgba(255,255,255,0.1)', color: showFilters ? '#c9a84c' : undefined }}
        >
          <Filter size={15} /> Filters
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={filters.search}
          onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
          placeholder="Search schools..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm text-white placeholder-slate-500 outline-none"
          style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.1)' }}
        />
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="rounded-xl p-4 grid sm:grid-cols-3 gap-3" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <select value={filters.division} onChange={e => setFilters(f => ({ ...f, division: e.target.value }))}
            className="px-3 py-2 rounded-lg text-sm text-white outline-none" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}>
            <option value="">All Divisions</option>
            {meta.divisions.map(d => <option key={d}>{d}</option>)}
          </select>
          <select value={filters.state} onChange={e => setFilters(f => ({ ...f, state: e.target.value }))}
            className="px-3 py-2 rounded-lg text-sm text-white outline-none" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}>
            <option value="">All States</option>
            {meta.states.map(s => <option key={s}>{s}</option>)}
          </select>
          <select value={filters.conference} onChange={e => setFilters(f => ({ ...f, conference: e.target.value }))}
            className="px-3 py-2 rounded-lg text-sm text-white outline-none" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}>
            <option value="">All Conferences</option>
            {meta.conferences.map(c => <option key={c}>{c}</option>)}
          </select>
          <div className="flex items-center gap-2 sm:col-span-3">
            <button
              onClick={() => setFilters(f => ({ ...f, saved: !f.saved }))}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filters.saved ? 'text-white' : 'text-slate-400'}`}
              style={{ background: filters.saved ? 'rgba(201,168,76,0.2)' : 'rgba(255,255,255,0.05)', border: `1px solid ${filters.saved ? 'rgba(201,168,76,0.4)' : 'rgba(255,255,255,0.08)'}`, color: filters.saved ? '#c9a84c' : undefined }}
            >
              <Bookmark size={12} className="inline mr-1" />
              Saved only
            </button>
            {(filters.state || filters.conference || filters.division || filters.search || filters.saved) && (
              <button onClick={() => setFilters({ state: '', conference: '', division: '', search: '', saved: false })}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white transition-colors"
                style={{ background: 'rgba(239,68,68,0.1)' }}>
                <X size={12} /> Clear all
              </button>
            )}
          </div>
        </div>
      )}

      {/* Schools list */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading schools...</div>
      ) : schools.length === 0 ? (
        <div className="text-center py-12 text-slate-500">No schools match your filters.</div>
      ) : (
        <div className="space-y-2">
          {schools.map(school => (
            <div key={school.id} className="rounded-xl p-4 flex items-center gap-3 transition-colors hover:opacity-90" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-white text-sm">{school.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: `${DIVISION_COLORS[school.division] || '#888'}22`, color: DIVISION_COLORS[school.division] || '#888', border: `1px solid ${DIVISION_COLORS[school.division] || '#888'}44` }}>
                    {school.division}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{school.conference} · {school.state}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {school.website && (
                  <a href={school.website} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="text-slate-500 hover:text-blue-400 transition-colors">
                    <ExternalLink size={15} />
                  </a>
                )}
                <button onClick={(e) => toggleSave(school.id, e)} className={`p-1.5 rounded-lg transition-colors ${school.is_saved ? '' : 'text-slate-500 hover:text-yellow-400'}`} style={{ color: school.is_saved ? '#c9a84c' : undefined }}>
                  {school.is_saved ? <Bookmark size={16} fill="currentColor" /> : <BookmarkPlus size={16} />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
