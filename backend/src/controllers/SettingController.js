const prisma = require('../lib/prisma');
const keys = require('../lib/aiKeys');
const select={defaultTratativaPhone:true,defaultTratativaTicket:true};
module.exports = {
  async getSystem(req,res) {
    return res.json(await prisma.user.findUniqueOrThrow({where:{id:req.userId},select}));
  },
  async updateSystem(req,res) {
    const data=req.body ?? {};
    if (!Object.keys(data).length || Object.entries(data).some(([k,v])=>
      !Object.hasOwn(select,k) || typeof v!=='string' || v.length>2000))
      return res.status(400).json({error:'Tratativas inválidas ou campos não permitidos.'});
    return res.json(await prisma.user.update({where:{id:req.userId},data,select}));
  },
  async getGlobal(req,res) {
    const row=await prisma.systemSetting.findUnique({where:{id:'global_config'},select:{sortAlpha:true}});
    return res.json(row ?? {sortAlpha:false});
  },
  async updateGlobal(req,res) {
    const sortAlpha=req.body?.sortAlpha;
    if(typeof sortAlpha!=='boolean') return res.sendStatus(400);
    return res.json(await prisma.systemSetting.upsert({where:{id:'global_config'},create:{id:'global_config',sortAlpha},
      update:{sortAlpha},select:{sortAlpha:true}}));
  },
  // ================= CONFIGURAÇÕES DA IA =================
  async getAi(req, res) {
    try {
      const config = await prisma.aiSetting.upsert({where:{id:'ai_config'},create:{id:'ai_config'},update:{}});
      return res.json({
        id: config.id,
        model: config.model,
        systemPrompt: config.systemPrompt,
        updatedAt: config.updatedAt,
        geminiKey: config.apiKey ? '***configured***' : '',
        openaiKey: config.openaiKey ? '***configured***' : '',
        groqKey: config.groqKey ? '***configured***' : '',
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao buscar configs da IA' });
    }
  },

  async updateAi(req, res) {
    try {
      const data = {};
      try {
        for(const [name,field] of Object.entries(keys.fields)) {
          const v=req.body[name];
          if (v===undefined || v==='***configured***' || v==='') continue;
          data[field]=v===null ? null : keys.seal(field,v);
        }
        for (const [field,max] of [['model',50],['systemPrompt',2000]]) {
          const value=req.body[field];
          if(value===undefined) continue;
          if(typeof value!=='string'||value.length>max) throw new Error();
          data[field]=value;
        }
      } catch { return res.status(400).json({error:'Configuração inválida'}); }
      const config = await prisma.aiSetting.upsert({
        where: { id: 'ai_config' },
        update: data,
        create: { id: 'ai_config', ...data }
      });
      return res.json({
        id: config.id,
        model: config.model,
        systemPrompt: config.systemPrompt,
        updatedAt: config.updatedAt,
        geminiKey: config.apiKey ? '***configured***' : '',
        openaiKey: config.openaiKey ? '***configured***' : '',
        groqKey: config.groqKey ? '***configured***' : '',
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao atualizar configs da IA' });
    }
  }
};