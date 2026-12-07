import { Eye, EyeOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { type StaffCreatePayload, useCreateStaffMutation } from '@/entities/user/api/use-users';
import { ROLE_LABELS, type UserRole } from '@/entities/user/model/user-helpers';
import { ApiError } from '@/shared/api/problem-detail';
import { applyApiErrorToForm } from '@/shared/lib/form-errors';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type CreateStaffModalProps = {
  onClose: () => void;
};

const STAFF_ROLES: UserRole[] = [
  'EDITOR',
  'DESIGNER',
  'CHIEF_EDITOR',
  'ACCOUNTANT',
  'ADMIN',
  'AUTHOR',
];

const MAX_BIO_LENGTH = 1000;

const inputBaseClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground transition-colors ' +
  'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
  'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

const inputErrorClassName =
  'border-destructive enabled:hover:border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20';

export function CreateStaffModal({ onClose }: CreateStaffModalProps) {
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<StaffCreatePayload>({
    mode: 'onTouched',
    defaultValues: {
      display_name: '',
      email: '',
      password: '',
      role: 'EDITOR',
      preferred_locale: 'uk-UA',
      bio: '',
    },
  });

  const bioValue = useWatch({ control, name: 'bio' }) ?? '';
  const createStaffMutation = useCreateStaffMutation();
  const isSubmitting = createStaffMutation.isPending;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSubmitting, onClose]);

  const onSubmit = (values: StaffCreatePayload) => {
    createStaffMutation.mutate(
      {
        ...values,
        display_name: values.display_name.trim(),
        email: values.email.trim(),
        bio: values.bio?.trim() || undefined,
      },
      {
        onSuccess: (createdUser) => {
          toast.success(
            `Обліковий запис для «${createdUser?.display_name || values.display_name}» створено`,
          );
          onClose();
        },
        onError: (error) => {
          applyApiErrorToForm(error, setError);
          if (error instanceof ApiError && error.problem.status === 409) {
            setError('email', {
              type: 'server',
              message: 'Користувач із такою електронною поштою вже існує',
            });
          }
        },
      },
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрити вікно"
        disabled={isSubmitting}
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-primary/25 backdrop-blur-[2px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-staff-modal-title"
        className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-7"
      >
        <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-background p-6 shadow-xl sm:p-7">
          {/* Шапка попапу */}
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 id="create-staff-modal-title" className="text-lg font-bold text-primary">
                Новий співробітник
              </h2>
              <p className="text-xs text-muted-foreground">
                Створіть обліковий запис працівника видавництва та оберіть його роль у системі.
              </p>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              aria-label="Закрити вікно"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50"
            >
              <X className="size-4" />
            </button>
          </div>

          {createStaffMutation.isError &&
            !(
              createStaffMutation.error instanceof ApiError &&
              createStaffMutation.error.problem.status === 409
            ) && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-destructive/40 bg-muted px-4 py-2.5 text-xs text-destructive"
              >
                {createStaffMutation.error.message || 'Не вдалося створити обліковий запис'}
              </div>
            )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Ім'я */}
              <div className="space-y-1">
                <label
                  htmlFor="staff-display-name"
                  className="block text-xs font-medium text-primary"
                >
                  Ім'я та прізвище
                </label>
                <input
                  id="staff-display-name"
                  type="text"
                  placeholder="Олена Коваленко"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.display_name)}
                  className={cn(inputBaseClassName, errors.display_name && inputErrorClassName)}
                  {...register('display_name', {
                    required: "Введіть ім'я співробітника",
                    minLength: {
                      value: 2,
                      message: "Ім'я має містити щонайменше 2 символи",
                    },
                    maxLength: {
                      value: 100,
                      message: 'Максимум 100 символів',
                    },
                  })}
                />
                {errors.display_name && (
                  <p className="text-[11px] font-medium text-destructive">
                    {errors.display_name.message}
                  </p>
                )}
              </div>

              {/* Роль */}
              <div className="space-y-1">
                <label htmlFor="staff-role" className="block text-xs font-medium text-primary">
                  Роль у видавництві
                </label>
                <select
                  id="staff-role"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.role)}
                  className={cn(
                    inputBaseClassName,
                    'bg-background',
                    errors.role && inputErrorClassName,
                  )}
                  {...register('role', { required: 'Оберіть роль' })}
                >
                  {STAFF_ROLES.map((roleKey) => (
                    <option key={roleKey} value={roleKey}>
                      {ROLE_LABELS[roleKey]}
                    </option>
                  ))}
                </select>
                {errors.role && (
                  <p className="text-[11px] font-medium text-destructive">{errors.role.message}</p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-1">
                <label htmlFor="staff-email" className="block text-xs font-medium text-primary">
                  Електронна пошта
                </label>
                <input
                  id="staff-email"
                  type="email"
                  placeholder="editor@unibook.com"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(errors.email)}
                  className={cn(inputBaseClassName, errors.email && inputErrorClassName)}
                  {...register('email', {
                    required: 'Введіть електронну пошту',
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
                <label htmlFor="staff-password" className="block text-xs font-medium text-primary">
                  Пароль для входу
                </label>
                <div className="relative">
                  <input
                    id="staff-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Щонайменше 8 символів"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.password)}
                    className={cn(
                      inputBaseClassName,
                      'pr-9',
                      errors.password && inputErrorClassName,
                    )}
                    {...register('password', {
                      required: 'Введіть пароль',
                      minLength: {
                        value: 8,
                        message: 'Пароль має містити щонайменше 8 символів',
                      },
                      maxLength: {
                        value: 72,
                        message: 'Максимум 72 символи',
                      },
                    })}
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Приховати пароль' : 'Показати пароль'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground transition-colors hover:text-primary"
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
            </div>

            {/* Спеціалізація / біо */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="staff-bio" className="block text-xs font-medium text-primary">
                  Спеціалізація або коротка довідка (не обов'язково)
                </label>
                <span className="text-[11px] text-muted-foreground">
                  {bioValue.length}/{MAX_BIO_LENGTH}
                </span>
              </div>
              <textarea
                id="staff-bio"
                rows={3}
                maxLength={MAX_BIO_LENGTH}
                placeholder="Наприклад: Старший редактор художньої літератури"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.bio)}
                className={cn(
                  'flex w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground transition-colors ' +
                    'placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 ' +
                    'focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none ' +
                    'disabled:cursor-not-allowed disabled:opacity-50',
                  errors.bio && inputErrorClassName,
                )}
                {...register('bio', {
                  maxLength: {
                    value: MAX_BIO_LENGTH,
                    message: `Максимум ${MAX_BIO_LENGTH} символів`,
                  },
                })}
              />
              {errors.bio && (
                <p className="text-[11px] font-medium text-destructive">{errors.bio.message}</p>
              )}
            </div>

            {/* Кнопки дій */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={onClose}
                className="h-9 rounded-full bg-transparent px-5 text-xs font-medium"
              >
                Скасувати
              </Button>
              <Button
                type="submit"
                variant="accent"
                size="sm"
                disabled={isSubmitting}
                className="h-9 rounded-full px-5 text-xs font-medium"
              >
                {isSubmitting ? 'Створення...' : 'Створити акаунт'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
