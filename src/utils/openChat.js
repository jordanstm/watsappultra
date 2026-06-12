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
  const searchSelector = '#side [contenteditable="true"]';
  let visualSearchWorked = false;

  try {
    console.log('🔍 Procurando campo de busca (Modelo Nativo 2024/2025)...');
    
    // O WhatsApp Web mudou de contenteditable para um <input> real!
    const searchSelectors = [
        'input[placeholder="Pesquisar ou começar uma nova conversa"]',
        'input[aria-label="Pesquisar ou começar uma nova conversa"]',
        '[data-testid="chat-list-search-container"] input'
    ];
    
    let searchBox = null;
    for (const sel of searchSelectors) {
        try {
            searchBox = await page.waitForSelector(sel, { visible: true, timeout: 2000 });
            if (searchBox) break;
        } catch (e) {}
    }

    if (!searchBox) {
        throw new Error("Não foi possível achar a barra de pesquisa na UI (input não encontrado).");
    }

    // Fechar qualquer conversa ativa para evitar falsos positivos do input
    await page.keyboard.press('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    // Pressionar escape novamente no caso de já estar com uma busca em andamento
    await page.keyboard.press('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));

    await searchBox.click();

    // Limpa o campo antes de digitar
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');

    await page.keyboard.type(contactName);
    await new Promise(resolve => setTimeout(resolve, 3000)); // Mais tempo para a busca renderizar

    console.log(`📨 Validando resultados para: "${contactName}"...`);
    
    const clickSuccess = await page.evaluate((target) => {
        if (typeof target !== 'string') return false;
        
        const cleanTarget = target.replace(/\D/g, '');
        const isTargetNumber = cleanTarget.length >= 8;
        const searchTarget = target.toLowerCase().replace('@c.us', '').trim();

        // 1. Tentar o botão explícito "Conversar com..." (para números novos)
        const allElements = Array.from(document.querySelectorAll('span, div'));
        const directChatOption = allElements.find(el => {
            const txt = el.innerText || "";
            return txt.includes('Conversar com') && txt.includes(cleanTarget);
        });
        
        if (directChatOption) {
            let clickable = directChatOption;
            // Busca o container clicável subindo na árvore
            for (let i = 0; i < 5; i++) {
                if (!clickable) break;
                const role = clickable.getAttribute ? clickable.getAttribute('role') : null;
                if (role === 'button' || role === 'listitem' || clickable.tagName === 'DIV') {
                    clickable.click();
                    return true;
                }
                clickable = clickable.parentElement;
            }
        }

        // 2. Tentar encontrar na lista de resultados filtrada (#pane-side)
        const listItems = Array.from(document.querySelectorAll('#pane-side div[role="listitem"], #pane-side div[role="row"]'));
        
        for (const item of listItems) {
            const itemText = (item.innerText || "").toLowerCase();
            const cleanItemText = itemText.replace(/\D/g, '');

            // Comparação por Nome ou por Número
            const matchByName = itemText.includes(searchTarget);
            const matchByNumber = isTargetNumber && cleanItemText.includes(cleanTarget);

            if (matchByName || matchByNumber) {
                item.click();
                return true;
            }
        }
        
        return false;
    }, contactName);

    if (!clickSuccess) {
        console.log(`⚠️ Alvo "${contactName}" não encontrado na lista visual.`);
        visualSearchWorked = false;
    } else {
        const chatInputSelector = '[contenteditable="true"][data-tab="10"]';
        try {
            await page.waitForSelector(chatInputSelector, { visible: true, timeout: 8000 });
            console.log(`✅ Chat com "${contactName}" confirmado e aberto.`);
            visualSearchWorked = true;
        } catch (e) {
            console.log(`❌ Campo de digitação não apareceu para "${contactName}".`);
            visualSearchWorked = false;
        }
    }
  } catch (err) {
    console.log('❌ Erro crítico na busca visual:', err.message);
  }

  if (!visualSearchWorked) {
    try {
      const justNumbers = contactName.replace(/\D/g, '');
      if (justNumbers.length > 8) {
          await page.goto(`https://web.whatsapp.com/send?phone=${justNumbers}`);
          // Espera a lista de contatos carregar, não a barra de pesquisa que pode estar corrompida
          await page.waitForSelector('#pane-side', { timeout: 60000 });
          await page.waitForSelector('[contenteditable="true"][data-tab="10"]', { visible: true, timeout: 15000 });
          console.log(`✅ Chat com "${contactName}" aberto via URL Direta.`);
      } else {
          throw new Error(`Contato "${contactName}" não encontrado (e não é um número de telefone aplicável para link de envio).`);
      }
    } catch (fallbackErr) {
      console.error('❌ Falha ao abrir o chat (Método visual e URL falharam):', fallbackErr.message);
      throw fallbackErr; // Lança para o chamador saber que quebrou
    }
  }
}
