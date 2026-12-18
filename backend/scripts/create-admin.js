const db = require('../src/lib/prisma');
const { valid, hash } = require('../src/lib/password');

async function create() {
  const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
  delete process.env.ADMIN_PASSWORD;
  if (await db.user.count({ where: {role: 'admin'} })) return console.info('Já existe administrador.');
  if (!name || name.trim().length < 3 || name.length > 50 || !/^\S+@\S+\.\S+$/.test(email || '') ||
      !valid(password, 16)) throw new Error();
  const digest = await hash(password);
  await db.$transaction(async tx => {
    if (await tx.user.findFirst({where:{OR:[{role:'admin'}, {email}, {name}]}})) throw new Error();
    await tx.user.create({data:{name,email,password:digest,role:'admin'}});
  }, { isolationLevel: 'Serializable' });
  console.info('Administrador criado.');
}
create().catch(() => {
  console.error('Criação recusada. Confira ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD e contas existentes.');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
