import { useState } from 'react';
import API from '../lib/api.js';
import { setAuth } from '../lib/auth.js';
import { UserPlus } from 'lucide-react';

const POSITIONS = ['QB', 'RB', 'WR', 'TE', 'OL', 'OT', 'G', 'C', 'DE', 'DT', 'DL', 'LB', 'ILB', 'OLB', 'CB', 'S', 'FS', 'SS', 'DB', 'K', 'P', 'ATH'];

export default function Register({ onLogin, onGoLogin }) {
  const [form, setForm] = useState({
    name: '', email: '', password: '', position: '', grad_year: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await API.post('/api/auth/register', {
        ...form,
        grad_year: parseInt(form.grad_year) || 0
      });
      setAuth(res.data.token, res.data.user);
      onLogin(res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#0d1b2e' }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🏈</div>
          <h1 className="text-2xl font-bold text-white mb-1">Join the Crusaders Hub</h1>
          <p className="text-sm" style={{ color: '#c9a84c' }}>Mater Dei Catholic — Team Recruiting Hub</p>
        </div>

        <div className="rounded-2xl p-8" style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.2)' }}>
          <h2 className="text-lg font-semibold text-white mb-6">Create Player Account</h2>

          {error && (
            <div className="mb-4 p-3 rounded-lg text-sm text-red-300" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Full Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={set('name')}
                required
                placeholder="First Last"
                className="w-full px-3 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 outline-none"
                style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={set('email')}
                required
                placeholder="your@email.com"
                className="w-full px-3 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 outline-none"
                style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Password *</label>
              <input
                type="password"
                value={form.password}
                onChange={set('password')}
                required
                minLength={6}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 outline-none"
                style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Position</label>
                <select
                  value={form.position}
                  onChange={set('position')}
                  className="w-full px-3 py-2.5 rounded-lg text-sm text-white outline-none"
                  style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}
                >
                  <option value="">Select...</option>
                  {POSITIONS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Grad Year</label>
                <input
                  type="number"
                  value={form.grad_year}
                  onChange={set('grad_year')}
                  placeholder="2026"
                  min="2024"
                  max="2030"
                  className="w-full px-3 py-2.5 rounded-lg text-sm text-white placeholder-slate-500 outline-none"
                  style={{ background: '#0d1b2e', border: '1px solid rgba(255,255,255,0.1)' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-50 mt-2"
              style={{ background: 'linear-gradient(135deg, #1a2744, #c9a84c)' }}
            >
              {loading ? <span className="animate-spin">⏳</span> : (
                <><UserPlus size={16} /> Create Account</>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <p className="text-sm text-slate-400">
              Already have an account?{' '}
              <button onClick={onGoLogin} className="font-medium hover:underline" style={{ color: '#c9a84c' }}>
                Sign in
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
