import fs from 'fs';
import { openChat } from './openChat.js';
/**
 * Envia um arquivo para um contato no WhatsApp Web, com uma mensagem opcional.
 *
 * @param {import('puppeteer').Page} page - Página do Puppeteer com WhatsApp Web carregado.
 * @param {string} contactName - Nome ou número do contato conforme aparece no WhatsApp.
 * @param {string} filePath - Caminho absoluto do arquivo a ser enviado.
 * @param {string} [messageText='Segue o arquivo solicitado.'] - Mensagem que acompanha o arquivo.
 *
 * @returns {Promise<void>}
 *
 * @throws {Error} Se o arquivo não existir ou algum seletor não for encontrado.
 *
 * @example
 * // Enviar um PDF com mensagem padrão
 * await sendFile(page, '+5511999999999', 'c:/Ultrasoft/pdf/RAIOX.pdf');
 *
 * @example
 * // Enviar um arquivo com mensagem personalizada
 * await sendFile(page, 'João da Silva', '/home/user/docs/contrato.pdf', 'Segue o contrato assinado.');
 */
export async function sendFile(page, contactName, filePath, messageText = 'Segue o arquivo solicitado.') {
  if (!fs.existsSync(filePath)) {
    console.log(`❌ Arquivo não encontrado: ${filePath}`);
    return;
  }

  await openChat(page, contactName);
  await page.waitForSelector('div[contenteditable="true"][data-tab]', { visible: true });

  try {
    await page.waitForSelector('button[title="Anexar"]', { visible: true });
    await page.click('button[title="Anexar"]');
    console.log('📎 Botão de anexar clicado.');
  } catch (err) {
    console.log('❌ Botão de anexar não encontrado:', err.message);
    return;
  }

  try {
    const fileInputHandle = await page.$('input[type="file"]');
    if (!fileInputHandle) {
      console.log('❌ Campo de upload não encontrado.');
      return;
    }

    await fileInputHandle.uploadFile(filePath);
    console.log('📁 Arquivo carregado.');
  } catch (err) {
    console.log('❌ Erro ao carregar o arquivo:', err.message);
    return;
  }

  try {
    const fallbackSelector = 'div[contenteditable="true"]:not([data-tab="1"])';
    await page.waitForSelector(fallbackSelector, { visible: true, timeout: 3000 });
    await page.type(fallbackSelector, messageText);
    console.log('💬 Mensagem adicionada via fallback.');
  } catch (err) {
    console.log('⚠️ Nenhum campo de texto disponível. Enviando sem mensagem.');
  }

  try {
    await page.waitForSelector('div[role="button"][aria-label="Enviar"]', { visible: true });
    await page.click('div[role="button"][aria-label="Enviar"]');

    const botaoMaisOpcoes = 'button[aria-label="Mais opções"][data-tab="6"]';
    await page.waitForSelector(botaoMaisOpcoes, { visible: true });
    await page.click(botaoMaisOpcoes);
    console.log('📂 Menu da conversa ativa aberto.');

    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('li[role="button"]'));
      const fecharItem = items.find(item => item.innerText.trim() === 'Fechar conversa');
      if (fecharItem) fecharItem.click();
    });

    console.log('↩️ Conversa fechada com sucesso.');
    voltarParaListaDeConversas(page);

    console.log(`✅ Arquivo enviado para ${contactName}`);
  } catch (err) {
    console.log('❌ Falha ao clicar em enviar:', err.message);
  }
}
/**
 * Retorna para a lista de conversas após o envio do arquivo.
 *
 * @param {import('puppeteer').Page} page - Página do Puppeteer com WhatsApp Web carregado.
 *
 * @returns {Promise<void>}
 */
async function voltarParaListaDeConversas(page) {
  try {
    const searchSelector = 'div[contenteditable="true"][aria-label="Caixa de texto de pesquisa"]';
    await page.waitForSelector(searchSelector, { visible: true, timeout: 60000 });
    await page.click(searchSelector);
    console.log('↩️ Voltou para a lista de conversas.');
  } catch (err) {
    console.log('❌ Erro ao tentar voltar para a lista:', err.message);
  }
}
