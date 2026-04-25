import { Injectable } from '@nestjs/common';
import { SearchService } from '../search/search.service';
import { RerankService } from '../rerank/rerank.service';

interface OllamaStreamChunk {
  message?: { role: string; content: string };
  done?: boolean;
}

type QuestionKind = 'definition' | 'examples' | 'mechanics' | 'general';

interface SearchMatch {
  resource_id: string;
  chunk_index: number;
  text: string;
  score?: number;
  distance?: number;
}

interface RankedMatch extends SearchMatch {
  rerankScore: number;
  heuristicScore: number;
  finalScore: number;
}

@Injectable()
export class AiChatService {
  private readonly baseUrl =
    process.env.OLLAMA_BASE_URL ?? 'http://ollama:11434';
  private readonly model = 'llama3.1:8b';

  constructor(
    private readonly searchService: SearchService,
    private readonly rerankService: RerankService,
  ) {}

  async *chatStream(
    question: string,
    options?: { signal?: AbortSignal },
  ): AsyncGenerator<string> {
    const signal = options?.signal;

    if (signal?.aborted) {
      return;
    }

    const matches = await this.searchService.searchHybrid(question, 50);
    if (!matches?.length || signal?.aborted) return;

    const reranked = await this.rerankMatches(question, matches);
    if (signal?.aborted) {
      return;
    }

    const kind = this.detectQuestionKind(question);

    const top = reranked.slice(0, 8).sort((a, b) => {
      if (a.resource_id === b.resource_id) {
        return a.chunk_index - b.chunk_index;
      }
      return b.finalScore - a.finalScore;
    });

    console.log('rerank', top);

    const context = top.map((m) => m.text).join('\n\n---\n\n');

    const userContent = this.buildUserContent(question, context, kind);
    const messages = [
      {
        role: 'system',
        content: [
          'Ты преподаватель JavaScript.',
          'Отвечай технически точно и по-русски.',
          'Сформулируй один связный и максимально полный ответ на основе предоставленных фрагментов.',
          'Постарайся извлечь и объединить все разные важные идеи о понятии (определения, описание работы, примеры, практические применения), если они присутствуют во фрагментах.',
          'Используй ТОЛЬКО факты из предоставленных фрагментов.',
          'Разрешено обобщать и переформулировать эти факты своими словами, чтобы дать цельное определение.',
          'Не добавляй внешние знания, которых нет во фрагментах.',
          'Не копируй опечатки и выдуманные слова из вопроса. Пиши нормальным техническим русским языком.',
          'Не переноси странные слова и ошибки из вопроса, пиши нормальным техническим русским языком.',
          'Если нужной информации в фрагментах нет, честно напиши, что по ним ответить нельзя.',
          'Не говори, что ты ИИ, не описывай, как ты отвечаешь. Отвечай сразу по существу вопроса.',
        ].join(' '),
      },
      {
        role: 'user',
        content: userContent,
      },
    ];

    if (signal?.aborted) {
      return;
    }

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        stream: true,
      }),
      signal,
    });

    if (!res.ok || !res.body) {
      const body = await res.text().catch(() => '');
      throw new Error(
        `Ollama chat stream error: ${res.status} ${res.statusText} - ${body}`,
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');

    try {
      while (true) {
        if (signal?.aborted) {
          try {
            await reader.cancel();
          } catch {}
          return;
        }

        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;

        const chunkText = decoder.decode(value, { stream: true });
        const lines = chunkText.split('\n').filter(Boolean);

        for (const line of lines) {
          if (signal?.aborted) {
            try {
              await reader.cancel();
            } catch {
              // ignore
            }
            return;
          }

          let parsed: OllamaStreamChunk;
          try {
            parsed = JSON.parse(line) as OllamaStreamChunk;
          } catch {
            continue;
          }

          const content = parsed.message?.content ?? '';
          if (content) {
            yield content;
          }

          if (parsed.done) {
            return;
          }
        }
      }
    } finally {
      try {
        await reader.cancel();
      } catch {
      }
    }
  }

  private async rerankMatches(
    question: string,
    matches: SearchMatch[],
  ): Promise<RankedMatch[]> {
    const withHeuristics: RankedMatch[] = matches.map((m) => {
      const heuristicScore = this.heuristicScore(question, m.text);
      const base = typeof m.score === 'number' ? m.score : -(m.distance ?? 0);

      return {
        ...m,
        heuristicScore,
        rerankScore: 0,
        finalScore: base + heuristicScore,
      };
    });

    const preselected = withHeuristics
      .sort((a, b) => b.finalScore - a.finalScore)
      .slice(0, 20);

    try {
      const rerankScores = await this.rerankService.rerank(
        question,
        preselected.map((m) => m.text),
      );

      const rescored = preselected.map((match, index) => {
        const rerankScore = rerankScores[index] ?? 0;

        return {
          ...match,
          rerankScore,
          finalScore: rerankScore + match.heuristicScore * 0.15,
        };
      });

      return rescored.sort((a, b) => b.finalScore - a.finalScore);
    } catch {
      return preselected.sort((a, b) => b.finalScore - a.finalScore);
    }
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1);
  }

  private detectQuestionKind(question: string): QuestionKind {
    const q = question.toLowerCase();

    if (/(что такое|что означает|определение|объясни)/i.test(q)) {
      return 'definition';
    }

    if (/(пример|примеры|покажи|как выглядит|синтаксис)/i.test(q)) {
      return 'examples';
    }

    if (
      /(как работает|почему|зачем|память|сборщик мусора|hoisting|подняти|область видимости)/i.test(
        q,
      )
    ) {
      return 'mechanics';
    }

    return 'general';
  }

  private heuristicScore(question: string, text: string): number {
    const q = this.tokenize(question);
    const t = text.toLowerCase();
    const kind = this.detectQuestionKind(question);

    let score = 0;

    for (const token of q) {
      if (t.includes(token)) score += 2;
    }

    const hasCode =
      /```|function|const |let |var |=>|console\.log|\{|}|for\s*\(|if\s*\(/i.test(
        text,
      );
    const hasDefinitionPattern =
      /(это|называется|определяется как|представляет собой|способность функции|можно объявлять)/i.test(
        t,
      );

    if (kind === 'definition') {
      if (hasDefinitionPattern) score += 6;
      if (/сборщик мусора|память|увеличивает потребление/.test(t)) score -= 3;
      if (/просветлен|нирван|много лет назад я/.test(t)) score -= 4;

      if (/\[\[prototype]]/i.test(t)) score += 4;
      if (/object\.create\s*\(/i.test(t)) score += 3;
      if (/function\s+\w+\s*\([\s\S]*?prototype/i.test(t)) score += 3;
    }

    if (kind === 'examples') {
      if (hasCode) score += 6;
      if (/var\s+\w+|let\s+\w+|const\s+\w+|function\s+\w+\(/i.test(text))
        score += 4;
      if (/сборщик мусора|память/.test(t)) score -= 3;
    }

    if (kind === 'mechanics') {
      if (
        /область видимости|лексическ|подняти|hoisting|strict mode|eval|мертвой зоны|tdz/i.test(
          t,
        )
      ) {
        score += 5;
      }
    }

    if (/(замыкани|closure)/i.test(question) && /(замыкани|closure)/i.test(t)) {
      score += 4;
    }

    if (/(перемен)/i.test(question) && /(var|let|const|объявлен)/i.test(t)) {
      score += 4;
    }

    if (
      /(iife|самовызыва|немедленно вызываем)/i.test(question) &&
      /(iife|самовызыва|немедленно вызываем|\(function.*\)\(\))/i.test(t)
    ) {
      score += 5;
    }

    return score;
  }

  private buildUserContent(
    question: string,
    context: string,
    kind: QuestionKind,
  ): string {
    const q = question.trim();

    const commonRules = [
      'Используй ТОЛЬКО фрагменты ниже.',
      'Если по фрагментам нельзя уверенно ответить, честно напиши, что информации недостаточно.',
      'Не добавляй знания вне фрагментов, но можешь объединять факты из разных фрагментов в одно объяснение.',
      'Не пересказывай фрагменты по отдельности и не ссылайся на них по номерам.',
      'Пиши строго по-русски.',
      'Не используй английские слова в обычном тексте ответа (кроме имён переменных, функций и API).',
      'Не копируй опечатки и странные слова из вопроса.',
      'Отвечай сразу по существу, без преамбулы и без пересказа вопроса.',
    ];

    const task =
      kind === 'definition'
        ? [
            'Твоя цель — дать максимально полное и при этом связное объяснение понятия из вопроса на основе фрагментов.',
            'Обязательно накрой три аспекта, если они есть во фрагментах:',
            '- что это такое и какую роль играет (общее определение);',
            '- как это работает на уровне механики (какие сущности участвуют, как они взаимодействуют, какие эффекты возникают);',
            '- какие практические задачи это понятие помогает решать (где и зачем его используют на практике).',
            '',
            'Формат ответа:',
            'Сначала дай обобщённое определение: что это такое и зачем нужно. Если во фрагментах есть несколько формулировок, объедини их в одно ясное определение.',
            'Затем подробно опиши механику работы, опираясь только на прямые описания из фрагментов.',
            'Если во фрагментах есть примеры кода, выбери 1–2 наиболее показательных, приведи их полностью и кратко поясни, что именно они демонстрируют.',
            'Если во фрагментах явно описаны практические применения (паттерны, задачи, эффекты), вынеси их в отдельный абзац.',
            'Не перечисляй фрагменты и не ссылайся на них по номерам. Дай единый цельный текст.',
            'В конце ответа мысленно проверь, что ты рассказал и определение, и механику, и хотя бы один пример, и практические применения, если они есть во фрагментах. Не пиши эту проверку явно.',
          ]
        : kind === 'examples'
          ? [
              'Формат ответа:',
              '1) Приведи 2–3 самых простых примера из фрагментов.',
              '2) После каждого примера дай одно короткое пояснение.',
            ]
          : kind === 'mechanics'
            ? [
                'Формат ответа:',
                'Кратко объясни, как это работает (механики, паттерны, задумки).',
                '2) Опирайся только на описания механики во фрагментах.',
              ]
            : [
                'Формат ответа:',
                'Ответь на вопрос в 2–4 предложениях.',
                'При необходимости используй короткий пример из фрагментов.',
              ];

    return [
      'Ниже приведены фрагменты из учебных материалов по JavaScript.',
      'Ответь на вопрос, используя только эти фрагменты.',
      '',
      ...commonRules,
      '',
      ...task,
      '',
      '--- ФРАГМЕНТЫ НАЧАЛО ---',
      context?.trim() || 'нет фрагментов',
      '--- ФРАГМЕНТЫ КОНЕЦ ---',
      '',
      `Вопрос: ${q}`,
    ].join('\n');
  }
}
