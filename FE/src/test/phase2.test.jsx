import {beforeEach,expect,it,vi} from 'vitest';
import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {AuthProvider} from '../context/AuthContext';
import {api,TOKEN_KEY} from '../lib/api';
import App from '../App';

const admin={id:'u1',name:'Alex',email:'alex@example.test'};
const members=[{_id:'u1',name:'Alex'},{_id:'u2',name:'Priya'}];
let group,viewer;
it('validates and saves a budget when creating a group',async()=>{
  mount('/groups/new');const input=userEvent.setup();await screen.findByLabelText('Group name');
  await input.type(screen.getByLabelText('Group name'),'Budget trip');await input.type(screen.getByLabelText('Overall budget (₹)'),'100');await input.type(screen.getByLabelText('Food budget (₹)'),'120');
  await input.click(screen.getByRole('button',{name:'Create group',exact:true}));expect(await screen.findByRole('alert')).toHaveTextContent('cannot exceed');expect(api.post).not.toHaveBeenCalled();
  await input.clear(screen.getByLabelText('Food budget (₹)'));await input.type(screen.getByLabelText('Food budget (₹)'),'80');api.post.mockResolvedValueOnce({data:{group:{_id:'g1'}}});
  await input.click(screen.getByRole('button',{name:'Create group',exact:true}));await screen.findByRole('heading',{name:'Our home'});
  expect(api.post).toHaveBeenCalledWith('/groups',expect.objectContaining({budget:{total:100,categories:{Travel:0,'Hotel / Stay':0,Food:80,Activities:0}}}));
  expect(screen.getByRole('button',{name:'Sign out'})).toHaveTextContent('Log out');
});
function mount(path='/groups/g1') {localStorage.setItem(TOKEN_KEY,'test');return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App/></AuthProvider></MemoryRouter>);}
beforeEach(()=>{
  vi.restoreAllMocks();viewer=admin;
  group={_id:'g1',name:'Our home',purpose:'household',createdBy:'u1',members,expenses:[],budget:{total:500,categories:{}},payments:[],ledgerVersion:0};
  vi.spyOn(api,'get').mockImplementation(async path=>({data:path==='/auth/me'?{user:viewer}:path==='/groups/invitations/mine'?{incoming:[{id:'i1',groupName:'Trip',invitedByName:'Sam',status:'pending',expiresAt:'2030-01-01'}],sent:[]}:{groups:[structuredClone(group)]}}));
  vi.spyOn(api,'post').mockResolvedValue({data:{}});vi.spyOn(api,'put').mockResolvedValue({data:{}});vi.spyOn(api,'delete').mockResolvedValue({data:{}});
});
it('validates custom shares then saves and refreshes persistent expense data',async()=>{
  mount();await screen.findByRole('heading',{name:'Our home'});const input=userEvent.setup();
  await input.click(screen.getByRole('button',{name:'Add expense',exact:true}));
  await input.type(screen.getByLabelText('Expense title'),'Dinner');await input.type(screen.getByLabelText('Amount (₹)'),'100');
  await input.selectOptions(screen.getByLabelText('Split method'),'custom');
  await input.type(screen.getByLabelText('Alex share'),'30');await input.type(screen.getByLabelText('Priya share'),'60');
  await input.click(screen.getByRole('button',{name:'Save expense'}));expect(await screen.findByRole('alert')).toHaveTextContent('add up');expect(api.post).not.toHaveBeenCalled();
  await input.clear(screen.getByLabelText('Priya share'));await input.type(screen.getByLabelText('Priya share'),'70');
  api.post.mockImplementationOnce(async(path,body)=>{group.expenses.push({...body,_id:'e1',createdBy:'u1',paidBy:members[0]});return{data:{}};});
  await input.click(screen.getByRole('button',{name:'Save expense'}));
  await screen.findByText('Dinner');expect(api.post).toHaveBeenCalledWith('/group-expenses/g1',expect.objectContaining({amount:100,splits:[{user:'u1',amount:30},{user:'u2',amount:70}]}));
});
it('keeps edits when an API save fails and retries successfully',async()=>{
  group.expenses=[{_id:'e1',title:'Rent',amount:100,category:'Rent',paidBy:members[0],createdBy:'u1',splits:[{user:'u1',amount:100}]}];
  mount();const input=userEvent.setup();await input.click(await screen.findByRole('button',{name:'Edit Rent'}));
  await input.clear(screen.getByLabelText('Expense title'));await input.type(screen.getByLabelText('Expense title'),'Updated rent');
  api.put.mockRejectedValueOnce({response:{data:{message:'Please retry'}}});await input.click(screen.getByRole('button',{name:'Save expense'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry');expect(screen.getByLabelText('Expense title')).toHaveValue('Updated rent');
  await input.click(screen.getByRole('button',{name:'Save expense'}));await waitFor(()=>expect(screen.queryByLabelText('Expense title')).not.toBeInTheDocument());
});
it('hides admin and other creators’ mutation controls from members',async()=>{
  viewer={id:'u2',name:'Priya'};group.expenses=[{_id:'e1',title:'Rent',amount:10,createdBy:'u1',paidBy:members[0],splits:[]}];
  mount();await screen.findByText('Rent');
  for(const name of ['Edit Rent','Delete Rent','Edit budget','Create invitation link'])expect(screen.queryByRole('button',{name})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Add expense',exact:true})).toBeInTheDocument();
});
it('requires confirmation before expense deletion and refreshes afterward',async()=>{
  group.expenses=[{_id:'e1',title:'Rent',amount:10,createdBy:'u1',paidBy:members[0],splits:[]}];
  mount();const input=userEvent.setup();await input.click(await screen.findByRole('button',{name:'Delete Rent'}));expect(api.delete).not.toHaveBeenCalled();
  api.delete.mockImplementationOnce(async()=>{group.expenses=[];return{data:{}};});await input.click(screen.getByRole('button',{name:'Confirm delete'}));
  await screen.findByText('A fresh start');expect(api.delete).toHaveBeenCalledWith('/group-expenses/g1/e1',undefined);
});
it('shows member balance conflicts without removing the member',async()=>{
  mount();await screen.findByRole('heading',{name:'Our home'});const input=userEvent.setup();
  await input.click(screen.getByRole('button',{name:'Remove Priya'}));api.delete.mockRejectedValueOnce({response:{data:{message:'Settle this member’s balance before removing them'}}});
  await input.click(screen.getByRole('button',{name:'Confirm removal'}));expect(await screen.findByRole('alert')).toHaveTextContent('Settle this member');expect(screen.getByRole('button',{name:'Remove Priya'})).toBeInTheDocument();
});
it('submits numeric budget limits and reflects the saved total',async()=>{
  mount();const input=userEvent.setup();await input.click(await screen.findByRole('button',{name:'Edit budget'}));
  await input.clear(screen.getByLabelText('Overall budget (₹)'));await input.type(screen.getByLabelText('Overall budget (₹)'),'800');
  api.put.mockImplementationOnce(async(path,body)=>{group.budget=body;return{data:{}};});await input.click(screen.getByRole('button',{name:'Save budget'}));
  await screen.findByText(/of ₹800.00/);expect(api.put).toHaveBeenCalledWith('/groups/g1/budget',expect.objectContaining({total:800}));
});
it('records only the due recurring occurrence',async()=>{
  group.expenses=[{_id:'e1',title:'Rent',amount:10,createdBy:'u1',paidBy:members[0],splits:[],isRecurring:true,frequency:'monthly',nextDueDate:'2020-01-01'}];
  mount();await userEvent.click(await screen.findByRole('button',{name:'Record next occurrence: Rent'}));
  expect(api.post).toHaveBeenCalledWith('/group-expenses/g1/e1/generate',{dueDate:'2020-01-01'});
});
it('accepts an incoming invitation and navigates into the refreshed group',async()=>{
  api.post.mockResolvedValueOnce({data:{groupId:'g1'}});mount('/invitations');await userEvent.click(await screen.findByRole('button',{name:'Accept'}));
  await screen.findByRole('heading',{name:'Our home'});expect(api.post).toHaveBeenCalledWith('/groups/invitations/i1/respond',{action:'accept'});
});
it('converts generated invitation links to the React join route',async()=>{
  api.post.mockResolvedValueOnce({data:{invitation:{inviteUrl:'https://example.test/invitation.html?token=test123'}}});mount();
  await userEvent.click(await screen.findByRole('button',{name:'Create invitation link'}));
  const copy=vi.fn().mockResolvedValue();Object.defineProperty(navigator,'clipboard',{value:{writeText:copy},configurable:true});
  await userEvent.click(await screen.findByRole('button',{name:'Copy link'}));
  expect(copy).toHaveBeenCalledWith(window.location.origin+'/join?token=test123');
});
it('rejects a recurring date that would repeat the first expense immediately',async()=>{
  mount();await screen.findByRole('heading',{name:'Our home'});const input=userEvent.setup();
  await input.click(screen.getByRole('button',{name:'Add expense',exact:true}));await input.type(screen.getByLabelText('Expense title'),'Rent');await input.type(screen.getByLabelText('Amount (₹)'),'100');await input.click(screen.getByLabelText('Repeat this expense'));
  await input.clear(screen.getByLabelText('First expense date'));await input.type(screen.getByLabelText('First expense date'),'2026-01-01');await input.clear(screen.getByLabelText('Next occurrence'));await input.type(screen.getByLabelText('Next occurrence'),'2026-01-01');
  await input.click(screen.getByRole('button',{name:'Save expense'}));expect(await screen.findByRole('alert')).toHaveTextContent('after the first expense date');expect(api.post).not.toHaveBeenCalled();
});
it('previews and accepts a token invitation through the legacy email route',async()=>{
  api.get.mockImplementation(async path=>({data:path==='/auth/me'?{user:admin}:path.startsWith('/groups/invitation/')?{group:{name:'Invited group',creatorName:'Sam',memberCount:2},invitation:{type:'link'}}:{groups:[group]}}));
  api.post.mockResolvedValueOnce({data:{groupId:'g1'}});mount('/invitation.html?token=sample-token');
  await userEvent.click(await screen.findByRole('button',{name:'Join group',exact:true}));await screen.findByRole('heading',{name:'Our home'});expect(api.post).toHaveBeenCalledWith('/groups/join',{token:'sample-token'});
});

it('offers all categories and saves a custom category',async()=>{
  mount();const input=userEvent.setup();await input.click(await screen.findByRole('button',{name:'Add expense',exact:true}));
  expect(screen.getByRole('option',{name:'Travel',exact:true})).toBeInTheDocument();
  expect(screen.getByRole('option',{name:'Groceries',exact:true})).toBeInTheDocument();
  await input.selectOptions(screen.getByLabelText('Category'),'Travel');expect(screen.getByLabelText('Category')).toHaveValue('Travel');
  await input.selectOptions(screen.getByLabelText('Category'),'__custom');
  await input.type(screen.getByLabelText('Custom category'),'Museum');await input.type(screen.getByLabelText('Expense title'),'Tickets');await input.type(screen.getByLabelText('Amount (₹)'),'20');
  await input.click(screen.getByRole('button',{name:'Save expense'}));
  expect(api.post).toHaveBeenCalledWith('/group-expenses/g1',expect.objectContaining({category:'Museum'}));
});
it('shares invitation through the native sheet and copies the same link',async()=>{
  const input=userEvent.setup();const share=vi.fn().mockResolvedValue();Object.defineProperty(navigator,'share',{value:share,configurable:true});
  const copy=vi.spyOn(navigator.clipboard,'writeText').mockResolvedValue();
  api.post.mockResolvedValue({data:{invitation:{inviteUrl:'https://example.test/join?token=test-token'}}});
  mount();await input.click(await screen.findByRole('button',{name:'Create invitation link'}));
  expect(screen.queryByLabelText('Shareable invitation link')).not.toBeInTheDocument();
  await input.click(await screen.findByRole('button',{name:'Share invitation'}));
  expect(share).toHaveBeenCalledWith(expect.objectContaining({url:window.location.origin+'/join?token=test-token'}));
  await input.click(screen.getByRole('button',{name:'Copy link'}));expect(copy).toHaveBeenCalledWith(window.location.origin+'/join?token=test-token');
  share.mockRejectedValueOnce(Object.assign(new Error('cancelled'),{name:'AbortError'}));
  await input.click(screen.getByRole('button',{name:'Share invitation'}));expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  Object.defineProperty(navigator,'share',{value:undefined,configurable:true});
  await input.click(screen.getByRole('button',{name:'Share invitation'}));expect(copy).toHaveBeenCalledTimes(2);
  copy.mockRejectedValueOnce(new Error('denied'));await input.click(screen.getByRole('button',{name:'Copy link'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('manually');
  expect(screen.getByLabelText('Shareable invitation link')).toHaveValue(window.location.origin+'/join?token=test-token');
});

it('keeps existing data visible when a background refresh fails',async()=>{
  mount();const input=userEvent.setup();await screen.findByRole('heading',{name:'Our home'});
  api.get.mockRejectedValueOnce({response:{data:{message:'Server temporarily unavailable'}}});
  await input.click(screen.getByRole('button',{name:'Refresh group'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Showing the last loaded data');
  expect(screen.getByRole('heading',{name:'Our home'})).toBeInTheDocument();
  await input.click(screen.getByRole('button',{name:'Retry update'}));
  await waitFor(()=>expect(screen.queryByRole('alert')).not.toBeInTheDocument());
});
it('hides the unconfigured original app link and restores mobile navigation focus',async()=>{
  mount();const input=userEvent.setup();await screen.findByRole('heading',{name:'Our home'});
  expect(screen.queryByRole('link',{name:'Original app'})).not.toBeInTheDocument();
  await input.click(screen.getByRole('button',{name:'Open navigation'}));
  expect(screen.getByRole('link',{name:'Overview'})).toHaveFocus();
  await input.keyboard('{Escape}');
  expect(screen.getByRole('button',{name:'Open navigation'})).toHaveFocus();
  expect(document.body.style.overflow).not.toBe('hidden');
});
