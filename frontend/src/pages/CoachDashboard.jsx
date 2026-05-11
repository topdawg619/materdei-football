import { useEffect, useState } from 'react';
import { Users, Search, ChevronUp, ChevronDown } from 'lucide-react';
import API from '../lib/api.js';

const DIVISION_BADGE = {
  'D1-FBS': '#c9a84c', 'D1-FCS': '#8b6fc6', 'D2': '#3b82f6', 'D3': '#22c55e', 'NAIA': '#f97316',
};

export default function CoachDashboard({ onViewPlayer }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });

  useEffect(() => {
    API.get('/api/coach/team').then(r => { setData(r.data); setLoading(false); });
  }, []);

  const sortBy = (key) => {
    setSort(s => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));
  };

  const SortIcon = ({ col }) => {
    if (sort.key !== col) return <ChevronUp size={12} className="text-slate-600" />;
    return sort.dir === 'asc' ? <ChevronUp size={12} style={{ color: '#c9a84c' }} /> : <ChevronDown size={12} style={{ color: '#c9a84c' }} />;
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading team data...</div>;

  const players = data?.players || [];

  // Unique positions and years for filter dropdowns
  const positions = [...new Set(players.map(p => p.position).filter(p => p && p !== '—'))].sort();
  const years = [...new Set(players.map(p => p.grad_year).filter(y => y && y !== '—'))].sort();

  // Filter + search
  let filtered = players.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.position?.toLowerCase().includes(q) || String(p.grad_year).includes(q);
    const matchPos = !posFilter || p.position === posFilter;
    const matchYear = !yearFilter || String(p.grad_year) === yearFilter;
    return matchSearch && matchPos && matchYear;
  });

  // Sort
  filtered = [...filtered].sort((a, b) => {
    let va = a[sort.key], vb = b[sort.key];
    if (typeof va === 'string') va = va.toLowerCase();
    if (typeof vb === 'string') vb = vb.toLowerCase();
    if (va < vb) return sort.dir === 'asc' ? -1 : 1;
    if (va > vb) return sort.dir === 'asc' ? 1 : -1;
    return 0;
  });

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      {/* Header */}
      <div className="rounded-2xl p-6" style={{ background: 'linear-gradient(135deg, #1a2744, #243560)', border: '1px solid rgba(201,168,76,0.3)' }}>
        <div className="flex items-center gap-3 mb-2">
          <div className="text-3xl">🏈</div>
          <div>
            <h1 className="text-xl font-bold text-white">Team Dashboard</h1>
            <p className="text-sm" style={{ color: '#c9a84c' }}>Mater Dei Catholic Crusaders — Coach View</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <p className="text-2xl font-bold text-white">{players.length}</p>
            <p className="text-xs text-slate-400">Total Players</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <p className="text-2xl font-bold text-green-400">{players.filter(p => p.eligible).length}</p>
            <p className="text-xs text-slate-400">NAIA Eligible</p>
          </div>
          <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(255,255,255,0.08)' }}>
            <p className="text-2xl font-bold" style={{ color: '#c9a84c' }}>
              {players.length > 0 ? (players.reduce((sum, p) => sum + (p.gpa || 0), 0) / players.filter(p => p.gpa > 0).length || 0).toFixed(2) : '—'}
            </p>
            <p className="text-xs text-slate-400">Avg GPA</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search players..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm text-white placeholder-slate-500 outline-none"
            style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.1)' }}
          />
        </div>
        <select value={posFilter} onChange={e => setPosFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-sm text-white outline-none"
          style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.1)' }}>
          <option value="">All Positions</option>
          {positions.map(p => <option key={p}>{p}</option>)}
        </select>
        <select value={yearFilter} onChange={e => setYearFilter(e.target.value)}
          className="px-3 py-2 rounded-xl text-sm text-white outline-none"
          style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.1)' }}>
          <option value="">All Years</option>
          {years.map(y => <option key={y}>{y}</option>)}
        </select>
      </div>

      {/* Table */}
      {players.length === 0 ? (
        <div className="rounded-xl p-12 text-center" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <Users size={40} className="mx-auto text-slate-600 mb-3" />
          <p className="text-slate-400">No players registered yet</p>
          <p className="text-sm text-slate-600 mt-1">Players will appear here once they create accounts.</p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ background: '#1a2744' }}>
                <tr>
                  {[
                    { label: 'Name', key: 'name' },
                    { label: 'Position', key: 'position' },
                    { label: 'Grad Year', key: 'grad_year' },
                    { label: 'GPA', key: 'gpa' },
                    { label: 'Profile %', key: 'profileCompletion' },
                    { label: 'Schools', key: 'savedSchools' },
                    { label: 'Contacts', key: 'contactsMade' },
                    { label: 'Eligible', key: 'eligible' },
                  ].map(col => (
                    <th key={col.key} className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-white select-none" onClick={() => sortBy(col.key)}>
                      <span className="flex items-center gap-1">{col.label} <SortIcon col={col.key} /></span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((player, i) => (
                  <tr
                    key={player.id}
                    onClick={() => onViewPlayer(player.id)}
                    className="cursor-pointer transition-colors hover:opacity-90"
                    style={{ background: i % 2 === 0 ? '#0d1b2e' : '#131f35', borderTop: '1px solid rgba(255,255,255,0.04)' }}
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{player.name}</p>
                      <p className="text-xs text-slate-500">{player.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {player.position !== '—' ? (
                        <span className="px-2 py-0.5 rounded text-xs font-medium text-white" style={{ background: '#1a2744' }}>{player.position}</span>
                      ) : <span className="text-slate-600">—</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{player.grad_year}</td>
                    <td className="px-4 py-3">
                      {player.gpa > 0 ? (
                        <span className={`font-mono text-sm ${player.gpa >= 3.0 ? 'text-green-400' : player.gpa >= 2.0 ? 'text-yellow-400' : 'text-red-400'}`}>
                          {player.gpa.toFixed(2)}
                        </span>
                      ) : <span className="text-slate-600">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-white/10 w-16">
                          <div className="h-1.5 rounded-full" style={{ width: `${player.profileCompletion}%`, background: player.profileCompletion >= 70 ? '#22c55e' : player.profileCompletion >= 40 ? '#c9a84c' : '#ef4444' }} />
                        </div>
                        <span className="text-xs text-slate-400 tabular-nums">{player.profileCompletion}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{player.savedSchools}</td>
                    <td className="px-4 py-3 text-slate-300">{player.contactsMade}</td>
                    <td className="px-4 py-3">
                      {player.eligible
                        ? <span className="text-xs text-green-400 font-medium">✅ Eligible</span>
                        : <span className="text-xs text-red-400 font-medium">❌ No</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="text-center py-8 text-slate-500 text-sm">No players match your search.</div>
          )}
        </div>
      )}
    </div>
  );
}
