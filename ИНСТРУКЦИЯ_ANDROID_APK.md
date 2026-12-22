# Сборка Android-приложения «Стимул» (.APK)

В веб-среде AI Studio нет Java JDK и Android SDK, поэтому скомпилировать файл `.apk` прямо здесь технически невозможно. Ниже — два готовых способа получить настоящий установочный `.apk` за пару минут.

---

## Способ 1. Автономный офлайн-.APK через GitHub Actions (рекомендуется)

В проект уже добавлены готовые файлы:
- `capacitor.config.json` — настройки Android-приложения (`ru.stimul.app`, «Стимул»).
- `.github/workflows/build-android-apk.yml` — автоматическая облачная сборка `.apk` с разрешением на камеру и иконкой «Стимул».

Такой APK содержит весь интерфейс внутри себя и **работает полностью без интернета** (критерии, образцы, локальное хранилище, камера, экспорт Excel/ZIP/PDF).

### Как собрать:
1. Экспортируйте проект в свой репозиторий GitHub.
2. Откройте репозиторий на GitHub → вкладка **Actions**.
3. Выберите workflow **Build Android APK** → нажмите **Run workflow** (или просто отправьте коммит в ветку `main`).
4. Через 3–4 минуты в разделе **Artifacts** появится файл **`Stimul-Android-APK`** — скачайте его, распакуйте и установите `Stimul-Android.apk` на телефон Android (при установке разрешите «Установку из неизвестных источников»).

---

## Способ 2. Самый быстрый через PWABuilder (без GitHub)

Подходит, если приложение уже опубликовано по постоянной HTTPS-ссылке.

1. Опубликуйте приложение в AI Studio (кнопка **Publish**), чтобы получить постоянный публичный URL.
2. Откройте [https://www.pwabuilder.com](https://www.pwabuilder.com).
3. Вставьте публичную ссылку на сайт → нажмите **Start**.
4. Выберите **Android** → **Package for stores** → скачайте готовый архив с `.apk` и `.aab`.

---

## Способ 3. Локально на компьютере с Android Studio

Если на вашем ПК установлены **Node.js 22+**, **Java 21** и **Android Studio**:

```bash
npm install
npm run build
npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

В Android Studio выберите **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
