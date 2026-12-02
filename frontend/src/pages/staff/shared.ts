import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Opt } from '../../components/FormModal';
import type { Course } from '../student/Courses';

export const useCourses = () => useQuery({ queryKey: ['courses'], queryFn: () => api<Course[]>('/courses') });
export const courseOpts = (c?: Course[]): Opt[] => (c ?? []).map(x => ({ value: x.id, label: `${x.code} · ${x.title}` }));
export type RosterRow = { student_id: string; profiles: { id: string; full_name: string; roll_number: string | null } | { id: string; full_name: string; roll_number: string | null }[] | null };
export const prof = (r: RosterRow) => (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles);
export const useRoster = (courseId: string) => useQuery({ queryKey: ['roster', courseId], queryFn: () => api<RosterRow[]>(`/courses/${courseId}/roster`), enabled: !!courseId });
export const toNum = (s: string | undefined) => (s === undefined || s === '' ? undefined : Number(s));
export const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
