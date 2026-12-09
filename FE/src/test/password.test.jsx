import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { api, TOKEN_KEY } from '../lib/api';
import App from '../App';

function mount(path) { return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App/></AuthProvider></MemoryRouter>); }
beforeEach(()=>{
  vi.restoreAllMocks(); localStorage.clear();
  vi.spyOn(api,'get').mockImplementation(async path=>({data:path==='/auth/me'?{user:{id:'u1',name:'Alex',email:'alex@example.test'}}:{groups:[]}}));
  vi.spyOn(api,'post').mockResolvedValue({data:{message:'If an account exists, a reset link will be sent.'}});
  vi.spyOn(api,'put').mockResolvedValue({data:{}});
});
it('sends recovery email and displays a generic acknowledgement',async()=>{
  mount('/forgot-password');const input=userEvent.setup();
  await input.type(screen.getByLabelText('Email address'),'alex@example.test');
  await input.click(screen.getByRole('button',{name:'Send reset link'}));
  expect(api.post).toHaveBeenCalledWith('/auth/forgot-password',{email:'alex@example.test'});
  expect(await screen.findByRole('status')).toHaveTextContent('If an account exists');
});
it('validates confirmation and submits the reset token retained after URL cleanup',async()=>{
  mount('/reset-password?token=reset-token');const input=userEvent.setup();
  await input.type(screen.getByLabelText('New password'),'new-password');
  await input.type(screen.getByLabelText('Confirm new password'),'different-password');
  await input.click(screen.getByRole('button',{name:'Reset password'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('do not match');expect(api.post).not.toHaveBeenCalled();
  await input.clear(screen.getByLabelText('Confirm new password'));await input.type(screen.getByLabelText('Confirm new password'),'new-password');
  await input.click(screen.getByRole('button',{name:'Reset password'}));
  expect(api.post).toHaveBeenCalledWith('/auth/reset-password',{token:'reset-token',password:'new-password'});
  expect(await screen.findByRole('status')).toHaveTextContent('Password updated');
});
it('handles missing reset tokens and server failures',async()=>{
  const view=mount('/reset-password');expect(screen.getByRole('alert')).toHaveTextContent('missing');view.unmount();
  api.post.mockRejectedValueOnce({response:{data:{message:'Reset link expired'}}});
  mount('/reset-password?token=expired');const input=userEvent.setup();
  await input.type(screen.getByLabelText('New password'),'new-password');await input.type(screen.getByLabelText('Confirm new password'),'new-password');
  await input.click(screen.getByRole('button',{name:'Reset password'}));expect(await screen.findByRole('alert')).toHaveTextContent('expired');
});
it('changes a password and clears the current session',async()=>{
  localStorage.setItem(TOKEN_KEY,'test-session');mount('/account-security');const input=userEvent.setup();
  await input.type(await screen.findByLabelText('Current password'),'old-password');
  await input.type(screen.getByLabelText('New password'),'new-password');await input.type(screen.getByLabelText('Confirm new password'),'new-password');
  await input.click(screen.getByRole('button',{name:'Change password',exact:true}));
  expect(api.put).toHaveBeenCalledWith('/auth/me/password',{currentPassword:'old-password',password:'new-password'});
  expect(await screen.findByRole('status')).toHaveTextContent('Password updated');expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
});
