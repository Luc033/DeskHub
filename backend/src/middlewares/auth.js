const db = require('../lib/prisma');
const {verify} = require('../lib/sessions');
module.exports = async (req,res,next) => {
  res.set('Cache-Control','no-store');
  let claims;
  try {
    claims = verify(/^Bearer ([^ ]+)$/i.exec(req.headers.authorization)?.[1]);
  } catch {
    return res.status(401).json({error:'Sessão inválida ou expirada'});
  }
  const session = await db.authSession.findFirst({
    where:{id:claims.jti,userId:claims.id,expiresAt:{gt:new Date()},revokedAt:null},
    select:{user:{select:{role:true}}}
  });
  if (!session) return res.status(401).json({error:'Sessão encerrada'});
  req.userId = claims.id;
  req.sessionId = claims.jti;
  req.userRole = session.user.role;
  next();
};
module.exports.requireAdmin = (req,res,next) => req.userRole === 'admin' ? next() :
  res.status(403).json({error:'Acesso restrito a administradores'});
