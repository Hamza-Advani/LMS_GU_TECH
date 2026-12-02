import { adminDb } from '../supabase.js';
import { generatePassword, randomSuffix } from './passwords.js';

export { generatePassword, randomSuffix };

/** Columns that reference profiles(id) without ON DELETE CASCADE/SET NULL; reassigned before an account is deleted. */
const OWNERSHIP: [string, string][] = [
  ['courses', 'created_by'], ['resources', 'created_by'], ['assignments', 'created_by'], ['quizzes', 'created_by'], ['announcements', 'created_by'],
  ['marks', 'entered_by'], ['timetable_slots', 'created_by'], ['attendance', 'marked_by'], ['submissions', 'graded_by'], ['course_enrollments', 'enrolled_by'], ['complaints', 'handled_by'],
];


/** Deletes an auth user (profile and the user's own academic rows cascade) after handing over ownership of content they created. */
export async function deleteAccountSafely(userId: string, newOwnerId: string): Promise<{ error?: string }> {
  for (const [table, col] of OWNERSHIP) {
    const { error } = await adminDb.from(table).update({ [col]: newOwnerId }).eq(col, userId);
    if (error) return { error: `Could not reassign ${table}.${col}: ${error.message}` };
  }
  const { error } = await adminDb.auth.admin.deleteUser(userId);
  return error ? { error: error.message } : {};
}

/** Activating/deactivating also bans/unbans the auth user so existing refresh tokens stop working. */
export async function setAccountActive(userId: string, active: boolean): Promise<{ error?: string }> {
  const { error } = await adminDb.from('profiles').update({ is_active: active }).eq('id', userId);
  if (error) return { error: error.message };
  const ban = await adminDb.auth.admin.updateUserById(userId, { ban_duration: active ? 'none' : '876000h' });
  return ban.error ? { error: ban.error.message } : {};
}
