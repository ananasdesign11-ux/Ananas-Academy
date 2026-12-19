import { createRoot } from 'react-dom/client'
import { HashRouter, Routes, Route } from 'react-router-dom'
import './styles/app.css'
import './theme'
import { AuthProvider } from './auth'
import Layout from './components/Layout'
import Home from './pages/Home'
import Courses from './pages/Courses'
import Course from './pages/Course'
import { Login, Complete } from './pages/Auth'
import { Profile, Stats, Settings, Contact, Notifications, Verify, Page } from './pages/Account'
import Admin from './pages/Admin'
createRoot(document.getElementById('root')!).render(
  <AuthProvider><HashRouter><Routes><Route element={<Layout />}>
    <Route index element={<Home />} /><Route path="courses" element={<Courses />} /><Route path="course/:id" element={<Course />} />
    <Route path="login" element={<Login />} /><Route path="complete" element={<Complete />} />
    <Route path="profile/:uid?" element={<Profile />} /><Route path="stats" element={<Stats />} /><Route path="settings" element={<Settings />} /><Route path="contact" element={<Contact />} /><Route path="notifications" element={<Notifications />} />
    <Route path="page/:k" element={<Page />} /><Route path="verify/:no" element={<Verify />} /><Route path="admin" element={<Admin />} />
  </Route></Routes></HashRouter></AuthProvider>
)
