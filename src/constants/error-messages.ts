import { fileExt } from '../types/common';

export const ERROR_MESSAGES = {
  emptyFile: (ext: fileExt): string => `'${ext.toUpperCase()} file is empty'`,
  unsupportedFileExt: (ext: string) => `Unsupported file extension: ${ext}`,
  fileExtensionIsMissing: () => 'File extension is missing',
};
