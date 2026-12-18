module.exports = async ids => {
  const {issue} = require('../src/lib/sessions');
  return new Map(await Promise.all(ids.map(async id => [id, await issue(id)])));
};
