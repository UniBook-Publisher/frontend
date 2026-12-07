import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { useLoginMutation } from '@/features/auth';
import { ApiError } from '@/shared/api/problem-detail';
import { applyApiErrorToForm } from '@/shared/lib/form-errors';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type LoginFormValues = {
  email: string;
  password: string;
};

const inputBaseClassName =
  'flex h-10 w-full rounded-md border border-input bg-transparent px-3.5 text-sm text-foreground transition-colors ' +
  'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const inputErrorClassName =
  'border-destructive enabled:hover:border-destructive focus-visible:border-destructive ' +
  'focus-visible:ring-destructive/20';

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    mode: 'onTouched',
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const loginMutation = useLoginMutation();

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values, {
      onError: (error) => {
        applyApiErrorToForm(error, setError);
      },
    });
  };

  const isLoading = loginMutation.isPending;
  const isInvalidCredentials =
    loginMutation.error instanceof ApiError && loginMutation.error.problem.status === 401;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-95 space-y-6">
        {/* Логотип */}
        <div className="flex justify-center">
          <img
            src="/brand-icon.svg"
            alt="UniBook Publisher"
            width={216}
            height={148}
            className="h-37 w-54 object-contain select-none"
          />
        </div>

        {/* Заголовок */}
        <h1 className="text-center text-2xl font-bold tracking-tight text-primary">Увійти</h1>

        {/* Блок помилки */}
        {loginMutation.isError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-muted px-4 py-3 text-center"
          >
            <p className="text-sm font-semibold text-destructive">Не вдалося увійти в систему</p>
            <p className="mt-0.5 text-xs text-foreground">
              {isInvalidCredentials
                ? 'Неправильний email або пароль.'
                : loginMutation.error.message || 'Спробуйте ще раз пізніше.'}
            </p>
          </div>
        )}

        {/* Форма */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          <div className="space-y-1">
            <label htmlFor="email" className="sr-only">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Email"
              disabled={isLoading}
              aria-invalid={Boolean(errors.email)}
              className={cn(inputBaseClassName, errors.email && inputErrorClassName)}
              {...register('email', {
                required: "Email є обов'язковим",
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Некоректний формат email',
                },
              })}
            />
            {errors.email && (
              <p className="text-[11px] font-medium text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="password" className="sr-only">
              Пароль
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Пароль"
                disabled={isLoading}
                aria-invalid={Boolean(errors.password)}
                className={cn(inputBaseClassName, 'pr-10', errors.password && inputErrorClassName)}
                {...register('password', {
                  required: "Пароль є обов'язковим",
                })}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Приховати пароль' : 'Показати пароль'}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-primary"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-[11px] font-medium text-destructive">{errors.password.message}</p>
            )}
          </div>

          <div className="flex justify-center pt-1">
            <Button
              type="submit"
              variant="accent"
              className="h-9 rounded-full px-10 font-medium"
              disabled={isLoading}
            >
              {isLoading ? 'Вхід...' : 'Увійти'}
            </Button>
          </div>
        </form>

        {/* Перехід до реєстрації */}
        <p className="text-center text-xs text-foreground">
          Немає акаунта?{' '}
          <Link
            to="/register"
            className="font-semibold text-foreground transition-colors hover:text-primary"
          >
            Зареєструватися
          </Link>
        </p>
      </div>
    </main>
  );
}
