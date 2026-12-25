/** Asks the worker to fetch and unpack a picture. */
export interface OpenPicture {
  kind: "open";
  id: number;
  url: string;
  maxW: number;
  maxH: number;
  hasAlpha: boolean;
}

/** Asks for some rows of an open picture, top row first. */
export interface ReadRows {
  kind: "rows";
  id: number;
  y: number;
  rows: number;
}

/** Lets the worker drop a picture and start on the next. */
export interface ClosePicture {
  kind: "close";
  id: number;
}

export type PictureRequest = OpenPicture | ReadRows | ClosePicture;

export type PictureReply =
  | { kind: "opened"; id: number; width: number; height: number }
  | { kind: "rows"; id: number; pixels: ArrayBuffer }
  | { kind: "failed"; id: number };
