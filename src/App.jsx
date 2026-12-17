
import { useEffect, useState } from 'react';
import {
  LayoutDashboard, FileText, Target, Briefcase, BookOpen,
  Route, Settings, Bell, Search, Upload, Sparkles,
  TrendingUp, CheckCircle2, Menu, X, ArrowRight,
  GraduationCap, Zap, Clock, AlertCircle, ExternalLink,
  MessageCircle, Send, Moon, Sun, Eye, EyeOff, LogOut
} from 'lucide-react';
import ResumeMatcher from './ResumeMatcher';
import { supabase } from './supabaseClient';
import './App.css';

function Brand({ compact = false }) {
  return (
    <div className={`brand-lockup ${compact ? 'compact' : ''}`} aria-label="CareerPilot AI">
      <svg className="brand-symbol" viewBox="0 0 48 48" role="img" aria-hidden="true">
        <defs>
          <linearGradient id="brandGradient" x1="5" y1="43" x2="43" y2="5">
            <stop stopColor="#22d3ee" />
            <stop offset=".48" stopColor="#7c3aed" />
            <stop offset="1" stopColor="#172554" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="20" fill="none" stroke="url(#brandGradient)" strokeWidth="3" />
        <path d="M24 8v5M24 35v5M8 24h5M35 24h5" stroke="#22d3ee" strokeWidth="2" strokeLinecap="round" />
        <path d="M29.5 18.5L24.8 24l-4.3-2.8-5 5.1 4.8 4.8 5-5 4.2-2.7 5.5-5.2z" fill="url(#brandGradient)" />
        <path d="M29 18l8-8m0 0v6m0-6h-6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="37" cy="10" r="2" fill="#67e8f9" />
      </svg>
      <div className="brand-name">CareerPilot <span>AI</span></div>
    </div>
  );
}

const RESUME_WEBHOOK_URL = import.meta.env.VITE_RESUME_WEBHOOK_URL?.trim() || '';
const workflowConfigured = Boolean(RESUME_WEBHOOK_URL);

const analysisSections = [
  {
    name: 'Resume Analysis',
    icon: FileText,
    fields: [
      { label: 'Resume score (out of 100)', aliases: ['resume_score', 'score', 'overall_score', 'ats_score', 'resume_rating'] },
      { label: 'Overall evaluation', aliases: ['overall_evaluation', 'overall_assessment', 'resume_evaluation', 'evaluation', 'overall_feedback', 'summary'] },
      { label: 'Candidate profile summary', aliases: ['candidate_profile_summary', 'profile_summary', 'candidate_summary', 'candidate_profile', 'profile'] },
    ],
  },
  {
    name: 'Technical Skills',
    icon: Sparkles,
    fields: [
      { label: 'Technical skills', aliases: ['technical_skills', 'technical', 'hard_skills', 'programming_languages', 'technologies'] },
      { label: 'Soft skills', aliases: ['soft_skills', 'soft', 'interpersonal_skills', 'personal_skills'] },
      { label: 'Skills identified', aliases: ['skills_identified', 'identified_skills', 'extracted_skills', 'skills', 'skill_categories'] },
    ],
  },
  {
    name: 'Missing Skills',
    icon: Target,
    fields: [
      { label: 'Skills to improve', aliases: ['missing_skills', 'skill_gaps', 'skills_to_improve', 'skills_to_develop', 'recommended_skills', 'improvement_skills'] },
    ],
  },
  {
    name: 'Job Recommendations',
    icon: Briefcase,
    fields: [
      { label: 'Suitable roles and why they match', aliases: ['job_recommendations', 'recommended_jobs', 'suitable_roles', 'job_roles', 'career_recommendations', 'recommendations', 'roles'] },
    ],
  },
  {
    name: 'Learning Resources',
    icon: BookOpen,
    fields: [
      { label: 'Learning topics', aliases: ['learning_topics', 'topics_to_learn', 'recommended_topics', 'topics'] },
      { label: 'Courses and resources', aliases: ['learning_resources', 'course_recommendations', 'courses', 'resources', 'resources_by_topic'] },
    ],
  },
  {
    name: 'Career Roadmap',
    icon: Route,
    fields: [
      { label: 'Learning plan and weekly goals', aliases: ['career_roadmap', 'learning_roadmap', 'roadmap', 'weekly_plan', 'weekly_goals', 'learning_plan', 'milestones'] },
    ],
  },
  {
    name: 'Resume Improvements',
    icon: CheckCircle2,
    fields: [
      { label: 'Suggestions and corrections', aliases: ['resume_improvements', 'improvement_suggestions', 'resume_suggestions', 'areas_to_improve', 'resume_feedback', 'improvements', 'suggestions', 'corrections', 'action_items'] },
    ],
  },
];

const wrapperKeys = new Set(['analysis', 'data', 'result', 'output', 'response']);

function normalizeKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizedText(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function findHtmlCard(document, titles) {
  const candidates = Array.isArray(titles) ? titles : [titles];
  return Array.from(document.querySelectorAll('.card, .section')).find(card =>
    candidates.some(title =>
      normalizedText(card.querySelector('.section-title')?.textContent || '')
        .toLowerCase()
        .includes(title),
    ),
  );
}

function cardText(card) {
  if (!card) return null;

  const clone = card.cloneNode(true);
  clone.querySelector('.section-title')?.remove();

  const listItems = Array.from(clone.querySelectorAll('li'))
    .map(item => normalizedText(item.textContent))
    .filter(Boolean);
  if (listItems.length > 0) return listItems;

  const paragraphs = Array.from(clone.querySelectorAll('p'))
    .map(item => normalizedText(item.textContent))
    .filter(Boolean);
  if (paragraphs.length > 0) return paragraphs.join(' ');

  return normalizedText(clone.textContent) || null;
}

function learningResources(card) {
  if (!card) return null;

  const resources = Array.from(card.querySelectorAll('a[href]'))
    .map(link => ({
      label: normalizedText(link.textContent),
      url: link.href,
    }))
    .filter(resource => resource.label && /^https?:\/\//i.test(resource.url));

  return resources.length > 0 ? resources : cardText(card);
}

function parseHtmlAnalysis(value) {
  if (
    typeof DOMParser === 'undefined'
    || !/<(?:html|body|div|section|article)\b/i.test(value)
  ) {
    return value;
  }

  const document = new DOMParser().parseFromString(value, 'text/html');
  const summaryCard = findHtmlCard(document, 'resume summary');
  const profileCard = findHtmlCard(document, 'candidate profile');
  const missingSkillsCard = findHtmlCard(document, 'missing skills');
  const jobsCard = findHtmlCard(document, [
    'potential job roles',
    'suitable job roles',
    'job recommendations',
  ]);
  const learningCard = findHtmlCard(document, 'learning resources');
  const roadmapCard = findHtmlCard(document, 'career roadmap');
  const improvementsCard = findHtmlCard(document, 'resume improvements');
  const adviceCard = findHtmlCard(document, 'final career advice');

  const parsed = {
    overall_evaluation: cardText(summaryCard),
    candidate_profile_summary: cardText(profileCard),
    missing_skills: cardText(missingSkillsCard),
    job_recommendations: cardText(jobsCard),
    learning_resources: learningResources(learningCard),
    career_roadmap: cardText(roadmapCard),
    resume_improvements: cardText(improvementsCard),
  };

  const finalAdvice = cardText(adviceCard);
  if (finalAdvice) {
    parsed.overall_evaluation = parsed.overall_evaluation
      ? `${parsed.overall_evaluation} ${finalAdvice}`
      : finalAdvice;
  }

  return Object.fromEntries(
    Object.entries(parsed).filter(([, item]) => item !== null),
  );
}

function markdownHeadingField(value) {
  const heading = normalizeKey(
    value
      .replace(/[*_`~]/g, '')
      .replace(/^\s*\d+\s*[.)-]\s*/, '')
      .replace(/:$/, '')
      .trim(),
  );

  if (heading.includes('missingskill') || heading.includes('skillgap') || heading.includes('skillstoimprove')) {
    return 'missing_skills';
  }
  if (
    heading.includes('suitablejob')
    || heading.includes('jobrecommend')
    || heading.includes('recommendedjob')
    || heading.includes('jobrole')
    || heading.includes('careerrecommend')
  ) {
    return 'job_recommendations';
  }
  if (heading.includes('resumeimprovement') || heading.includes('improvementsuggestions')) {
    return 'resume_improvements';
  }
  if (
    heading.includes('careerroadmap')
    || heading.includes('learningroadmap')
    || heading.includes('30dayroadmap')
    || heading.includes('weeklyplan')
  ) {
    return 'career_roadmap';
  }
  if (heading.includes('learningresource') || heading.includes('courseresource')) {
    return 'learning_resources';
  }
  if (heading.includes('softskill')) return 'soft_skills';
  if (heading.includes('technicalskill') || heading.includes('identifiedskill')) {
    return 'technical_skills';
  }
  if (heading.includes('candidateprofile') || heading.includes('profilesummary')) {
    return 'candidate_profile_summary';
  }
  if (heading.includes('resumescore') || heading.includes('atscore') || heading === 'score') {
    return 'resume_score';
  }
  if (
    heading.includes('summary')
    || heading.includes('evaluation')
    || heading.includes('assessment')
    || heading.includes('resumeanalysis')
  ) {
    return 'overall_evaluation';
  }
  return null;
}

function parseMarkdownContent(lines) {
  const items = [];
  let paragraph = [];
  let hasListItems = false;

  const cleanLine = line => line
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)')
    .replace(/^\s{0,3}#{1,6}\s*/, '')
    .replace(/^\s*(?:[-+*]|\d+[.)])\s+/, '')
    .replace(/[*_`~]/g, '')
    .trim();
  const flushParagraph = () => {
    if (paragraph.length > 0) {
      items.push(paragraph.join(' '));
      paragraph = [];
    }
  };

  for (const line of lines) {
    if (!line.trim()) {
      flushParagraph();
    } else if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushParagraph();
    } else if (/^\s*(?:[-+*]|\d+[.)])\s+/.test(line)) {
      flushParagraph();
      items.push(cleanLine(line));
      hasListItems = true;
    } else {
      paragraph.push(cleanLine(line));
    }
  }
  flushParagraph();

  return items.length === 0 ? null : items.length === 1 && !hasListItems ? items[0] : items;
}

function parseMarkdownAnalysis(value) {
  const result = {};
  let currentField = null;
  let currentLines = [];

  const saveSection = () => {
    if (!currentField) return;
    const parsed = parseMarkdownContent(currentLines);
    if (parsed === null) return;

    if (result[currentField] === undefined) {
      result[currentField] = parsed;
    } else {
      const previous = Array.isArray(result[currentField])
        ? result[currentField]
        : [result[currentField]];
      result[currentField] = previous.concat(Array.isArray(parsed) ? parsed : [parsed]);
    }
  };

  for (const line of value.split(/\r?\n/)) {
    const heading = line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/)
      || line.match(/^\s*\*\*(.+?)\*\*\s*$/);
    const field = heading ? markdownHeadingField(heading[1]) : null;

    if (field) {
      saveSection();
      currentField = field;
      currentLines = [];
    } else if (currentField) {
      currentLines.push(line);
    }
  }
  saveSection();

  return Object.keys(result).length > 0 ? result : value;
}

function parseAnalysisPayload(value, depth = 0) {
  if (depth > 5) return value;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return parseAnalysisPayload(JSON.parse(trimmed), depth + 1);
      } catch {
        return value;
      }
    }
    const htmlResult = parseHtmlAnalysis(value);
    return typeof htmlResult === 'string'
      ? parseMarkdownAnalysis(value)
      : htmlResult;
  }

  if (Array.isArray(value)) {
    return value.map(item => parseAnalysisPayload(item, depth + 1));
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 1 && wrapperKeys.has(normalizeKey(entries[0][0]))) {
      return parseAnalysisPayload(entries[0][1], depth + 1);
    }
    return Object.fromEntries(
      entries.map(([key, item]) => [key, parseAnalysisPayload(item, depth + 1)]),
    );
  }

  return value;
}

function findAnalysisField(value, aliases) {
  const keys = new Set(aliases.map(normalizeKey));

  function search(current, depth = 0) {
    if (depth > 12 || current === null || typeof current !== 'object') return null;

    const entries = Array.isArray(current)
      ? current.map((item, index) => [String(index), item])
      : Object.entries(current);

    for (const [key, item] of entries) {
      if (keys.has(normalizeKey(key))) return { found: true, value: item };
    }
    for (const [, item] of entries) {
      const match = search(item, depth + 1);
      if (match) return match;
    }
    return null;
  }

  return search(value) || { found: false, value: null };
}

function formatFieldLabel(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
}

function ValueView({ value }) {
  if (value === null || value === undefined) return <span>Not provided.</span>;

  if (Array.isArray(value)) {
    if (value.length === 0) return <span>No items returned.</span>;
    return (
      <ul className="analysis-list">
        {value.map((item, index) => (
          <li key={index}><ValueView value={item} /></li>
        ))}
      </ul>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) return <span>No details returned.</span>;
    return (
      <dl className="analysis-object">
        {entries.map(([key, item]) => (
          <div className="analysis-object-field" key={key}>
            <dt>{formatFieldLabel(key)}</dt>
            <dd><ValueView value={item} /></dd>
          </div>
        ))}
      </dl>
    );
  }

  const text = String(value);
  if (/^https?:\/\/\S+$/i.test(text)) {
    return (
      <a href={text} target="_blank" rel="noreferrer">
        {text} <ExternalLink size={13} aria-hidden="true" />
      </a>
    );
  }

  return <span>{text}</span>;
}

function App() {
  const [active, setActive] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('careerpilot_theme') === 'dark',
  );
  const [splashVisible, setSplashVisible] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: 'Hi! I can help you navigate CareerPilot. Ask a suggested question below.' },
  ]);
  const [file, setFile] = useState(null);
  const [uploadMessage, setUploadMessage] = useState('');
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authView, setAuthView] = useState('login');
  const [emailValue, setEmailValue] = useState('');
  const [passwordValue, setPasswordValue] = useState('');
  const [confirmPasswordValue, setConfirmPasswordValue] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authStatus, setAuthStatus] = useState('');

  useEffect(() => {
    if (!splashVisible) return undefined;
    const timer = window.setTimeout(() => {
      setSplashVisible(false);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [splashVisible]);

  useEffect(() => {
    localStorage.setItem('careerpilot_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const navigation = [
    { name: 'Overview', icon: LayoutDashboard },
    { name: 'Resume vs JD Analyzer', icon: Target },
    ...analysisSections.map(({ name, icon }) => ({ name, icon })),
  ];

  const analysisData = analysisResult?.data;
  const score = findAnalysisField(analysisData, [
    'resume_score', 'score', 'overall_score', 'ats_score', 'resume_rating',
  ]);
  const skills = findAnalysisField(analysisData, [
    'skills_identified', 'identified_skills', 'extracted_skills', 'skills',
  ]);
  const jobs = findAnalysisField(analysisData, [
    'job_recommendations', 'recommended_jobs', 'suitable_roles', 'job_roles',
    'career_recommendations', 'roles',
  ]);
  const activeAnalysisSection = analysisSections.find(
    section => section.name === active,
  );

  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatMessages(current => [
      ...current,
      { role: 'user', text },
      {
        role: 'assistant',
        text: 'An AI career backend is not configured for this chat yet. Connect an assistant webhook to receive live answers; for now, resume analysis and its returned n8n insights remain available in the workspace.',
      },
    ]);
    setChatInput('');
  };

  const registerWithEmail = async event => {
    event.preventDefault();
    if (!emailValue.includes('@')) {
      setAuthStatus('Enter a valid email address.');
      return;
    }
    if (passwordValue.length < 6) {
      setAuthStatus('Password must be at least 6 characters.');
      return;
    }
    if (passwordValue !== confirmPasswordValue) {
      setAuthStatus('Passwords do not match.');
      return;
    }
    setAuthStatus('Creating account…');
    const { error } = await supabase.auth.signUp({
      email: emailValue.trim(),
      password: passwordValue,
    });
    if (error) {
      setAuthStatus(error.message);
      return;
    }
    setAuthStatus('Account created. Check your email if confirmation is required.');
  };

  const loginWithEmail = async event => {
    event.preventDefault();
    if (!emailValue.includes('@') || !passwordValue) {
      setAuthStatus('Enter your email and password.');
      return;
    }
    setAuthStatus('Signing in…');
    const { error } = await supabase.auth.signInWithPassword({
      email: emailValue.trim(),
      password: passwordValue,
    });
    if (error) setAuthStatus(error.message);
  };

  const resetPassword = async event => {
    event.preventDefault();
    if (!emailValue.includes('@')) {
      setAuthStatus('Enter your email address first.');
      return;
    }
    setAuthStatus('Sending password reset email…');
    const { error } = await supabase.auth.resetPasswordForEmail(emailValue.trim(), {
      redirectTo: window.location.origin,
    });
    setAuthStatus(error ? error.message : 'Password reset email sent.');
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const handleOpenUpload = () => {
    setActive('Overview');
    setMenuOpen(false);
    window.requestAnimationFrame(() => {
      document.getElementById('resume-upload')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  };

  const handleContinue = async () => {
    if (!file || analysisLoading) return;
    if (!workflowConfigured) {
      setAnalysisError('The n8n workflow is not configured yet. Add its production webhook URL to the app configuration.');
      setActive('Settings');
      return;
    }

    setActive('Resume Analysis');
    setAnalysisLoading(true);
    setAnalysisError('');
    setAnalysisResult(null);

    const formData = new FormData();
    formData.append('resume', file);

    try {
      const response = await fetch(
        RESUME_WEBHOOK_URL,
        {
          method: 'POST',
          body: formData,
        },
      );
      const responseBody = await response.text();

      if (!response.ok) {
        let errorDetail = responseBody || response.statusText;
        try {
          const errorPayload = JSON.parse(responseBody);
          if (typeof errorPayload === 'string') {
            errorDetail = errorPayload;
          } else if (errorPayload && typeof errorPayload === 'object') {
            errorDetail = errorPayload.message || errorPayload.error || errorDetail;
          }
        } catch {
          // Keep the original response body when the server does not return JSON.
        }
        if (/No Respond to Webhook node found in the workflow/i.test(errorDetail)) {
          throw new Error(
            'n8n is configured to respond using a Respond to Webhook node, but the workflow has none. Add and connect a Respond to Webhook node after the analysis step, return the analysis JSON, then save and activate the workflow.',
          );
        }
        throw new Error(
          `Analysis request failed (${response.status}): ${errorDetail}`,
        );
      }

      if (!responseBody.trim()) {
        throw new Error('The analysis service returned an empty response.');
      }

      let payload;
      try {
        payload = JSON.parse(responseBody);
      } catch {
        payload = responseBody;
      }
      setAnalysisResult({
        data: parseAnalysisPayload(payload),
        raw: responseBody,
      });
    } catch (error) {
      console.error('Resume analysis error:', error);
      setAnalysisError(
        error instanceof Error
          ? error.message
          : 'Unable to analyze the resume. Please try again.',
      );
    } finally {
      setAnalysisLoading(false);
    }
  };

  if (splashVisible) {
    return (
      <div className="career-splash" aria-label="CareerPilot AI">
        <div className="splash-rings"><Brand /><div className="splash-orbit" /></div>
        <div className="splash-name">CareerPilot <span>AI</span></div>
        <p>Prepare. Match. Grow.</p>
      </div>
    );
  }

  if (authLoading) {
    return <div className="auth-loading"><Brand /><div className="auth-loader-ring" /></div>;
  }

  if (!session) {
    return (
      <main className="email-auth-page">
        <div className="auth-aurora aurora-one" /><div className="auth-aurora aurora-two" />
        <section className="email-auth-shell">
          <Brand />
          <form
            className="email-auth-card"
            onSubmit={authView === 'register' ? registerWithEmail : authView === 'forgot' ? resetPassword : loginWithEmail}
          >
            <h2>{authView === 'register' ? 'Create your account' : authView === 'forgot' ? 'Reset password' : 'Welcome back'}</h2>
            <p>
              {authView === 'register'
                ? 'Start your CareerPilot workspace.'
                : authView === 'forgot'
                  ? 'We’ll email you a secure password reset link.'
                  : 'Sign in to continue to your dashboard.'}
            </p>
            <label>Email address</label>
            <input type="email" autoComplete="email" value={emailValue} onChange={event => setEmailValue(event.target.value)} placeholder="you@gmail.com" />
            {authView !== 'forgot' && (
              <>
                <label>Password</label>
                <div className="password-field">
                  <input type={showPassword ? 'text' : 'password'} autoComplete={authView === 'register' ? 'new-password' : 'current-password'} value={passwordValue} onChange={event => setPasswordValue(event.target.value)} placeholder="Enter password" />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(value => !value)}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </>
            )}
            {authView === 'register' && (
              <>
                <label>Confirm password</label>
                <input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPasswordValue} onChange={event => setConfirmPasswordValue(event.target.value)} placeholder="Confirm password" />
              </>
            )}
            {authView === 'login' && (
              <button type="button" className="auth-text-button forgot-button" onClick={() => { setAuthView('forgot'); setAuthStatus(''); }}>Forgot password?</button>
            )}
            <button className="login-submit" type="submit">
              {authView === 'register' ? 'Create Account' : authView === 'forgot' ? 'Send reset email' : 'Login'} <ArrowRight />
            </button>
            {authStatus && <div className="login-status" role="status">{authStatus}</div>}
            {authView === 'forgot' ? (
              <button type="button" className="auth-text-button" onClick={() => setAuthView('login')}>Back to <b>Login</b></button>
            ) : (
              <button type="button" className="auth-text-button" onClick={() => { setAuthView(authView === 'register' ? 'login' : 'register'); setAuthStatus(''); }}>
                {authView === 'register' ? <>Already have an account? <b>Login</b></> : <>New to CareerPilot? <b>Create Account</b></>}
              </button>
            )}
          </form>
        </section>
      </main>
    );
  }

  return (
    <div className={`app-shell ${darkMode ? 'dark-theme' : ''}`}>
      {/* SIDEBAR */}
      <aside className={`sidebar ${menuOpen ? 'show' : ''}`}>

        <div className="brand">
          <Brand />
          <button className="close-menu" onClick={() => setMenuOpen(false)}>
            <X />
          </button>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav>
          {navigation.map(item => (
            <button
              key={item.name}
              className={`nav-item ${active === item.name ? 'active' : ''}`}
              onClick={() => {
                setActive(item.name);
                setMenuOpen(false);
              }}
            >
              <item.icon size={19} />
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">

          <div className="upgrade-card">
            <Sparkles size={22} />
            <h3>Your career journey starts here</h3>
            <p>Upload your resume to discover your next opportunity.</p>
            <button onClick={handleOpenUpload}>
              Analyze Resume <ArrowRight size={15} />
            </button>
          </div>

          <button className="nav-item" onClick={() => setActive('Settings')}>
            <Settings size={19} /> Settings
          </button>
          <button className="nav-item" onClick={logout}>
            <LogOut size={19} /> Logout
          </button>
          <div className="user-profile">
            <div className="avatar">S</div>
            <div>
              <strong>{session?.user?.email || 'Student Account'}</strong>
              <small>CareerPilot Member</small>
            </div>
          </div>

        </div>
      </aside>

      {menuOpen && (
        <div className="overlay" onClick={() => setMenuOpen(false)} />
      )}

      {/* MAIN CONTENT */}
      <main className="main-content">

        <header className="topbar">

          <button className="menu-button" onClick={() => setMenuOpen(true)}>
            <Menu />
          </button>

          <div className="search-box">
            <Search size={17} />
            <input placeholder="Search anything..." />
          </div>

          <div className={`connection-status ${
            workflowConfigured ? 'connected' : ''
          }`}>
            <span className="status-dot"></span>
            {workflowConfigured ? 'n8n workflow configured' : 'n8n workflow not configured'}
          </div>

          <div className="top-actions">
            <button
              className="theme-switch"
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setDarkMode(value => !value)}
            >
              <Sun size={13} className="theme-switch-sun" />
              <span className="theme-switch-thumb" />
              <Moon size={13} className="theme-switch-moon" />
            </button>
            <button className="icon-button">
              <Bell />
            </button>
            <div className="avatar">S</div>
          </div>

        </header>

        <section className="page-content">

          {/* PAGE HEADING */}
          <div className="welcome-row">
            <div>
              <p className="eyebrow">
                STUDENT WORKSPACE / {active.toUpperCase()}
              </p>

              <h1>
                {active === 'Overview'
                  ? 'Welcome to CareerPilot AI'
                  : active}
              </h1>

              <p className="subtitle">
                Your personal AI-powered placement and career assistant.
              </p>
            </div>

            <div className="date-pill">
              <Zap size={16} /> AI Career Assistant
            </div>
          </div>

          {/* OVERVIEW PAGE */}
          {active === 'Overview' && <>

            <div className="hero-card">

              <div className="hero-text">
                <span className="hero-tag">
                  <Sparkles size={14} /> YOUR CAREER, YOUR FUTURE
                </span>

                <h2>
                  Turn your skills into<br />
                  your next opportunity.
                </h2>

                <p>
                  Upload your resume and let AI help you understand your
                  strengths, discover skill gaps and prepare for placements.
                </p>

                <button onClick={handleOpenUpload}>
                  Get Started <ArrowRight size={17} />
                </button>
              </div>

              <div className="hero-art">
                <div className="orbit orbit-one"></div>
                <div className="orbit orbit-two"></div>
                <div className="hero-symbol">
                  <GraduationCap size={75} />
                  <Sparkles className="spark" size={25} />
                </div>
              </div>

            </div>

            <div className="section-heading">
              <div>
                <h2>Your career workspace</h2>
                <p>Everything you need to prepare for your next opportunity.</p>
              </div>
            </div>

            {/* STATISTICS */}
            <div className="stats-grid">

              <div className="stat-card">
                <div className="stat-icon purple"><FileText /></div>
                <span>Resume Status</span>
                <h3>{analysisResult ? 'Analyzed' : file ? 'Selected' : 'Not uploaded'}</h3>
                <small>{analysisResult ? 'AI analysis is ready' : 'Upload your resume to begin'}</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon blue"><Target /></div>
                <span>Skills Identified</span>
                <h3>{skills.found && Array.isArray(skills.value) ? skills.value.length : '--'}</h3>
                <small>{analysisResult ? 'Skills returned by the AI analysis' : 'Waiting for analysis'}</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon orange"><Briefcase /></div>
                <span>Job Matches</span>
                <h3>{jobs.found && Array.isArray(jobs.value) ? jobs.value.length : '--'}</h3>
                <small>{analysisResult ? 'Recommended by the AI analysis' : 'Personalized recommendations'}</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon green"><TrendingUp /></div>
                <span>Resume Score</span>
                <h3>{score.found ? <ValueView value={score.value} /> : '--'}</h3>
                <small>{score.found ? 'Score returned by the AI analysis' : 'Waiting for analysis'}</small>
              </div>

            </div>

            {/* DASHBOARD CONTENT */}
            <div className="content-grid">

              <div className="panel upload-panel" id="resume-upload">

                <div className="panel-title">
                  <div>
                    <h3>Analyze your resume</h3>
                    <p>Start with your latest resume in PDF format.</p>
                  </div>
                  <FileText />
                </div>

                <label className="upload-zone">

                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    disabled={analysisLoading}
                    onChange={(e) => {
                      const selected = e.target.files[0];

                      if (selected && selected.size > 10 * 1024 * 1024) {
                        setFile(null);
                        setUploadMessage('File must be smaller than 10 MB.');
                        setAnalysisError('');
                        setAnalysisResult(null);
                        e.target.value = '';
                        return;
                      }

                      if (selected && !selected.name.toLowerCase().endsWith('.pdf')) {
                        setFile(null);
                        setUploadMessage('Please select a PDF file.');
                        setAnalysisError('');
                        setAnalysisResult(null);
                        e.target.value = '';
                        return;
                      }

                      setFile(selected || null);
                      setUploadMessage('');
                      setAnalysisError('');
                      setAnalysisResult(null);
                    }}
                  />

                  <div className="upload-icon">
                    <Upload />
                  </div>

                  <h3>
                    {file ? file.name : 'Drop your resume here'}
                  </h3>

                  <p>
                    {file
                      ? 'File selected. Ready for the next step.'
                      : 'or click to browse your device'}
                  </p>

                  <span>PDF files only · Maximum 10 MB</span>

                </label>

                {uploadMessage && <p className="upload-message" role="alert">{uploadMessage}</p>}

                <button
                  className="primary-button"
                  disabled={!file || analysisLoading || !workflowConfigured}
                  onClick={handleContinue}
                >
                  Analyze Resume <ArrowRight size={16} />
                </button>

                {!workflowConfigured && (
                  <p className="workflow-setup-note" role="status">
                    Resume analysis is unavailable until the site administrator configures the n8n production webhook.
                    See Settings for setup details.
                  </p>
                )}

                <small className="privacy-note">
                  Your resume should be handled securely.
                </small>

              </div>

              {/* FEATURES */}
              <div className="panel quick-panel">

                <div className="panel-title">
                  <div>
                    <h3>What you will get</h3>
                    <p>Your AI-powered career toolkit.</p>
                  </div>
                  <Sparkles />
                </div>

                {[
                  ['Resume insights', 'Understand your strengths and profile', CheckCircle2],
                  ['Skill gap analysis', 'Discover what skills to improve', Target],
                  ['Job recommendations', 'Find roles matching your profile', Briefcase],
                  ['Learning roadmap', 'Get a practical learning path', BookOpen]
                ].map(([title, desc, Icon]) => (

                  <div className="benefit" key={title}>
                    <div><Icon size={19} /></div>
                    <section>
                      <strong>{title}</strong>
                      <small>{desc}</small>
                    </section>
                  </div>

                ))}

              </div>

            </div>

          </>}

          {active === 'Resume vs JD Analyzer' && <ResumeMatcher />}

          {active !== 'Overview' && active !== 'Resume vs JD Analyzer' && (
            <div className="analysis-page">
              {['Missing Skills', 'Job Recommendations', 'Learning Resources', 'Career Roadmap'].includes(active) && (
                <section className="career-tools-panel">
                  {active === 'Missing Skills' && (
                    <>
                      <div className="career-tools-heading"><Target /><div><h2>Missing skills</h2><p>Actual gaps are shown here when the n8n response includes missing_skills or skill_gaps.</p></div></div>
                      <div className="skills-columns">
                        <div><h3>Current skills</h3><p>{skills.found ? <ValueView value={skills.value} /> : 'Run resume analysis to extract current skills.'}</p></div>
                        <div><h3>Required / missing skills</h3><p>{findAnalysisField(analysisData, ['missing_skills','skill_gaps','skills_to_improve']).found ? <ValueView value={findAnalysisField(analysisData, ['missing_skills','skill_gaps','skills_to_improve']).value} /> : 'No missing-skills field returned yet.'}</p></div>
                      </div>
                      <div className="resource-links"><a href="https://www.youtube.com/results?search_query=beginner+technical+skills+tutorial" target="_blank" rel="noreferrer">Explore relevant YouTube tutorials <ExternalLink size={13} /></a></div>
                    </>
                  )}
                  {active === 'Job Recommendations' && (
                    <>
                      <div className="career-tools-heading"><Briefcase /><div><h2>Job recommendations</h2><p>Roles below come only from the n8n response. Sample cards are used only when no live data is available.</p></div></div>
                      {jobs.found ? <div className="analysis-field"><ValueView value={jobs.value} /></div> : (
                        <div className="sample-job"><span>SAMPLE — no live job data available</span><h3>Early-career role matched to your profile</h3><p>Application links and employer details are not invented. Run a resume analysis or connect live job data to populate recommendations.</p></div>
                      )}
                    </>
                  )}
                  {active === 'Learning Resources' && (
                    <>
                      <div className="career-tools-heading"><BookOpen /><div><h2>Learning resources</h2><p>Resources returned by your n8n workflow appear here; external links remain only if provided.</p></div></div>
                      {findAnalysisField(analysisData, ['learning_resources','course_recommendations','courses','resources']).found ? <div className="analysis-field"><ValueView value={findAnalysisField(analysisData, ['learning_resources','course_recommendations','courses','resources']).value} /></div> : <div className="resource-links"><a href="https://www.youtube.com/" target="_blank" rel="noreferrer">Browse YouTube learning <ExternalLink size={13} /></a><a href="https://www.coursera.org/" target="_blank" rel="noreferrer">Browse Coursera <ExternalLink size={13} /></a></div>}
                    </>
                  )}
                  {active === 'Career Roadmap' && (
                    <>
                      <div className="career-tools-heading"><Route /><div><h2>Career roadmap</h2><p>Milestones returned by n8n are shown in the analysis section below.</p></div></div>
                      <div className="roadmap-timeline"><div><b>Beginner</b><span>Foundations and resume-ready projects</span></div><div><b>Intermediate</b><span>Role-aligned skills and portfolio depth</span></div><div><b>Advanced</b><span>Specialization and placement preparation</span></div></div>
                    </>
                  )}
                </section>
              )}
              {analysisLoading && (
                <div className="analysis-notice loading-notice" role="status">
                  <Clock size={18} />
                  <span>Analyzing {file?.name || 'your resume'} with CareerPilot AI…</span>
                </div>
              )}

              {analysisError && (
                <div className="analysis-notice error-notice" role="alert">
                  <AlertCircle size={18} />
                  <span>{analysisError}</span>
                </div>
              )}

              {analysisResult && (
                <div className="analysis-notice success-notice" role="status">
                  <CheckCircle2 size={18} />
                  <span>Analysis complete. Results below are from the n8n AI response.</span>
                </div>
              )}

              {active === 'Settings' ? (
                <div className="panel workflow-settings">
                  <div className="empty-icon"><Settings size={30} /></div>
                  <h2>n8n workflow connection</h2>
                  <p>
                    {workflowConfigured
                      ? 'A webhook URL is configured for this site. Resume analysis will be sent to that workflow.'
                      : 'The site administrator must configure an n8n production webhook before resume analysis can run.'}
                  </p>
                  <ol>
                    <li>In n8n, start the workflow with a Webhook node using <strong>POST</strong>.</li>
                    <li>Accept the uploaded PDF from the <strong>resume</strong> form-data field and pass it through your extraction and Gemini analysis steps.</li>
                    <li>Return the analysis as JSON using a Respond to Webhook node, then activate the workflow.</li>
                    <li>Set <code>VITE_RESUME_WEBHOOK_URL</code> to the production webhook URL in the site environment and rebuild/redeploy.</li>
                  </ol>
                  <p className="workflow-security-note">
                    Keep Gemini/API credentials in n8n, not in browser-exposed VITE variables. Configure the webhook’s access controls and CORS for your site origin.
                  </p>
                </div>
              ) : !analysisResult ? (
                <div className="panel empty-panel">
                  <div className="empty-icon">
                    {analysisLoading ? <Clock size={32} /> : <FileText size={32} />}
                  </div>
                  <h2>{active}</h2>
                  <p>
                    {analysisLoading
                      ? 'Your results will appear here as soon as the analysis finishes.'
                      : 'Upload a PDF resume and run an analysis to view AI-generated results here.'}
                  </p>
                  {!analysisLoading && file && analysisError ? (
                    <button className="primary-button" onClick={handleContinue}>
                      Try Again <ArrowRight size={16} />
                    </button>
                  ) : (
                    <button className="primary-button" onClick={handleOpenUpload}>
                      Upload Resume <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              ) : activeAnalysisSection ? (
                <>
                  <div className="analysis-section-heading">
                    <div className="analysis-section-icon">
                      <activeAnalysisSection.icon size={21} />
                    </div>
                    <div>
                      <h2>{activeAnalysisSection.name}</h2>
                      <p>Insights provided by the AI analysis of your resume.</p>
                    </div>
                    {active === 'Resume Analysis' && file && (
                      <span className="analyzed-file">{file.name}</span>
                    )}
                  </div>

                  <div className="analysis-fields">
                    {activeAnalysisSection.fields.map(field => {
                      const result = findAnalysisField(analysisData, field.aliases);
                      return result.found ? (
                        <article className="panel analysis-field" key={field.label}>
                          <h3>{field.label}</h3>
                          <div className="analysis-field-value">
                            <ValueView value={result.value} />
                          </div>
                        </article>
                      ) : null;
                    })}

                    {active === 'Resume Analysis' && typeof analysisData === 'string' && (
                      <article className="panel analysis-field">
                        <h3>AI-generated analysis</h3>
                        <div className="analysis-field-value">
                          <ValueView value={analysisData} />
                        </div>
                      </article>
                    )}

                    {!activeAnalysisSection.fields.some(
                      field => findAnalysisField(analysisData, field.aliases).found,
                    ) && !(active === 'Resume Analysis' && typeof analysisData === 'string') && (
                      <div className="panel section-empty">
                        <h3>
                          {active === 'Resume Analysis'
                            ? 'No overview fields in this response'
                            : 'No matching fields in this response'}
                        </h3>
                        <p>
                          {active === 'Resume Analysis'
                            ? 'Open a category in the sidebar to view its results, or check the complete n8n response below.'
                            : 'The AI service did not return recognizable data for this section. Check the full response in Resume Analysis or update the n8n output.'}
                        </p>
                      </div>
                    )}
                  </div>

                  {active === 'Resume Analysis' && (
                    <details className="panel raw-response">
                      <summary>View complete response from n8n</summary>
                      <pre>
                        {typeof analysisResult.raw === 'string'
                          ? analysisResult.raw
                          : JSON.stringify(analysisResult.raw, null, 2)}
                      </pre>
                    </details>
                  )}

                  {active !== 'Resume Analysis' && (
                    <button
                      className="text-button"
                      onClick={() => setActive('Resume Analysis')}
                    >
                      View resume analysis <ArrowRight size={15} />
                    </button>
                  )}
                </>
              ) : (
                <div className="panel empty-panel">
                  <div className="empty-icon"><Sparkles size={30} /></div>
                  <h2>{active}</h2>
                  <p>Select an analysis section to view the response for that category.</p>
                </div>
              )}
            </div>
          )}

          <footer>
            © 2026 CareerPilot AI · Built to help students move forward.
          </footer>

        </section>

      </main>
      <button className="assistant-fab" aria-label="Open AI career assistant" onClick={() => setChatOpen(value => !value)}>
        {chatOpen ? <X /> : <MessageCircle />}
      </button>
      {chatOpen && (
        <section className="assistant-chat" aria-label="AI career assistant">
          <div className="assistant-header"><div><Sparkles size={18} /><strong>CareerPilot Assistant</strong></div><small>Backend status: not configured</small></div>
          <div className="chat-messages">
            {chatMessages.map((message, index) => (
              <div className={`chat-message ${message.role}`} key={index}>{message.text}</div>
            ))}
          </div>
          <div className="chat-suggestions">
            {['How can I improve my resume?', 'What should I learn next?', 'Which job role suits my skills?'].map(question => (
              <button key={question} onClick={() => setChatInput(question)}>{question}</button>
            ))}
          </div>
          <div className="chat-compose">
            <input value={chatInput} onChange={event => setChatInput(event.target.value)} onKeyDown={event => event.key === 'Enter' && sendChat()} placeholder="Ask a career question..." />
            <button aria-label="Send" onClick={sendChat}><Send size={17} /></button>
          </div>
        </section>
      )}
    </div>
  );
}

export default App;
