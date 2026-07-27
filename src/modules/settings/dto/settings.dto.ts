import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class UpdateUserSettingDto {
  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  emailNotifications?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  pushNotifications?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  marketingEmails?: boolean;

  @ApiPropertyOptional({ example: 'UTC' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  @ApiPropertyOptional({ example: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @ApiPropertyOptional({ example: 'system' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  theme?: string;

  @ApiPropertyOptional({ description: 'Arbitrary user preferences JSON' })
  @IsOptional()
  @IsObject()
  preferences?: Record<string, unknown>;
}

export class CreateSystemSettingDto {
  @ApiProperty({ example: 'app.maintenance_mode' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  key!: string;

  @ApiProperty({ example: false, description: 'JSON-serializable value' })
  @IsDefined()
  value!: unknown;

  @ApiPropertyOptional({ example: 'general', default: 'general' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  group?: string;
}

export class UpdateSystemSettingDto extends PartialType(CreateSystemSettingDto) {}

export class ListSystemSettingsDto extends PaginationDto {
  @ApiPropertyOptional({ example: 'general' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  group?: string;
}
