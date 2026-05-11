import { useState, useEffect } from 'react';
import {
  LayoutDashboard, User, GraduationCap, Columns3, Calculator,
  CheckSquare, Phone, Brain, Users, BarChart2, MoreHorizontal, X, LogOut
} from 'lucide-react';

import { getUser, getToken, clearAuth } from './lib/auth.js';
import { connectSocket, disconnectSocket } from './lib/socket.js';

import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';

// Player pages
import Dashboard from './pages/Dashboard.jsx';
import Profile from './pages/Profile.jsx';
import Schools from './pages/Schools.jsx';
import Comparison from './pages/Comparison.jsx';
import ScholarshipCalc from './pages/ScholarshipCalc.jsx';
import Checklist from './pages/Checklist.jsx';
import Contacts from './pages/Contacts.jsx';
import Assessment from './pages/Assessment.jsx';

// Coach pages
import CoachDashboard from './pages/CoachDashboard.jsx';
import CoachPlayerDetail from './pages/CoachPlayerDetail.jsx';
import CoachTeamStats from './pages/CoachTeamStats.jsx';

// ==============================
// PLAYER TABS
// ==============================
const PLAYER_TABS = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Profile', icon: User },
  { label: 'Schools', icon: GraduationCap },
  { label: 'Compare', icon: Columns3 },
  { label: 'Calculator', icon: Calculator },
  { label: 'Checklist', icon: CheckSquare },
  { label: 'Contacts', icon: Phone },
  { label: 'Assessment', icon: Brain },
];
const PLAYER_PRIMARY = [0, 1, 2, 7];
const PLAYER_MORE = [3, 4, 5, 6];

// ==============================
// COACH TABS
// ==============================
const COACH_TABS = [
  { label: 'Team', icon: Users },
  { label: 'Stats', icon: BarChart2 },
];

// ==============================
// TOP NAV (desktop)
// ==============================
function TopBar({ tabs, activeTab, onTab, user, onLogout }) {
  return (
    <nav
      className="hidden sm:flex fixed top-0 left-0 right-0 z-50 items-center gap-1 px-4 h-14"
      style={{ background: 'rgba(13,27,46,0.97)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(201,168,76,0.2)' }}
    >
      <span className="text-white font-bold text-sm mr-4 select-none whitespace-nowrap" style={{ color: '#c9a84c' }}>
        🏈 Mater Dei Catholic — Recruiting Hub
      </span>
      <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-none flex-1">
        {tabs.map(({ label, icon: Icon }, i) => (
          <button
            key={i}
            onClick={() => onTab(i)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap"
            style={{
              background: activeTab === i ? 'rgba(201,168,76,0.15)' : 'transparent',
              color: activeTab === i ? '#c9a84c' : '#94a3b8',
            }}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 ml-2 flex-shrink-0">
        <div className="text-right hidden lg:block">
          <p className="text-xs text-white font-medium leading-none">{user.name}</p>
          <p className="text-xs mt-0.5" style={{ color: user.role === 'coach' ? '#c9a84c' : '#64748b' }}>
            {user.role === 'coach' ? '👨‍💼 Coach' : '🏈 Player'}
          </p>
        </div>
        <button onClick={onLogout} className="p-2 rounded-lg text-slate-500 hover:text-red-400 transition-colors">
          <LogOut size={16} />
        </button>
      </div>
    </nav>
  );
}

// ==============================
// BOTTOM NAV (mobile)
// ==============================
function BottomBar({ tabs, activeTab, onTab, primaryTabs, moreTabs }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = moreTabs.includes(activeTab);

  const handleSelect = (i) => { onTab(i); setMoreOpen(false); };

  return (
    <>
      {moreOpen && (
        <div className="sm:hidden fixed inset-0 z-40" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-black/60" />
          <div
            className="absolute bottom-[72px] left-3 right-3 rounded-2xl overflow-hidden"
            style={{ background: '#131f35', border: '1px solid rgba(201,168,76,0.2)' }}
            onClick={e => e.stopPropagation()}
          >
            <div className="p-2 flex items-center justify-between px-4 pt-3">
              <span className="text-xs text-slate-500 uppercase tracking-wider">More</span>
              <button onClick={() => setMoreOpen(false)} className="p-1 text-slate-500"><X size={16} /></button>
            </div>
            {moreTabs.map(i => {
              const { label, icon: Icon } = tabs[i];
              return (
                <button key={i} onClick={() => handleSelect(i)}
                  className="w-full flex items-center gap-3 px-4 py-3.5 min-h-[52px] text-sm transition-colors"
                  style={{ color: activeTab === i ? '#c9a84c' : '#cbd5e1', background: activeTab === i ? 'rgba(201,168,76,0.1)' : 'transparent' }}>
                  <Icon size={20} /><span className="font-medium">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-50 flex pb-safe"
        style={{ background: 'rgba(13,27,46,0.97)', backdropFilter: 'blur(12px)', borderTop: '1px solid rgba(201,168,76,0.15)' }}
      >
        {primaryTabs.map(i => {
          const { label, icon: Icon } = tabs[i];
          return (
            <button key={i} onClick={() => handleSelect(i)}
              className="flex flex-col items-center justify-center py-2 flex-1 text-[10px] gap-0.5 transition-colors min-h-[56px]"
              style={{ color: activeTab === i ? '#c9a84c' : '#64748b' }}>
              <Icon size={22} /><span className="leading-none">{label}</span>
            </button>
          );
        })}
        {moreTabs.length > 0 && (
          <button
            onClick={() => setMoreOpen(!moreOpen)}
            className="flex flex-col items-center justify-center py-2 flex-1 text-[10px] gap-0.5 min-h-[56px]"
            style={{ color: isMoreActive || moreOpen ? '#c9a84c' : '#64748b' }}>
            <MoreHorizontal size={22} /><span className="leading-none">More</span>
          </button>
        )}
      </nav>
    </>
  );
}

// ==============================
// MAIN APP
// ==============================
export default function App() {
  const [authView, setAuthView] = useState('login'); // 'login' | 'register'
  const [user, setUser] = useState(() => getUser());
  const [isAuthed, setIsAuthed] = useState(() => !!getToken());
  const [tab, setTab] = useState(0);
  const [viewingPlayerId, setViewingPlayerId] = useState(null);

  useEffect(() => {
    if (isAuthed && user) {
      connectSocket(user.id, user.role);
    }
    return () => { if (!isAuthed) disconnectSocket(); };
  }, [isAuthed, user]);

  const handleLogin = (userData) => {
    setUser(userData);
    setIsAuthed(true);
    setTab(0);
  };

  const handleLogout = () => {
    clearAuth();
    disconnectSocket();
    setUser(null);
    setIsAuthed(false);
    setTab(0);
    setViewingPlayerId(null);
  };

  // Not authenticated
  if (!isAuthed) {
    if (authView === 'register') {
      return <Register onLogin={handleLogin} onGoLogin={() => setAuthView('login')} />;
    }
    return <Login onLogin={handleLogin} onGoRegister={() => setAuthView('register')} />;
  }

  // Coach view
  if (user?.role === 'coach') {
    const tabs = COACH_TABS;

    const renderCoachPage = () => {
      if (viewingPlayerId) {
        return <CoachPlayerDetail playerId={viewingPlayerId} onBack={() => setViewingPlayerId(null)} />;
      }
      switch (tab) {
        case 0: return <CoachDashboard onViewPlayer={(id) => setViewingPlayerId(id)} />;
        case 1: return <CoachTeamStats />;
        default: return <CoachDashboard onViewPlayer={(id) => setViewingPlayerId(id)} />;
      }
    };

    return (
      <div className="min-h-screen" style={{ background: '#0d1b2e' }}>
        <TopBar tabs={tabs} activeTab={tab} onTab={(i) => { setTab(i); setViewingPlayerId(null); }} user={user} onLogout={handleLogout} />
        <BottomBar tabs={tabs} activeTab={tab} onTab={(i) => { setTab(i); setViewingPlayerId(null); }} primaryTabs={[0, 1]} moreTabs={[]} />
        <main className="sm:pt-14 pb-16 sm:pb-6 min-h-screen">
          {renderCoachPage()}
        </main>
      </div>
    );
  }

  // Player view
  const tabs = PLAYER_TABS;

  const renderPlayerPage = () => {
    switch (tab) {
      case 0: return <Dashboard user={user} onNavigate={setTab} />;
      case 1: return <Profile />;
      case 2: return <Schools />;
      case 3: return <Comparison />;
      case 4: return <ScholarshipCalc />;
      case 5: return <Checklist />;
      case 6: return <Contacts />;
      case 7: return <Assessment />;
      default: return <Dashboard user={user} onNavigate={setTab} />;
    }
  };

  return (
    <div className="min-h-screen" style={{ background: '#0d1b2e' }}>
      <TopBar tabs={tabs} activeTab={tab} onTab={setTab} user={user} onLogout={handleLogout} />
      <BottomBar tabs={tabs} activeTab={tab} onTab={setTab} primaryTabs={PLAYER_PRIMARY} moreTabs={PLAYER_MORE} />
      <main className="sm:pt-14 pb-16 sm:pb-6 min-h-screen">
        {renderPlayerPage()}
      </main>
    </div>
  );
}
