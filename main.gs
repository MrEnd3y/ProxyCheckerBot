// Конфигурация
const BOT_TOKEN = '';
const PROXY_CHECKER_API = 'https://api.proxy-checker.net/api/proxy-checker/';
const PROXY_FILE_ID = ''; // ID файла на Google Диске
const REPORT_FILE_ID = '';
const ERROR_FILE_ID = '';

// Главная функция обработки вебхука
function doPost(e) {
  const update = JSON.parse(e.postData.contents);
  
  if (update.message) {
    const chatId = update.message.chat.id;
    const text = update.message.text || '';
    
    if (text.startsWith('/start')) {
      sendMessage(chatId, '<b>Привет! Отправь мне список прокси в формате ip:port</b>');
      sendHelp(chatId)
    } else if (text === '/get_proxies') {
      sendAvailableProxies(chatId);
    } else if (text.startsWith('/send_report')){
      const [command, ...args] = text.split(/\s+/);
      const argumentText = args.join(' ').trim();
      if (argumentText) {
        sendReport(update.message, argumentText);
      } else {
        sendMessage(chatId, 'Пожалуйста, укажите текст отчета после команды, например:\n/send_report Обнаружена проблема');
      }
    } else if (text === '/help'){
      sendHelp(chatId)
    } else if (text === '/for_firefox'){
      sendHelpFireFox(chatId)
    } else {
      //Обработка списка того что ввел пользователь
      processProxyList(chatId, text);
    }
  }
}

function sendHelpFireFox(chatId) {
  const helpText = `
<b>Помощь по настройке Firefox</b>:

1) Перейдите в настройки:
   - Введите в адресной строке: <code>about:preferences</code>

2) В разделе "Настройки сети" выберите:
   - <b>Ручная настройка прокси</b>:
     Введите прокси и порт в соответствующие поля
   
   ИЛИ
   
   - <b>URL автоматической настройки прокси</b>:
     Вставьте следующий код заменив ТИП_ПРОКСИ IP:PORT:
     <code>data:,function FindProxyForURL(u, h){if (shExpMatch(h, "youtube.com") || shExpMatch(h, "*.youtube.com") || shExpMatch(h, "youtu.be") || shExpMatch(h, "*.youtu.be") || shExpMatch(h, "*.googlevideo.com") || shExpMatch(h, "*discord*") || shExpMatch(h, "*chat.deepseek.com*") || shExpMatch(h, "*grok.com*")){return "ТИП_ПРОКСИ IP:PORT";}return "DIRECT";}</code>

3) Нажмите <b>OK</b> для сохранения настроек.\n
* В первом случае прокси будет применен для всех сайтов на уровне firefox, а во втором - только для заданных.
`;

  sendMessage(chatId, helpText, { parse_mode: 'HTML' });
}

function sendHelp(chatId) {
  const helpText = '<b>Доступные команды:</b>\n\n' +
                  '/start - Начало работы с ботом.\n' +
                  '/get_proxies - Получить список рабочих прокси.\n' +
                  '/send_report [текст] - Отправить отчет разработчику.\n' +
                  '/for_firefox - Помощь по настройке firefox.\n' +
                  '/help - Показать эту справку.\n\n' +
                  'Чтобы проверить прокси, просто отправьте их списком в формате ip:port';
  sendMessage(chatId, helpText);
}

function sendReport(messageObj, messageText) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // Ожидаем блокировку до 10 секунд
    
    // Получаем информацию об отправителе
    const senderId = messageObj.from.id;
    const senderName = messageObj.from.first_name + 
                      (messageObj.from.last_name ? ' ' + messageObj.from.last_name : '');
    const username = messageObj.from.username ? ` (@${messageObj.from.username})` : '';
    
    // Формируем строку для записи
    const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    const logEntry = `[${timestamp}] ${senderName}${username} (ID:${senderId}): ${messageText}\n`;
    
    // Получаем файл и текущее содержимое
    const file = DriveApp.getFileById(REPORT_FILE_ID);
    const currentContent = file.getBlob().getDataAsString();
    
    // Добавляем новую запись и сохраняем
    file.setContent(currentContent + logEntry);
    
  } catch (e) {
    sendError('Ошибка в sendReport: ' + e.message)
    sendMessage(messageObj.chat.id, 'Ошибка при отправлении отчета. Попробуйте позже.');
  } finally {
    lock.releaseLock(); // Гарантированно освобождаем блокировку
    sendMessage(messageObj.chat.id, 'Ваш отчет отправлен!');
  }
}

// Функция отправки ошибок
function sendError(message){
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // Ожидаем блокировку до 10 секунд
    
    // Формируем строку для записи
    const timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    const logEntry = `[${timestamp}] ${message}\n`;
    
    // Получаем файл и текущее содержимое
    const file = DriveApp.getFileById(ERROR_FILE_ID);
    const currentContent = file.getBlob().getDataAsString();
    
    // Добавляем новую запись и сохраняем
    file.setContent(currentContent + logEntry);
    
  } finally {
    lock.releaseLock(); // Гарантированно освобождаем блокировку
  }
}

// Функция обработки списка прокси
function processProxyList(chatId, text) {
  try {
    const proxies = parseProxyList(text);
    if (proxies.length === 0) {
      sendMessage(chatId, 'Не увидел валидных прокси в формате ip:port!');
      return;
    }
    
    sendMessage(chatId, `Увидел ${proxies.length} прокси. Начинаю проверку...`);
    
    const results = checkProxies(proxies);
    const validProxies = results.filter(p => p.valid);
    
    if (validProxies.length > 0) {
      const allProxies = getAllProxies();
      if (!validProxies.every(proxy => 
          allProxies.some(p => p.ip === proxy.ip && p.port === proxy.port)
      )) {
          saveProxiesToFile(validProxies, chatId);
          //sendMessage(chatId,validProxies)
          sendMessage(chatId, `Добавлено ${validProxies.length} прокси. Всего доступно: ${allProxies.length+validProxies.length}`);
      } else {
          sendMessage(chatId, 'Прокси уже есть!');
      }
    } else {
      sendMessage(chatId, 'Не найдено рабочих прокси.');
    }
  } catch (e) {
    sendError('Ошибка в processProxyList: ' + e.message)
  }
}

// Парсер списка прокси
/**
 * Универсальный парсер списка прокси
 * Обрабатывает форматы:
 * - 192.168.1.1:8080
 * - http://192.168.1.1:8080
 * - https://192.168.1.1:443/path
 * - 192.168.1.1 (порт по умолчанию 80)
 * - текст до/после IP (например: "рабочий прокси: 192.168.1.1:8080 скрытый")
 * - списки через пробелы, запятые, переносы строк
 * @param {string} text - Входной текст со списком прокси
 * @return {Array} - Массив прокси в формате "ip:port"
 */
function parseProxyList(text) {
  // Универсальное регулярное выражение для поиска IP:PORT
  const proxyRegex = /(?:https?:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::(\d{1,5}))?(?=\s|$|\/|,|;)/g;
  
  // Нормализуем текст: заменяем все разделители на пробелы
  const normalizedText = text.replace(/[\n\r,;]+/g, ' ');
  
  const proxies = [];
  let match;
  
  // Итеративно находим все совпадения в тексте
  while ((match = proxyRegex.exec(normalizedText)) !== null) {
    const ip = match[1];
    const port = match[2] || '80'; // порт по умолчанию
    
    // Валидация IP и порта
    if (isValidIp(ip) && isValidPort(port)) {
      proxies.push(`${ip}:${port}`);
    }
  }
  
  return [...new Set(proxies)]; // Удаляем дубликаты
}

/** Проверяет валидность IP адреса */
function isValidIp(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  
  return parts.every(part => {
    const num = parseInt(part, 10);
    return num >= 0 && num <= 255 && String(num) === part;
  });
}
/** Проверяет валидность порта */
function isValidPort(port) {
  const portNum = parseInt(port, 10);
  return portNum > 0 && portNum <= 65535;
}

// Проверка прокси через API
function checkProxies(proxies) {
  const proxyText = proxies.join('\n');
  
  const payload = {
    proxy_list: proxyText
  };
  
  const options = {
    method: 'post',
    payload: payload,
    muteHttpExceptions: true
  };
  
  const response = UrlFetchApp.fetch(PROXY_CHECKER_API, options);
  return JSON.parse(response.getContentText());
}

// Сохранение прокси в файл
function saveProxiesToFile(proxies) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // Ждем блокировку до 10 секунд
    
    const allProxies = getAllProxies();
  
    // Добавляем дату к новым прокси
    const newProxies = proxies
      .filter(newProxy => {
        return !allProxies.some(existingProxy => 
          existingProxy.ip === newProxy.ip && existingProxy.port === newProxy.port
        );
      })
      .map(newProxy => Object.assign({}, newProxy, {
        available_date: new Date().toISOString()
      }));
    
    if (newProxies.length > 0) {
      const file = DriveApp.getFileById(PROXY_FILE_ID);
      const content = JSON.stringify([...allProxies, ...newProxies], null, 2);
      file.setContent(content);
    }
    return newProxies.length;
  }catch (e){
    sendError('Ошибка в saveProxiesToFile: ' + e.message)
  } finally {
    lock.releaseLock(); 
  }
}


/**
 * Проверяет, что дата НЕ старше 1 дня от текущего момента.
 * @param {string} dateStr - Дата в формате ISO (например, '2025-06-06T17:52:50.179Z').
 * @return {boolean} true - если дата свежая (меньше или равна 1 дню), false - если старая.
 */
function isFreshDate(dateStr) {
  const date = new Date(dateStr); // Парсим строку в объект Date
  const now = new Date(); // Текущая дата и время
  const diffMs = now - date; // Разница в миллисекундах
  const diffDays = diffMs / (1000 * 60 * 60 * 24); // Переводим в дни
  
  return diffDays <= 1; // true, если разница ≤ 1 дней
}

// Получение всех прокси из файла
function getAllProxies() {
  try {
    const file = DriveApp.getFileById(PROXY_FILE_ID);
    const content = file.getBlob().getDataAsString();
    return JSON.parse(content) || [];
  } catch (e) {
    sendError('Ошибка в getAllProxies: ' + e.message)
    return [];
  }
}

// Отправка доступных прокси пользователю
function sendAvailableProxies(chatId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Блокировка на 30 секунд

    const allProxies = getAllProxies();
    // Если прокси нет то отправляем сообщение и выходим
    if (allProxies.length === 0) {
      sendMessage(chatId, 'Нет доступных прокси.');
      return;
    }
    
    sendMessage(chatId, `Проверяю ${allProxies.length} прокси...`);
    
    // Проверяем все прокси еще раз
    const proxyList = allProxies.map(p => `${p.ip}:${p.port}`);
    const results = checkProxies(proxyList);
    
    // Находим валидные прокси и обновляем у них available_date
    const validProxies = results.filter(p => p.valid)
      .map(newProxy => Object.assign({}, newProxy, {
        available_date: new Date().toISOString()
      }));
    
    // Находим невалидные прокси из проверенных, исключая те, у которых дата не свежая
    const invalidProxies = results
      .filter(p => !p.valid)  // Отбираем только невалидные прокси
      .map(invalidProxy => {
        // Ищем соответствующий прокси в allProxies
        const originalProxy = allProxies.find(p => 
          p.ip === invalidProxy.ip && p.port === invalidProxy.port
        );
        
        // Если нашли запись И дата свежая - копируем available_date
        if (originalProxy && originalProxy.available_date && isFreshDate(originalProxy.available_date)) {
          return Object.assign({}, invalidProxy, {
            available_date: originalProxy.available_date
          });
        }
    
      // Если дата не свежая - возвращаем null для последующей фильтрации
      return null;
      })
      .filter(proxy => proxy !== null); // Удаляем все null (прокси с устаревшей датой)
    
    // !!! ОБНОВЛЕНИЕ ФАЙЛА ПОД БЛОКИРОВКОЙ
    const newAllProxies = [...validProxies, ...invalidProxies];
    const file = DriveApp.getFileById(PROXY_FILE_ID);
    file.setContent(JSON.stringify(newAllProxies, null, 2));

    // Информируем о том сколько прокси протухли
    const diff = allProxies.length - newAllProxies.length
    if (diff > 0){
      sendMessage(chatId, `Удалено ${diff} прокси с истекшим сроком 1 день.`)
    }

    if (validProxies.length === 0) {
      sendMessage(chatId, 'Нет рабочих прокси.');
      return;
    }
    
    // Сортируем по скорости
    validProxies.sort((a, b) => a.data.connection_time - b.data.connection_time);
    
    // Формируем сообщение
    let message = `Доступные прокси (${validProxies.length}):\n\n`;
    validProxies.forEach(proxy => {
      message += `${proxy.ip}:${proxy.port} (${proxy.protocol}, ${proxy.data.connection_time.toFixed(2)}s)\n`;
    });
    
    sendMessage(chatId, message);

  } catch (e) {
    sendMessage(chatId, 'Произошла ошибка при получении прокси');
    sendError('Ошибка в sendAvailableProxies: ' + e.message)
  } finally {
    lock.releaseLock(); 
  }
}

// Отправка сообщения в Telegram
function sendMessage(chatId, text) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const payload = {
    chat_id: chatId,
    text: text,
    parse_mode: 'HTML'
  };
  
  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  
  UrlFetchApp.fetch(url, options);
}