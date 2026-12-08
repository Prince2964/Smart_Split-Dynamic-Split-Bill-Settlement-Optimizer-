import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Settlements from '../components/Settlements';
import {api} from '../lib/api';

const members=[{_id:'u1',name:'Alex'},{_id:'u2',name:'Priya'},{_id:'u3',name:'Sam'}];
const fixture=()=>({_id:'g1',createdBy:'u1',members,ledgerVersion:4,expenses:[{amount:100,paidBy:'u1',splits:[{user:'u1',amount:50},{user:'u2',amount:50}]}],payments:[]});
beforeEach(()=>{vi.restoreAllMocks();sessionStorage.clear();vi.spyOn(api,'post').mockResolvedValue({data:{}});});
afterEach(()=>sessionStorage.clear());
async function form(amount='20') {
  const input=userEvent.setup();await input.click(screen.getByRole('button',{name:'Pay Alex'}));
  await input.clear(screen.getByLabelText('Payment amount (₹)'));await input.type(screen.getByLabelText('Payment amount (₹)'),amount);
  await input.click(screen.getByLabelText('I have paid this amount and want the recipient to verify receipt.'));return input;
}
it('submits a partial payment with the snapshot version and refreshes requests',async()=>{
  const refresh=vi.fn();render(<Settlements group={fixture()} user={{id:'u2'}} refresh={refresh}/>);const input=await form();
  await input.click(screen.getByRole('button',{name:'I have paid — submit'}));
  await waitFor(()=>expect(refresh).toHaveBeenCalledOnce());expect(api.post).toHaveBeenCalledWith('/groups/g1/settlements/requests',expect.objectContaining({fromId:'u2',toId:'u1',amount:20,expectedVersion:4,requestId:expect.any(String)}));expect(sessionStorage.length).toBe(0);
});
it('reuses the same request after a lost response, including after remount',async()=>{
  api.post.mockRejectedValueOnce(new Error('lost response'));const refresh=vi.fn();const view=render(<Settlements group={fixture()} user={{id:'u2'}} refresh={refresh}/>);const input=await form();
  await input.click(screen.getByRole('button',{name:'I have paid — submit'}));await screen.findByRole('alert');const sent=api.post.mock.calls[0][1];view.unmount();
  render(<Settlements group={{...fixture(),ledgerVersion:5}} user={{id:'u2'}} refresh={refresh}/>);
  expect(screen.queryByLabelText('Payment amount (₹)')).not.toBeInTheDocument();await input.click(screen.getByRole('button',{name:'Retry same submission'}));expect(api.post.mock.calls[1][1]).toEqual(sent);expect(refresh).toHaveBeenCalledOnce();
});
it('requires refresh after a stale snapshot rejection',async()=>{
  api.post.mockRejectedValueOnce({response:{status:409,data:{message:'The group changed'}}});const refresh=vi.fn();render(<Settlements group={fixture()} user={{id:'u2'}} refresh={refresh}/>);const input=await form();await input.click(screen.getByRole('button',{name:'I have paid — submit'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('The group changed');expect(screen.getByRole('button',{name:'Pay Alex'})).toBeDisabled();expect(sessionStorage.length).toBe(0);await input.click(screen.getByRole('button',{name:'Refresh balances before continuing'}));expect(refresh).toHaveBeenCalledOnce();
});
it('prevents overpayment and offers no mutation controls to unrelated members',async()=>{
  const view=render(<Settlements group={fixture()} user={{id:'u2'}} refresh={()=>{}}/>);const input=await form('51');await input.click(screen.getByRole('button',{name:'I have paid — submit'}));expect(api.post).not.toHaveBeenCalled();view.unmount();
  render(<Settlements group={fixture()} user={{id:'u3'}} refresh={()=>{}}/>);expect(screen.queryByRole('button',{name:/Pay Alex/})).not.toBeInTheDocument();
});
it('shows payment audit details and distinguishes legacy paid markers',()=>{
  const group=fixture();group.removedMembers=[{_id:'former',name:'Former member name'}];group.payments=[{requestId:'request-history-123',fromId:'former',toId:'u1',amount:10,paidAt:'2026-12-01',markedBy:'u1'}];group.settlementStatuses={old:{status:'paid',amount:20,fromId:'u2',toId:'u1'}};
  render(<Settlements group={group} user={{id:'u3'}} refresh={()=>{}}/>);expect(screen.getByText('Former member name → Alex')).toBeInTheDocument();expect(screen.getByText(/Recorded .* by Alex/)).toBeInTheDocument();expect(screen.getByText(/older paid markers/)).toBeInTheDocument();
});
it('only the recipient sees approval controls and must acknowledge actual receipt',async()=>{
  const group=fixture();group.settlementRequests=[{requestId:'request-pending-123',fromId:'u2',toId:'u1',amount:20,status:'pending',submittedAt:'2026-12-01'}];
  const refresh=vi.fn();const view=render(<Settlements group={group} user={{id:'u2'}} refresh={refresh}/>);
  expect(screen.queryByRole('button',{name:'Review payment from Priya'})).not.toBeInTheDocument();expect(screen.getByRole('button',{name:'Pay Alex'})).toBeDisabled();view.unmount();
  render(<Settlements group={group} user={{id:'u1'}} refresh={refresh}/>);const input=userEvent.setup();await input.click(screen.getByRole('button',{name:'Review payment from Priya'}));expect(screen.getByRole('button',{name:'Confirm receipt'})).toBeDisabled();
  await input.click(screen.getByLabelText('I checked my account and received this amount.'));await input.click(screen.getByRole('button',{name:'Confirm receipt'}));expect(api.post).toHaveBeenCalledWith('/groups/g1/settlements/requests/request-pending-123/respond',{action:'confirm'});expect(refresh).toHaveBeenCalledOnce();
});
it('lets the recipient reject a request without claiming receipt',async()=>{
  const group=fixture();group.settlementRequests=[{requestId:'request-reject-123',fromId:'u2',toId:'u1',amount:20,status:'pending'}];
  render(<Settlements group={group} user={{id:'u1'}} refresh={()=>{}}/>);await userEvent.click(screen.getByRole('button',{name:'Review payment from Priya'}));await userEvent.click(screen.getByRole('button',{name:'Reject payment'}));expect(api.post).toHaveBeenCalledWith('/groups/g1/settlements/requests/request-reject-123/respond',{action:'reject'});
});
