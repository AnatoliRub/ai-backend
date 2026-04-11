import { Module } from '@nestjs/common';
import { AppService } from './app.service';
import { FileToStringService } from './services/file/file-to-string.service';
import { TxtToStringService } from './services/txt-to-string/txt-to-string.service';
import { PdfToStringService } from './services/pdf-to-string/pdf-to-string.service';
import { ChunkService } from './services/chunk/chunk.service';
import { EmbeddingService } from './services/embedding/embedding.service';
import { ResourcesService } from './services/resources/resources.service';
import { SupabaseService } from './services/supabase/supabase.service';
import { StorageService } from './services/storage/storage.service';
import { ResourceChunksService } from './services/resource-chunks/resource-chunks.service';
import { SearchService } from './services/search/search.service';
import { ChatGateway } from './gateways/chat/chat.gateway';
import { AiChatService } from './services/ai-chat/ai-chat.service';
import { ConfigModule } from '@nestjs/config';
import { config, validationSchema } from './app.config';
import { RerankService } from './services/rerank/rerank.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [config],
      validationSchema: validationSchema,
    }),
  ],
  controllers: [],
  providers: [
    AppService,
    FileToStringService,
    TxtToStringService,
    PdfToStringService,
    ChunkService,
    EmbeddingService,
    ResourcesService,
    SupabaseService,
    StorageService,
    ResourceChunksService,
    SearchService,
    ChatGateway,
    AiChatService,
    RerankService,
  ],
})
export class AppModule {}
