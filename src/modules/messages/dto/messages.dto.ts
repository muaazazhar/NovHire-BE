import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class GetOrCreateConversationDto {
  @ApiProperty({ description: 'Other participant user UUID' })
  @IsUUID()
  participantId!: string;
}

export class SendMessageDto {
  @ApiProperty({ description: 'Conversation UUID' })
  @IsUUID()
  conversationId!: string;

  @ApiProperty({ example: 'Hi, are you available for a quick chat?' })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(10000)
  body!: string;
}

export class MarkMessagesReadDto {
  @ApiProperty({ description: 'Conversation UUID' })
  @IsUUID()
  conversationId!: string;

  @ApiPropertyOptional({
    description: 'Specific message IDs to mark read. Marks all unread if omitted.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  messageIds?: string[];
}

export class ListConversationsDto extends PaginationDto {}

export class ListMessagesDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Ignored; conversation comes from path' })
  @IsOptional()
  @IsString()
  declare search?: string;
}
