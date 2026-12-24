import { NOTES_LIMIT, plainText } from "./domain.ts";

export function notesForAppend(notes: string) {
  return notes && notes.length + 2 < NOTES_LIMIT ? notes + "\n\n" : notes;
}

export function sharedDraft(params: URLSearchParams) {
  const [original, text, url] = ["title", "text", "url"].map(key =>
    plainText(params.get(key) ?? "", NOTES_LIMIT));
  const title = plainText(original.replace(/[\r\n]+/g, " "), 200);
  const notes = [original !== title ? original : "", text !== title ? text : "",
    url !== title && !text.endsWith(url) ? url : ""].filter(Boolean).join("\n\n");
  return { title, notes: plainText(notes, NOTES_LIMIT) };
}
