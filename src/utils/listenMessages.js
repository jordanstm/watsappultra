/**
 * Monitora os chats do WhatsApp Web e detecta mensagens não lidas.
 * Executa o callback para cada novo contato com mensagem não lida.
 *
 * @param {import('puppeteer').Page} page - Página do Puppeteer com WhatsApp Web carregado.
 * @param {(event: { sender: string, message?: string }) => void} callback
 *        Função chamada quando uma nova mensagem não lida é detectada.
 *
 * @returns {void}
 *
 * @example
 * // Exibe no console o número e a mensagem recebida
 * await listenMessages(page, ({ sender, message }) => {
 *   console.log(`📨 Nova mensagem de ${sender}: ${message}`);
 * });
 *
 * @example
 * // Responde automaticamente com uma mensagem personalizada
 * await listenMessages(page, async ({ sender, message }) => {
 *   await openChat(page, sender);
 *   await sendText(page, sender, `Olá! Recebi sua mensagem: "${message}"`);
 * });
 */
export async function listenMessages(page, callback) {
  const respondidos = new Set();

  async function verificarChats() {
    try {
      const chats = await page.$$('div[role="listitem"]');
     // console.log('🔍 Total de chats encontrados:', chats.length);

      for (const chat of chats) {
        const temMensagemNaoLida = await chat.$$eval('span', spans =>
          spans.some(span => /^\d+$/.test(span.innerText.trim()))
        );

        if (!temMensagemNaoLida) continue;

        const span = await chat.$('span[title]');
        if (!span) continue;

        const numero = await page.evaluate(el => el.getAttribute('title'), span);
        if (!numero || respondidos.has(numero)) continue;

        respondidos.add(numero);
        console.log('📍 Mensagem não lida detectada de:', numero);

        // Tenta abrir o chat e capturar a última mensagem
        await chat.click();
       // await page.waitForTimeout(1000); // aguarda renderização

        const mensagem = await page.evaluate(() => {
          const msgs = document.querySelectorAll('span.selectable-text.copyable-text');
          return msgs.length ? msgs[msgs.length - 1].innerText : null;
        });

      //  console.log(`💬 Última mensagem de ${numero}:`, mensagem);
        await callback({ sender: numero, message: mensagem });
        respondidos.delete(numero);
      }
    } catch (err) {
      console.log('❌ Erro ao verificar chats:', err.message);
    }
  }

  setInterval(verificarChats, 1000);
}
