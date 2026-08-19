const multer = require('multer');

const maxXmlSizeMb = Number(
  process.env.MAX_NFE_XML_SIZE_MB || 5
);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: maxXmlSizeMb * 1024 * 1024,
    files: 1,
  },

  fileFilter: (req, file, cb) => {
    const filename = (
      file.originalname ||
      ''
    ).toLowerCase();

    const allowedMimeTypes = [
      'application/xml',
      'text/xml',
      'application/octet-stream',
    ];

    const hasXmlExtension =
      filename.endsWith('.xml');

    const hasAllowedMimeType =
      allowedMimeTypes.includes(
        file.mimetype
      );

    if (
      hasXmlExtension ||
      hasAllowedMimeType
    ) {
      return cb(null, true);
    }

    return cb(
      new Error(
        'O arquivo enviado deve estar no formato XML.'
      )
    );
  },
}).single('file');

function nfeXmlUpload(req, res, next) {
  upload(
    req,
    res,
    (error) => {
      if (!error) {
        return next();
      }

      if (
        error instanceof
          multer.MulterError &&
        error.code ===
          'LIMIT_FILE_SIZE'
      ) {
        return res
          .status(413)
          .json({
            error:
              `O arquivo XML excede o limite de ${maxXmlSizeMb} MB.`,
          });
      }

      if (
        error instanceof
        multer.MulterError
      ) {
        return res
          .status(400)
          .json({
            error:
              `Erro no upload do XML: ${error.message}`,
          });
      }

      console.error(
        '[NF-e Reader] Erro no upload do XML:',
        error.message
      );

      return res
        .status(400)
        .json({
          error:
            error.message ||
            'Não foi possível receber o arquivo XML.',
        });
    }
  );
}

module.exports = nfeXmlUpload;