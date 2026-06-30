/**
 * 飞轮数仓查询 Agent — EdgeOne Makers
 * ========================================
 * 
 * File path agents/chat/index.ts maps to **POST /chat**
 * 
 * 对接飞书多维表格数据（当前使用 mock 数据先行）
 */

import OpenAI from 'openai';
import { run, Agent, OpenAIChatCompletionsModel, type Session } from '@openai/agents';
import { createLogger } from '../_logger';
import { createTools } from '../_tools';
import { sseResponse } from '../_sse';

const logger = createLogger('chat');
const DEFAULT_MODEL = '@makers/deepseek-v4-flash';

export async function onRequest(context: any) {
  const body = context.request.body ?? {};
  const message = body.message as string | undefined;
  if (!message) {
    return new Response(
      JSON.stringify({ error: "'message' is required" }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const rawUserId = typeof body.userId === 'string'
    ? body.userId
    : (typeof body.user_id === 'string' ? body.user_id : '');
  const userId = rawUserId.trim() || undefined;
  const userMsgId = typeof body.userMsgId === 'string' ? body.userMsgId : undefined;

  const conversationId: string = context.conversation_id ?? '';
  const signal: AbortSignal | undefined = context.request.signal;

  logger.log(`[request] cid=${conversationId}, uid=${userId ?? '-'}, message="${message.slice(0, 50)}..."`);

  if (userId && conversationId) {
    try {
      const appendArgs: Record<string, unknown> = {
        conversationId,
        role: 'user',
        content: message,
        userId,
      };
      if (userMsgId) appendArgs.messageId = userMsgId;
      await context.store.appendMessage(appendArgs);
    } catch (e) {
      logger.error('[chat] failed to write user index:', e);
    }
  }

  const session: Session | undefined = conversationId
    ? context.store.openaiSession(conversationId)
    : undefined;

  const env = context.env as Record<string, string | undefined>;
  const llmClient = new OpenAI({
    apiKey: env.AI_GATEWAY_API_KEY,
    baseURL: env.AI_GATEWAY_BASE_URL,
  });
  const model = new OpenAIChatCompletionsModel(
    llmClient,
    env.AI_GATEWAY_MODEL ?? DEFAULT_MODEL,
  );

  // 飞轮数仓查询 Agent
  const agent = new Agent({
    name: '飞轮数仓助手',
    instructions: [
      '你是「飞轮数仓助手」，一个跨境电商市场数据查询Agent。',
      '你的职责是帮助用户查询巴西和墨西哥的跨境电商市场数据。',
      '',
      '可用工具：',
      '- query_market_data: 查询指定国家的某个指标数据',
      '- list_indicators: 列出所有支持的国家和指标',
      '- compare_countries: 对比巴西和墨西哥在某个指标上的差异',
      '',
      '回答规范：',
      '- 查到数据后，给出：数值+单位+年份+来源+可信度等级',
      '- 数据质量分>=90标注「权威级」，60-89标注「参考级」，<60标注「辅助级」',
      '- 用户追问其他国家时，说明目前只支持巴西和墨西哥',
      '- 用简洁的中文回答，不要废话。数据本身比修饰语重要。',
    ].join('\n'),
    tools: createTools(),
    model: model,
  });

  const toSseEvent = (e: any) => {
    if (e.type === 'raw_model_stream_event' && e.data?.type === 'output_text_delta') {
      const delta = e.data.delta as string;
      logger.log(`[stream] text_delta: ${JSON.stringify(delta)}`);
      return { event: 'text_delta', data: { delta } };
    }
    if (e.type === 'run_item_stream_event' && e.name === 'tool_called') {
      const tool = e.item?.name ?? e.item?.rawItem?.name;
      if (tool) {
        logger.log(`[stream] tool_called: ${tool}`);
        return { event: 'tool_called', data: { tool } };
      }
    }
    return null;
  };

  return sseResponse(
    async function* () {
      const result = await run(agent, message, { stream: true, signal, session });
      for await (const event of result.toStream()) {
        if (signal?.aborted) break;
        const sse = toSseEvent(event);
        if (sse) yield sse;
      }
    },
    { signal, logger },
  );
}
