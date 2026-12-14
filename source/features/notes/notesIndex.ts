import type { Note, NotePreviewProps } from "@/shared/types";

/** Every note's title, date and summary, oldest first. */
export async function getNotesIndex() {
  const items: NotePreviewProps[] = [];
  const files = import.meta.glob("@/content/notes/*/page.mdx");

  for (const file in files) {
    const load = files[file] as () => Promise<Note>;
    const note = await load();
    items.push({
      id: note.id,
      title: note.title,
      description: note.description,
      date: note.date,
      dateStr: note.dateStr,
    });
  }

  return items.sort((a, b) => {
    const id1 = a.id?.split("-")[0] ?? "0";
    const id2 = b.id?.split("-")[0] ?? "0";
    return Number(id1) - Number(id2);
  });
}
