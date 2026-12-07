import { Camera, Pencil } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useUpdateProfileMutation } from '@/entities/user/api/use-current-user';
import { formatUserLocale, ROLE_LABELS } from '@/entities/user/model/user-helpers';
import { UserAvatar } from '@/entities/user/ui/UserAvatar';
import { ApiError } from '@/shared/api/problem-detail';
import type { components } from '@/shared/api/schema';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

type ProfileCardProps = {
  user: components['schemas']['CurrentUserResponse'];
};

type EditableField = 'display_name' | 'preferred_locale' | 'bio' | null;

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DISPLAY_NAME_LENGTH = 100;
const MAX_BIO_LENGTH = 1000;

const inputClassName =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground enabled:hover:border-primary/60 enabled:hover:bg-muted/40 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

const iconEditButtonClassName =
  'inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50';

function extractFieldError(error: unknown, field: string): string {
  if (error instanceof ApiError) {
    const errors = error.problem.errors;
    if (errors && typeof errors === 'object' && field in errors) {
      const value = (errors as Record<string, unknown>)[field];
      if (typeof value === 'string') return value;
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
    }
    return error.message;
  }
  return 'Не вдалося зберегти зміни';
}

export function ProfileCard({ user }: ProfileCardProps) {
  const [editingField, setEditingField] = useState<EditableField>(null);
  const [draftValue, setDraftValue] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarVersion, setAvatarVersion] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const displayNameInputRef = useRef<HTMLInputElement>(null);
  const bioTextareaRef = useRef<HTMLTextAreaElement>(null);

  const updateProfileMutation = useUpdateProfileMutation();
  const isSaving = updateProfileMutation.isPending;

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);

  const cancelAvatarChange = () => {
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    setAvatarError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const cancelFieldEditing = () => {
    setEditingField(null);
    setDraftValue('');
    setFieldError(null);
  };

  const startEditing = (field: Exclude<EditableField, null>) => {
    cancelAvatarChange();
    setFieldError(null);
    setEditingField(field);

    if (field === 'display_name') {
      setDraftValue(user.display_name ?? '');
      requestAnimationFrame(() => displayNameInputRef.current?.focus());
    } else if (field === 'preferred_locale') {
      setDraftValue(user.preferred_locale || 'uk-UA');
    } else if (field === 'bio') {
      setDraftValue(user.bio ?? '');
      requestAnimationFrame(() => bioTextareaRef.current?.focus());
    }
  };

  const handleAvatarSelect = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Підтримуються лише JPG, PNG або WEBP');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Максимальний розмір — 2 МБ');
      event.target.value = '';
      return;
    }

    cancelFieldEditing();
    setAvatarError(null);
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleSaveAvatar = () => {
    if (!avatarFile) return;

    updateProfileMutation.mutate(
      {
        data: {
          display_name: user.display_name?.trim() || 'Користувач',
          bio: user.bio?.trim() || undefined,
          preferred_locale: user.preferred_locale || 'uk-UA',
        },
        avatar: avatarFile,
      },
      {
        onSuccess: () => {
          setAvatarVersion((prev) => prev + 1);
          cancelAvatarChange();
          toast.success('Фото профілю оновлено');
        },
      },
    );
  };

  const handleSaveField = () => {
    if (!editingField) return;

    const currentDisplayName = user.display_name?.trim() || 'Користувач';
    const currentBio = user.bio?.trim() || undefined;
    const currentLocale = user.preferred_locale || 'uk-UA';

    if (editingField === 'display_name') {
      const trimmed = draftValue.trim();
      if (trimmed.length < 2) {
        setFieldError("Ім'я має містити щонайменше 2 символи");
        return;
      }
      if (trimmed.length > MAX_DISPLAY_NAME_LENGTH) {
        setFieldError(`Ім'я не може перевищувати ${MAX_DISPLAY_NAME_LENGTH} символів`);
        return;
      }

      updateProfileMutation.mutate(
        {
          data: {
            display_name: trimmed,
            bio: currentBio,
            preferred_locale: currentLocale,
          },
        },
        {
          onSuccess: () => {
            cancelFieldEditing();
            toast.success("Ім'я профілю оновлено");
          },
          onError: (error) => {
            setFieldError(extractFieldError(error, 'display_name'));
          },
        },
      );
      return;
    }

    if (editingField === 'preferred_locale') {
      updateProfileMutation.mutate(
        {
          data: {
            display_name: currentDisplayName,
            bio: currentBio,
            preferred_locale: draftValue || 'uk-UA',
          },
        },
        {
          onSuccess: () => {
            cancelFieldEditing();
            toast.success('Локалізацію оновлено');
          },
          onError: (error) => {
            setFieldError(extractFieldError(error, 'preferred_locale'));
          },
        },
      );
      return;
    }

    if (editingField === 'bio') {
      const trimmed = draftValue.trim();
      if (trimmed.length > MAX_BIO_LENGTH) {
        setFieldError(`Максимум ${MAX_BIO_LENGTH} символів`);
        return;
      }

      updateProfileMutation.mutate(
        {
          data: {
            display_name: currentDisplayName,
            bio: trimmed || undefined,
            preferred_locale: currentLocale,
          },
        },
        {
          onSuccess: () => {
            cancelFieldEditing();
            toast.success('Інформацію про себе оновлено');
          },
          onError: (error) => {
            setFieldError(extractFieldError(error, 'bio'));
          },
        },
      );
    }
  };

  return (
    <section className="rounded-2xl border border-input bg-transparent p-6 sm:p-8">
      {/* Верхній блок: аватар + основні поля */}
      <div className="flex flex-col items-start gap-6 sm:flex-row">
        {/* Аватар */}
        <div className="flex shrink-0 flex-col items-center gap-2">
          <div className="relative">
            {avatarPreviewUrl ? (
              <img
                src={avatarPreviewUrl}
                alt="Нове фото профілю"
                className="size-24 rounded-full object-cover sm:size-28"
              />
            ) : (
              <UserAvatar
                userId={user.user_id}
                displayName={user.display_name}
                email={user.email}
                avatarUrl={user.avatar_url}
                cacheBuster={avatarVersion}
                size="lg"
                className="size-24 text-2xl sm:size-28 sm:text-3xl"
              />
            )}

            <button
              type="button"
              disabled={isSaving}
              onClick={() => fileInputRef.current?.click()}
              title="Змінити фото профілю"
              aria-label="Змінити фото профілю"
              className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border border-input bg-background text-primary shadow-xs transition-colors hover:border-primary hover:bg-muted disabled:opacity-50"
            >
              <Camera className="size-4" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarSelect}
              className="hidden"
            />
          </div>

          {avatarFile && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="accent"
                size="xs"
                className="rounded-full px-3"
                disabled={isSaving}
                onClick={handleSaveAvatar}
              >
                {isSaving ? 'Збереження...' : 'Зберегти'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="rounded-full px-3"
                disabled={isSaving}
                onClick={cancelAvatarChange}
              >
                Скасувати
              </Button>
            </div>
          )}

          {avatarError && (
            <p className="max-w-32 text-center text-[11px] font-medium text-destructive">
              {avatarError}
            </p>
          )}
        </div>

        {/* Основна інформація */}
        <div className="w-full min-w-0 flex-1 space-y-5 sm:pt-1">
          {/* Рядок 1: Ім'я + роль */}
          <div className="space-y-1.5">
            {editingField === 'display_name' ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={displayNameInputRef}
                    type="text"
                    maxLength={MAX_DISPLAY_NAME_LENGTH}
                    aria-label="Ім'я або псевдонім"
                    placeholder="Ім'я або псевдонім"
                    disabled={isSaving}
                    value={draftValue}
                    onChange={(e) => {
                      setDraftValue(e.target.value);
                      if (fieldError) setFieldError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveField();
                      } else if (e.key === 'Escape') {
                        cancelFieldEditing();
                      }
                    }}
                    aria-invalid={Boolean(fieldError)}
                    className={cn(
                      inputClassName,
                      'w-full sm:w-60',
                      fieldError &&
                        'border-destructive enabled:hover:border-destructive focus-visible:ring-destructive/20',
                    )}
                  />
                  <Button
                    type="button"
                    variant="accent"
                    size="sm"
                    className="h-8 rounded-full px-4 text-xs"
                    disabled={isSaving}
                    onClick={handleSaveField}
                  >
                    {isSaving ? 'Збереження...' : 'Зберегти'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-full px-4 text-xs"
                    disabled={isSaving}
                    onClick={cancelFieldEditing}
                  >
                    Скасувати
                  </Button>
                </div>
                {fieldError && (
                  <p className="text-[11px] font-medium text-destructive">{fieldError}</p>
                )}
              </>
            ) : (
              <div className="flex min-h-8 flex-wrap items-center gap-2">
                <h2 className="min-w-0 text-xl leading-snug font-bold wrap-anywhere text-primary">
                  {user.display_name || 'Користувач'}
                </h2>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => startEditing('display_name')}
                  title="Редагувати ім'я"
                  aria-label="Редагувати ім'я"
                  className={iconEditButtonClassName}
                >
                  <Pencil className="size-3.5" />
                </button>
                {user.role && (
                  <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-primary/20 bg-muted px-3 text-xs font-semibold text-primary">
                    {ROLE_LABELS[user.role]}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Рядок 2: Пошта та локалізація */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="text-xs leading-4 text-muted-foreground">Електронна пошта</p>
              <div className="mt-1 flex min-h-7 items-center">
                <p
                  className="truncate text-sm leading-5 font-medium text-primary"
                  title={user.email}
                >
                  {user.email}
                </p>
              </div>
            </div>

            <div className="min-w-0">
              <p className="text-xs leading-4 text-muted-foreground">Локалізація інтерфейсу</p>
              {editingField === 'preferred_locale' ? (
                <div className="mt-1.5 space-y-2">
                  <select
                    aria-label="Локалізація інтерфейсу"
                    disabled={isSaving}
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') cancelFieldEditing();
                    }}
                    className={cn(inputClassName, 'w-full max-w-55 bg-background')}
                  >
                    <option value="uk-UA">Українська (uk-UA)</option>
                    {user.preferred_locale && user.preferred_locale !== 'uk-UA' && (
                      <option value={user.preferred_locale}>
                        {formatUserLocale(user.preferred_locale)}
                      </option>
                    )}
                  </select>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      className="h-8 rounded-full px-4 text-xs"
                      disabled={isSaving}
                      onClick={handleSaveField}
                    >
                      {isSaving ? 'Збереження...' : 'Зберегти'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-full px-4 text-xs"
                      disabled={isSaving}
                      onClick={cancelFieldEditing}
                    >
                      Скасувати
                    </Button>
                  </div>
                  {fieldError && (
                    <p className="text-[11px] font-medium text-destructive">{fieldError}</p>
                  )}
                </div>
              ) : (
                <div className="mt-1 flex min-h-7 items-center gap-1.5">
                  <p className="text-sm leading-5 font-medium text-primary">
                    {formatUserLocale(user.preferred_locale)}
                  </p>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => startEditing('preferred_locale')}
                    title="Змінити локалізацію"
                    aria-label="Змінити локалізацію"
                    className={iconEditButtonClassName}
                  >
                    <Pencil className="size-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Розділювач */}
      <hr className="my-6 border-input" />

      {/* Нижній блок: Про себе */}
      <div>
        <div className="flex min-h-7 items-center justify-between gap-2">
          <h3 className="text-base leading-none font-bold text-primary">Про себе</h3>
          {editingField !== 'bio' && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => startEditing('bio')}
              className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-50"
            >
              <Pencil className="size-3.5" />
              <span>Редагувати</span>
            </button>
          )}
        </div>

        {editingField === 'bio' ? (
          <div className="mt-2.5 space-y-2.5">
            <textarea
              ref={bioTextareaRef}
              rows={3}
              maxLength={MAX_BIO_LENGTH}
              placeholder="Розкажіть коротко про себе..."
              disabled={isSaving}
              value={draftValue}
              onChange={(e) => {
                setDraftValue(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveField();
                } else if (e.key === 'Escape') {
                  cancelFieldEditing();
                }
              }}
              aria-invalid={Boolean(fieldError)}
              className={cn(
                'flex w-full resize-none rounded-md border border-input bg-transparent px-3.5 py-2.5 text-sm text-foreground transition-colors enabled:hover:border-primary/60 enabled:hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                fieldError &&
                  'border-destructive enabled:hover:border-destructive focus-visible:ring-destructive/20',
              )}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  className="h-8 rounded-full px-4 text-xs"
                  disabled={isSaving}
                  onClick={handleSaveField}
                >
                  {isSaving ? 'Збереження...' : 'Зберегти'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full px-4 text-xs"
                  disabled={isSaving}
                  onClick={cancelFieldEditing}
                >
                  Скасувати
                </Button>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {draftValue.length}/{MAX_BIO_LENGTH}
              </span>
            </div>
            {fieldError && <p className="text-[11px] font-medium text-destructive">{fieldError}</p>}
          </div>
        ) : (
          <div className="mt-2.5">
            {user.bio ? (
              <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-foreground">
                {user.bio}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Інформація про себе ще не додана. Натисніть «Редагувати», щоб розповісти про себе.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
