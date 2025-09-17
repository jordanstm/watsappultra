/**
 * Abre o chat com o contato especificado no WhatsApp Web.
 *
 * @param {import('puppeteer').Page} page - Página do Puppeteer com WhatsApp Web carregado.
 * @param {string} contactName - Nome ou número do contato conforme aparece no WhatsApp.
 *
 * @returns {Promise<void>}
 *
 * @throws {Error} Se o contato não for encontrado na busca.
 *
 * @example
 * // Abrir chat com número internacional
 * await openChat(page, '+5511999999999');
 *
 * @example
 * // Abrir chat com nome salvo na agenda
 * await openChat(page, 'João da Silva');
 */
export async function openChat(page, contactName) {
  const searchSelector = 'div[contenteditable="true"][aria-label="Caixa de texto de pesquisa"]';

  try {
    console.log('🔍 Procurando campo de busca...');
    await page.waitForSelector(searchSelector, { visible: true, timeout: 60000 });
    await page.click(searchSelector);

    // Limpa o campo antes de digitar
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');

    await page.keyboard.type(contactName);
    await new Promise(resolve => setTimeout(resolve, 100));

    console.log('📨 Tentando abrir conversa...');
    const chatSelector = `span[title="${contactName}"]`;
    const chatExists = await page.$(chatSelector);

    if (!chatExists) {
      throw new Error(`Contato "${contactName}" não encontrado na busca.`);
    }

    await page.click(chatSelector);
    await page.waitForSelector('div[contenteditable="true"][data-tab="10"]', { visible: true, timeout: 200 });
    console.log(`✅ Chat com "${contactName}" aberto.`);
  } catch (err) {
    console.error('❌ Falha ao abrir o chat:', err.message);
  }
}
