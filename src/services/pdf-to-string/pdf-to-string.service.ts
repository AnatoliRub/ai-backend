import { BadRequestException, Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import { pdfToText } from 'pdf-ts';
import { normalizeText } from '../../helpers/normalize-text';
import { ConvertToString } from '../../interfaces/interfaces';
import { ERROR_MESSAGES } from '../../constants/error-messages';

@Injectable()
export class PdfToStringService implements ConvertToString {
  async convertToString(path: string): Promise<string> {
    const buf: Buffer<ArrayBuffer> = await fs.readFile(path);
    const text: string = await pdfToText(buf);

    const normalized: string = normalizeText(text);

    if (!normalized) {
      throw new BadRequestException(ERROR_MESSAGES.emptyFile('.pdf'));
    }

    return normalized;
  }
}
