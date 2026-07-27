import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../../common/decorators';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { ListBookmarksDto } from './dto';
import { BookmarksService } from './bookmarks.service';

@ApiTags('Bookmarks')
@ApiBearerAuth()
@Controller('bookmarks')
export class BookmarksController {
  constructor(private readonly bookmarksService: BookmarksService) {}

  @Get()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List saved jobs for the current user' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListBookmarksDto,
  ) {
    return this.bookmarksService.findMine(user.id, query);
  }

  @Post(':jobId')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Save a job' })
  save(
    @CurrentUser() user: AuthenticatedUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.bookmarksService.save(user.id, jobId);
  }

  @Delete(':jobId')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unsave a job' })
  unsave(
    @CurrentUser() user: AuthenticatedUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.bookmarksService.unsave(user.id, jobId);
  }
}
