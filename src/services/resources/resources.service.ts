import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { createHash } from 'node:crypto';
import { Resource } from '../../types/common';
import { Buffer } from 'node:buffer';

type ResourcePayload = {
  name: string;
  hash: string;
  file_path: string;
  size_bytes: number;
};

@Injectable()
export class ResourcesService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async getResourceByHash(hash: string): Promise<Resource | null> {
    const { data, error } = await this.supabaseService.client
      .from('resources')
      .select('id, name, hash, file_path, size_bytes, created_at, updated_at')
      .eq('hash', hash)
      .limit(1)
      .maybeSingle<Resource>();

    if (error) {
      throw new InternalServerErrorException(
        `Failed to get resource by hash: ${error.message}`,
      );
    }

    return data ?? null;
  }

  async createResource(payload: ResourcePayload): Promise<Resource> {
    const { data, error } = await this.supabaseService.client
      .from('resources')
      .insert(payload)
      .select('id, name, hash, file_path, size_bytes, created_at, updated_at')
      .single<Resource>();

    if (error) {
      throw new InternalServerErrorException(
        `Failed to create resource: ${error.message}`,
      );
    }
    return data;
  }

  async findOrCreateResourceFromText(
    name: string,
    filePath: string,
    text: string,
  ): Promise<Resource> {
    const payload = this.buildResourcePayload(name, filePath, text);

    const existing = await this.getResourceByHash(payload.hash);
    if (existing) return existing;

    try {
      return await this.createResource(payload);
    } catch (error: unknown) {
      const message: string = this.getErrorMessage(error);

      if (message.includes('duplicate key') || message.includes('23505')) {
        const resource = await this.getResourceByHash(payload.hash);
        if (resource) return resource;
      }

      throw error;
    }
  }

  private getTextHash(text: string): string {
    return createHash('sha256').update(text).digest('hex');
  }

  private buildResourcePayload(
    name: string,
    filePath: string,
    text: string,
  ): ResourcePayload {
    if (!text?.trim()) {
      throw new BadRequestException('Cannot create resource from empty text');
    }

    return {
      name,
      hash: this.getTextHash(text),
      file_path: filePath,
      size_bytes: Buffer.byteLength(text, 'utf8'),
    };
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;

    if (typeof error === 'object' && error !== null && 'message' in error) {
      return String((error as { message: unknown }).message);
    }

    return String(error);
  }
}
