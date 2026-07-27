import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class CreateEmailTemplateDto {
  @ApiProperty({ example: 'Welcome Email' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'welcome' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  slug!: string;

  @ApiProperty({ example: 'Welcome to NovaHire, {{firstName}}!' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  subject!: string;

  @ApiProperty({
    example: '<p>Hi {{firstName}}, welcome to NovaHire.</p>',
  })
  @IsString()
  @IsNotEmpty()
  bodyHtml!: string;

  @ApiPropertyOptional({ example: 'Hi {{firstName}}, welcome to NovaHire.' })
  @IsOptional()
  @IsString()
  bodyText?: string;

  @ApiPropertyOptional({
    example: ['firstName', 'email'],
    description: 'Declared template variable names',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  variables?: string[];

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateEmailTemplateDto extends PartialType(CreateEmailTemplateDto) {}

export class ListEmailTemplatesDto extends PaginationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;
}

export class PreviewEmailTemplateDto {
  @ApiPropertyOptional({
    description: 'Template id (use id or slug)',
  })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({
    example: 'welcome',
    description: 'Template slug (use id or slug)',
  })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({
    example: { firstName: 'Ada', email: 'ada@example.com' },
    description: 'Values substituted for {{var}} placeholders',
  })
  @IsObject()
  variables!: Record<string, string | number | boolean>;
}
