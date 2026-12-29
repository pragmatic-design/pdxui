// Reset the native input so the same file can be opened again after Close.
export function selectedVideo(event: Event): File | null {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  input.value = '';
  return file;
}
