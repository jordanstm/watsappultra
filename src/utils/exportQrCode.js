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
      timeout: 0
    });
    return true;
  } catch {
    return false;
  }
}

export async function observeQrCode(page, onChange) {
  let lastRef = null;
  let qrWasVisible = false;
  let firstQrSent = false;

  // Aguarda o primeiro QR aparecer
 if (!(await isSessionActive(page))) {
  await page.waitForSelector('[data-ref]', { visible: true, timeout: 60000 });
}

  const interval = setInterval(async () => {
    const currentRef = await page.evaluate(() => {
      const el = document.querySelector('[data-ref]');
      return el?.getAttribute('data-ref') || null;
    });

    // Primeiro QR gerado
    if (currentRef && !qrWasVisible) {
      qrWasVisible = true;
      lastRef = currentRef;
      firstQrSent = true;
      onChange({ state: "generated", ref: currentRef });
      return;
    }

    // QR expirado e novo gerado
    if (currentRef && currentRef !== lastRef && qrWasVisible) {
      onChange({ state: "expired" });
      lastRef = currentRef;
      onChange({ state: "regenerated", ref: currentRef });
      return;
    }

    // QR escaneado
    if (!currentRef && qrWasVisible) {
      onChange({ state: "connected" });
      clearInterval(interval);
    }
  }, 1000);

  return () => clearInterval(interval);
}
