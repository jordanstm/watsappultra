import { openChat } from './openChat.js';
import * as dbLocal from '../db_local.js';
import { focusLock } from './focusLock.js';
import { botLog } from './logger.js';

export async function sendText(page, contactName, message) {
  const persona = dbLocal.getConfig('typing_persona') || 'padrao';
  
  let minDelay = 100;
  let maxDelay = 180;

  if (persona === 'jovem') {
    minDelay = 60;
    maxDelay = 110;
  } else if (persona === 'idoso') {
    minDelay = 300;
    maxDelay = 500;
  }

  focusLock.lock(contactName);

  // Sentinela de Interrupção temporariamente desativada para estabilidade
  // O bot focará 100% em entregar a mensagem antes de ler a próxima.

  const inputSelector = '[contenteditable="true"][data-tab="10"]';
  await page.waitForSelector('[contenteditable="true"][data-tab]', { visible: true });
  await page.click(inputSelector); // Foco explícito para garantir a digitação no lugar certo
  await new Promise(r => setTimeout(r, 500)); // Estabilização de foco

  try {
      // Limpa os resquícios do marcador de digitando invisível ("\u200B")
      await page.keyboard.down('Control');
      await page.keyboard.press('A');
      await page.keyboard.up('Control');
      await page.keyboard.press('Backspace');

      // Loop de digitação blindado sem interrupções
      for (let i = 0; i < message.length; i++) {
          await page.type(inputSelector, message[i], { 
              delay: Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay 
          });
      }
    
    await new Promise(r => setTimeout(r, 800)); // Pausa humana antes de enviar
    
    // Clicar no botão de enviar (mais garantido que a tecla Enter)
    const sendButtonSelector = '[data-testid="send"], span[data-icon="send"]';
    const sendBtn = await page.$(sendButtonSelector);
    if (sendBtn) {
        await sendBtn.click();
    } else {
        await page.keyboard.press('Enter'); // Fallback
    }
    
    // VERIFICAÇÃO DE ENTREGA: O campo deve estar vazio após enviar
    await new Promise(r => setTimeout(r, 800));
    const isCleared = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        return el ? el.innerText.trim() === "" : true; // Se não achar o elemento, sumiu da tela (bom sinal)
    }, inputSelector);

    if (!isCleared) {
        botLog(`⚠️ [SEND] Texto preso na caixa de ${contactName}. Forçando envio...`);
        await page.click(inputSelector);
        await page.keyboard.press('Enter');
        
        // Segunda tentativa via botão
        const sendBtnRetry = await page.$(sendButtonSelector);
        if (sendBtnRetry) await sendBtnRetry.click();
    }

    botLog(`✅ [SEND] Resposta completa enviada para ${contactName}`);

  } catch (err) {
      if (err.message === 'USER_INTERRUPTED') {
          botLog(`🧹 [SEND] Rascunho limpo. Bot voltou a ouvir o cliente.`);
      } else {
          botLog(`❌ [SEND] Erro ao enviar: ${err.message}`);
      }
  } finally {
      // Remover Sentinela e Destravar
      await page.evaluate(() => {
          if (window.chatSentry) {
              window.chatSentry.disconnect();
              delete window.chatSentry;
          }
      });
      focusLock.unlock();

      // Fechar conversa rigorosamente para liberar alertas visuais (MUITO IMPORTANTE)
      try {
        const searchSelectors = [
            'input[placeholder="Pesquisar ou começar uma nova conversa"]',
            'input[aria-label="Pesquisar ou começar uma nova conversa"]',
            '[data-testid="chat-list-search-container"] input'
        ];
        
        let found = false;
        for (const sel of searchSelectors) {
            const searchBox = await page.$(sel);
            if (searchBox) {
                await searchBox.click();
                // Primeiro Escape limpa a pesquisa, Segundo Escape fecha o chat atual
                await page.keyboard.press('Escape');
                await new Promise(r => setTimeout(r, 200));
                await page.keyboard.press('Escape');
                found = true;
                break;
            }
        }

        if (!found) {
            // Em último caso, solta dois Escapes globais
            await page.keyboard.press('Escape');
            await new Promise(r => setTimeout(r, 200));
            await page.keyboard.press('Escape');
        }
        await new Promise(r => setTimeout(r, 600));
      } catch (e) {}
  }
}
