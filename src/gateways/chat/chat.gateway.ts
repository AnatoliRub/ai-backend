import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AiChatService } from '../../services/ai-chat/ai-chat.service';
import { ChatWsMessage } from '../../types/common';

@WebSocketGateway({ namespace: '/chat', cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  private sessions = new Map<string, Set<Socket>>();
  private readonly activeStreams = new Map<string, AbortController>();

  constructor(private readonly aiChat: AiChatService) {}

  handleConnection(client: Socket): void {
    const sessionId = client.handshake.query.sessionId as string | undefined;

    if (!sessionId) {
      client.disconnect();
      return;
    }

    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, new Set());
    }

    console.info('connected', sessionId);
    this.sessions.get(sessionId)?.add(client);
  }

  handleDisconnect(client: Socket) {
    const sessionId = client.handshake.query.sessionId as string | undefined;

    if (!sessionId) {
      client.disconnect();
      return;
    }
    const set = this.sessions.get(sessionId);

    if (!set) {
      return;
    }

    set.delete(client);

    if (!set.size) {
      this.sessions.delete(sessionId);
      this.abortStream(sessionId);
    }

    console.info('disconnected', client.id);
  }

  @SubscribeMessage('ask')
  async handleAsk(
    @MessageBody() body: { prompt: string },
    @ConnectedSocket() client: Socket,
  ) {
    const sessionId = client.handshake.query.sessionId as string | undefined;
    if (!sessionId) return;

    console.info('ask', body.prompt);

    const question = body.prompt;

    const controller = new AbortController();
    this.activeStreams.set(sessionId, controller);

    try {
      for await (const part of this.aiChat.chatStream(question, {signal: controller.signal})) {
        if (controller.signal.aborted) {
          return;
        }

        const msg: ChatWsMessage = { type: 'chunk', text: part };
        this.sendToSession(sessionId, msg);
      }

      if (!controller.signal.aborted) {
        this.sendToSession(sessionId, { type: 'done' });
      }
    } catch {
      if (controller.signal.aborted) {
        return;
      }

      this.sendToSession(sessionId, {
        type: 'error',
        message: 'Unknown error',
      });
    } finally {
      const activeController = this.activeStreams.get(sessionId);

      if (activeController === controller) {
        this.activeStreams.delete(sessionId);
      }
    }
  }

  private sendToSession(sessionId: string, data: ChatWsMessage): void {
    const set = this.sessions.get(sessionId);
    if (!set) {
      return;
    }

    for (const c of set) {
      c.emit('message', data);
    }
  }

  private abortStream(sessionId: string): void {
    const controller = this.activeStreams.get(sessionId);

    if (!controller) {
      return;
    }

    controller.abort();
    this.activeStreams.delete(sessionId);
  }
}
