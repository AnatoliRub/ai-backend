import * as Joi from 'joi';

const config = () => ({
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL,
    chatModel: process.env.OLLAMA_CHAT_MODEL,
    embedModel: process.env.OLLAMA_EMBED_MODEL,
  },
  embedding: {
    batchSize: Number(process.env.EMBED_BATCH_SIZE ?? 5),
    timeoutMs: Number(process.env.EMBED_TIMEOUT_MS ?? 60000),
  },
  supabase: {
    url: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY,
  },
});

const validationSchema = Joi.object({
  OLLAMA_BASE_URL: Joi.string().uri().required(),
  OLLAMA_CHAT_MODEL: Joi.string().required(),
  OLLAMA_EMBED_MODEL: Joi.string().required(),
  EMBED_BATCH_SIZE: Joi.number().integer().min(1).default(5),
  EMBED_TIMEOUT_MS: Joi.number().integer().min(1000).default(60000),
  SUPABASE_URL: Joi.string().uri().required(),
  SUPABASE_ANON_KEY: Joi.string().required(),
});

export { config, validationSchema };
