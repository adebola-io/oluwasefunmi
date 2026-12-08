import type { JSX } from "retend/jsx-runtime";

export interface PlaygroundItem {
  path: string;
  title: string;
  description: () => JSX.Element;
  icon: () => JSX.Element;
}

export interface Painting {
  id: number;
  title: string;
  artist: string;
  year: string;
  filename: string;
  description: string;
  medium: string;
  dimensions: string;
  location: string;
  style: string;
  details: string;
  color: string;
}
