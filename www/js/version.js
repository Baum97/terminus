// Versionsnummer der App. Der Build setzt sie ein (scripts/version.mjs: <Basis>.<Zahl der Commits>);
// ungebaut (Entwicklung in www/) gibt es keine Nummer.
/* global __TERMINUS_VERSION__ */
export const VERSION = typeof __TERMINUS_VERSION__ !== 'undefined' ? __TERMINUS_VERSION__ : { name: 'Entwicklung', code: 0 };
