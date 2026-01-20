import { start,sendTextTo,sendFileTo } from './index.js';


start(
  ({ sender, message }) => {
    console.log(`📨 Mensagem recebida de ${sender}: ${message}`);
    Responder(sender);
  },
  {
    headless: false,
    onQrCode: (ref) => {
      console.log( 'O status do QR é:',ref.status);
      console.log('📸 QR Code recebido!',ref.QrCode);
  
    },
  }
);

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
