import { useEffect, useState } from 'react';
import { Brain, RefreshCw } from 'lucide-react';
import API from '../lib/api.js';

const GRADE_COLORS = {
  'A+': '#22c55e', 'A': '#4ade80', 'B+': '#86efac', 'B': '#c9a84c',
  'C+': '#fbbf24', 'C': '#f97316', 'D': '#ef4444', 'F': '#dc2626', '?': '#64748b'
};

const DIVISIONS = ['D1-FBS', 'D1-FCS', 'D2', 'D3', 'NAIA'];

const DIV_DESCRIPTIONS = {
  'D1-FBS': 'Power 5 & Group of 5 — highest level of college football',
  'D1-FCS': 'FCS conferences — strong programs with full scholarships',
  'D2':     'Competitive NCAA division with partial-to-full scholarship opportunities',
  'D3':     'Academic focus — no athletic scholarships, merit aid available',
  'NAIA':   'National Association — 24 scholarship equivalencies, independent programs',
};

const ELIGIBILITY_INFO = {
  'D1-FBS': [
    '16 NCAA core courses required',
    'Minimum 2.3 GPA (sliding scale with test score)',
    'Full qualifier: 2.3+ GPA + 21 ACT / 1010 SAT',
    'Academic redshirt: 2.0–2.299 GPA + test scores',
    'Must register with NCAA Eligibility Center',
  ],
  'D1-FCS': [
    'Same requirements as D1-FBS',
    '16 NCAA core courses required',
    'Minimum 2.3 GPA + 21 ACT / 1010 SAT (sliding scale)',
    'Full scholarships available',
    'Must register with NCAA Eligibility Center',
  ],
  'D2': [
    '16 NCAA core courses required',
    'Minimum 2.2 GPA',
    'Minimum 19 ACT / 900 SAT (sliding scale)',
    'Partial to full scholarships available',
    'Must register with NCAA Eligibility Center',
  ],
  'D3': [
    'No NCAA Eligibility Center required',
    'Must meet individual school admission requirements',
    'No athletic scholarships — academic merit aid available',
    'Generally 2.0+ GPA for admission',
    'No minimum test score for athletics',
  ],
  'NAIA': [
    'Must meet 2 of 3 criteria:',
    '  1. GPA of 2.0 or higher',
    '  2. ACT 18 / SAT 970 or higher',
    '  3. Graduate in top 50% of class',
    '24 scholarship equivalencies available',
    'Academic exemption: 3.75 GPA or 27 ACT / 1280 SAT',
  ],
};

function GradeBadge({ grade, size = 'sm' }) {
  const color = GRADE_COLORS[grade] || '#64748b';
  const cls =
    size === 'lg' ? 'w-16 h-16 text-2xl rounded-2xl' :
    size === 'md' ? 'w-12 h-12 text-lg rounded-xl' :
                    'w-10 h-10 text-sm rounded-xl';
  return (
    <span
      className={`${cls} flex items-center justify-center font-black flex-shrink-0`}
      style={{ background: `${color}22`, border: `2px solid ${color}66`, color }}
    >
      {grade}
    </span>
  );
}

function ScoreBar({ score, color }) {
  return (
    <div className="h-2 rounded-full bg-white/10 flex-1">
      <div
        className="h-2 rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, score)}%`, background: color || '#c9a84c' }}
      />
    </div>
  );
}

export default function Assessment() {
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(true);
  const [activeDiv, setActiveDiv] = useState('D2');

  const load = () => {
    setLoading(true);
    API.get('/api/assessment')
      .then(r => {
        setData(r.data);
        if (r.data?.bestFit?.division) setActiveDiv(r.data.bestFit.division);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-500">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-yellow-500/30 border-t-yellow-500 rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm">Loading multi-division assessment…</p>
      </div>
    </div>
  );

  if (!data) return null;

  const { bestFit, divisions, profile_readiness, name, position, recommendations } = data;
  const activeDivData = divisions?.[activeDiv];
  const bestFitColor  = GRADE_COLORS[bestFit?.grade] || '#c9a84c';

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-5">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Brain size={18} style={{ color: '#c9a84c' }} />
          Multi-Division Assessment
        </h2>
        <button
          onClick={load}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white transition-colors"
          style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* ── Best Fit Banner ── */}
      {bestFit && (
        <div
          className="rounded-2xl p-6"
          style={{
            background: 'linear-gradient(135deg, #1a2744, #0d1b2e)',
            border: `1px solid ${bestFitColor}44`,
          }}
        >
          <p className="text-xs uppercase tracking-widest mb-3" style={{ color: '#c9a84c' }}>
            🏈 Your Best Fit Division
          </p>

          <div className="flex items-center gap-4 mb-4">
            <GradeBadge grade={bestFit.grade} size="lg" />
            <div>
              <h3 className="text-3xl font-black text-white">{bestFit.division}</h3>
              <p className="text-sm text-slate-400">
                {name} · {position} · Score: {bestFit.score}/100
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 mb-5">{bestFit.reason}</p>

          {/* All-division rankings */}
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-3">All Division Rankings</p>
            <div className="space-y-2">
              {bestFit.rankings?.map(r => {
                const rColor = GRADE_COLORS[r.grade] || '#64748b';
                const isBest = r.division === bestFit.division;
                return (
                  <div key={r.division} className="flex items-center gap-3">
                    <span
                      className="text-xs font-semibold w-16 flex-shrink-0"
                      style={{ color: isBest ? '#c9a84c' : '#94a3b8' }}
                    >
                      {isBest ? '🏈 ' : ''}{r.division}
                    </span>
                    <ScoreBar score={r.score} color={rColor} />
                    <span className="text-xs font-bold w-8 text-right" style={{ color: rColor }}>
                      {r.grade}
                    </span>
                    <span className="text-xs text-slate-600 w-8 text-right">{r.score}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── Division Tabs ── */}
      <div className="overflow-x-auto -mx-4 px-4 pb-1">
        <div className="flex gap-2 min-w-max">
          {DIVISIONS.map(div => {
            const divData   = divisions?.[div];
            const grade     = divData?.overall?.grade;
            const gColor    = GRADE_COLORS[grade] || '#64748b';
            const isActive  = activeDiv === div;
            const isBestFit = div === bestFit?.division;
            return (
              <button
                key={div}
                onClick={() => setActiveDiv(div)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all flex-shrink-0"
                style={{
                  background: isActive ? 'rgba(201,168,76,0.15)' : '#131f35',
                  border: isActive
                    ? '1px solid rgba(201,168,76,0.5)'
                    : '1px solid rgba(255,255,255,0.08)',
                  color: isActive ? '#c9a84c' : '#94a3b8',
                }}
              >
                {isBestFit && <span className="text-xs">🏈</span>}
                {div}
                <span
                  className="text-xs font-black px-1.5 py-0.5 rounded-md"
                  style={{ background: `${gColor}22`, color: gColor }}
                >
                  {grade}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Selected Division Detail ── */}
      {activeDivData && (
        <div className="space-y-4">

          {/* Division header */}
          <div
            className="rounded-xl p-4 flex items-center justify-between gap-4"
            style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-white text-lg">{activeDiv}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{DIV_DESCRIPTIONS[activeDiv]}</p>
            </div>
            <GradeBadge grade={activeDivData.overall?.grade} size="md" />
          </div>

          {/* Overall summary */}
          <div
            className="rounded-xl p-4"
            style={{ background: '#0d1b2e', border: '1px solid rgba(201,168,76,0.1)' }}
          >
            <p className="text-sm text-slate-300">{activeDivData.overall?.summary}</p>
          </div>

          {/* Academic Assessment */}
          <div
            className="rounded-xl p-5"
            style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="font-semibold text-white">Academic Assessment</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeDivData.academic?.eligibilityNote}
                </p>
              </div>
              <GradeBadge grade={activeDivData.academic?.grade} />
            </div>
            <div className="space-y-2">
              {activeDivData.academic?.details?.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 p-3 rounded-lg"
                  style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}
                >
                  <GradeBadge grade={item.grade} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white">{item.label}</span>
                      <span className="text-xs text-slate-500">{item.value}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Physical Assessment */}
          <div
            className="rounded-xl p-5"
            style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="font-semibold text-white">Physical Assessment</h4>
                {activeDivData.physical?.missing_data?.length > 0 && (
                  <p className="text-xs text-yellow-500 mt-0.5">
                    Missing: {activeDivData.physical.missing_data.join(', ')}
                  </p>
                )}
              </div>
              <GradeBadge grade={activeDivData.physical?.grade} />
            </div>

            {activeDivData.physical?.details?.length === 0 ? (
              <p className="text-sm text-slate-500">
                No physical data entered. Fill out your profile to see physical assessment.
              </p>
            ) : (
              <div className="space-y-2">
                {activeDivData.physical?.details?.map((item, i) => {
                  const barColor = GRADE_COLORS[item.grade] || '#888';
                  return (
                    <div
                      key={i}
                      className="p-3 rounded-lg"
                      style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <GradeBadge grade={item.grade} />
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium text-white">{item.label}</span>
                          <span className="text-xs text-slate-400 ml-2">{item.value}</span>
                        </div>
                        <span className="text-xs text-slate-500 flex-shrink-0">{item.pct}%</span>
                      </div>
                      <div className="ml-12">
                        <div className="h-1.5 rounded-full bg-white/10">
                          <div
                            className="h-1.5 rounded-full"
                            style={{ width: `${item.pct}%`, background: barColor }}
                          />
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{item.note}</p>
                        {item.benchmark && (
                          <p className="text-xs text-slate-700 mt-0.5">{item.benchmark}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Eligibility Info */}
          <div
            className="rounded-xl p-4"
            style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.06)' }}
          >
            <h4 className="font-semibold text-white text-sm mb-3">
              📋 {activeDiv} Eligibility Requirements
            </h4>
            <div className="space-y-1.5">
              {(ELIGIBILITY_INFO[activeDiv] || []).map((line, i) => (
                <p key={i} className="text-xs text-slate-500">{line}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Profile Readiness ── */}
      <div
        className="rounded-xl p-4"
        style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-400">Profile Readiness</span>
          <span className="font-semibold" style={{ color: '#c9a84c' }}>{profile_readiness}%</span>
        </div>
        <div className="h-2 rounded-full bg-white/10">
          <div
            className="h-2 rounded-full transition-all duration-500"
            style={{
              width: `${profile_readiness}%`,
              background: 'linear-gradient(90deg, #1a2744, #c9a84c)',
            }}
          />
        </div>
        {profile_readiness < 100 && (
          <p className="text-xs text-slate-600 mt-2">
            Complete your profile for a more accurate assessment
          </p>
        )}
      </div>

      {/* ── Recommendations ── */}
      {recommendations?.length > 0 && (
        <div
          className="rounded-xl p-5"
          style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.15)' }}
        >
          <h3 className="font-semibold text-white mb-3">📋 Recommendations</h3>
          <div className="space-y-2">
            {recommendations.map((r, i) => (
              <div
                key={i}
                className="flex items-start gap-2 p-3 rounded-lg"
                style={{
                  background: 'rgba(201,168,76,0.05)',
                  border: '1px solid rgba(201,168,76,0.1)',
                }}
              >
                <span style={{ color: '#c9a84c' }} className="mt-0.5 flex-shrink-0">💡</span>
                <p className="text-sm text-slate-300">{r}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
