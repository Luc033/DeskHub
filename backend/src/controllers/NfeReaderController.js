const ANALYZER_URL = (
  process.env.NFE_ANALYZER_URL ||
  'http://nfe-analyzer:8000'
).replace(/\/+$/, '');


// ==========================================================
// UTILITÁRIOS
// ==========================================================

function getAnalyzerError(data, fallback) {
  if (!data) {
    return fallback;
  }

  if (typeof data.detail === 'string') {
    return data.detail;
  }

  if (
    data.detail &&
    typeof data.detail === 'object' &&
    data.detail.message
  ) {
    return data.detail.message;
  }

  return fallback;
}


function validateXml(req, res) {
  if (!req.file) {
    res.status(400).json({
      error: 'Nenhum arquivo XML foi enviado.'
    });

    return false;
  }

  const filename = (
    req.file.originalname ||
    ''
  );

  if (!filename.toLowerCase().endsWith('.xml')) {
    res.status(400).json({
      error: 'O arquivo enviado deve estar no formato XML.'
    });

    return false;
  }

  return true;
}


function createXmlBlob(file) {
  return new Blob(
    [file.buffer],
    {
      type:
        file.mimetype ||
        'application/xml'
    }
  );
}


// ==========================================================
// CONTROLLER
// ==========================================================

module.exports = {

  async normalize(req, res) {
    if (!validateXml(req, res)) {
      return;
    }

    const formData =
      new FormData();

    formData.append(
      'file',
      createXmlBlob(req.file),
      req.file.originalname
    );

    const abortController =
      new AbortController();

    const timeout = setTimeout(
      () => abortController.abort(),
      30000
    );

    try {
      const response = await fetch(
        `${ANALYZER_URL}/nfe/normalize`,
        {
          method: 'POST',
          body: formData,
          signal: abortController.signal
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        const status =
          response.status >= 500
            ? 502
            : response.status;

        console.error(
          '[NF-e Reader] Falha ao normalizar XML:',
          response.status,
          data
        );

        return res.status(status).json({
          error:
            getAnalyzerError(
              data,
              'Não foi possível processar o XML da NF-e.'
            ),
          details:
            data?.detail ?? null
        });
      }

      return res.json(data);

    } catch (error) {

      if (
        error.name ===
        'AbortError'
      ) {
        console.error(
          '[NF-e Reader] Timeout durante leitura do XML.'
        );

        return res.status(504).json({
          error:
            'A leitura do XML demorou mais que o permitido.'
        });
      }

      console.error(
        '[NF-e Reader] Falha de comunicação com Python:',
        error.message
      );

      return res.status(503).json({
        error:
          'Não foi possível comunicar com o serviço de leitura de NF-e.'
      });

    } finally {
      clearTimeout(timeout);
    }
  }

};