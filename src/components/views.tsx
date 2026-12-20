import { Route } from '@/lib/routes';
import { Btn, Icon } from './ui';
import { AuthForm } from './auth-ui';
import { PortfolioList, PortfolioForm, IdentityView, PubProfile } from './data-ui';
import { PublicCourses, CourseDetail, MyCourses, StudentDash, Learn, TeachDash, TeacherCourses, CourseEditor, AdminUsers, Soon } from './lms';
const AuthV = ({ r }: { r: Route }) => <div className="auth"><h1 style={{ fontSize: 28 }}>{r.title}</h1><p>أهلاً بك في أناناس أكاديمي</p><div className="card"><AuthForm mode={r.key} /></div></div>;
export function View({ r }: { r: Route }) {
  switch (r.view) {
    case 'home': return <><div className="hero"><h1>ابدأ رحلة التصميم</h1><p>دورات تصميم عملية، حصص مصوّرة وتمارين وتقييم من المدرّب في كل خطوة.</p><Btn w href="/signup">أنشئ حسابك</Btn></div><div className="pagehead"><h2 style={{ fontSize: 26 }}>أحدث الدورات</h2><Btn o sm href="/courses/">عرض الكل</Btn></div><PublicCourses limit={6} /></>;
    case 'courses': return <PublicCourses title="استكشاف الدورات" />;
    case 'course': return <CourseDetail />;
    case 'sdash': return <StudentDash />;
    case 'mycourses': return <MyCourses />;
    case 'learn': return <Learn />;
    case 'tdash': return <TeachDash />;
    case 'tcourses': return <TeacherCourses />;
    case 'tedit': return <CourseEditor />;
    case 'ausers': return <AdminUsers />;
    case 'portfolio': return <PortfolioList />;
    case 'pform': return <PortfolioForm />;
    case 'identity': return <IdentityView />;
    case 'pubprofile': return <PubProfile />;
    case 'auth': return ['login', 'signup', 'forgot'].includes(r.key) ? <AuthV r={r} /> : <Soon t={r.title} />;
    default: return <Soon t={r.title} />;
  }
}
