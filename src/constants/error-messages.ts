import { fileExt } from '../types/common';

export const ERROR_MESSAGES = {
  emptyFile: (ext: fileExt): string => `'${ext.toUpperCase()} file is empty'`,
  unsupportedFileExt: (ext: string) => `Unsupported file extension: ${ext}`,
  fileExtensionIsMissing: () => 'File extension is missing',
  ollamaEmbedError: (status: number, statusText: string, body: string) =>
    `Ollama embed error: ${status} ${statusText} - ${body}`,
  jsonParseError: (errorMsg: string) => `JSON parse error: ${errorMsg}`,
  invalidOllamaResponse: (data: string) =>
    `Invalid Ollama response: expected embeddings array, got ${data}`,
  embeddingsLengthMismatch: (embeddingsLength: number, chunksLength: number) =>
    `Embeddings length mismatch in batch: got ${embeddingsLength}, expected ${chunksLength}`,
  hybridSearchError: (message: string) => `Hybrid search failed: ${message}`,
  failedSaveEmbeddings: (message: string) =>
    `Failed to save embeddings: ${message}`,
  failedCheckEmbeddings: (message: string) =>
    `Failed to check embeddings: ${message}`,
} as const;
