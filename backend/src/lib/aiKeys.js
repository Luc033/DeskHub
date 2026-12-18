const {randomBytes,createCipheriv,createDecipheriv} = require('node:crypto');
const fields = {geminiKey:'apiKey',openaiKey:'openaiKey',groqKey:'groqKey'};
function key() {
  const raw = process.env.ENCRYPTION_KEY;
  if (!/^[a-f0-9]{64}$/i.test(raw) || new Set(raw).size < 8) throw new Error('Chave inválida');
  return Buffer.from(raw,'hex');
}
function aad(field) {
  if (!Object.values(fields).includes(field)) throw new Error('Provedor inválido');
  return Buffer.from('deskhub:ai:v1:'+field);
}
function seal(field,raw) {
  if (typeof raw !== 'string' || !/^[A-Za-z0-9._-]{12,1024}$/.test(raw))
    throw new Error('Formato inválido');
  const nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key(),nonce);
  cipher.setAAD(aad(field));
  const body=Buffer.concat([cipher.update(raw,'utf8'),cipher.final()]);
  return 'v1:'+Buffer.concat([nonce,cipher.getAuthTag(),body]).toString('base64');
}
function open(field,value) {
  if (!/^v1:[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error('Conversão necessária');
  const bytes=Buffer.from(value.slice(3),'base64');
  if (bytes.length<40 || 'v1:'+bytes.toString('base64')!==value) throw new Error('Envelope inválido');
  const cipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(0,12),{authTagLength:16});
  cipher.setAAD(aad(field));
  cipher.setAuthTag(bytes.subarray(12,28));
  return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8');
}
function convert(row) {
  const data={};
  for(const field of Object.values(fields)) {
    const value=row[field];
    if (!value) continue;
    if (value.startsWith('v1:')) { open(field,value); continue; }
    data[field]=seal(field,value);
    if(open(field,data[field])!==value) throw new Error('Falha de verificação');
  }
  return data;
}
module.exports={fields,seal,open,convert};
