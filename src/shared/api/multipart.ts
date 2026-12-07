export function buildMultipartFormData(
  data?: unknown,
  files?: Record<string, File | null | undefined>,
): FormData {
  const formData = new FormData();

  if (data !== undefined)
    formData.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));

  if (files) {
    for (const [key, file] of Object.entries(files)) {
      if (file instanceof File) formData.append(key, file);
    }
  }

  return formData;
}
