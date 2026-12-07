import { Eye, EyeOff, X } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';

import { useRegisterMutation } from '@/features/auth';
import { ApiError } from '@/shared/api/problem-detail';
import type { components } from '@/shared/api/schema';
import { applyApiErrorToForm } from '@/shared/lib/form-errors';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type RegisterFormValues = components['schemas']['RegisterRequest'];

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BIO_LENGTH = 1000;

const inputBaseClassName =
  'flex h-10 w-full rounded-md border border-input bg-transparent px-3.5 text-sm text-foreground transition-colors ' +
  'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const inputErrorClassName =
  'border-destructive enabled:hover:border-destructive focus-visible:border-destructive ' +
  'focus-visible:ring-destructive/20';

export function RegisterPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [showPassword, setShowPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    trigger,
    control,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    mode: 'onTouched',
    defaultValues: {
      email: '',
      password: '',
      display_name: '',
      bio: '',
      preferred_locale: 'uk-UA',
    },
  });

  const bioValue = useWatch({ control, name: 'bio' }) ?? '';
  const registerMutation = useRegisterMutation();

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const handleAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Підтримуються лише формати JPG, PNG або WEBP');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Максимальний розмір фото — 2 МБ');
      event.target.value = '';
      return;
    }

    setAvatarError(null);
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    setAvatarError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleNextStep = async () => {
    const isStepValid = await trigger(['email', 'password']);
    if (isStepValid) {
      setStep(2);
    }
  };

  const onSubmit = (values: RegisterFormValues) => {
    registerMutation.mutate(
      {
        data: {
          ...values,
          display_name: values.display_name.trim(),
          bio: values.bio?.trim() || undefined,
        },
        avatar: avatarFile,
      },
      {
        onError: (error) => {
          applyApiErrorToForm(error, setError);
          if (
            error instanceof ApiError &&
            (error.problem.status === 409 ||
              (typeof error.problem.errors === 'object' &&
                error.problem.errors !== null &&
                ('email' in error.problem.errors || 'password' in error.problem.errors)))
          ) {
            setStep(1);
          }
        },
      },
    );
  };

  const isLoading = registerMutation.isPending;
  const isConflict =
    registerMutation.error instanceof ApiError && registerMutation.error.problem.status === 409;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-95 space-y-6">
        {step === 1 ? (
          <>
            {/* Логотип і привітання */}
            <div className="space-y-3 text-center">
              <div className="flex justify-center">
                <img
                  src="/brand-icon.svg"
                  alt="UniBook Publisher"
                  width={216}
                  height={148}
                  className="h-37 w-54 object-contain select-none"
                />
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-primary">
                  Вітаємо в UniBook
                </h1>
                <p className="text-xs text-foreground">Приєднуйтеся та почніть книжкову історію!</p>
              </div>
            </div>

            {/* Помилка сервера */}
            {registerMutation.isError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-muted px-4 py-3 text-center"
              >
                <p className="text-sm font-semibold text-destructive">Не вдалося створити акаунт</p>
                <p className="mt-0.5 text-xs text-foreground">
                  {isConflict
                    ? 'Користувач із таким email вже зареєстрований.'
                    : registerMutation.error.message ||
                      'Перевірте введені дані та спробуйте ще раз.'}
                </p>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleNextStep();
              }}
              className="space-y-3.5"
              noValidate
            >
              {/* Email */}
              <div className="space-y-1">
                <label htmlFor="email" className="sr-only">
                  Адреса електронної пошти
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Введіть адресу ел. пошти"
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.email)}
                  className={cn(inputBaseClassName, errors.email && inputErrorClassName)}
                  {...register('email', {
                    required: 'Введіть адресу електронної пошти',
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Некоректний формат електронної пошти',
                    },
                  })}
                />
                {errors.email && (
                  <p className="text-[11px] font-medium text-destructive">{errors.email.message}</p>
                )}
              </div>

              {/* Пароль */}
              <div className="space-y-1">
                <label htmlFor="password" className="sr-only">
                  Пароль
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Створіть пароль"
                    disabled={isLoading}
                    aria-invalid={Boolean(errors.password)}
                    className={cn(
                      inputBaseClassName,
                      'pr-10',
                      errors.password && inputErrorClassName,
                    )}
                    {...register('password', {
                      required: 'Створіть пароль',
                      minLength: {
                        value: 8,
                        message: 'Пароль має містити щонайменше 8 символів',
                      },
                    })}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Приховати пароль' : 'Показати пароль'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-primary"
                  >
                    {showPassword ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-[11px] font-medium text-destructive">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div className="flex justify-center pt-1">
                <Button
                  type="submit"
                  variant="accent"
                  className="h-9 rounded-full px-8 font-medium"
                >
                  Продовжити
                </Button>
              </div>
            </form>

            <p className="text-center text-xs text-foreground">
              У вас вже є обліковий запис?{' '}
              <Link
                to="/login"
                className="font-semibold text-foreground transition-colors hover:text-primary"
              >
                Увійти
              </Link>
            </p>
          </>
        ) : (
          <>
            {/* Заголовок 2-го етапу без логотипа */}
            <h1 className="text-left text-2xl font-bold tracking-tight text-foreground">
              Створення профілю
            </h1>

            {/* Помилка сервера */}
            {registerMutation.isError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-muted px-4 py-3 text-center"
              >
                <p className="text-sm font-semibold text-destructive">
                  Не вдалося створити профіль
                </p>
                <p className="mt-0.5 text-xs text-foreground">
                  {registerMutation.error.message || 'Перевірте введені дані та спробуйте ще раз.'}
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {/* Аватар */}
              <div className="flex flex-col items-center gap-2.5">
                <div className="relative">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Завантажити фото профілю"
                    className="group relative flex size-48 items-center justify-center overflow-hidden rounded-full bg-card transition-colors focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none disabled:opacity-50"
                  >
                    {/* Кастомна пунктирна рамка */}
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 size-full text-input transition-colors group-hover:text-primary"
                    >
                      <circle
                        cx="50%"
                        cy="50%"
                        r="calc(50% - 1.5px)"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeDasharray="8 10"
                      />
                    </svg>

                    {avatarPreviewUrl && (
                      <img
                        src={avatarPreviewUrl}
                        alt="Попередній перегляд аватара"
                        className="size-full object-cover"
                      />
                    )}
                  </button>

                  {avatarPreviewUrl && !isLoading && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      aria-label="Видалити фото"
                      className="absolute top-0.5 right-0.5 flex size-6 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-xs transition-colors hover:border-destructive hover:text-destructive"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-medium text-foreground transition-colors hover:text-primary disabled:opacity-50"
                >
                  Завантажити фото профілю
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                />

                {avatarError && (
                  <p className="text-center text-[11px] font-medium text-destructive">
                    {avatarError}
                  </p>
                )}
              </div>

              {/* Ім'я */}
              <div className="space-y-1">
                <label htmlFor="display_name" className="sr-only">
                  Ваше ім'я
                </label>
                <input
                  id="display_name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ваше ім'я"
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.display_name)}
                  className={cn(inputBaseClassName, errors.display_name && inputErrorClassName)}
                  {...register('display_name', {
                    required: 'Введіть ім’я користувача, яке буде відображатися у профілі',
                    minLength: {
                      value: 2,
                      message: 'Введіть ім’я користувача, яке буде відображатися у профілі',
                    },
                  })}
                />
                {errors.display_name ? (
                  <p className="text-[11px] font-medium text-destructive">
                    {errors.display_name.message}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Ім'я, яке буде відображатися у вашому профілі
                  </p>
                )}
              </div>

              {/* Про себе */}
              <div className="space-y-1">
                <label htmlFor="bio" className="sr-only">
                  Про себе
                </label>
                <textarea
                  id="bio"
                  rows={3}
                  maxLength={MAX_BIO_LENGTH}
                  placeholder="Про себе (не обов'язково)"
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.bio)}
                  className={cn(
                    'flex w-full resize-none rounded-md border border-input bg-transparent px-3.5 py-2.5 text-sm ' +
                      'text-foreground transition-colors ' +
                      'enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
                      'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 ' +
                      'focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                    errors.bio && inputErrorClassName,
                  )}
                  {...register('bio', {
                    maxLength: {
                      value: MAX_BIO_LENGTH,
                      message: `Максимум ${MAX_BIO_LENGTH} символів`,
                    },
                  })}
                />
                <div className="flex items-center justify-between">
                  {errors.bio ? (
                    <p className="text-[11px] font-medium text-destructive">{errors.bio.message}</p>
                  ) : (
                    <span />
                  )}
                  <span className="text-[11px] text-muted-foreground">
                    {bioValue.length}/{MAX_BIO_LENGTH}
                  </span>
                </div>
              </div>

              {/* Мова інтерфейсу */}
              <div>
                <label htmlFor="preferred_locale" className="sr-only">
                  Мова інтерфейсу
                </label>
                <select
                  id="preferred_locale"
                  disabled={isLoading}
                  className={cn(inputBaseClassName, 'bg-background')}
                  {...register('preferred_locale')}
                >
                  <option value="uk-UA">Українська (uk-UA)</option>
                </select>
              </div>

              {/* Кнопки дій */}
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  type="submit"
                  variant="accent"
                  className="h-9 rounded-full px-6 font-medium"
                  disabled={isLoading}
                >
                  {isLoading ? 'Реєстрація...' : 'Зареєструватися'}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-full border-input bg-background px-6 font-medium text-foreground hover:bg-muted"
                  disabled={isLoading}
                  onClick={() => setStep(1)}
                >
                  Повернутися назад
                </Button>
              </div>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
