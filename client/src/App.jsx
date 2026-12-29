import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Award, BarChart3, BookOpen,
  Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3, Code2, Flame,
  History, LayoutDashboard, LoaderCircle, LogOut, Menu, MessageSquareText, Plus,
  Sparkles, Target, Trophy, UserRound, X,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { api } from './api';
import { auth, isFirebaseConfigured } from './firebase';

const levels = { entry: 'Entry level', mid: 'Mid level', senior: 'Senior' };
const categoryLabels = { technical: 'Technical', hr: 'People & HR' };
const demoSessionKey = 'interviewx-demo-session';
const demoModeAvailable = import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE !== 'false';

function getDemoUser(sessionId) {
  return { uid: `demo-${sessionId}`, displayName: 'Demo Candidate', email: 'demo@interviewx.local', isDemo: true };
}

function formatDate(value) {
  if (!value) return 'Just now';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function getInitials(user) {
  const name = user?.displayName || user?.email || 'You';
  return name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
}

function AuthScreen({ onError, onDemo }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    onError('');
    try {
      if (mode === 'signup') await createUserWithEmailAndPassword(auth, email.trim(), password);
      else await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      const messages = {
        'auth/invalid-email': 'Enter a valid email address.',
        'auth/invalid-credential': 'That email and password combination was not recognized.',
        'auth/email-already-in-use': 'An account already exists for this email.',
        'auth/weak-password': 'Choose a password with at least 6 characters.',
        'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
      };
      onError(messages[error.code] || 'Unable to authenticate. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-orb orb-one" /><div className="auth-orb orb-two" />
      <a className="brand auth-brand" href="/" aria-label="InterviewX home"><span className="brand-mark"><Sparkles size={17} /></span>interview<span className="brand-accent">x</span></a>
      <section className="auth-layout">
        <div className="auth-copy">
          <div className="eyebrow"><span className="live-dot" /> YOUR NEXT CHAPTER STARTS HERE</div>
          <h1>Show up ready.<br /><span>Stand out.</span></h1>
          <p>Practice with a coach that knows the questions, understands your answers, and helps you get better every time.</p>
          <div className="auth-proof">
            <div className="avatar-stack"><span>J</span><span>M</span><span>A</span><span>K</span></div>
            <div><div className="proof-stars">★★★★★</div><small>Loved by ambitious candidates</small></div>
          </div>
          <div className="auth-note"><Sparkles size={15} /> Personal feedback, powered by AI. Progress that feels like yours.</div>
        </div>
        <div className="auth-card">
          <div className="auth-card-head"><div className="mini-icon"><Target size={18} /></div><div><h2>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2><p>{mode === 'signin' ? 'Your next great answer starts here.' : 'Start building interview confidence.'}</p></div></div>
          <div className="auth-tabs"><button className={mode === 'signin' ? 'active' : ''} onClick={() => setMode('signin')}>Sign in</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create account</button></div>
          <form onSubmit={submit} className="auth-form">
            <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label>Password<input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} placeholder="At least 6 characters" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required /></label>
            <button className="button button-primary auth-submit" type="submit" disabled={busy || !isFirebaseConfigured}>{busy ? <LoaderCircle className="spin" size={17} /> : null}{mode === 'signin' ? 'Sign in' : 'Create account'}<ArrowRight size={17} /></button>
          </form>
          {demoModeAvailable && <div className="demo-access"><div className="demo-divider"><span>OR EXPLORE FIRST</span></div><button className="demo-access-button" type="button" onClick={onDemo}><span className="demo-access-icon"><Sparkles size={16} /></span><span><strong>Skip login · Try demo mode</strong><small>Explore the dashboard with sample sessions</small></span><ArrowRight size={16} /></button></div>}
          {!isFirebaseConfigured && <div className="setup-callout"><CircleHelp size={17} /><span><strong>Firebase setup needed</strong><br />Add the VITE_FIREBASE_* values from your Firebase web app to the root <code>.env</code>, then restart the dev server.</span></div>}
          <div className="auth-privacy"><span><Check size={13} /> Private by design</span><span><Check size={13} /> Your own pace</span></div>
        </div>
      </section>
      <footer className="auth-footer"><span>© {new Date().getFullYear()} InterviewX</span><span>Made for your next big thing <Sparkles size={13} /></span></footer>
    </main>
  );
}

function Sidebar({ page, setPage, user, onSignOut, mobileOpen, setMobileOpen }) {
  const nav = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'create', label: 'New practice', icon: Plus },
    { id: 'history', label: 'Interview history', icon: History },
  ];
  return (
    <>
      {mobileOpen && <button className="mobile-backdrop" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top"><a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('dashboard'); }}><span className="brand-mark"><Sparkles size={16} /></span>interview<span className="brand-accent">x</span></a><button className="icon-button close-nav" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={19} /></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav">{nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setPage(id); setMobileOpen(false); }} className={`nav-link ${page === id ? 'selected' : ''}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{id === 'create' && <span className="nav-shortcut">↗</span>}</button>)}</nav>
        <div className="sidebar-tip"><div className="tip-icon"><Sparkles size={15} /></div><strong>Small steps, big energy.</strong><p>One thoughtful practice at a time gets you closer to your next yes.</p><div className="tip-progress"><span /></div></div>
        <div className="sidebar-bottom">
          <div className="profile-row"><div className="user-avatar">{getInitials(user)}</div><div className="profile-info"><strong>{user?.displayName || user?.email?.split('@')[0] || 'Your account'}</strong><span>{user?.isDemo ? 'Demo workspace' : 'Free plan'}</span></div><button className="icon-button logout-button" onClick={onSignOut} title={user?.isDemo ? 'Exit demo' : 'Sign out'} aria-label={user?.isDemo ? 'Exit demo' : 'Sign out'}><LogOut size={16} /></button></div>
        </div>
      </aside>
    </>
  );
}

function Header({ page, setMobileOpen, user }) {
  const titles = { dashboard: ['Your space', 'Overview'], create: ['Practice room', 'New interview'], history: ['Your progress', 'Interview history'], practice: ['Practice room', 'Interview in progress'] };
  const [kicker, title] = titles[page] || titles.dashboard;
  return <header className="topbar"><button className="icon-button menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={21} /></button><div className="breadcrumb"><span>{kicker}</span><ChevronRight size={14} /><strong>{title}</strong></div><div className="topbar-right">{user?.isDemo && <span className="demo-pill"><Sparkles size={12} /> DEMO MODE</span>}<span className="header-greeting">Hey, {user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'there'}</span><div className="user-avatar small-avatar">{getInitials(user)}</div></div></header>;
}

function EmptyState({ icon: Icon = BookOpen, title, description, action, onAction }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={22} /></div><h3>{title}</h3><p>{description}</p>{action && <button className="button button-primary" onClick={onAction}><Plus size={16} />{action}</button>}</div>;
}

function Dashboard({ user, interviews, loading, onStart, onOpen, onHistory }) {
  const completedAnswers = interviews.reduce((total, item) => total + Object.keys(item.answers || {}).length, 0);
  const average = interviews.filter((item) => item.averageScore != null);
  const averageScore = average.length ? Math.round(average.reduce((sum, item) => sum + item.averageScore, 0) / average.length) : null;
  const recent = interviews.slice(0, 3);
  return (
    <div className="page-content dashboard-page">
      <section className="welcome-row"><div><div className="eyebrow"><span className="live-dot" /> YOUR PERSONAL INTERVIEW STUDIO</div><h1>Ready when <span>you are.</span></h1><p>A little practice today can make a big difference tomorrow.</p></div><button className="button button-primary start-button" onClick={onStart}><Sparkles size={17} /> Start an interview <ArrowRight size={16} /></button></section>
      {user?.isDemo && <div className="demo-notice"><Sparkles size={15} /><span><strong>Demo mode is on.</strong> Sample questions and coaching are used; nothing is sent to Firebase or Gemini. Demo data resets when the API restarts.</span></div>}
      <section className="hero-panel"><div className="hero-glow" /><div className="hero-copy"><div className="hero-tag"><Sparkles size={13} /> YOUR NEXT OPPORTUNITY IS WAITING</div><h2>Make your next<br />answer your <em>best one.</em></h2><p>Practice out loud, get honest feedback, and walk into every conversation with confidence.</p><button className="button button-light" onClick={onStart}>Let’s practice <ArrowRight size={16} /></button></div><div className="hero-visual"><div className="visual-ring ring-a" /><div className="visual-ring ring-b" /><div className="visual-orbit orbit-a" /><div className="visual-orbit orbit-b" /><div className="visual-core"><Sparkles size={30} /></div><div className="float-chip chip-score"><div className="chip-check"><Check size={13} /></div><span>Clarity</span><b>+18%</b><ArrowUpRight size={13} /></div><div className="float-chip chip-feedback"><MessageSquareText size={14} /><span>Thoughtful<br />feedback</span><span className="chip-pulse" /></div><div className="float-chip chip-target"><Target size={14} /><span>Getting<br />stronger</span></div></div><div className="hero-footnote"><span><span className="tiny-spark">✦</span> One question at a time</span><span><span className="tiny-spark">✦</span> Feedback made for you</span></div></section>
      <section className="stats-grid">
        <div className="stat-card"><div className="stat-icon purple"><MessageSquareText size={18} /></div><div><span>Practice sessions</span><strong>{loading ? '—' : interviews.length}</strong><small>Every rep counts</small></div><div className="stat-decor"><BarChart3 size={27} /></div></div>
        <div className="stat-card"><div className="stat-icon blue"><Target size={18} /></div><div><span>Questions answered</span><strong>{loading ? '—' : completedAnswers}</strong><small>Building your confidence</small></div><div className="stat-decor"><ArrowUpRight size={24} /></div></div>
        <div className="stat-card"><div className="stat-icon amber"><Award size={18} /></div><div><span>Average score</span><strong>{loading ? '—' : averageScore == null ? '—' : `${averageScore}%`}</strong><small>{averageScore == null ? 'Your first score is waiting' : 'Across scored sessions'}</small></div><div className="stat-decor"><Trophy size={25} /></div></div>
      </section>
      <section className="section-heading"><div><span className="eyebrow muted-eyebrow">KEEP YOUR MOMENTUM</span><h2>Pick up where you left off</h2></div><button className="text-button" onClick={onHistory}>All sessions <ArrowRight size={15} /></button></section>
      {loading ? <div className="loading-panel"><LoaderCircle className="spin" size={21} /><span>Loading your practice history...</span></div> : recent.length ? <div className="session-list">{recent.map((item) => <SessionCard key={item.id} interview={item} onClick={() => onOpen(item.id)} />)}</div> : <EmptyState title="Your story starts with one question." description="Create a practice session and get your first personalized questions." action="Start your first session" onAction={onStart} />}
      <section className="nudge-panel"><div className="nudge-icon"><Flame size={18} /></div><div><strong>Consistency beats perfection.</strong><p>Even five minutes of practice helps you feel more prepared.</p></div><button className="button button-quiet" onClick={onStart}>Do a quick round <ArrowRight size={15} /></button></section>
    </div>
  );
}

function SessionCard({ interview, onClick }) {
  const answered = Object.keys(interview.answers || {}).length;
  return <button className="session-card" onClick={onClick}><div className={`session-icon ${interview.category}`} >{interview.category === 'technical' ? <Code2 size={18} /> : <UserRound size={18} />}</div><div className="session-main"><strong>{interview.role}</strong><span>{categoryLabels[interview.category]} <i /> {levels[interview.level]} <i /> {formatDate(interview.updatedAt || interview.createdAt)}</span></div><div className="session-progress"><span>{answered}/{interview.questions?.length || 0} answered</span><div className="progress-track"><span style={{ width: `${interview.questions?.length ? Math.min(100, (answered / interview.questions.length) * 100) : 0}%` }} /></div></div>{interview.averageScore != null && <div className="score-pill">{interview.averageScore}%</div>}<ChevronRight className="session-chevron" size={17} /></button>;
}

function CreateInterview({ onCreate, onBack, busy, isDemo }) {
  const [category, setCategory] = useState('technical');
  const [role, setRole] = useState('');
  const [level, setLevel] = useState('mid');
  const [count, setCount] = useState(5);
  const canCreate = role.trim().length >= 2 && !busy;
  function submit(event) {
    event.preventDefault();
    if (canCreate) onCreate({ category, role: role.trim(), level, count });
  }
  return <div className="page-content create-page"><button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Your workspace</button><div className="create-heading"><div className="create-heading-icon"><Sparkles size={20} /></div><div><span className="eyebrow muted-eyebrow">A LITTLE PRACTICE GOES A LONG WAY</span><h1>Build your practice</h1><p>We’ll create questions around the role you’re going after.</p></div></div>
    <form className="create-card" onSubmit={submit}>
      <div className="form-section"><div className="form-section-title"><span className="step-number">01</span><div><h2>What kind of interview?</h2><p>Choose the conversation you want to get ready for.</p></div></div><div className="category-options"><button type="button" className={`category-option ${category === 'technical' ? 'chosen' : ''}`} onClick={() => setCategory('technical')}><span className="category-icon code"><Code2 size={20} /></span><span><strong>Technical</strong><small>Role-specific & problem solving</small></span><span className="radio-dot">{category === 'technical' && <span />}</span></button><button type="button" className={`category-option ${category === 'hr' ? 'chosen' : ''}`} onClick={() => setCategory('hr')}><span className="category-icon people"><UserRound size={20} /></span><span><strong>People & HR</strong><small>Behavioral & culture fit</small></span><span className="radio-dot">{category === 'hr' && <span />}</span></button></div></div>
      <div className="form-divider" />
      <div className="form-section"><div className="form-section-title"><span className="step-number">02</span><div><h2>Tell us about the role</h2><p>A job title is all we need to make it feel relevant.</p></div></div><label className="field-label">Role or job title<input className="text-input" value={role} onChange={(event) => setRole(event.target.value)} placeholder="e.g. Product Designer, Backend Engineer" maxLength={100} required minLength={2} /><small className="field-hint">Be as specific as you like.</small></label><div className="field-row"><label className="field-label">Experience level<select className="text-input select-input" value={level} onChange={(event) => setLevel(event.target.value)}><option value="entry">Entry level</option><option value="mid">Mid level</option><option value="senior">Senior</option></select></label><label className="field-label">Number of questions<select className="text-input select-input" value={count} onChange={(event) => setCount(Number(event.target.value))}><option value={3}>3 questions · quick</option><option value={5}>5 questions · balanced</option><option value={8}>8 questions · deep dive</option></select></label></div></div>
      <div className="create-card-footer"><span><Clock3 size={15} /> About {count * 2}–{count * 4} minutes</span><button className="button button-primary" type="submit" disabled={!canCreate}>{busy ? <><LoaderCircle className="spin" size={17} /> Creating your questions...</> : <><Sparkles size={16} /> Generate my questions <ArrowRight size={16} /></>}</button></div>
    </form><div className="create-reassurance"><CheckCircle2 size={16} /> {isDemo ? 'Demo sessions are temporary and reset when the API restarts.' : 'Your practice sessions are private and saved to your account.'}</div></div>;
}

function Practice({ interview, onAnswer, onBack, busy }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const question = interview.questions[index];
  const saved = interview.answers?.[index];
  const answeredCount = Object.keys(interview.answers || {}).length;
  useEffect(() => { setAnswer(saved?.answer || ''); }, [index, interview.id, saved?.answer]);
  function submit(event) {
    event.preventDefault();
    onAnswer(interview.id, index, answer);
  }
  return <div className="page-content practice-page"><button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Back to your workspace</button><div className="practice-topline"><div><span className={`category-tag ${interview.category}`}>{interview.category === 'technical' ? <Code2 size={13} /> : <UserRound size={13} />}{categoryLabels[interview.category]}</span><h1>{interview.role}</h1><p>{levels[interview.level]} interview · A space to think out loud.</p></div><div className="practice-count"><span>PROGRESS</span><strong>{answeredCount}<small> / {interview.questions.length}</small></strong></div></div>
    <div className="question-progress">{interview.questions.map((_, questionIndex) => <button key={questionIndex} className={`${questionIndex === index ? 'current' : ''} ${interview.answers?.[questionIndex] ? 'done' : ''}`} onClick={() => setIndex(questionIndex)} aria-label={`Go to question ${questionIndex + 1}`}><span>{interview.answers?.[questionIndex] ? <Check size={12} /> : questionIndex + 1}</span></button>)}</div>
    <section className="question-card"><div className="question-card-top"><span>QUESTION {String(index + 1).padStart(2, '0')} <i /> {interview.questions.length} TOTAL</span><span className="question-spark"><Sparkles size={14} /> TAKE A BREATH</span></div><h2>{question}</h2><div className="answer-guidance"><span className="guidance-icon"><MessageSquareText size={16} /></span><span>There’s no perfect answer. Share how you actually think about it.</span></div><form onSubmit={submit}><label className="sr-only" htmlFor="candidate-answer">Your answer</label><textarea id="candidate-answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Take your time. You can jot down your thoughts, or write your answer as if you were speaking..." maxLength={5000} minLength={10} required /><div className="answer-footer"><span>{answer.length}/5000 characters</span><button className="button button-primary" type="submit" disabled={busy || answer.trim().length < 10}>{busy ? <><LoaderCircle className="spin" size={16} /> Thinking about your answer...</> : saved ? <>Get updated feedback <ArrowRight size={15} /></> : <>Get feedback <ArrowRight size={15} /></>}</button></div></form></section>
    {saved && <Evaluation evaluation={saved.evaluation} />}
    <div className="question-nav"><button className="button button-quiet" onClick={() => setIndex(Math.max(0, index - 1))} disabled={index === 0}><ArrowLeft size={15} /> Previous</button><span>Question {index + 1} of {interview.questions.length}</span><button className="button button-quiet" onClick={() => setIndex(Math.min(interview.questions.length - 1, index + 1))} disabled={index === interview.questions.length - 1}>Next question <ArrowRight size={15} /></button></div>
  </div>;
}

function Evaluation({ evaluation }) {
  if (!evaluation) return null;
  return <section className="evaluation-card"><div className="evaluation-heading"><div className="evaluation-mark"><Sparkles size={17} /></div><div><span className="eyebrow muted-eyebrow">YOUR COACH’S NOTES</span><h2>There’s a lot to feel good about.</h2></div><div className="evaluation-score"><strong>{evaluation.score}</strong><span>/ 100</span></div></div><p className="evaluation-summary">{evaluation.summary}</p><div className="evaluation-columns"><div><h3><CheckCircle2 size={15} /> What worked</h3>{evaluation.strengths.map((item) => <p key={item}>{item}</p>)}</div><div><h3><ArrowUpRight size={15} /> Try next time</h3>{evaluation.improvements.map((item) => <p key={item}>{item}</p>)}</div></div><details className="sample-answer"><summary>See an example answer <ChevronDown size={15} /></summary><p>{evaluation.sampleAnswer}</p></details></section>;
}

function HistoryPage({ interviews, loading, onOpen, onStart }) {
  const [filter, setFilter] = useState('all');
  const filtered = useMemo(() => filter === 'all' ? interviews : interviews.filter((item) => item.category === filter), [filter, interviews]);
  return <div className="page-content history-page"><div className="history-heading"><div><span className="eyebrow muted-eyebrow">EVERY REP IS REAL PROGRESS</span><h1>Your interview history</h1><p>Look how far you’ve come. Pick up any session whenever you’re ready.</p></div><button className="button button-primary" onClick={onStart}><Plus size={16} /> New practice</button></div><div className="history-filters"><span>{interviews.length} {interviews.length === 1 ? 'session' : 'sessions'}</span><div><button onClick={() => setFilter('all')} className={filter === 'all' ? 'active' : ''}>All</button><button onClick={() => setFilter('technical')} className={filter === 'technical' ? 'active' : ''}><Code2 size={14} /> Technical</button><button onClick={() => setFilter('hr')} className={filter === 'hr' ? 'active' : ''}><UserRound size={14} /> People & HR</button></div></div>{loading ? <div className="loading-panel"><LoaderCircle className="spin" size={21} /><span>Loading your practice history...</span></div> : filtered.length ? <div className="history-list">{filtered.map((item) => <SessionCard key={item.id} interview={item} onClick={() => onOpen(item.id)} />)}</div> : <EmptyState title={filter === 'all' ? 'No sessions yet.' : `No ${categoryLabels[filter].toLowerCase()} sessions yet.`} description="Your practice sessions will show up here, ready when you are." action="Create a practice session" onAction={onStart} />}</div>;
}

export default function App() {
  const [user, setUser] = useState(() => {
    const sessionId = typeof window === 'undefined' ? null : window.sessionStorage.getItem(demoSessionKey);
    return sessionId ? getDemoUser(sessionId) : undefined;
  });
  const [page, setPage] = useState('dashboard');
  const [interviews, setInterviews] = useState([]);
  const [activeInterview, setActiveInterview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth) {
      if (!window.sessionStorage.getItem(demoSessionKey)) setUser(null);
      return undefined;
    }
    return onAuthStateChanged(auth, (firebaseUser) => {
      if (!window.sessionStorage.getItem(demoSessionKey)) setUser(firebaseUser);
    });
  }, []);

  useEffect(() => {
    if (!user) { setInterviews([]); return; }
    let active = true;
    setLoading(true);
    api('/interviews').then(({ interviews: items }) => { if (active) setInterviews(items); })
      .catch((reason) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user]);

  async function createInterview(input) {
    setBusy(true); setError('');
    try {
      const { interview } = await api('/interviews', { method: 'POST', body: JSON.stringify(input) });
      setActiveInterview(interview);
      setInterviews((current) => [interview, ...current]);
      setPage('practice');
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  async function openInterview(id) {
    setBusy(true); setError('');
    try {
      const { interview } = await api(`/interviews/${encodeURIComponent(id)}`);
      setActiveInterview(interview); setPage('practice');
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  async function submitAnswer(id, questionIndex, answer) {
    setBusy(true); setError('');
    try {
      const { interview } = await api(`/interviews/${encodeURIComponent(id)}/answers`, {
        method: 'POST', body: JSON.stringify({ questionIndex, answer }),
      });
      setActiveInterview(interview);
      setInterviews((current) => [interview, ...current.filter((item) => item.id !== interview.id)]);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  async function handleSignOut() {
    try {
      if (user?.isDemo) {
        window.sessionStorage.removeItem(demoSessionKey);
        setUser(auth?.currentUser || null);
      } else {
        await signOut(auth);
        setUser(null);
      }
      setPage('dashboard');
      setActiveInterview(null);
    }
    catch { setError('Unable to sign out. Please try again.'); }
  }

  function handleDemo() {
    const sessionId = window.crypto.randomUUID();
    window.sessionStorage.setItem(demoSessionKey, sessionId);
    setError('');
    setUser(getDemoUser(sessionId));
    setPage('dashboard');
  }

  if (user === undefined) return <div className="app-loading"><LoaderCircle className="spin" size={24} /><span>Getting your space ready...</span></div>;
  if (!user) return <><AuthScreen onError={setError} onDemo={handleDemo} />{error && <div className="toast auth-toast"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}</>;

  return <div className="app-shell"><Sidebar page={page} setPage={setPage} user={user} onSignOut={handleSignOut} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} /><main className="main-area"><Header page={page} setMobileOpen={setMobileOpen} user={user} />{error && <div className="toast"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}{busy && page !== 'create' && page !== 'practice' ? <div className="route-loading"><LoaderCircle className="spin" size={20} />Loading session...</div> : page === 'dashboard' ? <Dashboard user={user} interviews={interviews} loading={loading} onStart={() => setPage('create')} onOpen={openInterview} onHistory={() => setPage('history')} /> : page === 'create' ? <CreateInterview onCreate={createInterview} onBack={() => setPage('dashboard')} busy={busy} isDemo={user.isDemo} /> : page === 'practice' && activeInterview ? <Practice interview={activeInterview} onAnswer={submitAnswer} onBack={() => setPage('dashboard')} busy={busy} /> : page === 'history' ? <HistoryPage interviews={interviews} loading={loading} onOpen={openInterview} onStart={() => setPage('create')} /> : <EmptyState icon={CircleHelp} title="Session not found." description="This practice session may have been removed." action="Back to overview" onAction={() => setPage('dashboard')} />}</main></div>;
}
