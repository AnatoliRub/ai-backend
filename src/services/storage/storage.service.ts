import { Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { FileToStringService } from '../file/file-to-string.service';
import { ResourcesService } from '../resources/resources.service';
import { ChunkService } from '../chunk/chunk.service';
import { EmbeddingService } from '../embedding/embedding.service';
import { ResourceChunksService } from '../resource-chunks/resource-chunks.service';

@Injectable()
export class StorageService {
  private readonly concurrency = 3;
  constructor(
    private readonly fileToStringService: FileToStringService,
    private readonly chunkService: ChunkService,
    private readonly embeddingService: EmbeddingService,
    private readonly resourceChunksService: ResourceChunksService,
    private readonly resourcesService: ResourcesService,
  ) {}

  async processDirectory(dirPath: string): Promise<void> {
    const filesPaths = await this.checkTargetFiles(dirPath);
    let success = 0;
    let errors = 0;

    for (let i = 0; i < filesPaths.length; i += this.concurrency) {
      const batch = filesPaths.slice(i, i + this.concurrency);

      const results = await Promise.allSettled(
        batch.map((filePath) => this.saveFileContent(filePath)),
      );

      results.forEach((result, index) => {
        const filePath = batch[index];

        if (result.status === 'fulfilled') {
          success++;
        } else {
          errors++;
          console.error(`Failed to process file: ${filePath}`, result.reason);
        }
      });
    }

    console.log('success', success, 'errors', errors);
  }

  private async checkTargetFiles(dirPath: string): Promise<string[]> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries
      .filter(
        (e) =>
          e.isFile() &&
          ['.txt', '.pdf'].includes(path.extname(e.name).toLowerCase()),
      )
      .map((e) => path.join(dirPath, e.name));
  }

  private async saveFileContent(filePath: string): Promise<void> {
    const name = path.basename(filePath);
    const text = await this.fileToStringService.convertFileToString(filePath);

    const resource = await this.resourcesService.findOrCreateResourceFromText(
      name,
      filePath,
      text,
    );

    const alreadyHasEmbeddings = await this.resourceChunksService.hasEmbeddings(
      resource.id,
    );

    if (alreadyHasEmbeddings) {
      console.log(
        `Skip ${name}: чанки уже есть для resource_id=${resource.id}`,
      );
      return;
    }

    const chunks = this.chunkService.splitToChunk(text);

    const embeddings =
      await this.embeddingService.convertChunksToEmbeddings(chunks);

    await this.resourceChunksService.saveEmbeddings(resource.id, embeddings);
  }
}
