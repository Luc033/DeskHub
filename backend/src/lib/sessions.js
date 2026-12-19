const db = require('./prisma');
const jwt = require('jsonwebtoken');
const {hash} = require('./password');
const claims = {issuer:'deskhub', audience:'deskhub-ui'};
async function issue(id, expectedHash, client) {
  const session = await db.$transaction(async tx => {
    const [user] = await tx.$queryRaw`SELECT password FROM "users" WHERE id = ${id} FOR UPDATE`;
    if (!user || (expectedHash && user.password !== expectedHash)) throw new Error('Conta alterada');
    return tx.authSession.create({data:{userId:id,client, expiresAt:new Date(Date.now()+9*3600000)}});
  });
  return jwt.sign({id,kind:'browser-v2'}, process.env.JWT_SECRET, {
    ...claims, algorithm:'HS256', jwtid:session.id, expiresIn:'9h'
  });
}
function verify(token) {
  const data = jwt.verify(token,process.env.JWT_SECRET,{...claims,algorithms:['HS256']});
  if (data.kind !== 'browser-v2' || !Number.isInteger(data.exp) ||
      typeof data.jti !== 'string' || typeof data.id !== 'string') throw new Error('Token inválido');
  return data;
}
async function change(id, password, previous) {
  const digest = await hash(password);
  const [user] = await db.$transaction([
    db.user.update({where:{id, password:previous},data:{password:digest}}),
    db.authSession.updateMany({where:{userId:id,revokedAt:null},data:{revokedAt:new Date()}})
  ]);
  return user;
}
module.exports = { issue, verify, change };
