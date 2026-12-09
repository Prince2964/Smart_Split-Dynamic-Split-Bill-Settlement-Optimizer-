import {beforeEach,expect,it,vi} from 'vitest';
import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QRCode from 'qrcode';
import UpiPayment from '../components/UpiPayment';
import PaymentSettings from '../pages/PaymentSettings';
import {upiLink} from '../lib/upi';
import {api} from '../lib/api';
vi.mock('../context/GroupsContext',()=>({useGroups:()=>({refresh:vi.fn()})}));
beforeEach(()=>vi.restoreAllMocks());
it('encodes payee and amount safely and generates the QR locally without submitting payment',async()=>{
  const qr=vi.spyOn(QRCode,'toDataURL').mockResolvedValue('data:image/png;base64,test');const post=vi.spyOn(api,'post');
  const uri=upiLink('alex@bank','Alex & Sam',20.5);const parsed=new URL(uri);expect(parsed.searchParams.get('pa')).toBe('alex@bank');expect(parsed.searchParams.get('pn')).toBe('Alex & Sam');expect(parsed.searchParams.get('am')).toBe('20.50');expect(parsed.searchParams.get('cu')).toBe('INR');
  render(<UpiPayment recipient={{name:'Alex & Sam',upiId:'alex@bank'}} amount={20.5} maxAmount={50}/>);await screen.findByRole('img');expect(qr).toHaveBeenCalledWith(uri,expect.objectContaining({margin:4}));expect(screen.getByRole('link',{name:'Open UPI app'})).toHaveAttribute('href',uri);expect(post).not.toHaveBeenCalled();
});
it('does not provide a payable QR for an invalid or excessive amount',()=>{
  const qr=vi.spyOn(QRCode,'toDataURL');render(<UpiPayment recipient={{name:'Alex',upiId:'alex@bank'}} amount={51} maxAmount={50}/>);expect(screen.queryByRole('link')).not.toBeInTheDocument();expect(qr).not.toHaveBeenCalled();expect(upiLink('javascript:bad','Alex',10)).toBe('');
});
it('loads and saves the current user UPI ID',async()=>{
  vi.spyOn(api,'get').mockResolvedValue({data:{user:{upiId:''}}});const put=vi.spyOn(api,'put').mockResolvedValue({data:{upiId:'alex@bank'}});
  render(<PaymentSettings/>);const input=userEvent.setup();await input.type(await screen.findByLabelText('UPI ID'),'alex@bank');await input.click(screen.getByRole('button',{name:'Save UPI ID'}));await screen.findByText('Payment details saved.');expect(put).toHaveBeenCalledWith('/auth/me/upi',{upiId:'alex@bank'});
});
