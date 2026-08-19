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

  // FastAPI geralmente devolve:
  //
  // {
  //   detail: "mensagem"
  // }

  if (typeof data.detail === 'string') {
    return data.detail;
  }

  // Em erros de validação podemos receber:
  //
  // {
  //   detail: {
  //      message: "...",
  //      errors: [...]
  //   }
  // }

  if (
    data.detail &&
    typeof data.detail === 'object' &&
    data.detail.message
  ) {

    return data.detail.message;
  }

  return fallback;
}


function validateZip(req, res) {

  if (!req.file) {

    res.status(400).json({
      error: 'Nenhum arquivo foi enviado.'
    });

    return false;
  }


  const filename = (
    req.file.originalname ||
    ''
  );


  if (!filename.toLowerCase().endsWith('.zip')) {

    res.status(400).json({
      error: 'O arquivo enviado deve estar no formato ZIP.'
    });

    return false;
  }


  return true;
}


function createZipBlob(file) {

  return new Blob(
    [file.buffer],
    {
      type:
        file.mimetype ||
        'application/zip'
    }
  );
}


// ==========================================================
// CONTROLLER
// ==========================================================

module.exports = {

  // ========================================================
  // CATÁLOGO
  // ========================================================

  async catalog(req, res) {

    try {

      const response = await fetch(
        `${ANALYZER_URL}/catalog`,
        {
          method: 'GET',

          headers: {
            Accept: 'application/json'
          }
        }
      );


      const data = await response
        .json()
        .catch(() => null);


      if (!response.ok) {

        console.error(
          '[NF-e Batch] Falha ao consultar catálogo:',
          response.status,
          data
        );


        return res.status(502).json({
          error:
            getAnalyzerError(
              data,
              'Não foi possível consultar o catálogo do analisador de NF-e.'
            )
        });
      }


      return res.json(data);


    } catch (error) {

      console.error(
        '[NF-e Batch] Serviço Python indisponível:',
        error.message
      );


      return res.status(503).json({
        error:
          'O serviço de análise de NF-e está indisponível.'
      });
    }
  },


  // ========================================================
  // INSPECIONAR ZIP
  // ========================================================

  async inspect(req, res) {

    if (!validateZip(req, res)) {
      return;
    }


    const filename = req.file.originalname;


    const formData = new FormData();


    formData.append(
      'file',
      createZipBlob(req.file),
      filename
    );


    const abortController =
      new AbortController();


    const timeout = setTimeout(
      () => abortController.abort(),
      120000
    );


    try {

      const response = await fetch(
        `${ANALYZER_URL}/batch/inspect`,
        {
          method: 'POST',

          body: formData,

          signal:
            abortController.signal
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


        return res.status(status).json({

          error:
            getAnalyzerError(
              data,
              'O analisador não conseguiu processar o arquivo ZIP.'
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
          '[NF-e Batch] Timeout durante inspeção.'
        );


        return res.status(504).json({
          error:
            'O processamento do arquivo demorou mais que o permitido.'
        });
      }


      console.error(
        '[NF-e Batch] Erro ao comunicar com Python:',
        error.message
      );


      return res.status(503).json({
        error:
          'Não foi possível comunicar com o serviço de análise de NF-e.'
      });


    } finally {

      clearTimeout(timeout);
    }
  },


  // ========================================================
  // ANALISAR ZIP
  // ========================================================

  async analyze(req, res) {

    // ======================================================
    // VALIDAR ZIP
    // ======================================================

    if (!validateZip(req, res)) {
      return;
    }


    // ======================================================
    // VALIDAR CONFIGURAÇÃO
    // ======================================================

    if (!req.body?.config) {

      return res.status(400).json({
        error:
          'A configuração da análise não foi informada.'
      });
    }


    let analysisConfig;


    // O multer recebe os campos multipart como string.
    // Ainda assim deixamos preparado caso algum middleware
    // futuro já entregue um objeto.

    if (
      typeof req.body.config ===
      'string'
    ) {

      try {

        analysisConfig =
          JSON.parse(
            req.body.config
          );

      } catch {

        return res.status(400).json({
          error:
            'A configuração da análise contém um JSON inválido.'
        });
      }

    } else {

      analysisConfig =
        req.body.config;
    }


    // ======================================================
    // PREPARAR MULTIPART NODE → PYTHON
    // ======================================================

    const formData =
      new FormData();


    formData.append(
      'file',
      createZipBlob(req.file),
      req.file.originalname
    );


    formData.append(
      'config',
      JSON.stringify(
        analysisConfig
      )
    );


    // ======================================================
    // TIMEOUT
    // ======================================================

    const abortController =
      new AbortController();


    const timeout = setTimeout(
      () => abortController.abort(),
      120000
    );


    try {

      // ====================================================
      // NODE → FASTAPI
      // ====================================================

      const response = await fetch(
        `${ANALYZER_URL}/batch/analyze`,
        {
          method: 'POST',

          body: formData,

          signal:
            abortController.signal
        }
      );


      const data = await response
        .json()
        .catch(() => null);


      // ====================================================
      // ERRO DO ANALISADOR
      // ====================================================

      if (!response.ok) {

        const status =
          response.status >= 500
            ? 502
            : response.status;


        console.error(
          '[NF-e Batch] Erro na análise:',
          response.status,
          data
        );


        return res.status(status).json({

          error:
            getAnalyzerError(
              data,
              'Não foi possível realizar a análise das NF-es.'
            ),

          details:
            data?.detail ?? null
        });
      }


      // ====================================================
      // SUCESSO
      // ====================================================

      return res.json(data);


    } catch (error) {

      // ====================================================
      // TIMEOUT
      // ====================================================

      if (
        error.name ===
        'AbortError'
      ) {

        console.error(
          '[NF-e Batch] Timeout durante análise.'
        );


        return res.status(504).json({
          error:
            'A análise demorou mais que o tempo permitido.'
        });
      }


      // ====================================================
      // PYTHON INDISPONÍVEL
      // ====================================================

      console.error(
        '[NF-e Batch] Falha de comunicação com Python:',
        error.message
      );


      return res.status(503).json({
        error:
          'Não foi possível comunicar com o serviço de análise de NF-e.'
      });


    } finally {

      clearTimeout(timeout);
    }
  }

};