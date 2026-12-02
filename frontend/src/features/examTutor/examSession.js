let exam = null;

export function readExamSession() {
  return exam;
}

export function saveExamSession(next) {
  exam = next;
  return exam;
}

export function clearExamSession() {
  exam = null;
}
