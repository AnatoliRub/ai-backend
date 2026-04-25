import { Injectable, Logger } from '@nestjs/common';
import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
} from '@xenova/transformers';

type TokenizerInstance = Awaited<
  ReturnType<typeof AutoTokenizer.from_pretrained>
>;
type SequenceClassificationModel = Awaited<
  ReturnType<typeof AutoModelForSequenceClassification.from_pretrained>
>;

type TokenizerEncodeResult = {
  input_ids: unknown;
  attention_mask?: unknown;
  token_type_ids?: unknown;
};

type SequenceClassificationOutput = {
  logits: {
    data: Float32Array | Float64Array | Int32Array | number[];
  };
};

function isTokenizerEncodeResult(
  value: unknown,
): value is TokenizerEncodeResult {
  return typeof value === 'object' && value !== null && 'input_ids' in value;
}

function isSequenceClassificationOutput(
  value: unknown,
): value is SequenceClassificationOutput {
  if (typeof value !== 'object' || value === null || !('logits' in value)) {
    return false;
  }

  const logits = (value as { logits?: unknown }).logits;

  if (typeof logits !== 'object' || logits === null || !('data' in logits)) {
    return false;
  }

  const data = (logits as { data?: unknown }).data;

  return (
    data instanceof Float32Array ||
    data instanceof Float64Array ||
    data instanceof Int32Array ||
    Array.isArray(data)
  );
}

@Injectable()
export class RerankService {
  private readonly logger = new Logger(RerankService.name);
  private readonly modelName = 'Xenova/bge-reranker-base';

  private modelPromise: Promise<SequenceClassificationModel> | null = null;
  private tokenizerPromise: Promise<TokenizerInstance> | null = null;

  private getTokenizerPromise(): Promise<TokenizerInstance> {
    if (!this.tokenizerPromise) {
      this.logger.log(`Loading tokenizer: ${this.modelName}`);
      this.tokenizerPromise = AutoTokenizer.from_pretrained(this.modelName);
    }

    return this.tokenizerPromise;
  }

  private getModelPromise(): Promise<SequenceClassificationModel> {
    if (!this.modelPromise) {
      this.logger.log(`Loading model: ${this.modelName}`);
      this.modelPromise = AutoModelForSequenceClassification.from_pretrained(
        this.modelName,
        { quantized: true },
      );
    }

    return this.modelPromise;
  }

  private async ensureLoaded(): Promise<{
    tokenizer: TokenizerInstance;
    model: SequenceClassificationModel;
  }> {
    const [tokenizer, model] = await Promise.all([
      this.getTokenizerPromise(),
      this.getModelPromise(),
    ]);

    return { tokenizer, model };
  }

  private async tokenizePair(
    tokenizer: TokenizerInstance,
    query: string,
    documents: string[],
  ): Promise<TokenizerEncodeResult> {
    const queries = documents.map(() => query);

    const result: unknown = await tokenizer(queries, {
      text_pair: documents,
      padding: true,
      truncation: true,
      max_length: 512,
    });

    if (!isTokenizerEncodeResult(result)) {
      throw new Error('Tokenizer returned unexpected payload');
    }

    return result;
  }

  private async runModel(
    model: SequenceClassificationModel,
    inputs: TokenizerEncodeResult,
  ): Promise<SequenceClassificationOutput> {
    const result: unknown = await model(inputs);

    if (!isSequenceClassificationOutput(result)) {
      throw new Error('Model returned unexpected output');
    }

    return result;
  }

  async rerank(query: string, documents: string[]): Promise<number[]> {
    if (documents.length === 0) {
      return [];
    }

    const { tokenizer, model } = await this.ensureLoaded();

    const inputs = await this.tokenizePair(tokenizer, query, documents);
    const output = await this.runModel(model, inputs);

    return Array.from(output.logits.data);
  }
}
