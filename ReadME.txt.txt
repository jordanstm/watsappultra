# WatsappUltra 📱

Automatize mensagens no WhatsApp Web com Puppeteer.

## Instalação

```bash
npm install watsappultra


import { start, sendTextTo, sendFileTo } from 'watsappultra';

start(({ sender, message }) => {
  console.log(`Mensagem de ${sender}: ${message}`);
});
