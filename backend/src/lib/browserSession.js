const {createHash}=require('node:crypto');
const name='__Host-deskhub';
const options={secure:true,httpOnly:true,sameSite:'strict',path:'/'};
function marker(token){
  return createHash('sha256').update(token).digest('hex');
}
function set(res,token){
  res.set('X-DeskHub-Session',marker(token));
  res.cookie(name,token,{...options,maxAge:9*3600000});
}
function clear(res){res.clearCookie(name,options);}
function read(req){
  const found=(req.headers.cookie || '').split(';').map(v=>v.trim()).filter(v=>v.startsWith(name+'='));
  return found.length===1 ? found[0].slice(name.length+1) : '';
}
function protect(req,res,next){
  const origin=req.get('origin');
  const allowed=require('../config/security').getCorsConfig().origin;
  const write=!['GET','HEAD','OPTIONS'].includes(req.method);
  res.set('Cache-Control','no-store');
  if ((origin && !allowed.includes(origin)) ||
      (write && (!origin || req.get('X-DeskHub-Request')!=='1' ||
        (req.get('sec-fetch-site') && req.get('sec-fetch-site')!=='same-origin'))))
    return res.status(403).json({error:'Origem ou proteção CSRF inválida.'});
  next();
}
module.exports={read,set,clear,marker,protect};
