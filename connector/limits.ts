// Per UTC day. Each project also has byte and file limits.
export const perDay = {projects:300,share:100,calls:600};
// Messages from one of the owner's pages
export const perMinute = 240;
export const keepDays = 30;
// Retained revisions per assembly and their combined character budget.
export const earlier = { versions: 20, total: 10_000_000 };
// Pages that follow a draft, and connections that haven't shown their key yet
export const sockets = 6;
export const strangers = 12;
export const greeting = 10_000;
// How long a tool waits for a page, and how long a page may be gone while it builds a new version.
// In the background a large model takes over a minute.
export const answerWait = 50_000;
export const returnWait = 150_000;
// A picture from the app, as base64
export const pictureSize = 1_400_000;
export const day = 86_400_000;
export const today = () => Math.floor(Date.now() / day);
