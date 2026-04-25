export type fileExt = '.txt' | '.pdf';

export interface Resource {
  id: string;
  name: string | null;
  hash: string;
  file_path: string | null;
}

export type ChatWsMessage =
  | { type: 'chunk'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

export interface Chunk {
  index: number;
  text: string;
}

export interface Embedding {
  index: number;
  text: string;
  embedding: number[];
}

export interface OllamaEmbedResponse {
  embeddings: number[][];
}
export type SearchSource = 'hybrid';

export type SearchResult = {
  resource_id: string;
  chunk_index: number;
  text: string;
  score: number;
  source: SearchSource;
};

export type HybridRpcRow = {
  resource_id: string;
  chunk_index: number;
  text: string;
  score: number;
};
