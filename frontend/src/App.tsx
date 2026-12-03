import type { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth, type Role } from './lib/auth';
import { CONFIG_ERROR } from './lib/supabase';
import { ErrorState, SplashScreen } from './components/ui';
import { Button } from './components/ui';
import { ConfirmProvider, ToastProvider } from './components/Feedback';
import { Shell } from './components/Shell';
import { ForgotPassword, Login, ResetPassword } from './pages/Auth';
import { About, Contact, Help } from './pages/Public';
import { StudentDashboard } from './pages/dashboards/StudentDashboard';
import { TeacherDashboard } from './pages/dashboards/TeacherDashboard';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { CourseDetail, Courses } from './pages/student/Courses';
import { Timetable } from './pages/student/Timetable';
import { Attendance } from './pages/student/Attendance';
import { Results } from './pages/student/Results';
import { Assignments } from './pages/student/Assignments';
import { CalendarPage } from './pages/shared/Calendar';
import { NotificationsPage } from './pages/shared/Notifications';
import { ProfilePage } from './pages/shared/Profile';
import { AttendanceMarking } from './pages/staff/AttendanceMarking';
import { MarksEntry } from './pages/staff/MarksEntry';
import { AssignmentsManage } from './pages/staff/AssignmentsManage';
import { Materials } from './pages/staff/Materials';
import { Announcements } from './pages/staff/Announcements';
import { StudentsAdmin, TeachersAdmin } from './pages/admin/People';
import { CalendarAdmin, CoursesAdmin, Enrollments, TimetableAdmin } from './pages/admin/Academics';
import { SampleAccounts } from './pages/admin/SampleAccounts';
import { ActivityLog } from './pages/admin/ActivityLog';

/** Signed-in gate: shows a branded loader, an error with retry, or the app. Unauthenticated users go to /login. */
function Protected({ children }: { children: ReactNode }) {
  const { session, profile, loading, profileError, signOut } = useAuth();
  const loc = useLocation();
  if (loading) return <SplashScreen />;
  if (!session) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (!profile) return <div className="splash"><ErrorState message={profileError || 'Your account profile is not set up. Contact the administrator.'} onRetry={() => location.reload()} /><Button onClick={signOut}>Sign out</Button></div>;
  return <>{children}</>;
}
/** Role gate for a group of routes; anyone else is sent to their own home. */
function RoleRoute({ roles }: { roles: Role[] }) {
  const { profile } = useAuth();
  return roles.includes(profile!.role) ? <Outlet /> : <Navigate to="/" replace />;
}
function Home() {
  const { profile } = useAuth();
  return profile!.role === 'admin' ? <AdminDashboard /> : profile!.role === 'teacher' ? <TeacherDashboard /> : <StudentDashboard />;
}
/** Same URL, different screen per role (an omitted role is sent home). */
function ByRole({ student, teacher, admin }: { student?: ReactNode; teacher?: ReactNode; admin?: ReactNode }) {
  const { profile } = useAuth();
  return <>{({ student, teacher, admin })[profile!.role] ?? <Navigate to="/" replace />}</>;
}
function RoleRedirect({ student, teacher, admin }: { student?: string; teacher?: string; admin?: string }) {
  const { profile } = useAuth();
  return <Navigate to={({ student, teacher, admin })[profile!.role] ?? '/'} replace />;
}

export default function App() {
  if (CONFIG_ERROR) return <div className="splash"><ErrorState message={CONFIG_ERROR} /></div>;
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/help" element={<Help />} />
            <Route element={<Protected><Shell /></Protected>}>
              <Route index element={<Home />} />
              <Route path="profile" element={<ProfilePage />} />

              <Route path="courses" element={<ByRole student={<Courses />} teacher={<Courses />} admin={<Navigate to="/admin/courses" replace />} />} />
              <Route path="courses/:id" element={<ByRole student={<CourseDetail />} teacher={<CourseDetail />} admin={<Navigate to="/admin/courses" replace />} />} />
              <Route path="timetable" element={<ByRole student={<Timetable />} teacher={<Timetable />} admin={<Navigate to="/admin/timetable" replace />} />} />
              <Route path="calendar" element={<ByRole student={<CalendarPage />} teacher={<CalendarPage />} admin={<Navigate to="/admin/calendar" replace />} />} />
              <Route path="notifications" element={<ByRole student={<NotificationsPage />} teacher={<NotificationsPage />} />} />
              <Route path="assignments" element={<ByRole student={<Assignments />} teacher={<Navigate to="/teach/assignments" replace />} admin={<Navigate to="/admin/assignments" replace />} />} />

              <Route element={<RoleRoute roles={['student']} />}>
                <Route path="attendance" element={<Attendance />} />
                <Route path="results" element={<Results />} />
              </Route>

              <Route path="teach" element={<RoleRoute roles={['teacher']} />}>
                <Route path="attendance" element={<AttendanceMarking />} />
                <Route path="marks" element={<MarksEntry />} />
                <Route path="assignments" element={<AssignmentsManage />} />
                <Route path="materials" element={<Materials />} />
                <Route path="announcements" element={<Announcements />} />
              </Route>

              <Route path="admin" element={<RoleRoute roles={['admin']} />}>
                <Route index element={<Navigate to="/" replace />} />
                <Route path="students" element={<StudentsAdmin />} />
                <Route path="teachers" element={<TeachersAdmin />} />
                <Route path="sample-accounts" element={<SampleAccounts />} />
                <Route path="courses" element={<CoursesAdmin />} />
                <Route path="enrollments" element={<Enrollments />} />
                <Route path="timetable" element={<TimetableAdmin />} />
                <Route path="attendance" element={<AttendanceMarking />} />
                <Route path="marks" element={<MarksEntry />} />
                <Route path="assignments" element={<AssignmentsManage />} />
                <Route path="materials" element={<Materials />} />
                <Route path="announcements" element={<Announcements />} />
                <Route path="calendar" element={<CalendarAdmin />} />
                <Route path="activity" element={<ActivityLog />} />
              </Route>

              {/* convenience redirects between role-specific locations */}
              <Route path="manage" element={<RoleRedirect admin="/admin/students" teacher="/teach/attendance" student="/" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
