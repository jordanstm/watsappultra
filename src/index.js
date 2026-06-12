import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { sendText } from './utils/sendText.js';
import { sendFile } from './utils/sendFile.js';
import { openChat } from './utils/openChat.js';
import { listenMessages } from './utils/listenMessages.js';
import { observeQrCode } from './utils/exportQrCode.js';
import { focusLock } from './utils/focusLock.js';
import { botLog } from './utils/logger.js';
import { llmClient } from './llm_client.js';

export let page = null;
let browser = null;

export async function start(onMessage, options = {}) {
  const {
    headless = true,
    userDataDir = './profile',
    onQrCode = () => { },
    executablePath
  } = options;

  const defaultChromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const hasLocalChrome = fs.existsSync(defaultChromePath);

  const launchOptions = {
    headless: headless,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--window-size=1280,720',
      // '--disable-gpu', // Removido pois pode causar erro de inicialização em algumas versões
      '--disable-session-crashed-bubble',
      '--hide-crash-restore-bubble',
      '--disable-infobars',
      '--disable-dev-shm-usage',
      '--no-first-run'
    ],
    defaultViewport: null,
    userDataDir: userDataDir
  };

  if (executablePath) launchOptions.executablePath = executablePath;
  else if (hasLocalChrome) launchOptions.executablePath = defaultChromePath;

  browser = await puppeteer.launch(launchOptions);
  page = await browser.newPage();

  const downloadPath = path.resolve('./downloads');
  if (!fs.existsSync(downloadPath)) fs.mkdirSync(downloadPath);
  
  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadPath });
  
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  await page.goto('https://web.whatsapp.com');

  llmClient.warmup().catch(() => {});

  observeQrCode(page, (event) => {
    if (event?.state === 'connected') onQrCode({ status: event.state }); 
    else if (event?.ref) onQrCode({ status: event.state, QrCode: event.ref }); 
  });

  console.log('⏳ Aguardando o carregamento completo da interface do WhatsApp...');
  await page.waitForSelector('#pane-side', { timeout: 0 });
  console.log('📱 WhatsApp Web pronto.');

  await listenMessages(page, async ({ sender, message }) => {
    if (onMessage) await onMessage({ sender, message });
  });
}

/**
 * Verifica dinamicamente se a interface do WhatsApp está pronta para uso imediato.
 */
export async function isWhatsAppReady() {
  if (!page) return false;
  try {
    const searchSlc = '#pane-side';
    const exists = await page.$(searchSlc);
    return !!exists;
  } catch (err) {
    return false;
  }
}

/**
 * Envia uma mensagem de texto para um contato.
 */
export async function sendTextTo(contact, text) {
  try {
    await openChat(page, contact);
    await sendText(page, contact, text);
  } catch (err) {
    console.error(`❌ [INDEX] Falha ao enviar texto para ${contact}:`, err.message);
    throw err; // Repropaga para o chamador (ex: admin_server ou scheduler) tratar
  }
}

/**
 * Abre o chat e digita um espaço invisível para disparar o "digitando..."
 */
export async function startTypingTo(contact) {
  try {
    await openChat(page, contact);
    const inputSelector = '[contenteditable="true"][data-tab="10"]';
    await page.waitForSelector(inputSelector, { visible: true, timeout: 5000 });
    await page.click(inputSelector);
    await page.type(inputSelector, '\u200B', { delay: 10 });
  } catch (err) {
    console.log(`❌ Erro ao acionar o digitando:`, err.message);
  }
}

/**
 * Envia um arquivo para um contato.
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
