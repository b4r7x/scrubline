import { REQUEST_TYPES, type LoggedRequest } from '../types';

export interface Total {
  type: string;
  requests: number;
  bytes: number;
}

export function totals(requests: readonly LoggedRequest[]): Total[] {
  const rows = REQUEST_TYPES.map((type) => total(type, requests.filter((request) => request.type === type)));
  rows.push(total('all', requests));
  return rows;
}

function total(type: string, requests: readonly LoggedRequest[]): Total {
  return {
    type,
    requests: requests.length,
    bytes: requests.reduce((sum, request) => sum + request.bytes, 0),
  };
}
