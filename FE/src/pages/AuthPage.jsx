import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Check, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage, safeNext } from '../lib/api';
import { Brand } from '../components/AppLayout';
import { Button, ErrorState, Field, Loading } from '../components/ui';

export default function AuthPage({ signup = false }) {
  useEffect(() => { document.title = signup ? 'Create account | SplitSmart' : 'Log in | SplitSmart'; }, [signup]);
  const { user, status, error:sessionError, retry, logout, login } = useAuth();
  const location = useLocation(), navigate = useNavigate();
  const next = safeNext(location.state?.from || new URLSearchParams(location.search).get('next'));
  const [values, setValues] = useState({ name:'',email:'',password:'',confirmPassword:'' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  if (status === 'loading') return <Loading label="Checking your session…"/>;
  if (status === 'error') return <div className="mx-auto mt-20 max-w-xl p-5"><ErrorState message={sessionError} onRetry={retry}/><Button variant="secondary" className="mt-4" onClick={logout}>Use a different account</Button></div>;
  if (user) return <Navigate to={next} replace/>;
  const update = event => setValues({ ...values, [event.target.name]:event.target.value });
  async function submit(event) {
    event.preventDefault();
    const invalid = {};
    if (signup && values.name.trim().length < 2) invalid.name = 'Enter at least two characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) invalid.email = 'Enter a valid email address.';
    if (signup ? values.password.length < 8 : !values.password) invalid.password = signup ? 'Use at least 8 characters.' : 'Enter your password.';
    if (signup && new TextEncoder().encode(values.password).length > 72) invalid.password = 'Password is too long. Use no more than 72 UTF-8 bytes.';
    if (signup && values.confirmPassword !== values.password) invalid.confirmPassword = 'Passwords do not match.';
    setErrors(invalid); setError('');
    if (Object.keys(invalid).length) return;
    setBusy(true);
    try {
      if (signup) {
        await api.post('/auth/register', { name:values.name.trim(), email:values.email.trim().toLowerCase(),password:values.password });
        navigate('/login', { replace:true, state:{ from:next, registered:true } });
      } else { await login(values.email,values.password); navigate(next,{replace:true}); }
    } catch(error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  }
  return <div className="min-h-screen bg-white lg:grid lg:grid-cols-2">
    <section className="relative hidden flex-col justify-between overflow-hidden bg-[#103f34] p-12 text-white lg:flex xl:p-16"><div className="text-white [&_a]:text-white"><Brand/></div><div className="relative z-10 py-16"><p className="text-xs font-semibold tracking-[.18em] text-emerald-200">GOOD TIMES. FAIR SHARES.</p><h1 className="mt-6 max-w-lg text-6xl font-medium leading-[1.1] tracking-tight">Share the moment.<br/><span className="text-[#a5d9ba]">Split the rest.</span></h1><p className="mt-7 max-w-sm leading-7 text-emerald-100/75">From a weekend away to the place you call home. Keep shared expenses simple, together.</p><div className="mt-9 space-y-3 text-sm text-emerald-100">{['One place for every group','Clear balances, without the guesswork','Your spending, always in view'].map(text=><p key={text} className="flex items-center gap-3"><Check size={17}/>{text}</p>)}</div></div><p className="flex items-center gap-2 text-xs text-emerald-100/70"><ShieldCheck size={16}/>Your workspace. Connected across devices.</p><div className="pointer-events-none absolute -bottom-48 -right-36 size-[500px] rounded-full border-[60px] border-white/5"/></section>
    <section className="flex flex-col justify-center px-6 py-12 sm:px-12"><div className="mb-12 lg:hidden"><Brand/></div><div className="mx-auto w-full max-w-md"><p className="eyebrow">{signup ? 'START SOMETHING SHARED' : 'WELCOME BACK'}</p><h2 className="mt-4 text-3xl font-semibold tracking-tight">{signup ? 'Create your account' : 'Make yourself at home.'}</h2><p className="mb-8 mt-3 text-slate-500">{signup ? 'A simpler way to manage money together.' : 'Log in to your shared workspace.'}</p>
      {!signup && location.state?.registered && <p role="status" className="mb-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">Account created. Sign in to get started.</p>}
      {!signup && location.state?.passwordChanged && <p role="status" className="mb-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">Password updated. Sign in with your new password.</p>}
      <form noValidate onSubmit={submit} className="space-y-5"><fieldset disabled={busy} className="space-y-5">
        {signup && <Field id="name" name="name" label="Full name" autoComplete="name" value={values.name} onChange={update} error={errors.name} required/>}
        <Field id="email" name="email" label="Email address" type="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={update} error={errors.email} required/>
        <div className="relative"><Field id="password" name="password" label="Password" type={showPassword?'text':'password'} autoComplete={signup?'new-password':'current-password'} value={values.password} onChange={update} error={errors.password} required/><button type="button" className="absolute right-3 top-10 text-slate-400" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
        {signup && <Field id="confirmPassword" name="confirmPassword" label="Confirm password" type="password" autoComplete="new-password" value={values.confirmPassword} onChange={update} error={errors.confirmPassword} required/>}
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? 'Please wait…' : signup?'Create account':'Log in'}</Button>
      </fieldset></form><Link className="mt-4 block text-center text-sm font-semibold text-emerald-700" to="/forgot-password">Forgot password?</Link><p className="mt-7 text-center text-sm text-slate-500">{signup?'Already part of SplitSmart?':'New to SplitSmart?'} <Link className="font-semibold text-emerald-700" state={{from:next}} to={signup?'/login':'/signup'}>{signup?'Log in':'Create an account'}</Link></p>
    </div></section>
  </div>;
}
