import { Injectable } from '@nestjs/common';
import { StorageService } from './services/storage/storage.service';
import path from 'node:path';
import { existsSync } from 'node:fs';

@Injectable()
export class AppService {
  constructor(private readonly storageService: StorageService) {
    void this.uploadFiles();
  }
  async uploadFiles(): Promise<void> {
    const booksDir =
      process.env.BOOKS_DIR ||
      (existsSync(path.join(process.cwd(), 'src', 'books'))
        ? path.join(process.cwd(), 'src', 'books')
        : path.join(process.cwd(), 'dist', 'src', 'books'));
    await this.storageService.processDirectory(booksDir);
  }
}
