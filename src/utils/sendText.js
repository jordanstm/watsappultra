import { openChat } from './openChat.js';


export async function sendText(page, contactName, message) {
  await openChat(page, contactName);

  // Espera o campo de digitação real da conversa
  const inputSelector = 'div[contenteditable="true"][data-tab="10"]';
  await page.waitForSelector(inputSelector, { visible: true });

  // Digita e envia
  await page.type(inputSelector, message);
  await page.keyboard.press('Enter');

  console.log(`✅ Mensagem enviada para ${contactName}: "${message}"`);

  // Voltar para a lista de conversas clicando na barra de pesquisa
  try {

    // Espera o botão de "Mais opções" ficar visível
    const botaoMaisOpcoes = 'button[aria-label="Mais opções"][data-tab="6"]';
    await page.waitForSelector(botaoMaisOpcoes, { visible: true });
    await page.click(botaoMaisOpcoes);
    console.log('📂 Menu da conversa ativa aberto.');


    // Espera o botão "Fechar" aparecer no menu
    await page.waitForFunction(() => {
      const items = Array.from(document.querySelectorAll('li[role="button"]'));
      return items.some(item => item.innerText.trim() === 'Fechar conversa');
    }, { timeout: 5000 });

    await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('li[role="button"]'));
      const fecharItem = items.find(item => item.innerText.trim() === 'Fechar conversa');
      if (fecharItem) fecharItem.click();


    });
    console.log('↩️ Conversa fechada com sucesso.');

    //await delay(10000); // espera meio segundo
    await voltarParaListaDeConversas(page);


  } catch (err) {
    console.log('❌ Não conseguiu voltar para a tela de conversas:', err.message);
  }


}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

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
