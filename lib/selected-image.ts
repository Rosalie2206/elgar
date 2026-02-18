/**
 * In-memory store for the image selected for the detail screen.
 * Used so uploaded image URIs (file://, blob:, etc.) are passed reliably
 * without URL encoding/length limits.
 */
let selectedUri: string | null = null;
let selectedDefaultIndex: number | null = null;

export function setSelectedImage(uri: string | null, defaultIndex: number | null) {
  selectedUri = uri;
  selectedDefaultIndex = defaultIndex;
}

export function getSelectedImage(): { uri: string | null; defaultIndex: number | null } {
  const uri = selectedUri;
  const defaultIndex = selectedDefaultIndex;
  selectedUri = null;
  selectedDefaultIndex = null;
  return { uri, defaultIndex };
}
