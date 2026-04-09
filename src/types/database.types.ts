export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      resource_chunks: {
        Row: {
          id: string;
          resource_id: string;
          chunk_index: number;
          text: string;
          embedding: number[] | null;
        };
        Insert: {
          id?: string;
          resource_id: string;
          chunk_index: number;
          text: string;
          embedding: number[] | null;
        };
        Update: {
          id?: string;
          resource_id?: string;
          chunk_index?: number;
          text?: string;
          embedding?: number[] | null;
        };
        Relationships: [];
      };
      resources: {
        Row: {
          id: string;
          name: string;
          url?: string | null;
          created_at?: string;
        };
        Insert: {
          id?: string;
          name: string;
          url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          url?: string | null;
          created_at?: string;
        };
        Relationships: [];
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
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
