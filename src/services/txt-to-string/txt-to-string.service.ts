import { BadRequestException, Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import { normalizeText } from '../../helpers/normalize-text';
import { ERROR_MESSAGES } from '../../constants/error-messages';
import { ConvertToString } from '../../interfaces/interfaces';

@Injectable()
export class TxtToStringService implements ConvertToString {
  async convertToString(path: string): Promise<string> {
    const text: string = await fs.readFile(path, 'utf8');

    const normalized = normalizeText(text);

    if (!normalized) {
      throw new BadRequestException(ERROR_MESSAGES.emptyFile('.txt'));
    }

    return normalized;
  }
}
