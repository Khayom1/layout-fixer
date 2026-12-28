"use strict";
(() => {
 const $=id=>document.getElementById(id), source=$("source"), result=$("result");
 // One document-local clipboard write owner; no text, storage or new permission.
 const copyFlightKey=Symbol.for("layout-fixer.clipboard-flight-v1");
 const copyFlight=(()=>{
  let active=null;
  const gate=Object.freeze({
   claim(){if(active!==null)return null;active=Object.freeze({});return active;},
   release(token){if(active===token)active=null;}
  });
  try{
   if(Object.hasOwn(document,copyFlightKey))return null;
   Object.defineProperty(document,copyFlightKey,{value:gate});
   return gate;
  }catch{return null;}
 })();
 let copyPageEpoch=0,copyFocusEpoch=0,visibilityEpoch=0,pageActive=true;
 document.addEventListener?.("focusin",()=>{copyFocusEpoch++;});
 window.addEventListener?.("pagehide",()=>{pageActive=false;copyPageEpoch++;clearOrdinaryDownloads();});
 window.addEventListener?.("pageshow",()=>{pageActive=true;});

 const ru={"ё":"\u0060","й":"q","ц":"w","у":"e","к":"r","е":"t","н":"y","г":"u","ш":"i","щ":"o","з":"p","х":"[","ъ":"]","ф":"a","ы":"s","в":"d","а":"f","п":"g","р":"h","о":"j","л":"k","д":"l","ж":";","э":"'","я":"z","ч":"x","с":"c","м":"v","и":"b","т":"n","ь":"m","б":",","ю":"."};
 const ruMap={...ru}; Object.entries(ru).forEach(([c,k])=>ruMap[c.toUpperCase()]=k.toUpperCase());
 Object.assign(ruMap,{"Ё":"~","Х":"{","Ъ":"}","Ж":":","Э":"\"","Б":"<","Ю":">"});
 const tjMap={...ruMap,"ғ":"~g","ӣ":"~i","қ":"~q","ӯ":"~u","ҳ":"~h","ҷ":"~j","Ғ":"~G","Ӣ":"~I","Қ":"~Q","Ӯ":"~U","Ҳ":"~H","Ҷ":"~J"};
 const reverse=m=>Object.fromEntries(Object.entries(m).map(([a,b])=>[b,a]));
 const enRu=reverse(ruMap), enTj=reverse(tjMap);
 const words={
 en:{downloadFailed:"Download could not be confirmed. Check your downloads before trying again.",downloadBusy:"Wait briefly before downloading again.",historyOpenConfirm:"Replace the current input and result with this history entry? Unsaved text will be replaced.",ordinaryTxtHelp:"Ordinary TXT import removes a leading UTF-8 BOM; CRLF and CR line endings become LF. To restore exact UTF-8 bytes, use Lossless Tajik files (LF-TJ1).",reviewSelection:"Preview selection",reviewLastWord:"Preview last word",reviewUndo:"Undo correction",reviewTitle:"Review correction",reviewBefore:"Before",reviewAfter:"After",reviewApply:"Apply correction",reviewCancel:"Cancel",reviewEmpty:"Select text or place the caret after a complete word.",reviewBoundary:"Choose complete characters, without splitting a combined character.",reviewTooLarge:"Select a shorter passage (up to 16,384 UTF-16 units).",reviewDocumentTooLarge:"Selection preview supports documents up to 2,097,152 UTF-16 units.",reviewNoChange:"This selection would not change.",reviewStale:"The editor changed. Start a new preview.",reviewApplied:"Correction applied. You can undo this edit.",reviewUndone:"Correction undone.",reviewComposition:"Finish typing before converting.",reviewUnsupported:"Selection correction is not supported in this browser.",historyModeLabel:"History privacy",historyOff:"Off — no new entries",historyTab:"This tab only",historyDevice:"Save on this device",historyOffNote:"New conversions are not recorded. Existing history is hidden, not deleted.",historyTabNote:"New entries last until this tab closes. Existing saved entries remain on this device.",historyDeviceNote:"Device history is selected. New entries are saved when browser storage accepts them. Tab-only entries stay in memory.",historySaveUnconfirmed:"The latest conversion is in this tab. Saving it on this device could not be confirmed.",historyModeFailed:"Privacy choice could not be saved for the next visit. This tab will not save new history.",historyModeChanged:"History privacy changed in another tab. Reload to use the new setting.",historyModeLegacy:"Earlier saved history remains available. New conversions stay in this tab unless you explicitly choose device storage.",clearAllHistory:"Clear all history",clearAllConfirm:"Delete all saved and tab history on this browser? Your current input and result will remain.",historyCleared:"History cleared.",historyClearFailed:"Could not clear saved history. No deletion was confirmed.",englishLayout:"English",russianLayout:"Russian",tajikLayout:"Tajik",autoLayout:"Auto",detectedLayout:"Detected",historyChanged:"History changed in another tab. Copy any text you need, then reload this tab.",interfaceLanguage:"Interface language",toggleTheme:"Light theme",helpLabel:"Help",clearInputLabel:"Clear input",directionLabel:"Conversion direction",copyFailed:"Could not copy automatically. Copy the result manually.",subtitle:"Keyboard layout correction · Offline",hero:"Fix your text. Instantly.",tagline:"Recover text typed with the wrong keyboard layout.",auto:"AUTO",detectReady:"Automatic detection ready",input:"INPUT",result:"RESULT",shortcut:"In input: Ctrl / ⌘ + Enter to convert",convert:"↗ Convert text",swap:"⇄ Swap",paste:"Paste",copy:"Copy",import:"Import .txt",download:"Download",clear:"Clear",privacy:"Private by design · Processing stays on this device",history:"Recent conversions",historyEmpty:"Your recent conversions will appear here.",guide:"Quick guide",tip1:"Choose a direction or use AUTO for Cyrillic text.",tip2:"AUTO uses the Tajik layout when Tajik-specific letters are present. For shared Cyrillic letters it uses the Russian layout. For Latin text, choose the target layout.",tip3:"Swap reverses the last conversion.",tip4:"Choose whether to save new history, keep it in this tab, or turn it off.",tip5:"The web app can work offline in a supported browser after its offline cache is prepared successfully. Saving only this HTML file is not enough.",footer:"Created by Khayom · Offline keyboard layout correction",ready:"Ready",converted:"Converted",notConverted:"Not converted",codePoints:"Unicode code points",mode:"Mode",ruen:"Russian → English",enru:"English → Russian",tjen:"Tajik → English",entj:"English → Tajik",autoMode:"Automatic detection",enter:"Enter some text first",nothing:"Nothing to swap",copied:"Result copied",pasteFail:"Automatic paste failed. Focus INPUT, then press Ctrl/⌘+V or touch and hold to choose Paste.",pasted:"Text pasted",imported:"File imported",importFailed:"Could not read the file. Choose it again.",invalidUtf8:"This file is not valid UTF-8. Save it as UTF-8 and try again.",noResult:"No result to download",help:"In input: Ctrl / ⌘ + Enter to convert",removed:"History item removed",deleteHistory:"Delete history item",historyRemoveFailed:"Could not delete the saved item. It is still in your history.",historySessionOnly:"Some history is only available in this tab until it closes.",historyUnavailable:"Saved history is unavailable. New entries stay in this tab only.",historySessionRemoved:"Item removed from this tab.",load:"Conversion loaded",autoUsesRu:"Using Russian keyboard layout (RU → EN)",autoUsesTj:"Using Tajik keyboard layout (TJ → EN)",detectedEn:"Latin text: choose EN → RU or EN → TJ",mixedInput:"Mixed Latin and Cyrillic letters: choose a direction.",unsupportedInput:"AUTO found no supported letters. Enter text with Russian, Tajik, or English letters.",ruSelected:"Enter Russian text to convert.",tjSelected:"Enter Tajik text to convert.",enSelected:"Enter English text to convert.",tooLarge:"Text file is too large (maximum 2 MB)"},
 ru:{downloadFailed:"Не удалось подтвердить скачивание. Проверьте загрузки перед повторной попыткой.",downloadBusy:"Подождите немного перед повторным скачиванием.",historyOpenConfirm:"Заменить текущий ввод и результат этой записью истории? Несохранённый текст будет заменён.",ordinaryTxtHelp:"При обычном импорте TXT начальный BOM UTF-8 удаляется, а окончания строк CRLF и CR становятся LF. Для восстановления точных байтов UTF-8 используйте раздел файлов LF-TJ1 без потерь.",reviewSelection:"Проверить выделение",reviewLastWord:"Проверить последнее слово",reviewUndo:"Отменить исправление",reviewTitle:"Проверка исправления",reviewBefore:"До",reviewAfter:"После",reviewApply:"Применить исправление",reviewCancel:"Отмена",reviewEmpty:"Выделите текст или поставьте курсор после целого слова.",reviewBoundary:"Выделите целые символы, не разделяя составные символы.",reviewTooLarge:"Выделите более короткий фрагмент (до 16 384 единиц UTF-16).",reviewDocumentTooLarge:"Просмотр выделения поддерживает документы до 2 097 152 единиц UTF-16.",reviewNoChange:"Выделенный текст не изменится.",reviewStale:"Текст изменился. Создайте новый предварительный просмотр.",reviewApplied:"Исправление применено. Его можно отменить.",reviewUndone:"Исправление отменено.",reviewComposition:"Завершите ввод перед преобразованием.",reviewUnsupported:"Этот браузер не поддерживает исправление выделения.",historyModeLabel:"Конфиденциальность истории",historyOff:"Выкл. — без новых записей",historyTab:"Только эта вкладка",historyDevice:"Сохранять на устройстве",historyOffNote:"Новые преобразования не записываются. Существующая история скрыта, но не удалена.",historyTabNote:"Новые записи доступны до закрытия вкладки. Сохранённая история остаётся на устройстве.",historyDeviceNote:"Выбрано сохранение на устройстве. Новые записи сохраняются, если хранилище браузера их принимает. Записи только вкладки остаются в памяти.",historySaveUnconfirmed:"Последнее преобразование находится в этой вкладке. Не удалось подтвердить его сохранение на устройстве.",historyModeFailed:"Не удалось сохранить настройку для следующего посещения. Эта вкладка не сохраняет новые записи.",historyModeChanged:"Настройка истории изменилась в другой вкладке. Обновите страницу.",historyModeLegacy:"Ранее сохранённая история доступна. Новые записи останутся во вкладке, пока вы явно не включите сохранение на устройстве.",clearAllHistory:"Очистить всю историю",clearAllConfirm:"Удалить сохранённые записи и историю этой вкладки? Текущий ввод и результат останутся.",historyCleared:"История очищена.",historyClearFailed:"Не удалось очистить сохранённую историю. Удаление не подтверждено.",englishLayout:"Английский",russianLayout:"Русский",tajikLayout:"Таджикский",autoLayout:"Авто",detectedLayout:"Автоопределение",historyChanged:"История изменилась в другой вкладке. Скопируйте нужный текст и обновите эту вкладку.",interfaceLanguage:"Язык интерфейса",toggleTheme:"Светлая тема",helpLabel:"Справка",clearInputLabel:"Очистить ввод",directionLabel:"Направление преобразования",copyFailed:"Не удалось скопировать автоматически. Скопируйте результат вручную.",subtitle:"Исправление раскладки клавиатуры · Офлайн",hero:"Исправьте текст мгновенно.",tagline:"Восстановление текста, набранного в неверной раскладке.",auto:"АВТО",detectReady:"Автоопределение готово",input:"ВВОД",result:"РЕЗУЛЬТАТ",shortcut:"В поле ввода: Ctrl / ⌘ + Enter — преобразовать",convert:"↗ Исправить текст",swap:"⇄ Обменять",paste:"Вставить",copy:"Копировать",import:"Импорт .txt",download:"Скачать",clear:"Очистить",privacy:"Конфиденциально · Обработка только на этом устройстве",history:"Последние преобразования",historyEmpty:"Здесь появятся последние преобразования.",guide:"Краткая инструкция",tip1:"Выберите направление или используйте АВТО для кириллицы.",tip2:"АВТО выбирает таджикскую раскладку при наличии особых таджикских букв, а для общих букв кириллицы — русскую. Для латиницы выберите раскладку назначения.",tip3:"Обмен меняет направление последнего преобразования.",tip4:"Выберите, сохранять историю, хранить её только во вкладке или отключить.",tip5:"Веб-приложение может работать без интернета в поддерживаемом браузере после успешного кэширования. Сохранить только этот HTML-файл недостаточно.",footer:"Автор: Khayom · Исправление раскладки офлайн",ready:"Готово",converted:"Преобразовано",notConverted:"Не преобразовано",codePoints:"Кодовые точки Юникода",mode:"Режим",ruen:"Русский → Английский",enru:"Английский → Русский",tjen:"Таджикский → Английский",entj:"Английский → Таджикский",autoMode:"Автоопределение",enter:"Сначала введите текст",nothing:"Нет текста для обмена",copied:"Результат скопирован",pasteFail:"Не удалось вставить автоматически. Выберите поле ВВОД: Ctrl/⌘+V или долгое нажатие → «Вставить».",pasted:"Текст вставлен",imported:"Файл импортирован",importFailed:"Не удалось прочитать файл. Выберите его снова.",invalidUtf8:"Файл не в кодировке UTF-8. Сохраните его в UTF-8 и повторите попытку.",noResult:"Нет результата для скачивания",help:"В поле ввода: Ctrl / ⌘ + Enter — преобразовать",removed:"Запись удалена",deleteHistory:"Удалить запись из истории",historyRemoveFailed:"Не удалось удалить сохранённую запись. Она осталась в истории.",historySessionOnly:"Некоторые записи доступны только до закрытия этой вкладки.",historyUnavailable:"Сохранённая история недоступна. Новые записи останутся только в этой вкладке.",historySessionRemoved:"Запись удалена из этой вкладки.",load:"Преобразование загружено",autoUsesRu:"Выбрана русская раскладка (RU → EN)",autoUsesTj:"Выбрана таджикская раскладка (TJ → EN)",detectedEn:"Латиница: выберите EN → RU или EN → TJ",mixedInput:"В тексте есть латиница и кириллица. Выберите направление.",unsupportedInput:"Автоопределение не нашло поддерживаемых букв. Введите текст с русскими, таджикскими или английскими буквами.",ruSelected:"Введите русский текст для преобразования.",tjSelected:"Введите таджикский текст для преобразования.",enSelected:"Введите английский текст для преобразования.",tooLarge:"Файл слишком большой (максимум 2 МБ)"},
 tg:{downloadFailed:"Боргирӣ тасдиқ нашуд. Пеш аз кӯшиши нав боргириҳоро санҷед.",downloadBusy:"Пеш аз боргирии нав каме интизор шавед.",historyOpenConfirm:"Матн ва натиҷаи ҷориро иваз карда, ин сабти таърихро кушоем? Матни захиранашуда иваз мешавад.",ordinaryTxtHelp:"Ҳангоми ворид кардани TXT нишонаи аввали BOM-и UTF-8 хориҷ мешавад ва поёни сатрҳои CRLF ва CR ба LF табдил меёбанд. Барои барқарор кардани байтҳои дақиқи UTF-8 бахши файлҳои бебохти LF-TJ1-ро истифода баред.",reviewSelection:"Пешнамоиши матни интихобшуда",reviewLastWord:"Пешнамоиши калимаи охирин",reviewUndo:"Бекор кардани ислоҳ",reviewTitle:"Пешнамоиши ислоҳ",reviewBefore:"Пеш аз ислоҳ",reviewAfter:"Пас аз ислоҳ",reviewApply:"Татбиқи ислоҳ",reviewCancel:"Бекор кардан",reviewEmpty:"Матнро интихоб кунед ё курсорро пас аз калимаи пурра гузоред.",reviewBoundary:"Рамзҳои пурраро интихоб кунед, аломатҳои таркибиро ҷудо накунед.",reviewTooLarge:"Қисми кӯтоҳтарро интихоб кунед (то 16 384 воҳиди UTF-16).",reviewDocumentTooLarge:"Пешнамоиши интихоб матнҳои то 2 097 152 воҳиди UTF-16-ро дастгирӣ мекунад.",reviewNoChange:"Матни интихобшуда тағйир намеёбад.",reviewStale:"Матн тағйир ёфт. Пешнамоиши нав созед.",reviewApplied:"Ислоҳ татбиқ шуд. Метавонед онро бекор кунед.",reviewUndone:"Ислоҳ бекор шуд.",reviewComposition:"Пеш аз табдил навиштанро ба анҷом расонед.",reviewUnsupported:"Ин браузер ислоҳи матни интихобшударо дастгирӣ намекунад.",historyModeLabel:"Махфияти таърих",historyOff:"Хомӯш — бе сабтҳои нав",historyTab:"Танҳо ҳамин ҷадвал",historyDevice:"Захира дар дастгоҳ",historyOffNote:"Табдилҳои нав сабт намешаванд. Таърихи пешина пинҳон аст, ҳазф нашудааст.",historyTabNote:"Сабтҳои нав то бастани ҷадвал мемонанд. Таърихи захирашуда дар дастгоҳ мемонад.",historyDeviceNote:"Нигоҳдории таърих дар дастгоҳ интихоб шудааст. Сабтҳои нав ҳангоми қабули онҳо аз тарафи ҳофизаи браузер захира мешаванд. Сабтҳои танҳо ҷадвал дар хотира мемонанд.",historySaveUnconfirmed:"Табдили охирин дар ҳамин ҷадвал аст. Захира шудани он дар дастгоҳ тасдиқ нашуд.",historyModeFailed:"Танзими махфият барои боздиди нав захира нашуд. Ин ҷадвал таърихи навро захира намекунад.",historyModeChanged:"Махфияти таърих дар ҷадвали дигар тағйир ёфт. Саҳифаро нав кунед.",historyModeLegacy:"Таърихи қаблан сабтшуда дастрас аст. Сабтҳои нав танҳо дар ҳамин ҷадвал мемонанд, то нигоҳдорӣ дар дастгоҳро худатон интихоб кунед.",clearAllHistory:"Пок кардани тамоми таърих",clearAllConfirm:"Таърихи захирашуда ва таърихи ин ҷадвалро ҳазф мекунед? Матн ва натиҷаи ҷорӣ мемонанд.",historyCleared:"Таърих пок шуд.",historyClearFailed:"Таърихи захирашуда пок нашуд. Ҳазф тасдиқ нашуд.",englishLayout:"Англисӣ",russianLayout:"Русӣ",tajikLayout:"Тоҷикӣ",autoLayout:"Худкор",detectedLayout:"Муайян мешавад",historyChanged:"Таърих дар ҷадвали дигар тағйир ёфт. Матни лозимро нусха бардоред, баъд ин ҷадвалро нав кунед.",interfaceLanguage:"Забони интерфейс",toggleTheme:"Мавзӯи равшан",helpLabel:"Кумак",clearInputLabel:"Пок кардани матни воридшуда",directionLabel:"Самти табдил",copyFailed:"Худкор нусхабардорӣ нашуд. Натиҷаро дастӣ нусхабардорӣ кунед.",subtitle:"Ислоҳи раскладкаи клавиатура · Бе интернет",hero:"Матнатонро фавран ислоҳ кунед.",tagline:"Барқарор кардани матне, ки бо раскладкаи нодуруст чоп шудааст.",auto:"ХУДКОР",detectReady:"Муайянкунии худкор омода аст",input:"МАТНИ ВОРИДОТӢ",result:"НАТИҶА",shortcut:"Дар майдони воридкунӣ: Ctrl / ⌘ + Enter барои табдил",convert:"↗ Ислоҳи матн",swap:"⇄ Иваз кардан",paste:"Гузоштан",copy:"Нусхабардорӣ",import:"Воридоти .txt",download:"Боргирӣ",clear:"Пок кардан",privacy:"Махфӣ · Коркард танҳо дар ҳамин дастгоҳ",history:"Табдилҳои охирин",historyEmpty:"Табдилҳои охирин дар ин ҷо пайдо мешаванд.",guide:"Дастури кӯтоҳ",tip1:"Самти табдилро интихоб кунед ё барои матни кириллӣ ХУДКОР-ро истифода баред.",tip2:"ХУДКОР бо ҳарфҳои хоси тоҷикӣ раскладкаи тоҷикиро интихоб мекунад, бо ҳарфҳои муштараки кириллӣ бошад, русиро. Барои матни лотинӣ раскладкаи мақсадро интихоб кунед.",tip3:"Ивазкунӣ самти табдили охиринро баръакс мекунад.",tip4:"Интихоб кунед: таърихро захира кунед, танҳо дар ҷадвал нигоҳ доред ё хомӯш кунед.",tip5:"Веббарнома дар браузери мувофиқ пас аз захиракунии бомуваффақият метавонад бе интернет кор кунад. Танҳо захира кардани ин файли HTML кофӣ нест.",footer:"Муаллиф: Khayom · Ислоҳи раскладка бе интернет",ready:"Омода",converted:"Табдил ёфт",notConverted:"Табдил нашудааст",codePoints:"Нуқтаҳои рамзии Юникод",mode:"Реҷа",ruen:"Русӣ → Англисӣ",enru:"Англисӣ → Русӣ",tjen:"Тоҷикӣ → Англисӣ",entj:"Англисӣ → Тоҷикӣ",autoMode:"Муайянкунии худкор",enter:"Аввал матн ворид кунед",nothing:"Барои иваз кардан натиҷа нест",copied:"Натиҷа нусхабардорӣ шуд",pasteFail:"Гузоштани худкор нашуд. Майдони МАТНИ ВОРИДОТӢ-ро интихоб кунед: Ctrl/⌘+V ё дароз пахш карда, «Гузоштан»-ро интихоб кунед.",pasted:"Матн гузошта шуд",imported:"Файл ворид карда шуд",importFailed:"Файл хонда нашуд. Онро аз нав интихоб кунед.",invalidUtf8:"Рамзгузории файл UTF-8 нест. Онро бо UTF-8 захира карда, аз нав кӯшиш кунед.",noResult:"Барои боргирӣ натиҷа нест",help:"Дар майдони воридкунӣ: Ctrl / ⌘ + Enter барои табдил",removed:"Сабт ҳазф шуд",deleteHistory:"Ҳазфи сабти таърих",historyRemoveFailed:"Сабти захирашуда ҳазф нашуд. Он ҳанӯз дар таърих аст.",historySessionOnly:"Баъзе сабтҳо танҳо то бастани ҳамин ҷадвал дастрасанд.",historyUnavailable:"Таърихи захирашуда дастрас нест. Сабтҳои нав танҳо дар ҳамин ҷадвал мемонанд.",historySessionRemoved:"Сабт аз ҳамин ҷадвал ҳазф шуд.",load:"Табдил бор карда шуд",autoUsesRu:"Раскладкаи русӣ интихоб шуд (RU → EN)",autoUsesTj:"Раскладкаи тоҷикӣ интихоб шуд (TJ → EN)",detectedEn:"Матни лотинӣ: EN → RU ё EN → TJ-ро интихоб кунед",mixedInput:"Дар матн ҳарфҳои лотинӣ ва кириллӣ омехтаанд. Самтро интихоб кунед.",unsupportedInput:"Худкор ҳарфи дастгиришаванда наёфт. Матнеро бо ҳарфҳои русӣ, тоҷикӣ ё англисӣ ворид кунед.",ruSelected:"Барои табдил матни русиро ворид кунед.",tjSelected:"Барои табдил матни тоҷикиро ворид кунед.",enSelected:"Барои табдил матни англисиро ворид кунед.",tooLarge:"Файл калон аст (ҳадди аксар 2 МБ)"}};
 Object.assign(words.en,{workflowHelpTitle:"Choose how to fix your text",workflowHelpConvert:"Choose the direction for the layout that produced the text and the one you intended. Conversion changes keyboard characters, not the language.",workflowHelpSelection:"On a phone, focus INPUT and touch and hold to Paste. To fix only part, select the intended text, choose Preview selection, then Apply or Cancel. Undo correction restores the last correction.",workflowHelpPhysical:"For Windows Tajik or custom physical layouts, open the separate physical keyboard preview. Choose source, target and the original Caps Lock state (unknown if unsure). It never changes the main editor or history.",workflowHelpFiles:"For exact file bytes, choose Lossless Tajik files (LF-TJ1), not ordinary TXT Import/Download. History is Off by default; saving is optional.",layoutMethodNote:"The ordinary Tajik directions use the legacy mapping (~g → ғ). Windows Tajik has different key positions (US - → ғ, Caps Lock off). Use the separate physical preview."});
 Object.assign(words.ru,{workflowHelpTitle:"Выберите способ исправления текста",workflowHelpConvert:"Выберите направление от раскладки, в которой набран текст, к нужной раскладке. Преобразование меняет символы клавиатуры, а не язык.",workflowHelpSelection:"На телефоне выберите поле ВВОД и удерживайте палец для вставки. Чтобы исправить часть текста, выделите её, выберите предпросмотр выделения, затем примените или отмените. Отмена исправления восстанавливает последнее изменение.",workflowHelpPhysical:"Для таджикской раскладки Windows или собственных физических раскладок откройте отдельный предпросмотр клавиатуры. Выберите исходную и целевую раскладки и исходное состояние Caps Lock (если неизвестно, так и укажите). Редактор и история не меняются.",workflowHelpFiles:"Для точного восстановления байтов выберите файлы LF-TJ1 без потерь, а не обычный импорт/скачивание TXT. По умолчанию история выключена; сохранение необязательно.",layoutMethodNote:"Обычные таджикские направления используют прежнюю схему (~g → ғ). В таджикской раскладке Windows позиции клавиш другие (US - → ғ при выключенном Caps Lock). Используйте отдельный предпросмотр."});
 Object.assign(words.tg,{workflowHelpTitle:"Тарзи ислоҳи матнро интихоб кунед",workflowHelpConvert:"Самтро аз раскладкае, ки бо он матн навишта шудааст, ба раскладкаи лозим интихоб кунед. Табдил аломатҳои клавиатураро иваз мекунад, на забонро.",workflowHelpSelection:"Дар телефон майдони матни воридотиро интихоб кунед ва барои гузоштани матн дароз пахш кунед. Барои ислоҳи қисм матни лозимро интихоб карда, пешнамоиши интихобро кушоед ва татбиқ ё бекор кунед. Бекор кардани ислоҳ тағйири охиринро бармегардонад.",workflowHelpPhysical:"Барои клавиатураи тоҷикии Windows ё раскладкаи физикии фармоишӣ пешнамоиши алоҳидаро кушоед. Раскладкаҳои манбаъ ва мақсад ва ҳолати аввалаи Caps Lock-ро интихоб кунед (агар намедонед, номаълум). Матни асосӣ ва таърих тағйир намеёбанд.",workflowHelpFiles:"Барои барқарор кардани байтҳои дақиқи файл бахши бебохти LF-TJ1-ро истифода баред, на воридот ё боргирии оддии TXT. Бо нобаёнӣ таърих хомӯш аст; захира ихтиёрӣ аст.",layoutMethodNote:"Самтҳои маъмулии тоҷикӣ нақшаи пешинаро истифода мебаранд (~g → ғ). Дар клавиатураи тоҷикии Windows ҷойи тугмаҳо дигар аст (US - → ғ, ҳангоми хомӯш будани Caps Lock). Пешнамоиши алоҳидаро истифода баред."});
 words.en.reviewLayoutBoundary="Select the full intended text; nearby punctuation may represent layout letters.";
 words.ru.reviewLayoutBoundary="Выделите весь нужный текст: соседние знаки могут обозначать буквы раскладки.";
 words.tg.reviewLayoutBoundary="Тамоми матни лозимро интихоб кунед: аломатҳои ҳамсоя метавонанд ҳарфҳои раскладка бошанд.";
 words.en.reviewTajikSequenceBoundary="Select the whole two-character Tajik layout sequence (for example, ~g).";
 words.ru.reviewTajikSequenceBoundary="Выделите всю двухсимвольную последовательность таджикской раскладки (например, ~g).";
 words.tg.reviewTajikSequenceBoundary="Тамоми пайдарпаии дуаломатии раскладкаи тоҷикиро интихоб кунед (масалан, ~g).";
 words.en.copyEarlier="Another copy request is still pending. Copy manually or wait.";
 words.ru.copyEarlier="Другой запрос копирования ещё выполняется. Скопируйте вручную или подождите.";
 words.tg.copyEarlier="Дархости дигари нусхабардорӣ ҳанӯз иҷро мешавад. Дастӣ нусха гиред ё интизор шавед.";
 words.en.ingestBusy="Wait for earlier text reads to finish, then try again.";
 words.ru.ingestBusy="Дождитесь завершения предыдущих операций чтения текста, затем повторите попытку.";
 words.tg.ingestBusy="То анҷоми хондани матнҳои пешина интизор шавед, баъд боз кӯшиш кунед.";
 Object.assign(words.en,{editorComposition:"Finish typing before changing the editor."});
 Object.assign(words.ru,{editorComposition:"Завершите ввод перед изменением текста в редакторе."});
 Object.assign(words.tg,{editorComposition:"Пеш аз тағйир додани матн навиштанро ба анҷом расонед."});
 Object.assign(words.en,{conversionTooLarge:"Input exceeds 2 MiB of UTF-8. Split it into smaller parts to convert.",ordinaryConvertHelp:"Full-text conversion: up to 2 MiB of UTF-8 input. Split larger text into parts."});
 Object.assign(words.ru,{conversionTooLarge:"Ввод превышает 2 МиБ UTF-8. Разделите текст на меньшие части для преобразования.",ordinaryConvertHelp:"Преобразование всего текста: до 2 МиБ UTF-8. Разделите более длинный текст на части."});
 Object.assign(words.tg,{conversionTooLarge:"Матни воридотӣ аз 2 МиБ UTF-8 зиёд аст. Барои табдил онро ба қисмҳои хурдтар ҷудо кунед.",ordinaryConvertHelp:"Табдили тамоми матн: то 2 МиБ UTF-8. Матни калонтарро ба қисмҳо ҷудо кунед."});
 Object.assign(words.en,{pasteEmpty:"No text was available on the clipboard. Nothing was replaced.",pasteTooLarge:"Clipboard text exceeds 2 MiB. Paste a smaller part.",pasteInvalid:"Could not read clipboard text. Try again."});
 Object.assign(words.ru,{pasteEmpty:"В буфере обмена нет текста. Ничего не заменено.",pasteTooLarge:"Текст в буфере обмена превышает 2 МиБ. Вставьте меньшую часть.",pasteInvalid:"Не удалось прочитать текст из буфера обмена. Повторите попытку."});
 Object.assign(words.tg,{pasteEmpty:"Дар буфери мубодила матн нест. Ҳеҷ чиз иваз нашуд.",pasteTooLarge:"Матни ҳофизаи муваққатӣ аз 2 МиБ зиёд аст. Қисми хурдтарро гузоред.",pasteInvalid:"Матни ҳофизаи муваққатӣ хонда нашуд. Боз кӯшиш кунед."});
 Object.assign(words.en,{historyOpenItem:"Open history item {n}",historyDeleteItem:"Delete history item {n}"});
 Object.assign(words.ru,{historyOpenItem:"Открыть запись истории {n}",historyDeleteItem:"Удалить запись истории {n}"});
 Object.assign(words.tg,{historyOpenItem:"Кушодани сабти таърихи {n}",historyDeleteItem:"Ҳазфи сабти таърихи {n}"});
 Object.assign(words.en,{reviewKeyboardToken:"Preview keyboard token (incl. punctuation)",reviewKeyboardTokenHelp:"EN → RU / EN → TJ only. Place the caret after a complete whitespace-separated keyboard token. Mapped punctuation keys are included; check the preview before applying.",reviewKeyboardTokenBoundary:"Use the complete mapped keyboard token, or manually select the intended text."});
 Object.assign(words.ru,{reviewKeyboardToken:"Предпросмотр клавиатурного токена (со знаками)",reviewKeyboardTokenHelp:"Только EN → RU / EN → TJ. Установите курсор после целого клавиатурного токена, отделённого пробелами. Знаки раскладки включаются; проверьте результат перед применением.",reviewKeyboardTokenBoundary:"Используйте целый клавиатурный токен из клавиш раскладки или выделите нужный текст вручную."});
 Object.assign(words.tg,{reviewKeyboardToken:"Пешнамоиши токени клавиатура (бо аломатҳо)",reviewKeyboardTokenHelp:"Танҳо EN → RU / EN → TJ. Курсорро пас аз токени пурраи клавиатураи бо фосила ҷудошуда гузоред. Аломатҳои раскладка дохил мешаванд; пеш аз татбиқ натиҷаро санҷед.",reviewKeyboardTokenBoundary:"Токени пурраи клавиатураи мувофиқро истифода баред ё матни лозимро дастӣ интихоб кунед."});
 // Keep the visible abbreviations in the accessible name, followed by a
 // localized spoken direction. No inference about the editor text is made.
 Object.assign(words.en,{directionRuEn:"RU → EN — Russian to English",directionEnRu:"EN → RU — English to Russian",directionTgEn:"TJ → EN — Tajik to English",directionEnTg:"EN → TJ — English to Tajik",directionAuto:"AUTO — Automatic detection"});
 Object.assign(words.ru,{directionRuEn:"RU → EN — с русского на английский",directionEnRu:"EN → RU — с английского на русский",directionTgEn:"TJ → EN — с таджикского на английский",directionEnTg:"EN → TJ — с английского на таджикский",directionAuto:"АВТО — Автоопределение"});
 Object.assign(words.tg,{directionRuEn:"RU → EN — аз русӣ ба англисӣ",directionEnRu:"EN → RU — аз англисӣ ба русӣ",directionTgEn:"TJ → EN — аз тоҷикӣ ба англисӣ",directionEnTg:"EN → TJ — аз англисӣ ба тоҷикӣ",directionAuto:"ХУДКОР — Муайянкунии худкор"});
 Object.assign(words.en,{workflowHelpSelectionUnavailable:"On a phone, focus INPUT and touch and hold to Paste. Selection preview is unavailable here; see the alternative next to the editor.",selectionUnavailable:"Selection preview is unavailable here. To convert only a passage, open a separate editor tab and enter just that passage before choosing Convert text."});
 Object.assign(words.ru,{workflowHelpSelectionUnavailable:"На телефоне выберите поле ВВОД и удерживайте его для вставки. Предпросмотр выделения здесь недоступен; другой способ указан рядом с редактором.",selectionUnavailable:"Предпросмотр выделения здесь недоступен. Чтобы преобразовать только фрагмент, откройте отдельную вкладку редактора и введите только этот фрагмент перед преобразованием."});
 Object.assign(words.tg,{workflowHelpSelectionUnavailable:"Дар телефон майдони МАТНИ ВОРИДОТӢ-ро интихоб карда, барои гузоштан дароз пахш кунед. Пешнамоиши матни интихобшуда дар ин ҷо дастрас нест; роҳи дигар дар назди муҳаррир нишон дода шудааст.",selectionUnavailable:"Пешнамоиши матни интихобшуда дар ин ҷо дастрас нест. Барои табдили танҳо як порча, ҷадвали алоҳидаи муҳаррирро кушоед ва пеш аз ислоҳи матн танҳо ҳамон порчаро ворид кунед."});
 const languageKey="layout-fixer-interface-language-v1";
 const validLanguage=value=>["en","ru","tg"].includes(value);
 let lang="en",mode="auto",last="ruEn",history=[];
 try{const saved=localStorage.getItem(languageKey);if(validLanguage(saved))lang=saved;}catch{}
 const t=k=>words[lang][k]||words.en[k]||k;
 const historyKey="layout-fixer-history-v41",historyModeKey="layout-fixer-history-mode-v1";
 let historyMode="off",historyModeRaw=null,historyModeFailed=false,historyModeChanged=false,historyModeLegacy=false;
 const validHistoryMode=value=>["off","session","persistent"].includes(value);
 let historyReadable=false,persistedHistory=new Set(),persistedRaw=null,historyChanged=false,historyAttemptedEntry=null;
 let editorRevision=0,ingestAttempt=0,resultDirection=null,resultStatusKey="ready",autoHintKey=null;
 let historyRenderEpoch=0,historyOpenActive=false,historyClearActive=false,historyDirectionEpoch=0,historyRowRefs=[];
 let review=null,reviewUndo=null,composing=false;
 const reviewIds=["reviewControls","previewSelectionBtn","previewLastWordBtn","undoReviewBtn","reviewPanel","reviewTitle","reviewBefore","reviewAfter","reviewDirection","applyReviewBtn","cancelReviewBtn"];
 const reviewAvailable=reviewIds.every(id=>$(id))&&typeof Intl!=="undefined"&&typeof Intl.Segmenter==="function"&&typeof source.setSelectionRange==="function";
 const selectionUnavailable=$("selectionUnavailable"),selectionHelp=$("workflowHelpSelection");
 if(selectionUnavailable)selectionUnavailable.hidden=reviewAvailable;
 if(!reviewAvailable&&selectionHelp?.dataset)selectionHelp.dataset.i18n="workflowHelpSelectionUnavailable";
 const keyboardTokenButton=$("previewKeyboardTokenBtn");
 const keyboardTokenMode=()=>mode==="enRu"||mode==="enTj";

 const name={ruEn:"ruen",enRu:"enru",tgEn:"tjen",enTj:"entj",auto:"autoMode"};
 const toast=m=>{const e=$("toast");e.textContent=m;e.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>e.classList.remove("show"),2200);};
 // String iteration counts code points without changing content or allocating an array.
 function formatCodePointCount(text){let total=0;for(const _ of text)total++;return t("codePoints")+": "+total;}
 const count=()=>{$("sourceCount").textContent=formatCodePointCount(source.value);$("resultCount").textContent=formatCodePointCount(result.value);$("copyBtn").disabled=$("downloadBtn").disabled=!result.value;};
 function invalidateResult(){result.value="";resultDirection=null;resultStatusKey="notConverted";autoHintKey=null;modeUI();count();}
 function applySource(value){source.value=value;invalidateResult();}
 function showModeHint(){const key=mode==="auto"&&autoHintKey?autoHintKey:({ruEn:"ruSelected",tgEn:"tjSelected",enRu:"enSelected",enTj:"enSelected",auto:"detectReady"})[mode];const hint=$("detectLabel"),label=t(key);if(hint.textContent!==label)hint.textContent=label;}
 function modeUI(){
  showModeHint();
  if(keyboardTokenButton)keyboardTokenButton.disabled=!reviewAvailable||!keyboardTokenMode();
  ["ruEn","enRu","tgEn","enTg","auto"].forEach(id=>{const button=$(id),active=mode===(id==="enTg"?"enTj":id);button.classList.toggle("active",active);button.setAttribute("aria-pressed",String(active));});
  const displayedMode=mode==="auto"&&autoHintKey&&resultDirection?resultDirection:mode;
  $("modeInfo").textContent=t("mode")+": "+t(name[displayedMode]);
  $("inputLang").textContent=t(({ruEn:"russianLayout",enRu:"englishLayout",tgEn:"tajikLayout",enTj:"englishLayout",auto:"autoLayout"})[mode]);
  // The result label belongs to the existing output, not the next conversion.
  const outputDirection=resultDirection||mode;
  $("outputLang").textContent=t(({ruEn:"englishLayout",enRu:"russianLayout",tgEn:"englishLayout",enTj:"tajikLayout",auto:"detectedLayout"})[outputDirection]);
  const status=$("resultStatus"),statusText=t(resultStatusKey);if(status.textContent!==statusText)status.textContent=statusText;
 }
 function selectMode(next){if(mode!==next){historyDirectionEpoch++;autoHintKey=null;clearReview();}mode=next;modeUI();}
 // Keep keyboard focus bound to the exact rendered row, never its text
 // or a reused ordinal. A deleted row moves to a non-destructive Open action.
 function renderHistory(){
  const samePage=captureHistoryPage();
  const renderEpoch=++historyRenderEpoch;
  const active=document.activeElement,priorIndex=historyRowRefs.findIndex(row=>row.open===active||row.del===active);
  const prior=priorIndex<0?null:historyRowRefs[priorIndex],wasDelete=prior?.del===active;
  const h=$("history");historyRowRefs=[];h.replaceChildren();
  if(renderEpoch!==historyRenderEpoch)return;
  const selector=$("historyMode"),notice=$("historyPrivacyNotice");
  function restoreHistoryFocus(){
   if(!samePage()||!prior||renderEpoch!==historyRenderEpoch)return;
   // A synchronous blur/focus listener may have chosen another control.
   if(document.activeElement!==active&&document.activeElement!==document.body&&document.activeElement!=null)return;
   const same=historyRowRefs.find(row=>row.entry===prior.entry);
   const target=same?(wasDelete?same.del:same.open):
     historyRowRefs[Math.min(priorIndex,historyRowRefs.length-1)]?.open||selector;
   if(target&&typeof target.focus==="function")target.focus();
  }
  // Old cached markup may lack these controls; conversion must still work.
  if(selector)selector.value=historyMode;
  if(notice){
   // Preference is not a successful save receipt. Project only observed
   // current durability, and only claim tab retention for an actual row.
   const persistentKey=!historyReadable||historyChanged?"historyUnavailable":
    historyAttemptedEntry&&history.includes(historyAttemptedEntry)&&!persistedHistory.has(historyAttemptedEntry)?"historySaveUnconfirmed":"historyDeviceNote";
   const privacyText=t(historyModeFailed?"historyModeFailed":historyModeChanged?"historyModeChanged":historyModeLegacy?"historyModeLegacy":
    ({off:"historyOffNote",session:"historyTabNote",persistent:persistentKey})[historyMode]);
   if(notice.textContent!==privacyText)notice.textContent=privacyText;
  }
  if(historyMode==="off"){restoreHistoryFocus();return;}
  if(!history.length&&historyReadable&&!historyChanged){const d=document.createElement("div");d.className="empty";d.textContent=t("historyEmpty");h.append(d);restoreHistoryFocus();return;}
  history.forEach((x,index)=>{
   const row=document.createElement("div");row.className="history-item";
   const label=document.createElement("div");label.className="history-text";label.id="history-preview-"+(index+1);
   label.textContent=x.input.replace(/\s+/g," ").slice(0,90);
   const open=document.createElement("button");open.type="button";open.textContent=lang==="tg"?"Кушодан":lang==="ru"?"Открыть":"Open";
   open.setAttribute("aria-label",t("historyOpenItem").replace("{n}",String(index+1)));
   open.setAttribute("aria-describedby",label.id);open.onclick=()=>openHistoryItem(x,renderEpoch);
   const del=document.createElement("button");del.type="button";del.textContent="×";
   del.setAttribute("aria-label",t("historyDeleteItem").replace("{n}",String(index+1)));
   del.setAttribute("aria-describedby",label.id);del.onclick=()=>removeHistoryItem(x,renderEpoch);
   historyRowRefs.push({entry:x,open,del});row.append(label,open,del);h.append(row);
  });
  if(historyChanged){
   const notice=document.createElement("div");notice.className="empty";notice.textContent=t("historyChanged");h.append(notice);
  }
  if(!historyReadable||history.some(entry=>!persistedHistory.has(entry))){
   const notice=document.createElement("div");notice.className="empty";notice.textContent=t(historyReadable?"historySessionOnly":"historyUnavailable");h.append(notice);
  }
  restoreHistoryFocus();
 }
 // Observe changes to privacy preferences before saving; never adopt another
 // tab's permission to persist automatically.
 function hidePersistedHistory(){
  history=history.filter(entry=>!persistedHistory.has(entry));
  if(historyAttemptedEntry&&!history.includes(historyAttemptedEntry))historyAttemptedEntry=null;
  persistedHistory=new Set();persistedRaw=null;historyReadable=false;
 }
 function failHistoryPreference(){
  historyMode="off";historyModeFailed=true;historyModeLegacy=false;
  hidePersistedHistory();history=[];historyAttemptedEntry=null;
 }
 function syncHistoryMode(observedOff=false){
  try{
   const current=localStorage.getItem(historyModeKey);
   if(observedOff||current!==historyModeRaw){
    historyModeRaw=current;historyModeChanged=true;historyModeLegacy=false;
    if(observedOff||current==="off"||!validHistoryMode(current))historyMode="off";
    else if(historyMode!=="off")historyMode="session";
   }
   return !historyModeChanged&&!historyModeFailed;
  }catch{failHistoryPreference();return false;}
 }
 function historyEntryAvailable(entry){
  syncHistoryMode();
  if(historyMode==="off"||!history.includes(entry)){renderHistory();return false;}
  if(persistedHistory.has(entry)){
   try{if(localStorage.getItem(historyKey)!==persistedRaw){historyChanged=true;hidePersistedHistory();renderHistory();return false;}}
   catch{hidePersistedHistory();renderHistory();return false;}
  }
  syncHistoryMode();
  if(historyMode==="off"||!history.includes(entry)){renderHistory();return false;}
  return true;
 }
 // Deliberate history operations share the visible document lifetime. A
 // hidden→visible or page retirement cannot revive an earlier operation.
 function captureHistoryPage(){
  const pageEpoch=copyPageEpoch,visibleEpoch=visibilityEpoch;
  return ()=>editorVisible()&&copyPageEpoch===pageEpoch&&visibilityEpoch===visibleEpoch;
 }
 // A history click is a deliberate recovery action, not permission to drop a
 // newer unsaved editor value. The current row and editor must survive the prompt.
 function openHistoryItem(entry,renderEpoch){
  const samePage=captureHistoryPage();
  if(!samePage()||historyOpenActive||historyClearActive||composing)return;
  historyOpenActive=true;
  try{
   if(!historyEntryAvailable(entry)||!samePage()||renderEpoch!==historyRenderEpoch)return;
   const before={revision:editorRevision,ingestAttempt,pageEpoch:copyPageEpoch,source:source.value,result:result.value,mode,lang,historyMode,historyModeRaw,directionEpoch:historyDirectionEpoch};
   const stillCurrent=()=>samePage()&&!composing&&renderEpoch===historyRenderEpoch&&before.revision===editorRevision&&
     before.ingestAttempt===ingestAttempt&&before.pageEpoch===copyPageEpoch&&
     before.source===source.value&&before.result===result.value&&before.mode===mode&&before.lang===lang&&
     before.historyMode===historyMode&&before.historyModeRaw===historyModeRaw&&before.directionEpoch===historyDirectionEpoch;
   const replaces=!!(before.source||before.result)&&(before.source!==entry.input||before.result!==entry.output);
   if(replaces){
    let accepted=false;
    try{accepted=typeof window.confirm==="function"&&window.confirm(t("historyOpenConfirm"))===true;}catch{}
    if(!accepted)return;
   }
   if(!stillCurrent()||!historyEntryAvailable(entry)||!stillCurrent())return;
   advanceEditor();source.value=entry.input;result.value=entry.output;mode=entry.direction;last=entry.direction;
   resultDirection=entry.direction;resultStatusKey="converted";autoHintKey=null;modeUI();count();
   source.focus();toast(t("load"));
  }finally{historyOpenActive=false;}
 }
 function chooseHistoryMode(next){
  if(!validHistoryMode(next))return;
  const samePage=captureHistoryPage();
  const restoreChoice=()=>{const selector=$("historyMode");if(selector)selector.value=historyMode;};
  if(!samePage()){restoreChoice();return;}
  syncHistoryMode();
  if(!samePage()){restoreChoice();return;}
  // An explicit new choice may recover from a prior failed/changed preference,
  // but only after a fresh successful read.
  try{
   const raw=localStorage.getItem(historyModeKey);
   if(!samePage()){restoreChoice();return;}
   if(raw!==historyModeRaw)throw Error("History preference changed");
   localStorage.setItem(historyModeKey,next);
   historyModeRaw=next;historyMode=next;historyModeFailed=false;historyModeChanged=false;historyModeLegacy=false;
  }catch{
   if(!samePage()){restoreChoice();return;}
   historyMode=next==="off"?"off":"session";
   historyModeFailed=true;historyModeLegacy=false;
  }
  historyAttemptedEntry=null;
  renderHistory();
 }
 function saveHistory(entries,allowOff=false,isCurrent=()=>true){
  if(!isCurrent()||!syncHistoryMode()||(!allowOff&&historyMode==="off")||!historyReadable||historyChanged||!isCurrent())return false;
  try{
   if(localStorage.getItem(historyKey)!==persistedRaw){
    historyChanged=true;hidePersistedHistory();return false;
   }
  }catch{hidePersistedHistory();return false;}
  try{
   const nextRaw=JSON.stringify(entries);
   if(!isCurrent()||!syncHistoryMode()||(!allowOff&&historyMode==="off")||!isCurrent())return false;
   localStorage.setItem(historyKey,nextRaw);
   persistedRaw=nextRaw;
  }catch{return false;}
  persistedHistory=new Set(entries);
  return true;
 }
 function removeHistoryItem(entry,renderEpoch){
  const samePage=captureHistoryPage();
  const current=()=>samePage()&&renderEpoch===historyRenderEpoch;
  if(!current())return;
  if(!historyEntryAvailable(entry)){if(samePage())toast(t(historyModeChanged?"historyModeChanged":"historyChanged"));return;}
  if(!current())return;
  const next=history.filter(item=>item!==entry),wasPersisted=persistedHistory.has(entry);
  if(wasPersisted&&!saveHistory([...persistedHistory].filter(item=>item!==entry),false,current)){
   if(!samePage())return;
   renderHistory();
   toast(t(historyModeFailed?"historyModeFailed":historyChanged?"historyChanged":historyReadable?"historyRemoveFailed":"historyUnavailable"));return;
  }
  history=next;
  if(historyAttemptedEntry===entry)historyAttemptedEntry=null;
  renderHistory();toast(t(wasPersisted?"removed":"historySessionRemoved"));
 }
 function clearAllHistory(){
  const samePage=captureHistoryPage();
  if(!samePage()||historyClearActive||historyOpenActive)return;
  historyClearActive=true;
  try{
   if(!syncHistoryMode()){renderHistory();if(samePage())toast(t("historyModeChanged"));return;}
   if(!samePage())return;
   const before={history,mode:historyMode,raw:historyModeRaw,persistedRaw,readable:historyReadable,
     renderEpoch:historyRenderEpoch,pageEpoch:copyPageEpoch};
   const current=()=>samePage()&&historyRenderEpoch===before.renderEpoch&&history===before.history&&
     historyMode===before.mode&&historyModeRaw===before.raw&&persistedRaw===before.persistedRaw&&
     historyReadable===before.readable;
   let accepted=false;
   try{accepted=typeof window.confirm==="function"&&window.confirm(t("clearAllConfirm"))===true;}catch{}
   if(!accepted||!samePage())return;
   if(!current()||!syncHistoryMode()||!current()){
    if(samePage()){renderHistory();toast(t("historyChanged"));}return;
   }
   if(!saveHistory([],true,current)){
    if(samePage()){renderHistory();toast(t(historyChanged?"historyChanged":"historyClearFailed"));}
    return;
   }
   history=[];historyAttemptedEntry=null;renderHistory();toast(t("historyCleared"));
  }finally{historyClearActive=false;}
 }
 function detect(s){const detected=window.LayoutFixerDetection.detect(s);const messageKey=detected.kind==="tajik"?"autoUsesTj":detected.kind==="russian"?"autoUsesRu":detected.kind==="latin"?"detectedEn":detected.kind==="mixed"?"mixedInput":"unsupportedInput";return {d:detected.direction,key:messageKey};}
 function convertText(s,d){const m={ruEn:ruMap,enRu:enRu,tgEn:tjMap,enTj:enTj}[d],detector=window.LayoutFixerDetection;if((d==="ruEn"||d==="tgEn")&&typeof detector?.convertCyrillic==="function")return detector.convertCyrillic(s,m);if(d==="enTj"){let out="";for(let i=0;i<s.length;){const pair=s.slice(i,i+2);if(Object.prototype.hasOwnProperty.call(m,pair)){out+=m[pair];i+=2;}else{const ch=s[i];out+=m[ch]??ch;i++;}}return out;}return Array.from(s,c=>m[c]??c).join("");}
 // Explicit, in-editor range correction only. Preview and one undo snapshot stay in memory.
 function reviewUI(){
  if(!reviewAvailable)return;
  $("reviewPanel").hidden=!review;
  $("reviewBefore").textContent=review?.before||"";
  $("reviewAfter").textContent=review?.after||"";
  $("reviewDirection").textContent=review?t(name[review.direction]):"";
  $("applyReviewBtn").disabled=!review;
  $("undoReviewBtn").disabled=!reviewUndo;
 }
 function clearReview(){review=null;reviewUndo=null;reviewUI();}
 function advanceEditor(){clearReview();return ++editorRevision;}
 function rangeSelection(){
  const start=source.selectionStart,end=source.selectionEnd;
  return Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>=start&&end<=source.value.length
   ?{start,end,direction:source.selectionDirection||"none"}:null;
 }
 function graphemeBoundary(segments,offset,length){
  return offset===0||offset===length||segments.containing(offset)?.index===offset;
 }
 function editorVisible(){return pageActive&&document.hidden!==true;}
 function previewRange(lastWord){
  if(!editorVisible())return;
  // A new preview invalidates pending editor operations without discarding
  // the single undo of the last actual correction. Rebind only an exact
  // current snapshot; a failed or cancelled preview is not an edit.
  const priorUndo=reviewUndo?.revision===editorRevision&&reviewUndo.value===source.value?reviewUndo:null;
  const revision=++editorRevision,epoch=copyPageEpoch;
  review=null;
  reviewUndo=priorUndo?{...priorUndo,revision}:null;
  reviewUI();
  if(!editorVisible()||editorRevision!==revision||copyPageEpoch!==epoch)return;
  if(composing){toast(t("reviewComposition"));return;}
  if(!reviewAvailable){toast(t("reviewUnsupported"));return;}
  const text=source.value,selection=rangeSelection();
  if(!selection){toast(t("reviewEmpty"));return;}
  if(text.length>2097152){toast(t("reviewDocumentTooLarge"));return;}
  let {start,end}=selection;
  const graphemes=new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(text);
  if(lastWord==="keyboard"){
   // Explicit layout-only keyboard-token review. Whitespace is the
   // delimiter; every code unit in the token must be a mapped ASCII key.
   // Do not reinterpret an unsupported neighbor or guess prose punctuation.
   if(!keyboardTokenMode()||start!==end||!graphemeBoundary(graphemes,start,text.length)){
    toast(t("reviewKeyboardTokenBoundary"));return;
   }
   while(end>0&&/\s/u.test(text[end-1]))end--;
   if(!end||(end<text.length&&!/\s/u.test(text[end]))){
    toast(t("reviewKeyboardTokenBoundary"));return;
   }
   start=end;
   while(start>0&&!/\s/u.test(text[start-1])){
    if(end-start>=16384){toast(t("reviewTooLarge"));return;}
    start--;
   }
   const map=mode==="enRu"?enRu:enTj;
   for(let offset=start;offset<end;offset++){
    const key=text[offset];
    if(key.charCodeAt(0)>127||!Object.hasOwn(map,key)||!/\p{Letter}/u.test(map[key])){
     toast(t("reviewKeyboardTokenBoundary"));return;
    }
   }
  }else if(lastWord){
   if(start!==end){toast(t("reviewEmpty"));return;}
   while(end>0&&/\s/u.test(text[end-1]))end--;
   if(!end){toast(t("reviewEmpty"));return;}
   const word=new Intl.Segmenter(undefined,{granularity:"word"}).segment(text).containing(end-1);
   // Unicode word segmentation treats punctuation as prose, but in the
   // explicitly selected English-keyboard mapping those keys can be letters
   // (including the legacy Tajik "~" prefix). Do not guess a longer token.
   const explicitMap=mode==="enRu"?enRu:mode==="enTj"?enTj:null;
   const layoutPunctuationAt=offset=>{
    if(!explicitMap||offset<0||offset>=text.length)return false;
    // A punctuation key plus combining/variation marks is one grapheme.
    // Inspect its initial mapped ASCII key, not the trailing marks.
    const ch=graphemes.containing(offset)?.segment?.[0];
    return typeof ch==="string"&&Object.hasOwn(explicitMap,ch)&&
       !/\p{Letter}/u.test(ch)&&/\p{Letter}/u.test(explicitMap[ch]);
   };
   if(layoutPunctuationAt(end-1)||layoutPunctuationAt(end)){
    toast(t("reviewLayoutBoundary"));return;
   }
   if(!word?.isWordLike||word.index+word.segment.length!==end){toast(t("reviewEmpty"));return;}
   start=word.index;
   if(layoutPunctuationAt(start-1)){toast(t("reviewLayoutBoundary"));return;}
  }
  if(start===end||!text.slice(start,end).trim()){toast(t("reviewEmpty"));return;}
  if(end-start>16384){toast(t("reviewTooLarge"));return;}
  if(!graphemeBoundary(graphemes,start,text.length)||!graphemeBoundary(graphemes,end,text.length)){
   toast(t("reviewBoundary"));return;
  }
  const before=text.slice(start,end);
  let d=mode;
  if(d==="auto"){
   const detected=detect(before);d=detected.d;
   if(!d){toast(t(detected.key));return;}
  }
  // The legacy Tajik reverse mapping consumes recognized ~+letter pairs
  // before single keys. A Unicode grapheme boundary between those two
  // ASCII keys is not a conversion-token boundary. Refuse partial review
  // rather than silently interpreting the selected half as a different letter.
  if(d==="enTj"){
   const splitsPair=offset=>offset>0&&offset<text.length&&Object.hasOwn(enTj,text.slice(offset-1,offset+1));
   if(splitsPair(start)||splitsPair(end)){toast(t("reviewTajikSequenceBoundary"));return;}
  }
  const after=convertText(before,d);
  if(before===after){toast(t("reviewNoChange"));return;}
  review={revision:editorRevision,text,start,end,selection,mode,direction:d,before,after};
  reviewUI();
  $("reviewTitle").focus();
 }
 function restoreRange(start,end,direction,scrollTop,scrollLeft){
  source.focus();
  source.setSelectionRange(start,end,direction);
  if(typeof scrollTop==="number")source.scrollTop=scrollTop;
  if(typeof scrollLeft==="number")source.scrollLeft=scrollLeft;
 }
 function applyReview(){
  if(!editorVisible()||!review)return;
  const r=review,selection=rangeSelection();
  if(composing||r.revision!==editorRevision||r.text!==source.value||r.mode!==mode||
     !selection||selection.start!==r.selection.start||selection.end!==r.selection.end){
   review=null;
   if(reviewUndo&&(composing||reviewUndo.revision!==editorRevision||reviewUndo.value!==source.value))reviewUndo=null;
   reviewUI();source.focus();toast(t("reviewStale"));return;
  }
  const snapshot={source:source.value,result:result.value,resultDirection,resultStatusKey,autoHintKey,last,
   selection:r.selection,scrollTop:source.scrollTop,scrollLeft:source.scrollLeft};
  const value=r.text.slice(0,r.start)+r.after+r.text.slice(r.end);
  advanceEditor();
  applySource(value);
  reviewUndo={revision:editorRevision,value,snapshot};
  reviewUI();
  restoreRange(r.start,r.start+r.after.length,"none",snapshot.scrollTop,snapshot.scrollLeft);
  toast(t("reviewApplied"));
 }
 function undoReview(){
  if(!editorVisible()||!reviewUndo)return;
  const u=reviewUndo;
  if(composing||u.revision!==editorRevision||u.value!==source.value){
   clearReview();source.focus();toast(t("reviewStale"));return;
  }
  advanceEditor();
  const s=u.snapshot;
  source.value=s.source;result.value=s.result;resultDirection=s.resultDirection;
  resultStatusKey=s.resultStatusKey;autoHintKey=s.autoHintKey;last=s.last;
  modeUI();count();
  restoreRange(s.selection.start,s.selection.end,s.selection.direction,s.scrollTop,s.scrollLeft);
  toast(t("reviewUndone"));
 }
 function cancelReview(){
  if(!editorVisible())return;
  review=null;reviewUI();source.focus();
 }
 function convert(){
  if(!editorVisible())return;
  if(composing){toast(t("reviewComposition"));return;}
  const s=source.value;
  // Direct keyboard/OS paste can bypass the explicit Paste and TXT reader.
  // Bound ordinary full conversion before any revision or history change.
  if(!withinIngestLimit(s)){toast(t("conversionTooLarge"));return;}
  advanceEditor();
  if(!s.trim()){invalidateResult();toast(t("enter"));source.focus();return;}
  let d=mode;
  autoHintKey=null;
  if(d==="auto"){
   const x=detect(s);d=x.d;autoHintKey=x.key;
   if(!d){result.value="";resultDirection=null;resultStatusKey="notConverted";modeUI();count();toast(t(x.key));return;}
  }
  result.value=convertText(s,d);last=d;resultDirection=d;resultStatusKey="converted";
  modeUI();count();
  historyAttemptedEntry=null;
  const mayPersist=syncHistoryMode();
  if(historyMode!=="off"){
   const entry={input:s,output:result.value,direction:d};
   history.unshift(entry);history=history.slice(0,20);
   if(historyMode==="persistent"&&mayPersist){
    historyAttemptedEntry=entry;
    saveHistory([entry,...persistedHistory].slice(0,20));
    if(historyAttemptedEntry===entry&&persistedHistory.has(entry))historyAttemptedEntry=null;
   }
   if(historyMode==="off"){
    history=history.filter(item=>item!==entry);
    if(historyAttemptedEntry===entry)historyAttemptedEntry=null;
   }
  }
  renderHistory();
 }
 const accessibleLabels=[
  ["uiLang","interfaceLanguage"],
  ["themeBtn","toggleTheme",true],
  ["helpBtn","helpLabel",true],
  ["clearInputBtn","clearInputLabel",true],
  ["directionGroup","directionLabel"],
  ["ruEn","directionRuEn"],["enRu","directionEnRu"],["tgEn","directionTgEn"],["enTg","directionEnTg"],["auto","directionAuto"],
  ["historyMode","historyModeLabel"]
 ];
 function setLang(){document.documentElement.lang=lang;
  for(const [id,key,tooltip] of accessibleLabels){
   const control=$(id);
   if(!control)continue;
   const label=t(key);
   control.setAttribute("aria-label",label);
   if(tooltip)control.title=label;
  }
  document.querySelectorAll("[data-i18n]").forEach(e=>e.textContent=t(e.dataset.i18n));source.placeholder=lang==="tg"?"Матнро дар ин ҷо нависед…":lang==="ru"?"Введите или вставьте текст…":"Type or paste text here…";result.placeholder=lang==="tg"?"Натиҷа дар ин ҷо пайдо мешавад…":lang==="ru"?"Результат появится здесь…":"Your result will appear here…";modeUI();count();renderHistory();reviewUI();}
 function canReplaceOrdinaryEditor(){
  if(!editorVisible())return false;
  if(composing){toast(t("editorComposition"));return false;}
  return true;
 }
 function clear(){if(!canReplaceOrdinaryEditor())return;advanceEditor();source.value="";result.value="";resultDirection=null;resultStatusKey="ready";autoHintKey=null;modeUI();count();source.focus();}
 $("ruEn").onclick=()=>selectMode("ruEn");$("enRu").onclick=()=>selectMode("enRu");$("tgEn").onclick=()=>selectMode("tgEn");$("enTg").onclick=()=>selectMode("enTj");$("auto").onclick=()=>selectMode("auto");
 $("uiLang").onchange=e=>{
  const selected=e.target.value;
  if(!validLanguage(selected)){$("uiLang").value=lang;return;}
  if(selected!==lang){
   lang=selected;
   try{localStorage.setItem(languageKey,lang);}catch{}
  }
  $("uiLang").value=lang;setLang();
 };$("convertBtn").onclick=convert;
 $("swapBtn").onclick=()=>{if(!canReplaceOrdinaryEditor())return;if(!result.value){toast(t("nothing"));return;}advanceEditor();const rev={ruEn:"enRu",enRu:"ruEn",tgEn:"enTj",enTj:"tgEn"}[last];source.value=result.value;result.value="";mode=rev;last=rev;invalidateResult();};
 $("clearInputBtn").onclick=clear;$("clearBtn").onclick=clear;
 $("copyBtn").onclick=async()=>{
  if(!pageActive||document.hidden===true||!result.value)return;
  if(!copyFlight){toast(t("copyFailed"));return;}
  const token=copyFlight.claim();
  if(!token){toast(t("copyEarlier"));return;}
  const revision=editorRevision,pageEpoch=copyPageEpoch,visibleEpoch=visibilityEpoch,value=result.value,initialFocus=document.activeElement,focusEpoch=copyFocusEpoch;
  const current=()=>pageActive&&document.hidden!==true&&visibleEpoch===visibilityEpoch&&revision===editorRevision&&pageEpoch===copyPageEpoch&&result.value===value;
  try{
   try{await navigator.clipboard.writeText(value);if(current())toast(t("copied"));return;}
   catch{}
   if(!current())return;
   // Legacy fallback only for the original deliberate control, never after
   // focus has moved elsewhere. Restore the original selection and focus.
   const button=$("copyBtn"),start=result.selectionStart,end=result.selectionEnd,direction=result.selectionDirection,scrollTop=result.scrollTop,scrollLeft=result.scrollLeft;
   const canFallback=(initialFocus===button||initialFocus===result)&&document.activeElement===initialFocus&&copyFocusEpoch===focusEpoch&&
    Number.isInteger(start)&&Number.isInteger(end)&&typeof result.setSelectionRange==="function";
   let copied=false,selected=false;
   if(canFallback){
    try{
     selected=true;result.select();
     if(current()&&document.activeElement===result)copied=document.execCommand("copy")===true;
    }catch{}
    finally{
     if(selected&&current()&&document.activeElement===result){
      try{result.setSelectionRange(start,end,direction||"none");if(typeof scrollTop==="number")result.scrollTop=scrollTop;if(typeof scrollLeft==="number")result.scrollLeft=scrollLeft;}catch{}
      if(current()&&document.activeElement===result&&initialFocus===button){try{button.focus({preventScroll:true});}catch{}}
     }
    }
   }
   if(current())toast(t(copied?"copied":"copyFailed"));
  }finally{copyFlight.release(token);}
 };
 const maxIngestBytes=2*1024*1024;
 // Match UTF-8 byte length without encoding or allocating a second document.
 function withinIngestLimit(value){
  if(value.length>maxIngestBytes)return false;
  let bytes=0;
  for(const char of value){
   const cp=char.codePointAt(0);
   bytes+=cp<0x80?1:cp<0x800?2:cp<0x10000?3:4;
   if(bytes>maxIngestBytes)return false;
  }
  return true;
 }
 // Keep actual unresolved reads bounded even if a newer action, visibility
 // transition or page restoration revokes their authority to edit.
 const ordinaryReadLeases=new Set();
 document.addEventListener?.("visibilitychange",()=>{if(document.hidden===true)visibilityEpoch++;});
 function beginIngest(){
  if(!pageActive||document.hidden===true)return null;
  if(composing){toast(t("reviewComposition"));return null;}
  if(ordinaryReadLeases.size>=4){toast(t("ingestBusy"));return null;}
  // Admission orders async readers without consuming an existing preview or
  // undo snapshot. Only a successful replacement is an editor mutation.
  const attempt=++ingestAttempt,revision=editorRevision,epoch=copyPageEpoch;
  return ()=>pageActive&&document.hidden!==true&&!composing&&attempt===ingestAttempt&&revision===editorRevision&&epoch===copyPageEpoch;
 }
 function claimIngestRead(current){
  if(!current())return null;
  if(ordinaryReadLeases.size>=4){toast(t("ingestBusy"));return null;}
  const token=Object.freeze({}),visibility=visibilityEpoch;
  ordinaryReadLeases.add(token);
  return {current:()=>ordinaryReadLeases.has(token)&&visibility===visibilityEpoch&&current(),
          release:()=>ordinaryReadLeases.delete(token)};
 }
 $("pasteBtn").onclick=async()=>{
  const current=beginIngest();if(!current)return;
  const lease=claimIngestRead(current);if(!lease)return;
  try{
   const value=await navigator.clipboard.readText();if(!lease.current())return;
   if(typeof value!=="string"){toast(t("pasteInvalid"));return;}
   // readText returns an empty string when the clipboard has no text.
   // This is not a deliberate request to clear the existing editor.
   if(value.length===0){toast(t("pasteEmpty"));return;}
   if(!withinIngestLimit(value)){toast(t("pasteTooLarge"));return;}
   advanceEditor();applySource(value);toast(t("pasted"));
  }
  catch{if(lease.current())toast(t("pasteFail"));}
  finally{lease.release();}
 };
 $("importBtn").onclick=()=>{
  const current=beginIngest();if(!current)return;
  // One fresh hidden input per chooser. A late change/cancel from an older
  // dialog cannot borrow a newer admission or reset the current picker.
  let picker,settled=false;
  try{
   const old=$("fileInput");
   picker=old.cloneNode(false);picker.value="";
   picker.oncancel=()=>{settled=true;};
   picker.onchange=async e=>{
    if(settled||e.target!==picker)return;
    settled=true;
    const f=picker.files?.[0];picker.value="";
    if(!f||!current()||$("fileInput")!==picker)return;
    if(!Number.isSafeInteger(f.size)||f.size<0||f.size>maxIngestBytes){toast(t("tooLarge"));return;}
    const lease=claimIngestRead(current);if(!lease)return;
    try{
     let bytes;
     try{bytes=await f.arrayBuffer();}
     catch{if(lease.current())toast(t("importFailed"));return;}
     if(!lease.current())return;
     if(Object.prototype.toString.call(bytes)!=="[object ArrayBuffer]"){toast(t("importFailed"));return;}
     if(bytes.byteLength>maxIngestBytes){toast(t("tooLarge"));return;}
     let value;
     try{value=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
     catch{if(lease.current())toast(t("invalidUtf8"));return;}
     if(!lease.current())return;
     advanceEditor();applySource(value);toast(t("imported"));
    }finally{lease.release();}
   };
   old.replaceWith(picker);
   picker.click();
  }catch{
   settled=true;
   if(current())toast(t("importFailed"));
  }
 };
 // Bounded ordinary TXT download startup URLs. A pending URL is not a
 // confirmed save, and page exit cannot revive or repeat the OS request.
 const ordinaryDownloads=new Map();
 let downloadOpening=false,downloadUnavailable=false;
 function releaseOrdinaryDownload(entry){
  if(!entry||ordinaryDownloads.get(entry.url)!==entry)return;
  ordinaryDownloads.delete(entry.url);
  if(entry.timer!==null){try{clearTimeout(entry.timer);}catch{}}
  try{URL.revokeObjectURL(entry.url);}catch{downloadUnavailable=true;}
 }
 function clearOrdinaryDownloads(){for(const entry of [...ordinaryDownloads.values()])releaseOrdinaryDownload(entry);}
 $("downloadBtn").onclick=()=>{
  if(!pageActive||document.hidden===true)return;
  if(!result.value){toast(t("noResult"));return;}
  if(downloadUnavailable){toast(t("downloadFailed"));return;}
  if(downloadOpening||ordinaryDownloads.size>=4){toast(t("downloadBusy"));return;}
  const revision=editorRevision,pageEpoch=copyPageEpoch,visibleEpoch=visibilityEpoch,value=result.value;
  const current=()=>pageActive&&document.hidden!==true&&visibleEpoch===visibilityEpoch&&revision===editorRevision&&pageEpoch===copyPageEpoch&&result.value===value;
  downloadOpening=true;
  let entry=null,link=null;
  try{
   const url=URL.createObjectURL(new Blob([value],{type:"text/plain;charset=utf-8"}));
   if(ordinaryDownloads.has(url))throw Error("Duplicate download URL");
   entry={url,timer:null};ordinaryDownloads.set(url,entry);
   if(!current()){releaseOrdinaryDownload(entry);return;}
   link=document.createElement("a");link.href=url;link.download="layout-fixed.txt";link.hidden=true;
   document.body.appendChild(link);
   if(!current()||ordinaryDownloads.get(url)!==entry){releaseOrdinaryDownload(entry);return;}
   link.click();
   // A synchronous pagehide can retire the URL during the deliberate click.
   if(ordinaryDownloads.get(url)!==entry)return;
   entry.timer=setTimeout(()=>releaseOrdinaryDownload(entry),1000);
  }catch{
   releaseOrdinaryDownload(entry);
   if(current())toast(t("downloadFailed"));
  }finally{
   try{link?.remove();}catch{}
   downloadOpening=false;
  }
 };
 $("themeBtn").onclick=()=>{
  const light=document.documentElement.classList.toggle("light");
  $("themeBtn").setAttribute("aria-pressed",String(light));
  // A refused preference write does not undo the applied theme in this tab.
  try{localStorage.setItem("layout-fixer-theme",light?"light":"dark");}catch{}
 };
 $("helpBtn").onclick=()=>{
  if(!editorVisible())return;
  const panel=$("workflowHelp");
  if(!panel){toast(t("help"));return;}
  const open=panel.hidden;panel.hidden=!open;
  $("helpBtn").setAttribute("aria-expanded",String(open));
 };source.oninput=e=>{
  // Some input sequences report composition through InputEvent without the
  // corresponding start/end event. Keep intermediate input protected; only
  // an explicit non-composing, non-intermediate input may recover.
  if(e?.isComposing||e?.inputType==="insertCompositionText")composing=true;
  else if(composing&&e?.isComposing===false)composing=false;
  advanceEditor();invalidateResult();
 };
 // Composition events are dispatched on the textarea; use DOM listeners
 // rather than relying on nonportable oncomposition* expando properties.
 source.addEventListener("compositionstart",()=>{composing=true;advanceEditor();});
 source.addEventListener("compositionend",()=>{composing=false;});
 source.onkeydown=e=>{if(!editorVisible()||e.defaultPrevented||composing||e.isComposing||e.keyCode===229||e.key!=="Enter"||!!e.ctrlKey===!!e.metaKey||e.altKey||e.shiftKey)return;e.preventDefault();if(!e.repeat)convert();};
 if(reviewAvailable){
  $("previewSelectionBtn").onclick=()=>previewRange(false);
  $("previewLastWordBtn").onclick=()=>previewRange(true);
  if(keyboardTokenButton)keyboardTokenButton.onclick=()=>{if(keyboardTokenMode())previewRange("keyboard");};
  $("applyReviewBtn").onclick=applyReview;
  $("cancelReviewBtn").onclick=cancelReview;
  $("undoReviewBtn").onclick=undoReview;
  $("reviewControls").hidden=false;
 }
 let lightRestored=false;
 try{if(localStorage.getItem("layout-fixer-theme")==="light"){document.documentElement.classList.add("light");lightRestored=true;}}catch{}
 $("themeBtn").setAttribute("aria-pressed",String(document.documentElement.classList.contains?.("light")??lightRestored));
 try{
  const raw=localStorage.getItem(historyKey),stored=JSON.parse(raw||"[]");
  if(Array.isArray(stored)){
   history=stored.filter(x=>x&&typeof x.input==="string"&&typeof x.output==="string"&&name[x.direction]).slice(0,20);
   persistedHistory=new Set(history);
   persistedRaw=raw;
   historyReadable=true;
   historyMode=history.length?"session":"off";historyModeLegacy=!!history.length;
  }
 }catch{}
 try{
  historyModeRaw=localStorage.getItem(historyModeKey);
  if(validHistoryMode(historyModeRaw)){historyMode=historyModeRaw;historyModeLegacy=false;}
  else if(historyModeRaw!==null){historyMode="off";historyModeLegacy=false;}
 }catch{failHistoryPreference();}
 if($("historyMode"))$("historyMode").onchange=e=>chooseHistoryMode(e.target.value);
 if($("clearHistoryBtn"))$("clearHistoryBtn").onclick=clearAllHistory;
 window.addEventListener?.("storage",e=>{
  try{if(e.storageArea&&e.storageArea!==localStorage)return;}catch{failHistoryPreference();renderHistory();return;}
  if(e.key===historyModeKey||e.key===null)syncHistoryMode(e.key===historyModeKey&&e.newValue==="off");
  if(e.key===historyKey||e.key===null){
   try{
    const observedChange=(e.key===historyKey&&e.newValue!==undefined&&e.newValue!==persistedRaw)||(e.key===null&&persistedRaw!==null);
    if(observedChange||localStorage.getItem(historyKey)!==persistedRaw){historyChanged=true;hidePersistedHistory();}
   }catch{hidePersistedHistory();}
  }
  renderHistory();
 });
 $("uiLang").value=lang;setLang();count();
})();
