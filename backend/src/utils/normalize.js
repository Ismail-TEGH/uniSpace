// One rule for catalogue matching (UC-03), used by the seed and by the catalogue service.
// Skills compare by name; courses compare by code, so `CS-301`, `CS 301` and `cs301` are one course.

// Trim, collapse repeated spaces, lower-case: `  Node.JS ` -> `node.js`.
export function normalizeName(text) {
  return String(text).trim().replace(/\s+/g, ' ').toLowerCase();
}

// Lower-case and drop every space and hyphen: `CS-301` -> `cs301`.
export function normalizeCourseCode(text) {
  return String(text)
    .toLowerCase()
    .replace(/[\s-]+/g, '');
}
