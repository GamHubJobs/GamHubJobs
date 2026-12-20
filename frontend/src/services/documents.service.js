// Saved CVs, cover letters, career progress (/api/documents) and interview practice (/api/practice).
// Each "source" is what the self-saving editor needs: a key, how to load, and how to save.
import { del, enc, get, post, put } from './http.js';

const source = (path) => ({ key: path, load: () => get(path), save: (body) => put(path, body) });
export const draft = (kind) => source(`/documents/${kind}`); // "cv" or "career"
export const letter = (id) => source(`/documents/letters/${id}`);
export const practiceSession = (id) => source(`/practice/${id}`);

export const letters = () => get('/documents/letters');
export const createLetter = (data) => post('/documents/letters', { data });
export const getLetter = (id) => get(`/documents/letters/${id}`);
export const removeLetter = (id) => del(`/documents/letters/${id}`);

export const practice = () => get('/practice');
export const practiceForJob = (slug) => get(`/practice/job/${enc(slug)}`);
export const startPractice = (slug, data) => post(`/practice/job/${enc(slug)}`, { data });
export const clearPractice = (slug) => del(`/practice/job/${enc(slug)}`);
export const getPractice = (id) => get(`/practice/${id}`);
export const finishPractice = (id, body) => put(`/practice/${id}`, body);
export const removePractice = (id) => del(`/practice/${id}`);
