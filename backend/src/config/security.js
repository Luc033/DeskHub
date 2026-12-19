module.exports = {
  validateSecurityConfig() {
    const {JWT_SECRET:jwt,ENCRYPTION_KEY:key,DATABASE_URL:url} = process.env;
    const strong = (v,n) => typeof v === 'string' && v.length >= n && new Set(v).size >= 8 &&
      !/example|exemplo|changeme|substitua|password|troque|placeholder/i.test(v);
    if (typeof key!=='string' || !strong(jwt,32) || !strong(key,64) || !/^[a-f0-9]{64}$/i.test(key) || key === jwt)
      throw new Error('Segredos inválidos');
    for(const flag of ['ALLOW_SELF_REGISTRATION','ALLOW_EXTERNAL_AI']) {
      if (!['true','false',undefined].includes(process.env[flag])) throw new Error('Opção inválida');
    }
    for (const origin of (process.env.CORS_ORIGINS || 'https://localhost:5173').split(',')) {
      const parsed = new URL(origin.trim());
      if (!['https:', 'http:'].includes(parsed.protocol) || parsed.origin !== origin.trim())
        throw new Error('Origem inválida');
    }
    const db = new URL(url);
    if (!['postgresql:','postgres:'].includes(db.protocol) || !db.username || db.pathname.length < 2 ||
        !strong(decodeURIComponent(db.password),16) || [key,jwt].includes(decodeURIComponent(db.password)))
      throw new Error('Banco inválido');
  },
  
  getRateLimitConfig() {
    return {
      global: {
        windowMs: 15 * 60 * 1000, // 15 minutos
        max: 3000,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas requisições, tente novamente mais tarde' }
      },
      auth: {
        windowMs: 30 * 1000, // 30 segundos
        max: 10,
        skipSuccessfulRequests: true,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Muitas tentativas, tente novamente em 30 segundos' }
      }
    };
  },
  
  getCorsConfig() {
    const origins = (process.env.CORS_ORIGINS || 'https://localhost:5173')
      .split(',')
      .map(origin => origin.trim());
    
    return {
      origin: origins,
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400 // 24 horas
    };
  }
};