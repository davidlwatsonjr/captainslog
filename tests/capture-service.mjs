// Only resolved by the isolated capture build. Never contact Firebase or Calendar.
export const app = {}, auth = {}, configured = true, apiBase = '';
export const isEmailLink = () => false;
export const onAuthStateChanged = (_, cb) => { cb({uid:'fixture'}); };
export const getFirestore = () => ({});
export const doc = (_, ...path) => path.includes('shortcuts') ? path.at(-1) : 'settings', query = () => 'shortcuts';
export const collection = orderByStub, orderBy = orderByStub;
function orderByStub() {}
export function onSnapshot(ref, _, cb) {
  cb({ metadata: {fromCache:false}, data: () => ({autoCaptureLocation:false}),
    docs: ref === 'shortcuts' ? [{ id:'sample', data: () => ({title:'Morning walk',autoLog:true,order:1,defaultDurationMinutes:15}) }] : [] });
  return () => {};
}
export class ApiError extends Error {}
export async function api(path, method, payload) {
  if (path === 'calendars') return [{id:'primary', name:'Personal calendar'}];
  if (path === 'events' && method === 'POST') {
    const writes = JSON.parse(sessionStorage.writes || '[]');
    writes.push(payload.event);
    sessionStorage.writes = JSON.stringify(writes);
    return {summary:payload.event.summary, htmlLink:'https://calendar.google.com/'};
  }
  if (method === 'DELETE' && ['connection', 'account'].includes(path)) return record(path);
  throw Error('Unexpected API call');
}
// Destructive calls are only recorded, so tests can assert exactly what was requested.
function record(action) {
  sessionStorage.removed = JSON.stringify([...JSON.parse(sessionStorage.removed || '[]'), action]);
}
export const deleteDoc = async id => record('shortcut:' + id);
export const signOut = async () => record('sign-out');
function unavailable() { throw Error('Unavailable in fixture'); }
export {unavailable as login, unavailable as savedEmail, unavailable as sendEmailLink,
 unavailable as finishEmailLink, unavailable as connect, unavailable as serverTimestamp, unavailable as setDoc,
 unavailable as addDoc, unavailable as updateDoc};
