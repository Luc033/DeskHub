const multer = require('multer');

const maxZipSizeMb = Number(
  process.env.MAX_NFE_ZIP_SIZE_MB || 50
);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: maxZipSizeMb * 1024 * 1024,
    files: 1
  }
}).single('file');


function nfeBatchUpload(req, res, next) {

  upload(req, res, (error) => {

    if (!error) {
      return next();
    }

    // ======================================================
    // ARQUIVO MAIOR QUE O LIMITE
    // ======================================================

    if (
      error instanceof multer.MulterError &&
      error.code === 'LIMIT_FILE_SIZE'
    ) {

      return res.status(413).json({
        error: `O arquivo ZIP excede o limite de ${maxZipSizeMb} MB.`
      });
    }

    // ======================================================
    // MAIS DE UM ARQUIVO OU CAMPO INCORRETO
    // ======================================================

    if (error instanceof multer.MulterError) {

      return res.status(400).json({
        error: `Erro no upload do arquivo: ${error.message}`
      });
    }

    // ======================================================
    // OUTRO ERRO
    // ======================================================

    console.error(
      '[NF-e Batch] Erro no upload:',
      error.message
    );

    return res.status(400).json({
      error: 'Não foi possível receber o arquivo ZIP.'
    });

  });

}


module.exports = nfeBatchUpload;