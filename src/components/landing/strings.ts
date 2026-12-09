import { useI18n } from '../../context/I18nContext';
import { ar, es, fr, ja, ru, zh } from './strings.more';

/**
 * Texts of the landing sections about statement import and the AI connector, and of the public
 * /docs page, in all eight app languages (the other six live in strings.more.ts).
 * Kept out of the i18n JSON on purpose, like components/health/strings.ts.
 */
const pt = {
  // Landing: import
  importEyebrow: 'Importar extrato',
  importTitle: 'Traga o extrato do banco em segundos',
  importSubtitle:
    'Envie o arquivo que o seu banco exporta. O Recta lê tudo no seu navegador, mostra só o que ainda falta e já sugere a categoria de cada lançamento.',
  importStep1Title: 'Escolha o arquivo',
  importStep1Body: 'OFX, CSV, Excel, QIF, CAMT.053 ou MT940. Do Nubank, Itaú, Revolut ou qualquer outro banco.',
  importStep2Title: 'Confira a prévia',
  importStep2Body: 'O que já está no Recta fica de fora. Você ajusta a categoria e desmarca o que não quiser.',
  importStep3Title: 'Confirme',
  importStep3Body: 'Nada é salvo antes de você confirmar. Importou de novo o mesmo arquivo? Nada duplica.',
  importCta: 'Importar meu extrato',
  importPreviewFile: 'extrato-novembro.ofx',
  importPreviewSummary: '38 linhas · 31 já no Recta · 7 novas',
  importPreviewRow1: 'Mercado Pão de Açúcar',
  importPreviewRow1Cat: 'Mercado',
  importPreviewRow2: 'Uber *Trip',
  importPreviewRow2Cat: 'Transporte',
  importPreviewRow3: 'Salário',
  importPreviewRow3Cat: 'Salário',
  importPreviewAlready: 'Já no Recta',

  // Landing: AI connector
  aiEyebrow: 'Conector MCP',
  aiTitle: 'Converse com as suas finanças',
  aiSubtitle:
    'Conecte o Recta ao Claude, ao ChatGPT ou a qualquer assistente compatível com MCP. Pergunte, importe extratos e organize lançamentos conversando.',
  aiPoint1: 'Você autoriza com a sua conta e escolhe: só leitura ou leitura e escrita.',
  aiPoint2: 'Desconecte quando quiser em Configurações › Integrações.',
  aiPoint3: 'O Recta não usa seus dados para treinar modelos de IA.',
  aiCta: 'Como conectar',
  aiDocs: 'Ver documentação',
  aiChatUser1: 'Quanto gastei com mercado em novembro?',
  aiChatBot1: 'Foram R$ 1.284,90 em 14 compras, 9% a menos que em outubro. O maior gasto foi no Pão de Açúcar.',
  aiChatUser2: 'Importa esse extrato do Nubank',
  aiChatBot2: 'Encontrei 7 lançamentos novos e criei todos no Nubank, já com categoria. Os outros 31 já estavam no Recta.',
  aiAssistant: 'Assistente',
  aiWorksWith: 'Funciona com',

  // Nav / footer
  navDocs: 'Documentação',
  footerConnector: 'Conector MCP',

  // /docs
  docsBack: 'Voltar',
  docsEyebrow: 'Documentação',
  docsTitle: 'Como usar o Recta',
  docsLead: 'Importação de extratos, conector para assistentes de IA e as respostas para as dúvidas mais comuns.',
  docsToc: 'Nesta página',

  docsImportTitle: 'Importar extratos',
  docsImportIntro:
    'No app web, abra Importar extrato (no menu ou na tela da conta), escolha a conta e envie o arquivo. A leitura acontece no seu navegador: o arquivo não é enviado para o Recta, só os lançamentos que você confirmar.',
  docsFormatsTitle: 'Formatos aceitos',
  docsFormatOfx: 'OFX e QFX: o formato mais confiável. A maioria dos bancos brasileiros oferece em “Exportar extrato”.',
  docsFormatCsv: 'CSV e TSV: com ou sem cabeçalho do banco, colunas separadas de entrada e saída, datas no padrão brasileiro ou americano. Linhas de saldo são ignoradas.',
  docsFormatXlsx: 'Excel (.xlsx), LibreOffice (.ods), Excel XML 2003 e planilhas HTML salvas como .xls.',
  docsFormatQif: 'QIF, usado por programas como Quicken e Money.',
  docsFormatCamt: 'CAMT.053 e MT940, os padrões bancários internacionais (Revolut, Wise e bancos europeus).',
  docsFormatsNot:
    'Não dá para importar PDF nem o .xls antigo (binário). Abra o .xls no Excel ou Numbers e salve como .xlsx ou CSV, ou baixe o extrato em OFX.',
  docsHowTitle: 'O que acontece na importação',
  docsHow1: 'O Recta compara cada linha com o que já existe na conta e mostra só o que falta. Importar o mesmo arquivo duas vezes não duplica nada.',
  docsHow2: 'A categoria vem sugerida pelo jeito que você já categorizou o mesmo estabelecimento. Você pode trocar antes de confirmar.',
  docsHow3: 'Pagamentos de fatura de cartão são reconhecidos e ligados à fatura certa, em vez de virar despesa duplicada.',
  docsHow4: 'Lançamentos importados entram como pagos e atualizam o saldo da conta.',
  docsImportMobile: 'Nos apps de iPhone e Android, a importação aceita OFX e CSV.',
  docsImportCta: 'Abrir Importar extrato',

  docsMcpTitle: 'Conector MCP (Claude, ChatGPT e outros)',
  docsMcpIntro:
    'O MCP (Model Context Protocol) é o padrão aberto que assistentes de IA usam para conversar com outros apps. Com o conector, o assistente consulta e organiza seus dados no Recta em seu nome, só depois que você autoriza.',
  docsMcpUrl: 'Endereço do conector',
  docsMcpSetup: 'Passo a passo para Claude e ChatGPT',
  docsMcpClientsTitle: 'Assistentes compatíveis',
  docsMcpClients:
    'Claude (site, app de computador e celular), ChatGPT, Claude Code, Cursor e qualquer cliente com suporte a MCP remoto (Streamable HTTP) e OAuth.',
  docsMcpCanTitle: 'O que o assistente pode fazer',
  docsMcpCanTx: 'Transações: listar, buscar, criar em lote, editar, recategorizar, excluir e fazer transferências.',
  docsMcpCanImport: 'Extratos: comparar um extrato com a conta e criar só o que falta, sem duplicar.',
  docsMcpCanAccounts: 'Contas e cartões: saldos, ajuste de saldo, faturas, pagamento de fatura e compras parceladas.',
  docsMcpCanPlan: 'Planejamento: orçamentos, metas, recorrências, plano do mês e saúde financeira.',
  docsMcpCanReports: 'Relatórios: resumo do mês, gastos por categoria e por dia, retrospectiva mensal.',
  docsMcpCannotTitle: 'O que ele não pode fazer',
  docsMcpCannot:
    'Excluir ou redefinir sua conta, mudar login e senha, mexer em convites e membros da casa. Essas ações ficam só no app.',
  docsMcpPermsTitle: 'Permissões',
  docsMcpPerms:
    'Na tela de autorização você escolhe Somente leitura (o assistente só consulta) ou Leitura e escrita. Cada conexão aparece em Configurações › Integrações, onde você desconecta com um toque.',

  docsFaqTitle: 'Perguntas frequentes',
  docsFaq1Q: 'O Recta conecta direto no meu banco?',
  docsFaq1A: 'Não. Você traz os dados importando o extrato ou lançando no app. O Recta nunca pede a senha do seu banco.',
  docsFaq2Q: 'O conector custa alguma coisa?',
  docsFaq2A: 'O Recta é gratuito, conector incluído. O uso do assistente segue o plano que você tem com ele.',
  docsFaq3Q: 'Meus dados vão para a OpenAI ou a Anthropic?',
  docsFaq3A: 'Só o que o assistente consulta durante a conversa, e só depois que você conecta. Esses dados seguem a política de privacidade do provedor que você escolheu.',
  docsFaq4Q: 'Importei algo errado. E agora?',
  docsFaq4A: 'Exclua os lançamentos na tela de Transações ou peça para o assistente apagar os que vieram daquele extrato.',

  docsHelpTitle: 'Ainda com dúvida?',
  docsHelpBody: 'Fale com a gente no suporte ou na comunidade do Discord.',
  docsHelpCta: 'Ir para o suporte',
};

export type Strings = typeof pt;

const en: Strings = {
  importEyebrow: 'Statement import',
  importTitle: 'Bring in your bank statement in seconds',
  importSubtitle:
    'Upload the file your bank exports. Recta reads it in your browser, shows only what is missing and suggests a category for every entry.',
  importStep1Title: 'Pick the file',
  importStep1Body: 'OFX, CSV, Excel, QIF, CAMT.053 or MT940. From Revolut, Wise, Nubank or any other bank.',
  importStep2Title: 'Check the preview',
  importStep2Body: 'What is already in Recta is left out. Adjust categories and untick anything you do not want.',
  importStep3Title: 'Confirm',
  importStep3Body: 'Nothing is saved until you confirm. Imported the same file twice? Nothing is duplicated.',
  importCta: 'Import my statement',
  importPreviewFile: 'statement-november.ofx',
  importPreviewSummary: '38 lines · 31 already in Recta · 7 new',
  importPreviewRow1: 'Whole Foods Market',
  importPreviewRow1Cat: 'Groceries',
  importPreviewRow2: 'Uber *Trip',
  importPreviewRow2Cat: 'Transport',
  importPreviewRow3: 'Salary',
  importPreviewRow3Cat: 'Salary',
  importPreviewAlready: 'Already in Recta',

  aiEyebrow: 'MCP connector',
  aiTitle: 'Talk to your finances',
  aiSubtitle:
    'Connect Recta to Claude, ChatGPT or any MCP-compatible assistant. Ask questions, import statements and tidy up entries just by chatting.',
  aiPoint1: 'You authorize with your account and choose: read only, or read and write.',
  aiPoint2: 'Disconnect any time in Settings › Integrations.',
  aiPoint3: 'Recta does not use your data to train AI models.',
  aiCta: 'How to connect',
  aiDocs: 'Read the docs',
  aiChatUser1: 'How much did I spend on groceries in November?',
  aiChatBot1: 'You spent $412.90 across 14 purchases, 9% less than October. The biggest one was at Whole Foods.',
  aiChatUser2: 'Import this Revolut statement',
  aiChatBot2: 'I found 7 new entries and added them to Revolut with categories. The other 31 were already in Recta.',
  aiAssistant: 'Assistant',
  aiWorksWith: 'Works with',

  navDocs: 'Docs',
  footerConnector: 'MCP connector',

  docsBack: 'Back',
  docsEyebrow: 'Docs',
  docsTitle: 'How to use Recta',
  docsLead: 'Statement import, the AI assistant connector and answers to the most common questions.',
  docsToc: 'On this page',

  docsImportTitle: 'Import statements',
  docsImportIntro:
    'In the web app, open Import statement (from the menu or the account screen), pick the account and upload the file. It is read in your browser: the file is never sent to Recta, only the entries you confirm.',
  docsFormatsTitle: 'Supported formats',
  docsFormatOfx: 'OFX and QFX: the most reliable format. Most banks offer it under “Export statement”.',
  docsFormatCsv: 'CSV and TSV: with or without the bank’s preamble, separate money in and out columns, day-first or US dates. Balance rows are skipped.',
  docsFormatXlsx: 'Excel (.xlsx), LibreOffice (.ods), Excel XML 2003 and HTML sheets saved as .xls.',
  docsFormatQif: 'QIF, used by apps like Quicken and Money.',
  docsFormatCamt: 'CAMT.053 and MT940, the international banking standards (Revolut, Wise and European banks).',
  docsFormatsNot:
    'PDF and the old binary .xls cannot be imported. Open the .xls in Excel or Numbers and save it as .xlsx or CSV, or download the statement as OFX.',
  docsHowTitle: 'What happens during import',
  docsHow1: 'Recta compares every line with what the account already has and shows only what is missing. Importing the same file twice duplicates nothing.',
  docsHow2: 'Categories are suggested from how you already categorised the same merchant. You can change them before confirming.',
  docsHow3: 'Card invoice payments are recognised and linked to the right invoice instead of becoming a duplicate expense.',
  docsHow4: 'Imported entries are saved as paid and update the account balance.',
  docsImportMobile: 'On the iPhone and Android apps, import accepts OFX and CSV.',
  docsImportCta: 'Open Import statement',

  docsMcpTitle: 'MCP connector (Claude, ChatGPT and more)',
  docsMcpIntro:
    'MCP (Model Context Protocol) is the open standard AI assistants use to talk to other apps. With the connector, the assistant looks up and organises your Recta data on your behalf, only after you authorize it.',
  docsMcpUrl: 'Connector URL',
  docsMcpSetup: 'Step-by-step for Claude and ChatGPT',
  docsMcpClientsTitle: 'Compatible assistants',
  docsMcpClients:
    'Claude (web, desktop and mobile), ChatGPT, Claude Code, Cursor and any client that supports remote MCP (Streamable HTTP) with OAuth.',
  docsMcpCanTitle: 'What the assistant can do',
  docsMcpCanTx: 'Transactions: list, search, create in bulk, edit, recategorise, delete and make transfers.',
  docsMcpCanImport: 'Statements: compare a statement with the account and create only what is missing, without duplicates.',
  docsMcpCanAccounts: 'Accounts and cards: balances, balance adjustments, invoices, invoice payments and installment purchases.',
  docsMcpCanPlan: 'Planning: budgets, goals, recurring entries, the month plan and financial health.',
  docsMcpCanReports: 'Reports: monthly summary, spending by category and by day, monthly recap.',
  docsMcpCannotTitle: 'What it cannot do',
  docsMcpCannot:
    'Delete or reset your account, change sign-in details, or manage household invites and members. Those stay in the app.',
  docsMcpPermsTitle: 'Permissions',
  docsMcpPerms:
    'On the consent screen you choose Read only (the assistant can only look) or Read and write. Every connection is listed in Settings › Integrations, where you disconnect it with one tap.',

  docsFaqTitle: 'FAQ',
  docsFaq1Q: 'Does Recta connect to my bank directly?',
  docsFaq1A: 'No. You bring the data in by importing statements or adding entries in the app. Recta never asks for your bank password.',
  docsFaq2Q: 'Does the connector cost anything?',
  docsFaq2A: 'Recta is free, connector included. Using the assistant follows whatever plan you have with it.',
  docsFaq3Q: 'Does my data go to OpenAI or Anthropic?',
  docsFaq3A: 'Only what the assistant looks up during the chat, and only after you connect. That data follows the privacy policy of the provider you chose.',
  docsFaq4Q: 'I imported something by mistake. Now what?',
  docsFaq4A: 'Delete the entries on the Transactions screen, or ask the assistant to remove the ones that came from that statement.',

  docsHelpTitle: 'Still have questions?',
  docsHelpBody: 'Reach us through support or the Discord community.',
  docsHelpCta: 'Go to support',
};

const BY_LANGUAGE: Record<string, Strings> = { pt, en, es, fr, ja, ru, zh, ar };

export type LandingStringKey = keyof Strings;

export function useLandingStrings() {
  const { locale } = useI18n();
  const s = BY_LANGUAGE[locale.slice(0, 2)] ?? en;
  return (key: LandingStringKey) => s[key];
}
