export * from './link';
export * from './settings';

export interface MessageResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
