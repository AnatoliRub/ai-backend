import { Injectable } from '@nestjs/common';
import { Chunk } from '../../types/common';

@Injectable()
export class ChunkService {
  private readonly chunkSize = 1000;
  private readonly overlap = 200;

  splitToChunk(text: string): Chunk[] {
    const normalized = this.normalizeText(text);
    const units = this.splitToUnits(normalized);

    const chunks: Chunk[] = [];
    let index = 0;
    let current = '';

    for (const unit of units) {
      if (!unit) continue;

      if (unit.length > this.chunkSize) {
        if (current.trim()) {
          chunks.push({ index: index++, text: current.trim() });
          current = '';
        }

        for (const piece of this.splitByLengthWithOverlap(unit)) {
          chunks.push({ index: index++, text: piece });
        }

        continue;
      }

      const candidate = current ? `${current}\n\n${unit}` : unit;

      if (candidate.length <= this.chunkSize) {
        current = candidate;
        continue;
      }

      if (current.trim()) {
        chunks.push({ index: index++, text: current.trim() });
        current = this.takeOverlapTail(current, this.overlap);
      }

      current = current ? `${current}\n\n${unit}` : unit;

      if (current.length > this.chunkSize) {
        const pieces = this.splitByLengthWithOverlap(current);
        for (let i = 0; i < pieces.length - 1; i++) {
          chunks.push({ index: index++, text: pieces[i] });
        }
        current = pieces[pieces.length - 1] ?? '';
      }
    }

    if (current.trim()) {
      chunks.push({ index: index++, text: current.trim() });
    }

    return this.mergeTinyTrailingChunks(chunks);
  }

  private normalizeText(text: string): string {
    return text
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private splitToUnits(text: string): string[] {
    const paragraphs = text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    const units: string[] = [];

    for (const paragraph of paragraphs) {
      if (paragraph.length <= this.chunkSize) {
        units.push(paragraph);
        continue;
      }

      const sentences = this.splitToSentences(paragraph);
      let current = '';

      for (const sentence of sentences) {
        const candidate = current ? `${current} ${sentence}` : sentence;

        if (candidate.length <= this.chunkSize) {
          current = candidate;
        } else {
          if (current.trim()) units.push(current.trim());
          current = sentence;
        }
      }

      if (current.trim()) units.push(current.trim());
    }

    return units;
  }

  private splitToSentences(text: string): string[] {
    return text
      .split(/(?<=[.!?…])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  private splitByLengthWithOverlap(text: string): string[] {
    const parts: string[] = [];
    let start = 0;

    while (start < text.length) {
      let end = Math.min(start + this.chunkSize, text.length);

      if (end < text.length) {
        const lastSpace = text.lastIndexOf(' ', end);
        if (lastSpace > start + Math.floor(this.chunkSize * 0.6)) {
          end = lastSpace;
        }
      }

      const piece = text.slice(start, end).trim();
      if (piece) parts.push(piece);

      if (end >= text.length) break;
      start = Math.max(end - this.overlap, start + 1);
    }

    return parts;
  }

  private takeOverlapTail(text: string, overlap: number): string {
    if (text.length <= overlap) return text.trim();

    const tail = text.slice(-overlap);
    const firstSpace = tail.indexOf(' ');
    return (firstSpace >= 0 ? tail.slice(firstSpace + 1) : tail).trim();
  }

  private mergeTinyTrailingChunks(chunks: Chunk[]): Chunk[] {
    if (chunks.length < 2) return chunks;

    const result: Chunk[] = [];
    for (const chunk of chunks) {
      const prev = result[result.length - 1];

      if (prev && chunk.text.length < 300) {
        prev.text = `${prev.text}\n\n${chunk.text}`.trim();
      } else {
        result.push({ ...chunk });
      }
    }

    return result.map((c, i) => ({ ...c, index: i }));
  }
}
