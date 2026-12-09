export function upiLink(upiId,name,amount) {
  if(!/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/i.test(upiId || '')||!Number.isFinite(Number(amount))||Number(amount)<=0)return '';
  const values={pa:upiId,pn:name,am:Number(amount).toFixed(2),cu:'INR',tn:'SplitSmart settlement'};
  return 'upi://pay?'+Object.entries(values).map(([k,v])=>`${k}=${encodeURIComponent(v)}`).join('&');
}
