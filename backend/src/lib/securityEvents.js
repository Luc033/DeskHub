const db=require('./prisma');
const actions=[
  [/^\/resources\/apply$/,'resource-import'],[/^\/resources\/publish$/,'resource-publish'],[/^\/resources\/withdraw$/,'resource-withdraw'],
  [/^\/login$/,'login'],[/^\/logout$/,'logout'],[/^\/me\/password$/,'password'],
  [/^\/users\/[^/]+\/reset-password$/,'reset'],[/^\/users(\/|$)/,'admin-user'],
  [/^\/security\/sessions/,'revoke'],[/^\/settings\/ai$/,'ai-settings'],
  [/^\/settings\/global$/,'global-settings'],[/^\/register$/,'registration']
];
let lastFailure=0;
module.exports=(req,res,next)=>{
  const kind=actions.find(([pattern])=>pattern.test(req.path))?.[1];
  if(kind && ['POST','PUT','DELETE','PATCH'].includes(req.method)){
    res.once('finish',()=>{
      const success=res.statusCode<400;
      if(!success){
        if(Date.now()-lastFailure<60000)return;
        lastFailure=Date.now();
      }
      db.securityEvent.create({data:{kind,success,actor:req.userId??null}})
        .catch(()=>console.warn('Falha no registro de segurança'));
    });
  }
  next();
};
