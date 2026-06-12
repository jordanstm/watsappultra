import { start, sendTextTo, sendFileTo, startTypingTo, isWhatsAppReady } from './index.js';
import { processMessage } from './agent_brain.js';
import { startAdminServer, updateQrState, setManualSendTextFn } from './admin_server.js';
import { startScheduler } from './proactive_scheduler.js';
import { createWhatsAppInstance } from './whatsapp_engine.js';
import * as dbLocal from './db_local.js';

import dotenv from 'dotenv';
dotenv.config();

// O dev.js agora vai passar as variáveis de ambiente se existirem
startAdminServer(process.env.API_PORT || 3000, process.env.API_HOST || '0.0.0.0');
setManualSendTextFn(sendTextTo); // Registra para o Chat ao Vivo
startScheduler(sendTextTo, isWhatsAppReady);

start(
  ({ sender, message }) => {
    console.log(`📨 Mensagem recebida de ${sender}: ${message}`);
    processMessage(sender, message, sendTextTo, sendFileTo, startTypingTo).catch(err => {
      console.error(`Erro ao processar mensagem para ${sender}:`, err);
    });
  },
  {
    headless: process.env.HEADLESS === 'true', // Respeita o seu .env agora
    onQrCode: (ref) => {
      console.log('📊 Status da sessão:', ref.status);
      updateQrState(ref);
      if (ref.QrCode) {
          console.log('📸 QR Code gerado! Acesse http://localhost:3000 para visualizá-lo e escanear.');
      }
    },
  }
).then(() => {
  console.log('✅ [BOOT] Inicialização completa. Forçando status conectado no Dashboard.');
  updateQrState({ status: 'connected' });
}).catch(err => {
  console.error('❌ [BOOT] Falha crítica na inicialização:', err.message);
});

 const Responder= (sender)=> {
  sendTextTo(sender, 'Olá! Esta é uma resposta automática.').then(() => {
    console.log(`✅ Resposta enviada para ${sender}`);
    EnviarArquivo(sender);
  }).catch((err) => {
    console.error(`❌ Erro ao enviar resposta para ${sender}:`, err);
  });
 }
  const EnviarArquivo= (sender,filePath='c:/Ultrasoft/pdf/RAIOX.pdf')=> {
    sendFileTo('559381017017', filePath, 'Aqui está o arquivo solicitado.').then(() => {
      console.log(`✅ Arquivo enviado para ${sender}`);   
    }).catch((err) => {
      console.error(`❌ Erro ao enviar arquivo para ${sender}:`, err);
    });
   }

// --- [ADIÇÃO] INICIALIZAÇÃO DA INSTÂNCIA 2 (VENDAS) ---
if (dbLocal.getConfig('instancia2_ativa') === 'true') {
    console.log('🚀 [BOOT] Ativando Robô de Vendas (Instância 2)...');
    createWhatsAppInstance('2', 
        async ({ sender, message, api }) => {
            // Processa usando a API isolada da Instância 2
            processMessage(sender, message, api.sendText, api.sendFile, api.startTypingTo).catch(err => {
                console.error(`❌ Erro no ProcessMessage (Vendas):`, err);
            });
        },
        {
            headless: process.env.HEADLESS === 'true',
            onQrCode: (ref) => updateQrState(ref)
        }
    ).then(() => {
        console.log('✅ [BOOT] Robô de Vendas pronto.');
        updateQrState({ status: 'connected', id: '2' });
    });
}
