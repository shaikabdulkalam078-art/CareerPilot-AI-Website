# CareerPilot AI

CareerPilot AI is a React dashboard that sends a selected PDF resume to the configured n8n workflow and displays the returned analysis in the existing workspace.

## Run locally

```sh
npm install
npm run dev
```

## Resume analysis workflow

The upload form accepts PDF files up to 10 MB. Resume analysis stays disabled until the site administrator configures the n8n production webhook. Set `VITE_RESUME_WEBHOOK_URL` in the deployment environment (or in a local `.env.local` file) to the webhook URL, then restart the dev server or rebuild/redeploy the site. The app sends a `POST` request as `FormData`, with the PDF under the exact field name `resume`. The browser sets the multipart content type automatically.

To connect the app to n8n:

1. Start the workflow with a **Webhook** node configured for `POST`.
2. Accept the uploaded PDF from the `resume` form-data field. The binary file is available to downstream nodes as `resume`; pass it through your PDF extraction step and existing Gemini analysis/agent nodes.
3. Configure the Webhook node to respond using a **Respond to Webhook** node. Add and connect that node after the analysis steps, and return JSON with fields such as `resume_score`, `technical_skills`, `missing_skills`, `job_recommendations`, `learning_resources`, `career_roadmap`, and `resume_improvements`. If the Respond to Webhook node is missing, n8n returns a 500 error.
4. Activate the workflow and configure its production webhook URL as `VITE_RESUME_WEBHOOK_URL`. The webhook must allow requests from the deployed site origin (CORS).

Keep Gemini/API credentials in n8n, not in `VITE_*` variables, because Vite embeds those variables in public browser code. Protect the webhook using an access-control approach suitable for your deployment. Do not send real resumes until you have tested the flow with a sample PDF and verified the returned analysis.

The app renders the actual webhook response. JSON responses are mapped into Resume Analysis, Technical Skills, Missing Skills, Job Recommendations, Learning Resources, Career Roadmap, and Resume Improvements using common field names such as `resume_score`, `technical_skills`, `missing_skills`, `job_recommendations`, `learning_resources`, `career_roadmap`, and `resume_improvements`. Nested n8n `data`, `result`, `output`, `response`, or `analysis` wrappers are supported. Any links returned in the response are displayed as links.

If n8n returns a Markdown report instead of structured JSON, recognized headings such as **Technical Skills**, **Missing Skills**, **Suitable Job Roles**, **Learning Resources**, **Career Roadmap**, and **Resume Improvements** are separated into their matching sidebar sections.

For best results, configure the workflow to return structured JSON with separate fields for each analysis section. Unrecognized fields remain available in the complete response shown under Resume Analysis. The app does not create local or fallback analysis results.

The webhook must be reachable from the deployed site and allow browser requests from the site's origin (CORS). If the request fails, the page displays the webhook/network error so its configuration can be checked. The “n8n workflow configured” indicator means a webhook URL is present in the site configuration; it does not confirm that the n8n workflow is currently reachable or active.

## Verify

```sh
npm run lint
npm run build
```

For an end-to-end check, upload a small test PDF, click **Analyze Resume**, and verify the browser request is a `POST` with a multipart `resume` field. Confirm the returned score, skills, recommendations, learning links, roadmap, and improvement suggestions appear in their sidebar sections. Also test an unavailable webhook or rejected file to confirm the error states.

## Resume vs Job Description matcher

The matcher is a separate feature and does not reuse the existing resume webhook unless that workflow is explicitly updated to support both documents. Configure a separate active n8n webhook:

```text
VITE_MATCH_WEBHOOK_URL=http://localhost:5678/webhook/careerpilot-resume-jd
```

The browser sends `multipart/form-data` fields named `resume`, `job_description` (when a JD PDF is uploaded), and `job_description_text` (when JD text is pasted). Extract both PDFs in n8n, compare only evidence present in the resume against requirements in the JD, and respond through a Respond to Webhook node. A structured JSON response is recommended. The app also supports nested `data`, `result`, `output`, `response`, or `analysis` wrappers.

Suggested top-level fields include `overall_match_score`, `technical_skills_match`, `experience_match`, `education_match`, `job_requirements_match`, `matched_skills`, `missing_skills`, `partially_matched_skills`, `additional_skills`, `candidate_summary`, `job_description_summary`, `experience_comparison`, `education_comparison`, `learning_roadmap`, `resume_improvements`, and `missing_keywords`.

The existing resume workflow should not be repointed or modified to perform matching without adding and testing a separate two-document branch. The local resume webhook was not reachable during implementation, and no matcher webhook URL or active matcher workflow export was present. Actual upload/backend testing therefore requires n8n to be running and `VITE_MATCH_WEBHOOK_URL` to be configured.
