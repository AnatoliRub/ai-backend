import { Injectable } from '@nestjs/common';
import { Chunk, Embedding, OllamaEmbedResponse } from '../../types/common';
import { ConfigService } from '@nestjs/config';
import { ERROR_MESSAGES } from '../../constants/error-messages';

@Injectable()
export class EmbeddingService {
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly batchSize = 5;

  constructor(private readonly configService: ConfigService) {
    this.baseUrl = this.configService.getOrThrow('ollama.baseUrl');
    this.model = this.configService.getOrThrow('ollama.embedModel');
  }

  private isOllamaEmbedResponse(data: unknown): data is OllamaEmbedResponse {
    return (
      data !== null &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      'embeddings' in data &&
      Array.isArray(data.embeddings) &&
      data.embeddings.every(
        (n) => Array.isArray(n) && n.every((m) => typeof m === 'number'),
      )
    );
  }

  private async embedBatch(chunks: Chunk[]): Promise<Embedding[]> {
    if (chunks.length === 0) return [];

    const inputs = chunks.map((c) => c.text);

    const response = await fetch(`${this.baseUrl}/api/embed`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        input: inputs,
      }),
    });

    if (!response.ok) {
      const { status, statusText } = response;
      const body = await response.text();
      throw new Error(
        ERROR_MESSAGES.ollamaEmbedError(status, statusText, body),
      );
    }

    let rawData: unknown;

    try {
      rawData = await response.json();
    } catch (parseError) {
      const errorMsg =
        parseError instanceof Error ? parseError.message : String(parseError);
      throw new Error(ERROR_MESSAGES.jsonParseError(errorMsg));
    }

    if (!this.isOllamaEmbedResponse(rawData)) {
      const responsePreview: string =
        typeof rawData === 'undefined'
          ? 'undefined'
          : JSON.stringify(rawData).slice(0, 200);
      throw new Error(ERROR_MESSAGES.invalidOllamaResponse(responsePreview));
    }

    const data: OllamaEmbedResponse = rawData;

    if (data.embeddings.length !== chunks.length) {
      throw new Error(
        ERROR_MESSAGES.embeddingsLengthMismatch(
          data.embeddings.length,
          chunks.length,
        ),
      );
    }

    return chunks.map((chunk, i) => ({
      index: chunk.index,
      text: chunk.text,
      embedding: data.embeddings[i],
    }));
  }

  async convertChunksToEmbeddings(chunks: Chunk[]): Promise<Embedding[]> {
    if (chunks.length === 0) return [];

    const result: Embedding[] = [];

    for (let i = 0; i < chunks.length; i += this.batchSize) {
      const batch = chunks.slice(i, i + this.batchSize);
      const embedded = await this.embedBatch(batch);
      result.push(...embedded);
    }

    return result;
  }
}
