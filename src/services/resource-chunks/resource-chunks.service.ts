import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { Embedding } from '../../types/common';
import { ERROR_MESSAGES } from '../../constants/error-messages';

@Injectable()
export class ResourceChunksService {
  private readonly batchSize = 200;

  constructor(private readonly supabaseService: SupabaseService) {}

  async saveEmbeddings(
    resourceId: string,
    embeddings: Embedding[],
  ): Promise<void> {
    if (embeddings.length === 0) return;

    for (let i = 0; i < embeddings.length; i += this.batchSize) {
      const batch = embeddings.slice(i, i + this.batchSize);

      const payload = batch.map((e) => ({
        resource_id: resourceId,
        chunk_index: e.index,
        text: e.text,
        embedding: e.embedding,
      }));

      const { error } = await this.supabaseService.client
        .from('resource_chunks')
        .upsert(payload, {
          onConflict: 'resource_id,chunk_index',
        });

      if (error) {
        throw new InternalServerErrorException(
          ERROR_MESSAGES.failedSaveEmbeddings(error.message),
        );
      }
    }
  }

  async hasEmbeddings(resourceId: string): Promise<boolean> {
    const { data, error } = await this.supabaseService.client
      .from('resource_chunks')
      .select('id')
      .eq('resource_id', resourceId)
      .limit(1);

    if (error) {
      throw new InternalServerErrorException(
        ERROR_MESSAGES.failedCheckEmbeddings(error.message),
      );
    }

    return (data?.length ?? 0) > 0;
  }
}
