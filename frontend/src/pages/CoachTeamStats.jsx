import { useEffect, useState } from 'react';
import { BarChart2, RefreshCw } from 'lucide-react';
import API from '../lib/api.js';

const DIVISION_COLORS = {
  'D1-FBS': '#c9a84c', 'D1-FCS': '#8b6fc6', 'D2': '#3b82f6', 'D3': '#22c55e', 'NAIA': '#f97316',
};

export default function CoachTeamStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    API.get('/api/coach/stats').then(r => setStats(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading team stats...</div>;

  const s = stats;
  const total = s.totalPlayers || 0;

  const sortedPositions = Object.entries(s.positionBreakdown || {})
    .sort((a, b) => b[1] - a[1]);

  const sortedGradYears = Object.entries(s.gradYearBreakdown || {})
    .filter(([k]) => k !== 'Unknown' && k !== '0')
    .sort((a, b) => parseInt(a[0]) - parseInt(b[0]));

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <BarChart2 size={18} style={{ color: '#c9a84c' }} /> Team Stats
        </h2>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {total === 0 ? (
        <div className="rounded-xl p-12 text-center" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <p className="text-slate-400">No players registered yet</p>
        </div>
      ) : (
        <>
          {/* Key metrics */}
          <div className="grid sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Players', value: total, color: '#c9a84c' },
              { label: 'Avg Team GPA', value: s.avgGpa > 0 ? s.avgGpa.toFixed(2) : '—', color: '#22c55e' },
              { label: 'NAIA Eligible', value: s.eligibilityBreakdown?.eligible || 0, color: '#3b82f6' },
              { label: 'Not Eligible', value: s.eligibilityBreakdown?.notEligible || 0, color: '#ef4444' },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-xl p-4" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
                <p className="text-2xl font-bold" style={{ color }}>{value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {/* Eligibility breakdown */}
            <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
              <h3 className="font-semibold text-white mb-4">Eligibility Status</h3>
              {[
                { label: '✅ Eligible', value: s.eligibilityBreakdown?.eligible || 0, color: '#22c55e' },
                { label: '❌ Not Eligible', value: s.eligibilityBreakdown?.notEligible || 0, color: '#ef4444' },
                { label: '❓ Unknown', value: s.eligibilityBreakdown?.unknown || 0, color: '#64748b' },
              ].map(({ label, value, color }) => (
                <div key={label} className="mb-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span style={{ color }}>{label}</span>
                    <span className="text-slate-400">{value} ({total > 0 ? Math.round(value / total * 100) : 0}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10">
                    <div className="h-2 rounded-full transition-all" style={{ width: `${total > 0 ? (value / total * 100) : 0}%`, background: color }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Grad year breakdown */}
            <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
              <h3 className="font-semibold text-white mb-4">Class Year Breakdown</h3>
              {sortedGradYears.length === 0 ? (
                <p className="text-sm text-slate-500">No data yet</p>
              ) : sortedGradYears.map(([year, count]) => (
                <div key={year} className="mb-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-300">Class of {year}</span>
                    <span className="text-slate-400">{count} player{count !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10">
                    <div className="h-2 rounded-full" style={{ width: `${total > 0 ? (count / total * 100) : 0}%`, background: '#c9a84c' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Position breakdown */}
          <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 className="font-semibold text-white mb-4">Position Breakdown</h3>
            {sortedPositions.length === 0 ? (
              <p className="text-sm text-slate-500">No position data yet</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {sortedPositions.map(([pos, count]) => (
                  <div key={pos} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <span className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0" style={{ background: '#1a2744' }}>{pos}</span>
                    <div>
                      <p className="text-base font-bold text-white">{count}</p>
                      <p className="text-xs text-slate-600">player{count !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Most saved schools */}
          {(s.topSavedSchools || []).length > 0 && (
            <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
              <h3 className="font-semibold text-white mb-4">Most Popular Schools (Team-Wide)</h3>
              <div className="space-y-2">
                {s.topSavedSchools.map((school, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}>
                    <span className="text-slate-500 text-xs w-5 text-center font-mono">{i + 1}</span>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-white">{school.name}</p>
                      <p className="text-xs text-slate-500">{school.conference}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${DIVISION_COLORS[school.division] || '#888'}22`, color: DIVISION_COLORS[school.division] || '#888' }}>{school.division}</span>
                      <span className="text-xs font-semibold" style={{ color: '#c9a84c' }}>×{school.save_count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
