/**
 * Module: the simple view of the fork (coppia)
 * Purpose: The switch (off by default, one per device) and the words of our own surfaces.
 *          Everything the fork adds lives in public/coppia/; the author's files carry only
 *          short hooks marked "coppia". Off, the app is the author's app.
 * Dependencies: /i18n.js (language only).
 */
import { getLocale } from '/i18n.js';

/** Also read by theme-init.js, before the first paint. */
const VISTA_KEY = 'yuvomi-vista';

export function vistaSemplice(): boolean {
  return globalThis.document?.documentElement?.dataset?.vista === 'semplice';
}

/** Route table and stylesheets are read at start, so the switch reloads. */
export function impostaVista(accesa: boolean): void {
  if (accesa) localStorage.setItem(VISTA_KEY, 'semplice');
  else localStorage.removeItem(VISTA_KEY);
  location.reload();
}

/** The tab the money page opens with, when the address names none. */
export const primaScheda = (): string => (vistaSemplice() ? 'split-expenses' : 'budget');

/** "New entry" of the search means the ledger, whatever tab the money page opens with. */
export const rottaNuova = (rotta: string): string => (vistaSemplice() && rotta === '/budget' ? '/budget?tab=budget' : rotta);

let _liste: string[] = [];

/** The routes behind "Liste" that this person sees; the navigation notes them on every pass. */
export const listeVisibili = (): string[] => _liste;
export function notaListe(rotte: string[]): void { _liste = rotte; }

const PAROLE = {
  it: {
    oggi: 'Oggi', liste: 'Liste', soldi: 'Soldi',
    traNoi: 'Tra noi', movimenti: 'Movimenti', andamento: 'Andamento', gestione: 'Gestione',
    accounts: 'Quanto c\'è su ogni conto', plan: 'Quanto volete spendere al mese', subscriptions: 'Quello che si paga ogni mese', loans: 'Soldi prestati o da restituire',
    spazi: 'I vostri spazi', vicini: 'Lavorano con quello che già usate', altri: 'Altro da scoprire', scoprire: 'Da scoprire',
    cerca: 'Cerca nell\'app', app: 'L\'app', scegli: 'Scegliere che cosa si vede', scegliS: 'Togliere uno spazio o cambiare l\'ordine',
    usa: 'Usa {nome}', chiedi: 'È spento per tutta la casa: lo accende chi amministra l\'app, da Altro.', capito: 'Ho capito', fatto: 'Ora usate anche {nome}',
    guarda: 'Guarda {nome}', via: 'Non mostrare più questo suggerimento',
    kitchen: 'Decidete i pasti: gli ingredienti che mancano vanno nella spesa',
    birthdays: 'Compaiono da soli nel calendario, con un promemoria',
    documents: 'Contratti, garanzie e ricevute, anche quelle delle spese',
    tasks: 'Chi fa che cosa, accanto alla lista della spesa',
    notes: 'Appunti che ritrovate tutti e due',
    contacts: 'I numeri della casa: idraulico, amministratore, vicini',
    inventory: 'Che cosa avete e quando scade la garanzia',
    housekeeping: 'Le pulizie, stanza per stanza',
    waste: 'Che cosa si butta e quando',
    health: 'Controlli, farmaci e misure',
    schedule: 'Gli orari di lavoro di tutti e due',
    rewards: 'Punti per i bambini, quando chiudono un\'attività',
    calendar: 'Gli impegni di tutti e due', shopping: 'La lista della spesa in comune', budget: 'Le spese e chi deve a chi',
    suggListe: 'Partite dalla cena', suggListeS: 'Scegliete i pasti e gli ingredienti arrivano in questa lista.',
    suggCalendario: 'Niente compleanni dimenticati', suggCalendarioS: 'Li scrivete una volta e tornano qui ogni anno.',
    suggSoldi: 'Le ricevute accanto alle spese', suggSoldiS: 'Fotografate lo scontrino e lo ritrovate fra i documenti.',
    profilo: 'Profilo', profiloS: 'Nome, foto, colore e password', aspetto: 'Aspetto', aspettoS: 'Tema, lingua e formato delle date',
    notifiche: 'Notifiche', notificheS: 'Che cosa vi avvisa e quando', noi: 'Noi due', noiS: 'Le persone che usano l\'app',
    dati: 'Copie e dati', datiS: 'Salvare tutto e ripristinare', aiuto: 'Aiuto', aiutoS: 'Come funziona ogni parte', novita: 'Novità', novitaS: 'Che cosa è cambiato',
    tutte: 'Tutte le impostazioni', tutteS: 'L\'elenco completo',
    vista: 'Vista semplice', vistaS: 'Cinque voci in basso, soldi in tre schede, un posto solo per scoprire il resto. Vale solo su questo dispositivo; i dati restano gli stessi.',
  },
  ru: {
    oggi: 'Сегодня', liste: 'Списки', soldi: 'Деньги',
    traNoi: 'Между нами', movimenti: 'Операции', andamento: 'Динамика', gestione: 'Управление',
    accounts: 'Сколько на каждом счёте', plan: 'Сколько хотите тратить в месяц', subscriptions: 'Что оплачивается каждый месяц', loans: 'Деньги в долг',
    spazi: 'Ваши разделы', vicini: 'Дополняют то, чем вы уже пользуетесь', altri: 'Что ещё есть', scoprire: 'Что ещё есть',
    cerca: 'Поиск по приложению', app: 'Приложение', scegli: 'Выбрать, что показывать', scegliS: 'Убрать раздел или изменить порядок',
    usa: 'Включить: {nome}', chiedi: 'Раздел выключен для всего дома: его включает администратор, в меню «Ещё».', capito: 'Понятно', fatto: 'Раздел «{nome}» включён',
    guarda: 'Открыть: {nome}', via: 'Больше не показывать эту подсказку',
    kitchen: 'Планируйте блюда: недостающие продукты попадут в список покупок',
    birthdays: 'Сами появляются в календаре, с напоминанием',
    documents: 'Договоры, гарантии и чеки, в том числе по расходам',
    tasks: 'Кто что делает, рядом со списком покупок',
    notes: 'Заметки, которые видите вы оба',
    contacts: 'Номера для дома: сантехник, управляющий, соседи',
    inventory: 'Что у вас есть и когда кончается гарантия',
    housekeeping: 'Уборка, комната за комнатой',
    waste: 'Что и когда выбрасывать',
    health: 'Осмотры, лекарства и измерения',
    schedule: 'Рабочие графики вас обоих',
    rewards: 'Баллы детям за выполненные задачи',
    calendar: 'Планы вас обоих', shopping: 'Общий список покупок', budget: 'Расходы и кто кому должен',
    suggListe: 'Начните с ужина', suggListeS: 'Выберите блюда, и продукты попадут в этот список.',
    suggCalendario: 'Ни одного забытого дня рождения', suggCalendarioS: 'Запишите один раз, и они будут появляться здесь каждый год.',
    suggSoldi: 'Чеки рядом с расходами', suggSoldiS: 'Сфотографируйте чек, и он останется в документах.',
    profilo: 'Профиль', profiloS: 'Имя, фото, цвет и пароль', aspetto: 'Внешний вид', aspettoS: 'Тема, язык и формат дат',
    notifiche: 'Уведомления', notificheS: 'О чём и когда напоминать', noi: 'Мы вдвоём', noiS: 'Кто пользуется приложением',
    dati: 'Копии и данные', datiS: 'Сохранить всё и восстановить', aiuto: 'Помощь', aiutoS: 'Как работает каждый раздел', novita: 'Что нового', novitaS: 'Последние изменения',
    tutte: 'Все настройки', tutteS: 'Полный список',
    vista: 'Простой вид', vistaS: 'Пять пунктов внизу, деньги в трёх вкладках, одно место для всего остального. Действует только на этом устройстве; данные те же.',
  },
  en: {
    oggi: 'Today', liste: 'Lists', soldi: 'Money',
    traNoi: 'Between us', movimenti: 'Transactions', andamento: 'Trends', gestione: 'Manage',
    accounts: 'What is in each account', plan: 'What you want to spend a month', subscriptions: 'What you pay every month', loans: 'Money lent or owed',
    spazi: 'Your spaces', vicini: 'They work with what you already use', altri: 'More to discover', scoprire: 'Discover',
    cerca: 'Search the app', app: 'The app', scegli: 'Choose what is shown', scegliS: 'Remove a space or change the order',
    usa: 'Use {nome}', chiedi: 'It is off for the whole home: whoever administers the app turns it on, from More.', capito: 'Got it', fatto: '{nome} is on',
    guarda: 'See {nome}', via: 'Do not show this suggestion again',
    kitchen: 'Decide the meals: missing ingredients go to the shopping list',
    birthdays: 'They show up in the calendar on their own, with a reminder',
    documents: 'Contracts, warranties and receipts, also for your expenses',
    tasks: 'Who does what, next to the shopping list',
    notes: 'Notes you both find again',
    contacts: 'The numbers of the home: plumber, landlord, neighbours',
    inventory: 'What you own and when the warranty ends',
    housekeeping: 'The cleaning, room by room',
    waste: 'What goes out and when',
    health: 'Check-ups, medicines and measurements',
    schedule: 'The working hours of you both',
    rewards: 'Points for children when they finish a task',
    calendar: 'The plans of you both', shopping: 'The shared shopping list', budget: 'Expenses and who owes whom',
    suggListe: 'Start from dinner', suggListeS: 'Pick the meals and the ingredients land in this list.',
    suggCalendario: 'No forgotten birthdays', suggCalendarioS: 'Write them once and they come back here every year.',
    suggSoldi: 'Receipts next to the expenses', suggSoldiS: 'Take a photo of the receipt and find it among the documents.',
    profilo: 'Profile', profiloS: 'Name, photo, colour and password', aspetto: 'Appearance', aspettoS: 'Theme, language and date format',
    notifiche: 'Notifications', notificheS: 'What alerts you and when', noi: 'The two of us', noiS: 'The people who use the app',
    dati: 'Backups and data', datiS: 'Save everything and restore it', aiuto: 'Help', aiutoS: 'How each part works', novita: 'What is new', novitaS: 'What has changed',
    tutte: 'All settings', tutteS: 'The full list',
    vista: 'Simple view', vistaS: 'Five entries at the bottom, money in three tabs, one place to discover the rest. Only on this device; the data stays the same.',
  },
} satisfies Record<'it' | 'ru' | 'en', Record<string, string>>;

export type Parola = keyof typeof PAROLE.it;

/** Our own words: the author's locale files change almost daily, so ours stay here. Fallback English. */
export function parola(chiave: Parola, valori: Record<string, string> = {}): string {
  const lingua = String(getLocale?.() ?? '').slice(0, 2);
  const testo = ((PAROLE as Record<string, Record<Parola, string>>)[lingua] ?? PAROLE.en)[chiave];
  return testo.replace(/\{(\w+)\}/g, (tutto, nome) => valori[nome] ?? tutto);
}
