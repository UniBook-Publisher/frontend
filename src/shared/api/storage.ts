import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { apiClient } from './client';

const RAW_STORAGE_ENDPOINT = '/api/v1/storage/raw';

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function extractRawStoragePath(urlOrPath: string): string | null {
  if (!urlOrPath.includes(RAW_STORAGE_ENDPOINT)) return null;

  try {
    const parsed = new URL(urlOrPath, 'http://localhost');
    return parsed.searchParams.get('path');
  } catch {
    return null;
  }
}

export function extractFileNameFromPath(pathOrUrl?: string | null, fallback = 'file'): string {
  if (!pathOrUrl) return fallback;

  const rawPath = extractRawStoragePath(pathOrUrl) ?? pathOrUrl;

  try {
    const cleanPath = isHttpUrl(rawPath)
      ? new URL(rawPath).pathname
      : (rawPath.split('?')[0] ?? rawPath);
    const lastSegment = cleanPath.split('/').filter(Boolean).pop();
    return lastSegment ? decodeURIComponent(lastSegment) : fallback;
  } catch {
    return fallback;
  }
}

export async function resolveStorageFileUrl(pathOrUrl: string): Promise<string> {
  if (isHttpUrl(pathOrUrl) || pathOrUrl.startsWith(RAW_STORAGE_ENDPOINT)) {
    return pathOrUrl;
  }

  const { data } = await apiClient.GET('/api/v1/storage/files/url', {
    params: {
      query: { path: pathOrUrl },
    },
  });

  if (!data?.url) throw new Error('Не вдалося отримати посилання на файл');

  return data.url;
}

export async function fetchStorageFileBlob(pathOrUrl: string): Promise<Blob> {
  const resolvedUrl = await resolveStorageFileUrl(pathOrUrl);
  const rawStoragePath = extractRawStoragePath(resolvedUrl);

  if (rawStoragePath !== null) {
    const { data } = await apiClient.GET('/api/v1/storage/raw', {
      params: {
        query: { path: rawStoragePath },
      },
      parseAs: 'blob',
    });

    if (!(data instanceof Blob)) throw new Error('Не вдалося завантажити вміст файлу');

    return data;
  }

  const response = await fetch(resolvedUrl);
  if (!response.ok) {
    throw new Error(`Помилка завантаження файлу (${response.status})`);
  }

  return response.blob();
}

export async function openStorageFile(pathOrUrl: string): Promise<void> {
  const resolvedUrl = await resolveStorageFileUrl(pathOrUrl);
  const rawStoragePath = extractRawStoragePath(resolvedUrl);
  const needsCharsetFix = isTextPreviewFile(pathOrUrl) || isTextPreviewFile(resolvedUrl);

  if (rawStoragePath === null && isHttpUrl(resolvedUrl) && !needsCharsetFix) {
    window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  try {
    const rawBlob = await fetchStorageFileBlob(resolvedUrl);
    const blob = normalizeBlobForPreview(rawBlob, pathOrUrl);
    const objectUrl = URL.createObjectURL(blob);
    window.open(objectUrl, '_blank', 'noopener,noreferrer');

    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 60_000);
  } catch (error) {
    if (rawStoragePath === null && isHttpUrl(resolvedUrl)) {
      window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    throw error;
  }
}

export async function downloadStorageFile(pathOrUrl: string, fileName?: string): Promise<void> {
  const resolvedName = fileName?.trim() || extractFileNameFromPath(pathOrUrl, 'download');
  const blob = await fetchStorageFileBlob(pathOrUrl);
  const objectUrl = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = resolvedName;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1_000);
  }
}

export function useStorageFileUrl(pathOrUrl?: string | null) {
  const query = useQuery({
    queryKey: ['storage', 'media', pathOrUrl ?? ''],
    enabled: Boolean(pathOrUrl),
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<string | Blob> => {
      if (!pathOrUrl) {
        throw new Error('Шлях до файлу не вказано');
      }

      const resolvedUrl = await resolveStorageFileUrl(pathOrUrl);
      const rawStoragePath = extractRawStoragePath(resolvedUrl);

      if (rawStoragePath === null && isHttpUrl(resolvedUrl)) {
        return resolvedUrl;
      }

      return fetchStorageFileBlob(resolvedUrl);
    },
  });

  const src = useMemo(() => {
    if (!query.data) return null;
    return typeof query.data === 'string' ? query.data : URL.createObjectURL(query.data);
  }, [query.data]);

  useEffect(() => {
    return () => {
      if (src && typeof query.data !== 'string') {
        URL.revokeObjectURL(src);
      }
    };
  }, [src, query.data]);

  return {
    src,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

function isTextPreviewFile(pathOrUrl: string): boolean {
  const fileName = extractFileNameFromPath(pathOrUrl, '').toLowerCase();
  return fileName.endsWith('.md') || fileName.endsWith('.txt');
}

function normalizeBlobForPreview(blob: Blob, pathOrUrl: string): Blob {
  const currentType = blob.type.toLowerCase();

  if (
    isTextPreviewFile(pathOrUrl) ||
    (currentType.startsWith('text/') && !currentType.includes('charset='))
  ) {
    const baseType =
      currentType.startsWith('text/') &&
      !extractFileNameFromPath(pathOrUrl, '').toLowerCase().endsWith('.md')
        ? blob.type.split(';')[0]
        : 'text/plain';

    return new Blob([blob], { type: `${baseType};charset=utf-8` });
  }

  return blob;
}
