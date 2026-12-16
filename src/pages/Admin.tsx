import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { Icon } from '../components/Icon'
import CodesTab from './admin/CodesTab'
import CoursesTab from './admin/CoursesTab'
import ReviewTab from './admin/ReviewTab'
import UsersTab from './admin/UsersTab'
import ChatTab from './admin/ChatTab'
import SiteTab from './admin/SiteTab'
import AuditTab from './admin/AuditTab'
const TABS: [string, string, string][] = [['codes', 'الأكواد', 'key'], ['courses', 'الدورات', 'book'], ['review', 'المراجعة', 'clipboard'], ['users', 'المستخدمون', 'users'], ['chat', 'الإشراف', 'siren'], ['site', 'الموقع', 'globe'], ['audit', 'المشرفون والسجل', 'shield']]
export default function Admin() {
  const { isAdmin, loading } = useAuth(); const [tab, setTab] = useState('codes')
  if (loading) return null; if (!isAdmin) return <Navigate to="/" replace />
  return <div className="col"><h1>لوحة المشرف</h1><div className="tabs">{TABS.map(([k, l, ic]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon n={ic} s={18} />{l}</button>)}</div>
    {tab === 'codes' && <CodesTab />}{tab === 'courses' && <CoursesTab />}{tab === 'review' && <ReviewTab />}{tab === 'users' && <UsersTab />}{tab === 'chat' && <ChatTab />}{tab === 'site' && <SiteTab />}{tab === 'audit' && <AuditTab />}</div>
}
