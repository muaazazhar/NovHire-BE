import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';

class AttachSkillItemDto {
  @ApiProperty()
  @IsUUID()
  skillId!: string;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean = true;
}

export class AttachSkillsDto {
  @ApiProperty({ type: [AttachSkillItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AttachSkillItemDto)
  skills!: AttachSkillItemDto[];
}
