export const REQUEST_TYPES = ['manifest', 'level playlist', 'audio playlist', 'init', 'fragment'] as const;

export type RequestType = (typeof REQUEST_TYPES)[number];

export interface LoggedRequest {
  type: RequestType;
  track: string;
  url: string;
  bytes: number;
  ms: number;
}
