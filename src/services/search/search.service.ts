import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { EmbeddingService } from '../embedding/embedding.service';
import { SearchResult } from '../../types/common';
import { ERROR_MESSAGES } from '../../constants/error-messages';

@Injectable()
export class SearchService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async convertQueryToEmbedding(text: string): Promise<number[]> {
    const normalized = text.trim();

    if (!normalized) {
      return [];
    }

    const [embedded] = await this.embeddingService.convertChunksToEmbeddings([
      { index: 0, text },
    ]);

    return embedded.embedding;
  }

  async searchHybrid(query: string, limit = 10): Promise<SearchResult[]> {
    const normalizedQuery = query.trim();

    if (!normalizedQuery || limit <= 0) {
      return [];
    }

    const embedding = await this.convertQueryToEmbedding(query);

    const { data, error } = await this.supabaseService.client.rpc(
      'hybrid_search_resource_chunks',
      {
        query_text: normalizedQuery,
        query_embedding: embedding,
        match_count: limit,
      },
    );

    if (error) {
      throw new InternalServerErrorException(
        ERROR_MESSAGES.hybridSearchError(error.message),
      );
    }

    if (!data?.length) {
      return [];
    }

    return data.map((row) => ({
      resource_id: row.resource_id,
      chunk_index: row.chunk_index,
      text: row.text,
      score: row.score,
      source: 'hybrid',
    }));
  }
}
