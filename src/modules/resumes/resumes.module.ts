import { Module } from '@nestjs/common';
import { StorageModule } from '../../infrastructure/storage/storage.module';
import { AiModule } from '../ai/ai.module';
import { ResumeTextExtractor } from './resume-text.extractor';
import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';

@Module({
  imports: [StorageModule, AiModule],
  controllers: [ResumesController],
  providers: [ResumesService, ResumeTextExtractor],
  exports: [ResumesService],
})
export class ResumesModule {}
