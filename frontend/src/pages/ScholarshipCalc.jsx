import { useState } from 'react';
import { Calculator, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import API from '../lib/api.js';

export default function ScholarshipCalc() {
  const [form, setForm] = useState({ gpa: '', act_score: '', sat_score: '', class_rank: '', class_size: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const calculate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await API.post('/api/eligibility', form);
      setResult(res.data);
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full px-3 py-2.5 rounded-lg text-sm text-white placeholder-slate-600 outline-none";
  const inputStyle = { background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' };
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-6">
      <div className="rounded-2xl p-6" style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.2)' }}>
        <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
          <Calculator size={18} style={{ color: '#c9a84c' }} /> Scholarship Calculator
        </h2>
        <p className="text-sm text-slate-400 mb-6">Check your NAIA eligibility status and scholarship potential.</p>

        <form onSubmit={calculate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">GPA (unweighted)</label>
              <input type="number" step="0.01" min="0" max="4.0" value={form.gpa} onChange={set('gpa')} placeholder="3.50" className={inputCls} style={inputStyle} />
            </div>
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">ACT Score</label>
              <input type="number" min="1" max="36" value={form.act_score} onChange={set('act_score')} placeholder="21" className={inputCls} style={inputStyle} />
            </div>
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">SAT Score</label>
              <input type="number" min="400" max="1600" value={form.sat_score} onChange={set('sat_score')} placeholder="1060" className={inputCls} style={inputStyle} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">Class Rank</label>
                <input type="number" min="1" value={form.class_rank} onChange={set('class_rank')} placeholder="45" className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs text-slate-500 uppercase tracking-wider block mb-1.5">Class Size</label>
                <input type="number" min="1" value={form.class_size} onChange={set('class_size')} placeholder="350" className={inputCls} style={inputStyle} />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg, #1a2744, #c9a84c)' }}
          >
            {loading ? '⏳ Calculating...' : <><Calculator size={16} /> Calculate Eligibility</>}
          </button>
        </form>
      </div>

      {result && (
        <div className="rounded-2xl p-6 space-y-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          {/* Eligibility status */}
          <div className={`flex items-center gap-3 p-4 rounded-xl ${result.eligible ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
            {result.eligible ? <CheckCircle2 size={24} className="text-green-400" /> : <XCircle size={24} className="text-red-400" />}
            <div>
              <p className={`font-semibold text-base ${result.eligible ? 'text-green-400' : 'text-red-400'}`}>
                {result.eligible ? '✅ NAIA Eligible' : '❌ Not Currently Eligible'}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{result.bucketsMet} of 3 criteria met</p>
            </div>
          </div>

          {/* Academic exemption */}
          {result.academicExemption && (
            <div className="flex items-center gap-2 p-3 rounded-xl" style={{ background: 'rgba(201,168,76,0.1)', border: '1px solid rgba(201,168,76,0.3)' }}>
              <AlertCircle size={16} style={{ color: '#c9a84c' }} />
              <p className="text-sm font-medium" style={{ color: '#c9a84c' }}>Academic Exemption Qualified — scholarship won't count against team's 24-scholarship cap!</p>
            </div>
          )}

          {/* Scholarship outlook */}
          <div className="p-4 rounded-xl" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.08)' }}>
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Scholarship Outlook</p>
            <p className="text-lg font-bold" style={{ color: '#c9a84c' }}>{result.scholarshipRange}</p>
          </div>

          {/* Criteria breakdown */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Criteria Breakdown</p>
            <div className="space-y-2">
              {result.criteria.map((c, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}>
                  {c.met ? <CheckCircle2 size={16} className="text-green-400" /> : <XCircle size={16} className="text-red-400" />}
                  <span className="text-sm text-slate-300 flex-1">{c.name}</span>
                  <span className="text-xs font-mono" style={{ color: c.met ? '#22c55e' : '#ef4444' }}>{c.value}</span>
                  <span className="text-xs text-slate-600">(need {c.threshold})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recommendations */}
          {result.recommendations?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">Recommendations</p>
              <div className="space-y-2">
                {result.recommendations.map((r, i) => (
                  <div key={i} className="flex items-start gap-2 p-3 rounded-lg" style={{ background: 'rgba(201,168,76,0.05)', border: '1px solid rgba(201,168,76,0.15)' }}>
                    <span style={{ color: '#c9a84c' }} className="mt-0.5">💡</span>
                    <p className="text-sm text-slate-300">{r}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
