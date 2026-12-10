# UniBook Publisher: frontend

SPA веб-клієнт платформи UniBook Publisher, побудований на базі React 19, TypeScript та Vite. Клієнт забезпечує графічний інтерфейс для супроводу повного життєвого циклу рукописів: подання автором, редактура, версіонування правок, дизайн обкладинок, підтвердження фінансових контрактів та сповіщення.

## 1. Технологічний стек

| **Категорія**                    | **Технологія / Бібліотека**                           | **Опис**                                              |
| -------------------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| Core Framework                   | React 19, TypeScript 6, Vite 8                        | Базовий каркас застосунку та швидка збірка (ESM)      |
| Архітектура                      | Feature-Sliced Design (FSD)                           | Модульна структура з суворими межами між шарами       |
| Маршрутизація                    | React Router v8                                       | Клієнтський роутинг із підтримкою захищених роутів    |
| Стейт-менеджмент & Data Fetching | TanStack Query v5 (React Query)                       | Асинхронний кеш, автоматичний рефетч, обробка помилок |
| API Клієнт                       | openapi-fetch + openapi-typescript                    | Строго типізований HTTP-клієнт на основі OpenAPI v3   |
| Форми та валідація               | React Hook Form, Zod, @hookform/resolvers             | Продуктивна робота з формами без зайвих ререндерів    |
| UI & Стилізація                  | Tailwind CSS v4, Radix UI, Lucide Icons               | Адаптивний дизайн, accessibility примітиви та іконки  |
| Сповіщення (Toast)               | Sonner                                                | Легкі та анімовані глобальні UI-сповіщення            |
| Тестування & Dev Tools           | Vitest, Testing Library, MSW                          | Юніт/інтеграційні тести та мокування API-запитів      |
| Лінтинг та якість коду           | ESLint 10 (Flat Config), Prettier, Husky, lint-staged | Автоматична перевірка коду перед кожним комітом       |

## 2. Архітектурний підхід (FSD)

Проєкт дотримується методології Feature-Sliced Design, що забезпечує високу масштабованість, модульність та легку підтримку коду.

### 2.1. Опис шарів

Код розміщено у паці `src/` і розділено на суворі шари відповідно до їхньої відповідальності:

- `app/` — Точка входу в застосунок. Містить глобальні провайдери (`AppProviders`, `query-client`), конфігурацію роутера (`router.tsx`), глобальні стилі та ініціалізаційну логіку (`App.tsx`).
- `pages/` — Композиційний шар сторінок (`LoginPage`, `RegisterPage`, `ManuscriptsPage`, `ManuscriptDetailsPage`, `ChapterPreviewPage`, `ContractsPage`, `CoverAiAnalysisPage`, `UsersPage`, `GenresPage`, `NotificationsPage`, `ProfilePage` тощо).
- `widgets/` — Великі самостійні блоки інтерфейсу (`header`, `footer`, `layouts/MainLayout`).
- `features/` — Ізольовані бізнес-фічі користувача (`auth` — логін, реєстрація, `ProtectedRoute`, `GuestRoute`, `RoleGuard`).
- `entities/` — Бізнес-сутності домену (`chapter`, `contract`, `genre`, `manuscript`, `notification`, `user`) з їхніми `api/` (React Query хуки), `model/` (хелпери) та `ui/` (бейджі статусів тощо).
- `shared/` — Перевикористовуваний код, що не прив'язаний до конкретного бізнес-домену:
  - `api/` — Інстанс `apiClient`, обробка RFC 9457 `ProblemDetail`, автозгенерований `schema.d.ts`, `auth-tokens`, `multipart`, `storage`.
  - `ui/` — Базові UI-компоненти (дизайн-система на основі Radix UI / Shadcn: `Button`, `DocumentPreviewCard` тощо).
  - `lib/` — Допоміжні утиліти (`notify-error`, `form-errors`, `date`, `utils`).
  - `config/` — Глобальні конфігурації та змінні оточення (`env.ts`).
  - `types/` — Загальні TypeScript-типи.

### 2.2. Правило однонаправленого потоку залежностей

Залежності імпортуються виключно зверху вниз:

**app** → **pages** → **widgets** → **features** → **entities** → **shared**

Модуль із нижчого шару ніколи не може імпортувати код із вищого шару (наприклад, `shared` не може імпортувати з `features`). Кожна фіча або компонент взаємодіє з іншими лише через публічний інтерфейс — `index.ts`. Дотримання цих правил гарантується плагіном `eslint-plugin-import-x`.

## 3. Ключові технічні рішення

### 3.1. Типізація API без кодогенерації методів

Замість важких генераторів REST-клієнтів використовується легка зв'язка openapi-fetch та openapi-typescript:

1. На основі OpenAPI v3 специфікації бекенду команда `pnpm api:generate` автоматично оновлює файл `src/shared/api/schema.d.ts`
2. `apiClient` підхоплює згенеровані TS-типи schema. Всі HTTP-запити (`POST`, `GET`, `PUT`, `DELETE`), їхні Query/Path параметри та Request/Response Body мають 100% автодоповнення та строгу перевірку типів на етапі компіляції.

### 3.2. Керування станом та кешуванням (TanStack Query v5)

Для збереження асинхронного стану бекенду використовується TanStack Query v5:

- Глобальна обробка помилок (Global Error Interceptors): У `QueryCache` та `MutationCache` перехоплюються мережеві помилки. Помилки RFC 9457 (`ApiError`) автоматично транслюються у пласкі тости через бібліотеку `Sonner`.
- Пригнічення тостів (`silent: true`): За допомогою TypeScript Module Augmentation розширено глобальний інтерфейс `Register`:

```typescript
declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { silent?: boolean };
    mutationMeta: { silent?: boolean };
  }
}
```

Це дозволяє передавати `meta: { silent: true }` у локальних формах (наприклад, при логіні/реєстрації), де помилки виводяться безпосередньо під інпутами без створення спаму глобальних тостів.

### 3.3. Безпека авторизації

Система реалізує безпечну гібридну модель авторизації:

- **Access Token**: Передається у відповіді API і зберігається у пам'яті фронтенду. Автоматично підставляється у заголовок `Authorization: Bearer <token>` під час кожного запиту.
- **Refresh Token**: Зберігається у захищених httpOnly cookie з обмеженим шляхом (`path=/api/v1/auth`, `SameSite=Lax`). Браузер самостійно надсилає куку при виклику `/refresh` та `/logout`, що повністю захищає токен від XSS-атак.
- **Single-Flight Refresh**: Якщо під час виконання запиту Access Token виявляється протермінованим (HTTP 401), HTTP-клієнт ставить поточні запити на паузу, проводить одиночне оновлення пари токенів через `/api/v1/auth/refresh` та прозоро повторює вихідні запити.

## 4. Структура проєкту

```
frontend/
├── .husky/                   # Git hooks (pre-commit перевірки)
├── public/                   # Статичні файли
├── src/
│   ├── app/                  # Точка входу, роутер, провайдери
│   │   ├── providers/        # QueryProvider, AuthProvider
│   │   ├── App.tsx           # Кореневий компонент
│   │   └── router.tsx        # Конфігурація React Router v8
│   ├── widgets/              # Композиційні віджети (header, footer, layouts)
│   ├── features/             # Ізольовані бізнес-фічі
│   │   └── auth/             # Фіча автентифікації та роут-гардів
│   ├── entities/             # Бізнес-сутності (chapter, contract, genre, manuscript, notification, user)
│   ├── pages/                # Сторінки додатка (ManuscriptsPage, ChapterPreviewPage, ContractsPage, ...)
│   └── shared/               # Перевикористовувані ресурси
│       ├── api/              # apiClient, schema.d.ts, problem-detail
│       ├── config/           # Змінні оточення та константи
│       ├── lib/              # Утиліти (notify-error, form-error)
│       ├── types/            # Спільні TS-типи
│       ├── ui/               # Базові UI компоненти (Button, Input, Card, ...)
│       ├── index.css         # Tailwind CSS v4 імпорти
│       └── main.tsx          # Рендер у DOM
├── .env.example              # Шаблон змінних середовища
├── eslint.config.js          # Конфігурація ESLint 10 (Flat Config)
├── package.json              # Залежності та скрипти
├── tsconfig.json             # Налаштування TypeScript (Strict Mode)
└── vite.config.ts            # Конфігурація Vite 8
```

## 5. Налаштування та запуск

### 5.1. Вимоги

- **Node.js**: `^24.0.0` (версія зафіксована у `.nvmrc`)
- **pnpm**: `>=10.0.0` (зафіксовано у `packageManager`)

### 5.2. Інсталяція та локальний запуск

1. Клонувати репозиторій та встановити залежності:

```bash
git clone https://github.com/UniBook-Publisher/frontend.git
cd frontend
pnpm install
```

2. Підготувати змінні середовища:

```bash
cp .env.example .env
```

3. Запустити Dev-сервер:

```bash
pnpm dev
```

Додаток буде доступний за адресою http://localhost:3000. Усі запити на `/api` автоматично проксуються на бекенд http://localhost:8080 завдяки конфігурації Vite proxy.

## 6. Доступні CLI Скрипти

| **Скрипт**        | **Опис**                                                        |
| ----------------- | --------------------------------------------------------------- |
| pnpm dev          | Запуск локального розробницького сервера Vite                   |
| pnpm build        | Перевірка типів (tsc -b) та підготовка production-збірки        |
| pnpm preview      | Локальний перегляд згенерованої production-збірки               |
| pnpm lint         | Перевірка коду ESLint із використанням кешування                |
| pnpm typecheck    | Запуск суворого контролю типів TypeScript                       |
| pnpm format       | Автоматичне форматування коду за допомогою Prettier             |
| pnpm format:check | Перевірка форматування коду (використовується в CI)             |
| pnpm api:generate | Автоматичне оновлення TypeScript-схеми API з локального бекенду |

## 7. Контроль якості та Git Hooks

У проєкті налаштовано багаторівневу систему контролю якості:

- **ESLint 10 (Flat Config)** перевіряє дотримання React Hooks, A11y (доступність), правильність імпортів та правила архітектурних меж FSD.
- **Husky + lint-staged**: При виконанні `git commit` автоматично запускаються перевірки `eslint --fix` та `prettier --write` виключно для змінених файлів (staged files). Запушити недотриманий код у репозиторій неможливо.
- Автоматизований CI-пайплайн на базі GitHub Actions виконує суворий лінтинг, перевірку типів і збірку проєкту, а також проводить автоматичний аналіз вразливостей та якості коду через SonarCloud при кожному push чи Pull Request.
