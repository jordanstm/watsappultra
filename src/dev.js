import { start } from './index.js';

start(({ sender, message }) => {
  console.log(`📨 Mensagem recebida de ${sender}: ${message}`);
});
