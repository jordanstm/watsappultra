import { botLog } from './logger.js';
import { waitForAudioDownload } from './downloadManager.js';
import { transcribeAudioBase64 } from './audioDecoder.js';
import { extractTextWithOCR, isPaymentReceipt } from '../ocr_service.js';
import path from 'path';

/**
 * Escuta mensagens não lidas, focando na mira física para áudios e comprovantes.
 */
// Trava global para garantir que o monitoramento só inicie UMA VEZ
let isListening = false;

export async function listenMessages(page, callback) {
    if (isListening) return;
    isListening = true;

    const respondidos = new Set();
    const lastProcessedId = new Map(); // Cache de IDs para evitar loops
    let isProcessing = false;

    async function verificarChats() {
        if (isProcessing) return;
        try {
            const chats = await page.$$('#pane-side [role="listitem"], #pane-side [data-testid^="list-item-"]');

            // botLog(`🔎 [SCANNER] Rodando... (${chats.length} chats visíveis)`);

            for (const chat of chats) {
                const chatData = await chat.evaluate(el => {
                    const badge = el.querySelector('[aria-label*="lida"], [aria-label*="unread"], ._akv0, ._aau-');
                    const nameEl = el.querySelector('span[title], [data-testid="cell-frame-title"]');

                    // Estratégia de limpeza: Pega o título, mas se tiver quebra de linha, tenta pegar a parte que não é número
                    let rawName = nameEl ? (nameEl.getAttribute('title') || nameEl.innerText || "Desconhecido") : "Desconhecido";
                    let lines = rawName.split('\n').map(l => l.trim()).filter(l => l.length > 0);
                    // O nome real costuma ser a linha que não contém "mensagem" ou números isolados
                    let name = lines.find(l => !l.match(/\d+/) && !l.toLowerCase().includes('mensag')) || lines[lines.length - 1];

                    return {
                        hasBadge: !!badge,
                        name: (name || "Desconhecido").trim()
                    };
                });

                if (!chatData.hasBadge) continue;

                const contactName = chatData.name;
                if (!contactName || contactName === 'Desconhecido' || respondidos.has(contactName)) {
                    // Se o chat ainda tem badge mas já processamos o último ID, o respondidos.has evita abrir o chat em loop infinito
                    if (respondidos.has(contactName) && !chatData.hasBadge) respondidos.delete(contactName);
                    continue;
                }

                botLog(`🎯 [ALVO] Processando: ${contactName}`);
                isProcessing = true;
                respondidos.add(contactName);

                try {
                    botLog(`🖱️ [ALVO] Abrindo conversa e rolando para o final...`);
                    await chat.click();
                    await new Promise(r => setTimeout(r, 800));

                    // Garante que o chat rolou para a última mensagem de forma ultra-agressiva
                    await page.evaluate(() => {
                        const main = document.querySelector('#main');
                        const pane = main?.querySelector('div[data-testid="conversation-panel-messages"], [role="region"], ._ajyl');
                        if (pane) {
                            pane.scrollTop = pane.scrollHeight;
                            // Tenta clicar no botão "Scroll to bottom" do WhatsApp se ele aparecer
                            const scrollBtn = main.querySelector('[data-testid="scroll-to-bottom"]');
                            if (scrollBtn) scrollBtn.click();
                        }
                    });

                    await new Promise(r => setTimeout(r, 2000));

                    const extractResult = await page.evaluate((lastId) => {
                        const main = document.querySelector('#main');
                        if (!main) return { error: 'Chat não carregado' };

                        // Busca todas as linhas de conversa (Padrão ARIA do WhatsApp)
                        const rows = Array.from(main.querySelectorAll('div[role="row"]'));
                        // Procura de baixo para cima a primeira mensagem recebida
                        const lastMsg = rows.reverse().find(row => row.querySelector('.message-in'));
                        if (!lastMsg) return { error: 'Nenhuma mensagem encontrada' };

                        const msgId = lastMsg.getAttribute('data-id') || lastMsg.querySelector('[data-id]')?.getAttribute('data-id');
                        if (!msgId) return { error: 'Mensagem sem ID' };

                        if (lastId && msgId === lastId) return { error: 'Já processada' };

                        const audioIcons = !!lastMsg.querySelector('[data-testid*="audio"], [data-testid*="play"], [aria-label*="voz"], [aria-label*="áudio"], [data-testid*="mic"], [data-testid*="ptt"]');
                        const imageIcons = !!lastMsg.querySelector('img, [data-testid="msg-img"]');
                        const docIcons = !!lastMsg.querySelector('[data-testid*="doc"], [data-testid*="document"]');
                        const textEl = lastMsg.querySelector('span[data-testid="selectable-text"], .copyable-text');

                        if (audioIcons) return { type: 'audio', msgId };
                        if (imageIcons) return { type: 'image', msgId };
                        if (docIcons) return { type: 'document', msgId };
                        if (textEl) return { type: 'text', data: textEl.innerText, msgId };
                        
                        return { error: 'Tipo ignorado', msgId };
                    }, lastProcessedId.get(contactName));

                    if (!extractResult || extractResult.error) {
                        if (extractResult?.error && extractResult.error !== 'Já processada' && extractResult.error !== 'Tipo ignorado') {
                            botLog(`⚠️ [ALVO] ${extractResult.error}`);
                        }
                        isProcessing = false;
                        continue;
                    }

                    botLog(`🎯 [ALVO] ID Capturado: ...${(extractResult.msgId || "N/A").slice(-8)}`);
                    lastProcessedId.set(contactName, extractResult.msgId);
                    let finalMessage = "";

                    if (extractResult.type === 'text') {
                        finalMessage = extractResult.data;
                        botLog(`📝 [TEXTO] Conteúdo: "${finalMessage}"`);
                    } else if (extractResult.type === 'audio' || extractResult.type === 'image' || extractResult.type === 'document') {
                        const isAudio = extractResult.type === 'audio';
                        botLog(`🎙️ [${extractResult.type.toUpperCase()}] Detectado. Acionando menu via Botão Direito...`);

                        // Abre o menu via ContextMenu
                        const menuStatus = await page.evaluate((id) => {
                            const row = document.querySelector(`[data-id="${id}"]`) ||
                                Array.from(document.querySelectorAll('.message-in')).find(m => m.getAttribute('data-id') === id);
                            if (!row) return "LINHA_NAO_LOCALIZADA";
                            const bubble = row.querySelector('[data-testid="msg-container"], .copyable-text') || row;
                            const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, buttons: 2 });
                            bubble.dispatchEvent(event);
                            return "MENU_SOLICITADO";
                        }, extractResult.msgId);

                        botLog(`🖱️ [${extractResult.type.toUpperCase()}] ${menuStatus}. Aguardando menu...`);
                        await new Promise(r => setTimeout(r, 1000));

                        const menuClicked = await page.evaluate(() => {
                            const items = Array.from(document.querySelectorAll('li, [role="menuitem"], [role="button"]'));
                            const target = items.find(i => {
                                const t = (i.innerText || "").toLowerCase();
                                return (t === 'baixar' || t === 'download') && !t.includes('windows');
                            });
                            if (target) { target.click(); return true; }
                            return false;
                        });

                        if (menuClicked) {
                            botLog(`✅ [${extractResult.type.toUpperCase()}] Download iniciado...`);
                            const captured = await waitForAudioDownload(15000);
                            
                            if (captured && captured.data) {
                                if (isAudio) {
                                    const trans = await transcribeAudioBase64(captured.data.split(',')[1]);
                                    finalMessage = `[Áudio Transcrito]: ${trans}`;
                                    botLog(`📝 [TRANSCRIÇÃO] ${trans}`);
                                } else {
                                    // Processamento de Imagem ou PDF via OCR
                                    const filePath = path.resolve('./downloads', captured.filename);
                                    const ocrText = await extractTextWithOCR(filePath);
                                    
                                    if (isPaymentReceipt(ocrText)) {
                                        finalMessage = `[COMPROVANTE DE PAGAMENTO DETECTADO]: O cliente enviou um documento que parece ser um comprovante. Conteúdo lido: ${ocrText.slice(0, 100)}...`;
                                        botLog(`💰 [COMPROVANTE] Validado via OCR.`);
                                    } else {
                                        finalMessage = `[ARQUIVO RECEBIDO]: O cliente enviou um arquivo (OCR: ${ocrText.slice(0, 50)}...)`;
                                        botLog(`📂 [ARQUIVO] OCR concluído, mas não parece comprovante.`);
                                    }
                                }
                            }
                        } else {
                            botLog(`⚠️ [${extractResult.type.toUpperCase()}] Opção 'Baixar' não apareceu.`);
                        }
                    }

                    if (finalMessage) {
                        await callback({ sender: contactName, message: finalMessage });
                    }

                } catch (err) {
                    botLog(`❌ [LISTEN] Erro ao processar chat: ${err.message}`);
                } finally {
                    isProcessing = false;
                    // Libera o contato em 2 segundos (tempo para o badge sumir)
                    setTimeout(() => respondidos.delete(contactName), 2000);
                }
                // Processar apenas UM chat por ciclo de 2s para garantir a mira do mouse
                break;
            }
        } catch (err) {
            botLog(`⚠️ [LISTEN] Erro no ciclo de varredura: ${err.message}`);
        }
    }

    setInterval(verificarChats, 2000);
}
