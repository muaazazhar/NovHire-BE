import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageStatus, Prisma } from '@prisma/client';
import { buildPaginatedResult } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RealtimeService } from '../../realtime/realtime.service';
import {
  GetOrCreateConversationDto,
  ListConversationsDto,
  ListMessagesDto,
  MarkMessagesReadDto,
  SendMessageDto,
} from './dto';

const USER_PREVIEW = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async getOrCreateConversation(
    currentUserId: string,
    dto: GetOrCreateConversationDto,
  ) {
    if (dto.participantId === currentUserId) {
      throw new BadRequestException('Cannot create a conversation with yourself');
    }

    const other = await this.prisma.user.findFirst({
      where: { id: dto.participantId, deletedAt: null },
      select: { id: true },
    });
    if (!other) throw new NotFoundException('Participant not found');

    const [participant1Id, participant2Id] = this.normalizeParticipants(
      currentUserId,
      dto.participantId,
    );

    const existing = await this.prisma.conversation.findUnique({
      where: {
        participant1Id_participant2Id: { participant1Id, participant2Id },
      },
      include: {
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (existing) {
      return this.enrichConversation(existing, currentUserId);
    }

    const created = await this.prisma.conversation.create({
      data: { participant1Id, participant2Id },
      include: {
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return this.enrichConversation(created, currentUserId);
  }

  async listConversations(currentUserId: string, query: ListConversationsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ConversationWhereInput = {
      OR: [
        { participant1Id: currentUserId },
        { participant2Id: currentUserId },
      ],
    };

    const [rows, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
        include: {
          messages: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      }),
      this.prisma.conversation.count({ where }),
    ]);

    const data = await Promise.all(
      rows.map((c) => this.enrichConversation(c, currentUserId)),
    );

    return buildPaginatedResult(data, total, page, limit);
  }

  async listMessages(
    currentUserId: string,
    conversationId: string,
    query: ListMessagesDto,
  ) {
    await this.ensureParticipant(conversationId, currentUserId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.MessageWhereInput = {
      conversationId,
      deletedAt: null,
    };

    const [data, total] = await Promise.all([
      this.prisma.message.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          sender: { select: USER_PREVIEW },
          receiver: { select: USER_PREVIEW },
        },
      }),
      this.prisma.message.count({ where }),
    ]);

    return buildPaginatedResult(data, total, page, limit);
  }

  async sendMessage(currentUserId: string, dto: SendMessageDto) {
    const conversation = await this.ensureParticipant(
      dto.conversationId,
      currentUserId,
    );

    const receiverId =
      conversation.participant1Id === currentUserId
        ? conversation.participant2Id
        : conversation.participant1Id;

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: dto.conversationId,
          senderId: currentUserId,
          receiverId,
          body: dto.body.trim(),
          status: MessageStatus.SENT,
        },
        include: {
          sender: { select: USER_PREVIEW },
          receiver: { select: USER_PREVIEW },
        },
      });

      await tx.conversation.update({
        where: { id: dto.conversationId },
        data: { lastMessageAt: created.createdAt },
      });

      return created;
    });

    this.realtime.emitToUser(receiverId, 'message:new', message);
    this.realtime.emitToUser(currentUserId, 'message:new', message);

    return message;
  }

  async markAsRead(currentUserId: string, dto: MarkMessagesReadDto) {
    await this.ensureParticipant(dto.conversationId, currentUserId);

    const where: Prisma.MessageWhereInput = {
      conversationId: dto.conversationId,
      receiverId: currentUserId,
      deletedAt: null,
      status: { not: MessageStatus.READ },
      ...(dto.messageIds?.length ? { id: { in: dto.messageIds } } : {}),
    };

    const now = new Date();
    const result = await this.prisma.message.updateMany({
      where,
      data: {
        status: MessageStatus.READ,
        readAt: now,
      },
    });

    const updated = await this.prisma.message.findMany({
      where: {
        conversationId: dto.conversationId,
        receiverId: currentUserId,
        status: MessageStatus.READ,
        readAt: now,
        ...(dto.messageIds?.length ? { id: { in: dto.messageIds } } : {}),
      },
      select: {
        id: true,
        conversationId: true,
        senderId: true,
        receiverId: true,
        status: true,
        readAt: true,
      },
    });

    const senderIds = [...new Set(updated.map((m) => m.senderId))];
    for (const senderId of senderIds) {
      this.realtime.emitToUser(senderId, 'message:read', {
        conversationId: dto.conversationId,
        readerId: currentUserId,
        messageIds: updated
          .filter((m) => m.senderId === senderId)
          .map((m) => m.id),
        readAt: now,
      });
    }

    return {
      updatedCount: result.count,
      messages: updated,
    };
  }

  async softDeleteMessage(currentUserId: string, messageId: string) {
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!message) throw new NotFoundException('Message not found');

    if (message.senderId !== currentUserId) {
      throw new ForbiddenException('You can only delete your own messages');
    }

    await this.ensureParticipant(message.conversationId, currentUserId);

    const deleted = await this.prisma.message.update({
      where: { id: messageId },
      data: { deletedAt: new Date() },
      include: {
        sender: { select: USER_PREVIEW },
        receiver: { select: USER_PREVIEW },
      },
    });

    this.realtime.emitToUser(message.receiverId, 'message:deleted', {
      id: deleted.id,
      conversationId: deleted.conversationId,
    });

    return { message: 'Message deleted successfully', id: deleted.id };
  }

  private normalizeParticipants(a: string, b: string): [string, string] {
    return a < b ? [a, b] : [b, a];
  }

  private async ensureParticipant(conversationId: string, userId: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conversation) throw new NotFoundException('Conversation not found');

    if (
      conversation.participant1Id !== userId &&
      conversation.participant2Id !== userId
    ) {
      throw new ForbiddenException('You are not a participant in this conversation');
    }

    return conversation;
  }

  private async enrichConversation(
    conversation: {
      id: string;
      participant1Id: string;
      participant2Id: string;
      lastMessageAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      messages: Array<{
        id: string;
        body: string;
        senderId: string;
        receiverId: string;
        status: MessageStatus;
        createdAt: Date;
        readAt: Date | null;
      }>;
    },
    currentUserId: string,
  ) {
    const otherUserId =
      conversation.participant1Id === currentUserId
        ? conversation.participant2Id
        : conversation.participant1Id;

    const [otherUser, unreadCount] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: otherUserId, deletedAt: null },
        select: USER_PREVIEW,
      }),
      this.prisma.message.count({
        where: {
          conversationId: conversation.id,
          receiverId: currentUserId,
          deletedAt: null,
          status: { not: MessageStatus.READ },
        },
      }),
    ]);

    return {
      id: conversation.id,
      participant1Id: conversation.participant1Id,
      participant2Id: conversation.participant2Id,
      lastMessageAt: conversation.lastMessageAt,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      otherUser,
      lastMessage: conversation.messages[0] ?? null,
      unreadCount,
    };
  }
}
