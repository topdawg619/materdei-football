import { useEffect, useState } from 'react';
import { X, ExternalLink } from 'lucide-react';
import API from '../lib/api.js';

const DIVISION_COLORS = {
  'D1-FBS': '#c9a84c', 'D1-FCS': '#8b6fc6', 'D2': '#3b82f6', 'D3': '#22c55e', 'NAIA': '#f97316',
};

export default function Comparison() {
  const [saved, setSaved] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get('/api/schools?saved=true').then(r => { setSaved(r.data); setLoading(false); });
  }, []);

  const toggle = (school) => {
    setSelected(prev => {
      if (prev.find(s => s.id === school.id)) return prev.filter(s => s.id !== school.id);
      if (prev.length >= 4) return [...prev.slice(1), school];
      return [...prev, school];
    });
  };

  const rows = [
    { label: 'Division', key: 'division', render: v => <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ color: DIVISION_COLORS[v] || '#888' }}>{v}</span> },
    { label: 'State', key: 'state' },
    { label: 'Conference', key: 'conference' },
    { label: 'Scholarships', key: 'scholarships_available', render: v => v ? '✅ Yes' : '❌ No' },
    { label: 'Website', key: 'website', render: v => v ? <a href={v} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-blue-400 hover:underline text-xs"><ExternalLink size={12} /> Visit</a> : '—' },
  ];

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <h2 className="text-lg font-bold text-white">Compare Schools</h2>

      {saved.length === 0 ? (
        <div className="rounded-xl p-8 text-center" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <p className="text-slate-400 mb-2">No saved schools yet</p>
          <p className="text-sm text-slate-500">Bookmark schools on the Schools tab to compare them here.</p>
        </div>
      ) : (
        <>
          {/* School picker */}
          <div className="rounded-xl p-4" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
            <p className="text-xs text-slate-500 mb-3">Select up to 4 schools to compare (from your saved list)</p>
            <div className="flex flex-wrap gap-2">
              {saved.map(s => (
                <button
                  key={s.id}
                  onClick={() => toggle(s)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                  style={{
                    background: selected.find(x => x.id === s.id) ? 'rgba(201,168,76,0.2)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${selected.find(x => x.id === s.id) ? 'rgba(201,168,76,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: selected.find(x => x.id === s.id) ? '#c9a84c' : '#94a3b8'
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          {/* Comparison table */}
          {selected.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.08)' }}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ background: '#131f35' }}>
                      <th className="text-left p-4 text-slate-400 text-xs font-semibold uppercase tracking-wider w-32">Field</th>
                      {selected.map(s => (
                        <th key={s.id} className="p-4 text-left" style={{ background: '#1a2744' }}>
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-white font-semibold text-sm leading-tight">{s.name}</span>
                            <button onClick={() => toggle(s)} className="text-slate-500 hover:text-red-400 mt-0.5 flex-shrink-0">
                              <X size={14} />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ label, key, render }) => (
                      <tr key={key} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <td className="p-4 text-xs text-slate-500 font-medium">{label}</td>
                        {selected.map(s => (
                          <td key={s.id} className="p-4 text-slate-200 text-sm" style={{ background: '#0d1b2e' }}>
                            {render ? render(s[key]) : (s[key] || '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
