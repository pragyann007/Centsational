import { Directory, File, Paths } from 'expo-file-system';

const RECEIPTS_DIR_NAME = 'receipts';

function getReceiptsDirectory(): Directory {
  return new Directory(Paths.document, RECEIPTS_DIR_NAME);
}

/**
 * Copies a temporary ImagePicker URI into the app's persistent local `receipts/`
 * directory so it is not evicted by the OS cache and can be cleaned up on delete.
 */
export function persistReceiptImage(sourceUri: string): string {
  try {
    if (!sourceUri) return sourceUri;
    // Already persisted in our receipts directory
    if (sourceUri.includes(`/${RECEIPTS_DIR_NAME}/`)) {
      return sourceUri;
    }

    const dir = getReceiptsDirectory();
    if (!dir.exists) {
      dir.create({ intermediates: true, idempotent: true });
    }

    const extMatch = /\.([a-zA-Z0-9]+)(?:\?.*)?$/.exec(sourceUri);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const fileName = `rcpt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
    const srcFile = new File(sourceUri);
    const destFile = new File(dir, fileName);

    if (srcFile.exists) {
      srcFile.copy(destFile);
      return destFile.uri;
    }
    return sourceUri;
  } catch {
    return sourceUri;
  }
}

/**
 * Safely deletes a locally persisted receipt file if it lives in our `receipts/` directory.
 */
export function deleteReceiptFile(uri?: string): void {
  if (!uri || !uri.includes(`/${RECEIPTS_DIR_NAME}/`)) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore cleanup errors on restricted environments
  }
}

/**
 * Removes any orphaned files in `receipts/` that are no longer referenced by
 * active transactions or items in the 30-day trash bin.
 */
export function pruneOrphanedReceipts(referencedUris: Set<string>): void {
  try {
    const dir = getReceiptsDirectory();
    if (!dir.exists) return;
    const entries = dir.list();
    for (const entry of entries) {
      if (entry instanceof File && !referencedUris.has(entry.uri)) {
        try {
          entry.delete();
        } catch {
          // Ignore individual file deletion failure
        }
      }
    }
  } catch {
    // Ignore directory listing errors
  }
}
