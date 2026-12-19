const db = require('../lib/prisma');
const browser = require('../lib/browserSession');
const {verify} = require('../lib/sessions');
module.exports = async (req,res,next) => {
  res.set('Cache-Control','no-store');
  const token=browser.read(req);
  let claims;
  try {
    claims = verify(token);
  } catch {
    return res.status(401).json({error:'Sessão inválida ou expirada'});
  }
  const session = await db.authSession.findFirst({
    where:{id:claims.jti,userId:claims.id,expiresAt:{gt:new Date()},revokedAt:null},
    select:{user:{select:{role:true}}}
  });
  if (!session) return res.status(401).json({error:'Sessão encerrada'});
  const marker=browser.marker(token);
  if(req.method==='GET' && req.path==='/me') res.set('X-DeskHub-Session',marker);
  else if(req.get('X-DeskHub-Session')!==marker)
    return res.status(403).json({code:'SESSION_CHANGED',error:'Sessão alterada.'});
  req.userId = claims.id;
  req.sessionId = claims.jti;
  req.userRole = session.user.role;
  next();
};
module.exports.requireAdmin = (req,res,next) => req.userRole === 'admin' ? next() :
  res.status(403).json({error:'Acesso restrito a administradores'});
