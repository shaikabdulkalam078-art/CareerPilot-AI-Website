import { useMemo, useState } from 'react';
import {
  AlertCircle, ArrowRight, CheckCircle2, Download,
  FileText, GraduationCap, LoaderCircle, Sparkles, Target, Upload, X,
} from 'lucide-react';
import { supabase } from './supabaseClient';

const MATCH_WEBHOOK_URL = import.meta.env.VITE_MATCH_WEBHOOK_URL?.trim() || '';

const unwrap = value => {
  let current = value;
  for (let depth = 0; depth < 5 && current && typeof current === 'object' && !Array.isArray(current); depth += 1) {
    const wrapper = ['data', 'result', 'output', 'response', 'analysis'].find(key =>
      Object.keys(current).some(item => item.toLowerCase() === key),
    );
    if (!wrapper) break;
    const actualKey = Object.keys(current).find(item => item.toLowerCase() === wrapper);
    if (!actualKey) break;
    current = current[actualKey];
  }
  return current;
};

const normalizeKey = value => String(value).toLowerCase().replace(/[^a-z0-9]/g, '');

const findField = (data, aliases) => {
  const wanted = new Set(aliases.map(normalizeKey));
  const visit = (value, depth = 0) => {
    if (depth > 8 || !value || typeof value !== 'object') return undefined;
    for (const [key, item] of Object.entries(value)) {
      if (wanted.has(normalizeKey(key))) return item;
    }
    for (const item of Object.values(value)) {
      const found = visit(item, depth + 1);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return visit(data);
};

const asText = value => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join('\n');
  if (typeof value === 'object') {
    return Object.entries(value).map(([key, item]) => `${key}: ${asText(item)}`).join('\n');
  }
  return String(value);
};

const asList = value => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(asText).filter(Boolean);
  if (typeof value === 'object') return Object.entries(value).map(([key, item]) => asText(item) ? `${key}: ${asText(item)}` : key).filter(Boolean);
  return asText(value).split(/\n|;/).map(item => item.trim()).filter(Boolean);
};

const numberFrom = (value, fallback = 0) => {
  const match = String(value ?? '').match(/\d{1,3}/);
  return match ? Math.max(0, Math.min(100, Number(match[0]))) : fallback;
};

function UploadBox({ title, description, file, onFile, acceptText, allowText = false, jdText, setJdText }) {
  const [dragging, setDragging] = useState(false);
  const selectFile = selected => {
    if (!selected) return;
    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      onFile(null, 'Please select a PDF file.');
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      onFile(null, 'File must be smaller than 10 MB.');
      return;
    }
    onFile(selected, '');
  };

  return (
    <section className={`matcher-upload ${dragging ? 'dragging' : ''}`}>
      <div className="matcher-upload-heading">
        <div className="matcher-upload-icon"><FileText /></div>
        <div><h2>{title}</h2><p>{description}</p></div>
      </div>
      <label
        className="matcher-drop"
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          selectFile(event.dataTransfer.files?.[0]);
        }}
      >
        <input type="file" accept=".pdf,application/pdf" onChange={event => selectFile(event.target.files?.[0])} />
        {file ? (
          <div className="selected-file">
            <CheckCircle2 />
            <div><strong>{file.name}</strong><span>{(file.size / 1024 / 1024).toFixed(2)} MB</span></div>
            <button type="button" aria-label="Remove file" onClick={event => { event.preventDefault(); onFile(null, ''); }}><X /></button>
          </div>
        ) : (
          <><div className="upload-plus"><Upload /></div><strong>Drop PDF here or browse</strong><span>{acceptText}</span></>
        )}
      </label>
      {allowText && (
        <div className="jd-paste">
          <span>Or paste job description text</span>
          <textarea value={jdText} onChange={event => setJdText(event.target.value)} placeholder="Paste the complete job description here..." />
        </div>
      )}
    </section>
  );
}

function ScoreRing({ value, label, size = 'large' }) {
  const safe = Number.isFinite(value) ? value : 0;
  return (
    <div className={`score-ring-wrap ${size}`} style={{ '--score': `${safe * 3.6}deg` }}>
      <div className="score-ring-inner"><strong>{safe}%</strong><span>{label}</span></div>
    </div>
  );
}

export default function ResumeMatcher() {
  const [resume, setResume] = useState(null);
  const [jobFile, setJobFile] = useState(null);
  const [jdText, setJdText] = useState('');
  const [resumeError, setResumeError] = useState('');
  const [jdError, setJdError] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const normalized = useMemo(() => result ? unwrap(result) : null, [result]);
  const scores = useMemo(() => ({
    overall: numberFrom(findField(normalized, ['overall_match_score', 'overall_match', 'match_score', 'overall_score'])),
    technical: numberFrom(findField(normalized, ['technical_skills_match', 'technical_match', 'skills_match_score'])),
    experience: numberFrom(findField(normalized, ['experience_match', 'experience_match_score'])),
    education: numberFrom(findField(normalized, ['education_match', 'education_match_score'])),
    requirements: numberFrom(findField(normalized, ['job_requirements_match', 'requirements_match', 'requirement_match_score'])),
  }), [normalized]);

  const setResumeFile = (file, error) => { setResume(file); setResumeError(error); };
  const setJdFile = (file, error) => { setJobFile(file); setJdError(error); };

  const analyze = async () => {
    setStatus('');
    if (!resume) { setResumeError('Upload a resume PDF to continue.'); return; }
    if (!jobFile && !jdText.trim()) { setJdError('Upload a JD PDF or paste job description text.'); return; }
    if (!MATCH_WEBHOOK_URL) {
      setStatus('The resume–JD matcher workflow is not configured. Set VITE_MATCH_WEBHOOK_URL to an active n8n webhook.');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('resume', resume);
    if (jobFile) formData.append('job_description', jobFile);
    if (jdText.trim()) formData.append('job_description_text', jdText.trim());

    try {
      const response = await fetch(MATCH_WEBHOOK_URL, { method: 'POST', body: formData });
      const text = await response.text();
      if (!response.ok) throw new Error(`Matcher request failed (${response.status}): ${text || response.statusText}`);
      if (!text.trim()) throw new Error('The matcher workflow returned an empty response.');
      let payload;
      try { payload = JSON.parse(text); } catch { payload = text; }
      setResult(payload);
      setStatus('Analysis returned by the configured n8n workflow.');
      try {
        await supabase.from('careerpilot_match_history').insert({
          resume_name: resume.name,
          job_description_name: jobFile?.name || 'Pasted text',
          analysis: payload,
          created_at: new Date().toISOString(),
        });
      } catch {
        // Local history remains available even if the optional Supabase table or policy is unavailable.
      }
      const history = JSON.parse(localStorage.getItem('careerpilot_match_history') || '[]');
      localStorage.setItem('careerpilot_match_history', JSON.stringify([{ date: new Date().toISOString(), resume: resume.name, job: jobFile?.name || 'Pasted text', result: payload }, ...history].slice(0, 10)));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to analyze these documents.');
    } finally {
      setLoading(false);
    }
  };

  const matched = asList(findField(normalized, ['matched_skills', 'matching_skills']));
  const missing = asList(findField(normalized, ['missing_skills', 'skill_gaps']));
  const partial = asList(findField(normalized, ['partially_matched_skills', 'partial_skills', 'partially_matched']));
  const additional = asList(findField(normalized, ['additional_skills', 'strengthening_skills']));

  return (
    <div className="matcher-page" id="matcher-report">
      <div className="matcher-heading">
        <div><p className="eyebrow">AI CAREER INTELLIGENCE</p><h1>Resume vs JD Analyzer</h1><p>Compare candidate evidence against a job description. Scores are AI-generated estimates, not employer selection probabilities.</p></div>
        {result && <button className="matcher-download" onClick={() => window.print()}><Download /> Download PDF</button>}
      </div>

      <div className="matcher-upload-grid">
        <UploadBox title="Upload Resume" description="Candidate resume in PDF format" file={resume} onFile={setResumeFile} acceptText="PDF · Maximum 10 MB" />
        <UploadBox title="Upload Job Description" description="Role requirements or target JD" file={jobFile} onFile={setJdFile} acceptText="PDF · Maximum 10 MB" allowText jdText={jdText} setJdText={setJdText} />
      </div>
      {(resumeError || jdError) && <div className="matcher-errors">{resumeError && <span>{resumeError}</span>} {jdError && <span>{jdError}</span>}</div>}
      <div className="matcher-action">
        <button disabled={loading} onClick={analyze}>{loading ? <><LoaderCircle className="spin" /> Analyzing documents</> : <>Analyze My Match <ArrowRight /></>}</button>
        {!MATCH_WEBHOOK_URL && <small>Separate n8n matcher webhook is not configured.</small>}
      </div>
      {status && <div className={`matcher-status ${status.includes('failed') || status.includes('not configured') || status.includes('Unable') ? 'error' : ''}`}><AlertCircle /> {status}</div>}

      {result && (
        <div className="matcher-results">
          <section className="match-score-panel">
            <div><p>OVERALL MATCH</p><ScoreRing value={scores.overall} label="AI estimate" /></div>
            <div className="match-breakdown">
              {[['Technical skills', scores.technical], ['Experience', scores.experience], ['Education', scores.education], ['Requirements', scores.requirements]].map(([label, score]) => (
                <div key={label}><div><span>{label}</span><strong>{score}%</strong></div><div className="match-bar"><i style={{ width: `${score}%` }} /></div></div>
              ))}
            </div>
          </section>

          <section className="skill-columns">
            <div className="skill-column matched"><h2><CheckCircle2 /> Matched skills</h2>{matched.length ? matched.map(item => <span key={item}>{item}</span>) : <p>No matched-skills field returned.</p>}</div>
            <div className="skill-column missing"><h2><AlertCircle /> Missing skills</h2>{missing.length ? missing.map(item => <span key={item}>{item}</span>) : <p>No missing-skills field returned.</p>}</div>
            <div className="skill-column partial"><h2><Target /> Partially matched</h2>{partial.length ? partial.map(item => <span key={item}>{item}</span>) : <p>No partially matched-skills field returned.</p>}</div>
          </section>

          <section className="matcher-detail-grid">
            <article><h2><Sparkles /> Candidate / JD summary</h2><h3>Candidate summary</h3><p>{asText(findField(normalized, ['candidate_summary', 'candidate_profile'])) || 'Not provided.'}</p><h3>Job summary</h3><p>{asText(findField(normalized, ['job_description_summary', 'jd_summary', 'job_summary'])) || 'Not provided.'}</p></article>
            <article><h2><GraduationCap /> Experience & education</h2><h3>Experience comparison</h3><p>{asText(findField(normalized, ['experience_comparison', 'experience_gap'])) || 'Not provided.'}</p><h3>Education comparison</h3><p>{asText(findField(normalized, ['education_comparison', 'education_gap'])) || 'Not provided.'}</p></article>
            <article><h2><Target /> Additional skills</h2>{additional.length ? additional.map(item => <p key={item}>{item}</p>) : <p>No additional-skills field returned.</p>}</article>
          </section>

          <section className="matcher-detail-grid">
            <article><h2>Learning roadmap</h2><p>{asText(findField(normalized, ['learning_roadmap', 'learning_plan'])) || 'No learning roadmap returned.'}</p></article>
            <article><h2>Resume improvements</h2><p>{asText(findField(normalized, ['resume_improvements', 'resume_suggestions', 'improvement_suggestions'])) || 'No resume improvements returned.'}</p></article>
            <article><h2>Missing keywords</h2><p>{asText(findField(normalized, ['missing_keywords', 'keywords'])) || 'No missing keywords returned.'}</p></article>
          </section>

          <details className="matcher-raw"><summary>View complete n8n response</summary><pre>{typeof result === 'string' ? result : JSON.stringify(result, null, 2)}</pre></details>
        </div>
      )}
    </div>
  );
}
