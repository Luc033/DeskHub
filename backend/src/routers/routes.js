const { Router } = require('express');

const routes = Router();

const MessageController = require('../controllers/MessageController');
const ShortcutController = require('../controllers/ShortcutController');
const LinkController = require('../controllers/LinkController');
const QuickLinkController = require('../controllers/QuickLinkController');
const EmojiController = require('../controllers/EmojiController');
const AttendanceController = require('../controllers/AttendanceController');
const KpiController = require('../controllers/KpiController');
const SettingController = require('../controllers/SettingController');
const AiController = require('../controllers/AiController');
const NoteController = require('../controllers/NoteController');
const AlertController = require('../controllers/AlertController');
const AuthController = require('../controllers/AuthController');
const CategoryController = require('../controllers/CategoryController');

const NfeReaderController = require('../controllers/NfeReaderController');
const NfeBatchController = require('../controllers/NfeBatchController');

const nfeXmlUpload = require('../middlewares/nfeXmlUpload');
const nfeBatchUpload = require('../middlewares/nfeBatchUpload');

// O nosso Porteiro
const authMiddleware = require('../middlewares/auth');
const { requireAdmin } = require('../middlewares/auth');

const securityConfig = require('../config/security');
const rateLimit = require('express-rate-limit');


// ✅ Rate limiters específicos
const authLimiter =
  rateLimit(
    securityConfig
      .getRateLimitConfig()
      .auth
  );


// ==========================================================
// ROTAS PÚBLICAS
// ==========================================================

routes.get(
  '/ping',
  (req, res) =>
    res.json({
      status: 'API Online!'
    })
);

routes.post(
  '/register',
  authLimiter,
  AuthController.register
);

routes.post(
  '/login',
  authLimiter,
  AuthController.login
);


// ==========================================================
// ROTAS AUTENTICADAS
// ==========================================================

routes.use(authMiddleware);
routes.use('/settings/description-shortcuts', require('../controllers/DescriptionShortcutController'));
const company = require("../controllers/CnpjController");
routes.post("/cnpj/lookup", company.limiter, company.lookup);
routes.get("/cnpj/snapshots/:id", company.detail);
routes.post("/attendances/:id/complement", company.attach);


// ==========================================================
// PERFIL
// ==========================================================

routes.get(
  '/me',
  AuthController.me
);

routes.put(
  '/me/profile',
  AuthController.updateProfile
);

routes.put(
  '/me/password',
  AuthController.updatePassword
);

routes.put(
  '/me/avatar',
  AuthController.updateAvatar
);


// ==========================================================
// ADMINISTRAÇÃO DE USUÁRIOS
// ==========================================================

routes.get(
  '/users',
  requireAdmin,
  AuthController.listUsers
);

routes.delete(
  '/users/:id',
  requireAdmin,
  AuthController.deleteUser
);

routes.put(
  '/users/:id/reset-password',
  requireAdmin,
  AuthController.resetUserPassword
);


// ==========================================================
// CADASTROS BÁSICOS
// ==========================================================

routes.post(
  '/messages',
  MessageController.create
);

routes.get(
  '/messages',
  MessageController.index
);

routes.delete(
  '/messages/:id',
  MessageController.delete
);

routes.put(
  '/messages/:id',
  MessageController.update
);


routes.post(
  '/shortcuts',
  ShortcutController.create
);

routes.get(
  '/shortcuts',
  ShortcutController.index
);

routes.delete(
  '/shortcuts/:id',
  ShortcutController.delete
);

routes.put(
  '/shortcuts/:id',
  ShortcutController.update
);


routes.post(
  '/links',
  LinkController.create
);

routes.get(
  '/links',
  LinkController.index
);

routes.delete(
  '/links/:id',
  LinkController.delete
);

routes.put(
  '/links/:id',
  LinkController.update
);


routes.post(
  '/quicklinks',
  QuickLinkController.create
);

routes.get(
  '/quicklinks',
  QuickLinkController.index
);

routes.delete(
  '/quicklinks/:id',
  QuickLinkController.delete
);

routes.put(
  '/quicklinks/:id',
  QuickLinkController.update
);


routes.get("/emojis/catalog", EmojiController.catalog);
routes.put("/emojis/:id/restore", EmojiController.restore);
routes.put("/emojis/:id/reset", EmojiController.reset);
routes.post(
  '/emojis',
  EmojiController.create
);

routes.get(
  '/emojis',
  EmojiController.index
);

routes.delete(
  '/emojis/:id',
  EmojiController.delete
);

routes.put(
  '/emojis/:id',
  EmojiController.update
);


// ==========================================================
// ATENDIMENTOS
// ==========================================================

const history = require("../controllers/AttendanceSearchController");
routes.post("/attendances/search",history.search);
routes.get("/attendances/categories",history.categories);
routes.get("/attendances/:id",history.detail);
routes.post(
  '/attendances',
  AttendanceController.create
);

routes.get(
  '/attendances',
  AttendanceController.index
);

routes.put(
  '/attendances/:id/finalize',
  AttendanceController.finalize
);

routes.delete('/attendances/batch', AttendanceController.deleteBatch);

routes.delete(
  '/attendances/:id',
  AttendanceController.delete
);

routes.put(
  '/attendances/:id',
  AttendanceController.update
);


// ==========================================================
// CATEGORIAS
// ==========================================================

routes.get(
  '/categories',
  CategoryController.index
);

routes.post(
  '/categories',
  CategoryController.create
);

routes.put(
  '/categories/:id',
  CategoryController.update
);

routes.delete(
  '/categories/:id',
  CategoryController.delete
);


// ==========================================================
// KPIs
const kpiSettings = require('../controllers/KpiSettingController');
routes.get('/settings/kpi', kpiSettings.get);
routes.put('/settings/kpi', kpiSettings.save);
const kpiHistory = require('../controllers/KpiHistory');
routes.post('/settings/kpi/history/preview', kpiHistory.preview);
routes.post('/settings/kpi/history/apply', kpiHistory.apply);
// ==========================================================

routes.post(
  '/kpis',
  KpiController.register
);

routes.get(
  '/kpis',
  KpiController.index
);


// ==========================================================
// CONFIGURAÇÕES
// ==========================================================

routes.get(
  '/settings/system',
  SettingController.getSystem
);

routes.put(
  '/settings/system',
  SettingController.updateSystem
);

routes.get(
  '/settings/ai',
  requireAdmin,
  SettingController.getAi
);

routes.put(
  '/settings/ai',
  requireAdmin,
  SettingController.updateAi
);


// ==========================================================
// AI
// ==========================================================

routes.post(
  '/ai/categorize',
  AiController.categorize
);


// ==========================================================
// NF-e - LEITURA INDIVIDUAL
// ==========================================================

routes.post(
  '/nfe/normalize',
  nfeXmlUpload,
  NfeReaderController.normalize
);


// ==========================================================
// NF-e - ANÁLISE EM LOTE
// ==========================================================

routes.get(
  '/nfe/batch/catalog',
  NfeBatchController.catalog
);

routes.post(
  '/nfe/batch/inspect',
  nfeBatchUpload,
  NfeBatchController.inspect
);

routes.post(
  '/nfe/batch/analyze',
  nfeBatchUpload,
  NfeBatchController.analyze
);


// ==========================================================
// NOTES
// ==========================================================

routes.get(
  '/notes',
  NoteController.index
);

routes.post(
  '/notes',
  NoteController.create
);

routes.put(
  '/notes/:id',
  NoteController.update
);

routes.delete(
  '/notes/:id',
  NoteController.delete
);


// ==========================================================
// RECADOS / ALERTAS
// ==========================================================

routes.get(
  '/alerts',
  AlertController.index
);

routes.post(
  '/alerts',
  AlertController.create
);

routes.put(
  '/alerts/:id',
  AlertController.update
);

routes.delete(
  '/alerts/:id',
  AlertController.delete
);


module.exports = routes;
