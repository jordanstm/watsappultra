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
    // Tenta encontrar ou o campo de busca ou a lista de chats (sinais claros de conexão)
    const active = await page.evaluate(() => {
        const searchBar = document.querySelector('#side [contenteditable="true"]');
        const chatList = document.querySelector('#pane-side');
        return !!(searchBar || chatList);
    });
    return active;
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

  console.log('🔍 [OBSERVER] Iniciando monitoramento de QR Code...');
  console.log('⏳ [OBSERVER] Aguardando estabilização da sessão (Grace Period)...');

  // Grace Period: Tenta detectar conexão por até 3 segundos antes de assumir que precisa de QR
  for (let i = 0; i < 3; i++) {
    const connected = await isSessionActive(page);
    if (connected) {
      console.log('✅ [OBSERVER] Sessão detectada no Grace Period. Pulando QR.');
      onChange({ state: "connected", ref: null });
      return () => {};
    }
    await new Promise(r => setTimeout(r, 1000));
  }

  // Aguarda o primeiro QR aparecer ou a sessão conectar
  const interval = setInterval(async () => {
    let currentRef = null;
    try {
      // Verifica se conectou enquanto esperávamos o QR
      const connected = await isSessionActive(page);
      if (connected) {
        console.log('✅ [OBSERVER] Sessão conectada durante o monitoramento.');
        onChange({ state: "connected", ref: null });
        clearInterval(interval);
        return;
      }

      currentRef = await page.evaluate(() => {
          const el = document.querySelector('[data-ref]');
          return el ? el.getAttribute('data-ref') : null;
      });
    } catch (e) {
      console.error('❌ [OBSERVER] Erro ao avaliar página:', e.message);
      clearInterval(interval);
      return;
    }

    // Primeiro QR gerado
    if (currentRef && !qrWasVisible) {
      console.log('📸 [OBSERVER] Novo QR Code detectado.');
      qrWasVisible = true;
      lastRef = currentRef;
      firstQrSent = true;
      let base64 = await gerarQrBase64(currentRef);
      onChange({ state: "generated", ref: base64 });
      return;
    }

    // QR expirado e novo gerado
    if (currentRef && currentRef !== lastRef && qrWasVisible) {
      console.log('🔄 [OBSERVER] QR Code atualizado/regenerado.');
      onChange({ state: "expired" });
      lastRef = currentRef;
      let base64 = await gerarQrBase64(currentRef);
      onChange({ state: "regenerated", ref: base64 });
      return;
    }

    // QR escaneado (sumiu da tela e a sessão está ativa)
    if (!currentRef && qrWasVisible) {
       const connected = await isSessionActive(page);
       if (connected) {
           console.log('✅ [OBSERVER] QR Code escaneado com sucesso.');
           onChange({ state: "connected", ref: null });
           clearInterval(interval);
       }
    }
  }, 3000);

  return () => clearInterval(interval);
}
