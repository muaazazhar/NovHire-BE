import { Module } from '@nestjs/common';
import { ApplicationStagesController } from './application-stages.controller';
import { ApplicationStagesService } from './application-stages.service';

@Module({
  controllers: [ApplicationStagesController],
  providers: [ApplicationStagesService],
  exports: [ApplicationStagesService],
})
export class ApplicationStagesModule {}
