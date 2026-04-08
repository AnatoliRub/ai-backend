import {
  BadRequestException,
  Injectable,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { TxtToStringService } from '../txt-to-string/txt-to-string.service';
import { PdfToStringService } from '../pdf-to-string/pdf-to-string.service';
import * as path from 'node:path';
import { ERROR_MESSAGES } from '../../constants/error-messages';
import { ConvertToString } from '../../interfaces/interfaces';

@Injectable()
export class FileToStringService {
  private readonly handlers: Map<string, ConvertToString>;

  constructor(
    private readonly pdfToStringService: PdfToStringService,
    private readonly txtToStringService: TxtToStringService,
  ) {
    this.handlers = new Map([
      ['.pdf', this.pdfToStringService],
      ['.txt', this.txtToStringService],
    ]);
  }

  async convertFileToString(filePath: string): Promise<string> {
    const ext: string = path.extname(filePath).toLowerCase();

    if (!ext) {
      throw new BadRequestException(ERROR_MESSAGES.fileExtensionIsMissing());
    }

    const handler = this.handlers.get(ext);

    if (!handler) {
      throw new UnsupportedMediaTypeException(
        ERROR_MESSAGES.unsupportedFileExt(ext),
      );
    }

    return handler.convertToString(filePath);
  }
}
