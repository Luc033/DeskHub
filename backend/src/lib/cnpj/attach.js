const { normalizeCNPJ, valid, uuid } = require('./validate');
async function attach(tx, userId, data, row) {
  const value = data.cnpj === undefined ? row?.cnpj : data.cnpj;
  const changed = normalizeCNPJ(value) !== normalizeCNPJ(row?.cnpj);
  const id =
    data.cnpjSnapshotId === undefined ? (changed ? null : row?.cnpjSnapshotId) : data.cnpjSnapshotId;
  if (!id) {
    if (id != null) return false;
    if (row?.cnpjSnapshotId && !changed) return false;
    if (row && changed)
      Object.assign(data, {
        cnpjSnapshotId: null,
        cnpjSnapshotAttachedAt: null,
        cnpjComplement: null,
        companyName: data.companyName === '' ? '' : null,
      });
    return true;
  }
  if (!valid(value) || !uuid(id)) return false;
  const snap = await tx.cnpjSnapshot.findFirst({
    where: { id, userId, cnpj: normalizeCNPJ(value) },
    select: { payload: true },
  });
  if (!snap) return false;
  data.companyName = snap.payload.razao_social || (!changed && row?.companyName) || '';
  if (row?.cnpjSnapshotId !== id) data.cnpjSnapshotAttachedAt = new Date();
  return true;
}
module.exports = attach;
