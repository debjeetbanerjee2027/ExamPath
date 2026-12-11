# ExamPath

ExamPath is a responsive study website for Indian entrance and recruitment exams. Learners choose an exam group, exam, and topic, then either build a randomised test or take a prepared test. Results are saved in that browser; there is no sign-in or payment handling.

The included question sets are small examples for demonstrating the test flow. Check official exam sources for current syllabi and requirements.

## Run locally

From PowerShell:

```powershell
Set-Location "C:\Users\U62109\Downloads\AI Agent Skills 4\bharat-gk-quiz"
python -m http.server 8000
```

Open `http://localhost:8000/web/`. Leave the terminal running while you use the site. Press Ctrl+C to stop the server. If Python is installed as `py`, run `py -m http.server 8000` instead.

## Add or change exams and topics

Edit [`data/catalog.json`](./data/catalog.json). The file contains exam groups, exams, and the subjects shown under each exam. Each subject has a `dataUrl` pointing to its own JSON content file. Add a new subject file in `data/subjects/`, then add its subject entry to the relevant exam. The current example includes CAT, IBPS PO, IBPS Clerk, SSC, and GATE.

Each subject file contains:

- `questions`: question objects with a unique `id`, `question`, four `options` (`A` to `D`), `correctAnswer`, and optionally `topic`, `difficulty`, and `explanation`.
- `preparedTests`: ready-made test entries. Each entry has an `id`, `title`, `durationMinutes`, and `questions`, which is a list of IDs from that subject's question bank.

If a learner requests more questions than that topic currently has, the site asks before starting and uses the available questions only.

Only publish content you have permission to share. Anything delivered to a browser can be copied by its users.

## Use Google Drive as the content source

The included JSON files are sample files stored with the website. A Google Apps Script adapter is provided in [`apps-script/Code.gs`](../apps-script/Code.gs). To connect your own Drive content:

1. Make a Drive folder for the site's published content. Put `catalog.json` in its root and put each topic data file at the path in that topic's `drivePath`, for example `subjects/cat-dilr/content.json`. Copy the contents of the matching sample subject JSON into a file at that Drive path.
2. In Google Apps Script, create a project and paste in `apps-script/Code.gs`. Replace `REPLACE_WITH_GOOGLE_DRIVE_FOLDER_ID` with the ID of your published-content folder. The script reads only the catalog and topic files selected through the catalog; it does not edit Drive.
3. Deploy the script as a web app that executes as your account and allows public access. This means the content served by it is public, so include only questions and explanations you want to share. Do not put credentials in the website.
4. Copy the deployed web-app URL into `window.EXAMPATH_CONTENT_ENDPOINT` in `site-config.js`. Leave `window.EXAMPATH_CATALOG_URL` unchanged; the app will request `?action=catalog` and `?action=subject&id=SUBJECT_ID` from the web app.
5. Test from the hosted website. The endpoint must return JSON and allow browser requests from the website's origin. If the browser reports a cross-origin (CORS) error, use a public host or endpoint configured to permit those browser requests.

The `catalog` response has the same shape as `data/catalog.json`. The `subject` response has the same shape as a file in `data/subjects/`. Prepared test question lists can use question IDs from the bank. The website supports a public catalog hosted elsewhere too: set `window.EXAMPATH_CATALOG_URL` to its browser-readable URL and put absolute, browser-readable `dataUrl` values in the catalog.

## Ads, recommendations, and sponsors

The home page includes a clearly labelled Google AdSense placement, separate from tests. The sample does not contain an AdSense account ID or load ad scripts. Configure advertising only after creating your own account and receiving approval. Do not put ads over questions or test controls.

Affiliate recommendations and sponsor cards are populated through the `earning.affiliates` and `earning.sponsors` arrays in `data/catalog.json`. Each entry uses `title`, `description`, and `url`. Add only accurate, relevant links, label affiliate relationships, and clearly identify sponsorships. Confirm that destinations are HTTPS and that your disclosures follow applicable rules. There is no membership, checkout, or payment feature.

## Browser data and accessibility

Completed test history is stored in this browser's local storage. Clearing browser data removes it. No user account or server-side result storage is included. The interface supports keyboard focus, responsive layouts, and reduced-motion preferences.
