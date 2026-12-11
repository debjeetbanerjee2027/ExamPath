import { scoreTest, selectQuestions, escapeHtml } from "./core.js";

const CATALOG_URL = window.EXAMPATH_CATALOG_URL || "./data/catalog.json";
const CONTENT_ENDPOINT = window.EXAMPATH_CONTENT_ENDPOINT || "";
const STORAGE_KEY = "exampath.test-history.v1";
const view = document.querySelector("#view");
const toast = document.querySelector("#toast");
const appState = {
  page: "home",
  catalog: null,
  catalogError: "",
  currentGroup: null,
  currentExam: null,
  currentSubject: null,
  subjectData: null,
  subjectError: "",
  activeTest: null,
  history: loadHistory(),
  timer: 0,
  toastTimer: 0
};

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.warn("Test history could not be loaded:", error);
    return [];
  }
}

function saveHistory(entry) {
  const history = [entry, ...appState.history].slice(0, 100);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    appState.history = history;
  } catch (error) {
    showToast(`Your result is shown, but history could not be saved: ${error.message}`, true);
  }
}

function escape(value) {
  return escapeHtml(value);
}

function showToast(message, isError = false) {
  window.clearTimeout(appState.toastTimer);
  toast.textContent = message;
  toast.classList.toggle("is-error", isError);
  toast.classList.add("is-visible");
  appState.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 4000);
}

function render() {
  document.querySelectorAll("[data-page]").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.page === appState.page);
  });
  view.innerHTML = renderPage();
  view.focus({ preventScroll: true });
  if (appState.page === "test" && appState.activeTest) updateTimer();
}

function renderPage() {
  if (appState.catalogError) return renderError("We could not load the exam list.", appState.catalogError);
  if (!appState.catalog) return `<section class="loading-state" role="status"><span class="spinner"></span><p>Loading exams and topics…</p></section>`;
  switch (appState.page) {
    case "group": return renderGroup();
    case "exam": return renderExam();
    case "topics": return renderTopics();
    case "subject": return renderSubject();
    case "test": return renderTest();
    case "results": return renderResults();
    case "history": return renderHistory();
    case "settings": return renderSettings();
    default: return renderHome();
  }
}

function renderError(title, detail) {
  return `<section class="empty-state"><span class="empty-icon" aria-hidden="true">!</span>
    <h1>${escape(title)}</h1><p>${escape(detail)}</p>
    <button class="button button-outline" data-action="reload-data">Try again</button></section>`;
}

function renderHome() {
  const groups = appState.catalog.groups.map((group) => {
    const examCount = group.exams.length;
    return `<button class="exam-group-card" data-group="${escape(group.id)}">
      <span class="card-symbol" aria-hidden="true">${escape(group.icon || "✦")}</span>
      <span class="card-label">${escape(group.name)}</span><strong>${examCount} exam${examCount === 1 ? "" : "s"}</strong>
      <span class="card-arrow" aria-hidden="true">→</span>
    </button>`;
  }).join("");
  return `<section class="welcome-row">
      <div><span class="eyebrow">INDIA EXAM PREPARATION</span><h1>Choose your exam path.</h1>
      <p>Find your exam, choose a topic, and practise with a test that fits your goals.</p></div>
      <span class="date-pill">${new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span>
    </section>
    <section class="hero">
      <div><span class="hero-kicker">YOUR PREPARATION, YOUR PACE</span><h2>Make every study session count.</h2>
      <p>Build a timed test from a topic or choose a prepared test. Your test history stays in this browser.</p>
      <button class="button button-primary" data-page="topics">Explore topics <span aria-hidden="true">→</span></button></div>
      <div class="hero-art" aria-hidden="true"><span>LEARN</span><strong>✦</strong><span>GROW</span></div>
    </section>
    <div class="section-heading"><div><h2>Browse exam groups</h2><p>Select a group to find its exams and topics.</p></div></div>
    <section class="exam-group-grid">${groups}</section>
    ${renderEarnings()}`;
}

function renderEarnings() {
  const earning = appState.catalog.earning || {};
  const affiliates = Array.isArray(earning.affiliates) ? earning.affiliates : [];
  const sponsors = Array.isArray(earning.sponsors) ? earning.sponsors : [];
  const affiliateBlock = affiliates.length
    ? affiliates.map((item) => renderRecommendation(item, "AFFILIATE", false)).join("")
    : `<div class="earning-note">Study recommendations will appear here when configured.</div>`;
  const sponsorBlock = sponsors.length
    ? sponsors.map((item) => renderRecommendation(item, "SPONSORED", true)).join("")
    : `<div class="earning-note">Sponsor messages will appear here when configured.</div>`;
  return `<section class="earning-grid" aria-label="Site information">
    <article class="earning-panel"><span class="eyebrow">ADVERTISEMENT</span><h2>Ad space</h2>
      <p>Google AdSense can be configured here after your account and site are approved. Ads will not appear during tests.</p></article>
    <article class="earning-panel"><span class="eyebrow">STUDY PICKS</span><h2>Recommended resources</h2><div class="recommendation-list">${affiliateBlock}</div></article>
    <article class="earning-panel"><span class="eyebrow">PARTNERS</span><h2>Featured partners</h2><div class="recommendation-list">${sponsorBlock}</div></article>
    </section>`;
}

function renderRecommendation(item, label, isSponsor) {
  let url = "";
  try {
    const parsed = new URL(item.url);
    if (parsed.protocol === "https:") url = parsed.href;
  } catch (error) {
    console.warn(`Ignoring invalid ${label.toLowerCase()} link:`, error);
  }
  const classes = `recommendation-card${isSponsor ? " sponsor-card" : ""}`;
  const content = `<span class="eyebrow">${label}</span><strong>${escape(item.title || "Study resource")}</strong><span>${escape(item.description || "")}</span>`;
  return url
    ? `<a class="${classes}" href="${escape(url)}" target="_blank" rel="noopener noreferrer sponsored">${content}</a>`
    : `<div class="${classes}">${content}</div>`;
}

function findGroup(groupId) {
  return appState.catalog.groups.find((group) => group.id === groupId);
}

function findExam(examId) {
  for (const group of appState.catalog.groups) {
    const exam = group.exams.find((item) => item.id === examId);
    if (exam) return { group, exam };
  }
  return null;
}

function renderExam() {
  const found = findExam(appState.currentExam);
  if (!found) return renderHome();
  const { group, exam } = found;
  const topics = exam.subjects.map((subject) => `<button class="topic-row" data-subject="${escape(subject.id)}">
    <span class="topic-icon" aria-hidden="true">${escape(subject.icon || "◈")}</span><span class="topic-copy"><strong>${escape(subject.name)}</strong><small>${escape(exam.name)} · ${escape(subject.description || "Choose this topic to start a test.")}</small></span><span aria-hidden="true">→</span>
  </button>`).join("");
  return `<div class="breadcrumbs"><button data-page="home">Home</button><span>/</span><span>${escape(group.name)}</span></div>
    <section class="page-title"><span class="eyebrow">${escape(group.name.toUpperCase())}</span><h1>${escape(exam.name)}</h1>
      <p>${escape(exam.description || "Choose a topic to practise for this exam.")}</p></section>
    <div class="section-heading"><div><h2>Topics</h2><p>Select a subject to build a test or take a prepared test.</p></div></div>
    <section class="topic-list">${topics}</section>`;
}

function renderGroup() {
  const group = findGroup(appState.currentGroup);
  if (!group) return renderHome();
  return `<div class="breadcrumbs"><button data-page="home">Home</button><span>/</span><span>${escape(group.name)}</span></div>
    <section class="page-title"><span class="eyebrow">EXAM GROUP</span><h1>${escape(group.name)}</h1>
      <p>Choose an exam to see its topics and available tests.</p></section>
    <section class="exam-list exam-list-large">${group.exams.map((exam) => `<button class="exam-link" data-exam="${escape(exam.id)}"><span><strong>${escape(exam.name)}</strong><small>${exam.subjects.length} topics</small></span><span aria-hidden="true">→</span></button>`).join("")}</section>`;
}

function renderTopics() {
  const groups = appState.catalog.groups.map((group) => `<section class="topic-group">
    <div class="topic-group-heading"><span class="card-symbol" aria-hidden="true">${escape(group.icon || "✦")}</span><div><h2>${escape(group.name)}</h2><p>${group.exams.length} exam${group.exams.length === 1 ? "" : "s"}</p></div></div>
    <div class="exam-list">${group.exams.map((exam) => `<button class="exam-link" data-exam="${escape(exam.id)}"><span><strong>${escape(exam.name)}</strong><small>${exam.subjects.length} topics</small></span><span aria-hidden="true">→</span></button>`).join("")}</div>
  </section>`).join("");
  return `<section class="page-title"><span class="eyebrow">FIND YOUR SUBJECT</span><h1>Topics</h1><p>Choose an exam to see the topics available for it.</p></section><section class="topic-group-grid">${groups}</section>`;
}

function renderSubject() {
  const subject = getCurrentSubject();
  if (!subject) return renderHome();
  if (appState.subjectError) return renderError(`Could not load ${subject.name}.`, appState.subjectError);
  if (!appState.subjectData) return `<section class="loading-state" role="status"><span class="spinner"></span><p>Loading ${escape(subject.name)} tests…</p></section>`;

  const pool = appState.subjectData.questions || [];
  const prepared = (appState.subjectData.preparedTests || []).map((test) => `<article class="prepared-card">
    <div><span class="tag">PREPARED TEST</span><h3>${escape(test.title)}</h3><p>${test.questions.length} questions · ${test.durationMinutes ? `${test.durationMinutes} minutes` : "No timer"}</p></div>
    <button class="button button-outline button-small" data-prepared="${escape(test.id)}">Start test</button>
  </article>`).join("");
  const bankContent = pool.length
    ? `<form id="build-test-form" class="build-form">
        <div class="field"><label for="question-count">Number of questions</label>
          <input id="question-count" name="count" type="number" min="1" max="1000" value="${Math.min(10, pool.length)}" required></div>
        <div class="field"><label for="test-duration">Test duration in minutes</label>
          <input id="test-duration" name="duration" type="number" min="0" max="180" value="15" required>
          <span class="form-hint">Enter 0 for no time limit. Maximum 180 minutes.</span></div>
        <p class="form-hint">${pool.length} question${pool.length === 1 ? "" : "s"} available. Questions are chosen randomly without repeats. If you request more, we’ll ask before using the available questions.</p>
        <button class="button button-primary" type="submit">Build a test <span aria-hidden="true">→</span></button>
      </form>`
    : `<div class="inline-empty"><strong>No questions available yet</strong><p>The question bank for this topic has not been published.</p></div>`;
  return `<div class="breadcrumbs"><button data-action="back-exam">Back to ${escape(getCurrentExam()?.name || "exam")}</button><span>/</span><span>${escape(subject.name)}</span></div>
    <section class="page-title"><span class="eyebrow">${escape(getCurrentExam()?.name?.toUpperCase() || "TOPIC")}</span><h1>${escape(subject.name)}</h1>
      <p>${escape(subject.description || "Choose how you would like to practise this topic.")}</p></section>
    <section class="choice-grid">
      <article class="choice-panel"><span class="choice-number">01</span><h2>Build a test</h2><p>Choose the question count and time limit. We’ll randomly select questions from this topic.</p>${bankContent}</article>
      <article class="choice-panel"><span class="choice-number">02</span><h2>Take a prepared test</h2><p>Choose a ready-made set for this subject.</p>
        ${prepared ? `<div class="prepared-list">${prepared}</div>` : `<div class="inline-empty"><strong>No prepared tests yet</strong><p>There are no ready-made tests for this topic yet.</p></div>`}
      </article>
    </section>`;
}

function getCurrentExam() {
  return findExam(appState.currentExam)?.exam || null;
}

function getCurrentSubject() {
  return getCurrentExam()?.subjects.find((item) => item.id === appState.currentSubject) || null;
}

async function loadSubject(subject) {
  appState.currentSubject = subject.id;
  appState.subjectData = null;
  appState.subjectError = "";
  appState.page = "subject";
  render();
  try {
    const url = CONTENT_ENDPOINT
      ? `${CONTENT_ENDPOINT}${CONTENT_ENDPOINT.includes("?") ? "&" : "?"}action=subject&id=${encodeURIComponent(subject.id)}`
      : subject.dataUrl;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The content source returned ${response.status}.`);
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    validateSubjectData(data);
    if (appState.currentSubject !== subject.id || appState.page !== "subject") return;
    appState.subjectData = data;
  } catch (error) {
    appState.subjectError = error.message || "The topic content could not be loaded.";
  }
  render();
}

function validateSubjectData(data) {
  if (!data || !Array.isArray(data.questions) || !Array.isArray(data.preparedTests)) {
    throw new Error("The topic data must contain questions and preparedTests arrays.");
  }
  const questionIds = new Map();
  for (const question of data.questions) {
    if (!question.id || !question.question || !question.options || !question.correctAnswer ||
        !["A", "B", "C", "D"].includes(question.correctAnswer) ||
        !["A", "B", "C", "D"].every((key) => typeof question.options[key] === "string" && question.options[key].trim())) {
      throw new Error("A question in this topic has missing or invalid fields.");
    }
    if (questionIds.has(question.id)) throw new Error(`Question ID "${question.id}" is repeated.`);
    questionIds.set(question.id, question);
  }
  for (const test of data.preparedTests) {
    if (!test.id || !test.title || !Array.isArray(test.questions) || !test.questions.length) {
      throw new Error("A prepared test has missing information or no questions.");
    }
    test.questions = test.questions.map((question) => {
      if (typeof question !== "string") return question;
      const found = questionIds.get(question);
      if (!found) throw new Error(`Prepared test "${test.title}" refers to missing question "${question}".`);
      return found;
    });
  }
}

function renderTest() {
  const test = appState.activeTest;
  if (!test) return renderHome();
  const question = test.questions[test.index];
  const selected = test.answers[question.id];
  const choices = ["A", "B", "C", "D"].map((letter) => `<button class="option-button ${selected === letter ? "is-selected" : ""}" data-answer="${letter}" aria-pressed="${selected === letter}">
    <span class="option-letter">${letter}</span><span>${escape(question.options[letter])}</span></button>`).join("");
  const progress = Math.round(((test.index + 1) / test.questions.length) * 100);
  return `<div class="test-topline"><div><span class="eyebrow">${escape(test.subjectName)}</span><h1>${escape(test.title)}</h1></div>
    ${test.durationSeconds > 0 ? `<span class="timer-pill" id="timer" aria-live="polite"></span>` : `<span class="tag">NO TIMER</span>`}</div>
    <div class="progress-label"><span>Question ${test.index + 1} of ${test.questions.length}</span><span>${Object.keys(test.answers).length} answered</span></div>
    <div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div>
    <article class="test-card"><div class="question-meta"><span class="tag">${escape(question.topic || test.subjectName)}</span><span class="tag">${escape(question.difficulty || "Practice")}</span></div>
      <h2>${escape(question.question)}</h2><div class="options-list" role="group" aria-label="Answer choices">${choices}</div>
      <div class="test-controls"><button class="button button-outline" data-action="previous-question" ${test.index === 0 ? "disabled" : ""}>← Previous</button>
        <div class="test-control-right">${test.index < test.questions.length - 1
          ? `<button class="button button-primary" data-action="next-question">Next question →</button>`
          : `<button class="button button-primary" data-action="submit-test">Submit test</button>`}
          ${test.index < test.questions.length - 1 ? `<button class="text-button" data-action="submit-test">Submit test</button>` : ""}</div></div>
    </article>`;
}

function renderResults() {
  const test = appState.activeTest;
  if (!test || !test.result) return renderHome();
  const result = test.result;
  const score = Math.round((result.correct / test.questions.length) * 100);
  const reviews = test.questions.map((question, index) => {
    const answer = test.answers[question.id];
    return `<article class="review-card"><h3>${index + 1}. ${escape(question.question)}</h3>
      <p class="review-answer"><strong>Your answer:</strong> ${answer ? `${answer}. ${escape(question.options[answer])}` : "Not answered"}</p>
      <p class="review-answer"><strong>Correct answer:</strong> ${question.correctAnswer}. ${escape(question.options[question.correctAnswer])}</p>
      ${question.explanation ? `<p class="review-explanation">${escape(question.explanation)}</p>` : ""}</article>`;
  }).join("");
  return `<section class="result-hero"><div><span class="eyebrow">TEST COMPLETE</span><h1>Good work.</h1><p>${escape(test.title)} · ${escape(test.subjectName)}</p></div>
    <div class="score-circle"><strong>${score}%</strong><span>SCORE</span></div></section>
    <section class="result-stats"><article><strong>${result.correct}</strong><span>Correct</span></article><article><strong>${result.incorrect}</strong><span>Incorrect</span></article><article><strong>${result.unanswered}</strong><span>Unanswered</span></article></section>
    <div class="section-heading"><div><h2>Review your answers</h2><p>Check the correct choices and explanations.</p></div></div>
    <section class="review-list">${reviews}</section><div class="result-actions"><button class="button button-primary" data-action="back-to-subject">Try another test</button><button class="button button-outline" data-page="home">Back to exams</button></div>`;
}

function renderHistory() {
  const entries = appState.history.map((item) => `<article class="history-entry">
    <div><strong>${escape(item.title)}</strong><p>${escape(item.examName)} · ${escape(item.subjectName)}</p></div>
    <div class="history-score"><strong>${item.score}%</strong><span>${item.correct}/${item.total} correct</span></div>
    <time>${escape(new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.completedAt)))}</time>
  </article>`).join("");
  return `<section class="page-title"><span class="eyebrow">YOUR PROGRESS</span><h1>Test history</h1><p>Your completed tests are saved only in this browser.</p></section>
    ${entries ? `<section class="history-list">${entries}</section>` : `<section class="empty-state"><span class="empty-icon" aria-hidden="true">◷</span><h2>No completed tests yet</h2><p>Your results will appear here after you complete a test.</p><button class="button button-primary" data-page="topics">Browse topics</button></section>`}`;
}

function renderSettings() {
  return `<section class="page-title"><span class="eyebrow">YOUR PREFERENCES</span><h1>Settings</h1><p>Manage your test history and see how site recommendations are handled.</p></section>
    <article class="settings-panel"><h2>Clear test history</h2><p>This removes saved results from this browser only. It does not change question content.</p>
      <button class="button button-outline" data-action="clear-history">Clear history</button></article>
    <article class="settings-panel"><h2>About recommendations and ads</h2><p>Any affiliate links and sponsors are labelled. Ad space is separate from tests; ads are not shown while taking a test. Google AdSense requires the site owner’s own account and approval.</p></article>`;
}

function startTest(questions, details) {
  if (!questions.length) {
    showToast("There are no questions available for this test.", true);
    return;
  }
  window.clearInterval(appState.timer);
  appState.activeTest = {
    ...details,
    questions,
    answers: {},
    index: 0,
    durationSeconds: Math.max(0, Number(details.durationMinutes) || 0) * 60,
    startedAt: Date.now(),
    result: null
  };
  appState.page = "test";
  render();
  if (appState.activeTest.durationSeconds > 0) {
    appState.timer = window.setInterval(() => {
      const active = appState.activeTest;
      if (!active || appState.page !== "test") return;
      active.durationSeconds = Math.max(0, active.durationSeconds - 1);
      updateTimer();
      if (active.durationSeconds === 0) completeTest(true);
    }, 1000);
  }
}

function updateTimer() {
  const timer = document.querySelector("#timer");
  const remaining = appState.activeTest?.durationSeconds;
  if (!timer || remaining == null) return;
  timer.textContent = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
}

function completeTest(fromTimer = false) {
  const test = appState.activeTest;
  if (!test || test.result) return;
  const unanswered = test.questions.some((question) => !test.answers[question.id]);
  if (unanswered && !fromTimer && !window.confirm("Some questions are unanswered. Submit this test anyway?")) return;
  window.clearInterval(appState.timer);
  test.result = scoreTest(test.questions, test.answers);
  const score = Math.round((test.result.correct / test.questions.length) * 100);
  const exam = getCurrentExam();
  saveHistory({
    title: test.title,
    examName: exam?.name || "Exam",
    subjectName: test.subjectName,
    score,
    correct: test.result.correct,
    total: test.questions.length,
    completedAt: Date.now()
  });
  appState.page = "results";
  render();
  if (fromTimer) showToast("Time is up. Your test has been submitted.");
}

function goToExam(examId) {
  const found = findExam(examId);
  if (!found) return;
  appState.currentExam = examId;
  appState.page = "exam";
  render();
}

function handleClick(event) {
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.dataset.page) {
    if (appState.page === "test" && !appState.activeTest?.result && target.dataset.page !== "test" &&
        !window.confirm("Leave this test? Your answers will not be saved to test history.")) return;
    if (appState.page === "test") window.clearInterval(appState.timer);
    appState.page = target.dataset.page;
    render();
    return;
  }
  if (target.dataset.group) {
    const group = findGroup(target.dataset.group);
    if (group?.exams.length) {
      appState.currentGroup = group.id;
      appState.page = "group";
      render();
    }
    return;
  }
  if (target.dataset.exam) {
    goToExam(target.dataset.exam);
    return;
  }
  if (target.dataset.subject) {
    const subject = getCurrentExam()?.subjects.find((item) => item.id === target.dataset.subject);
    if (subject) loadSubject(subject);
    return;
  }
  if (target.dataset.answer && appState.activeTest) {
    const question = appState.activeTest.questions[appState.activeTest.index];
    appState.activeTest.answers[question.id] = target.dataset.answer;
    render();
    return;
  }
  if (target.dataset.prepared && appState.subjectData) {
    const prepared = appState.subjectData.preparedTests.find((item) => item.id === target.dataset.prepared);
    const subject = getCurrentSubject();
    if (prepared && subject) startTest(prepared.questions, {
      id: prepared.id, title: prepared.title, subjectName: subject.name, durationMinutes: prepared.durationMinutes
    });
    return;
  }
  switch (target.dataset.action) {
    case "previous-question":
      if (appState.activeTest?.index > 0) appState.activeTest.index--;
      render();
      break;
    case "next-question":
      if (appState.activeTest && appState.activeTest.index < appState.activeTest.questions.length - 1) appState.activeTest.index++;
      render();
      break;
    case "submit-test": completeTest(); break;
    case "back-exam": appState.page = "exam"; render(); break;
    case "back-to-subject": loadSubject(getCurrentSubject()); break;
    case "reload-data": loadCatalog(); break;
    case "clear-history":
      if (!window.confirm("Clear all saved test history in this browser? This cannot be undone.")) break;
      try {
        localStorage.removeItem(STORAGE_KEY);
        appState.history = [];
        render();
        showToast("Test history cleared.");
      } catch (error) {
        showToast(`Could not clear test history: ${error.message}`, true);
      }
      break;
  }
}

async function handleSubmit(event) {
  if (event.target.id !== "build-test-form") return;
  event.preventDefault();
  if (!event.target.reportValidity()) return;
  const subject = getCurrentSubject();
  const pool = appState.subjectData?.questions || [];
  const requested = Number(new FormData(event.target).get("count"));
  const durationMinutes = Number(new FormData(event.target).get("duration"));
  if (!subject || !pool.length) return;
  if (requested > pool.length &&
      !window.confirm(`Only ${pool.length} questions are available. Start with all ${pool.length}?`)) return;
  const count = Math.min(requested, pool.length);
  startTest(selectQuestions(pool, count), {
    id: `built-${Date.now()}`, title: `Practice test — ${subject.name}`, subjectName: subject.name, durationMinutes
  });
}

async function loadCatalog() {
  appState.catalog = null;
  appState.catalogError = "";
  render();
  try {
    const url = CONTENT_ENDPOINT
      ? `${CONTENT_ENDPOINT}${CONTENT_ENDPOINT.includes("?") ? "&" : "?"}action=catalog`
      : CATALOG_URL;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`The exam list source returned ${response.status}.`);
    const catalog = await response.json();
    if (catalog.error) throw new Error(catalog.error);
    if (!catalog || !Array.isArray(catalog.groups) || !catalog.groups.length) {
      throw new Error("The exam catalog does not contain any groups.");
    }
    for (const group of catalog.groups) {
      if (!group.id || !group.name || !Array.isArray(group.exams)) {
        throw new Error("An exam group in the catalog is missing required information.");
      }
      for (const exam of group.exams) {
        if (!exam.id || !exam.name || !Array.isArray(exam.subjects)) {
          throw new Error(`An exam in "${group.name}" is missing required information.`);
        }
        for (const subject of exam.subjects) {
          if (!subject.id || !subject.name || (!CONTENT_ENDPOINT && !subject.dataUrl)) {
            throw new Error(`A topic in "${exam.name}" is missing its name or content location.`);
          }
        }
      }
    }
    appState.catalog = catalog;
  } catch (error) {
    appState.catalogError = error.message || "The exam list could not be loaded.";
  }
  render();
}

document.addEventListener("click", handleClick);
document.addEventListener("submit", handleSubmit);
loadCatalog();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.warn("Offline app shell could not be installed:", error);
    });
  });
}
