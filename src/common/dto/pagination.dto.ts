import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/** Common frontend sort presets → sortBy + sortOrder */
export const SORT_PRESETS: Record<
  string,
  { sortBy: string; sortOrder: 'asc' | 'desc' }
> = {
  newest: { sortBy: 'createdAt', sortOrder: 'desc' },
  oldest: { sortBy: 'createdAt', sortOrder: 'asc' },
  recently_published: { sortBy: 'publishedAt', sortOrder: 'desc' },
  salary_high: { sortBy: 'salaryMax', sortOrder: 'desc' },
  salary_low: { sortBy: 'salaryMin', sortOrder: 'asc' },
  popular: { sortBy: 'viewCount', sortOrder: 'desc' },
  most_applied: { sortBy: 'applicationCount', sortOrder: 'desc' },
  title_asc: { sortBy: 'title', sortOrder: 'asc' },
  title_desc: { sortBy: 'title', sortOrder: 'desc' },
};

export class PaginationDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  /** Alias used by frontend clients (maps to limit) */
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';

  /** Alias preset: newest | oldest | salary_high | popular | ... */
  @ApiPropertyOptional({
    enum: Object.keys(SORT_PRESETS),
    description: 'Convenience sort preset (overrides sortBy/sortOrder when set)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsIn(Object.keys(SORT_PRESETS))
  sort?: string;
}

export function resolvePageLimit(query: PaginationDto): {
  page: number;
  limit: number;
} {
  const page = query.page ?? 1;
  const limit = query.pageSize ?? query.limit ?? 20;
  return { page, limit };
}

export function resolveSort(query: PaginationDto): {
  sortBy: string;
  sortOrder: 'asc' | 'desc';
} {
  if (query.sort && SORT_PRESETS[query.sort]) {
    return SORT_PRESETS[query.sort];
  }
  return {
    sortBy: query.sortBy ?? 'createdAt',
    sortOrder: query.sortOrder ?? 'desc',
  };
}

export function buildPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
) {
  const totalPages = Math.ceil(total / limit) || 1;
  return {
    data,
    meta: {
      total,
      page,
      limit,
      pageSize: limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}
