const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config({quiet:true});

const routes = require('./routers/routes');
const securityConfig = require('./config/security');
const logger = require('./utils/logger');

try {
  securityConfig.validateSecurityConfig();
} catch (error) {
  logger.error('Falha na validação de segurança', error);
  process.exit(1);
}

const app = express();

app.set('trust proxy', ['loopback','uniquelocal']);
app.use((req,res,next)=>{res.set('Cache-Control','no-store');next()});

app.use(helmet());

const cspDirectives = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'", "'unsafe-inline'"],
  imgSrc: ["'self'", "data:", "https:"],
  connectSrc: ["'self'", "https:"],
  fontSrc: ["'self'"],
  objectSrc: ["'none'"],
};
if (process.env.NODE_ENV === 'production') {
  cspDirectives.upgradeInsecureRequests = [];
}
app.use(helmet.contentSecurityPolicy({ directives: cspDirectives }));

app.get('/ping', (req,res)=>res.json({status:'API Online!'}));

const limiterGlobal = rateLimit(securityConfig.getRateLimitConfig().global);
app.use((req,res,next)=>req.path === '/health' ? next() : limiterGlobal(req,res,next));

app.use(cors(securityConfig.getCorsConfig()));

app.use(express.json({ limit: '4mb', verify: require('./controllers/KpiHistory').verifyNumbers }));
app.use(express.urlencoded({ limit: '4mb', extended: false, parameterLimit: 100 }));

app.get('/health', async (req,res) => {
  try {
    await require('./lib/prisma').authSession.findFirst({select:{id:true}});
    res.json({status:'OK'});
  } catch { res.status(503).json({status:'unavailable'}); }
});
app.use(routes);
app.use((err, req, res, next) => {
  logger.error('Erro não tratado', err);
  res.status(err.status >= 400 && err.status < 500 ? err.status : 500).json({error:'Falha na requisição'});
});

app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info('Servidor DeskHub iniciado');
});

module.exports = app;
