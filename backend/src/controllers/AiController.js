const { GoogleGenerativeAI } = require("@google/generative-ai");
const OpenAI = require("openai");
const prisma = require('../lib/prisma');

// ================= PROVIDERS =================

async function callGemini(apiKey, prompt) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  const result = await model.generateContent(prompt,{timeout:8000});
  return result.response.text().trim().replace(/['"]/g, '');
}

async function callOpenAI(apiKey, prompt) {
  const client = new OpenAI.default({ apiKey, timeout:8000, maxRetries:0 });
  const result = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 50,
    temperature: 0.1,
  });
  return result.choices[0].message.content.trim().replace(/['"]/g, '');
}

async function callGroq(apiKey, prompt) {
  const client = new OpenAI.default({
    apiKey,
    timeout:8000, maxRetries:0,
    baseURL: "https://api.groq.com/openai/v1",
  });
  const result = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 50,
    temperature: 0.1,
  });
  return result.choices[0].message.content.trim().replace(/['"]/g, '');
}

// ================= FALLBACK ENGINE =================

const observations = {};
let active=0;
const pending=new Map();
const attempts=[];
async function categorizeWithFallback(aiConfig, prompt) {
  const providers = [];

  // Prioridade 1: Gemini
  if (aiConfig.apiKey) {
    providers.push({ name: "Gemini", fn: () => callGemini(aiConfig.apiKey, prompt) });
  }
  // Prioridade 2: ChatGPT
  if (aiConfig.openaiKey) {
    providers.push({ name: "ChatGPT", fn: () => callOpenAI(aiConfig.openaiKey, prompt) });
  }
  // Prioridade 3: Llama (Groq)
  if (aiConfig.groqKey) {
    providers.push({ name: "Llama (Groq)", fn: () => callGroq(aiConfig.groqKey, prompt) });
  }

  if (providers.length === 0) {
    return { category: null, provider: null, error: "Nenhuma API Key configurada." };
  }

  for (const provider of providers) {
    try {
      while(attempts.length && attempts[0]<Date.now()-60000) attempts.shift();
      if (attempts.length>=40) break;
      attempts.push(Date.now());
      observations[provider.name] = {state:'Testando',at:Date.now(),revision:+aiConfig.updatedAt};
      const category = await provider.fn();
      observations[provider.name] = {state:'Disponível',at:Date.now(),revision:+aiConfig.updatedAt};
      return { category, provider: provider.name, error: null };
    } catch (error) {
      const state = error.status===401 ? 'Credencial inválida' : error.status===429 ? 'Limite atingido' : 'Indisponível';
      observations[provider.name]={state,at:Date.now(),revision:+aiConfig.updatedAt};
      continue;
    }
  }

  return { category: null, provider: null, error: "Todos os provedores de IA falharam." };
}

// ================= CONTROLLER =================


module.exports = {
  status(config) {
    return Object.fromEntries(Object.entries(observations).filter(([,o])=>o.revision===+config.updatedAt && Date.now()-o.at<300000));
  },
  async categorize(req, res) {
    try {
      if(process.env.ALLOW_EXTERNAL_AI!=='true') return res.json({category:'Outros'});
      const text = req.body?.text;
      if(typeof text!=='string' || text.length>10000 || /<\?xml|<nfe|bearer\s|api[_-]?key|password|senha/i.test(text))
        return res.json({category:'Outros'});
      if (!text) return res.json({ category: "Outros" });

      const sanitizedText = text.slice(0,1024).replace(/\S+@\S+|(?:\d[.\/ -]?){8,}|(?:AIza|sk-|gsk_)\S+/g,'[privado]').slice(0,500).replace(/[`${}]/g, '');

      const aiConfig = await prisma.aiSetting.findUnique({
        where: { id: 'ai_config' }
      });

      if (!aiConfig) {
        return res.status(400).json({ category: "Outros", error: "Configuração de IA não encontrada." });
      }

      const prompt = `
${aiConfig.systemPrompt || 'Você é um classificador de tickets de suporte técnico. Responda APENAS com o nome da categoria, sem explicações.'}
        
Categorias válidas: Fiscal, Integrações, ERP, Logística, Minha conta, Financeiro, API, Outros

Texto do atendimento: "${sanitizedText}"`;

      const keys=require('../lib/aiKeys');
      for(const k of Object.values(keys.fields)) if(aiConfig[k]) aiConfig[k]=keys.open(k,aiConfig[k]);
      const id=require('node:crypto').createHash('sha256').update(req.userId+prompt).digest('hex');
      if(!pending.has(id)) {
        if(active>=3) return res.status(429).json({category:'Outros'});
        active++;
        pending.set(id,categorizeWithFallback(aiConfig,prompt).finally(()=>{pending.delete(id);active--;}));
      }
      const result = await pending.get(id);

      if (result.error) {
        return res.status(503).json({ category: "Outros", error: result.error });
      }

      const VALID_CATEGORIES = ["Fiscal", "Integrações", "ERP", "Logística", "Minha conta", "Financeiro", "API", "Outros"];
      const normalized = VALID_CATEGORIES.find(
        cat => cat.toLowerCase() === result.category.toLowerCase()
      ) || "Outros";

      return res.json({ category: normalized, provider: result.provider });
    } catch (error) {
      return res.status(500).json({ category: "Outros", error: "Erro interno ao consultar IA." });
    }
  },
};