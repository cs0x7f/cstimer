# csTimer на Windows

[English instructions](WINDOWS.en.md)

Для статической версии нужны Node.js 24.2+ и браузер. Из корня репозитория в PowerShell выполните

```powershell
node scripts/build.mjs
node scripts/serve.mjs
```

Откройте http://localhost:8080/cstimer1/ и для остановки нажмите Ctrl+C в терминале.
После изменения исходников повторите сборку и обновите страницу. При обновлении service worker может понадобиться повторная загрузка.
В меню скрамблов выберите «Скваер» → «OBL». Кнопка с числом кейсов открывает фильтр. Нажмите «Решение», чтобы свериться с алгоритмом. Результат попадёт в текущую сессию.
Данные хранятся в браузере отдельно для каждого источника. Для переноса между localhost и Pages используйте экспорт и импорт файла csTimer. Перед импортом сохраните резервную копию.

Для проверки в отдельном профиле Edge выполните

```powershell
npm.cmd install --prefix "$env:TEMP\cscheck" --no-save --ignore-scripts playwright-core@1.66.1
$env:NODE_PATH = "$env:TEMP\cscheck\node_modules"
node scripts/check.mjs
node scripts/check.mjs https://cod-pri9mus.github.io/cstimer1/
```

## Сборка и архитектура

- GitHub Actions при push в master вызывает make local. Сборка читает списки timerSrc и timerExtSrc из Makefile и создаёт dist/local. В Actions перед публикацией запускается браузерный тест. Прежняя цель с PHP и Closure доступна через make local-php.
- Статический вариант использует локализации src/lang, относительные пути и тот же JS для страницы и Worker. PHP-службы хранения данных на Pages не запускаются.
- kernel.js управляет свойствами и сигналами. stats/stats.js хранит параметры сессии в sessionData и связывает время со скрамблом. lib/storage.js работает с IndexedDB и localStorage, export.js отвечает за перенос данных.

## Тренировка алгоритмов

Выберите «Скваер», «3х3х3» или категорию FTO («ОВГ»), затем набор во втором меню. Фильтр открывается по числу кейсов. Для просмотра позиции включите «Инструменты» → «Нарисовать скрамбл». [Список наборов, правила AUF и проверка](mod1.md).
