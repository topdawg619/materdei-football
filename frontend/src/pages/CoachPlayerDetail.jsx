import { useEffect, useState } from 'react';
import { ArrowLeft, User, GraduationCap, Phone, CheckSquare, Brain, ExternalLink } from 'lucide-react';
import API from '../lib/api.js';

const GRADE_COLORS = {
  'A+': '#22c55e', 'A': '#4ade80', 'B+': '#86efac', 'B': '#c9a84c',
  'C+': '#fbbf24', 'C': '#f97316', 'D': '#ef4444', 'F': '#dc2626', '?': '#64748b'
};

const STATUS_COLORS = {
  'sent': '#94a3b8', 'replied': '#3b82f6', 'scheduled visit': '#c9a84c',
  'offered': '#22c55e', 'declined': '#ef4444', 'committed': '#8b5cf6',
};

const DIVISION_COLORS = {
  'D1-FBS': '#c9a84c', 'D1-FCS': '#8b6fc6', 'D2': '#3b82f6', 'D3': '#22c55e', 'NAIA': '#f97316',
};

function Section({ title, icon: Icon, children }) {
  return (
    <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
      <h3 className="font-semibold text-white flex items-center gap-2 mb-4">
        <Icon size={16} style={{ color: '#c9a84c' }} /> {title}
      </h3>
      {children}
    </div>
  );
}

export default function CoachPlayerDetail({ playerId, onBack }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('profile');

  useEffect(() => {
    API.get(`/api/coach/player/${playerId}`).then(r => { setData(r.data); setLoading(false); });
  }, [playerId]);

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Loading player...</div>;
  if (!data) return <div className="p-4 text-red-400">Player not found</div>;

  const { user, profile, savedSchools, contacts, checklist, assessment, profileCompletion } = data;
  const checklistCompleted = checklist.filter(i => i.completed).length;
  const overallColor = GRADE_COLORS[assessment?.overall?.grade] || '#64748b';

  const TABS = ['profile', 'schools', 'contacts', 'checklist', 'assessment'];

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5">
      {/* Back button & header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-white transition-colors" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
          <ArrowLeft size={15} /> Back to Team
        </button>
      </div>

      {/* Player header */}
      <div className="rounded-2xl p-6" style={{ background: 'linear-gradient(135deg, #1a2744, #243560)', border: '1px solid rgba(201,168,76,0.3)' }}>
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl overflow-hidden flex-shrink-0 flex items-center justify-center" style={{ background: 'rgba(201,168,76,0.15)', border: '1px solid rgba(201,168,76,0.3)' }}>
            {profile?.photo_path
              ? <img src={`http://localhost:3025${profile.photo_path}`} alt={user.name} className="w-full h-full object-cover" />
              : <span className="text-2xl">👤</span>}
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-white">{user.name}</h2>
            <p className="text-sm text-slate-400">{user.email}</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {profile?.position && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold text-white" style={{ background: 'rgba(201,168,76,0.2)' }}>{profile.position}</span>
              )}
              {profile?.grad_year > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs text-slate-400" style={{ background: 'rgba(255,255,255,0.08)' }}>Class of {profile.grad_year}</span>
              )}
              <span className="px-2 py-0.5 rounded-full text-xs" style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8' }}>Profile {profileCompletion}%</span>
            </div>
          </div>
          {assessment?.overall?.grade && (
            <div className="w-14 h-14 rounded-xl flex items-center justify-center text-xl font-black flex-shrink-0" style={{ background: `${overallColor}22`, border: `2px solid ${overallColor}55`, color: overallColor }}>
              {assessment.overall.grade}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto scrollbar-none" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="px-4 py-2.5 text-sm font-medium capitalize whitespace-nowrap transition-colors"
            style={{
              color: tab === t ? '#c9a84c' : '#64748b',
              borderBottom: tab === t ? '2px solid #c9a84c' : '2px solid transparent',
            }}
          >
            {t === 'assessment' ? 'Assessment' : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'profile' && profile && (
        <Section title="Player Profile" icon={User}>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
            {[
              ['School', profile.high_school || 'Mater Dei Catholic'],
              ['City/State', `${profile.city || '—'}, ${profile.state || '—'}`],
              ['GPA', profile.gpa > 0 ? profile.gpa.toFixed(2) : '—'],
              ['ACT', profile.act_score > 0 ? profile.act_score : '—'],
              ['SAT', profile.sat_score > 0 ? profile.sat_score : '—'],
              ['Class Rank', profile.class_rank > 0 ? `${profile.class_rank} of ${profile.class_size}` : '—'],
              ['Height', profile.height_ft > 0 ? `${profile.height_ft}'${profile.height_in || 0}"` : '—'],
              ['Weight', profile.weight > 0 ? `${profile.weight} lbs` : '—'],
              ['40-Yard', profile.forty_yard > 0 ? `${profile.forty_yard}s` : '—'],
              ['Shuttle', profile.shuttle > 0 ? `${profile.shuttle}s` : '—'],
              ['Bench (225)', profile.bench_press > 0 ? `${profile.bench_press} reps` : '—'],
              ['Vertical', profile.vertical > 0 ? `${profile.vertical}"` : '—'],
              ['Broad Jump', profile.broad_jump > 0 ? `${profile.broad_jump}"` : '—'],
              ['Core Courses', profile.core_courses_completed > 0 ? `${profile.core_courses_completed}/16` : '—'],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between py-1.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <span className="text-xs text-slate-500">{label}</span>
                <span className="text-sm text-white font-medium">{val}</span>
              </div>
            ))}
          </div>
          {profile.highlight_urls?.length > 0 && (
            <div className="mt-4 pt-4" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-xs text-slate-500 mb-2">Highlight Films</p>
              {profile.highlight_urls.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm text-blue-400 hover:underline">
                  <ExternalLink size={12} /> {url}
                </a>
              ))}
            </div>
          )}
        </Section>
      )}

      {tab === 'schools' && (
        <Section title={`Saved Schools (${savedSchools.length})`} icon={GraduationCap}>
          {savedSchools.length === 0 ? (
            <p className="text-slate-500 text-sm">No schools saved yet.</p>
          ) : (
            <div className="space-y-2">
              {savedSchools.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div>
                    <p className="text-sm font-medium text-white">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.conference} · {s.state}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${DIVISION_COLORS[s.division] || '#888'}22`, color: DIVISION_COLORS[s.division] || '#888' }}>{s.division}</span>
                    {s.website && <a href={s.website} target="_blank" rel="noreferrer" className="text-slate-500 hover:text-blue-400"><ExternalLink size={12} /></a>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {tab === 'contacts' && (
        <Section title={`Coach Contacts (${contacts.length})`} icon={Phone}>
          {contacts.length === 0 ? (
            <p className="text-slate-500 text-sm">No contacts logged yet.</p>
          ) : (
            <div className="space-y-2">
              {contacts.map(c => (
                <div key={c.id} className="p-3 rounded-lg" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-white text-sm">{c.coach_name}</span>
                    {c.coach_title && <span className="text-xs text-slate-500">{c.coach_title}</span>}
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${STATUS_COLORS[c.status] || '#888'}22`, color: STATUS_COLORS[c.status] || '#888' }}>{c.status}</span>
                  </div>
                  <p className="text-sm text-slate-400">{c.school_name}</p>
                  <p className="text-xs text-slate-600">{c.method} {c.date_contacted && `· ${c.date_contacted}`}</p>
                  {c.notes && <p className="text-xs text-slate-600 italic mt-0.5">"{c.notes}"</p>}
                </div>
              ))}
            </div>
          )}
        </Section>
      )}

      {tab === 'checklist' && (
        <Section title={`Checklist (${checklistCompleted}/${checklist.length})`} icon={CheckSquare}>
          <div className="space-y-2">
            {checklist.map(item => (
              <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg" style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${item.completed ? 'bg-green-500' : 'bg-white/10'}`}>
                  {item.completed && <span className="text-white text-xs font-bold">✓</span>}
                </div>
                <span className={`text-sm flex-1 ${item.completed ? 'line-through text-slate-500' : 'text-slate-300'}`}>{item.title}</span>
                {item.due_date && <span className="text-xs text-slate-600">{item.due_date}</span>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {tab === 'assessment' && assessment && (
        <div className="space-y-4">
          {/* Overall */}
          <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.2)' }}>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl flex items-center justify-center text-2xl font-black" style={{ background: `${overallColor}22`, border: `2px solid ${overallColor}55`, color: overallColor }}>
                {assessment.overall.grade}
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-0.5">Overall Grade</p>
                <p className="text-white text-sm">{assessment.overall.summary}</p>
              </div>
            </div>
          </div>

          {/* Academic */}
          <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white flex items-center gap-2"><Brain size={15} style={{ color: '#c9a84c' }} /> Academic</h3>
              <span className="px-3 py-1 rounded-full text-sm font-bold" style={{ background: `${GRADE_COLORS[assessment.academic.grade] || '#888'}22`, color: GRADE_COLORS[assessment.academic.grade] || '#888' }}>
                {assessment.academic.grade} · {assessment.academic.eligible ? '✅ Eligible' : '❌ Not Eligible'}
              </span>
            </div>
            <div className="space-y-1">
              {assessment.academic.details.map((d, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">{d.label}</span>
                  <span style={{ color: d.positive ? '#22c55e' : '#ef4444' }}>{d.grade} — {d.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Physical */}
          <div className="rounded-xl p-5" style={{ background: '#131f35', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-white">Physical</h3>
              <span className="px-3 py-1 rounded-full text-sm font-bold" style={{ background: `${GRADE_COLORS[assessment.physical.grade] || '#888'}22`, color: GRADE_COLORS[assessment.physical.grade] || '#888' }}>
                {assessment.physical.grade}
              </span>
            </div>
            {assessment.physical.details.length === 0 ? (
              <p className="text-sm text-slate-500">No physical data available.</p>
            ) : (
              <div className="space-y-1">
                {assessment.physical.details.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-slate-400">{d.label}</span>
                    <span style={{ color: GRADE_COLORS[d.grade] || '#888' }}>{d.grade} — {d.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
