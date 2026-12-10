import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { api, safeNext, TOKEN_KEY } from '../lib/api';
import App from '../App';

const user = {id:'u1',name:'Alex Morgan',email:'alex@example.test'};
const group = {_id:'g1',name:'Weekend away',purpose:'trip',members:[{_id:'u1',name:'Alex Morgan'},{_id:'u2',name:'Priya'}],createdBy:{_id:'u1'},expenses:[{_id:'e1',title:'Train tickets',category:'Travel',amount:100,paidBy:{_id:'u1',name:'Alex Morgan'},splits:[{user:'u1',amount:50},{user:'u2',amount:50}],createdAt:'2026-11-01'}],payments:[{fromId:'u2',toId:'u1',amount:20}]};
function mount(path='/dashboard') { return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App/></AuthProvider></MemoryRouter>); }
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api,'get').mockImplementation(async path => ({data:path==='/auth/me'?{user}:{groups:[group]}}));
  vi.spyOn(api,'post').mockResolvedValue({data:{token:'test-token',user}});
});

describe('authentication and connected workspace',()=>{
  it('shows a public landing page and opens login only when requested',async()=>{
    mount('/');
    expect(screen.getByRole('heading',{level:1})).toHaveTextContent('Split expenses.');
    expect(screen.getByRole('link',{name:'Get started'})).toHaveAttribute('href','/signup');
    expect(api.get).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('link',{name:'Log in'}));
    await screen.findByRole('heading',{name:'Make yourself at home.'});
  });
  it('protects group routes and preserves the destination through login',async()=>{
    mount('/groups/g1');
    await screen.findByRole('heading',{name:'Make yourself at home.'});
    const input=userEvent.setup();
    await input.type(screen.getByLabelText('Email address'),'alex@example.test');
    await input.type(screen.getByLabelText('Password',{exact:true}),'test-password');
    await input.click(screen.getByRole('button',{name:'Log in',exact:true}));
    await screen.findByRole('heading',{name:'Weekend away'});
    expect(api.post).toHaveBeenCalledWith('/auth/login',{email:'alex@example.test',password:'test-password'});
    expect(localStorage.getItem(TOKEN_KEY)).toBe('test-token');
    expect(screen.getAllByText('₹30.00',{selector:'strong'})).toHaveLength(2);
  });
  it('restores a session from the API and renders real group data',async()=>{
    localStorage.setItem(TOKEN_KEY,'saved-token');mount();
    await screen.findByRole('heading',{name:'Good to see you, Alex'});
    expect(await screen.findByRole('heading',{name:'Weekend away'})).toBeInTheDocument();
    expect(screen.getByText('₹30.00')).toBeInTheDocument();
  });
  it('keeps a session on network failure and allows retry',async()=>{
    localStorage.setItem(TOKEN_KEY,'saved-token');
    api.get.mockRejectedValueOnce(new Error('offline'));mount();
    await screen.findByRole('alert');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('saved-token');
    await userEvent.click(screen.getByRole('button',{name:'Try again'}));
    await screen.findByRole('heading',{name:'Good to see you, Alex'});
  });
  it('clears expired sessions instead of displaying cached financial data',async()=>{
    localStorage.setItem(TOKEN_KEY,'expired');
    api.get.mockRejectedValueOnce({response:{status:401}});mount();
    await screen.findByRole('heading',{name:'Make yourself at home.'});
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });
  it('validates signup before calling the server',async()=>{
    mount('/signup');const input=userEvent.setup();
    await screen.findByRole('heading',{name:'Create your account'});
    await input.type(screen.getByLabelText('Full name'),'Alex');
    await input.type(screen.getByLabelText('Email address'),'alex@example.test');
    await input.type(screen.getByLabelText('Password',{exact:true}),'password123');
    await input.type(screen.getByLabelText('Confirm password'),'different');
    await input.click(screen.getByRole('button',{name:'Create account'}));
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });
  it('shows API errors and refreshes successfully',async()=>{
    localStorage.setItem(TOKEN_KEY,'saved-token');
    api.get.mockImplementation(async path=>{if(path==='/auth/me')return{data:{user}};throw new Error('offline');});
    mount('/groups');await screen.findByRole('alert');
    api.get.mockResolvedValue({data:{groups:[group]}});
    await userEvent.click(screen.getByRole('button',{name:'Try again'}));
    await screen.findByRole('heading',{name:'Weekend away'});
  });
  it('searches groups and clears financial data on logout',async()=>{
    localStorage.setItem(TOKEN_KEY,'saved-token');mount('/groups');
    await screen.findByRole('heading',{name:'Weekend away'});
    await userEvent.type(screen.getByLabelText('Search groups'),'missing');
    expect(screen.getByText('No matching groups')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button',{name:'Sign out'}));
    await screen.findByRole('heading',{name:'Make yourself at home.'});
    expect(screen.queryByText('Weekend away')).not.toBeInTheDocument();
  });
  it('restricts post-login redirects to local paths',()=>{
    expect(safeNext('https://example.com')).toBe('/dashboard');
    expect(safeNext('//example.com')).toBe('/dashboard');
    expect(safeNext('/\\example.com')).toBe('/dashboard');
    expect(safeNext('/groups/g1')).toBe('/groups/g1');
  });
});
