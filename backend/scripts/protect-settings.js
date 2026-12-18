const db = require('../src/lib/prisma');
const {convert} = require('../src/lib/aiKeys');
async function run() {
  require('../src/config/security').validateSecurityConfig();
  const {BACKUP_SHA256:checksum, TEMPLATE_OWNER_ID:id} = process.env;
  if (!/^[0-9a-f]{64}$/i.test(checksum)) throw new Error();
  const {createHash}=require('node:crypto');
  const {createReadStream}=require('node:fs');
  const hash=createHash('sha256');
  let size=0;
  for await(const chunk of createReadStream(process.env.BACKUP_FILE || '/run/backup.dump')) {
    if (!size && chunk.subarray(0,5).toString()!=='PGDMP') throw new Error();
    size+=chunk.length;
    hash.update(chunk);
  }
  if(size<100 || hash.digest('hex')!==checksum.toLowerCase()) throw new Error();
  await db.$transaction(async tx => {
    for (const row of await tx.aiSetting.findMany()) {
      const data=convert(row);
      if (Object.keys(data).length) await tx.aiSetting.update({where:{id:row.id},data});
    }
    if (!id) return;
    const legacy=await tx.systemSetting.findUnique({where:{id:'global_config'}});
    const owner=await tx.user.findUniqueOrThrow({where:{id}});
    if (!legacy) return;
    const data={};
    for (const field of ['defaultTratativaPhone','defaultTratativaTicket']) {
      const text=legacy[field] ?? legacy.defaultTratativa;
      if (owner[field]===null && text!=null) data[field]=text;
    }
    if(Object.keys(data).length) await tx.user.update({where:{id},data});
  },{isolationLevel:'Serializable'});
}
run().then(()=>console.info('Conversão verificada.')).catch(()=>{
  console.error('Conversão recusada. Confira backup, chave e destinatário.');
  process.exitCode=1;
}).finally(()=>db.$disconnect());
