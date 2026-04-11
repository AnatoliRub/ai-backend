import { Injectable } from '@nestjs/common';
import { StorageService } from './services/storage/storage.service';

@Injectable()
export class AppService {
  constructor(private readonly storageService: StorageService) {
    void this.uploadFiles();
  }
  async uploadFiles(): Promise<void> {
    await this.storageService.processDirectory('src/books');
  }
}
