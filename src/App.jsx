
import { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import {
  LayoutDashboard, FileText, Target, Briefcase, BookOpen,
  Route, Settings, Bell, Search, Upload, Sparkles,
  TrendingUp, CheckCircle2, Menu, X, ArrowRight,
  GraduationCap, Zap, Clock, Download
} from 'lucide-react';
import './App.css';

function App() {
  const [active, setActive] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('Checking...');
  const [uploadMessage, setUploadMessage] = useState('');

  // Check Supabase connection
  useEffect(() => {
    async function checkConnection() {
      try {
        const { error } = await supabase.auth.getSession();
        if (error) throw error;
        setConnectionStatus('Supabase Connected');
      } catch (error) {
        console.error('Supabase connection error:', error);
        setConnectionStatus('Connection Failed');
      }
    }

    checkConnection();
  }, []);

  const navigation = [
    { name: 'Overview', icon: LayoutDashboard },
    { name: 'Resume Analysis', icon: FileText },
    { name: 'Missing Skills', icon: Target },
    { name: 'Job Recommendations', icon: Briefcase },
    { name: 'Learning Resources', icon: BookOpen },
    { name: 'Career Roadmap', icon: Route },
  ];

  const handleContinue = () => {
    if (!file) return;
    setUploadMessage('Resume selected: ' + file.name);
    setActive('Resume Analysis');
  };

  return (
    <div className="app-shell">

      {/* SIDEBAR */}
      <aside className={`sidebar ${menuOpen ? 'show' : ''}`}>

        <div className="brand">
          <div className="brand-icon"><GraduationCap /></div>
          <div>
            <h2>CareerPilot<span> AI</span></h2>
            <small>YOUR CAREER COMPANION</small>
          </div>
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
            <button onClick={() => setActive('Resume Analysis')}>
              Analyze Resume <ArrowRight size={15} />
            </button>
          </div>

          <button className="nav-item" onClick={() => setActive('Settings')}>
            <Settings size={19} /> Settings
          </button>

          <div className="user-profile">
            <div className="avatar">S</div>
            <div>
              <strong>Student Account</strong>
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
            connectionStatus === 'Supabase Connected' ? 'connected' : ''
          }`}>
            <span className="status-dot"></span>
            {connectionStatus}
          </div>

          <div className="top-actions">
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

                <button onClick={() => setActive('Resume Analysis')}>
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
                <h3>{file ? 'Selected' : 'Not uploaded'}</h3>
                <small>Upload your resume to begin</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon blue"><Target /></div>
                <span>Skills Identified</span>
                <h3>--</h3>
                <small>Waiting for analysis</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon orange"><Briefcase /></div>
                <span>Job Matches</span>
                <h3>--</h3>
                <small>Personalized recommendations</small>
              </div>

              <div className="stat-card">
                <div className="stat-icon green"><TrendingUp /></div>
                <span>Career Progress</span>
                <h3>0%</h3>
                <small>Your journey starts today</small>
              </div>

            </div>

            {/* DASHBOARD CONTENT */}
            <div className="content-grid">

              <div className="panel upload-panel">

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
                    onChange={(e) => {
                      const selected = e.target.files[0];

                      if (selected && selected.size > 10 * 1024 * 1024) {
                        setFile(null);
                        setUploadMessage('File must be smaller than 10 MB.');
                        e.target.value = '';
                        return;
                      }

                      setFile(selected || null);
                      setUploadMessage('');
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

                {uploadMessage && <p>{uploadMessage}</p>}

                <button
                  className="primary-button"
                  disabled={!file}
                  onClick={handleContinue}
                >
                  Continue to Analysis <ArrowRight size={16} />
                </button>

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

          {/* OTHER PAGES */}
          {active !== 'Overview' && (

            <div className="panel empty-panel">

              <div className="empty-icon">
                <Sparkles size={32} />
              </div>

              <h2>{active}</h2>

              <p>
                {active === 'Resume Analysis' && file
                  ? `Your selected resume is ${file.name}. AI analysis will be added in the next development stage.`
                  : 'This section is ready for the next development stage.'}
              </p>

              <button
                className="primary-button"
                onClick={() => setActive('Overview')}
              >
                Back to Overview <ArrowRight size={16} />
              </button>

            </div>

          )}

          <footer>
            © 2026 CareerPilot AI · Built to help students move forward.
          </footer>

        </section>

      </main>
    </div>
  );
}

export default App;
