import type { JSX } from "retend/jsx-runtime";

interface NoteMetadataExtra {
  date: string;
  dateTime: string;
  category?: string;
}

type NoteMetadataProps = JSX.IntrinsicElements["div"] & NoteMetadataExtra;

export function NoteMetadata(props: NoteMetadataProps) {
  const { date, dateTime, category = "General", ...rest } = props;
  return (
    <div {...rest} class={["note-metadata", rest.class]}>
      <span title={category} class="note-meta-category">
        {category}
      </span>
      <span aria-hidden="true" class="note-meta-separator">
        •
      </span>
      <time dateTime={dateTime} title={date} class="note-meta-date">
        {date}
      </time>
    </div>
  );
}

export function NoteSeparator() {
  return <hr class="note-separator" />;
}
