import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PermissionSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import {
  GetOrCreateConversationDto,
  ListConversationsDto,
  ListMessagesDto,
  MarkMessagesReadDto,
  SendMessageDto,
} from './dto';
import { MessagesService } from './messages.service';

@ApiTags('Messages')
@ApiBearerAuth()
@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post('conversations')
  @RequirePermissions(PermissionSlug.MESSAGES_WRITE)
  @ApiOperation({ summary: 'Get or create a conversation with another user' })
  getOrCreateConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GetOrCreateConversationDto,
  ) {
    return this.messagesService.getOrCreateConversation(user.id, dto);
  }

  @Get('conversations')
  @RequirePermissions(PermissionSlug.MESSAGES_READ)
  @ApiOperation({ summary: 'List conversations for the current user' })
  listConversations(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListConversationsDto,
  ) {
    return this.messagesService.listConversations(user.id, query);
  }

  @Get('conversations/:id')
  @RequirePermissions(PermissionSlug.MESSAGES_READ)
  @ApiOperation({ summary: 'List messages in a conversation (paginated)' })
  listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListMessagesDto,
  ) {
    return this.messagesService.listMessages(user.id, id, query);
  }

  @Post()
  @RequirePermissions(PermissionSlug.MESSAGES_WRITE)
  @ApiOperation({ summary: 'Send a message in a conversation' })
  send(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendMessageDto,
  ) {
    return this.messagesService.sendMessage(user.id, dto);
  }

  @Patch('read')
  @RequirePermissions(PermissionSlug.MESSAGES_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark messages as read' })
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: MarkMessagesReadDto,
  ) {
    return this.messagesService.markAsRead(user.id, dto);
  }

  @Delete(':id')
  @RequirePermissions(PermissionSlug.MESSAGES_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a message' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.messagesService.softDeleteMessage(user.id, id);
  }
}
