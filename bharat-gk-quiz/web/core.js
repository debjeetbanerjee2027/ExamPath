export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export function selectQuestions(questions, count, random = Math.random) {
  if (!Number.isInteger(count) || count < 1 || count > questions.length) {
    throw new RangeError("Question count must be between one and the available question count.");
  }
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

export function scoreTest(questions, answers) {
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;
  for (const question of questions) {
    const answer = answers[question.id];
    if (!answer) unanswered++;
    else if (answer === question.correctAnswer) correct++;
    else incorrect++;
  }
  return { correct, incorrect, unanswered };
}
