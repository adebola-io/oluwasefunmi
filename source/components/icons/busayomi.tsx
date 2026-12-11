import type { JSX } from "retend/jsx-runtime";

/** A "B" drawn along the pen path of Busayomi's own capital B. */
export const BusayomiIcon = (props: JSX.IntrinsicElements["svg"]) => {
  const { ...rest } = props;

  return (
    <svg
      aria-hidden="true"
      {...rest}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <title>Busayomi</title>
      <path d="M6.4 21 6.3 20.2 5.6 17.8 5.2 14.7 3.8 8.4 3.4 4.4 3.5 3.9 3.7 3.5 4.1 3.2 4.7 3 5.7 3 6.7 3.1 7.7 3.4 8.5 3.7 9.6 4.2 10.5 4.8 11.2 5.4 12.2 6.4 12.8 7.2 13.2 7.8 13.5 8.4 13.7 9.1 13.9 11.1 15.9 11.6 17.1 12.1 18.3 13 19.5 14.3 20.2 15.6 20.5 16.4 20.6 17.1 20.6 17.8 20.5 18.3 20.3 18.9 20 19.5 19.5 20 18.9 20.4 18.4 20.6 17.6 20.8 13.5 20.8 12.3 20.7 11.3 20.4 10.5 20 9.7 19.3 9.1 18.5 8.7 17.7 8.7 16.9 9 16.4 9.6 16.1 10.3 16.1" />
      <path d="M13.9 11.1 12.9 11.9 12.2 12.2 10.5 12.9 10 12.7" />
    </svg>
  );
};
