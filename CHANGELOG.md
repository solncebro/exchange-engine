# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.30.0] - 2026-12-10 — Сообщения о соединении с видом

### ЛОМАЮЩЕЕ ИЗМЕНЕНИЕ (поведение)

- **`onNotify` получает новые вызовы.** Это восстановление после переподключения (`Reconnected after …`, приходит из `@solncebro/websocket-engine` 0.7.0) и открытие пересозданного соединения публичного фьючерсного потока Binance (`[<label>] Recreated connection is open after <N.N> s`). Потребитель, считающий любой вызов `onNotify` проблемой, должен проверять `notice?.kind` (`"lost"` и `"gaveUp"` — проблема, `"restored"` — восстановление). Сигнатура обработчика изменилась обратно совместимо: второй аргумент необязателен. Доказательство: `src/ws/BinanceFuturesPublicStream.ts`, `test/ws/BinanceFuturesPublicStream.test.ts`.

### Добавлено

- **Тип обработчика `NotifyHandler`** (сообщение и необязательный второй аргумент `ConnectionNotice`) во всех объявлениях `onNotify`: `ExchangeArgs` (`src/types/exchange.ts`), `BaseExchangeClient` (`src/exchanges/BaseExchangeClient.ts`), все потоки в `src/ws/*Stream.ts` и их `*.types.ts`. `createNotifyHandler` передаёт оба аргумента. Типы `ConnectionNotice`, `ConnectionNoticeKind` и `NotifyHandler` экспортируются из `src/index.ts`. Доказательство: `src/index.ts`, `test/exchanges/BaseExchangeClient.test.ts`.
- **`BinanceFuturesPublicStream`: пересоздание соединения сообщает вид `lost`** (причина `recreating connection: <причина>`), а когда пересозданное соединение открылось — вид `restored` с тем же `label` и длительностью простоя (`downtimeMs`, `outageStartedAt`). Доказательство: `src/ws/BinanceFuturesPublicStream.ts`, `src/ws/BinanceFuturesPublicStream.types.ts` (поле `recreateStartedAt`), `test/ws/BinanceFuturesPublicStream.test.ts`.

### Зависимости

- `@solncebro/websocket-engine`: нижняя граница поднята с 0.6.1 до 0.7.0 (`peerDependencies` и `devDependencies`: `>=0.7.0 <1.0.0`) — общедоступные типы теперь ссылаются на `NotifyHandler` и `ConnectionNotice` из библиотеки 0.7.0. Выпускать после `@solncebro/websocket-engine` 0.7.0.

## [0.29.0] - 2026-12-05 — Экземпляр `Exchange` под один рынок

### Добавлено

- **Необязательное поле `ExchangeConfig.marketType`: экземпляр `Exchange` под один рынок.** С `marketType: MarketTypeEnum.Futures` создаётся только клиент фьючерсов, со `MarketTypeEnum.Spot` — только спотовый; второй клиент (а с ним его HTTP-клиенты и потоки) не создаётся вовсе. Обращение к `exchange.futures` или `exchange.spot` другого рынка бросает понятную ошибку (`The spot market is not available: this Exchange instance is created for the futures market only (config.marketType)`). Без поля поведение прежнее — создаются оба рынка. Доказательство: `src/types/common.ts:98`, `src/exchanges/Exchange.ts`, `test/exchanges/ExchangeMarketType.test.ts`.
- **Свойство `Exchange.marketType` и метод `Exchange.hasMarket(marketType)`.** Свойство отдаёт объявленный рынок (`undefined` — совмещённый вид), метод отвечает, обслуживает ли экземпляр этот рынок. `exchange.futures` и `exchange.spot` теперь геттеры с тем же типом `ExchangeClient`. Доказательство: `src/exchanges/Exchange.ts`.
- **`getWebSocketConnectionInfoList()` и `close()` работают только по созданным частям** — у экземпляра одного рынка не обращаются к отсутствующему клиенту. Доказательство: `src/exchanges/Exchange.ts`.

### Устарело

- **Создание экземпляра без `marketType` (фьючерсы и спот вместе) устарело** и будет убрано в следующем крупном выпуске. Потребителю нужно задавать `ExchangeConfig.marketType`; обратная совместимость в этом выпуске полная.

## [0.28.1] - 2026-12-01 — Ключ потока заявок не попадает в журнал

### Исправлено

- **Сообщение о подключении потока пользовательских данных Binance Futures больше не содержит ключ потока (`listenKey`).** Раньше при каждом подключении и переподключении в журнал приложения писалась строка `BinanceUserDataStream connected with listenKey: <ключ>`; ключ — это сеансовый ключ закрытого потока заявок и счёта боевого аккаунта, поэтому он попадал в файлы журнала потребителей. Теперь текст сообщения — `BinanceUserDataStream connected`. Программный интерфейс не меняется; потребитель, разбиравший эту строку, не должен полагаться на ключ в ней. Доказательство: `src/ws/BinanceUserDataStream.ts:56`, `test/ws/BinanceUserDataStream.test.ts:69`, `test/ws/BinanceUserDataStream.test.ts:74`.

## [0.28.0] - 2026-11-17 — Тикер одного символа и быстрый путь разбора JSON

### Добавлено

- **`fetchTicker(symbol)` для фьючерсов Binance и Bybit Linear.** Возвращает тот же `Ticker`, что элемент результата `fetchTickers()`, но запросом по одному символу. Binance: `GET /fapi/v1/ticker/24hr?symbol=` отвечает объектом (не массивом), он идёт через тот же `normalizeBinanceTickers`; ответ с другим символом — `ExchangeError` `TICKER_SYMBOL_MISMATCH`. Bybit: `GET /v5/market/tickers?category=linear&symbol=` отвечает списком из одного элемента, он идёт через тот же `normalizeBybitTickers`; пустой список — `ExchangeError` `TICKER_NOT_FOUND`. Лимит запросов — общий слой `get()` HTTP-клиентов, как у `fetchTickers()`. На остальных рынках метод отказывает (`Single ticker is not supported for <рынок> market`); в `ExchangeClient` метод обязателен. Формы ответов сверены живыми запросами 17.11.2026 (BTCUSDT), подставные ответы в тестах взяты из них. Доказательство: `src/types/exchange.ts:246`, `src/exchanges/BaseExchangeClient.ts:119`, `src/exchanges/BinanceFutures.ts`, `src/exchanges/BybitLinear.ts`, `src/http/BinanceBaseHttpClient.ts`, `test/fixtures/binanceRaw.ts`, `test/fixtures/bybitRaw.ts`.
- **`roundToStep(value, step, rounding?)` экспортируется из корня пакета** — та же функция, через которую идут `priceToPrecision` и `amountToPrecision`, без изменения поведения: `step` — строка шага («0.0001»), `rounding` — `StepRounding`. Нужна потребителю, у которого нет клиента биржи под рукой (рабочий поток) и который обязан округлять ровно так же. Доказательство: `src/index.ts`, `src/precision/precision.ts`, `test/precision/roundToStepExport.test.ts`.
- **Необязательный сигнал отмены у записей: `SetLeverageOptions.signal`.** Сработавший сигнал не даёт ещё не ушедшему запросу установки плеча уйти в сеть, а ушедший обрывает на стороне клиента; применила ли биржа полученный запрос — неизвестно, решает вызывающий (trade-engine задаёт им срок `setLeverage`). Записи HTTP-клиента (`post`, `postWithParams`, `put`, `putWithParams`, `delete`) принимают `signal` последним аргументом; обрыв по просьбе вызывающего пишется предупреждением, а не ошибкой биржи. Без сигнала поведение прежнее. Доказательство: `src/types/exchange.ts`, `src/http/BaseHttpClient.ts`, `test/http/BaseHttpClient.test.ts`.
- **Необязательный инструмент у чтения открытых условных заявок: `fetchOpenConditionalOrders(settleCoin, symbol?)`.** Binance (фьючерсы и спот), Bybit и OKX передают инструмент бирже и отдают заявки только по нему; без инструмента поведение прежнее — весь счёт (по расчётной монете там, где она участвует в отборе). Проверено на демо-счёте Binance: биржа отбирает условные заявки по инструменту; вес запроса по одному инструменту 1 против 40 у чтения всего счёта. Доказательство: `src/types/exchange.ts:283`, `src/exchanges/BinanceFutures.ts:458`, `src/exchanges/BinanceBaseClient.ts:257`, `src/exchanges/BybitBaseClient.ts:428`, `src/exchanges/OkxBaseClient.ts:1736`.
- **Поля `Order.acceptedAmount` и `Order.acceptedStatus`** — принятый биржей объём и состояние заявки из её ответа на постановку (Binance: одиночная и пакетная постановка, фьючерсы и спот; значения берутся из `origQty` и `status` ответа). Закрывающую заявку больше позиции Binance урезает уже в этом ответе, условный стоп — нет. У прочитанной заявки (`getOrder`, списки) полей нет; Bybit и OKX на постановку отвечают одним номером, поэтому у них полей тоже нет, а `amount` лишь повторяет запрос. Функция `markBinancePlacementAnswer` в `binanceNormalizer.ts`.
- **Тип `CancelOrderResult` экспортируется** вместе с остальными типами `types/exchange.ts`.

### ЛОМАЮЩЕЕ ИЗМЕНЕНИЕ

- **`cancelOrder(symbol, orderId)` возвращает `CancelOrderResult`, а не `Order`.** Новый тип `{ orderId: string; isCancelled: true; filledAmount: number | null }` — исход самой отмены, без перечитывания заявки после неё. Затронуты Bybit (обе категории), условная заявка Binance (служба алгоритмических заявок) и OKX (обычная и условная): раньше после подтверждённой отмены заявка читалась ещё раз, теперь этого запроса нет. Отказ, в том числе «заявки уже нет» (Binance −2011, Bybit 110001), по-прежнему бросается ошибкой с кодом биржи, поэтому вернувшийся исход всегда значит «снята». `filledAmount` — исполненный до снятия объём, когда биржа отдаёт его в ответе на отмену (обычная заявка Binance); `null` — неизвестно (условная заявка Binance, Bybit, OKX отвечают номером или «успехом»). Потребителям, которые читали из результата поля `Order` (`status`, `side`, `amount` и т.п.), нужно перейти на `orderId`/`isCancelled`/`filledAmount` или перечитать заявку через `getOrder`. Сигнатура в `ExchangeClient`, `BaseExchangeClient`, `BinanceBaseClient`, `BinanceFutures`, `BybitBaseClient`, `BybitLinear`, `OkxBaseClient`.

### Изменено

- **Быстрый путь в `parseJsonPreservingLargeIntegers`.** Если в тексте нет 16 и более цифр подряд (наименьшее небезопасное целое 9007199254740992 имеет 16 цифр), возвращается обычный `JSON.parse(text)`; иначе прежний разбор с сохранением больших целых строками. Результат тот же, разбор быстрее для обычных ответов. Доказательство: `src/utils/parseJsonPreservingLargeIntegers.ts`, `test/utils/parseJsonPreservingLargeIntegers.test.ts`.
- **Bybit, плечо читается из списка позиций монеты.** `fetchPositionLeverage(symbol)` теперь работает и у `BybitLinear`: один запрос `/v5/position/list` по символу; плечо возвращается, только когда у всех ячеек символа оно одно и положительное, иначе (пустой список, пустая строка при портфельной марже, разное плечо ячеек) — `null`. Сведения о счёте не читаются; отказ чтения бросается ошибкой, как у Binance. Нормализатор `normalizeBybitPositionLeverage`. Прежде у Bybit метод всегда возвращал `null` без запроса.
- **Bybit, список обычных заявок — только обычные.** `fetchOpenOrders` передаёт `orderFilter=Order`: без фильтра биржа отдавала в этом списке и условные заявки, тогда как у Binance и OKX список обычных заявок содержит только обычные; условные читает `fetchOpenConditionalOrders`.
- **Bybit, листания останавливаются на странице короче заказанной.** Биржа отдаёт непустой курсор и на последней странице, поэтому конец определялся лишним запросом за пустой страницей. Теперь страница короче заказанного размера — последняя (открытые заявки, позиции, исполнения заявки, список инструментов и прочие листания с заказанным размером страницы); без заказанного размера конец виден только по курсору. Исключение — листание ступеней риска, там прежнее правило. Потолки страниц вмещают на одну запись больше: открытые заявки до 1999, позиции до 3999. Общая функция `resolveNextBybitPageCursor`; константа `BYBIT_INSTRUMENTS_PAGE_LIMIT` (1000) для листания инструментов.

## [0.27.0] - 2026-11-07 — Новые чтения счёта, добавление изолированной маржи и направленное плечо

### Добавлено

- **Четыре новых метода в `ExchangeClient`.** `fetchPositionLeverage(symbol)` читает настроенное плечо (по умолчанию `null`, работает у Binance Futures); `addIsolatedPositionMargin(args)` увеличивает изолированную маржу (по умолчанию отказ, работает у Binance Futures и Bybit Linear; у Bybit — запросом `/v5/position/add-margin` с номером ячейки позиции по стороне); `fetchAccountTrades(symbol, options)` отдаёт исполнения счёта за окно (только Binance Futures, остальные отказывают); `fetchOrderExecutionSummary(args)` отдаёт сводку исполнений заявки (Binance Futures и Bybit Linear, остальные отказывают). Доказательство: `src/types/exchange.ts:254`, `src/types/exchange.ts:266`, `src/types/exchange.ts:297`, `src/types/exchange.ts:298`, `src/exchanges/BaseExchangeClient.ts:389`, `src/exchanges/BaseExchangeClient.ts:413`, `src/exchanges/BaseExchangeClient.ts:520`, `src/exchanges/BaseExchangeClient.ts:524`, `src/exchanges/BinanceFutures.ts:590`, `src/exchanges/BinanceFutures.ts:734`, `src/exchanges/BinanceFutures.ts:1105`, `src/exchanges/BinanceFutures.ts:1157`, `src/exchanges/BybitLinear.ts:233`, `src/exchanges/BybitLinear.ts:435`, `src/http/BybitHttpClient.ts:442`.
- **Новые типы.** `AddIsolatedPositionMarginArgs`, `FetchFundingRateHistoryArgs` (поле `shouldIncludeMarkPrices`), `SetLeverageOptions` (поле `direction`), `FetchOrderExecutionSummaryArgs`, `AccountTrade`, `OrderExecution`, `OrderExecutionSummary`. Доказательство: `src/types/exchange.ts:54`, `src/types/exchange.ts:100`, `src/types/exchange.ts:378`, `src/types/exchange.ts:382`, `src/types/common.ts:542`, `src/types/common.ts:552`, `src/types/common.ts:563`.
- **Bybit, добавление изолированной маржи — сверено с живым демо-счётом.** Запрос `/v5/position/add-margin` шлёт `category`, `symbol`, сумму строкой и номер ячейки по стороне (`Both` → 0, `Long` → 1, `Short` → 2; по документации Bybit номер обязателен в двустороннем режиме). Сумма только положительная: уменьшение маржи (отрицательная сумма у Bybit) библиотека не предлагает, как и у Binance. Живой демо-счёт 05.11.2026, ETHUSDT 0.01 в изолированной марже: ответ — запись позиции с `"positionIM":"12.98844002"` (было 11.98844002); сумма с пятью знаками после точки — отказ `10001` «params error: margin only supports 4 decimal places»; ячейка 1 в одностороннем режиме — отказ `10001` «position idx(1) not match position mode(0) in symbol(6)». Оба отказа доходят до вызывающего `ExchangeError` с кодом; сумму с пятью знаками библиотека не отправляет (см. следующий пункт). Двусторонний режим живьём не проверялся. Доказательство: `src/exchanges/BybitLinear.ts:435`, `test/exchanges/BybitLinear.test.ts:761`, `test/exchanges/BybitLinear.test.ts:786`.
- **Сумма добавляемой изолированной маржи усекается по десятичной записи и уходит десятичной строкой.** Bybit — до 4 знаков после точки (документация `/v5/position/add-margin`: «Support up to 4 decimal», живой отказ пятому знаку — выше), Binance — до 8 знаков; запись без показательной формы. Усечение, потому что добавить больше запрошенного нельзя. Усекается кратчайшая десятичная запись числа (`String(amount)`): лишние знаки отбрасываются строкой, без деления на шаг и умножения обратно в плавающей точке — такое деление портило большие суммы (`874544608.19717` у Bybit уходило бы как `874544608.1971701`, `1e15` — как `999999999999999.9`). Примеры: `12.3 * 0.1` и `1.23` → `1.23`, `0.1 + 0.2` и `0.3` → `0.3`, `874544608.19717` → `874544608.1971` у Bybit и `874544608.19717` у Binance, `1e15` → `1000000000000000`, `1e-7` у Binance → `0.0000001`. Сумма, ставшая после усечения нулём (у Bybit, например, `0.00005` или `1e-7`), — отказ до запроса, как и нулевая; число от `1e21`, у которого десятичной записи нет, — отказ до запроса. Усечение — новая `truncateToDecimalString` в `src/utils/decimalString.ts`; число знаков — внутренние константы `BYBIT_POSITION_MARGIN_DECIMAL_PLACES` (4) и `BINANCE_POSITION_MARGIN_DECIMAL_PLACES` (8). `BinanceFuturesHttpClient.addIsolatedPositionMargin` принимает сумму строкой (`AddBinanceIsolatedPositionMarginArgs`). Доказательство: `src/utils/decimalString.ts:122`, `src/exchanges/BaseExchangeClient.ts:417`, `src/exchanges/BybitLinear.ts:436`, `src/exchanges/BinanceFutures.ts:735`, `test/utils/decimalString.test.ts:137`, `test/exchanges/BybitLinear.test.ts:808`, `test/exchanges/BybitLinear.test.ts:818`, `test/exchanges/BybitLinear.test.ts:826`, `test/exchanges/BinanceFutures.test.ts:113`, `test/exchanges/BinanceFutures.test.ts:122`, `test/exchanges/BinanceFutures.test.ts:130`.
- **Новые необязательные поля.** `Position.openedAtMs`, `Position.updatedAtMs`, `Order.positionSide`, `Income.positionSide`, `ClosedPnl.positionSide`, `ClosedPnl.isTradingFeeComplete`. Константа `BYBIT_MARK_PRICE_KLINE_READ_INTERVAL_MS` (60 мс). Доказательство: `src/types/common.ts:286`, `src/types/common.ts:287`, `src/types/common.ts:320`, `src/types/common.ts:575`, `src/types/common.ts:613`, `src/types/common.ts:614`, `src/constants/bybit.ts:82`.
  - `Position.openedAtMs` объявлено в типе, но не заполняется ни одной биржей (Binance, Bybit, OKX): оно всегда остаётся пустым. Тесты фиксируют это. Доказательство: `src/types/common.ts:286`, `test/normalizers/accountTradeFunding.test.ts:24`, `test/normalizers/accountTradeFunding.test.ts:28`.
  - `Position.updatedAtMs` заполняют Binance и Bybit; OKX его не заполняет (`normalizeOkxPosition` не возвращает ни `updatedAtMs`, ни `openedAtMs`). Доказательство: `src/normalizers/binanceNormalizer.ts:743`, `src/normalizers/bybitNormalizer.ts:645`.
  - `Order.positionSide` — новое поле типа `Order` (в 0.26.1 его в `Order` не было). В сыром ответе Binance поле `positionSide` приходило и раньше, но в `Order` не попадало. Заполняют Binance (обычные и условные заявки) и Bybit (по `positionIdx` в ответе и по явно переданному `positionSide` при постановке). Доказательство: `src/types/common.ts:320`, `src/normalizers/binanceNormalizer.ts:775`, `src/normalizers/binanceNormalizer.ts:845`, `src/normalizers/bybitNormalizer.ts:702`, `src/normalizers/bybitNormalizer.ts:725`.

### Изменено

- **Сигнатуры получили необязательные параметры (прежние вызовы работают как раньше):** `fetchFundingRateHistory(symbol, options?: FetchFundingRateHistoryArgs)`, `setLeverage(leverage, symbol, options?: SetLeverageOptions)`. Доказательство: `src/exchanges/BaseExchangeClient.ts:381`, `src/exchanges/BaseExchangeClient.ts:431`.
- **Bybit, история ставок фандинга:** с `shouldIncludeMarkPrices: true` для каждой записи делается дополнительный открытый запрос цены маркировки с паузой между чтениями. Без признака дополнительных запросов нет. Доказательство: `src/exchanges/BybitLinear.ts:256`, `src/exchanges/BybitLinear.ts:261`.
- **Bybit, чтение позиций — режим маржи из сведений о счёте, при их отказе — из последних прочитанных, без них — «неизвестно».** `fetchPosition`, `fetchPositionSnapshot`, `fetchPositionList` и `fetchAllPositions` вместе со списком позиций параллельно читают `/v5/account/info`: из него берётся режим маржи позиции (см. «Исправлено»); плечо — из поля `leverage` самой записи `/v5/position/list`. Клиент запоминает последние успешно прочитанные сведения о счёте — при каждом чтении позиций, установке плеча с направлением и `setMarginMode`, а после успешного переключения через `setMarginMode` — с записанным режимом; ответ, отправленный раньше переключения и пришедший позже, запомненное не затирает. Если `/v5/account/info` отказал (отказ в правах `10005`, превышение частоты `10006`, ответ шлюза без кода, сбой сервера, сеть), режим берётся из запомненного, в журнал — предупреждение с причиной и давностью. Это значение счёта, прочитанное раньше, а не подстановка; смену режима в обход библиотеки после последнего успешного чтения оно не знает. Запомненного нет (первое чтение клиента) — позиции всё равно читаются, с режимом маржи `null` (неизвестно) и одним предупреждением в журнал; исключения нет, следующее удачное чтение даёт настоящий режим; запасного пути через `tradeMode` нет: у единого счёта это поле устарело и всегда 0. Отказ `/v5/position/list` — отказ чтения. `setMarginMode` и установка плеча с направлением запомненным не пользуются: отказ сведений о счёте — отказ записи. Отказ `/v5/account/info` живьём не вызывался — поведение проверено тестами.
- **Bybit, установка плеча с `direction`:** метод читает режим маржи и позиции и отклоняет запрос до записи (`ExchangeError`), если данных недостаточно: режим не определён (`resolveBybitMarginMode` дал `null`: неизвестный или отсутствующий режим единого счёта; у классического счёта ячейки символа расходятся по `tradeMode`, их нет или `tradeMode` не 0 и не 1) — `MARGIN_MODE_UNKNOWN`; этот код выдают только два пути записи — установка плеча с направлением и `setMarginMode`, а чтения позиций в таком случае отдают режим `null` без отказа (см. «Исправлено»); неполная пара ячеек при изолированной марже — `LEVERAGE_POSITION_MODE_UNKNOWN`, нечитаемое плечо встречной стороны — `LEVERAGE_OPPOSITE_SIDE_UNKNOWN`. На счёте в портфельной марже — отдельный отказ `LEVERAGE_PORTFOLIO_MARGIN_UNSUPPORTED`: по документации Bybit плечо позиции там отдаётся пустой строкой, «which means leverage rules are invalid» (https://bybit-exchange.github.io/docs/v5/position), поэтому раздельное плечо сторон не ставится. Установка плеча без `direction` не меняется. Binance и OKX параметр принимают и поведение не меняют. Доказательство: `src/exchanges/BybitLinear.ts:500`, `src/exchanges/BybitLinear.ts:539`, `src/exchanges/BybitLinear.ts:559`, `src/exchanges/BybitLinear.ts:566`, `src/exchanges/BinanceFutures.ts:740`, `src/exchanges/OkxSwap.ts:259`, `test/exchanges/BybitLinear.test.ts:1205`, `test/exchanges/BybitLinear.test.ts:1226`, `test/exchanges/BybitLinear.test.ts:1250`, `test/exchanges/BybitLinear.test.ts:1280`.
- **Bybit, `setMarginMode` — режим по символу, отказ при неопределённом режиме и на портфельной марже.** Метод читает `/v5/account/info` и позиции символа параллельно и решает, нужно ли писать, по символу функцией `resolveBybitMarginMode` (ею же пользуется установка плеча с направлением; чтения позиций решают по каждой ячейке своей функцией `resolveBybitPositionMarginMode`, см. «Исправлено»): у классического счёта (`unifiedMarginStatus` 1) — по `tradeMode` ячеек символа, если у всех ячеек он одинаковый 0 или 1 (раньше смотрелся режим счёта и признак классического счёта не проверялся), у единого — по режиму счёта. `PORTFOLIO_MARGIN` — общая маржа, поэтому запрос `Cross` на таком счёте ничего не пишет (раньше переключал весь счёт в `REGULAR_MARGIN`). Запрос `Isolated` на таком счёте — отказ `ExchangeError` с кодом `PORTFOLIO_MARGIN_SWITCH_REFUSED` до записи: перевод выводит из портфельной маржи весь счёт, а вернуть её библиотека не умеет — переводить вручную (раньше переключал). Режим не определён (единый счёт с неизвестным или отсутствующим режимом; классический счёт, у которого ячейки символа расходятся по `tradeMode`, их нет или `tradeMode` не 0 и не 1) — отказ `MARGIN_MODE_UNKNOWN` до записи (раньше записывал).
- **Bybit, общий обход курсора строже.** Открытые заявки, все позиции и исполнения заявки читаются одним обходом `fetchAllCursorPages`. Страница без списка — и первая, и следующая после полной — теперь отказ с понятным текстом, а не пустой или неполный ответ (в 0.26.1 чтение открытых заявок в этом случае падало ошибкой обращения к полю). Курсор, уже выданный раньше, — отказ: запоминаются все виденные курсоры, поэтому ловится и круг `A → B → A` (в 0.26.1 — только повтор подряд, а круг доходил до потолка страниц с неверным текстом). Исполнения заявки (`fetchOrderExecutionSummary`) переведены со своей копии листания на этот обход (`BybitHttpClient.fetchAllOrderExecutionList`); признак конца тот же — пустая страница или пустой курсор (документация `/v5/execution/list` о последней странице ничего не говорит), пауза 60 мс сохранена и между семидневными окнами. Доказательство: `src/http/BybitHttpClient.ts:336`, `src/http/BybitHttpClient.ts:349`, `src/http/BybitHttpClient.ts:360`, `src/http/BybitHttpClient.ts:384`, `src/exchanges/BybitLinear.ts:233`, `test/http/BybitHttpClient.test.ts:430`, `test/http/BybitHttpClient.test.ts:442`, `test/http/BybitHttpClient.test.ts:450`, `test/http/BybitHttpClient.test.ts:457`, `test/exchanges/BybitLinear.test.ts:85`, `test/exchanges/BybitLinear.test.ts:99`, `test/exchanges/BybitLinear.test.ts:111`.
- **Binance, чтение позиций — плечо и режим из настройки символа, без неё — «неизвестно».** `fetchPosition`, `fetchPositionSnapshot`, `fetchPositionList` и `fetchAllPositions` вместе с `/fapi/v3/positionRisk` параллельно читают `/fapi/v1/symbolConfig` (у `fetchAllPositions` — без символа, по всем символам; живой ответ демо-счёта 05.11.2026 без символа — 744 записи, все 743 инструмента контрактов среди них). Вес запроса по документации Binance — 5, как и у `/fapi/v3/positionRisk` (описание метода в официальном `binance-connector-python`: «Weight(IP): 5»). Плечо и режим маржи позиции берутся из настройки (v3 их не присылает). Второго источника нет: `/fapi/v2/positionRisk` не используется ни на одном пути — он устарел по извещению Binance от 06.08.2024, где третья версия объявлена его заменой, а поля плеча и режима переехали в настройку символа. Если настройка отказала (после штатных повторов HTTP-слоя) или символа позиции в ней нет, позиция всё равно возвращается — с `leverage` 0 и `marginMode` `null` (неизвестно); в журнал — одно предупреждение на вызов со списком таких символов; исключения нет, следующее удачное чтение даёт настоящие значения. Отказ самого `/fapi/v3/positionRisk` — отказ чтения. Режим по `isolatedWallet` не подставляется. `BinanceFuturesHttpClient.fetchSymbolConfig` принимает символ необязательным; внутренний разборщик `normalizeBinancePosition` получает плечо и режим вторым параметром (`BinancePositionSettings` или `null`). **Ломающая правка типа для TypeScript:** `Position.marginMode` теперь `MarginModeEnum | null` (в 0.26.1 — `MarginModeEnum`); код, который передаёт это поле туда, где ждут `MarginModeEnum` (например, в `setMarginMode`), при строгой проверке `null` перестанет собираться и должен сам решить, что делать с «неизвестно». `null` бывает в таких случаях. Binance: `/fapi/v1/symbolConfig` отказал; в его ответе нет символа позиции; запись символа есть, но плечо в ней не положительное число или `marginType` не `ISOLATED`, `CROSSED` или `CROSS` (без учёта регистра) — во всех трёх случаях и плечо 0. Bybit: сведений о счёте нет (отказ `/v5/account/info`, а запомненных сведений ещё нет); режим единого счёта не `ISOLATED_MARGIN`, `REGULAR_MARGIN` или `PORTFOLIO_MARGIN` или отсутствует (в том числе в запомненных сведениях); у классического счёта `tradeMode` ячейки не 0 и не 1 — плечо Bybit при этом берётся из записи позиции как обычно. OKX: `null` не бывает, режим берётся из `mgnMode` позиции. Ответ `/fapi/v1/leverage` описан типом `BinanceSetLeverageResponseRaw`. Отказ настройки живьём не вызывался — поведение проверено тестами.
- **Binance, итоги закрытых позиций пересчитаны:** комиссия входа учитывается отдельно по символу, режиму, стороне позиции и направлению; добавлен признак `isTradingFeeComplete` (какие комиссии считаются известными — в «Исправлено»). Доказательство: `src/normalizers/binanceNormalizer.ts:1172`, `src/normalizers/binanceNormalizer.ts:1189`.
- **Binance, листание истории исполнений счёта проверяет продвижение.** Если очередная полная страница `/fapi/v1/userTrades` не сдвигает номер исполнения вперёд (у записей нет пригодных номеров или биржа повторила страницу), чтение отказывает ошибкой `Binance account trade history pagination did not advance` (в 0.26.1 при записях без пригодного номера чтение молча отдавало собранное, а повтор страницы не проверялся). Это касается `fetchClosedPnl`, `fetchAccountTrades` и `fetchOrderExecutionSummary`. Доказательство: `src/exchanges/BinanceFutures.ts:1237`, `test/exchanges/BinanceFutures.test.ts:1660`, `test/exchanges/BinanceFutures.test.ts:1667`.

### Исправлено

- **Округление к ближайшему шагу на точной половине шага.** Деление значения на шаг даёт ошибку в последнем знаке, поэтому настоящая половина шага (например, 7164.5) могла получиться как 7164.499999999999 и округлиться вниз. Теперь значение, лежащее на половине шага в пределах допуска погрешности, округляется вверх. Примеры: значение 0.071645 при шаге 0.00001 раньше давало 0.07164, теперь 0.07165; значение 98765432.14999999 при шаге 0.1 раньше давало 98765432.1, теперь 98765432.2. Режимы `up` и `down` не затронуты. Поведение на пограничных значениях изменилось: потребители могут увидеть разницу в одну ступень сетки. Доказательство: `src/precision/precision.ts:49`, `test/precision/precision.test.ts:195`.
- **Binance, комиссия в итогах закрытых позиций — только известная.** В 0.26.1 комиссии исполнений складывались в итог без учёта актива: комиссия в BNB вычиталась как доллары. Теперь вычитается только комиссия в долларовых активах `USDT`, `USDC` и `BNFCR` (`BINANCE_USD_COMMISSION_ASSET_LIST`); иной актив (например `BNB`) не вычитается, и итог помечается `isTradingFeeComplete = false`. `BNFCR` — кредитный актив счетов ЕЭЗ в режиме Binance Futures Credits: по справке Binance в этом режиме «all USDT or USDC contracts' PNL, margin and fees will be displayed as Credits labeled "BNFCR"» (https://www.binance.com/en/support/faq/detail/0e857c392a2d47cebde0af762d9255ae), поэтому итог и комиссия такого счёта приходят в одной единице. Правило «только USDT» обнулило бы комиссию такого счёта и пометило бы каждый его итог неполным. Что исполнения `/fapi/v1/userTrades` такого счёта несут `"commissionAsset":"BNFCR"`, живьём не проверено (демо-счёт библиотеки не в этом режиме); `USDC` живьём тоже не проверялся. Доказательство: `src/normalizers/binanceNormalizer.ts:1169`, `src/constants/binance.ts:97`, `test/normalizers/binanceClosedPnl.test.ts:115`, `test/normalizers/binanceClosedPnl.test.ts:127`.
- **Bybit, итоги закрытых позиций при нечитаемой комиссии.** Нечитаемая комиссия больше не превращает итог в нечисловое значение: она не вычитается, а `isTradingFeeComplete` становится `false`. Доказательство: `src/normalizers/bybitNormalizer.ts:1178`, `src/normalizers/bybitNormalizer.ts:1183`, `test/normalizers/exchangeOrderDirection.test.ts:73`, `test/normalizers/exchangeOrderDirection.test.ts:80`.
- **Binance, режим маржи и плечо открытой позиции.** Открытая позиция читается через `/fapi/v3/positionRisk`, а в его ответе нет ни `marginType`, ни `leverage`, поэтому `Position.marginMode` у открытой позиции Binance всегда был `cross`, а `Position.leverage` — 0. Это старая ошибка, не регресс 0.27.0: `/fapi/v3/positionRisk` используется с 0.6.0, и в 0.26.1 плечо так же бралось из отсутствующего поля. Теперь режим маржи и плечо берутся из `/fapi/v1/symbolConfig` по символу (живые значения `marginType`: `ISOLATED`, `CROSSED`; `leverage` числом); `/fapi/v2/positionRisk` не используется (устарел по извещению Binance от 06.08.2024: третья версия объявлена его заменой, поля плеча и режима переехали в настройку символа). При отказе настройки или без символа в ней позиция читается с `leverage` 0 и `marginMode` `null` — это явное «неизвестно» с одним предупреждением в журнале, а не подставленное «общая» (см. «Изменено»); подстановки режима по `isolatedWallet` больше нет. Живые ответы демо-счёта 05.11.2026 по открытой ETHUSDT 0.01: в общей марже `"isolatedWallet":"0"`, в изолированной `"isolatedWallet":"12.02212748"`, полей `marginType` и `leverage` нет ни в одном; `/fapi/v1/symbolConfig` по ETHUSDT — `"marginType":"ISOLATED"`, `"leverage":2`. Тот же источник закрывает пустую ячейку с висящей заявкой: v3 отдаёт её с `"isolatedWallet":"0"` и в изолированной марже, и раньше она читалась общей.
- **Bybit, отметка времени тикеров и цены маркировки.** `Ticker.timestamp` из `fetchTickers` и `MarkPrice.timestamp` из `fetchMarkPrice` брались из поля `time` записи списка, а его там нет — оно есть у ответа целиком, поэтому отметкой всегда было местное время машины (так было и до 0.27.0). Живой ответ `api-demo.bybit.com` 05.11.2026: ни у одной из 934 записей контрактов и 522 записей спота поля `time` нет, у ответа `"time":1793883954764`. Теперь отметка — `time` ответа; поток тикеров берёт `ts` кадра (у `data` кадра `tickers.{symbol}` времени тоже нет, у кадра `"ts":1793883952833`); местное время — только если биржа не прислала ни того, ни другого. Доказательство: `src/normalizers/bybitNormalizer.ts:473`, `src/normalizers/bybitNormalizer.ts:1074`, `src/exchanges/BybitBaseClient.ts:177`, `src/exchanges/BybitLinear.ts:646`, `src/ws/BybitPublicStream.ts:941`, `test/normalizers/bybitNormalizer.test.ts:375`, `test/exchanges/BybitLinear.test.ts:743`, `test/exchanges/BybitLinear.test.ts:1828`.
- **Bybit, режим маржи позиции.** Режим брался из поля `tradeMode` ответа `/v5/position/list`, которое документация Bybit называет устаревшим: «Deprecated, always 0, check Get Account Info to know the margin mode» (https://bybit-exchange.github.io/docs/v5/position). Поэтому на изолированном едином счёте любая позиция читалась общей: живой демо-счёт 05.11.2026 — `/v5/account/info` отдаёт `"marginMode":"ISOLATED_MARGIN"`, позиция BTCUSDT — `"tradeMode":0`. Теперь режим позиции берётся из сведений о счёте: сначала признак классического счёта (`unifiedMarginStatus` 1) — у него режим берётся из `tradeMode` (у классического счёта поле действительное); у остальных счетов — по режиму счёта: `ISOLATED_MARGIN` — изолированная, `REGULAR_MARGIN` и `PORTFOLIO_MARGIN` — общая. Пути чтения решают по каждой ячейке (`resolveBybitPositionMarginMode`): иной или отсутствующий режим единого счёта и отсутствие сведений о счёте дают `marginMode` `null` (неизвестно) с предупреждением в журнал; `tradeMode` классического счёта не 0 и не 1 тоже даёт `null`, но без предупреждения в журнал. Ни в одном из этих случаев нет исключения и нет молчаливого «общая» по `tradeMode`. Пути записи — установка плеча с направлением и `setMarginMode` — решают по символу (`resolveBybitMarginMode`) и при неопределённом режиме отказывают `ExchangeError` с кодом `MARGIN_MODE_UNKNOWN` до записи; `setMarginMode` раньше в этом случае писал вслепую. Портфельная маржа общая по документации Bybit: «In cross margin and portifolio margin modes, margin is shared among all trades» (https://bybit-exchange.github.io/docs/v5/acct-mode); плечо с направлением на портфельной марже отказывает отдельным кодом (см. «Изменено»). Значения режима счёта — только из документации (`ISOLATED_MARGIN`, `REGULAR_MARGIN`, `PORTFOLIO_MARGIN`, https://bybit-exchange.github.io/docs/v5/account/account-info).
- **Bybit, плечо позиции при портфельной марже.** Bybit отдаёт его пустой строкой («for portfolio margin mode, this field returns "", which means leverage rules are invalid», https://bybit-exchange.github.io/docs/v5/position), и `Position.leverage` было нечислом (так было и в 0.26.1). Теперь нечитаемое плечо — 0. Это не настоящее плечо: при портфельной марже биржа плечо позиции не отдаёт, и 0 означает «биржа не сообщила». Живьём не проверялось: портфельной маржи на демо-счёте нет. Доказательство: `src/normalizers/bybitNormalizer.ts:649`, `test/normalizers/bybitNormalizer.test.ts:664`, `test/exchanges/BybitLinear.test.ts:1205`.
- **Bybit, `fetchAllPositions` терял позиции сверх 20.** Список читался одним запросом без размера страницы, а по документации Bybit страница по умолчанию — 20 («Limit for data size per page. [1, 200]. Default: 20», https://bybit-exchange.github.io/docs/v5/position): счёт с 21 и более позициями получал неполный список (так было и в 0.26.1). Теперь страница — 200 позиций, листание по `nextPageCursor` до пустой страницы, как у открытых заявок (общий обход курсора `fetchAllCursorPages`, новый `BybitHttpClient.fetchAllPositionList`, потолок 20 страниц, пауза 60 мс между страницами; страница без списка, повтор любого уже выданного курсора или потолок — отказ, а не неполный список). Последняя заполненная страница тоже отдаёт курсор, поэтому 20 страниц по 200 вмещают 19 полных — 3800 позиций; на 3801-й позиции — отказ «reached the page count limit (20)». Живой ответ демо-счёта 05.11.2026 с одной позицией: при `limit=200` курсор непустой (`"nextPageCursor":"BTCUSDT%2C1793865600065%2C0"`), следующая страница — `"nextPageCursor":"","list":[]`; поэтому конец — по пустой странице, и даже короткий список стоит двух запросов списка. Чтения по одному символу не листаются. Доказательство: `src/constants/bybit.ts:157`, `src/http/BybitHttpClient.ts:336`, `src/http/BybitHttpClient.ts:421`, `src/exchanges/BybitLinear.ts:391`, `test/http/BybitHttpClient.test.ts:469`, `test/exchanges/BybitLinear.test.ts:660`, `test/exchanges/BybitLinear.test.ts:690`, `test/exchanges/BybitLinear.test.ts:706`.

### Известные ограничения

- **Bybit, классический счёт.** Документация Bybit не показывает ответ `/v5/account/info` классического счёта и называет такой счёт недоступным («classic account (now unavailable)», https://bybit-exchange.github.io/docs/v5/acct-mode), поэтому правило проверяет признак классического счёта раньше режима счёта, а тестовые образцы классического счёта построены без живого ответа. Если режим классического счёта по `tradeMode` определён и отличается от запрошенного, `setMarginMode` пишет тот же запрос режима всего счёта, что и в 0.26.1 (`/v5/account/set-margin-mode`); принимает ли его классический счёт, не проверено. Если ячейки символа расходятся по `tradeMode` или их нет, `setMarginMode` отказывает `MARGIN_MODE_UNKNOWN` до записи. Живьём проверены только единый счёт в `ISOLATED_MARGIN` (демо-счёт) и отказы до записи на тестах; портфельная маржа живьём не проверялась.

### Для реализующих интерфейс ExchangeClient

Тем, кто сам реализует интерфейс `ExchangeClient` (классы с `implements`, заглушки в тестах), нужно добавить четыре новых метода: `fetchPositionLeverage`, `addIsolatedPositionMargin`, `fetchAccountTrades`, `fetchOrderExecutionSummary`. Клиенты библиотеки наследуют их из `BaseExchangeClient`: там `fetchPositionLeverage` отвечает `null`, остальные три отказывают. Новые необязательные параметры `fetchFundingRateHistory` и `setLeverage` прежние реализации не ломают: реализация, которая их не принимает, просто не поддерживает новые возможности. `Position.marginMode` теперь `MarginModeEnum | null`: если биржа режим маржи не сообщила, реализация обязана вернуть `null`, а не подставлять режим по умолчанию. Новые необязательные поля (`Position.openedAtMs`, `Position.updatedAtMs`, `Order.positionSide`, `Income.positionSide`, `ClosedPnl.positionSide`, `ClosedPnl.isTradingFeeComplete`) заполнять не обязательно; отсутствие `isTradingFeeComplete` не означает, что комиссия полная.

### Документация

- Справочные файлы перенесены из `.claude/rules/` в `docs/rules/`; `CLAUDE.md` стал указателем: таблица со ссылками на все файлы `docs/rules/` и `docs/api-reference.md`, сами файлы в контекст не подгружаются. `AGENTS.md` удалён. Из `CLAUDE.md` убран повтор строки `yarn lint` вне блока команд.
- `docs/api-reference.md` дополнен описаниями `addIsolatedPositionMargin`, `fetchOrderExecutionSummary` и новых типов, строками матрицы поддержки, правилом режима маржи и плеча при чтении позиций и правилом полноты комиссии Binance.
- `docs/rules/constants-and-urls.md` дополнен строкой `BINANCE_USD_COMMISSION_ASSET_LIST`.
- `docs/api-reference.md`, `docs/rules/exchange-layer-binance.md`, `docs/rules/exchange-layer-bybit.md`, `docs/rules/normalizers-and-types-binance-bybit.md`, `docs/rules/normalizers-and-types.md`, `docs/rules/http-layer-binance.md`, `docs/rules/constants-and-urls.md` и `README.md` описывают «неизвестно» на путях чтения позиций: у Binance второго источника плеча и режима нет (`/fapi/v2/positionRisk` не используется), без настройки символа — `leverage` 0 и `marginMode` `null` с одним предупреждением; у Bybit — запомненный режим счёта, а без него или при неизвестном режиме единого счёта — `marginMode` `null` с предупреждением, отказ только на путях записи; про портфельную маржу Bybit сказано прямо: плечо позиции биржа не отдаёт, `Position.leverage` 0 означает «не сообщено».
- `README.md`: блок последнего выпуска описывает 0.27.0, предыдущий выпуск — 0.26.1.

## [0.26.1] - 2026-10-10 — Точные номера заявок и публичное чтение OKX

### Исправлено

- **Большие целые номера сохраняются без округления.** Общий разбор ответов HTTP и сообщений WebSocket сохраняет целые числа вне безопасного диапазона JavaScript точными десятичными строками. Обычные числа, дробные значения и исходные строки сохраняют прежний вид. У HTTP пустые и неразбираемые ответы возвращаются как прежде; тела ошибок используют тот же разбор. Доказательство: `src/utils/parseJsonPreservingLargeIntegers.ts:5`, `src/http/BaseHttpClient.ts:129`, `src/ws/parseWebSocketMessage.ts:4`.
- **Binance распознаёт точные строковые номера обычных и условных заявок.** Номера заявок, сделок и начислений допускают строковый вид во внутренних типах; единый договор по-прежнему возвращает номера строками. Проверки покрывают несколько разных номеров, которые при преобразовании в обычное число совпали бы. Доказательство: `src/normalizers/binanceNormalizer.ts:278`, `src/normalizers/binanceNormalizer.ts:734`, `test/http/BaseHttpClient.test.ts:136`.
- **История исполнений Binance сохраняет точность больших номеров.** Удаление повторов на границах страниц, выбор следующей страницы и сортировка исполнений с одинаковым временем больше не округляют номера через обычную числовую арифметику. Доказательство: `src/exchanges/BinanceFutures.ts:1078`, `src/exchanges/BinanceFutures.ts:1097`, `src/normalizers/binanceNormalizer.ts:1054`, `test/exchanges/BinanceFutures.test.ts:1378`.
- **OKX допускает публичное чтение без реквизитов.** При пустых ключе, секрете и кодовой фразе клиент создаётся и читает публичные данные. Ключ или секрет без кодовой фразы по-прежнему отклоняются при создании (`OKX_PASSPHRASE_REQUIRED`); закрытый HTTP-запрос без полного набора реквизитов отклоняется до отправки (`OKX_CREDENTIALS_REQUIRED`). Доказательство: `src/http/OkxHttpClient.ts:103`, `src/http/OkxHttpClient.ts:124`, `test/http/OkxHttpClient.test.ts:65`.

### Документация

- Обновлены описание выпуска, справка по номерам заявок и условия использования OKX без ключей. Справка по внутреннему устройству отражает общий разбор больших целых чисел и новые проверки.

## [0.26.0] - 2026-09-17 — Ступени плеча, дочерние счета и исправления биржевых клиентов

- **Минимальная версия библиотеки соединений — 0.6.1.** Обе записи `@solncebro/websocket-engine` в `peerDependencies` и `devDependencies` используют диапазон `>=0.6.1 <1.0.0`. Опубликованный пакет разрешает объект и строку в `heartbeat.buildPayload`; текстовая проверка живости OKX остаётся прежней. Требование к совместимой зависимости из раздела 0.25.0 выполнено.
- Подробная справка из README открывается в репозитории: `docs/api-reference.md` не входит в состав устанавливаемого пакета.
- Проверка перед публикацией дополнена `yarn test:smoke` после сборки: договор всех шести клиентов проверяется по заново собранному `dist/`.
- Проверка уведомлений Binance закрывает созданный клиент в `finally`, чтобы таймер продления личного потока не удерживал процесс после завершения тестов. Доказательство: `test/exchanges/BinanceFutures.test.ts:2100`.

- **Округление по шагу инструмента получило направление.** `priceToPrecision(symbol, price, rounding?)` и `amountToPrecision(symbol, amount, rounding?)` принимают `'nearest'` (по умолчанию — поведение прежнее, ни один вызывающий не меняется), `'up'` (наименьшая точка сетки не ниже значения) и `'down'` (наибольшая не выше); тип `StepRounding` экспортируется из пакета. Значение, уже лежащее на сетке, с места не сдвигается: допуск на погрешность плавающей запятой растёт вместе с числом шагов. Вся математика сетки — в одной функции `roundToStep`, отдельных «округлить вверх» и «округлить вниз» нет. У бессрочного контракта OKX количество считается в целых контрактах: `'nearest'` и `'down'` отбрасывают остаток, как и раньше, `'up'` добирает до следующего контракта. Без загруженного шага инструмента направление не действует (прежний запасной путь). Повод — rubber 01.10.2026: лимитная заявка на продажу не должна встать ниже плановой цены, а округление к ближайшему шагу могло опустить её на шаг. (`src/precision/precision.ts`, `src/exchanges/BaseExchangeClient.ts`, `src/exchanges/OkxBaseClient.ts`, `src/utils/decimalString.ts`, `src/types/exchange.ts`, `test/precision/precision.test.ts`)

- Bybit, смена режима позиций (`setPositionMode`): в запрос добавлена монета расчётов `coin: 'USDT'`. Документация Bybit (`/v5/position/switch-mode`): «Either `symbol` or `coin` is **required**» — без них смена режима не проходила; с монетой переключаются все USDT-контракты без позиции и без открытых заявок. Вживую не проверено.

- Binance, поиск перевода (`fetchSubAccountTransfer`): перевод фьючерсы → фьючерсы Binance пишет не в историю универсальных переводов, а в историю переводов фьючерсных кошельков, и без номера вызывающего (живая проверка 26.09.2026). Новые необязательные `amount` / `asset` / `sinceMs`: с ними такой перевод ищется там по направлению, монете, сумме и времени; несколько одинаковых — ошибка `TRANSFER_MATCH_AMBIGUOUS` (решает вызывающий), ни одного — `null`.

- Binance, перевод субаккаунта: номер вызывающего (UUID) уходит в `clientTranId` без дефисов — с дефисами биржа отвечает `-9000 Wrong clientTranId format` (живой ответ 26.09.2026), без дефисов перевод проходит; поиск перевода по номеру — по тому же виду.

- Bybit, баланс субаккаунта (`fetchSubAccountBalances`): у единого счёта (UNIFIED) запрос без монет биржа отклоняет — живой ответ 26.09.2026: `131203 … Limit the query to 1 to 10 coins for account UNIFIED`. Новое необязательное поле `assetList` (не больше 10); у единого счёта без него запрашивается USDT. Binance поле не использует.

- Пауза `sleep` больше не снимает таймер с удержания процесса (`unref`): ожидание внутри запроса — работа, которую процесс обязан дождаться. Раньше процесс мог тихо завершиться с кодом 0 посреди паузы между страницами (бот на Bybit исчезал при старте на загрузке ступеней риска, 18.09.2026).

### Added

- **Ступени плеча символа** — `fetchLeverageTierList(symbol)` и `fetchAllLeverageTierList()` в едином
  контракте клиента бессрочных контрактов, одинаковый ответ `LeverageTier` на трёх биржах: наибольшее
  плечо ступени, потолок суммарной стоимости позиции и заявок в котируемой валюте (`maxNotional`) —
  у OKX потолок задан в контрактах и отдаётся в монетах базового актива (`maxBaseAmount`), в деньги
  его переводит вызывающий по цене, — и ставки начальной и поддерживающей маржи; список по
  возрастанию потолка. Bybit — таблица ступеней риска (`/v5/market/risk-limit`, страницы по
  курсору с паузой 60 мс, конец — `null`); Binance — скобки плеча (`/fapi/v1/leverageBracket`,
  подписанный, вес 1, вся биржа одним ответом); OKX — ступени позиции по семейству инструмента
  (`/api/v5/public/position-tiers`, кросс-режим, семейство запрашивается один раз на все его
  символы, пауза 250 мс между семействами). Спот отвечает отказом «Not supported», как и по
  остальным вопросам плеча. Повод — AVAUSDT на Bybit 17.09.2026: план входа 10000 $ при плече 5×,
  а потолок ступени при 5× — 5000 $; вход набрался наполовину, остальное биржа отвергла словами
  «adjust your leverage to 4.7 or below». Живая проверка «Ступени плеча» добавлена в
  `yarn exchange:live-check`; образцы в тестах — сырые ответы обеих бирж, снятые в тот же день.
- Приватный поток исполнения: необязательные извещения `onConnectionLost`/`onConnectionRestored`
  в `UserDataStreamHandlerArgs` (Binance, Bybit, OKX) — потребитель узнаёт об обрыве и может
  перечитать заявки, события за время обрыва теряются.
- **Подсчёты главного счёта (Binance, Bybit)** — новое поле `Exchange.subAccount` с контрактом
  `SubAccountClient`: список подсчётов (`fetchSubAccountList`), перевод монеты между главным счётом
  и подсчётом в обе стороны (`transferSubAccountAsset`), состояние перевода по номеру вызывающего
  (`fetchSubAccountTransfer`) и остатки кошелька подсчёта ключом главного счёта
  (`fetchSubAccountBalances`). Операции живут на уровне СЧЁТА, а не рынка: ключ главного счёта
  один на спот и фьючерсы, и перевод не принадлежит ни одному рынку. Кошельки названы намерением
  (`WalletTypeEnum`: спот, фьючерсы в USDT, пополнение); у Bybit на едином торговом счёте спот и
  фьючерсы — один кошелёк `UNIFIED`, у Binance кошелька пополнения для таких переводов нет — отказ
  до сети. Номер перевода выдаёт вызывающий (Binance `clientTranId`, Bybit `transferId`) — биржа
  не проведёт его дважды, поэтому повтор после обрыва безопасен; Bybit принимает только UUID, и
  это проверяется до сети. Незнакомое биржевое состояние перевода читается как «ещё идёт», никогда
  как успех. Binance — `/sapi/v1/sub-account/list`, `/sapi/v1/sub-account/universalTransfer`
  (перевод и история; ключу нужно право «внутренний перевод», вес перевода 360 на пользователя,
  история видит 7 последних дней), `/sapi/v4/sub-account/assets` (вес 60),
  `/sapi/v2/sub-account/futures/account`; Bybit — `/v5/user/query-sub-members`,
  `/v5/asset/transfer/universal-transfer` (номер главного счёта узнаётся один раз из
  `/v5/user/query-api`; ключ подсчёта отвергается с кодом `NOT_MASTER_ACCOUNT_KEY`),
  `/v5/asset/transfer/query-universal-transfer-list`,
  `/v5/asset/transfer/query-account-coins-balance`. В демо-режиме и на OKX поле отвечает отказом
  `SUB_ACCOUNT_NOT_SUPPORTED`: демо-службы обеих бирж этих входов не обслуживают (по документации
  демо Binance — только пути `/api`, в списке входов демо Bybit переводов нет), OKX не
  реализован. Образцы в тестах — примеры ответов из документации бирж. Выше в этом разделе
  приведены результаты отдельных проверок переводов Binance и остатков Bybit от 26.09.2026;
  они не подтверждают все операции дочерних счетов.

- **Binance, спот: «отменить всё» по символу** — `cancelAllOrders` (`DELETE /api/v3/openOrders`,
  вес 1); раньше спот отвечал «Not supported». Снимает и условные заявки: на споте они живут в той
  же книге, отдельной службы нет.

### Fixed

- **Bybit: конец журнала операций — значение `null`.** Биржа отдаёт `nextPageCursor: null`, а
  библиотека считала концом только отсутствие поля и пустую строку: листание не останавливалось,
  запрос уходил с `cursor=null` десятки раз в секунду, и биржа отвечала 10006 «Too many visits»
  (живой прогон 17.09.2026: 73 запроса за 2 с при лимите 25 в секунду) — падало каждое чтение
  журнала: фандинг при закрытии сделки, деньги открытой сделки, половина суточного отчёта. Теперь
  `null` — конец, повтор того же курсора — ошибка вместо бесконечного цикла, между страницами
  пауза 60 мс (`BYBIT_TRANSACTION_LOG_PAGE_INTERVAL_MS`, ниже 17 запросов в секунду).
- **Binance: 429 с кодом −1015 — не запрет адреса.** Это лимит числа заявок СЧЁТА (живой ответ
  демо 17.09.2026: «Too many new orders; current limit is 300 orders per TEN_SECONDS», без
  `retry-after`); сторож запросов закрывал по нему все запросы процесса — чтения, отмены,
  постановку стопов, — наказывая не то. Теперь такой ответ через сторож не проходит, остальные
  429 и 418 обрабатываются как раньше.
- **OKX: строки многосвечного кадра публичного потока раскладываются по времени открытия**, старые
  первыми: порядок строк внутри кадра биржей не гарантирован (живой зонд 17.09.2026 такого кадра за
  минуту не дождался), а более новая свеча, отданная раньше старой, перезаписывалась бы старой в
  буфере потребителя.
- Живая проверка полного круга заявки больше не пропускает Bybit по зашитому «ключ отвечает 10010»:
  тот же ключ 17.09.2026 читал баланс и режим позиции, причина устарела; настоящий 10010 теперь
  виден как отказ словами биржи.
- Bybit: открытые заявки без символа читаются с валютой расчётов (`settleCoin=USDT`) — раньше
  биржа отказывала 10001, и стартовая сверка приложения не работала; обычные и условные заявки
  дочитываются по страницам до пустой (живой ответ 18.09.2026: курсор непуст и на последней
  заполненной странице).
- Bybit, спот: чтение открытых условных заявок (`fetchOpenConditionalOrders`) больше не передаёт
  валюту расчётов — у спота вход её не принимает (документация open-order: «spot: not supported»);
  у бессрочных контрактов она по-прежнему уходит.

## [0.25.0] - 2026-09-07 — Поддержка биржи OKX

### Added

- **Третья биржа: OKX.** `new Exchange(ExchangeNameEnum.Okx, ...)` создаёт пару клиентов —
  бессрочные линейные контракты с расчётом в USDT и USDC (`exchange.futures`) и спот
  (`exchange.spot`). Равенство по единому интерфейсу полное: всё, что умеют клиенты Binance и
  Bybit, умеет и OKX, а чего у рынка нет — отказывает тем же понятным текстом, что и соседи
  (спот отказывает по позициям, плечу, фандингу, открытому интересу и итогам закрытия). Сведения
  об инструменте приходят в привычном виде: граница цены заявки — процентами, сведения о фандинге
  — одним дополнительным запросом на всю загрузку, признак «не крипта» у валютных и облигационных
  бессрочных, а инструмент, который вот-вот запустится, считается активным — именно такие
  интересны отбору новых листингов.

- **Имена инструментов снаружи такие же, как у соседних бирж.** Потребитель говорит `BTCUSDT`,
  на провод уходит собственное обозначение OKX (`BTC-USDT-SWAP` для контракта, `BTC-USDT` для
  спота), в ответах перевод идёт обратно. Перевод живёт внутри клиента, наружу обозначения
  биржи не протекают.

- **Количества снаружи — в монетах, на проводе — в контрактах.** Бессрочные контракты OKX
  меряются штуками (у BTC один контракт равен 0.01 монеты), и заявка на бирже принимается только
  целым числом контрактов, кратным шагу инструмента. Пересчёт делает клиент: снаружи и на входе,
  и в ответах величины всегда в монетах — объём заявки, размер позиции, объём сделки, глубина
  стакана (разовый запрос, поток и верх стакана в тикере), объём закрытой позиции и количество в
  записи журнала начислений. Заявка меньше одного контракта отклоняется с внятным текстом, а не
  уходит на биржу нулём; путь, где множитель контракта неизвестен (инструменты не загружены или
  запись пришла по инструменту вне карты), тоже отказывает, а не выдаёт контракты под видом монет.
  Проверка размера снаружи и размер на проводе — одно число: `amountToPrecision` у контракта
  отвечает ровно тем, что уйдёт на биржу (0.0157 монеты BTC — это 0.01), а созданная заявка
  (`Order.amount`) несёт фактически отправленный размер, а не запрошенный.

- **Заявки идут по постоянному торговому каналу, а при заминке — обычным запросом.** Одиночная
  постановка, отмена и правка, а также все три пачки отправляются по каналу связи; условные
  заявки он не принимает вовсе и всегда идут обычным запросом. Если канал отвечает отказом по
  адресу инструмента (см. особенности ниже), клиент один раз пишет об этом в журнал и дальше, до
  пересоздания клиента, шлёт всё обычными запросами — медленнее, но не мимо.

- **Условные заявки — через отдельную службу биржи, с памятью о происхождении номеров.** Стоп,
  тейк и скользящий стоп у OKX живут не в обычной книге заявок, а в отдельной службе со своими
  номерами. Клиент помнит, из какой службы пришёл каждый номер, и адресует чтение, отмену и
  правку сразу туда. Номер, происхождение которого неизвестно (например, после перезапуска
  процесса), спрашивается у обеих служб один раз, после чего запоминается. Ответ службы условных
  заявок сверяется с инструментом, о котором спрашивали (её вход принимает только номер и потому
  может ответить по любому инструменту счёта), и чужой считается за «такой заявки по этому
  инструменту нет» — иначе наружу ушла бы чужая заявка с объёмом, пересчитанным множителем нашего
  контракта, а следующая отмена сняла бы чужую защиту.

- **Поток событий счёта — на двух соединениях.** Обычные заявки, позиции и остатки приходят по
  личному входу биржи, условные заявки — по деловому: без второго соединения срабатывание стопа
  осталось бы незамеченным. `isUserDataStreamConnected()` отвечает «да» только когда живы оба.
  Событие по инструменту, которого нет в загруженной карте (свежий листинг), не теряется молча:
  в журнал идёт предупреждение с обозначением инструмента, а остальные события той же пачки
  доходят.

- **Потоки рыночных данных:** свечи, стакан, публичные сделки, тикеры и цена маркировки. Свечи
  биржа отдаёт на отдельном («деловом») входе, глубокий стакан вынесен в свои соединения по прямой
  рекомендации биржи, остальное идёт на публичном входе — поэтому соединения ведутся тремя
  наборами. Разрывы порядковых номеров в стакане замечаются и лечатся переподпиской, а при
  повторении — пересозданием соединения. Пересоздание идёт через ту же очередь с паузой, что и
  первичное создание: биржа принимает не больше трёх новых соединений в секунду с адреса, а одна
  переподписка поднимала все соединения разом — ровно тогда, когда связь и так плоха. Темы,
  потерянные при неудачном создании соединения, действительно возвращаются в работу (число попыток
  ограничено, после чего в журнал идёт честное «темы потеряны»). Число команд подписки и отписки
  на соединении считается против часового предела биржи: при подходе к нему идёт предупреждение,
  при исчерпании — отказ отправки записью в журнал, а не молчаливая потеря подписки.

### Fixed

- **Bybit: `fetchFundingInfo` больше не бросает «Not implemented» — читает интервал и границы
  ставки из списка инструментов (12.09.2026).** Отдельной ручки сведений о фандинге у Bybit нет,
  но всё нужное лежит в `/v5/market/instruments-info`: интервал начислений (биржа даёт его в
  минутах — переводится в часы) плюс потолок и пол ставки. С символом читается один инструмент,
  без символа — весь список постранично. Теперь метод отвечает одинаково на всех трёх биржах:
  Binance берёт данные из своей ручки, OKX — из ставки фандинга, Bybit — из списка инструментов.
  Инструмент, по которому биржа интервала не назвала (спот, инструмент без фандинга), в ответ не
  попадает: ноль в часах читался бы как «начислений нет». Кеша нет намеренно — границы ставки
  биржа меняет. Тесты: `bybitNormalizer.test.ts` (480 минут → 8 часов, 240 → 4, границы числом,
  пропуск записи без интервала), `BybitLinear.test.ts` (путь и параметры запроса с символом и
  без).
- **Bybit: журнал операций читается постранично, а не одной страницей (10.09.2026).**
  `fetchIncome` читал `/v5/account/transaction-log` одним запросом на 50 строк и на полной
  странице честно отказывал. Журнал у Bybit один на весь счёт, а не на символ, поэтому за окно
  сделки в несколько часов на живом счёте набирается 6–8 таких страниц (REZUSDT 10.09.2026 —
  десять часов удержания, 320 записей, оба начисления фандинга за первой страницей), и каждое
  такое закрытие уходило потребителю с фандингом «неизвестен» — запасной расчёт по ставкам на
  Bybit невозможен, история ставок приходит без цены маркировки. Теперь `BybitHttpClient.
  fetchAllTransactionLog` дочитывает страницы по `nextPageCursor` до конца окна (у
  `FetchTransactionLogArgs` появился `cursor?`), `limit` в `fetchIncome` стал размером страницы,
  а не потолком ответа. Отказ остался только для курсора без конца: потолок
  `BYBIT_TRANSACTION_LOG_MAX_PAGE_COUNT` (200 страниц) — ошибка «page count limit», не частичный
  список. Тесты: `BybitLinear.test.ts` (полная первая страница дочитывается; фандинг суммируется
  по всем страницам; бесконечный курсор — отказ), `BybitHttpClient.test.ts` (курсор в параметрах;
  обход до пустого курсора; потолок страниц).
- **Bybit: поток тикеров отдавал наружу цену «не числом».** Биржа шлёт по теме тикера сначала
  полный снимок, а дальше — приращения, где лежат ТОЛЬКО изменившиеся поля. Разбор читал каждый
  кадр как полный, поэтому приращение по верху стакана (а это подавляющее большинство: на живом
  BTCUSDT — 149 кадров из 175 за двадцать пять секунд) выходило наружу с ценой последней сделки и
  суточным изменением в виде «не числа», а с суточными объёмом, максимумом и минимумом — нулями.
  Потребитель, считающий по цене из потока, получал испорченное число молча: сравнения с ним
  всегда ложны, а арифметика заражает всё, к чему прикоснётся. Теперь поток помнит последний
  полный тикер по каждому символу и накладывает приращение поверх него — наружу уходит только
  полный тикер; приращение по символу, снимка которого ещё не было, не отдаётся вовсе (неполный
  тикер хуже пропущенного обновления). Память очищается, когда подписка на тикеры снята целиком
  (не осталось ни одного получателя ни тикеров, ни цены маркировки), и при закрытии потока. Цена маркировки по-прежнему читает СЫРОЙ кадр — у неё своя память индекса, и
  слитый кадр заставил бы её повторять прежнюю цену на каждом шевелении стакана.

- **Binance: валюта расчёта инструмента бралась из догадки, а не из ответа биржи.** Всякому
  бессрочному контракту проставлялся USDT, а всякому срочному — пустое значение, хотя биржа называет
  валюту расчёта в ответе прямо. На демо-счёте 10.09.2026 это давало неверное значение у 43
  бессрочных контрактов (38 с расчётом в USDC, а также в BTC, USD1 и U) и пустое — у 16 срочных.
  Потребитель, который отбирает заявки или позиции по валюте расчёта, считал контракт с расчётом в
  USDC долларовым. Теперь значение берётся из ответа биржи, а у спота, где такого поля нет, поле
  остаётся пустым, как и раньше.

- **Binance: у тикера появилась настоящая отметка времени — раньше её не было ни у одного.**
  Библиотека читала суточную сводку из поля `time`, которого в ответе биржи НЕТ ни на контрактах,
  ни на споте: окно суток она задаёт парой «начало» и «конец», и отметкой сводки служит конец
  окна. Наружу уходило пустое значение в поле, объявленном числом, поэтому расчёт возраста тикера
  молча превращался в «не число»: 628 контрактов и 3701 спотовая пара в живом прогоне 10.09.2026 —
  все до одной. Теперь отметка берётся из конца суточного окна, описание ответа переписано на
  настоящие поля биржи, а заготовка проверок заменена живыми снимками обеих ручек; сторож полноты
  ответа (как у Bybit) больше не даст выдуманному полю пройти в код.

- **Binance: поток тикеров отдавал бессмыслицу на контрактах и молчал на споте.** Кадр потока
  суточной сводки приводился к описанию ответа обычного запроса, хотя формы не совпадают ни одним
  полем: на проводе короткие имена (`s`, `c`, `o`, `h`, `l`, `v`, `q`, `E`), процента изменения в
  кадре нет вовсе. На контрактах подписчик получал карту с одним пустым ключом, где все цены —
  «не число»; на споте не получал ничего, потому что разбор ждал обёртки, а биржа шлёт голый
  список. Теперь у кадра своё описание и свой разбор: величины настоящие, процент изменения
  считается из последней цены и цены суточной давности (как для OKX), отметка — время события.

- **Binance спот: публичный поток не доносил ДО ПОТРЕБИТЕЛЯ ничего — ни тикеров, ни свечей.** Вход
  `/ws` шлёт кадры голыми — списком записей у тикеров и одиночной записью у свечи, — а разбор ждал
  обёртки с именем потока, поэтому не срабатывала ни одна ветвь. Теперь голый кадр разбирается: имя
  инструмента и величина свечи берутся из него самого. Затронуты только подписки спотового
  публичного потока; контракты этой беды не знали.

- **Binance: сбой связи со службой условных заявок больше не выдаётся за «заявки нет».** Чтение,
  отмена и чтение по клиентскому номеру для заявки, происхождение которой клиент не помнит,
  опрашивают обе службы — обычную книгу и условную. Раньше, если обычная книга честно отвечала
  «такой заявки нет» (она условная), а условная служба ОТКАЗЫВАЛА по связи — обрывом, ответом
  5xx, упором в предел частоты, — наружу уходило «заявки нет», а причина отказа условной службы
  отбрасывалась молча, даже без записи в журнал. Торговый слой читает «заявки нет» как команду:
  считает защитную заявку снятой и ставит вторую или закрывает позицию, тогда как старый стоп жив
  и сработает. Теперь причина КАЖДОГО отказа попадает в журнал, а наружу выходит настоящий сбой
  связи. Прежний ответ сохранён для случая, когда ОБЕ службы сказали «такой заявки нет»: наружу
  по-прежнему уходит ошибка обычной книги, по которой вызывающий отличает успешную отмену от
  настоящей ошибки. Заодно самый частый ход — спросили заявку, которой уже нет, обе службы
  ответили отсутствием — перестал давать по два пугающих предупреждения на вызов: он пишется
  уровнем сведений, а предупреждение осталось за настоящим отказом службы.

- **Отказ, названный биржей своим кодом, больше не теряет код на HTTP-статусе.** Тот же отказ,
  пришедший с кодом 200 в теле, вызывающий разбирал по полю `code`, а пришедший с HTTP-статусом —
  только разбором текста. Теперь тело со своим кодом (`code`/`msg` у Binance и OKX,
  `retCode`/`retMsg` у Bybit) отдаётся как `ExchangeError` с этим кодом. Текст сообщения не
  изменился, и `ExchangeError` наследует `Error` — для тех, кто читает `message`, ничего не
  поменялось.

- **Bybit: предел частоты заявок наконец берётся от самой биржи.** Биржа сообщает действующий
  предел заголовком ответа. Торговый канал разбирал его на всех путях, но запоминал только после
  ПАЧКИ; после одиночной постановки — а это подавляющее большинство обращений — разобранное
  значение выбрасывалось. Счёт, торгующий по одной заявке, вечно получал зашитую в код цифру с
  пометкой `'bybit-documented'`. Теперь предел запоминается и на одиночном пути, и
  `getOrderRateLimit()` отдаёт живое число с пометкой `'bybit-exchange-header'`.

- **Bybit: пакетное восстановление подписок больше не вырождается в россыпь одиночных.** Просьба
  переподписаться на список свечей разворачивалась в отдельную переподписку на каждый символ:
  каждая шла своим проходом по всем соединениям со своей парой «снять/подписать», а защита от
  лавины (полсотни тем — пересоздать соединение целиком вместо починки по одной) не срабатывала
  никогда, потому что каждый вызов видел ровно одну тему. Именно в момент, когда связь и так
  плоха, Bybit получал залп из двух кадров на символ. Теперь список уходит одной пачкой на
  соединение, а от порога лавины и выше соединение пересоздаётся — как это давно делают Binance
  и OKX.

- **Bybit: обход страниц списка инструментов получил потолок.** Дочитывание шло, пока биржа
  отдаёт указатель на следующую страницу, и ничем ограничено не было: сбойный ответ с неизменным
  указателем крутил бы его вечно. Добавлен потолок в 20 страниц (страница — тысяча записей, всех
  инструментов на порядок меньше, поэтому ничего не отсекается) с честным предупреждением
  «результат неполный» при его достижении — так же, как у Binance и OKX.

- **Одинаковый код перестал жить в трёх копиях.** Разбор отказа двух служб заявок, память о
  происхождении номеров, сборка исхода одной записи пачки, обработка ответа на пачку у Bybit и
  общие настроечные числа потоков были выписаны по два-три раза почти слово в слово. Теперь у
  каждого из них одна общая точка на все биржи. Поведение при этом не менялось нигде, кроме одного
  места: именно из-за копии-близнеца предел частоты заявок Bybit не запоминался на одиночном пути
  (см. выше).

### Changed

- **BREAKING для тех, кто РЕАЛИЗУЕТ контракт: у записи дохода появилось обязательное поле вида
  начисления.** `Income.kind: IncomeKind` (`'funding' | 'realizedPnl' | 'commission' | 'other'`) —
  поле обязательное. Тот, кто контракт только ВЫЗЫВАЕТ, не затронут: у него поля прибавилось.
  Тот, кто пишет свою реализацию `ExchangeClient` или собирает `Income` вручную, обязан его
  заполнить. Разделение видов начислений понадобилось потому, что у OKX журнал начислений
  единый: фандинг, итог сделки и комиссия приходят одним потоком записей и различаются только
  видом.
- **BREAKING для тех, кто РЕАЛИЗУЕТ контракт: в `ExchangeClient` появился обязательный метод
  состояния предела частоты.** `getRateLimitState(): ExchangeRateLimitState`. Вызывающих это
  не затрагивает; своя реализация контракта без этого метода перестанет собираться.
- **Bybit: чтение журнала начислений без указания вида стало строже.** Раньше `fetchIncome()`
  без `incomeType` отдавал все строки журнала операций как есть и не применял окно
  `startTime`/`endTime`. Теперь он собирает три известных вида — фандинг, реализованный итог,
  комиссию — и применяет окно, как и остальные три пути. Следствия: строка вида, не входящего
  ни в один из трёх (например, перевод между счетами), в ответ не попадает; одна запись
  `SETTLEMENT` законно даёт две строки — начисление фандинга и денежный поток сделки лежат в
  разных полях одной записи. Дневная сводка «сколько всего пришло на счёт» по Bybit после
  обновления считается иначе, чем до него.
- `ExchangeNameEnum` получил третье значение — `Okx`. Перечисление теперь из трёх бирж.
- В общей конфигурации появилось необязательное поле кодовой фразы (`ExchangeConfig.passphrase`).
  Оно нужно только OKX; Binance и Bybit его не читают.
- Источник предела частоты заявок (`OrderRateLimit.source`) получил третье значение —
  `'okx-documented'`.
- **Проверку живости потоков OKX ведёт сама библиотека соединений.** Раньше у потоков OKX был
  собственный помощник: он слал текстовую проверку, следил за ответом и рвал соединение — половина
  того, что библиотека соединений уже умеет, только тип проверки принимал одни объекты. Теперь тип
  расширен до «объект ИЛИ строка», и все три потока OKX (публичный, торговый, приватный) отдают
  проверку живости библиотеке с прежними сроками: проверка каждые 20 секунд, разрыв после 45
  секунд полного молчания сокета. Своим у публичного потока остался только сторож тишины ПО
  ДАННЫМ: сокет отвечает, а рыночного потока нет — это лечится переподпиской на живом сокете, а не
  разрывом, и срок у него свой, вдвое больший (120 секунд), потому что биржа сама подпирает
  молчащую подписку раз в минуту.
  **Требование к публикации: перед выпуском 0.25.0 надо выпустить `@solncebro/websocket-engine` с
  расширенным типом и поднять нижнюю границу зависимости в `package.json` (строки `peerDependencies`
  и `devDependencies`) на эту версию.** Нынешняя граница `>=0.6.0` совместимости больше не
  гарантирует: опубликованный 0.6.0 несёт старый тип, и сборка потребителя, поставившего 0.25.0
  вместе с 0.6.0, упадёт на несоответствии типов. Требование выполнено для выпуска 0.26.0:
  опубликована версия библиотеки соединений 0.6.1, нижняя граница обеих зависимостей поднята до неё.
- **У истории заявок и итогов закрытых позиций на OKX величина `limit` значит «сколько строк
  ИТОГА вернуть», а не размер страницы биржи** — как у Binance и Bybit. Оба ответа читаются
  постранично и больше не обрываются молча на сотой записи.
- **Документация приведена к коду.** Матрица поддержки в `docs/api-reference.md` дополнена 21
  строкой и теперь описывает все 69 методов контракта, по одной строке на метод; каждая клетка
  проставлена по факту реализации. Заодно исправлены две давно устаревшие клетки: стакан и
  публичные сделки в потоке на Binance Futures значились как неподдерживаемые, хотя работают.
  Описание архитектуры больше не обещает завершения процесса при критическом уведомлении —
  библиотека процесс не завершает, сообщение просто передаётся потребителю.

### Migration

- Ветвление по бирже у потребителя (`if (exchange === Binance) … else …`) нужно дополнить веткой
  OKX: молчаливое «всё, что не Binance, — это Bybit» теперь неверно.
- Кодовая фраза для OKX обязательна. Без неё клиент отказывается создаваться сразу, в
  конструкторе `Exchange`, с текстом «OKX API requires a passphrase».
- Клиентские номера заявок на OKX придётся пересмотреть: дефисы, подчёркивания и двоеточия биржа
  не примет (см. особенности ниже).
- Своя реализация `ExchangeClient` (подделка для проверок, обёртка) требует двух дополнений:
  метода `getRateLimitState()` и поля `kind` у каждой собираемой записи `Income`. Потребителям,
  которые контракт только вызывают, делать не нужно ничего.

### Особенности OKX, которые обязан знать потребитель

- **Единицы измерения.** Всё, что выходит наружу и входит внутрь, — в монетах, но на бирже
  контракт меряется штуками, поэтому размер заявки садится на целое число контрактов: 0.0157
  монеты BTC уйдут как 0.01, а меньше одного контракта — отказ до отправки. **Минимального
  НОМИНАЛА заявки OKX не отдаёт вовсе:** в ответе списка инструментов есть только минимальное
  количество и шаг, величины в деньгах нет ни одной, поэтому `getMinNotional()` на OKX всегда 0.
  Проверка «заявка не меньше минимальной суммы», написанная один раз на все биржи, на OKX
  пропустит всё, и отказ придёт уже от биржи.
- **Клиентский номер заявки — только латинские буквы и цифры, не длиннее 32 знаков.** Дефисы,
  подчёркивания и двоеточия биржа не принимает, поэтому клиент отклоняет такой номер до отправки.
- **Инструмент в торговом канале адресуется ЧИСЛОМ, и число меняется при перелистинге.** Канал
  заявок принимает не имя, а числовой код инструмента; библиотека берёт его из ответа списка
  инструментов и подставляет сама. Биржа прямо предупреждает, что код меняется, если инструмент
  переоткрыт заново, — поэтому **после перелистинга нужен повторный `loadTradeSymbols()`**. Пока
  карта не обновлена, заявки не уходят «не туда»: канал объявляет себя непригодным, и всё идёт
  обычными запросами — медленнее, но верно.
- **Условные заявки живут в отдельной службе биржи.** Отсюда четыре следствия. Сработавшая
  условная заявка считается ОТКРЫТОЙ (как у Binance и Bybit): срабатывание лишь порождает обычную
  заявку, а та ещё может исполниться частично или получить отказ; своего исполнения у условной
  заявки нет, средняя цена и заполненный объём остаются нулями, пока не прочитана порождённая
  заявка. Ноль в триггерной цене при правке для OKX — не «цена не задана», а команда «стоп
  удалить», на которую биржа ответила бы успехом, поэтому правка с нулевой (в том числе
  округлившейся шагом инструмента до нуля) триггерной ценой отклоняется до отправки. У заявки
  «одна отменяет другую» правится та же часть, что показало чтение, — защита от убытка (или та, о
  срабатывании которой сказала сама биржа). Скользящий стоп биржа править не умеет вовсе, поэтому
  такая попытка отклоняется своим кодом: заявку надо снять и поставить заново.
- **Сторона подхода цены к уровню (`triggerDirection`) игнорируется.** OKX такого поля не
  принимает вовсе — биржа выводит направление сама из того, какая часть условной заявки заполнена.
- **История заявок собирается из двух служб биржи.** Стоп, тейк и скользящий стоп лежат не в
  обычной книге, поэтому история из одной книги не содержала бы ни одного стопа. Служба условных
  заявок не принимает окна по времени вовсе, поэтому клиент спрашивает у неё все три завершённых
  состояния (сработала, снята, отвергнута) по каждому виду условной заявки и отбирает по времени
  сам; это шесть запросов сверх чтения обычной книги. У сработавших записей дочитывается
  порождённая заявка — не больше двадцати за вызов, при упоре в предел идёт предупреждение.
- **«Снять всё по инструменту» стоит семи запросов.** Открытые условные заявки OKX отдаёт ПО
  ВИДАМ, и один запрос принимает перечисление через запятую только для пары «стоп-тейк, одна
  отменяет другую». Клиент спрашивает все виды, которые вход умеет отдавать, — и в снятии, и в
  перечне открытых защитных заявок. Отказ хотя бы по одному виду не заминается: снимается всё, что
  нашлось, а потом наружу идёт отказ с перечнем несделанного, а чтение перечня при таком отказе
  отказывает целиком — неполный список защитных заявок вызывающий прочитал бы как «стопов нет».
  Условная заявка на инструменте вне загруженной карты в перечень не попадает (валюту расчёта не с
  чем сверить), но об этом пишется предупреждение с номером заявки и обозначением инструмента.
- **Объём торгов за сутки в котируемой валюте по бессрочному контракту — оценка, а не число
  биржи.** OKX по контрактам отдаёт оборот только в базовой валюте; величина в долларах
  вычисляется умножением на последнюю цену. У спота обе величины приходят с биржи.
- **Цена маркировки, индекс и фандинг в ТИКЕРЕ на OKX пусты всегда.** Ответ тикеров этих полей не
  содержит вовсе (у Bybit заполнены все четыре), а сшивать их в каждый вызов тикеров значило бы
  два лишних запроса на каждый вызов. Кому нужны эти числа — `fetchMarkPrice()` и
  `subscribeMarkPrices()`. Следствие: приём «премия из тикера» (середина спреда минус цена
  маркировки) на OKX не работает.
- **Индексная цена приходит своим отдельным каналом.** Ответ цены маркировки индекса не несёт,
  поэтому `fetchMarkPrice()` берёт его отдельным запросом и сшивает по обозначению индекса
  (контракт без хвоста `-SWAP`). В потоке индекс идёт своим каналом биржи, подписанным рядом с
  каналом цены маркировки, и прикладывается к ближайшему её кадру последним известным значением;
  пока индекс ни разу не приходил, `MarkPriceUpdate.indexPrice` остаётся пустым, а не нулём.
  Цена этого — вдвое больше подписок на символ.
- **Режим маржи биржа не хранит настройкой инструмента.** `setMarginMode` запоминает выбор в
  клиенте и подставляет его в каждую следующую заявку по этому инструменту. Если выбора не делали
  (например, процесс только что перезапущен), клиент один раз читает открытые позиции по всему
  счёту и берёт фактический режим оттуда: иначе заявка ушла бы с общей маржой по позиции, которую
  биржа держит изолированной, и была бы отвергнута — включая защитную. Инструмент без открытой
  позиции считается общим; если спросить не удалось, в журнал идёт предупреждение, а следующая
  заявка спросит заново. Оговорка: изолированную позицию, открытую руками ПОСЛЕ этого чтения по
  инструменту, которого клиент ещё не касался, он не заметит. Если по инструменту уже открыта
  позиция в другом режиме, клиент об этом предупреждает — сменить режим под открытой позицией OKX
  не даёт. **Изолированной маржи нет вовсе на счетах в режимах «многовалютная маржа» и
  «портфельная маржа»** — биржа отвергла бы каждую последующую заявку, поэтому о таком сочетании
  клиент предупреждает сразу, в момент выбора.
- **Плечо в режиме «лонг и шорт» с изолированной маржой ставится двумя запросами.** Оба уходят
  всегда, даже если первый отказал, а отказ любого из них выходит наружу ошибкой, которая
  называет, какая сторона уже изменена, а какая нет.
- **Начальная маржа монеты уже включает маржу висящих заявок.** Биржевое поле `imr` — это
  заявки и позиции вместе (живая сверка на демо-счёте 09.09.2026: одна лимитная заявка без единой
  открытой позиции дала маржу заявок и `imr` одним числом). Поэтому маржа позиций монеты — это
  `imr` за вычетом маржи заявок, свод занятого равен сумме `imr` монет в долларах, а свободные
  средства берутся готовым числом биржи и не подрезаются: они считаются ОТ КАПИТАЛА, куда
  плавающая прибыль входит, поэтому позиция в плюсе законно даёт свободных больше, чем лежит в
  кошельке.
- **Остаток кошелька и капитал счёта — разные числа.** Биржа отдаёт только капитал (вместе с
  нереализованным итогом по открытым позициям). Наружу идут оба смысла: `totalMarginBalance` —
  капитал как есть, `totalWalletBalance` — денежный остаток БЕЗ плавающей прибыли и убытка, как
  его понимает Binance. Иначе правило риска «остановить торговлю, если кошелёк за сутки просел»
  срабатывало бы на OKX от живого убытка по открытой позиции, а на Binance в том же положении
  молчало. Плавающий итог для вычитания собирается ПО МОНЕТАМ и переводится в доллары курсом самой
  монеты: сводное поле счёта биржа не заполняет вовсе в двух режимах из четырёх, а изолированные
  позиции не считает в нём никогда. Оговорка честности: если у монеты с ненулевым плавающим итогом
  биржа не дала курса, перевести нечем — тогда берётся сводное поле счёта, а если пусто и оно,
  остаток кошелька совпадёт с капиталом. На уровне отдельной монеты равенства с соседями нет:
  `Balance.total` — капитал монеты, `Balance.walletBalance` — её денежный остаток.
- **Итоги закрытых позиций у OKX НАКОПИТЕЛЬНЫЕ — складывать их по окнам нельзя.** OKX читает
  историю ПОЗИЦИЙ, и строка там одна на всю жизнь позиции: она ОБНОВЛЯЕТСЯ при каждом частичном
  закрытии (биржа сама называет свои поля накопительными и адресует страницы временем обновления).
  Позиция, закрытая наполовину в понедельник (итог 10) и до конца во вторник (ещё 15), придёт и в
  ответ за понедельник с итогом 10, и в ответ за вторник — с итогом 25. Кто складывает посуточно,
  получит 35 вместо 25: надо брать последнее значение по номеру позиции. У Binance и Bybit строка
  — это одно закрытие, и там суммирование верно. В поле номера заявки у OKX лежит номер ПОЗИЦИИ:
  сверять итоги с историей заявок по нему не получится. Строка может относиться и к ещё открытой
  позиции, то есть итог в ней не окончателен.
- **Журнал начислений отдаётся одной страницей.** Если ответ пришёл полной страницей, клиент
  отказывает, а не отдаёт молча урезанный список: по неполному журналу посчитали бы фандинг за
  период и не узнали, что половина начислений в ответ не попала. Спрашивать нужно более узким
  окном времени. Одна запись сделки при этом даёт ДВЕ строки: она несёт сразу и реализованный итог,
  и торговую комиссию, поэтому без фильтра раскладывается на строку валового итога и строку
  комиссии — ровно те же, что вернут два запроса с фильтрами. Общее изменение остатка за
  реализованный итог не выдаётся: оно уже за вычетом комиссии.
- **Комиссия читается только по конкретному инструменту.** Запрос без инструмента отклоняется:
  ставка у OKX зависит от группы инструмента, и «общей» ставки счёта в ответе нет. Если группы
  именно этого инструмента в ответе не оказалось и ставка взята из общих полей, клиент пишет об
  этом предупреждение: расчёт издержек по ней может разойтись с тем, что спишет биржа.
- **Свечи от шести часов и крупнее выровнены с Binance и Bybit — по всемирному времени.** У OKX
  два набора обозначений: без суффикса свеча режется от полуночи по UTC+8 (то есть от 16:00
  всемирного времени), с суффиксом `utc` — от полуночи всемирного времени. Библиотека просит
  ТОЛЬКО второй набор, и в разовом чтении, и в потоке, поэтому одна и та же дневная свеча на трёх
  биржах открывается в один и тот же миг. Интервалы в четыре часа и мельче этой особенности не
  имеют — их сетка делит восьмичасовой сдвиг нацело. Закрывается свеча последней миллисекундой
  интервала, как у Binance: сравнение «свеча закрылась в …» между биржами не разъезжается.

## [0.24.0] - 2026-09-06 — Баланс счёта, фандинг и итог закрытия Bybit, стакан Binance Futures

### Fixed

- **Свод по счёту больше не складывает остатки разных монет как одно число.** Когда Bybit не
  отдаёт готовых сводных полей — а на живом счёте 29.08.2026 он не отдал ни свободных средств, ни
  маржинального баланса, ни начальной маржи, — запасной расчёт складывал остаток каждой монеты
  в её собственных единицах: 3914.91 USDT плюс 0.05 FRAX плюс 0.08 CAP плюс пыль в биткойне
  давали «свободных средств» 3915.09 при кошельке 3914.57. Потребитель, считающий занятое
  вычитанием, получал отрицательное занятое; на экране бота это выглядело как «занято −1 $» на
  счёте без единой позиции. Опасность не в копейках: один биткойн на счёте прибавлял к свободным
  средствам один доллар вместо ста с лишним тысяч.

  Теперь свод строится только из долларовой оценки монеты (`usdValue` — именно из неё биржа
  складывает собственный `totalWalletBalance`, проверено сложением до восьмого знака), а занятая
  маржа переводится в доллары курсом самой монеты.

- **Занятая маржа Binance читается, а не выводится вычитанием.** Ответ `/fapi/v3/account` несёт
  `totalInitialMargin`, `totalPositionInitialMargin`, `totalOpenOrderInitialMargin`,
  `totalMarginBalance` и `totalUnrealizedProfit`, но сырой тип объявлял всего три поля, и всё
  остальное выбрасывалось. Разность кошелька со свободными средствами занятую маржу не даёт:
  свободные биржа уже уменьшила на нереализованный итог, поэтому при позиции в прибыли занятое
  занижалось, а в убытке — завышалось.

- **Фандинг Bybit больше не читается нулём.** Начисление фандинга в журнале операций
  (`/v5/account/transaction-log`) приходит строкой `SETTLEMENT` с нулевым `cashFlow`, а сумма
  лежит в поле `funding` (живой счёт 02.09.2026, FLOCKUSDT: `cashFlow=0`, `funding=-2.3156522`).
  `fetchIncome({ incomeType: 'funding' })` и общий `fetchIncome()` брали `cashFlow` и отдавали ноль
  как факт с биржи. Теперь у строк `FUNDING`/`SETTLEMENT` сумма берётся из `funding`; знак тот же,
  что у Binance — отрицательное значит списано. Список типов фандинга вынесен в
  `BYBIT_FUNDING_INCOME_TYPE_SET` (`src/constants/bybit.ts`), один на клиент и нормализатор.

- **`closedPnl` Bybit больше не включает фандинг.** Биржевое поле `closedPnl` записи закрытия
  вычитает из валового итога не только обе комиссии, но и фандинг, начисленный за жизнь позиции —
  проверено на живом счёте по 7 закрытиям подряд: `валовой − openFee − closeFee − closedPnl`
  совпало с суммой начислений фандинга между закрытиями до шестого знака (FLOCKUSDT:
  105.01403 − 0.91438047 − 2.30448937 − 3.44912156 = 98.3460386; там, где фандинга не было, остаток
  ровно ноль). Контракт `ClosedPnl.closedPnl` — чистый после торговых комиссий, БЕЗ фандинга (так
  собран Binance из исполнений, фандинг там отдельный поток). Теперь итог считается из полей самой
  записи: `cumEntryValue − cumExitValue` (закрытие шорта покупкой; для лонга наоборот) минус
  `openFee` минус `closeFee`. Тождество «валовой − closedPnl = комиссии» держится на обеих биржах.
  `BybitClosedPnlRaw` объявляет `cumEntryValue`, `cumExitValue`, `openFee`, `closeFee` обязательными.

- **Поток стакана Binance Futures не отдавал ни одного кадра.** Соединение группы `orderbooks`
  открывалось на рыночном адресе `wss://fstream.binance.com/market/ws`, как и все остальные
  группы; биржа подтверждала `SUBSCRIBE` на `<symbol>@depth20@100ms` ответом `{result:null}` и
  дальше молчала — проверено живой пробой 06.09.2026 для BTCUSDT и 1000000BOBUSDT (варианты с
  `@depth20` без скорости и с символом заглавными — то же; клайны на том же адресе идут). На
  боевых инстансах rubber каждое соединение стакана с момента появления функции (28.08.2026)
  через 20–30 с объявлялось сторожем потоков «просроченным» и пересоздавалось без толку, а
  бот-сторож уровня всё это время жил на REST-снимках раз в секунду. Комбинированный адрес
  `wss://fstream.binance.com/stream` по той же команде отдаёт стакан в обёртке `{ stream, data }` —
  ровно той форме, которую читает разбор `handleDepthMessage` (и которой был написан его
  юнит-тест). Теперь у `BinanceFuturesPublicStream` есть `orderbookWebSocketUrl` (по умолчанию
  равен `webSocketUrl`), `BinanceFutures` передаёт комбинированный адрес
  (`BINANCE_FUTURES_WEBSOCKET_COMBINED_URL`, demo — `BINANCE_DEMO_FUTURES_WEBSOCKET_COMBINED_URL`),
  и только группа `orderbooks` открывается на нём. Сторож — тест «opens the order-book connection
  on its own endpoint» в `test/ws/BinanceFuturesPublicStream.test.ts`.

### Added

- `Balance.usdValue` — долларовая оценка остатка монеты. Единственная величина, которую допустимо
  складывать по разным монетам.
- `AccountBalances.availableBalanceSource` — откуда взяты свободные средства: `exchange` (готовое
  поле биржи), `derived` (выведено из остатка и занятой маржи) либо `unknown` (посчитать нечем —
  число тогда нулевое и фактом не является). Потребитель обязан различать факт и расчёт.
- `AccountBalances.totalInitialMargin` теперь заполняется и для Binance, и для Bybit — в том числе
  выводится из монет, когда биржа не дала сводного числа.
- `AccountBalances.totalMarginBalance` теперь заполняется и для Binance Futures (раньше поле
  оставалось `undefined` — сырой ответ `/fapi/v3/account` нёс его, но тип его не объявлял).

### Migration (для потребителей фандинга и итога закрытия Bybit)

| Было | Стало | Что сделать |
|---|---|---|
| На Bybit сумма фандинга из `fetchIncome` — всегда 0 | Реальная сумма начислений | Строки журналов, где фандинг Bybit записан нулём «по данным биржи», пересчитать |
| На Bybit `closedPnl` уже содержал фандинг; потребитель, складывавший его с отдельно прочитанным или посчитанным фандингом, задваивал его | `closedPnl` без фандинга | Там, где чистый итог считался как `closedPnl + фандинг`, — пересчитать строки за время использования Bybit |
| `BybitClosedPnlRaw` без полей комиссий и накопленных стоимостей | Поля `cumEntryValue`, `cumExitValue`, `openFee`, `closeFee` обязательны | Фикстуры записей закрытия Bybit дополнить этими полями |

### Тесты

Золотыми примерами взяты живые ответы обеих бирж: счёт Bybit с пустыми сводными полями и пылью в
семи монетах, счёт Binance с открытой позицией и нереализованным убытком, и живая пара
«закрытие + начисление фандинга» FLOCKUSDT 02.09.2026. Отдельный сторож
(`test/normalizers/accountBalanceInvariants.test.ts`) держит инвариант на всех фикстурах баланса:
свободных средств не бывает больше, чем есть на счёте, занятая маржа не бывает отрицательной, а
источник свободных средств назван всегда.

## [0.23.0] - 2026-08-25 — Канал связи: одолженная зависимость вместо своей копии

### Breaking

- **`@solncebro/websocket-engine` переехал из обычных зависимостей в одолженные
  (`peerDependencies`, диапазон `>=0.6.0 <1.0.0`); в зависимостях разработки он остаётся —
  пакету он нужен, чтобы собираться и прогонять собственные тесты.**

  Причина: пока канал был обычной зависимостью с записью вида `^0.5.0`, потребитель, работающий
  на более новой ветке канала, был обязан положить внутрь этого пакета вторую, более старую
  копию: у пакетов младше 1.0 «крышечка» не переходит через минорную версию. В одном процессе
  оказывались две реализации канала, и сокеты, которые реально ходят на биржу, работали на
  устаревшей — исправления канала жили в копии наверху и до них не доезжали. Одолженная
  зависимость убирает не конкретный случай, а саму возможность: пакет больше не имеет права на
  собственную копию канала.

  Поведение кода не меняется — используются те же два элемента канала, класс сокета и
  перечисление статусов.

  Что нужно сделать при обновлении. Если вы подключаете этот пакет напрямую — объявите канал
  связи в своих зависимостях: `"@solncebro/websocket-engine": ">=0.6.0 <1.0.0"`. Yarn classic
  одолженные зависимости сам не доустанавливает, поэтому без этой строки пакет не найдёт канал
  в момент запуска. Если канал уже есть в вашем дереве — от вас самих или от другого пакета,
  который его объявляет, — делать не нужно ничего.

## [0.22.0] - 2026-08-18 — Подпись рождается в момент отправки

Разбор 18.08.2026 (rubber, оба боевых сервера): биржа отвергала подписанные запросы с кодом −1021
«отметка времени вне окна приёма» — восемь раз за журнал на сервере владельца. Часы машин при этом
были синхронны с точностью до трёх миллисекунд (`chronyc`), то есть дело было не в них: отметка
успевала состариться уже ПОСЛЕ того, как её поставили. Цена — три ложных «заявка не встала» на
чтении заявки обратно после постановки и потерянная биржевая половина суточного отчёта.

### Fixed

- **Подпись строится непосредственно перед отправкой, а не заранее.** `BaseHttpClient.get` принимает
  параметры и заголовки не только готовыми, но и функцией, и вызывает её ПОСЛЕ всех ожиданий —
  ожидания по весу запросов (до двух секунд) и паузы перед повтором (до четырёх). Раньше запрос
  подписывался один раз, а потом ждал своей очереди с уже стареющей отметкой; повтор после паузы
  уходил с той же отметкой и был заведомо обречён. Подписанные вызовы Binance и Bybit переведены на
  этот путь.
- **Отвергнутая отметка времени стоит одной пересдачи.** Отказ −1021 приходит с HTTP 400, обычные
  повторы его не касаются (и правильно — повторять ту же подпись бессмысленно). Теперь подписанный
  запрос Binance один раз собирается заново с новой отметкой; второй отказ отдаётся вызывающему,
  чтобы не молотить впустую. Это касается и постановки заявки: отвергнутый запрос до книги биржи не
  дошёл, поэтому повтор не может задвоить ордер.

### Changed

- Окно приёма подписи осталось прежним — 5 секунд у Binance, 7 у Bybit. Поднимать его не потребовалось:
  правильный порядок (подпись → сразу отправка) убирает само старение, а не маскирует его.

## [0.22.0] - 2026-08-18 — Публичная поверхность отдаётся целиком

### Fixed

- **Четыре типа из сигнатур `ExchangeClient` не выходили наружу вовсе** — `FetchIncomeArgs`,
  `IncomeTypeFilter`, `ResubscribeOrderbookArgs`, `ResubscribePublicTradesArgs`. Потребитель мог
  вызвать метод, но не мог НАЗВАТЬ тип его аргументов. Причина — два разошедшихся списка: рядом с
  публичным входом жил файл `src/types/index.ts`, который никто не импортировал, и правки уезжали
  то в один список, то в другой.

### Changed

- **Публичный вход больше не перечисляет типы поимённо**: `src/index.ts` отдаёт `export *` из
  `./types/common` и `./types/exchange` (имена этих файлов не пересекаются — проверено). Любой
  новый тип, объявленный там, виден снаружи сам, и забыть его физически нельзя. Ручной перечень
  этого не обеспечивал: в верхней библиотеке дыру латали восемью выпусками за пять месяцев, один
  раз — патчем в тот же день, что и предыдущий выпуск, и один раз уже ПОСЛЕ боевого инцидента.
- **Удалён мёртвый `src/types/index.ts`** — второй список, который никто не читал и который и был
  корнем расхождения. Второй источник правды не поддерживают, его убирают.

## [0.21.0] - 2026-08-15 — Мгновенный вход rubber: происхождение заявок и подтверждение плеча

Разбор входа VELVETUSDT 14.08.2026 (rubber, боевой сервер): постановка лесенки занимала 8,5
секунды, и часть задержки рождалась в этом слое.

### Added

- **Происхождение обычной заявки запоминается при создании.** Реестр происхождения номеров
  Binance-фьючерсов теперь наполняется и обычными заявками — в одиночном создании, в пакетном
  и при чтении по собственной пометке. Раньше он знал только условные, поэтому первое чтение
  только что созданной обычной заявки опрашивало ОБЕ службы: лишний круг по сети прямо в
  горячем пути постановки лесенки, и вторая служба на каждую заявку отвечала −2013 (74 строки
  за сутки на боевом rubber). Теперь чтение и отмена по номеру идут одним запросом в свою
  службу. Двойной опрос остаётся только для номеров, пришедших извне (после перезапуска), — и
  он уже пишется уровнем info. (`src/exchanges/BinanceFutures.ts`)

### Changed

- **Установка плеча возвращает подтверждение** — `setLeverage` отдаёт `SetLeverageResult`
  с фактически подтверждённым значением вместо пустоты. Binance берёт число из ответа
  `/fapi/v1/leverage` (ответ без пригодного числа даёт `confirmedLeverage: null` — «не
  подтверждено», НЕ эхо запроса); Bybit значения не возвращает, но и принятая установка, и
  «leverage not modified» (110043) означают «на бирже стоит ровно запрошенное». Нужно
  потребителям, ставящим плечо заранее вслепую: слепая отправка без последующей сверки — это
  позиция с чужим плечом при ликвидации. Для вызывающих, игнорирующих результат, изменение
  прозрачно. (`src/types/exchange.ts`, `src/exchanges/BinanceFutures.ts`,
  `src/exchanges/BybitLinear.ts`, `src/exchanges/BaseExchangeClient.ts`)

### Fixed

- **Итог закрытия у Binance собирался по обрезанной выборке исполнений.** `fetchClosedPnl`
  отправлял `limit` прямо в запрос собственных сделок, где он значит «столько ИСПОЛНЕНИЙ», —
  а у соседней биржи тот же `limit` значит «столько готовых строк итога». Рыночное закрытие
  тонкой монеты биржа дробит на сотни исполнений в одну миллисекунду, поэтому потребитель,
  просивший 50 строк, получал итог меньше половины сделки и записывал его как факт биржи
  (rubber, 14.08.2026: VELVETUSDT — 129 исполнений закрытия, ACEUSDT — 91; на двух боевых
  счетах в журнал не попало около 997 $ убытка). Теперь:
  - `limit` значит РОВНО то же, что у соседней биржи — сколько строк итога вернуть; отбор
    самых свежих идёт уже после сборки, а не по сырым исполнениям;
  - с указанным `startTime` исполнения забираются **постранично** (страница 1000 — потолок
    биржи; следующие страницы адресуются номером сделки `fromId`, потому что документация
    запрещает сочетать его с окном времени), с отсевом повторов на стыке страниц, досечением
    по `endTime` у себя и предохранителем в 30 страниц;
  - без `startTime` берётся одна страница максимального размера вместо прежних 500 по
    умолчанию. (`src/exchanges/BinanceFutures.ts`, `src/http/BinanceFuturesHttpClient.ts`,
    `src/http/BinanceFuturesHttpClient.types.ts`)

## [0.21.0] - 2026-08-15 — Темп исходящих команд: защита от каскада переподписок

Разбор аварии 08.08.2026 (kliner, боевой сервер). В 14:04:57 биржа тихо перестала отдавать
данные по 120 потокам на **живом** соединении, сторож приложения в ту же секунду отправил 120
починок — по две команды на поток, то есть до 240 команд за секунду при лимите Binance
10 команд в секунду на соединение. Биржа закрыла соединение кодом 1008, данные пропали, сторож
увидел ещё больше устаревших символов и ударил сильнее. Круг длился около трёх часов и не
разрывался перезапуском приложения. Замеры из журнала: 120, 166 и 50 команд за одну секунду.

### Added

- **Очередь исходящих команд на каждое соединение** (`OutboundCommandQueue`, темп по умолчанию
  8 команд в секунду при лимите биржи 10). Через неё теперь идут все отправки: начальная
  подписка, точечные подписка и отписка, починка потоков. Очередь сбрасывается при
  пересоздании соединения — команда для сокета, которого уже нет, бесполезна, а новый сокет
  и так подписывается заново при открытии. (`src/ws/OutboundCommandQueue.ts`,
  `src/ws/OutboundCommandQueue.types.ts`, `src/ws/streamCommandRateLimit.ts`)
- **Пакетная переподписка** — `resubscribeKlineList(argsList)` у клиента биржи и
  `resubscribeStreamList` у потока. Позволяет вызывающему отдать весь список разом, вместо
  вызова на каждый символ. (`src/types/exchange.ts`, `src/types/stream.ts`,
  `src/exchanges/BaseExchangeClient.ts`)
- **Темп и длина очереди видны снаружи** — `pendingCommandCount` и `maxCommandsPerSecond` в
  сведениях о соединении, попадают в диагностические снимки потребителя. (`src/types/common.ts`)
- **Дробление kline-потоков Binance-фьючерсов по соединениям через конфиг.** Настройка
  `publicStreamConnectionPacking.maxTopicsPerConnection` из `ExchangeConfig` (раньше её читал
  только Bybit) теперь пробрасывается в `BinanceFuturesPublicStream` как потолок потоков на
  соединение: группа таймфрейма, превысившая потолок, раскладывается на несколько соединений
  («осколков»). Механизм раскладки в потоке существовал и был покрыт тестами, но настройка
  снаружи не доходила — всегда действовал зашитый потолок 900, и все ~523 потока таймфрейма
  ехали одним соединением. Каждый осколок получает уникальную метку (`interval-1m`,
  `interval-1m #2`, …) — иначе журнал и диагностика не различали бы их; починка потоков
  (`resubscribeStreamList`) адресуется тому осколку, которому принадлежит поток, соседние не
  трогаются; порог каскадного пересоздания (50 потоков) действует на каждый осколок отдельно.
  Дефолт не изменился (без настройки — прежнее одно соединение на таймфрейм). Основание —
  параллельный опыт на боевом сервере 11.08.2026: соединение на 523 потока в пик (13:00–16:00
  UTC) биржа переставала кормить (в 14:37 разом умерло 471 из 523 потоков, включая биткоин) и
  рвала сбросом без кода закрытия, а соседнее соединение на 30 потоков с той же машины по тому
  же маршруту Амстердам→Токио прошло весь шторм без единой дыры и ошибки.
  (`src/exchanges/BinanceFutures.ts`, `src/ws/BinanceFuturesPublicStream.ts`,
  `src/types/common.ts`)

### Fixed

- **Починка потоков больше не бьёт залпом.** `resubscribeStreamByName` копит потоки в окне
  250 мс и разбирает их одним решением, а не двумя мгновенными командами на каждый поток.
  Защита работает независимо от вызывающего: и уже развёрнутые версии приложений, и сторож
  внутри `trade-engine` становятся безопасными без единой правки на их стороне.
  (`src/ws/BinanceFuturesPublicStream.ts`)
- **Массовая пропажа данных чинится одним пересозданием соединения.** Если разом затронуто
  50 потоков и больше, поштучный ремонт бессмысленен вдвойне: он и стоит вдвое дороже полной
  переподписки, и не лечит причину — на соединении, которое биржа перестала обслуживать,
  снятие и повторная подписка ничего не меняют. Помогает только новый сокет.
  То же правило добавлено для Bybit по числу тем на соединении. (`src/ws/BinanceFuturesPublicStream.ts`,
  `src/ws/BybitPublicStream.ts`)
- **Закрытие по нарушению правил (код 1008) больше не игнорируется.** Раньше обработчик
  закрытия у публичного потока Binance вообще не был подключён. Теперь такое закрытие пишется
  в журнал, чистит очередь команд и на минуту запрещает точечную починку этого соединения —
  остаётся только пересоздание. (`src/ws/BinanceFuturesPublicStream.ts`)
- **Ожидание готовности соединений честное.** `awaitConnectionsReady` сперва сбрасывает
  отложенные склейки и ждёт опустошения очередей — иначе вызывающий возвращался раньше, чем
  работа вообще была запланирована. (`src/ws/BinanceFuturesPublicStream.ts`)
- **Ожидаемый отказ Binance «Order does not exist» больше не пишется как ошибка.** Заявка может
  принадлежать обычной книге ИЛИ службе условных заявок, а спросить «чья она» биржа не даёт —
  поэтому чтение спрашивает обе службы разом и берёт ту, что узнала номер. Вторая по замыслу
  всегда отвечает −2013, и общий клиент запросов писал этот ответ уровнем ошибки: на боевом
  сервере rubber — 74 пугающие строки за сутки рядом с успешными операциями, против одной
  настоящей ошибки. Теперь такой ответ идёт уровнем info с кодом и текстом. Меняется ТОЛЬКО
  уровень записи: объект ошибки вызывающему отдаётся прежним (`[код] сообщение`), потому что
  по этому тексту вызывающие опознают «заявки уже нет» и считают отмену выполненной, а тот,
  кому пропажа заявки действительно важна, сообщает о ней сам. Существующий список безобидных
  ответов для этого не годился: он заодно лишает ошибку текста. (`src/http/BaseHttpClient.ts`)

### Notes

- Требует `@solncebro/websocket-engine` 0.5.0 — там появился жёсткий предохранитель темпа
  (9 команд в секунду, выше темпа очереди и ниже лимита биржи) и чтение ответа биржи при
  обрыве. Предохранитель в норме не срабатывает: если сработал — это ошибка, и она громкая.
- Параметр `pauseBetweenSubscribeBatchesMs` больше не влияет ни на что: темп задаёт очередь.
  Он оставлен в аргументах ради совместимости и игнорируется.

## [0.20.0] - 2026-08-08 — Равенство бирж, 9 этапов: последние проверки и доводки

Большой выпуск серии аудита расхождений Binance ↔ Bybit. Девять этапов фиксации мест,
где потребитель просит защиту и молча её не получает, либо получает, но другую на каждой
бирже. Требование владельца: за одним интерфейсом обе биржи обязаны вести себя одинаково.

### Added

- **Скользящий стоп на Bybit работает.** У Bybit это не заявка, а свойство позиции
  (`/v5/position/trading-stop`, отступ — расстояние в цене, `"0"` снимает), поэтому раньше
  такой запрос молча собирался в неподвижный рыночный стоп по первоначальной цене — всё
  движение отдавалось обратно. Теперь `createOrderWebSocket` ставит скольжение, `cancelOrder`
  снимает, `getOrder` читает живое состояние с позиции. Номер выводится из адреса позиции, а
  не запоминается: у одной позиции скольжение ровно одно, поэтому такой номер переживает
  перезапуск процесса — память бы опустела, и снять поставленное до перезапуска стало бы
  нечем. Отступ в процентах переводится в расстояние от цены вооружения (не названа — от
  текущей цены маркировки) и кладётся на сетку цены символа.
  (`src/exchanges/BybitLinear.ts`, `src/exchanges/bybitTrailingStopId.ts`)
- **Спот Bybit отказывает громко.** Скольжения там нет вовсе, и молчаливая подмена рыночным
  стопом хуже отказа. (`src/exchanges/BybitBaseClient.ts`)
- **`fetchClosedPnl` на фьючерсах Binance.** Собирается из `/fapi/v1/userTrades` (входа в
  клиенте не было вовсе): одна запись на закрывающую заявку, средневзвешенная цена выхода,
  итог. Символ необязателен — без него читается весь счёт, как и у соседней биржи.
  (`src/exchanges/BinanceFutures.ts`, `src/normalizers/binanceNormalizer.ts`,
  `src/http/BinanceFuturesHttpClient.ts`)
- **Фильтр журнала начислений понимает три намерения** вместо одного: ставка финансирования,
  реализованный итог, комиссия. Плюс символ. У Binance фильтрует сама биржа, у Bybit —
  отбор на месте, потому что его вход символа не принимает. (`src/types/exchange.ts`,
  `src/constants/mappings.ts`, `src/exchanges/BybitBaseClient.ts`)
- **Поток стакана у фьючерсов Binance написан.** Его не было вовсе — не потому, что биржа
  его не даёт, а потому что работа была не закончена. Подписка, отписка и переподписка
  встроены в ту же машинерию соединений, что и остальные потоки (отдельная группа соединений,
  динамическая подписка, переподписка после обрыва). Кадр приходит в той же форме, что у
  соседней биржи: склейку делает потребитель, а не слой связи.
  (`src/ws/BinanceFuturesPublicStream.ts`, `src/normalizers/binanceNormalizer.ts`)
- **Обновление средств приходит и на фьючерсах.** Раньше оно было только на споте Binance.
  Binance-фьючерсы отдают его из того же события счёта, Bybit — по теме кошелька, на которую
  клиент теперь подписан. У Bybit намеренно заполняется только остаток кошелька: «доступное
  к выводу» на едином счёте означает не то же, что «свободное» на споте, и подменять одно
  другим — тихая ложь. (`src/exchanges/BinanceBaseClient.ts`, `src/exchanges/BybitBaseClient.ts`)
- **Сквозной тест равенства** (`test/exchanges/exchangeParity.test.ts`): ОДИН список
  ожиданий, прогоняемый по обеим биржам сразу — возможности, которых у рынка нет, отказывают
  громко и одинаково; единицы измерения общие; предел частоты называет свой источник;
  защитная заявка узнаётся везде. Смысл не в повторении проверок каждой биржи, а в том,
  чтобы РАСХОЖДЕНИЕ между ними падало здесь: до сих пор такие вещи находил только сплошной
  аудит — спустя месяцы и после денежных потерь. Каждое новое общее обещание добавляется сюда.

### Changed

- **BREAKING: `trailingDelta` убран из общего контракта.** Он выражал отступ в сотых долях
  процента — собственной единице спота Binance — и был второй правдой рядом с `callbackRate`.
  Отступ скольжения теперь везде задаётся ТОЛЬКО `callbackRate`, в процентах; перевод в
  единицу биржи происходит на границе запроса и наружу не выходит.
  (`src/types/exchange.ts`, `src/exchanges/BinanceBaseClient.ts`, `src/constants/binance.ts`)
- **BREAKING: `createBatchOrders` возвращает исходы, а не заявки.** Было `Order[]`, стало
  `CreateBatchOrdersResult` — по записи на каждую входную заявку: сама заявка (или `null`),
  признак успеха, код и текст отказа биржи. Форма повторяет ту, что уже была у пакетной
  отмены и изменения, — третьей выдумывать не стали. (`src/types/exchange.ts`)
- **BREAKING: цена маркировки, плечо и цена ликвидации в событии позиции стали
  `number | null`.** У Binance их в событии НЕТ вовсе (образец полезной нагрузки:
  `s/pa/ep/cr/up/mt/iw/ps` — сверено с разбором ccxt, `js/src/pro/binance.js`), и раньше на
  их месте стояли жёсткие нули. Ноль неотличим от настоящего нуля, поэтому сторож
  ликвидации, сравнивая с нулём, не срабатывал никогда. Пусто означает «биржа этого не
  сообщила»; нужно точное значение — читать позицию отдельным запросом. Bybit эти три
  сообщает и отдаёт как прежде. (`src/types/common.ts`, `src/exchanges/BinanceBaseClient.ts`,
  `src/exchanges/BybitBaseClient.ts`)
- **BREAKING: у записи средств поля стали `number | null` и добавилось «всего на кошельке».**
  Биржи сообщают РАЗНОЕ: спот называет свободное и заблокированное, фьючерсы — остаток
  кошелька. Выдавать недостающее нулями значило бы придумывать числа.
  (`src/types/common.ts`)
- **Сборщик заявок Bybit больше не выдаёт скользящий стоп за обычный.** Попытка собрать его
  обычной заявкой бросает ошибку — это закрывает и пакетный путь, который зовёт сборщик
  напрямую. (`src/exchanges/BybitBaseClient.ts`)

### Fixed

- **Сумма в котируемой валюте принимается только на РЫНОЧНОЙ заявке — на обеих биржах.**
  Единственный признак биржи, разрешающий такую сумму, называется «разрешено для рыночных»,
  лимитного соответствия у него нет (сверено с данными биржи 08.08.2026). Раньше обе биржи
  молча принимали её и на лимитной: Binance отправлял заявку ВООБЩЕ БЕЗ ОБЪЁМА, Bybit
  принимал сумму денег за количество монет.
  (`src/exchanges/BinanceBaseClient.ts`, `src/exchanges/BybitBaseClient.ts`)
- **Итогов закрытия у спота Bybit нет — говорим это прямо.** Проверено живым запросом:
  биржа отвечает «Closed pnl not support category». Раньше наружу шёл невнятный биржевой
  код; теперь ответ такой же, как у спота соседней биржи. (`src/exchanges/BybitBaseClient.ts`)
- **Ставка комиссии у Binance требует символ — говорим это прямо.** Проверено живым запросом:
  без символа биржа отвечает -1102. Соседняя биржа отдаёт ставки по всем символам сразу
  (831 запись), поэтому о разнице сказано явно, а не пропущен биржевой код.
  (`src/exchanges/BinanceFutures.ts`)
- **Ожидание готовности потоков у Bybit стало настоящим.** Метода не было вовсе, и базовый
  класс отдавал уже решённое обещание: бот считал потоки готовыми и начинал торговать на
  пустом кэше. Теперь ожидание идёт до фактического открытия соединений, как у соседней
  биржи. (`src/ws/BybitPublicStream.ts`, `src/ws/BybitPublicStream.types.ts`)
- **Предел частоты заявок у Bybit берётся с биржи, а не из числа в коде.** Биржа называет его
  заголовком ответа на заявку, и торговый канал этот заголовок уже разбирал — теперь значение
  запоминается и предпочитается. Число в коде осталось запасным вариантом, пока биржа своего
  не назвала. (`src/ws/BybitTradeStream.ts`, `src/exchanges/BybitBaseClient.ts`)
- **Клайны истории Bybit сообщают время закрытия.** Биржа его не присылает, но оно однозначно
  выводится из начала и длительности интервала; на его месте стоял ноль, и обходной приём
  «если ноль — посчитай сам» разошёлся по ТРЁМ приложениям сразу. Число сделок и объёмы
  покупателей Bybit не сообщает вовсе — это единственные поля клайна, которых у него нет.
  (`src/normalizers/bybitNormalizer.ts`, `src/constants/bybit.ts`)
- **Демо-режим Bybit предупреждает о себе вслух.** Торгового канала в демо биржа не даёт
  («WS Trade is not supported» в её документации), поэтому заявки идут обычными запросами —
  то есть проверенное в демо в бою исполняется другим путём. Обойти это нечем, но следствие
  теперь видно в журнале при запуске. (`src/exchanges/BybitBaseClient.ts`)
- **Тихие пустышки вокруг стакана убраны.** Пометка «живого» символа и подписка на сырой
  поток вызывались через необязательный доступ: если поток их не умеет, код отрабатывал
  молча — данных нет, ошибки нет. Теперь всё, что обещает доставку данных, отказывает
  громко; отписка и переподписка остаются тихими, потому что это уборка, а не обещание.
  (`src/exchanges/BaseExchangeClient.ts`)
- **Прочитанный с Bybit собственный стоп больше не выглядит обычной заявкой.** Bybit держит
  «условность» в ОТДЕЛЬНОМ поле: у защитной заявки `orderType` остаётся Market/Limit, а видом
  защиты служит `stopOrderType` — оно не читалось вовсе. Проверено на живой заявке 08.08.2026
  (`orderType=Market`, `stopOrderType=Stop`), у обычной поле пустое. Теперь тип складывается
  из обоих полей, а признак условности проставляется. Незнакомый вид защиты остаётся защитой:
  принять его за обычную заявку — самая опасная из ошибок здесь.
  (`src/normalizers/bybitNormalizer.ts`)
- **Признак условности проставляется и у Binance** — выводится из типа заявки.
  (`src/normalizers/binanceNormalizer.ts`)
- **Условные заявки спота Binance ищутся по типу, а не по цене срабатывания.** Домашнее
  условие «цена срабатывания больше нуля» делало заявку с нулевой ценой невидимой.
  (`src/exchanges/BinanceBaseClient.ts`)
- **Пакетная отмена на Binance снимает и условные заявки.** Они живут в отдельной службе, и
  пакетный вход обычной книги их не видит — просили снять пачку стопов, часть оставалась
  висеть. Известные условные снимаются по одной их собственным входом, без лишнего
  перечитывания заявки обратно. (`src/exchanges/BinanceFutures.ts`)
- **Границы времени доезжают до Bybit в истории заявок и в итогах закрытия.** Раньше молча
  выбрасывались, и «сделки за вчера» отдавали последние N записей независимо от дат. Проверено
  живым запросом 08.08.2026: обе ручки окно принимают и уважают — узкое окно вернуло одну
  запись вместо пяти. (`src/exchanges/BybitBaseClient.ts`, `src/http/BybitHttpClient.ts`)
- **Журнал начислений Bybit больше не отдаёт молча усечённый ответ.** Умолчание биржи — 20
  записей на страницу, постраничного дочитывания здесь нет: теперь всегда запрашивается
  максимальная страница, а полная страница считается признаком неполноты и вызывает отказ.
  Раньше отказ срабатывал, только если вызывающий сам назвал предел. (`src/exchanges/BybitBaseClient.ts`)
- **⚠️ Смена режима маржи на Bybit перестала быть пустышкой.** Метод писал строчку в журнал и
  не делал НИЧЕГО: потребитель просил изолированную маржу перед рискованным входом, счёт
  оставался в прежнем режиме, и узнать об этом было неоткуда. Теперь режим действительно
  переключается. **Внимание: на едином счёте Bybit это настройка ВСЕГО счёта, а не символа**
  (проверено живым чтением 08.08.2026: `marginMode=ISOLATED_MARGIN`, `unifiedMarginStatus=5`),
  поэтому переключение сопровождается громким предупреждением в журнал. Текущий режим
  сначала читается: если он уже нужный, запись не делается вовсе. (`src/exchanges/BybitLinear.ts`)
- **Номер стороны позиции у Binance заполняется на ВСЕХ путях чтения.** Три метода дописывали
  его вручную, четвёртый забывал — в двустороннем режиме читатель не понимал, какую из двух
  позиций ему дали. Значение выводится там же, где разбирается сама позиция, поэтому ручные
  дописывания удалены. Заодно односторонняя позиция помечается нулём — тем же числом, что и
  у соседней биржи (раньше у Binance там было пусто).
  (`src/normalizers/binanceNormalizer.ts`, `src/constants/mappings.ts`, `src/exchanges/BinanceFutures.ts`)
- **Binance выбрасывал провалившиеся заявки из ответа.** Ответ становился короче запроса,
  порядок съезжал, и исход приписывался соседней заявке. Дополнительно: условные заявки
  уходят отдельным путём и возвращались вперемешку с обычными — теперь каждый исход кладётся
  на СВОЁ место. Отказ одной условной заявки больше не уничтожает ответ по остальным: часть
  пачки к этому моменту уже стоит на бирже, и потерять её из ответа значит оставить живые
  заявки без управления. Ответ короче запроса тоже считается отказом, а не успехом.
  (`src/exchanges/BinanceFutures.ts`)
- **Bybit возвращал провал как успех.** Исход каждой заявки Bybit кладёт отдельным списком,
  выровненным с ответом по месту (документация batch-place), и этот список не читался вовсе —
  отказ приходил «открытой» заявкой с пустым номером, а вызывающий считал стоп поставленным.
  Читается и в обычном пути, и в торговом канале, одним общим разбором.
  (`src/exchanges/BybitBaseClient.ts`, `src/normalizers/bybitNormalizer.ts`,
  `src/ws/BybitTradeStream.ts`, `src/normalizers/batchOrderOutcome.ts`)
- **«Закрыть всю позицию» на Bybit больше не выбрасывается молча.** У Binance намерение
  переносилось, у Bybit терялось, и стоп становился заявкой фиксированного объёма: подросшая
  позиция оставалась без защиты. По документации Bybit это нулевой объём вместе с двумя
  признаками закрывающей заявки — так теперь и собирается. (`src/exchanges/BybitBaseClient.ts`)
- **«По какой цене сверять срабатывание» на Bybit понимается в обоих видах.** Потребитель мог
  выразить намерение полем `workingType`, и на Bybit оно терялось — стоп уезжал на умолчание
  биржи, то есть на цену маркировки. Ровно этот механизм стоил денег на ESPORTSUSDT 19.07.2026.
  (`src/constants/mappings.ts`, `src/exchanges/BybitBaseClient.ts`)
- **Единица измерения спотовой суммы доезжает и в пакетном пути Bybit.** Умолчание стояло в
  одиночном пути постановки, а пакетный звал сборщик напрямую мимо него — «купить на 100
  долларов» уходило как «купить 100 монет». Умолчание переехало в сам сборщик, дубль в
  `BybitSpot` удалён. (`src/exchanges/BybitBaseClient.ts`, `src/exchanges/BybitSpot.ts`)

### Notes

- **Uttermost priority commitment**: обе биржи под одним интерфейсом отказывают громко и вместо. За сим
  стоит 9 этапов работы и десятки живых проверок на счетах. Следующий такой расходимостный аудит
  состояться должен после того, как 0.20.0 отработает на реальных деньгах полгода.
- Уровень выхода скользящего стопа биржа ведёт сама и до срабатывания наружу не отдаёт; в
  прочитанной заявке заполнена только цена вооружения. Так же устроено и у Binance.
- Отступ скольжения ни один вход чтения обратно не возвращает — если значение нужно потом,
  хранить его у себя.
- Утверждение аудита, будто границы времени в журнале начислений Bybit фильтруются только
  на нашей стороне, **неточно**: окно передавалось бирже и раньше. Настоящей дырой там было
  тихое усечение страницы — оно и закрыто.
- **Пакетные операции Binance**: у канала Binance пакетной постановки НЕТ вовсе: он умеет
  `order.place`, `order.cancel`, `order.modify`, `order.status`, `order.test`, `order.cancelReplace`. Чинить нечего.
- **Демо-режим Bybit**: это решение БИРЖИ, а не наш недосмотр: демо-торговля Bybit не поддерживает
  торговый канал. Исправить нельзя, поэтому сделано видимым.
- **Что именно значат числа в закрытиях** (проверено на живых счетах 08.08.2026):
  - Binance отдаёт итог ВАЛОВОЙ: сумма по сделкам сошлась с начислением `REALIZED_PNL`
    до восьмого знака, а комиссия пришла отдельным начислением.
  - Bybit отдаёт ЧИСТЫЙ: на живой записи валовой −702.77 минус комиссии 2.61 дал ровно
    `closedPnl` −705.38. Поэтому у Binance комиссия вычитается здесь — иначе одно и то же
    поле на двух биржах значило бы разное.
  - Комиссию биржа берёт дважды — на открытии и на закрытии, и соседняя биржа вычитает обе.
    Комиссия входа копится и раздаётся закрывающим заявкам пропорционально. Без этого итог
    был завышен ровно на комиссию входа: замерено 7.03$ за неделю на одном символе. После
    правки сумма сошлась с записями биржи в ноль: 188.36981546 против 188.36981546.
  - Цены входа у Binance в сделках нет вовсе, выводится из тождества
    «валовой итог = (вход − выход) × объём». Сохраняется свойство потребителя:
    валовой минус чистый равен всей комиссии сделки.
  - Смысл поля «сторона» — сторона ЗАКРЫВАЮЩЕЙ заявки.
  - В журнале операций Bybit `cashFlow` — реализованный итог без комиссии, комиссия отдельным
    полем. Тождество `change = cashFlow + funding − fee` сошлось на живой записи до восьмого
    знака. Наружу комиссия отдаётся со знаком Binance (списано = минус).

## [0.20.0] - 2026-08-08 — Равенство бирж, этап 1: тихие потери при постановке заявки

Аудит расхождений Binance ↔ Bybit нашёл места, где потребитель просит у биржи защиту и молча
её не получает. Этот выпуск закрывает пять таких мест. Требование владельца: за одним
интерфейсом обе биржи обязаны вести себя одинаково.

### Added

- **Скользящий стоп на Bybit работает.** У Bybit это не заявка, а свойство позиции
  (`/v5/position/trading-stop`, отступ — расстояние в цене, `"0"` снимает), поэтому раньше
  такой запрос молча собирался в неподвижный рыночный стоп по первоначальной цене — всё
  движение отдавалось обратно. Теперь `createOrderWebSocket` ставит скольжение, `cancelOrder`
  снимает, `getOrder` читает живое состояние с позиции. Номер выводится из адреса позиции, а
  не запоминается: у одной позиции скольжение ровно одно, поэтому такой номер переживает
  перезапуск процесса — память бы опустела, и снять поставленное до перезапуска стало бы
  нечем. Отступ в процентах переводится в расстояние от цены вооружения (не названа — от
  текущей цены маркировки) и кладётся на сетку цены символа.
  (`src/exchanges/BybitLinear.ts`, `src/exchanges/bybitTrailingStopId.ts`)
- **Спот Bybit отказывает громко.** Скольжения там нет вовсе, и молчаливая подмена рыночным
  стопом хуже отказа. (`src/exchanges/BybitBaseClient.ts`)

### Changed

- **BREAKING: `trailingDelta` убран из общего контракта.** Он выражал отступ в сотых долях
  процента — собственной единице спота Binance — и был второй правдой рядом с `callbackRate`.
  Отступ скольжения теперь везде задаётся ТОЛЬКО `callbackRate`, в процентах; перевод в
  единицу биржи происходит на границе запроса и наружу не выходит.
  (`src/types/exchange.ts`, `src/exchanges/BinanceBaseClient.ts`, `src/constants/binance.ts`)
- **Сборщик заявок Bybit больше не выдаёт скользящий стоп за обычный.** Попытка собрать его
  обычной заявкой бросает ошибку — это закрывает и пакетный путь, который зовёт сборщик
  напрямую. (`src/exchanges/BybitBaseClient.ts`)

### Fixed

- **«Закрыть всю позицию» на Bybit больше не выбрасывается молча.** У Binance намерение
  переносилось, у Bybit терялось, и стоп становился заявкой фиксированного объёма: подросшая
  позиция оставалась без защиты. По документации Bybit это нулевой объём вместе с двумя
  признаками закрывающей заявки — так теперь и собирается. (`src/exchanges/BybitBaseClient.ts`)
- **«По какой цене сверять срабатывание» на Bybit понимается в обоих видах.** Потребитель мог
  выразить намерение полем `workingType`, и на Bybit оно терялось — стоп уезжал на умолчание
  биржи, то есть на цену маркировки. Ровно этот механизм стоил денег на ESPORTSUSDT 19.07.2026.
  (`src/constants/mappings.ts`, `src/exchanges/BybitBaseClient.ts`)
- **Единица измерения спотовой суммы доезжает и в пакетном пути Bybit.** Умолчание стояло в
  одиночном пути постановки, а пакетный звал сборщик напрямую мимо него — «купить на 100
  долларов» уходило как «купить 100 монет». Умолчание переехало в сам сборщик, дубль в
  `BybitSpot` удалён. (`src/exchanges/BybitBaseClient.ts`, `src/exchanges/BybitSpot.ts`)

### Notes

- Уровень выхода скользящего стопа биржа ведёт сама и до срабатывания наружу не отдаёт; в
  прочитанной заявке заполнена только цена вооружения. Так же устроено и у Binance.
- Отступ скольжения ни один вход чтения обратно не возвращает — если значение нужно потом,
  хранить его у себя.

## [0.19.0] - 2026-08-07 — Binance USDⓈ-M: условные ордера полностью переведены на Algo-сервис

### Added

- **Условный ордер стал первоклассным понятием библиотеки.** Раньше это был обычный ордер, у которого `type` случайно оказался стоповым, а «условность» угадывалась по `stopPrice > 0`. Теперь есть `CONDITIONAL_ORDER_TYPE_SET`/`isConditionalOrderType`, а `Order` несёт `isConditional`, `triggeredOrderId` (номер обычного ордера, порождённого срабатыванием) и `closePosition`. `OrderUpdateEvent` получил `isConditional` и `triggeredOrderId`. (`src/constants/orderTypes.ts`, `src/types/common.ts`)
- **Все шесть REST-входов Algo-сервиса.** `createAlgoOrder`, `fetchAlgoOrder`, `cancelAlgoOrder`, `fetchOpenAlgoOrders`, `fetchAllAlgoOrders`, `cancelAllAlgoOrders`. ⚠️ `openAlgoOrders` (GET, список) и `algoOpenOrders` (DELETE, отмена всех) — РАЗНЫЕ входы; перепутать = молчаливое бездействие на отмене. Замерено: список без `symbol` стоит вес 41 против 1 с символом. (`src/http/BinanceFuturesHttpClient.ts`, `src/constants/binance.ts`)
- **Оба метода торгового канала связи:** `algoOrder.place` и `algoOrder.cancel`. Методов чтения и массовой отмены в канале НЕТ — проверено живым запросом (`-5000 Method ... is invalid`), поэтому чтение всегда идёт обычным запросом. (`src/ws/BinanceTradeStream.ts`, `src/ws/BaseTradeStream.types.ts`)
- **Разбор события `ALGO_UPDATE`.** Событие приходит под номером САМОЙ условной заявки (`aid`), а не порождённой (`ai`), иначе потребитель не узнает свой стоп. Причина отказа кладётся в существующее поле `rejectReason` (прежнее отдельное событие отказа упразднено биржей 15.12.2025). Неопознанные типы событий теперь пишутся в лог — раньше исчезали бесследно. (`src/exchanges/BinanceBaseClient.ts`)
- **Реестр происхождения номеров** (ограничен по размеру и времени): обычное чтение по номеру условной заявки отвечает `-2013` — тем же кодом, что и для действительно отсутствующей, отличить по ответу биржи невозможно. Помним происхождение — один запрос; не помним — опрашиваем обе службы; ответили обе — бросаем `CONDITIONAL_ORDER_ID_AMBIGUOUS` вместо догадки. (`src/exchanges/BinanceConditionalOrderRegistry.ts`)

### Changed

- **BREAKING (поведение, не сигнатуры): старый путь условных ордеров на фьючерсах Binance удалён физически.** Из `BINANCE_FUTURES_ORDER_TYPE_REVERSE` убраны все семь условных строк, а общий сборщик параметров бросает `CONDITIONAL_ORDER_WRONG_ENDPOINT` при попытке собрать условный ордер для фьючерсов. Собрать запрос, который биржа отобьёт кодом `-4120`, теперь невозможно. Спот не затронут — там условные ордера по-прежнему ставятся прежним входом. (`src/constants/mappings.ts`, `src/exchanges/BinanceBaseClient.ts`)
- **`fetchOpenConditionalOrders` на фьючерсах Binance читает Algo-сервис.** Прежняя реализация фильтровала обычный список по `stopPrice > 0` и с 09.12.2025 возвращала пустоту — из-за этого восстановление после перезапуска не видело собственных стопов. `fetchOpenOrders` намеренно НЕ смешивается с условными: на Bybit они тоже разделены. (`src/exchanges/BinanceFutures.ts`)
- **`cancelAllOrders` чистит обе службы.** Старый вход условные ордера не видит, без второго вызова стопы молча остались бы висеть. (`src/exchanges/BinanceFutures.ts`)
- **`createBatchOrders` разводит ордера по путям:** у Algo-сервиса пакетного входа нет, а старый пакетный вход условные типы отбивает `-4120`, поэтому условные ставятся по одному. (`src/exchanges/BinanceFutures.ts`)
- **Перевод «по какой цене сверять срабатывание» переехал в библиотеку.** Потребитель говорит намерение (`triggerBy`), а какое биржевое поле и какое слово этому соответствует, решает биржевой слой (`BINANCE_TRIGGER_BY_WORKING_TYPE`). Раньше это знание держал у себя `trade-engine`. Цены индекса у Binance в качестве триггера нет — намерение сводится к цене контракта с предупреждением в лог. (`src/constants/mappings.ts`, `src/exchanges/BinanceFutures.ts`)
- **`BINANCE_TIME_IN_FORCE` понимает `GTE_GTC`** — Algo-сервис возвращает это значение у ордеров, привязанных к позиции; на вход оно не принимается ни одним перечнем. Замерено на живом ответе биржи. (`src/constants/mappings.ts`)

- **Bybit сам выводит свои особенности условной заявки — потребитель их больше не вычисляет.** С какой стороны цена подходит к уровню срабатывания (`triggerDirection`) выводится из типа и стороны заявки: у стопа покупка означает «цена растёт до уровня», продажа — «падает», у тейка наоборот. Признак «закрыть позицию при срабатывании» (`closeOnTrigger`) ставится для условной заявки, которая только уменьшает позицию, то есть защитной. Явно переданные значения по-прежнему главнее. **Итоговый запрос к Bybit не изменился ни в одном из восьми сочетаний режима, направления и вида защиты** — это закреплено отдельным тестом-эталоном (`test/exchanges/bybitConditionalParity.test.ts`), снятым с поведения ДО правки. (`src/exchanges/BybitBaseClient.ts`)

### Fixed

- **`trailingDelta` (параметр СПОТА) уходил на фьючерсы без всякого ограждения**, где поля с таким именем не существует. Спот и фьючерсы в общем сборщике разделены честно; заодно `stopPrice` в нём стал спотовым. (`src/exchanges/BinanceBaseClient.ts`)
- **Ответ службы больше не принимается на веру по факту успеха.** `isBinanceAlgoOrderRaw`/`isBinanceOrderResponseRaw` сверяют форму: при неизвестном происхождении номера опрашиваются обе службы, и чужой или пустой ответ мог быть принят за свой. (`src/normalizers/binanceNormalizer.ts`)

### Notes

- **Изменения условного ордера не существует вообще** — ни обычным запросом, ни через канал. `modifyOrder` отвечает `CONDITIONAL_ORDER_MODIFY_UNSUPPORTED`. Снятие-и-постановка внутри библиотеки не делается намеренно: это открыло бы окно без защиты, которого вызывающий не видит.
- **`FINISHED` не значит «исполнена»** — это «исполнена ИЛИ отменена в стакане». Фактическое заполнение берётся из порождённого ордера (`mergeBinanceTriggeredOrder`); поле `actualQty` не используется, потому что документация не говорит, исполненный это объём или заявленный.
- **`REJECTED` означает незащищённую позицию:** биржа проверяет маржу только в момент срабатывания, поэтому стоп может не встать ровно тогда, когда нужен. До переезда такого класса риска не было.
- **`TRIGGERING`/`TRIGGERED` — не терминальные состояния.** Считать их закрытием значит завершить сделку раньше, чем она закрылась.
- Предел условных ордеров — 200 на весь счёт; из `exchangeInfo` фильтр убран 11.12.2025, узнать программно нельзя.
- Параметры скользящего стопа (`activatePrice`/`callbackRate`) ни один вход чтения не возвращает — если значение нужно позже, хранить у себя.
- Ветка Bybit не затронута ни одной строкой.

## [0.18.3] - 2026-08-04 — Фикс: нормализация позиции Binance падала при отсутствии leverage в ответе биржи

### Fixed

- **`normalizeBinancePosition` бросала `NaN` в поле `leverage`, если Binance не прислал поле `leverage` в ответе.** `BinancePositionRiskRaw.leverage` помечено опциональным (`leverage?: string`), а нормализатор теперь безопасно парсит значение и подставляет `0`, если поле отсутствует или не является числом — как уже делалось для `liquidationPrice`. (`src/normalizers/binanceNormalizer.ts`)

## [0.18.2] - 2026-07-28 — Фильтр типа дохода в fetchIncome (предохранитель по фандинг-платежам)

### Added

- **`fetchIncome` принимает `FetchIncomeArgs` с опциональным `incomeType: 'funding'`.** Потребителю (kliner: предохранитель «фандинг обязан быть 0» в дневном отчёте) нужен полный список фандинг-платежей за окно суток; без серверного фильтра список всех типов дохода в насыщенные дни превышает лимит страницы и фандинг-записи молча теряются. Binance: фильтр пробрасывается на биржу как `incomeType=FUNDING_FEE` (значение подтверждено живым ответом прода). Bybit: в `fetchTransactionLog` пробрасываются `startTime`/`endTime` (новый `FetchTransactionLogArgs`), `limit` клампится к максимуму биржи (50, `BYBIT_TRANSACTION_LOG_MAX_LIMIT`); фильтр по типу применяется локально по множеству `{FUNDING, SETTLEMENT}` с дублирующим локальным фильтром по окну времени; если сырой ответ упёрся в лимит страницы — метод бросает ошибку (честный отказ вместо неполной суммы). Обратная совместимость полная: без `incomeType` поведение прежнее. (`src/types/exchange.ts`, `src/http/BinanceFuturesHttpClient.ts`, `src/exchanges/BinanceFutures.ts`, `src/http/BybitHttpClient.ts`, `src/exchanges/BybitBaseClient.ts`, `src/constants/bybit.ts`)

## [0.18.1] - 2026-07-27 — Фикс: пакетная отмена ордеров на Binance Futures не работала никогда

### Fixed

- **`cancelBatchOrders` на Binance Futures всегда падал с `-1130 «Data sent for parameter 'orderidlist' is not valid»`.** Параметр собирался как `JSON.stringify(orderIdList)`, где список — строки, поэтому на wire уходило `["123","456"]`; Binance для `DELETE /fapi/v1/batchOrders` требует массив чисел `[123,456]` и отвергает весь запрос. Ошибка приходила из `validateResponse` исключением, поэтому per-order маппинг не выполнялся вовсе — отмена пакета не работала ни разу с момента появления метода. Сериализация вынесена в `serializeBinanceOrderIdList` (`src/utils/binanceOrderId.ts`): значения склеиваются как числа без кавычек, точность больших целых не теряется (в отличие от `Number`), а нечисловой идентификатор бросает исключение вместо тихой порчи запроса (`JSON.stringify([NaN])` дал бы `[null]`). (`src/http/BinanceFuturesHttpClient.ts`, `src/utils/binanceOrderId.ts`)
- **Нечисловой `orderId` в пакете больше не ломает соответствие результатов.** `BinanceFutures.cancelBatchOrders` маппит ответ биржи по позиции в чанке, поэтому нечисловые идентификаторы теперь не отправляются, но занимают своё место в результате как неуспешные (`errorText: 'Binance requires a numeric orderId'`) — порядок и соответствие остальных элементов сохраняются. Ручное чанкование заменено на общий `chunkList`, как в соседних batch-методах. Публичный контракт `cancelBatchOrders(symbol, orderIdList: string[])` не изменён: Bybit оперирует строковыми идентификаторами, конвертация локальна для Binance. (`src/exchanges/BinanceFutures.ts`)

## [0.18.0] - 2026-07-20 — Признак isTradifi: токенизированные акции и сырьё распознаются и на Bybit

### Added

- **Нормализованный признак `isTradifi: boolean` в `TradeSymbol`.** Токенизированные TradFi-перпы (акции, ETF, сырьё/металлы) теперь помечаются на обеих биржах единым полем. Binance помечает их `contractType: 'TRADIFI_PERPETUAL'`; Bybit держит обычный `contractType: 'LinearPerpetual'`, и единственный маркер — `symbolType: 'stock'` (96 токенизированных акций/ETF на 15.07.2026, первые с 21.04.2026) или `'commodity'` (нефть BZ/CL, золото, серебро). `symbolType: 'innovation'` — обычная крипта из Innovation Zone, не TradFi. До этого фильтр `excludeTradifi` в trade-engine ловил только Binance-признак, и все акции Bybit (включая IBMUSDT) проходили в фид и детекцию стратегий. `buildStreamName` Binance-потока переведён с локальной проверки `contractType` на новое поле — единая точка правды. (`src/types/common.ts`, `src/normalizers/bybitNormalizer.ts`, `src/normalizers/binanceNormalizer.ts`, `src/ws/BinanceFuturesPublicStream.ts`)

### Fixed

- **Bybit ticker delta затирала `indexPrice` в `0`.** Bybit шлёт тикер-дельты только с изменившимися полями — кадр с `markPrice`, но без `indexPrice`, раньше приводил к `indexPrice: 0` на выходе `extractMarkPriceUpdates`. Теперь per-symbol хранится последний известный индекс (`lastIndexPriceBySymbol`), и дельта без индекса несёт последнее известное значение; `0` отдаётся только пока индекс ни разу не приходил. Обнаружено при разборе инцидента OPGUSDT 2026-07-07 (coin-listing): нулевой индекс отключал компонент `Max(Index, Mark×(1+X))` price-limit формулы. (`src/ws/BybitPublicStream.ts`)
- **Market-ордер Bybit (WS) нёс `price`, если он был передан в `args`.** `buildBybitOrderParams` теперь прикладывает `price` только к limit-like типам (`Limit`/`StopLimit`/`TakeProfitLimit`) — market-запрос никогда не несёт price на wire, даже если вызывающий код передал стрей/устаревшее значение (например переиспользуя limit-параметры для market-piece). (`src/exchanges/BybitBaseClient.ts`)
- **Stale-watcher Binance Futures public держал процесс Node живым.** Фоновый `setInterval`, проверяющий залипшие соединения, теперь `unref`-нут — housekeeping-таймер больше не мешает процессу-потребителю завершиться после того, как тот закрыл все свои соединения (в рабочем приложении event loop держат сами открытые WebSocket-соединения, поведение не меняется). Устраняет также утечку таймеров в тестах (Jest force-exit worker). (`src/ws/BinanceFuturesPublicStream.ts`)

### Changed

- **BREAKING — минимальная версия Node поднята `>=18.0.0` → `>=22.0.0`** (`package.json` → `engines.node`). Библиотека (через `@solncebro/websocket-engine`) полагается на глобальный `WebSocket`, стабильный только с Node 22 — прежняя граница `18` была неточной и могла падать в рантайме на Node 18/20 (`ReferenceError: WebSocket is not defined`). `engines` теперь отражает фактически поддерживаемый рантайм.
- **Зависимость `@solncebro/websocket-engine` обновлена `^0.3.0` → `^0.4.0`.** Обратно совместимо: публичный API пакета не изменился (потребляются `ReliableWebSocket`, `WebSocketStatus` + типы, все без изменений). 0.4.0 несёт внутренний фикс переподключения (отсоединение мёртвого сокета, чтобы пара событий `error`+`close` не сбрасывала только что взведённый reconnect-таймер) и убирает неиспользуемую транзитивную зависимость `ws`. (`package.json`)

## [0.16.0] - 2026-07-06 — Public-stream efficiency: ленивый стакан, bid/ask тикера, Binance aggTrade

Эффективность публичных потоков и поддержка расчёта premium из тикера. Все находки подтверждены по коду (`файл:строка`). Раздел не дублирует Binance-feeder-объём 0.15.0 (авто-шардинг, залп `SUBSCRIBE`, учёт REST-веса, хуки `beforeRequest`/`onResponse`) — он ниже.

### Added

- **Ленивый парсинг стакана (opt-in `ExchangeConfig.lazyOrderbookParse`, только Bybit).** При включённом флаге orderbook-кадры не проходят полный `JSON.parse`: символ дёшево достаётся из головы кадра (`ORDERBOOK_TOPIC_HEAD_REGEX`, первые 200 байт), а весь сырой кадр складывается как строка. Полностью парсятся только символы из live-набора (реактивный вход). Экономит CPU, когда публичный поток стакана слишком тяжёл для одного Node-потока. Публичное API: `setOrderbookLiveSymbol({ symbol, isLive })`, `subscribeRawOrderbook(handler)` / `unsubscribeRawOrderbook(handler)` в `ExchangeClient`; on-demand парсер сырого кадра `parseBybitOrderbookRawFrame({ raw, symbol, receivedTimestamp })` (экспортируется из `index`); типы `RawOrderbookFrame` / `RawOrderbookHandler`. Тикеры/klines/publicTrade не затронуты. (`src/ws/BybitPublicStream.ts`, `src/normalizers/bybitNormalizer.ts`, `src/types/common.ts`)
- **Best bid/ask (уровень 1) в тикере + живой поток тикеров.** `Ticker` несёт `bid1Price` / `bid1Size` / `ask1Price` / `ask1Size` (`src/types/common.ts`); `normalizeBybitTickers` заполняет их, когда Bybit прислал (snapshot всегда, delta — при изменении стороны) (`src/normalizers/bybitNormalizer.ts`). `ExchangeClient.subscribeAllTickers(handler, symbolList)` / `unsubscribeAllTickers(handler)` дают поток `TickerBySymbol` на каждое обновление — потребитель считает premium (mid − mark) прямо из тикера, не трогая стакан. Топик `tickers.{symbol}` делится с mark-price по ref-count — без лишнего соединения. (`src/types/exchange.ts`, `src/exchanges/BaseExchangeClient.ts`)
- **Публичные сделки Binance Futures через `@aggTrade`.** `subscribePublicTrades` / `unsubscribePublicTrades` / `resubscribePublicTrades` теперь работают и на Binance Futures (раньше публичные сделки были только у Bybit) — стрим `{symbol}@aggTrade` на отдельном соединении (`groupKey = 'aggTrades'`). Нормализатор `normalizeBinanceAggTradeFromStream` + raw-тип `BinanceAggTradeWebSocketRaw` (`src/normalizers/binanceNormalizer.ts`, `src/ws/BinanceFuturesPublicStream.ts`).
- **`fetchOpenConditionalOrders(settleCoin)` в `ExchangeClient`.** Открытые условные (stop / take-profit-trigger) ордера, которые обычный `fetchOpenOrders` не отдаёт. Bybit: `/v5/order/realtime` с `orderFilter=StopOrder` + `settleCoin`. Binance: `/fapi/v1/openOrders` без символа с фильтром `stopPrice > 0`. Добавлен параметр `orderFilter` в `buildCategoryParams` / `SymbolLimitFilterArgs`. (`src/exchanges/BybitBaseClient.ts`, `src/exchanges/BinanceBaseClient.ts`, `src/http/BybitHttpClient.ts`)
- **`getMaxOrderQty(symbol)` / `getMarketMaxOrderQty(symbol)` в `ExchangeClient`.** Верхняя граница объёма из `filter.maxQty` и `filter.marketMaxQty` (с fallback на `maxQty`, если у рынка нет отдельного market-cap). (`src/exchanges/BaseExchangeClient.ts`)
- **Subpath-экспорт `@solncebro/exchange-engine/public` (`src/public.ts`).** Лёгкая точка входа только для публичных стримов (`BybitPublicStream`, `BinanceFuturesPublicStream`), нормализаторов klines / tradeSymbols и нужных констант/типов — не тянет весь клиент. `package.json` → `exports["./public"]`.
- **Application-level heartbeat Binance Futures public.** Ping через `{ method: 'LIST_SUBSCRIPTIONS', id }` с детекцией ответа по `id` + `Array.isArray(result)` вместо дефолтного ping `ReliableWebSocket`. (`src/ws/BinanceFuturesPublicStream.ts`)
- **Тесты-детекторы полноты ответа биржи.** `bybitResponseCompleteness`, `bybitTickerCompleteness`, `binanceAggTrade` — падают, если биржа прислала поле, которое ни смоделировано в raw-типе, ни явно проигнорировано (защита от тихой потери данных при изменениях API).

### Changed

- **`authenticateBybitWebSocket` вынесен в отдельный модуль `src/ws/bybitWebSocketAuth.ts`** (из `bybitWebSocketUtils.ts`) — убирает импорт `crypto` из barrel-утилит; потребители (`BybitPrivateStream`, `BybitTradeStream`) импортируют из нового файла. Тело функции (подпись, обработка ошибок, логирование) перенесено без изменений.
- **`parseWebSocketMessage` берёт тип `RawData` из `@solncebro/websocket-engine`** вместо прямого импорта из `ws` (гигиена зависимостей — тип реэкспортируется движком).

## [0.15.0] - 2026-06-22 — Binance feeder multi-app readiness

Усиление для работы market-data-feeder на Binance USD-M futures с несколькими приложениями за одним IP. Кодовые находки подтверждены `файл:строка`, лимиты Binance сверены с живым `fapi/v1/exchangeInfo` и developers.binance.com.

### Fixed — High

- **Залп `SUBSCRIBE` при подключении 2-го/3-го интервала (Binance public stream).** Когда соединение группы интервала ещё не открыто, инкрементальный путь слал по одному `SUBSCRIBE` на каждый из сотен символов (`sendDynamicSubscribe` через отложенные `readyPromise.then`) — залпом, превышая лимит Binance 10 входящих сообщений/сек на соединение → разрыв (и риск бана IP при повторах). Теперь на ещё-не-открытое соединение поштучные кадры не шлются: `onOpen` подписывает весь `streamList` пакетами (50 / 200мс ≈ 5 сообщений/сек), а `sendSubscribeBatches` читает длину списка вживую, поэтому символы, добавленные во время открытия, не теряются. (`src/ws/BinanceFuturesPublicStream.ts`)

### Added

- **Авто-шардинг соединений под лимит 1024 стрима.** Один интервал дробится на несколько соединений с общим `groupKey`, когда число стримов приближается к потолку Binance (1024); лимит на соединение настраивается (`maxStreamsPerConnection`, дефолт 900). `createConnections` чанкует через `chunkList`, `addStreamToIntervalGroup` кладёт стрим на шард с местом либо открывает новый. Раньше превышение вело к тихой потере подписок. (`src/ws/BinanceFuturesPublicStream.ts`)
- **Учёт REST-веса и обработка HTTP 418 (Binance).** HTTP-клиент Binance парсит `x-mbx-used-weight-1m`, упреждающе тормозит чтения около ~80% от лимита 2400/мин на IP и делает back-off на 418 (с учётом `Retry-After`, ограничен разумным максимумом). Логика вынесена в чистые функции (`src/http/binanceRateLimit.ts`) и подключена двумя no-op хуками `beforeRequest`/`onResponse` в `BaseHttpClient` (Bybit и прочие не затронуты). Покрывает все чтения через единый клиент — дозагрузку, опрос тикеров и переподписку kline-watchdog. (`src/http/BaseHttpClient.ts`, `src/http/BinanceBaseHttpClient.ts`)

## [0.14.0] - 2026-05-30 — Reliability & API-compliance audit

Комплексный аудит надёжности и соответствия текущему API Binance/Bybit. Кодовые находки подтверждены `файл:строка`; API-находки сверены с официальными доками бирж. Включает базовый объём 0.14.0 (см. history note ниже).

### Fixed — Critical

- **Подпись Binance batch-ордеров.** HMAC считался над строкой `URLSearchParams`, а axios сериализовал параметры своим дефолтным сериализатором (оставляет `,`/`:` без кодирования) → байты на проводе ≠ подписанные → Binance `-1022` на всех batch-операциях (create/cancel/modify). Введён общий `serializeQueryParams` (`src/utils/serializeQueryParams.ts`), используемый и при подписи, и как `paramsSerializer` axios-инстанса (`BaseHttpClient`) — wire-строка байт-в-байт равна подписанной. Покрыто wire-level тестом.
- **Binance Futures user-data WS URL.** Legacy `wss://fstream.binance.com/ws/<listenKey>` выведен биржей из эксплуатации 2026-04-23 → переведён на `wss://fstream.binance.com/private/ws/<listenKey>`.

### Fixed — High

- **Binance Spot user-data stream перестроен на WebSocket API** (listenKey REST `/api/v3/userDataStream` удалён биржей 2026-02-20). Новый класс `BinanceSpotUserDataStream` подписывается через `userDataStream.subscribe` на `ws-api/v3` (подпись HMAC-SHA256 — Ed25519/`session.logon` НЕ требуются, сверено по `binance-spot-api-docs/web-socket-api.md`), переподписывается на reconnect, шлёт `userDataStream.unsubscribe` на close. События маппятся: `executionReport → onOrderUpdate`, `outboundAccountPosition → onBalanceUpdate`. Добавлены тип `BalanceUpdateEvent` и опциональный `UserDataStreamHandlerArgs.onBalanceUpdate`. ⚠️ Требует live-проверки на testnet: точный формат event-фрейма (голый vs `{event:...}`) и поведение подписки при долгой сессии.
- **Demo (testnet) Binance Futures UDS** использовал prod-хост → теперь testnet-хост в demo-режиме.
- **Bybit demo публичные стримы** (`stream-demo.bybit.com` не отдаёт публичные данные) → публичные подписки всегда на mainnet-хост.
- **Binance `timeInForce`**: `PostOnly` уходил сырым (невалидно) → futures маппится в `GTX`, spot post-only — в тип `LIMIT_MAKER`.
- **Статус ордеров в user-data**: устранены локальные дубли карт статусов, расходившиеся с нормализаторами (Binance `REJECTED` и Bybit `PartiallyFilledCanceled` падали в `'open'`). Используется единый канон `BINANCE_ORDER_STATUS` / `BYBIT_ORDER_STATUS`.
- **Precision без `loadTradeSymbols`**: `amountToPrecision` больше не «флорит» sub-1 объём в `0` (риск ордера с `qty: 0`).
- **Bybit дедуп WS-топиков**: `addTopicToConnection` не дублирует уже подписанный топик (исключает утечку при cleanup и спам на reconnect).

### Fixed — Medium / Low

- Bybit private WS учитывает demo-режим (`stream-demo.bybit.com/v5/private`).
- Защита от двойного `connectUserDataStream` (утечка стрима + keepalive-таймера).
- `isConnected()` user-data/private стримов сверяется с реальным статусом сокета (`getStatus()`), а не «объект существует».
- `BybitBaseClient.fetchKlines('1s')` бросает понятную ошибку (Bybit REST не отдаёт 1s).
- Bybit `cancelOrder` возвращает реальный ордер (`getOrder`) вместо фабрикованного stub с `side: Buy`.
- `submitOrder` (Bybit single WS) пробрасывает `Order.rateLimit` snapshot.
- Нормализаторы: `side` с fallback (`?? Buy`), `Triggered → 'open'`, отсечение `NaN`-балансов.
- `BaseTradeStream.ensureConnected` — порядок проверок исправлен (нет ложного `WebSocket is not connected` при гонке).
- `TradeToKlineAggregator` не эмитит вырожденную свечу `volume=0`.
- `loadKlinesInChunks` и `Exchange.close` — `Promise.allSettled` (сбой одного не рушит остальное).
- `Retry-After` с HTTP-датой → экспоненциальный backoff (не мгновенный ретрай).
- `modifyOrder`/`modifyBatchOrders` валидируют ответ (`signedPut`).
- Bybit REST `recvWindow` = 7000 (константа `BYBIT_RECV_WINDOW` задействована).
- `BinanceSpotPublicStream` — убрана двойная переподписка на reconnect.
- `roundToStep` корректно обрабатывает научную нотацию step (`1e-8`).
- `src/types/index.ts` — runtime-энумы экспортируются как значения (`export {}`), не `export type`.
- Bybit spot Market + `quoteOrderQty` явно ставит `marketUnit=quoteCoin`.
- **Bybit `getOrderRateLimit`** теперь зависит от категории (сверено с https://bybit-exchange.github.io/docs/v5/rate-limit): **spot = 20 RPS**, **linear = 10 RPS** (документированный create-лимит per-UID; у linear все order-эндпоинты 10/s, у spot create/cancel/batch 20/s, amend 10/s).

### Changed

- Удалены неиспользуемые demo-public Bybit константы; добавлена `BYBIT_DEMO_PRIVATE_WEBSOCKET_URL`.
- `BybitPrivateStreamArgs` получил обязательное поле `url`.

### Notes

- **Не вошло (требует отдельной работы):** точечные WS-reconnect-края (`BinanceFuturesPublicStream` cleanup пустых соединений, connect-timeout, Bybit resubscribe 1s / double-subscribe). closePosition+quantity — требует подтверждения на живом Binance.

## [0.14.0-base] - 2026-05-18 (history note — изначальный объём 0.14.0 до аудита)

Базовый объём релиза 0.14.0: новые публичные подписки Bybit V5 (orderbook + publicTrade), визуализация rate-limit'ов на двух уровнях (per-UID + per-order runtime snapshot), полный спектр batch-операций над ордерами (create/modify/cancel через REST + WebSocket) с автоматическим chunking, и BREAKING-изменение возвращаемого типа `cancelBatchOrders`.

### Added

#### Bybit V5 public subscriptions

- Публичные подписки на orderbook updates и сырые publicTrade-сделки на Bybit V5 public stream (`linear` и `spot`).
- В `BybitPublicStream`: `subscribeOrderbook(symbol, depth, handler)` / `unsubscribeOrderbook(...)` для topic `orderbook.{depth}.{symbol}` и `subscribePublicTrades(symbol, handler)` / `unsubscribePublicTrades(...)` для topic `publicTrade.{symbol}`. Новый custom-subscriber `publicTrade` работает рядом с существующим `TradeToKlineAggregator` — оба consumer'а получают сообщения независимо; topic снимается только когда отписались оба.
- В `BaseExchangeClient`: делегирующие методы `subscribeOrderbook` / `unsubscribeOrderbook` / `subscribePublicTrades` / `unsubscribePublicTrades`. Если `PublicStreamLike` не реализует эти методы (Binance) — `subscribe*` бросает `Not supported`, `unsubscribe*` — no-op.
- Типы: `OrderBookUpdate`, `OrderBookUpdateType` (`'snapshot' | 'delta'`), `OrderBookRawLevel` (`[string, string]` — точные decimal-строки без потери точности), `OrderBookHandler`, `PublicTradeHandler`, `SubscribeOrderbookArgs`, `SubscribePublicTradesArgs`. Экспортируются из корневого `index.ts`.
- Нормализаторы: `normalizeBybitOrderBookUpdate(raw, symbol, updateType, receivedTimestamp)` — возвращает `OrderBookUpdate` с сохранением `bidList`/`askList` как сырых пар decimal-строк; `normalizeBybitPublicTradeFromStream(rawList)` — конвертирует WS-payload (`T`/`s`/`p`/`v`/`S`/`i`/`BT`) в `PublicTrade[]` с маппингом side через `BYBIT_ORDER_SIDE`.
- `BybitOrderBookRaw` расширен опциональными полями `s` (symbol из WS payload) и `seq` (cross-sequence). `BybitPublicTradeDataRaw` расширен опциональными `S` (side), `i` (trade id), `BT` (block trade flag), `L` (price direction tick).
- `PublicStreamLike` расширен optional методами для orderbook/publicTrade подписок, чтобы Binance public stream продолжал ему соответствовать без переопределения.

#### Rate-limit visibility (per-UID + per-order runtime)

- `ExchangeClient.getOrderRateLimit(): Promise<OrderRateLimit>` — возвращает per-UID write rate-limit для order endpoints (статический снимок из exchange-info). Тип `OrderRateLimit { writeRequestsPerSecond: number; source: OrderRateLimitSource }`, где `OrderRateLimitSource = 'binance-exchange-info' | 'bybit-documented' | 'fallback'`.
- Binance Futures/Spot реализация: `parseBinanceOrderRateLimit(raw: BinanceExchangeInfoRaw)` (`src/normalizers/binanceNormalizer.ts`) фильтрует `rateLimits[].rateLimitType === 'ORDERS'`, конвертирует все интервалы в RPS, берёт `Math.min(...)` (наиболее строгий лимит). Если в `/fapi/v1/exchangeInfo` или `/api/v3/exchangeInfo` нет `rateLimits` — возвращает `{ writeRequestsPerSecond: BINANCE_ORDER_RATE_LIMIT_FALLBACK_RPS, source: 'fallback' }` (15 RPS). Новый raw-тип `BinanceRateLimitRaw { rateLimitType, interval: 'SECOND'|'MINUTE'|'HOUR'|'DAY', intervalNum, limit }`; `BinanceExchangeInfoRaw` расширен опциональным `rateLimits?`.
- Bybit Linear/Spot реализация: hardcoded `{ writeRequestsPerSecond: 20, source: 'bybit-documented' }` — Bybit не отдаёт rate-limits через GET endpoint, только через headers на actual order calls. Документированный лимит для `/v5/order/create`, `/v5/order/cancel`, `/v5/order/create-batch`, `/v5/order/cancel-batch` = 20 RPS per-UID (источник: https://bybit-exchange.github.io/docs/v5/rate-limit).
- Default throw `getOrderRateLimit()` в `BaseExchangeClient`; реализация на уровне `BinanceBaseClient` + `BybitBaseClient`.
- `OrderRateLimitSnapshot { limit, remaining, resetMs }` в `src/types/common.ts` — per-response runtime snapshot из заголовков ответа на одиночные order-операции через WebSocket Trade Stream. Опциональное поле `Order.rateLimit?` заполняется автоматически.
- `BybitTradeStream.handleSingleOrderResponse` парсит `message.header` через `parseBybitHeaderRateLimit` (`X-Bapi-Limit`, `X-Bapi-Limit-Status`, `X-Bapi-Limit-Reset-Timestamp` → `{ limit, remaining, resetMs }`). Новый тип `BybitTradeResponseHeader` в `BybitTradeStream.types.ts`.
- `BinanceTradeStream.handleMessage` парсит `message.rateLimits` через `parseBinanceRateLimitArray` (ищет entry с `rateLimitType === 'ORDERS' && interval === 'SECOND'` → `{ limit, remaining: limit - count, resetMs: now + intervalNum * 1000 }`). Новый тип `BinanceWebSocketRateLimitEntry` в `BinanceTradeStream.types.ts`.

#### Batch order operations (REST + WebSocket)

- `ExchangeClient.modifyBatchOrders(orderList: ModifyBatchOrderArgs[]): Promise<ModifyBatchOrdersResult>` — массовая модификация ордеров с per-order success/error результатом (`ModifyBatchOrdersResult = ModifyOrderItemResult[]`).
- **Binance Futures REST**: `modifyBatchOrders` через `PUT /fapi/v1/batchOrders` (max 5 ордеров на batch). `BinanceFuturesHttpClient.modifyBatchOrders(orderList)` использует ручной signing через `buildBinanceSignedParams` (паттерн как у `modifyOrder`). Тип возврата HTTP-слоя — `Array<Record<string, unknown>>`: Binance возвращает смесь успешных ответов (`{orderId, ...}`) и ошибок (`{code, msg}`) per-order. На exchange-слое смесь разворачивается в `ModifyOrderItemResult[]`.
- **Bybit Linear/Spot REST**: `modifyBatchOrders` через `POST /v5/order/amend-batch` (max 20 для linear/inverse/option, 10 для spot). `BybitHttpClient.amendBatchOrders(category, requestList)` + новые типы `BybitAmendBatchOrderRaw`, `BybitAmendBatchOrderExtInfo`, `BybitAmendBatchOrdersResponse`. На exchange-слое `BybitBaseClient.modifyBatchOrders` маппит `retExtInfo.list[i].code === 0 → isSuccess`.
- **Bybit Trade Stream WebSocket**: три новых публичных метода в `BybitTradeStream` — `createBatchOrders(category, originalArgsList, requestPayloadList)`, `modifyBatchOrders(category, originalOrderIdList, requestPayloadList)`, `cancelBatchOrders(category, originalOrderIdList, requestPayloadList)`. Используют ops `order.create-batch`, `order.amend-batch`, `order.cancel-batch` со структурой args `[{ category, request: [...] }]`. Хранение pending запросов через `pendingBatchContextByReqId: Map<string, BybitPendingBatchContext>` (discriminated union по kind), очищается при resolve/reject/orphan/kind-mismatch/timeout.
- **WS-routing** в `BybitBaseClient`: для всех трёх batch-методов (`createBatchOrders`, `modifyBatchOrders`, `cancelBatchOrders`) — если `tradeStream !== null && tradeStream.isConnected()` маршрут через WebSocket, иначе REST. В demo mode (`tradeStream === null`) — всегда REST. Chunking применяется снаружи на уровне `BybitBaseClient`, не нарушает лимит per-batch.
- Утилита `chunkList<T>(list, chunkSize): T[][]` в `src/utils/chunkList.ts` + 8 тестов покрытия (split, empty, edge cases, validation).
- Константы chunk-size: `BINANCE_FUTURES_CREATE_BATCH_CHUNK_SIZE=5`, `BINANCE_FUTURES_MODIFY_BATCH_CHUNK_SIZE=5`, `BINANCE_FUTURES_CANCEL_BATCH_CHUNK_SIZE=10`, `BYBIT_LINEAR_BATCH_CHUNK_SIZE=20`, `BYBIT_SPOT_BATCH_CHUNK_SIZE=10`.
- В `BybitBaseClient` добавлено абстрактное `protected abstract readonly batchChunkSize: number`; в `BybitLinear` = 20, в `BybitSpot` = 10.
- Маппинг `BINANCE_ORDER_SIDE_REVERSE: Record<OrderSideEnum, string>` (Buy → 'BUY', Sell → 'SELL') в `src/constants/mappings.ts` — используется в `buildBinanceModifyBatchOrderParams` для конвертации `ModifyBatchOrderArgs.side` в wire-формат Binance.
- Типы `ModifyBatchOrderArgs` (с обязательным `side: OrderSideEnum` для Binance Futures PUT batch), `ModifyOrderItemResult` (симметричен `CancelOrderItemResult`), `ModifyBatchOrdersResult` в `src/types/exchange.ts`; реэкспортированы из `src/index.ts`.
- В `BaseTradeStream` добавлены protected `sendRequest<TResult>(request, requestId, kind)`, `ensureConnectedHook()`, `generateReqId()` — обобщённая инфраструктура для отправки batch-запросов и матчинга ответов в подклассах.
- В `BybitTradeStream.types.ts` добавлены `BybitBatchOrderItem`, `BybitBatchOrderExtInfo`, `BybitBatchTradeMessage`, `BybitTradeAnyMessage` (union для базы), `BybitPendingBatchContext` (discriminated union).
- Тесты: `test/utils/chunkList.test.ts` (новый, 8 тестов), `test/ws/BybitTradeStream.batch.test.ts` (новый, 15 тестов: send/receive batch, top-level retCode != 0, WS disconnected, timeout, "Unknown error" fallback, ignore non-batch ops, orphan context cleanup, kind mismatch protection). Расширены `BinanceFuturesHttpClient.test.ts`, `BybitHttpClient.test.ts`, `BinanceFutures.test.ts`, `BybitLinear.test.ts`, `BybitSpot.test.ts`.
- Фикстуры: `BINANCE_RAW_MODIFY_BATCH_RESPONSE_MIXED`, `BYBIT_RAW_AMEND_BATCH_RESPONSE`, `BYBIT_WS_RAW_CREATE_BATCH_RESPONSE`, `BYBIT_WS_RAW_AMEND_BATCH_RESPONSE`, `BYBIT_WS_RAW_CANCEL_BATCH_RESPONSE`.

### Changed

- `BinanceFutures.createBatchOrders` теперь чанкает входной массив по 5 ордеров (`BINANCE_FUTURES_CREATE_BATCH_CHUNK_SIZE`). Раньше отправлял всё одним запросом — при >5 ордеров Binance отвергал запрос. Кроме того, per-order ошибки в ответе Binance (`{code, msg}`) теперь логируются как `warning` и пропускаются — раньше падали на `normalizeBinanceOrder` со сломанным объектом.
- `BybitBaseClient.createBatchOrders` и `cancelBatchOrders` теперь чанкают по `batchChunkSize` (linear=20, spot=10). Раньше отправляли всё одним запросом — при превышении Bybit отвергал.
- `BybitBaseClient.cancelBatchOrders`: добавлен early-return `[]` для пустого input до debug-лога. Маппинг success/error через `retExtInfo.list[i].code === 0` сохранён байт-в-байт.
- `BaseTradeStream.PendingRequest` теперь kind-tagged: enum `PendingRequestKind` (`SingleOrder | CreateBatch | ModifyBatch | CancelBatch`), поле `kind: PendingRequestKind` и `resolve: (data: unknown) => void`. Старый приватный `sendOrderRequest` стал wrapper'ом над новым `sendRequest<Order>(..., SingleOrder)`. Сигнатура публичного `createOrder` не изменилась.
- `BinanceTradeStream.handleMessage` и `BybitTradeStream.handleSingleOrderResponse` добавили защиту от mismatched `pending.kind !== SingleOrder` — reject вместо silent corruption.
- `BybitTradeStream.handleMessage` маршрутизирует по `op`: `order.create` → single, `order.create-batch/amend-batch/cancel-batch` → соответствующие batch handler'ы. Контекст `pendingBatchContextByReqId` удаляется во всех ветках (resolve/reject/orphan/kind-mismatch) — утечка предотвращена.
- `BybitPublicStream.handleMessage`: ветка `topic.startsWith('orderbook.')` обрабатывается ДО проверки `Array.isArray(message.data)` — Bybit отдаёт `data` как объект (не массив) для orderbook-сообщений.
- `BybitPublicStream.unsubscribeKlines` (интервал `1s`): topic `publicTrade.{symbol}` снимается только если нет ни одного custom `publicTrade`-subscriber'а (защита от удаления topic при работающем capture-сервисе).
- `BybitPublicStream.resubscribeStream` / `BinanceFuturesPublicStream.resubscribeStream`: вместо безусловного `recreateConnection` теперь используется conditional light-resubscribe — `unsubscribe` + `subscribe` для подключённых сокетов, `recreateConnection` как fallback при ошибке отправки или `WebSocketStatus !== CONNECTED`. Снижает overhead на принудительной переподписке к одному topic, сохраняет recreate-семантику для отказных соединений.
- `BaseHttpClient.get`: в финальном `throw` (catch-блок retry-цикла) ошибка обогащается через `this.enrichError(axiosError)` — единый формат `Error("[code] msg")` или `Error("HTTP {status}: {message}")` вместо raw `AxiosError`.

### Changed (BREAKING)

- `ExchangeClient.cancelBatchOrders(symbol, orderIdList)` — сигнатура возврата изменена с `Promise<void>` на `Promise<CancelBatchOrdersResult>` (`= CancelOrderItemResult[]`). Каждый элемент содержит `{ orderId, isSuccess, errorCode: number | null, errorText: string | null }` для per-order трассировки результата. Consumer'ам, которые игнорировали возврат, миграция не требуется; те, кто ожидал `void` в type-checking — пометьте возврат явно или используйте `await` без присваивания.

### Notes

- **Binance Spot batch API не существует** на стороне биржи — `modifyBatchOrders`, `createBatchOrders`, `cancelBatchOrders` на Binance Spot бросают `Not supported for spot market` (наследуется default throw из `BaseExchangeClient`).
- **Binance Futures WebSocket API не имеет batch-методов** — только одиночные `order.place`, `order.modify`, `order.cancel`. Verified: URLs `Place-Multiple-Orders` / `Modify-Multiple-Orders` / `Cancel-Multiple-Orders` в Binance WebSocket API docs возвращают 404. Batch на Binance идёт только через REST.
- **Per-order `rateLimit` snapshot заполняется** только для одиночных order-операций через WebSocket Trade Stream (`createOrder` → `order.create` / `order.place`). REST endpoints и batch-методы не возвращают эту структуру в текущей реализации.

## [0.13.1] - 2026-05-11

### Changed

- `BybitPublicStream.resubscribeStream()`: вместо повторной отправки `{ op: 'subscribe' }` на уже открытый сокет вызывается пересоздание соединения, которое держит topic (`recreateConnection` с причиной `manual resubscribe of …`). Снижает риск «тихих» сбоев при несовпадении состояния сокета и повторяет паттерн жёсткой переподписки, как у Binance Futures public.

### Added

- Внутренний `recreateConnection(connectionIndex, reason)` у `BybitPublicStream`: закрытие текущего `ReliableWebSocket`, замена на новый через `buildWebSocket`, дедуп повторных recreate в окне `2000ms` (`RECREATE_DEDUP_WINDOW_MS`), перед recreate для топиков `publicTrade.{symbol}` вызывается `tradeAggregator.clearSymbol(symbol)`.
- Поле `lastRecreateTimestamp` в `BybitConnection` (`BybitPublicStream.types.ts`) для дедупа recreate.

## [0.13.0] - 2026-04-30

Сводный релиз, объединяющий все локальные эксперименты после 0.12.1: WebSocket-отчёт, Bybit Linear position-mode detection, и spot/futures order-params матрицу для нового `PositionManager` API в trade-engine.

### Added

- `OrderTypeEnum` расширен: `StopLimit`, `TakeProfitLimit` — для атомарных STOP_LOSS_LIMIT / TAKE_PROFIT_LIMIT на Binance Spot и Bybit Spot.
- `TriggerByEnum` (`MarkPrice` | `LastPrice` | `IndexPrice`) — для conditional/stop ордеров на Bybit Linear.
- `OrderFilterEnum` (`Order` | `tpslOrder` | `StopOrder`) — спецификация Bybit Spot conditional/TPSL ордеров.
- `MarketUnitEnum` (`baseCoin` | `quoteCoin`) — выбор единицы количества для Market ордеров на Bybit Spot.
- `CreateOrderWebSocketArgs` дополнен полями: `triggerBy`, `closeOnTrigger`, `orderFilter`, `marketUnit`, `trailingDelta`, `quoteOrderQty`. Все опциональные, обратно-совместимы.
- `BINANCE_FUTURES_ORDER_TYPE_REVERSE` и `BINANCE_SPOT_ORDER_TYPE_REVERSE` — раздельные mapping таблицы. На spot `OrderTypeEnum.StopMarket → 'STOP_LOSS'`, `StopLimit → 'STOP_LOSS_LIMIT'`, `TakeProfitMarket → 'TAKE_PROFIT'`, `TakeProfitLimit → 'TAKE_PROFIT_LIMIT'`. На futures сохранён прежний `STOP_MARKET`/`TAKE_PROFIT_MARKET` контракт.
- `BINANCE_ORDER_TYPE` mapping расширен значениями `STOP_LOSS`, `STOP_LOSS_LIMIT`, `TAKE_PROFIT_LIMIT` для парсинга входящих spot-ордеров.
- `BybitLinear.fetchPositionMode()` — реализация через `GET /v5/position/list?category=linear&settleCoin=USDT`. Логика: Hedge если есть позиция с `positionIdx ∈ {1, 2}`; OneWay если все `positionIdx === 0`; `undefined` если позиций нет (Bybit V5 не даёт API для чтения mode без позиций).
- `SymbolLimitFilterArgs`: опциональные `settleCoin?: string`, `baseCoin?: string` для Bybit V5 position-list endpoint.
- `BybitHttpClient.buildCategoryParams()` поддерживает `settleCoin`/`baseCoin` в query-параметрах.
- `formatWebSocketConnectionsReport` — публичная утилита для plain-text отчёта о WebSocket-соединениях (`exchangeClient.getWebSocketConnectionInfoList()` → human-readable summary).
- `ExchangeClient.awaitWebSocketConnectionsReady()` — ожидание готовности публичных WS после подписок (Binance Futures: после SUBSCRIBE-батчей; у стримов без `awaitConnectionsReady` — немедленный resolve).
- `PublicStreamLike.awaitConnectionsReady?()` — опциональный хук на уровне публичного стрима.
- `WebSocketConnectionInfo.messageCount?` / `lastMessageTimestamp?` — per-connection диагностика (заполняет Binance Futures public).

### Changed (BREAKING)

- `ExchangeClient.fetchPositionMode()` теперь возвращает `Promise<PositionModeEnum | undefined>`. Раньше — `Promise<PositionModeEnum>`. Реализации без надёжного API-способа определить режим без открытых позиций (Bybit Linear) возвращают `undefined`.

### Changed

- `BinanceFuturesPublicStream`: endpoint `wss://fstream.binance.com/market/ws` (и demo-аналог); подписка через JSON `SUBSCRIBE` батчами после `onOpen`; группировка соединений — отдельное на `!miniTicker@arr` / `!markPrice@arr@1s` и по одному на каждый kline interval; stale-watcher с пересозданием «зависших» соединений; настраиваемые `pauseBetweenConnectionsMs`, `staleThresholdMs`, `staleCheckIntervalMs`, `subscribeBatchSize`, `pauseBetweenSubscribeBatchesMs`.
- `normalizeBybitTradeSymbols`: инструменты со `status === 'PreLaunch'` получают `isActive: true` (наряду с `Trading`).
- `BinanceBaseClient.buildBinanceOrderParams()` различает spot и futures по `marketLabel`. На spot НЕ выставляются `closePosition`, `workingType`, `positionSide`, `reduceOnly`. Поддерживаются `quoteOrderQty` (USDT-сумма для Market Buy на spot) и `trailingDelta` (STOP_LOSS/TAKE_PROFIT trailing). `timeInForce` ставится для всех Limit-like типов (`Limit`, `StopLimit`, `TakeProfitLimit`).
- `BybitBaseClient.buildBybitOrderParams()` различает spot и linear. На spot НЕ выставляются `triggerDirection`, `triggerBy`, `reduceOnly`, `closeOnTrigger` (валидны только linear/inverse). Добавлены ветки `orderFilter` и `marketUnit` (только spot). Поддерживается `quoteOrderQty` для Market Buy на spot.
- `BybitSpot.createOrderWebSocket()` форсирует `marketUnit='baseCoin'` только если поле НЕ задано явно через `args.marketUnit` И не используется `quoteOrderQty`. Default остаётся `baseCoin` для backward-compat.

### Notes

- `BINANCE_ORDER_TYPE_REVERSE` оставлен как алиас `BINANCE_FUTURES_ORDER_TYPE_REVERSE` для обратной совместимости с внешними импортами.

## [0.13.0-prev] - 2026-04-27 (history note)

Раньше существовали отдельные локальные релизы 0.13.0 (2026-04-27, formatWebSocketConnectionsReport), 0.14.0 (2026-04-29, BybitLinear.fetchPositionMode + BREAKING) и uncommitted 0.15.0. Они объединены в выпускной 0.13.0 от 2026-04-30 выше. Историческая запись (полные технические подробности WebSocket-отчёта) сохранена ниже для справки.

### Added

#### `formatWebSocketConnectionsReport` — заготовка отчёта о WebSocket-соединениях

Новая публичная утилита (`src/utils/formatWebSocketConnectionsReport.ts`), доступная через `import { formatWebSocketConnectionsReport } from '@solncebro/exchange-engine'`. Принимает `WebSocketConnectionInfo[]` (полученный через `exchangeClient.getWebSocketConnectionInfoList()`), возвращает многострочную plain-text строку с компактным форматом:

```
🌐 WebSocket Connections
now: 2026-04-27 14:02:30
total: 54 | source: Binance Futures Public WebSocket

✅ symbols-001 | 40 streams | 2481 msgs | 0s ago
   1000BONKUSDT, 1000FLOKIUSDT, 1000LUNCUSDT, ...
```

Опции:
- `formatTimestamp?: (epochMs: number) => string` — кастомный форматтер времени (default: ISO-подобный)
- `nowTimestamp?: number` — переопределение текущего времени для тестов (default: `Date.now()`)
- `headerLine?: string` — кастомная шапка (default: `🌐 WebSocket Connections`)

Без зависимостей от Telegram/dayjs — приложение само эскейпит markdown и форматирует timestamp в нужном для своей домены формате.

#### Публичный API ExchangeClient

- `ExchangeClient.awaitWebSocketConnectionsReady(): Promise<void>` — позволяет дождаться полной готовности всех WS-соединений (handshake + SUBSCRIBE батчи) после вызовов `subscribeKlines`/`subscribeAllTickers`/`subscribeMarkPrices`. Используется для sequential init: подписался → дождался → REST-загрузка.
- `WebSocketConnectionInfo.messageCount?: number` и `lastMessageTimestamp?: number` — per-connection диагностика (только Binance Futures сейчас).
- `PublicStreamLike.awaitConnectionsReady?(): Promise<void>` — опциональный метод в интерфейсе stream (Bybit/Spot не реализуют — возвращается `Promise.resolve()` сразу).

### Changed

#### `BinanceFuturesPublicStream` — детали реализации в релизной ветке

Актуальное поведение (группировка по типу стримов и kline interval, endpoint `/market/ws`, SUBSCRIBE-батчи, stale-recreate, `readyPromise`) описано в выпускной секции **[0.13.0] → Changed** выше и в `.claude/rules/websocket-layer.md`. Ранний черновик этой записи описывал другую схему (`symbolsPerConnection`); он не соответствует финальному коду и оставлен только как напоминание о эволюции задачи.

### Added (BinanceFuturesPublicStreamArgs)

- `staleThresholdMs?`, `staleCheckIntervalMs?`, `subscribeBatchSize?`, `pauseBetweenSubscribeBatchesMs?`, `pauseBetweenConnectionsMs?` — см. фактические default-значения в `BinanceFuturesPublicStream.ts`

### Notes

- **Bybit** и **Binance Spot** streams не затронуты этой работой — у них своя архитектура (Bybit использует `MAX_TOPICS_PER_CONNECTION = 200` + heartbeat, Spot single connection).
- Backward-compatibility: новые методы добавлены к интерфейсам как обязательные (`awaitWebSocketConnectionsReady`) или опциональные (`awaitConnectionsReady?`). Поля `messageCount?`/`lastMessageTimestamp?` опциональны, поэтому non-Futures клиенты возвращают `undefined`.

## [0.12.1] - 2026-04-24

### Fixed
- `BinanceBaseClient.createOrderWebSocket()`: `reduceOnly` больше не отправляется в hedge mode, если задан `positionSide`; параметр остаётся доступен для one-way mode.
- `BybitBaseClient.createOrderWebSocket()`: для linear-рынка добавлено корректное сопоставление `positionSide` → `positionIdx` (`Long` → `1`, `Short` → `2`), что делает хедж-ордера валидными для Bybit API.

### Tests
- `BinanceFutures.test.ts`: добавлена проверка, что `reduceOnly` отбрасывается при наличии `positionSide`.
- `BybitLinear.test.ts`: добавлены сценарии для `positionIdx` в hedge/one-way режимах и совместимости с `reduceOnly`.
- `BybitSpot.test.ts`: добавлена проверка, что `positionIdx` не добавляется для spot-ордеров.

## [0.12.0] - 2026-04-19

### Added

**Новые унифицированные типы** (`src/types/common.ts`):
- `LeverageFilter` — `{ minLeverage, maxLeverage, leverageStep }` (все string)
- `PriceLimitRisk` — дискриминированное объединение с тегом `source`:
  - `'binancePercentPrice'` — `multiplierUp`, `multiplierDown`, `multiplierDecimal`
  - `'binancePercentPriceBySide'` — `bidMultiplierUp/Down`, `askMultiplierUp/Down`, `avgPriceMins`
  - `'bybitRiskParameters'` — `priceLimitRatioX`, `priceLimitRatioY`
- `TradingFunding` — `{ fundingIntervalMinutes?, upperFundingRate?, lowerFundingRate? }`

**Расширение существующих типов** (все поля опциональные, обратно-совместимо):
- `Ticker`: `markPrice?`, `indexPrice?`, `fundingRate?`, `nextFundingTime?` — Bybit tickers теперь отдают данные mark price и funding в одном запросе
- `TradeSymbolFilter`: `minPrice?`, `maxPrice?`, `maxNotional?`, `marketMinQty?`, `marketMaxQty?`, `marketStepSize?`, `postOnlyMaxQty?`
- `TradeSymbol`: `leverageFilter?`, `priceLimitRisk?`, `pricePrecision?`, `quantityPrecision?`, `funding?`, `launchTimestamp?`, `triggerProtect?`, `liquidationFee?`, `orderTypeList?`, `timeInForceList?`, `info?`
- `Balance`: `walletBalance?`, `availableToWithdraw?`, `totalOrderInitialMargin?`, `totalPositionInitialMargin?`
- `AccountBalances`: `accountType?`, `totalMarginBalance?`, `totalInitialMargin?`
- `OrderBook`: `updateId?`, `eventTimestamp?` (Binance: `lastUpdateId` и `E`)
- `PublicTrade`: `isBlockTrade?`, `side?: OrderSideEnum`
- `Income`: `quantity?` — проставляется при наличии поля в ответе биржи (Bybit transaction log)

**Публичные экспорты** (`src/index.ts`):
- `PriceLimitRisk`, `LeverageFilter`, `TradingFunding`
- `MarkPriceUpdate`, `MarkPriceHandler`

**WebSocket mark/index price** (`ExchangeClient`, публичные стримы):
- `subscribeMarkPrices(handler)` / `unsubscribeMarkPrices(handler)` — поток обновлений mark/index; хендлер получает `MarkPriceUpdate[]` (`symbol`, `markPrice`, `indexPrice`, `timestamp`)
- **Binance Futures**: подписка на combined-stream `!markPrice@arr@1s`, разбор через `normalizeBinanceMarkPriceWebSocketList()` (`BinanceMarkPriceWebSocketRaw`)
- **Bybit** (linear и spot): те же сообщения `tickers.*`, что и у all-tickers; при наличии подписчиков mark price из сырого тикера собирается в `MarkPriceUpdate` (записи без валидного `markPrice` отбрасываются)
- **Binance Spot**: вызов `subscribeMarkPrices` не открывает стрим — в лог пишется предупреждение, хендлер не вызывается (`unsubscribeMarkPrices` — no-op)

**Контракт стрима** (`src/types/stream.ts`):
- Обязательные `subscribeMarkPrices` / `unsubscribeMarkPrices` на `PublicStreamLike`
- Опциональный `unsubscribeAllTickers` — реализован у Binance/Bybit публичных стримов для снятия хендлера all-tickers

### Changed

**Нормализаторы**:
- `normalizeBinanceMarkPriceWebSocketList()` — raw события mark price c фьючерсного WebSocket → `MarkPriceUpdate[]`
- `normalizeBinanceTradeSymbols()` — извлекает `PERCENT_PRICE` / `PERCENT_PRICE_BY_SIDE` в `priceLimitRisk`, `MARKET_LOT_SIZE` в `filter.marketMinQty/marketMaxQty/marketStepSize`, `PRICE_FILTER.minPrice/maxPrice` в `filter`, а также `pricePrecision`, `quantityPrecision`, `onboardDate → launchTimestamp`, `triggerProtect`, `liquidationFee`, `orderTypes → orderTypeList`, `timeInForce → timeInForceList`; сохраняет сырой payload в `info`
- `normalizeBybitTradeSymbols()` — строит `leverageFilter`, `priceLimitRisk` (из `riskParameters`), `funding` (из `fundingInterval`/`upperFundingRate`/`lowerFundingRate`), `launchTimestamp` (из `launchTime`); извлекает `priceFilter.minPrice/maxPrice`, `lotSizeFilter.maxMktOrderQty → marketMaxQty`, `lotSizeFilter.postOnlyMaxOrderQty → postOnlyMaxQty`; сохраняет сырой payload в `info`
- `normalizeBybitTickers()` — пробрасывает `markPrice`, `indexPrice`, `fundingRate`, `nextFundingTime`, если присутствуют в raw-ответе
- `normalizeBybitBalances()` — заполняет `walletBalance`, `availableToWithdraw`, `totalOrderInitialMargin`, `totalPositionInitialMargin` на каждый asset; возвращает `accountType`, `totalMarginBalance`, `totalInitialMargin` на уровне `AccountBalances`
- `normalizeBinanceOrderBook()` — пробрасывает `updateId` (из `lastUpdateId`) и `eventTimestamp` (из `E`)
- `normalizeBybitOrderBook()` — пробрасывает `updateId` (из `u`)
- `normalizeBybitPublicTradeList()` — пробрасывает `isBlockTrade` и маппит `side` через `BYBIT_ORDER_SIDE`
- `normalizeBybitIncomeList()` — пробрасывает `qty → quantity`

**Типизация фильтров Binance** (внутренняя):
- `BinanceFilterRaw` разбит на дискриминированное объединение `BinanceKnownFilterRaw` по `filterType` (`PRICE_FILTER`, `LOT_SIZE`, `MARKET_LOT_SIZE`, `MIN_NOTIONAL`, `NOTIONAL`, `PERCENT_PRICE`, `PERCENT_PRICE_BY_SIDE`, `MAX_NUM_ORDERS`, `POSITION_RISK_CONTROL`, `ICEBERG_PARTS`, `TRAILING_DELTA`, `MAX_NUM_ORDER_LISTS`, `MAX_NUM_ALGO_ORDERS`, `MAX_NUM_ORDER_AMENDS`) + fallback `BinanceUnknownFilterRaw`
- `extractFilter<T>()` теперь возвращает точный тип фильтра по `filterType`

### Internal
- `normalizeBinanceTradeSymbols()`: извлечение `minNotional` из `MIN_NOTIONAL` и `NOTIONAL` разнесено на отдельные переменные — поведение не меняется (фильтры не сосуществуют в одном символе), упрощает дальнейшее чтение `NOTIONAL.maxNotional` для `filter.maxNotional`

## [0.11.0] - 2026-04-17

### Added
- `connectUserDataStream(handler: UserDataStreamHandlerArgs): Promise<void>` — устанавливает WebSocket-соединение для приёма приватных событий (ордера, позиции)
- `disconnectUserDataStream(): void` — закрывает соединение и освобождает ресурсы
- `isUserDataStreamConnected(): boolean` — проверяет наличие активного соединения
- Новые типы в публичном API: `OrderUpdateEvent`, `PositionUpdateEvent`, `OrderUpdateHandler`, `PositionUpdateHandler`, `UserDataStreamHandlerArgs`

**Binance-реализация** (`BinanceFutures`, `BinanceSpot`):
- Создаёт listenKey через REST, каждые 30 минут продлевает (`keepAliveListenKey`), при отключении удаляет (`deleteListenKey`)
- Обрабатывает события `ORDER_TRADE_UPDATE` → `onOrderUpdate` и `ACCOUNT_UPDATE` → `onPositionUpdate`
- Нормализация статусов ордеров через `BINANCE_ORDER_STATUS_MAP` (NEW/PARTIALLY_FILLED → open, FILLED → closed, CANCELED → canceled, EXPIRED/EXPIRED_IN_MATCH → expired)

**Bybit-реализация** (`BybitLinear`, `BybitSpot`):
- Использует `BybitPrivateStream` с подпиской на топики `['order', 'position']`
- Обрабатывает события `order` → `onOrderUpdate` и `position` → `onPositionUpdate`
- Нормализация статусов через `BYBIT_ORDER_STATUS_MAP` (New/PartiallyFilled/Untriggered → open, Filled → closed, Cancelled/Rejected → canceled, Deactivated/Expired → expired)
- `getWebSocketConnectionInfoList()` теперь включает private stream info
- `close()` теперь вызывает `disconnectUserDataStream()`

### Changed
- `BybitPrivateStream`: добавлена поддержка `topicList?: string[]` в `BybitPrivateStreamArgs` — топики автоматически подписываются после успешной аутентификации

## [0.10.0] - 2026-04-14

### Breaking Changes
- `BybitLinear.setMarginMode()` is now a no-op — Bybit Unified Account manages margin mode at account level, not per-symbol. Method logs a message and returns without calling the API

### Added
- `BybitPublicStream`: multi-connection support with topic chunking (max 200 topics per connection) — automatically creates additional connections when topic count exceeds the limit
- `BybitPublicStream`: batched subscribe messages (max 10 topics per SUBSCRIBE request) to comply with Bybit WebSocket API limits
- `BybitPublicStream`: deferred connection via `queueMicrotask()` for batching initial subscriptions (matching Binance Futures pattern)
- `BybitPublicStream.resubscribeStream(symbol, interval)` — explicit topic resubscription on a specific connection
- `BybitConnection` type — internal connection state tracking (webSocket, label, topicList, dynamicTopicList, url)

### Fixed
- `BybitBaseClient.getOrder()`: now checks realtime (open orders) first, then falls back to order history — previously only queried history, missing recently placed orders
- `BybitBaseClient.submitOrder()`: checks `tradeStream.isConnected()` before sending via WebSocket — previously only checked `tradeStream !== null`, causing failures when stream existed but was not connected
- `BybitLinear.setLeverage()`: handles Bybit error code `110043` (leverage not modified) as no-op instead of throwing
- `normalizeBybitKlines()`: reverses API response from descending to ascending chronological order — Bybit returns klines newest-first, consumers expect oldest-first

### Internal
- `BybitPublicStream`: refactored from single `webSocket` to `connectionList: BybitConnection[]` architecture
- `BybitPublicStream`: subscription success messages no longer logged at debug level (reduced log noise)
- `BybitPublicStream.getConnectionInfoList()` now returns per-connection info with numbered labels when multiple connections exist
- `BybitPublicStream.buildSubscriptionList()` extracts human-readable subscription names from topic strings

## [0.9.1] - 2026-04-13

### Fixed
- `BaseHttpClient`: non-GET HTTP errors now throw readable `Error` messages instead of raw `AxiosError` — Binance API errors formatted as `[code] msg`, other HTTP errors as `HTTP {status}: {message}`

### Changed
- `BinanceFuturesPublicStream`: dynamic streams are now subscribed on initial WebSocket open via `onOpen` callback (previously only on reconnect via `onReconnectSuccess`)

## [0.9.0] - 2026-04-08

### Breaking Changes
- `TradeSymbol.contractType: string` — new field added to identify contract type (PERPETUAL, TRADIFI_PERPETUAL, etc.). While backward compatible for existing code, consumers should update type expectations
- `BaseExchangeClient.createNotifyHandler()` behavior simplified: CRITICAL message handling no longer automatically calls `process.exit(1)`. Consumers relying on automatic termination must implement their own shutdown logic

### Added
- Support for TRADIFI_PERPETUAL contracts in Binance Futures:
  - `TradeSymbol.contractType` field now included in normalized data (exported in public API)
  - `BinanceFuturesPublicStream` automatically selects correct kline stream format based on contract type
  - TRADIFI contracts use `{symbol}@kline_{interval}` format instead of perpetual `{symbol}_perpetual@continuousKline_{interval}`
- `setTradeSymbols()` method on `BinanceFuturesPublicStream` for dynamic stream name resolution

### Changed
- `BinanceFuturesPublicStream` now requires trade symbols context to properly differentiate between PERPETUAL and TRADIFI_PERPETUAL contracts
- `BaseExchangeClient.createNotifyHandler()` now delegates entirely to user's `onNotify` callback without automatic process termination

### Internal
- Both `binanceNormalizer` and `bybitNormalizer` extract and preserve raw `contractType` field from exchange API

## [0.8.0] - 2026-03-26

### Added
- WebSocket resubscription methods: `resubscribeStream(symbol, interval)` on `BinanceFuturesPublicStream` and `BinanceSpotPublicStream`
- `resubscribeKlines(symbol, interval)` on `ExchangeClient` for explicit stream reconnection
- Dynamic stream tracking in `BinanceFuturesPublicStream` to optimize reconnection behavior

## [0.6.2] - 2026-03-26

### Fixed
- Binance futures no-op responses (`-4046` margin type unchanged, `-4059` position side unchanged) are treated as successful no-ops:
  - `setMarginMode()` / `setPositionMode()` do not throw on these codes
  - `BaseHttpClient` logs `info` using the exchange `msg` text without additional prefixes

## [0.6.1] - 2026-03-23

### Changed
- Standardized WebSocket connection labels across all exchange clients:
  - `Binance Futures Public WebSocket`, `Binance Spot Public WebSocket`
  - `Binance Futures Order WebSocket`, `Binance Spot Order WebSocket`
  - `Bybit Linear Public WebSocket`, `Bybit Spot Public WebSocket`
  - `Bybit Linear Order WebSocket`, `Bybit Spot Order WebSocket`

### Fixed
- `authenticateBybitWebSocket()` now includes stream label context in error logs and thrown errors to simplify troubleshooting:
  - log format: `[<label>] Auth response: ...`
  - error format: `[<label>] Auth failed: ...`
- Removed redundant success log from Bybit WebSocket authentication to reduce log noise in normal flow

## [0.6.0] - 2026-03-22

### Breaking Changes
- Removed standalone exports: `normalizeBybitKlineWebSocketMessage`, `normalizeBinanceKlineWebSocketMessage` functions and raw WebSocket types (`BybitWebSocketKlineRaw`, `BybitPublicTradeDataRaw`, `BybitWebSocketMessageRaw`, `BybitKlineMessageRaw`, `BybitTradeMessageRaw`, `BinanceWebSocketKlineRaw`, `BinanceContinuousKlineMessageRaw`) — all functionality is now accessible only through `ExchangeClient` instances
- `ExchangeClient.fetchBalance()` renamed to `fetchBalances()` — consumers must update method calls
- `fetchBalances()` return type changed from `BalanceByAsset` to `AccountBalances` — use `result.balanceByAsset` for per-asset Map, `result.totalWalletBalance` and `result.totalAvailableBalance` for account-level totals

### Added
- 16 new methods on `ExchangeClient` interface:
  - Order management: `cancelOrder()`, `getOrder()`, `fetchOpenOrders()`, `modifyOrder()`, `cancelAllOrders()`, `createBatchOrders()`, `cancelBatchOrders()`
  - Market data: `fetchOrderBook()`, `fetchTrades()`, `fetchMarkPrice()`, `fetchOpenInterest()`
  - Account: `fetchFeeRate()`, `fetchIncome()`, `fetchClosedPnl()`
  - Settings: `setPositionMode()`
- `AccountBalances` type with `totalWalletBalance`, `totalAvailableBalance`, and `balanceByAsset` fields
- 8 unified types: `OrderBook`, `OrderBookLevel`, `PublicTrade`, `MarkPrice`, `OpenInterest`, `FeeRate`, `Income`, `ClosedPnl`
- `ModifyOrderArgs` interface for `modifyOrder()` parameters
- 13 raw interfaces and 13 normalizer functions (6 Binance, 7 Bybit) for new endpoints
- `fetchFundingRateHistory()` implementation for Bybit (previously threw "Not implemented")
- `docs/api-reference.md` — complete API reference for consumers and LLMs

### Changed
- `BybitBaseClient.category` visibility: `private` → `protected` for subclass access
- 7 methods moved from `BybitLinear` to `BybitBaseClient` for Bybit Spot support: `modifyOrder`, `cancelAllOrders`, `createBatchOrders`, `cancelBatchOrders`, `fetchIncome`, `fetchClosedPnl`, `fetchOrderHistory`
- 19 HTTP client methods typed with concrete raw interfaces (replaced `Record<string, unknown>`)
- `OrderBook` uses `askList`/`bidList` naming (array `List` suffix convention)
- `fetchBalance()` renamed to `fetchBalances()` (plural, consistent with `fetchTickers`)
- Normalizers renamed: `normalizeBinanceBalance` → `normalizeBinanceBalances`, `normalizeBinanceFuturesBalance` → `normalizeBinanceFuturesBalances`, `normalizeBybitBalance` → `normalizeBybitBalances`
- Binance Futures API endpoints updated: `/fapi/v2/account` → `/fapi/v3/account`, `/fapi/v2/positionRisk` → `/fapi/v3/positionRisk`

### Internal
- Extracted `parseOrderBookLevel()` into `src/normalizers/normalizerUtils.ts` — deduplicated 4 identical lambdas across Binance/Bybit normalizers
- Extracted `signedRequest()` in `BinanceBaseHttpClient` — deduplicated `signedGet`, `signedPost`, `signedDelete`
- Extracted inline types into named interfaces: `SignRequestResult`, `BybitCancelOrderResult`, `BybitTradeOrderData`, `TimestampedParamsResult`

## [0.5.0] - 2026-03-18

### Breaking Changes
- `BinanceWebSocketKlineRaw.x` — field is now required (`boolean` instead of `boolean | undefined`)
- `PublicStreamLike`: added required method `getConnectionInfoList()` — consumers with custom implementations must implement it
- `ExchangeClient`: added required method `getWebSocketConnectionInfoList()` — consumers with custom implementations must implement it
- Public stream constructors (`BinanceFuturesPublicStream`, `BinanceSpotPublicStream`, `BybitPublicStream`) now accept an Args object instead of positional arguments

### Added
- WebSocket Connection Registry — `getWebSocketConnectionInfoList()` on `ExchangeClient` and `Exchange` for querying active WebSocket connections, their status, and subscriptions
- `WebSocketConnectionTypeEnum` (Public, Trade, UserData) and `WebSocketConnectionInfo` types
- Human-readable labels for all WebSocket connections: `[Binance Futures] Public`, `[Bybit Linear] Public`, `[Binance Spot] Orders`, etc.
- `getConnectionInfoList()` on all public streams, `getConnectionInfo()` on trade/userData/private streams
- 1-second klines for Bybit via `TradeToKlineAggregator` — trade aggregation in `BybitPublicStream`
- `Kline.isClosed?: boolean` — kline close status from WebSocket
- `KlineInterval` — added `'1s'` literal
- `MarketTypeEnum` enum (Futures, Spot) and `MARKET_TYPE_LIST` constant
- Exported raw types: `BybitWebSocketKlineRaw`, `BybitPublicTradeDataRaw`, `BybitWebSocketMessageRaw`, `BybitKlineMessageRaw`, `BybitTradeMessageRaw`, `BinanceWebSocketKlineRaw`, `BinanceContinuousKlineMessageRaw`
- Exported normalizer functions: `normalizeBybitKlineWebSocketMessage`, `normalizeBinanceKlineWebSocketMessage`

### Fixed
- `normalizeBinanceKlineWebSocketMessage`: removed incorrect `?? true` fallback for `isClosed`

## [0.4.2] - 2026-03-15

### Breaking Changes
- `loadTradeSymbols()`: removed `shouldReload` parameter — method always fetches fresh data

### Changed
- `loadTradeSymbols()` now clears `tradeSymbols` Map before populating with fresh data
- `BinanceTradeStream` and `BybitTradeStream` log labels updated to `[Binance] Trade stream` / `[Bybit] Trade stream`

## [0.4.1] - 2026-03-14

### Added
- Structured logging: `ExchangeLogger` overloaded signatures `(contextObj, message)`
- API response validation: `BinanceBaseHttpClient` + `BybitHttpClient` throw `ExchangeError` on invalid responses
- `fetchAllInstrumentsInfo(category)` in `BybitHttpClient` with cursor pagination
- `triggerDirection` field in `CreateOrderWebSocketArgs`
- `BINANCE_ORDER_STATUS` mapping constant
- `exchangeLabel` abstract field + `getTradeSymbolOrWarn()` helper in `BaseExchangeClient`
- WebSocket error protection: try-catch in all WS message handlers
- Comprehensive WebSocket test suite (8 new test files, 76+ new tests)

### Changed
- Type extraction: 11 `.types.ts` files co-located with source modules
- `normalizeBinanceOrder()` uses `BINANCE_ORDER_STATUS` mapping
- `BybitTradeStream` returns minimal `Order` object (id + clientOrderId only)
- Bybit WebSocket auth uses `expires = Date.now() + 10000`
- `parseWebSocketMessage` throws descriptive error on invalid JSON

## [0.4.0] - 2026-03-14

### Breaking Changes
- `roundToStep()`, `amountToPrecision()`, `priceToPrecision()` now return `number` instead of `string`
- `ExchangeClient` interface: `amountToPrecision()` and `priceToPrecision()` return `number`
- `BaseExchangeClient`: fallback for unknown symbol returns raw `number` instead of `String(value)`

### Changed
- `BinanceBaseClient.buildBinanceOrderParams()`: wraps precision results in `String()` for API compatibility
- `BybitBaseClient.buildBybitOrderParams()`: wraps precision results in `String()` for API compatibility

## [0.3.3] - 2026-03-14

### Added
- `ExchangeError` custom error class (`src/errors/ExchangeError.ts`) with `code` and `exchange` fields for structured error handling
- `ExchangeError` exported from `src/index.ts`

### Changed
- `BinanceTradeStream`, `BybitTradeStream`, and `BybitHttpClient` now throw `ExchangeError` instead of plain `Error`

## [0.3.2] - 2026-03-13

### Added
- `isTradeWebSocketConnected()` and `connectTradeWebSocket()` methods on `ExchangeClient` interface
- `BinanceTradeStream` — WebSocket-based order execution for Binance (parity with Bybit)

### Internal
- Extracted `BybitBaseClient` — common base for `BybitLinear` and `BybitSpot`
- Extracted `BaseTradeStream<T>` — common base for `BinanceTradeStream` and `BybitTradeStream`
- Extracted `parseWebSocketMessage<T>()` — generic WebSocket parser replacing 7 duplicate functions
- Extracted `buildCategoryParams()` in `BybitHttpClient` — deduplicated 7 methods
- Extracted `buildOptionalSymbolParams()` in `BinanceBaseHttpClient` — deduplicated 4 methods
- `BaseExchangeClient`: futures-specific methods now have default `throw` implementations instead of `abstract`
- `BaseHttpClient`: extracted `executeRequest()` pattern for non-GET HTTP methods
- `BinanceBaseHttpClient`: extracted `signRequest()` method
- Shared test fixtures: `mockAxios.ts`, `mockTradeSymbol.ts`

## [0.3.1] - 2026-03-12

### Added
- HTTP keep-alive via `agentkeepalive` — TCP-соединения переиспользуются по умолчанию
- `httpsAgent` option in `ExchangeConfig` — custom HTTPS agent для всех HTTP-клиентов
- `FetchAllKlinesOptions` — настройки для `fetchAllKlines()`: `chunkSize`, `pauseBetweenChunksMs`, `trimLastKline`, `onChunkLoaded` callback
- `fetchKlines()` uses `klineLimit` as default `limit` when not specified

### Fixed
- ESLint check added to `yarn build` pipeline

## [0.3.0] - 2026-03-11

### Breaking Changes
- All enums renamed with `Enum` suffix: `ExchangeName` → `ExchangeNameEnum`, `OrderSide` → `OrderSideEnum`, `OrderType` → `OrderTypeEnum`, `MarginMode` → `MarginModeEnum`, `PositionSide` → `PositionSideEnum`, `TradeSymbolType` → `TradeSymbolTypeEnum`, `TimeInForce` → `TimeInForceEnum`, `PositionMode` → `PositionModeEnum`
- Expanded `Ticker` interface: added `lastPrice`, `openPrice`, `highPrice`, `lowPrice`, `priceChangePercent`, `volume`, `quoteVolume`; removed `close`, `percentage`
- Expanded `Order` interface: added `clientOrderId`, `timeInForce`, `avgPrice`, `stopPrice`, `filledAmount`, `filledQuoteAmount`, `reduceOnly`, `updatedTimestamp`
- Expanded `CreateOrderWebSocketArgs`: added `stopPrice`, `closePosition`, `workingType`, `positionSide`, `reduceOnly`, `timeInForce`, `clientOrderId`

### Added
- `WorkingTypeEnum` — `MarkPrice`, `ContractPrice`
- `OrderTypeEnum` expanded: `StopMarket`, `TakeProfitMarket`, `Stop`, `TakeProfit`, `TrailingStop`
- `fetchOrderHistory(symbol, options?)` method on `ExchangeClient` (Binance Futures implementation, stubs for others)
- Reverse mapping constants: `BINANCE_ORDER_TYPE_REVERSE`, `BINANCE_TIME_IN_FORCE`, `BINANCE_WORKING_TYPE`, `BYBIT_TIME_IN_FORCE`

## [0.2.0] - 2026-03-06

### Breaking Changes
- Renamed `Market` → `TradeSymbol`, `MarketBySymbol` → `TradeSymbolBySymbol`, `MarketFilter` → `TradeSymbolFilter`, `MarketType` → `TradeSymbolType`
- Renamed `loadMarkets()` → `loadTradeSymbols()`, property `markets` → `tradeSymbols`
- Renamed `FetchKlinesArgs` → `FetchPageWithLimitArgs`
- Renamed Kline fields: `open` → `openPrice`, `high` → `highPrice`, `low` → `lowPrice`, `close` → `closePrice`, `quoteVolume` → `quoteAssetVolume`, `trades` → `numberOfTrades`
- Added Kline fields: `takerBuyBaseAssetVolume`, `takerBuyQuoteAssetVolume`

### Added
- `FundingRateHistory` type and `fetchFundingRateHistory()` method (Binance Futures)
- `BinanceFundingRateHistoryRaw` type and `normalizeBinanceFundingRateHistory()` normalizer
- ESLint integration with TypeScript support (`eslint.config.mjs`)
- `yarn lint` script — runs ESLint on `src/` and `test/`
- ESLint check added to `prepublishOnly` pipeline

### Fixed
- Unused imports in WebSocket streams (`Kline`, `isBybitPongResponse`)
- `test/tsconfig.json`: added `"node"` to `types` for `console` support in smoke tests

### Internal
- Code style alignment across all source and test files
- All abbreviations expanded (`opts` → `options`, etc.)

## [0.1.2] - 2026-03-03

### Added
- Test suite: 204 tests (Jest + ts-jest) covering auth, HTTP clients, normalizers, WebSocket utils, exchange clients, precision formatting, and public exports
- HTTP retry for GET requests with exponential backoff
- `package.json` exports map and `sideEffects: false` for tree-shaking support
- Test gate in `prepublishOnly` script

### Fixed
- README: corrected Kline field names (`openTimestamp`/`closeTimestamp`), Map API for markets, `FetchKlinesArgs` parameter type

### Internal
- Utility modules: `crypto.ts`, `httpParams.ts`, `klineLoader.ts`
- WebSocket helpers: `binanceWsUtils.ts`, `bybitWsUtils.ts`
- Base classes: `BaseExchangeClient`, `BinanceBaseClient`, `BinanceBaseHttpClient`

## [0.1.0] - 2026-02-25

### Added
- Initial release of @solncebro/exchange-engine
- Unified API for Binance and Bybit
- Support for Binance Spot and Futures markets
- Support for Bybit Spot and Linear Perpetual markets
- REST API endpoints:
  - `loadMarkets()` — fetch and cache market information
  - `fetchTickers()` — get current prices for all symbols
  - `fetchKlines()` — historical candlestick data
  - `fetchBalance()` — account balance
  - `fetchPosition()` — futures position info (futures only)
  - `createOrderWs()` — place orders via WebSocket
  - `setLeverage()` — adjust position leverage (futures only)
  - `setMarginMode()` — isolated or cross margin (futures only)
- WebSocket subscriptions:
  - Real-time kline updates (`subscribeKlines()`)
  - Ticker price updates (Binance Futures)
- Type-safe unified types:
  - `Kline` — candlestick data
  - `Ticker` — current price and 24h change
  - `Position` — futures position details
  - `Order` — placed order info
  - `Market` — market metadata
  - `Balance` — account balance
- Automatic WebSocket reconnection with exponential backoff
- Structured logging via custom logger interface
- Price and amount precision formatting
- Error normalization across exchanges

### Internal
- Separate HTTP clients for each exchange
- Exchange-specific normalizers (Binance and Bybit)
- Public and private WebSocket streams
- Auth utilities (HMAC signing, headers)
- Four exchange implementations: BinanceFutures, BinanceSpot, BybitLinear, BybitSpot
- Factory pattern via unified `Exchange` entry point

### Notes
- Binance spot and futures use separate rate limits
- Bybit combines spot and linear in single unified API
- Public endpoints (markets, klines) do not require API keys
- Private endpoints (balance, position, orders) require valid credentials
- WebSocket subscriptions are stateless and can be re-established on reconnect

[0.14.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.14.0
[0.13.1]: https://github.com/solncebro/exchange-engine/releases/tag/v0.13.1
[0.13.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.13.0
[0.12.1]: https://github.com/solncebro/exchange-engine/releases/tag/v0.12.1
[0.12.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.12.0
[0.11.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.11.0
[0.10.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.10.0
[0.9.1]: https://github.com/solncebro/exchange-engine/releases/tag/v0.9.1
[0.9.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.9.0
[0.8.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.8.0
[0.6.2]: https://github.com/solncebro/exchange-engine/releases/tag/v0.6.2
[0.6.1]: https://github.com/solncebro/exchange-engine/releases/tag/v0.6.1
[0.6.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.6.0
[0.5.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.5.0
[0.4.2]: https://github.com/solncebro/exchange-engine/releases/tag/v0.4.2
[0.4.1]: https://github.com/solncebro/exchange-engine/releases/tag/v0.4.1
[0.4.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.4.0
[0.3.3]: https://github.com/solncebro/exchange-engine/releases/tag/v0.3.3
[0.3.2]: https://github.com/solncebro/exchange-engine/releases/tag/v0.3.2
[0.3.1]: https://github.com/solncebro/exchange-engine/releases/tag/v0.3.1
[0.3.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.3.0
[0.2.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.2.0
[0.1.2]: https://github.com/solncebro/exchange-engine/releases/tag/v0.1.2
[0.1.0]: https://github.com/solncebro/exchange-engine/releases/tag/v0.1.0
