import { useEffect, useState, useRef } from 'react';
import { Save, Camera, Plus, Trash2, CheckCircle2, XCircle, AlertCircle, Twitter, Instagram, Video } from 'lucide-react';
import API from '../lib/api.js';

const POSITIONS = ['QB','RB','WR','TE','OL','OT','G','C','DE','DT','DL','LB','ILB','OLB','MLB','CB','S','FS','SS','DB','K','P','ATH'];

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-500 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  );
}

const inputCls = "w-full px-3 py-2.5 rounded-lg text-sm text-white placeholder-slate-600 outline-none transition-colors";
const inputStyle = { background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' };

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [newUrl, setNewUrl] = useState('');
  const photoRef = useRef();

  useEffect(() => {
    API.get('/api/profile').then(r => {
      setProfile(r.data);
      const p = r.data;
      setForm({
        name: p.name || '', high_school: p.high_school || 'Mater Dei Catholic',
        grad_year: p.grad_year || '', city: p.city || 'Chula Vista', state: p.state || 'CA',
        gpa: p.gpa || '', act_score: p.act_score || '', sat_score: p.sat_score || '',
        class_rank: p.class_rank || '', class_size: p.class_size || '',
        position: p.position || '',
        height_ft: p.height_ft || '', height_in: p.height_in || '',
        weight: p.weight || '', forty_yard: p.forty_yard || '',
        shuttle: p.shuttle || '', bench_press: p.bench_press || '',
        vertical: p.vertical || '', broad_jump: p.broad_jump || '',
        highlight_urls: p.highlight_urls || [],
        core_courses_completed: p.core_courses_completed || 0,
        twitter_url: p.twitter_url || '',
        instagram_url: p.instagram_url || '',
        hudl_url: p.hudl_url || '',
      });
    });
  }, []);

  const checkEligibility = async (f = form) => {
    if (!f.gpa && !f.act_score && !f.sat_score) return;
    const res = await API.post('/api/eligibility', {
      gpa: f.gpa, act_score: f.act_score, sat_score: f.sat_score,
      class_rank: f.class_rank, class_size: f.class_size
    });
    setEligibility(res.data);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.put('/api/profile', form);
      setProfile(res.data);
      setSaved(true);
      await checkEligibility(form);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    const res = await API.post('/api/profile/photo', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    setProfile(p => ({ ...p, photo_path: res.data.photo_path }));
  };

  const addUrl = () => {
    if (!newUrl.trim()) return;
    setForm(f => ({ ...f, highlight_urls: [...(f.highlight_urls || []), newUrl.trim()] }));
    setNewUrl('');
  };

  const removeUrl = (i) => setForm(f => ({ ...f, highlight_urls: f.highlight_urls.filter((_, j) => j !== i) }));

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  if (!profile) return <div className="flex items-center justify-center h-64 text-slate-500">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-6">
      <div className="rounded-2xl p-6" style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.2)' }}>
        <h2 className="text-lg font-bold text-white mb-4">🏈 Player Profile</h2>

        {/* Photo */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center" style={{ background: '#1a2744', border: '2px solid rgba(201,168,76,0.4)' }}>
            {profile.photo_path
              ? <img src={`http://localhost:3025${profile.photo_path}`} alt="Profile" className="w-full h-full object-cover" />
              : <span className="text-3xl">👤</span>}
          </div>
          <div>
            <button onClick={() => photoRef.current.click()} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-opacity hover:opacity-80" style={{ background: '#1a2744', border: '1px solid rgba(201,168,76,0.3)' }}>
              <Camera size={15} style={{ color: '#c9a84c' }} /> Upload Photo
            </button>
            <p className="text-xs text-slate-600 mt-1">JPG, PNG — max 5MB</p>
            <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Personal Info */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#c9a84c' }}>Personal Information</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Full Name">
                <input className={inputCls} style={inputStyle} value={form.name || ''} onChange={set('name')} placeholder="First Last" />
              </Field>
              <Field label="High School">
                <input className={inputCls} style={inputStyle} value={form.high_school || ''} onChange={set('high_school')} placeholder="Mater Dei Catholic" />
              </Field>
              <Field label="Graduation Year">
                <input type="number" className={inputCls} style={inputStyle} value={form.grad_year || ''} onChange={set('grad_year')} placeholder="2026" min="2024" max="2030" />
              </Field>
              <Field label="Position">
                <select className={inputCls} style={inputStyle} value={form.position || ''} onChange={set('position')}>
                  <option value="">Select position...</option>
                  {POSITIONS.map(p => <option key={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="City">
                <input className={inputCls} style={inputStyle} value={form.city || ''} onChange={set('city')} placeholder="Chula Vista" />
              </Field>
              <Field label="State">
                <input className={inputCls} style={inputStyle} value={form.state || ''} onChange={set('state')} placeholder="CA" maxLength={2} />
              </Field>
            </div>
          </div>

          {/* Academic Info */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#c9a84c' }}>Academic Info</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="GPA (unweighted)">
                <input type="number" step="0.01" min="0" max="4.0" className={inputCls} style={inputStyle} value={form.gpa || ''} onChange={set('gpa')} placeholder="3.50" />
              </Field>
              <Field label="ACT Score">
                <input type="number" min="1" max="36" className={inputCls} style={inputStyle} value={form.act_score || ''} onChange={set('act_score')} placeholder="21" />
              </Field>
              <Field label="SAT Score">
                <input type="number" min="400" max="1600" className={inputCls} style={inputStyle} value={form.sat_score || ''} onChange={set('sat_score')} placeholder="1060" />
              </Field>
              <Field label="Core Courses Completed">
                <input type="number" min="0" max="16" className={inputCls} style={inputStyle} value={form.core_courses_completed || ''} onChange={set('core_courses_completed')} placeholder="8" />
              </Field>
              <Field label="Class Rank">
                <input type="number" min="1" className={inputCls} style={inputStyle} value={form.class_rank || ''} onChange={set('class_rank')} placeholder="45" />
              </Field>
              <Field label="Class Size">
                <input type="number" min="1" className={inputCls} style={inputStyle} value={form.class_size || ''} onChange={set('class_size')} placeholder="350" />
              </Field>
            </div>

            {/* Eligibility indicator */}
            {eligibility && (
              <div className="mt-4 p-4 rounded-xl" style={{ background: 'rgba(26,39,68,0.6)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="flex items-center gap-2 mb-2">
                  {eligibility.eligible
                    ? <CheckCircle2 size={16} className="text-green-400" />
                    : <XCircle size={16} className="text-red-400" />}
                  <span className={`text-sm font-semibold ${eligibility.eligible ? 'text-green-400' : 'text-red-400'}`}>
                    NAIA Eligibility: {eligibility.eligible ? 'Eligible' : 'Not Currently Eligible'} ({eligibility.bucketsMet}/3 criteria)
                  </span>
                </div>
                {eligibility.academicExemption && (
                  <div className="flex items-center gap-1.5 mb-2">
                    <AlertCircle size={13} style={{ color: '#c9a84c' }} />
                    <span className="text-xs" style={{ color: '#c9a84c' }}>Academic Exemption Qualified!</span>
                  </div>
                )}
                <p className="text-xs text-slate-400">Scholarship outlook: {eligibility.scholarshipRange}</p>
              </div>
            )}
          </div>

          {/* Physical Measurements */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#c9a84c' }}>Physical Measurements</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Height (ft)">
                  <input type="number" min="4" max="7" className={inputCls} style={inputStyle} value={form.height_ft || ''} onChange={set('height_ft')} placeholder="6" />
                </Field>
                <Field label="(in)">
                  <input type="number" min="0" max="11" className={inputCls} style={inputStyle} value={form.height_in || ''} onChange={set('height_in')} placeholder="2" />
                </Field>
              </div>
              <Field label="Weight (lbs)">
                <input type="number" min="100" max="400" className={inputCls} style={inputStyle} value={form.weight || ''} onChange={set('weight')} placeholder="185" />
              </Field>
              <Field label="40-Yard Dash (s)">
                <input type="number" step="0.01" min="3.5" max="7" className={inputCls} style={inputStyle} value={form.forty_yard || ''} onChange={set('forty_yard')} placeholder="4.65" />
              </Field>
              <Field label="Shuttle (s)">
                <input type="number" step="0.01" min="3" max="6" className={inputCls} style={inputStyle} value={form.shuttle || ''} onChange={set('shuttle')} placeholder="4.25" />
              </Field>
              <Field label="Bench Press 225 (reps)">
                <input type="number" min="0" max="50" className={inputCls} style={inputStyle} value={form.bench_press || ''} onChange={set('bench_press')} placeholder="12" />
              </Field>
              <Field label="Vertical Jump (in)">
                <input type="number" min="10" max="50" className={inputCls} style={inputStyle} value={form.vertical || ''} onChange={set('vertical')} placeholder="34" />
              </Field>
              <Field label="Broad Jump (in)">
                <input type="number" min="60" max="140" className={inputCls} style={inputStyle} value={form.broad_jump || ''} onChange={set('broad_jump')} placeholder="108" />
              </Field>
            </div>
          </div>

          {/* Social Media & Recruiting Links */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#c9a84c' }}>Social Media & Recruiting</h3>
            <div className="grid sm:grid-cols-1 gap-4 mb-4">
              <Field label="X (Twitter)">
                <div className="flex items-center gap-2">
                  <Twitter size={16} className="text-slate-500 shrink-0" />
                  <input className={inputCls} style={inputStyle} value={form.twitter_url || ''} onChange={set('twitter_url')} placeholder="https://x.com/yourhandle" />
                </div>
              </Field>
              <Field label="Instagram">
                <div className="flex items-center gap-2">
                  <Instagram size={16} className="text-slate-500 shrink-0" />
                  <input className={inputCls} style={inputStyle} value={form.instagram_url || ''} onChange={set('instagram_url')} placeholder="https://instagram.com/yourhandle" />
                </div>
              </Field>
              <Field label="Hudl Profile">
                <div className="flex items-center gap-2">
                  <Video size={16} className="text-slate-500 shrink-0" />
                  <input className={inputCls} style={inputStyle} value={form.hudl_url || ''} onChange={set('hudl_url')} placeholder="https://hudl.com/profile/..." />
                </div>
              </Field>
            </div>
          </div>

          {/* Highlight Film */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#c9a84c' }}>Highlight Film Links</h3>
            {(form.highlight_urls || []).map((url, i) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <span className="flex-1 text-sm text-blue-400 truncate">{url}</span>
                <button type="button" onClick={() => removeUrl(i)} className="text-slate-600 hover:text-red-400">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                value={newUrl}
                onChange={e => setNewUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addUrl())}
                placeholder="https://hudl.com/... or YouTube URL"
                className={`flex-1 ${inputCls}`}
                style={inputStyle}
              />
              <button type="button" onClick={addUrl} className="px-3 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#1a2744', border: '1px solid rgba(201,168,76,0.3)' }}>
                <Plus size={16} style={{ color: '#c9a84c' }} />
              </button>
            </div>
          </div>

          {/* Save */}
          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-lg text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: 'linear-gradient(135deg, #1a2744, #c9a84c)' }}
          >
            {saving ? '⏳ Saving...' : saved ? '✅ Saved!' : <><Save size={16} /> Save Profile</>}
          </button>
        </form>
      </div>
    </div>
  );
}
