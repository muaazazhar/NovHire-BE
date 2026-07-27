import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, Roles } from '../../common/decorators';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { ListResumesDto, ParseResumeDto, UploadResumeQueryDto } from './dto';
import { ResumesService } from './resumes.service';

@ApiTags('Resumes')
@ApiBearerAuth()
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post('upload')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Resume file (pdf, doc, docx, txt)',
        },
        setPrimary: {
          type: 'boolean',
          description: 'Set this resume as primary (default true)',
        },
        parseAndApply: {
          type: 'boolean',
          description:
            'Parse resume with AI and update candidate profile (default true)',
        },
      },
    },
  })
  @ApiOperation({
    summary:
      'Upload a resume; by default parses it and applies fields to your profile',
  })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadResumeQueryDto,
  ) {
    return this.resumesService.upload(user.id, file, {
      setPrimary: body.setPrimary ?? true,
      parseAndApply: body.parseAndApply ?? true,
    });
  }

  @Get()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List resumes for the current candidate' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListResumesDto,
  ) {
    return this.resumesService.findMine(user.id, query);
  }

  @Post(':id/primary')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a resume as primary' })
  setPrimary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.resumesService.setPrimary(user.id, id);
  }

  @Post(':id/parse')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Parse an uploaded resume and optionally apply results to the candidate profile',
  })
  parse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ParseResumeDto,
  ) {
    return this.resumesService.parse(user.id, id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a resume' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.resumesService.remove(user.id, id);
  }
}
