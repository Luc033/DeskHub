const timing = (req, res, next) => {
  if (req.path != '/api/nfe/normalize') return next();
  const t = performance.now(),
    x = (global.perfTiming = {});
  const end = res.end;
  res.end = function (...args) {
    x.server = performance.now() - t;
    return end.apply(this, args);
  };
  next();
};
const original = global.fetch;
global.fetch = async function (...args) {
  if (!String(args[0]).endsWith('/nfe/normalize')) return original(...args);
  const t = performance.now(),
    r = await original(...args);
  global.perfTiming.python = Number(r.headers.get('x-duration'));
  global.perfTiming.upstream = performance.now() - t;
  return r;
};
module.exports = timing;
