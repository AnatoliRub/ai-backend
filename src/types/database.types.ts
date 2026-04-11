export interface Database {
  public: {
    Tables: {
      resources: {
        Row: {
          id: string;
          name: string | null;
          hash: string | null;
          file_path: string | null;
          size_bytes: number | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          name?: string | null;
          hash?: string | null;
          file_path?: string | null;
          size_bytes?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          name?: string | null;
          hash?: string | null;
          file_path?: string | null;
          size_bytes?: number | null;
          created_at?: string | null;
          updated_at?: string | null;
        };
        Relationships: [];
      };

      resource_chunks: {
        Row: {
          id: number;
          resource_id: string;
          chunk_index: number;
          text: string;
          embedding: number[] | null;
          search_vector: unknown;
          created_at: string | null;
        };
        Insert: {
          id?: number;
          resource_id: string;
          chunk_index: number;
          text: string;
          embedding?: number[] | null;
          search_vector?: never;
          created_at?: string | null;
        };
        Update: {
          id?: number;
          resource_id?: string;
          chunk_index?: number;
          text?: string;
          embedding?: number[] | null;
          search_vector?: never;
          created_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'resource_chunks_resource_id_fkey';
            columns: ['resource_id'];
            referencedRelation: 'resources';
            referencedColumns: ['id'];
          },
        ];
      };
    };

    Views: Record<string, never>;

    Functions: {
      match_resource_chunks: {
        Args: {
          match_count: number;
          query_embedding: number[];
        };
        Returns: {
          resource_id: string;
          chunk_index: number;
          text: string;
          distance: number;
        }[];
      };

      search_resource_chunks_fts: {
        Args: {
          search_query: string;
          match_count: number;
        };
        Returns: {
          resource_id: string;
          chunk_index: number;
          text: string;
          rank: number;
        }[];
      };

      hybrid_search_resource_chunks: {
        Args: {
          query_text: string;
          query_embedding: number[];
          match_count: number;
          full_text_weight?: number;
          semantic_weight?: number;
          rrf_k?: number;
        };
        Returns: {
          resource_id: string;
          chunk_index: number;
          text: string;
          score: number;
        }[];
      };
    };

    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
