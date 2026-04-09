import { Injectable } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { ConfigService } from '@nestjs/config';
import { Database } from '../../types/database.types';

@Injectable()
export class SupabaseService {
  private readonly supabaseUrl: string;
  private readonly anonKey: string;
  readonly client: SupabaseClient<Database>;

  constructor(private readonly configService: ConfigService) {
    this.supabaseUrl = this.configService.getOrThrow<string>('supabase.url');
    this.anonKey = this.configService.getOrThrow<string>('supabase.anonKey');

    this.client = createClient<Database>(this.supabaseUrl, this.anonKey);
  }
}
