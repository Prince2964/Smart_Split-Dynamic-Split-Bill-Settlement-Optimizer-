import {useEffect,useState} from 'react';
import QRCode from 'qrcode';
import {upiLink} from '../lib/upi';
export default function UpiPayment({recipient,amount,maxAmount}){
  const [qr,setQr]=useState(''),[error,setError]=useState('');
  const valid=Number(amount)<=maxAmount && Math.abs(Number(amount)*100-Math.round(Number(amount)*100))<0.00001;
  const url=valid?upiLink(recipient?.upiId,recipient?.name || '',amount):'';
  useEffect(()=>{let active=true;setQr('');setError('');if(url)QRCode.toDataURL(url,{width:240,margin:4,errorCorrectionLevel:'M'}).then(data=>{if(active)setQr(data);}).catch(()=>{if(active)setError('Could not create QR code. Use the UPI ID below.');});return()=>{active=false;};},[url]);
  if(!recipient?.upiId)return <p className="rounded-xl bg-amber-50 p-4 text-sm">The recipient has not added a UPI ID. Ask them to save it in “Your UPI ID”, then refresh. You can still report a payment made by another method.</p>;
  return <div className="space-y-3 rounded-xl bg-white p-4"><p className="break-all font-medium">Recipient UPI ID: {recipient.upiId}</p>{url&&<>{qr&&<img src={qr} width="240" height="240" className="max-w-full" alt={`UPI payment QR for ${recipient.name}`}/>}<a className="btn btn-secondary" href={url}>Open UPI app</a></>}{error&&<p role="alert">{error}</p>}<p className="text-sm text-slate-600">This is a real payment destination. Verify the bank-verified recipient name and amount in your UPI app before paying. On desktop, scan with your phone. If the link is unsupported, enter this UPI ID manually. Scanning or returning here does not prove payment.</p></div>;
}
