import { Injectable } from '@nestjs/common';
import { Chunk } from '../../types/common';

@Injectable()
export class ChunkService {
  private readonly chunkSize = 1000;
  private readonly overlap = 200;

  splitToChunk(text: string): Chunk[] {
    const chunks: Chunk[] = [];

    const rawParagraphs = text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    let buffer = '';
    let index = 0;

    const flushBuffer = () => {
      if (!buffer.trim()) return;
      for (const piece of this.splitByLengthWithOverlap(buffer)) {
        chunks.push({ index: index++, text: piece });
      }
      buffer = '';
    };

    for (const paragraph of rawParagraphs) {
      if (paragraph.length > this.chunkSize) {
        flushBuffer();
        for (const piece of this.splitLongParagraph(paragraph)) {
          chunks.push({ index: index++, text: piece });
        }
        continue;
      }

      if ((buffer + '\n\n' + paragraph).length > this.chunkSize) {
        flushBuffer();
      }

      buffer = buffer ? buffer + '\n\n' + paragraph : paragraph;
    }

    flushBuffer();

    return chunks;
  }

  private splitToSentences(text: string): string[] {
    return text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  private splitLongParagraph(paragraph: string): string[] {
    const sentences = this.splitToSentences(paragraph);

    const segments: string[] = [];
    let current = '';

    for (const s of sentences) {
      if (!current) {
        current = s;
        continue;
      }
      if ((current + ' ' + s).length <= this.chunkSize) {
        current += ' ' + s;
      } else {
        segments.push(current.trim());
        current = s;
      }
    }
    if (current.trim()) {
      segments.push(current.trim());
    }

    const result: string[] = [];
    for (const seg of segments) {
      if (seg.length <= this.chunkSize) {
        result.push(seg);
      } else {
        result.push(...this.splitByLengthWithOverlap(seg));
      }
    }

    return result;
  }

  private splitByLengthWithOverlap(text: string): string[] {
    const parts: string[] = [];
    const len = text.length;
    let start = 0;

    while (start < len) {
      const end = Math.min(start + this.chunkSize, len);
      const piece = text.slice(start, end).trim();
      if (piece) {
        parts.push(piece);
      }
      if (end >= len) break;
      start += this.chunkSize - this.overlap;
    }

    return parts;
  }
}
