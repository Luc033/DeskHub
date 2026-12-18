// Only static event names and explicitly allowed diagnostic metadata reach logs.
function sanitize(value,depth=0) {
  if (!value || typeof value !== 'object' || depth > 3) return {};
  const result = {};
  if (/^P[0-9]{4}$/.test(value.code)) result.code=value.code;
  if (Number.isInteger(value.status)) result.status=value.status;
  if (value.cause) result.cause=sanitize(value.cause,depth+1);
  return result;
}
const log = level => (event,data) => console[level](JSON.stringify({level,event,...sanitize(data)}));
module.exports={error:log('error'),info:log('info'),warn:log('warn'),sanitize};
