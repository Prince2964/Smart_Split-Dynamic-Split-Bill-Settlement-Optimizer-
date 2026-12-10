import { Navigate, Outlet, Route, Routes, useLocation, Link } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { Button, EmptyState, ErrorState, Loading } from './components/ui';
import AppLayout from './components/AppLayout';
import AuthPage from './pages/AuthPage';
import Landing from './pages/Landing';
import PasswordPage from './pages/PasswordPage';
import Dashboard from './pages/Dashboard';
import Groups from './pages/Groups';
import GroupDetail from './pages/GroupDetail';
import PaymentSettings from './pages/PaymentSettings';
import CreateGroup from './pages/CreateGroup';
import Invitations, { JoinInvitation } from './pages/Invitations';

export function ProtectedRoute() {
  const { user, status, error, retry, logout } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loading label="Checking your session…"/>;
  if (status === 'error') return <div className="mx-auto mt-20 max-w-xl p-5"><ErrorState message={error} onRetry={retry}/><Button className="mt-4" variant="secondary" onClick={logout}>Back to login</Button></div>;
  return user ? <Outlet/> : <Navigate to="/login" replace state={{from:location.pathname+location.search}}/>;
}
export default function App() {
  return <Routes>
    <Route path="/" element={<Landing/>}/>
    <Route path="/forgot-password" element={<PasswordPage key="forgot"/>}/>
    <Route path="/reset-password" element={<PasswordPage key="reset" mode="reset"/>}/>
    <Route path="/login" element={<AuthPage key="login"/>}/>
    <Route path="/signup" element={<AuthPage key="signup" signup/>}/>
    <Route element={<ProtectedRoute/>}><Route element={<AppLayout/>}>
      <Route path="dashboard" element={<Dashboard/>}/>
      <Route path="groups" element={<Groups/>}/>
      <Route path="groups/new" element={<CreateGroup/>}/>
      <Route path="groups/:groupId" element={<GroupDetail/>}/>
      <Route path="account-security" element={<PasswordPage key="change" mode="change"/>}/>
      <Route path="payment-settings" element={<PaymentSettings/>}/>
      <Route path="invitations" element={<Invitations/>}/>
      <Route path="join" element={<JoinInvitation/>}/>
      <Route path="invitation.html" element={<JoinInvitation/>}/>
    </Route></Route>
    <Route path="*" element={<EmptyState title="This page wandered off" description="Let's get you back to your workspace." action={<Link className="btn btn-primary mt-5" to="/dashboard">Go to dashboard</Link>}/>}/>
  </Routes>;
}
