import puppeteer from 'puppeteer';
import fs from 'fs';
import { sendText } from './utils/sendText.js';
import { sendFile } from './utils/sendFile.js';
import { openChat } from './utils/openChat.js';
import { listenMessages } from './utils/listenMessages.js';
import { observeQrCode } from './utils/exportQrCode.js';

let page = null;
let browser = null;

/**
 * Inicia o bot do WhatsApp Web e escuta mensagens recebidas.
 * Não envia respostas automáticas, apenas dispara o callback ao receber mensagens.
 *
 * @param {(event: { sender: string, message: string }) => void} onMessage - Função chamada quando uma nova mensagem é recebida.
 * @param {Object} [options] - Configurações opcionais para inicialização do navegador.
 * @param {boolean|string} [options.headless=false] - Define se o navegador será iniciado em modo invisível. Pode ser `true`, `false` ou `'new'`.
 * @param {string} [options.userDataDir='./profile'] - Diretório para armazenar dados da sessão do navegador.
 *
 * @example
 * start(({ sender, message }) => {
 *   console.log(`Mensagem de ${sender}: ${message}`);
 * }, {
 *   headless: 'new'
 * });
 */
 async function testaSeElementoPesquisaExiste(){
  const elemento = await page.$('div[contenteditable="true"][aria-label="Caixa de texto de pesquisa"]');
if (elemento) {
  return true
} else {
  return false
}

 }

export async function start(onMessage, options = {}) {
  const {
    headless = false,
    userDataDir = './profile',
     onQrCode = () => {}, //  novo callback opcional
     executablePath // Add optional executablePath
  } = options;

  const launchOptions = {
    headless: headless,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--window-size=0,0',
      '--window-position=10000,1'
    ],
    defaultViewport: null,
    userDataDir: './profile'
  };

  if (executablePath) {
    launchOptions.executablePath = executablePath;
  }

  browser = await puppeteer.launch(launchOptions);



  page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
  Object.defineProperty(navigator, 'webdriver', {
    get: () => false
  });
});
  await page.goto('https://web.whatsapp.com');

  await restoreSession(page);

   await observeQrCode(page, (event) => {
    if (event?.state === 'connected') {
      console.log('✅ Sessão conectada!');
    } else if (event?.ref ) {
    //  console.log('📸 QR Code gerado, envie para o app.' ,event.ref);
      onQrCode( {status:event.state ,QrCode:event.ref} ); // 👈 envia o QR pro app
    }
  });

 // await page.reload({ waitUntil: 'networkidle0' });

  if(await testaSeElementoPesquisaExiste()===true){
     await page.waitForSelector('div[contenteditable="true"][aria-label="Caixa de texto de pesquisa"]', { timeout: 0 });
  }
 
  console.log('📱 WhatsApp Web pronto.');

  await saveSession(page);

  await listenMessages(page, async ({ sender, message }) => {
    if (onMessage) {
      await onMessage({ sender, message });
    }
  });


}

/**
 * Envia uma mensagem de texto para um contato.
 * @param {string} contact - Nome ou número do contato.
 * @param {string} text - Texto da mensagem.
 */
export async function sendTextTo(contact, text) {
    await openChat(page, contact);
  await sendText(page, contact, text);
}

/**
 * Envia um arquivo para um contato.
 * @param {string} contact - Nome ou número do contato.
 * @param {string} filePath - Caminho do arquivo.
 * @param {string} [messageText] - Mensagem opcional.
 */
export async function sendFileTo(contact, filePath, messageText) {
    await openChat(page, contact);
  await sendFile(page, contact, filePath, messageText);
}

/**
 * Salva cookies e localStorage da sessão atual.
 * @param {import('puppeteer').Page} page
 */
async function saveSession(page) {
  const cookies = await page.cookies();

  let localStorage = {};
  try {
    localStorage = await page.evaluate(() => {
      const data = {};
      if (typeof localStorage !== 'undefined') {
        for (let key in localStorage) {
          data[key] = localStorage.getItem(key);
        }
      }
      return data;
    });
  } catch (err) {
    console.warn('⚠️ Erro ao acessar localStorage:', err.message);
  }

  if (!fs.existsSync('./session')) {
    fs.mkdirSync('./session');
  }

  fs.writeFileSync('./session/cookies.json', JSON.stringify(cookies));
  fs.writeFileSync('./session/localStorage.json', JSON.stringify(localStorage));
  console.log('💾 Sessão salva com sucesso');
}

/**
 * Restaura cookies e localStorage da sessão anterior.
 * @param {import('puppeteer').Page} page
 */
async function restoreSession(page) {
  if (fs.existsSync('./session/cookies.json')) {
    const cookies = JSON.parse(fs.readFileSync('./session/cookies.json'));
    await page.setCookie(...cookies);
  }

  if (fs.existsSync('./session/localStorage.json')) {
    const localStorage = JSON.parse(fs.readFileSync('./session/localStorage.json'));
    await page.evaluate((data) => {
      for (let key in data) {
        localStorage.setItem(key, data[key]);
      }
    }, localStorage);
  }

  console.log('🔄 Sessão restaurada');
}
