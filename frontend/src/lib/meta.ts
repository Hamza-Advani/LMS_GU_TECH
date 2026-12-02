import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export type Meta = { devFixtures: boolean; timezone: string; gradeScale: { min: number; grade: string; points: number }[] };
/** Public, non-sensitive server info. devFixtures is only ever true on a developer machine; it is never true in production. */
export const useMeta = () => useQuery({ queryKey: ['meta'], queryFn: () => api<Meta>('/meta', {}, { auth: false }), staleTime: Infinity, retry: 1 });
