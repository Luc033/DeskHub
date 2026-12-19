const router=require('express').Router();
const db=require('../lib/prisma');
const {requireAdmin}=require('../middlewares/auth');
const {clear}=require('../lib/browserSession');
router.get('/sessions',async(req,res)=>{
  const sessions=await db.authSession.findMany({
    where:{userId:req.userId,revokedAt:null,expiresAt:{gt:new Date()}},
    select:{id:true,createdAt:true,expiresAt:true,lastActiveAt:true,client:true},orderBy:{createdAt:'desc'}
  });
  res.json(sessions.map(s=>({...s,current:s.id===req.sessionId})));
});
router.delete('/sessions/:target',async(req,res)=>{
  const {target}=req.params;
  const where={userId:req.userId,revokedAt:null};
  if(target==='others')where.id={not:req.sessionId};
  else if(target!=='all')where.id=target;
  if(['all','others'].includes(target)&&req.get('X-Confirm')!==target)return res.sendStatus(400);
  const result=await db.authSession.updateMany({where,data:{revokedAt:new Date()}});
  if(!result.count && !['others','all'].includes(target))return res.sendStatus(404);
  if(target==='all'||target===req.sessionId)clear(res);
  res.sendStatus(204);
});
router.get('/diagnostics',requireAdmin,async(req,res)=>{
  const nfe=await fetch((process.env.NFE_ANALYZER_URL || 'http://nfe-analyzer:8000')+'/health',
    {signal:AbortSignal.timeout(2500),redirect:'error'}).then(r=>r.ok,()=>false);
  const events=await db.securityEvent.findMany({orderBy:{createdAt:'desc'},take:30,
    select:{createdAt:true,kind:true,success:true,actor:true}});
  const operations=await require('../lib/operations').readReport();
  res.json({backend:true,postgres:true,nfe,events,operations});
});
module.exports=router;
