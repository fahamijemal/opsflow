import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import type {
  CommentDto,
  LinkedEntityType,
  PresenceViewerDto,
} from '@opsflow/shared';
import {
  SOCKET_EVENTS,
  SOCKET_NAMESPACE,
  entityRoomKey,
  isLinkedEntityType,
} from '@opsflow/shared';
import { isRoleCode } from '@opsflow/shared';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtAccessPayload } from '../foundation/auth/jwt.config';

type SocketUser = {
  userId: string;
  displayName: string;
  email: string;
};

type PresencePayload = {
  entityType?: string;
  entityId?: string;
};

@WebSocketGateway({
  namespace: SOCKET_NAMESPACE,
  cors: { origin: true },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  /** roomKey -> userId -> viewer */
  private readonly presence = new Map<string, Map<string, PresenceViewerDto>>();

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ||
        (typeof client.handshake.headers.authorization === 'string'
          ? client.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : undefined);
      if (!token) {
        client.disconnect(true);
        return;
      }
      const payload = await this.jwt.verifyAsync<JwtAccessPayload>(token);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });
      if (!user || user.status === 'inactive') {
        client.disconnect(true);
        return;
      }
      const socketUser: SocketUser = {
        userId: user.id,
        displayName: user.displayName,
        email: user.email,
      };
      client.data.user = socketUser;
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const user = client.data.user as SocketUser | undefined;
    if (!user) return;
    const rooms = [...(client.data.rooms as Set<string> | undefined) ?? []];
    for (const room of rooms) {
      this.removePresence(room, user.userId);
      const parts = room.split(':');
      if (parts.length >= 3 && parts[0] === 'entity') {
        const entityType = parts[1]!;
        const entityId = parts.slice(2).join(':');
        this.server.to(room).emit(SOCKET_EVENTS.presenceLeave, {
          userId: user.userId,
          displayName: user.displayName,
          entityType,
          entityId,
        });
      }
    }
  }

  @SubscribeMessage(SOCKET_EVENTS.presenceJoin)
  async onJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: PresencePayload,
  ): Promise<void> {
    const user = client.data.user as SocketUser | undefined;
    if (!user) return;
    const entityType = body.entityType?.trim() ?? '';
    const entityId = body.entityId?.trim() ?? '';
    if (!isLinkedEntityType(entityType) || !entityId) return;

    const room = entityRoomKey(entityType, entityId);
    await client.join(room);
    if (!client.data.rooms) client.data.rooms = new Set<string>();
    (client.data.rooms as Set<string>).add(room);

    this.addPresence(room, {
      userId: user.userId,
      displayName: user.displayName,
    });

    client.emit(SOCKET_EVENTS.presenceSync, {
      entityType,
      entityId,
      viewers: this.listPresence(room),
    });

    client.to(room).emit(SOCKET_EVENTS.presenceJoin, {
      userId: user.userId,
      displayName: user.displayName,
      entityType,
      entityId,
    });
  }

  @SubscribeMessage(SOCKET_EVENTS.presenceLeave)
  async onLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: PresencePayload,
  ): Promise<void> {
    const user = client.data.user as SocketUser | undefined;
    if (!user) return;
    const entityType = body.entityType?.trim() ?? '';
    const entityId = body.entityId?.trim() ?? '';
    if (!isLinkedEntityType(entityType) || !entityId) return;

    const room = entityRoomKey(entityType, entityId);
    await client.leave(room);
    (client.data.rooms as Set<string> | undefined)?.delete(room);
    this.removePresence(room, user.userId);

    this.server.to(room).emit(SOCKET_EVENTS.presenceLeave, {
      userId: user.userId,
      displayName: user.displayName,
      entityType,
      entityId,
    });
  }

  emitCommentNew(
    entityType: LinkedEntityType,
    entityId: string,
    comment: CommentDto,
  ): void {
    const room = entityRoomKey(entityType, entityId);
    this.server.to(room).emit(SOCKET_EVENTS.commentNew, comment);
  }

  private addPresence(room: string, viewer: PresenceViewerDto): void {
    let map = this.presence.get(room);
    if (!map) {
      map = new Map();
      this.presence.set(room, map);
    }
    map.set(viewer.userId, viewer);
  }

  private removePresence(room: string, userId: string): void {
    const map = this.presence.get(room);
    if (!map) return;
    map.delete(userId);
    if (map.size === 0) this.presence.delete(room);
  }

  private listPresence(room: string): PresenceViewerDto[] {
    return [...(this.presence.get(room)?.values() ?? [])];
  }
}

// silence unused import if tree-shaken oddly
void isRoleCode;
