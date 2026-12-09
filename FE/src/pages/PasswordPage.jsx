import { startTransition, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Button, Field } from '../components/ui';

export default function PasswordPage({ mode = 'forgot' }) {
  useEffect(() => { document.title = `${mode === 'forgot' ? 'Forgot password' : mode === 'change' ? 'Change password' : 'Reset password'} | SplitSmart`; }, [mode]);
  const location = useLocation(), navigate = useNavigate();
  const { logout } = useAuth();
  // Keep the token in memory and remove it from the address bar/history.
  const [token] = useState(() => new URLSearchParams(location.search).get('token') || '');
  const [email,setEmail] = useState(''), [current,setCurrent] = useState('');
  const [password,setPassword] = useState(''), [confirm,setConfirm] = useState('');
  const [busy,setBusy] = useState(false), [error,setError] = useState(''), [message,setMessage] = useState('');
  const forgot = mode === 'forgot', change = mode === 'change';
  useEffect(() => {
    if (mode === 'reset' && location.search) navigate(location.pathname, { replace: true });
  }, [mode, location.search, location.pathname, navigate]);
  async function submit(event) {
    event.preventDefault(); setError(''); setMessage('');
    if (!forgot && password !== confirm) return setError('Passwords do not match.');
    if (!forgot && (password.length < 8 || new TextEncoder().encode(password).length > 72)) return setError('Use at least 8 characters and no more than 72 UTF-8 bytes.');
    setBusy(true);
    try {
      if (forgot) {
        const {data} = await api.post('/auth/forgot-password',{email}); setMessage(data.message);
      } else {
        if (change) await api.put('/auth/me/password',{currentPassword:current,password});
        else await api.post('/auth/reset-password',{token,password});
        startTransition(() => { logout(); navigate('/login',{replace:true,state:{passwordChanged:true}}); });
      }
    } catch(e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto my-12 w-full max-w-lg px-5">
    <div className="panel space-y-5 p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">{forgot?'Forgot your password?':change?'Change password':'Reset password'}</h1>
      <p className="text-sm text-slate-600">{forgot?'Enter your account email to receive a reset link.':change?'Changing your password signs you out on all devices.':'Choose a new password. Reset links expire after 20 minutes and work once.'}</p>
      {mode==='reset'&&!token ? <p role="alert">This reset link is missing its token. <Link className="text-emerald-700 underline" to="/forgot-password">Request a new link</Link>.</p> :
        <form onSubmit={submit} className="space-y-5">
          <fieldset disabled={busy} className="space-y-5">
            {forgot?<Field id="reset-email" label="Email address" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>:
              <>{change&&<Field id="current-password" label="Current password" type="password" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)}/>}
                <Field id="new-password" label="New password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/>
                <Field id="confirm-new-password" label="Confirm new password" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></>}
          </fieldset>
          {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
          {message&&<p role="status" className="text-sm text-emerald-700">{message}</p>}
          <Button disabled={busy} className="w-full">{busy?'Please wait…':forgot?'Send reset link':change?'Change password':'Reset password'}</Button>
        </form>}
      {mode==='reset'&&token&&<Link className="block text-sm text-emerald-700" to="/forgot-password">Request another reset link</Link>}
      <Link className="block text-sm text-emerald-700" to={change?'/dashboard':'/login'}>{change?'Back to dashboard':'Back to login'}</Link>
    </div>
  </section>;
}
