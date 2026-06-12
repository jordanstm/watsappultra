# 🤖 WhatsApp Ultra - Agente Inteligente de Cobrança

Este é um sistema autônomo e profissional que integra Automação do WhatsApp (via Puppeteer), Bancos de Dados locais e ERP Firebird, e um Cérebro Local de Inteligência Artificial (LLM). O robô compreende intenções de linguagem natural e executa cobranças amigáveis, gerando logs e métricas.

---

## 🚀 Como Preparar e Entregar para o Cliente (Deploy)

Para empacotar a solução e rodar sem problemas no computador final do cliente, siga os passos abaixo:

### Passo 1: Limpeza da Cópia
Faça uma cópia desta pasta `watsappultra` completa. 
**Exclua** as pastas `node_modules` e `session` e o arquivo `local_data.sqlite` da sua cópia final para que ela vá limpa (zerada) para o cliente.

### Passo 2: Embutir o Servidor de Inteligência Artificial
Para que o sistema seja portátil ("Plug and Play"):
1. Na cópia do cliente, crie uma pastinha chamada **`ServidorIA`** (junto do arquivo `package.json`).
2. Copie para dentro de `ServidorIA` os seguintes arquivos do seu projeto Rust:
   - `micelium_server_vFINAL.exe`
   - Seu modelo robusto (ex: `model.gguf`)
   - O arquivo do Tokenizador (ex: `tokenizer.json` ou similar, **fundamental** para a inferência).

### Passo 3: Configurar os acessos do Cliente
No computador do cliente, edite o arquivo oculto **`.env`** (se não existir, basta criar um na raiz) e preencha com o banco real:
```env
FIREBIRD_HOST=192.168.200.70
FIREBIRD_PORT=3050
FIREBIRD_DATABASE=C:\ecosis\dados\Prado.eco
FIREBIRD_USER=SYSDBA
FIREBIRD_PASSWORD=masterkey
LLM_API_URL=http://127.0.0.1:11435/api/generate
```

### Passo 4: Rodando Absolutamente Tudo
O computador do cliente só precisa ter o `Node.js` instalado. 
A partir daí, orientar o cliente a apenas dar **dois cliques em**:
👉 **`iniciar_cliente.bat`**

**O que este script faz:**
1. Ele inicia o Servidor Neural (`ServidorIA/...exe`) numa janela preta separada e deixa carregando na placa de vídeo/memória.
2. Ele executa silenciosamente o `npm i` instalando tudo que o Bot do Node precisa do zero.
3. Ele liga o Controle Web, o Agendador de SMS Automático e o WhatsApp Web Simultaneamente.

---

## ⚙️ Painel de Controle (A Visão da Loja)
Quando o robô ligar, oriente a loja a acessar pelo próprio navegador (Chrome ou Edge):

**🔗 http://localhost:3000**

Na interface, eles poderão:
- **Conexão**: Escanear o QR Code de forma nativa e segura para ligar o robô.
- **Teste IA**: Averiguar se o servidor local do LLM está vivo na porta `11435` e testar bate-papo isolado.
- **Configurações**: Setar dias/horários das notificações sistêmicas pelo Relógio, a chave PIX e o "Nível de Educação" ou regra de negócio que a IA usará.
- **Ativação**: Analisar uma grade, cruzada direto com o _Firebird_, e escolher a dedo quais devedores receberão a cobrança ativa (automática via Cron).
- **Extrato**: Consultar uma tabela auditada das intenções sacadas pelo modelo LLM nos atendimentos (Reativos ou Pró-Ativos).