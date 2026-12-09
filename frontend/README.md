# ShiftTeam frontend

Фронтенд ShiftTeam: React 19 + Vite + TypeScript, дизайн-система Astryx 0.7.20,
3D-вьюер на three.js.

## Запуск

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # сборка в dist/
```

Бэкенд подключается через относительные пути `/api/...` (в режиме разработки
проксируется через Vite, при необходимости можно задать `VITE_DEV_API_TARGET` или
`VITE_API_BASE_URL`). Модели и 2D-схемы загружаются по относительным путям
`/models/...` и `/images/...`; если API недоступен, используется фолбэк из `public/`.

## Структура

```text
src/
  pages/          маршруты: /, /instruction/:id, /catalog, /profile, /about, 404
  components/     карточки каталога, силуэты моделей, шапка, ссылки
  data/           типы, каталог моделей, настройки и загрузка данных
  viewer/         3D-вьюер: загрузка GLB, микшер анимации, X-ray и выбор деталей
  theme/          тема «Ночной капот» поверх Astryx neutral, переключатель темы
  themes/neutral/ исходники темы neutral (astryx theme eject)
public/
  images/         2D-схемы шагов: step1.jpg … step6_finish.jpg
  models/         engine_vaz2107.glb и parts.json (манифест деталей)
  draco/          декодер Draco
```

## Связь шага с анимацией

`public/models/parts.json` хранит `steps` — диапазоны кадров клипа
`spark_plug_replacement` (24 fps, кадры 1…440) по одному на шаг инструкции.
Вьюер проигрывает диапазон активного шага один раз и останавливается на его последнем кадре.

## Тема

Тема настроена поверх `src/themes/neutral` в `src/theme/shiftTeamTheme.ts`
(палитра «Ночной капот» и шрифты `Unbounded` / `Manrope`). Цвета в компонентах
используются только через токены темы.
