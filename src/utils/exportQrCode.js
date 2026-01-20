import QRCode from 'qrcode';
/**
 * Monitora o QR Code da interface do WhatsApp Web e emite eventos conforme o estado.
 *
 * @param {import('puppeteer').Page} page - Página do Puppeteer com WhatsApp Web carregado.
 * @param {(event: { state: "generated" | "regenerated" | "expired" | "connected", ref?: string }) => void} onChange
 *        Callback chamado quando o QR é gerado, regenerado, expirado ou escaneado.
 *
 * @returns {() => void} Função para parar o monitoramento.
 */
export async function isSessionActive(page) {
  try {
    await page.waitForSelector('div[contenteditable="true"][aria-label="Caixa de texto de pesquisa"]', {
      timeout: 5000
    });
    return true;
  } catch {
    return false;
  }
}
async function gerarQrBase64(ref) {
  const base64 = await QRCode.toDataURL(ref);
  return base64; // já vem com o prefixo data:image/png;base64,...
}

export async function observeQrCode(page, onChange) {
  let lastRef = null;
  let qrWasVisible = false;
  let firstQrSent = false;

  // Aguarda o primeiro QR aparecer
 if ((await isSessionActive)===false) {
  await page.waitForSelector('[data-ref]', { visible: true, timeout: 10000 });
}

  const interval = setInterval(async () => {
    const currentRef = await page.evaluate(() => {
        const el = document.querySelector('[data-ref]');
        return el ? el.getAttribute('data-ref') : null;
      
    });

    // Primeiro QR gerado
    if (currentRef && !qrWasVisible) {
      qrWasVisible = true;
      lastRef = currentRef;
      firstQrSent = true;
      let base64 = await gerarQrBase64(currentRef);
      onChange({ state: "generated", ref: base64 });
      return;
    }

    // QR expirado e novo gerado
    if (currentRef && currentRef !== lastRef && qrWasVisible) {
      onChange({ state: "expired" });
      lastRef = currentRef;
       let base64 = await gerarQrBase64(currentRef);
      onChange({ state: "regenerated", ref: base64 });
      return;
    }

    // QR escaneado
    if (!currentRef && qrWasVisible) {
      onChange({ state: "connected",ref:null });
      clearInterval(interval);
    }
  }, 3000);

  return () => clearInterval(interval);
}
