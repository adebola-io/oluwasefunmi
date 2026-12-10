import type { Cell } from "retend";
import classes from "./MovieCanvasSearch.module.css";

interface MovieCanvasSearchFieldProps {
  activeOptionId: Cell<string | undefined>;
  inputRef: Cell<HTMLInputElement | null>;
  query: Cell<string>;
  showMatches: Cell<boolean>;
  onFocusChange: (focused: boolean) => void;
  onQueryChange: (query: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onSubmit: () => void;
}

export function MovieCanvasSearchField(props: MovieCanvasSearchFieldProps) {
  const {
    activeOptionId,
    inputRef,
    query,
    showMatches,
    onFocusChange,
    onQueryChange,
    onKeyDown,
    onSubmit,
  } = props;

  const handleInput = (event: Event) => {
    onQueryChange((event.currentTarget as HTMLInputElement).value);
  };
  const handleFocus = () => onFocusChange(true);
  const handleBlur = () => onFocusChange(false);

  return (
    <form class={classes.field} onSubmit--prevent={onSubmit}>
      <button
        type="submit"
        aria-label="Search movies"
        class={classes.iconButton}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" class={classes.icon}>
          <path
            d="m21 21-4.35-4.35m1.35-5.15a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="search"
        value={query}
        placeholder="Search movies"
        aria-label="Search movies"
        aria-autocomplete="list"
        aria-controls="movie-search-results"
        aria-activedescendant={activeOptionId}
        aria-expanded={showMatches}
        role="combobox"
        class={classes.input}
        onInput={handleInput}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={onKeyDown}
      />
    </form>
  );
}
