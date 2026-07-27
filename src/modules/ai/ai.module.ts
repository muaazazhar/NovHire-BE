import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AI_PROVIDER } from './providers/ai-provider.interface';
import { MockAiProvider } from './providers/mock-ai.provider';
import { OpenAiCompatibleProvider } from './providers/openai-compatible.provider';

@Module({
  imports: [ConfigModule],
  controllers: [AiController],
  providers: [
    AiService,
    MockAiProvider,
    OpenAiCompatibleProvider,
    {
      provide: AI_PROVIDER,
      inject: [ConfigService, MockAiProvider, OpenAiCompatibleProvider],
      useFactory: (
        config: ConfigService,
        mock: MockAiProvider,
        openaiCompatible: OpenAiCompatibleProvider,
      ) => {
        const provider = (config.get<string>('ai.provider') || 'mock').toLowerCase();
        if (provider === 'mock') {
          return mock;
        }
        // openai | anthropic | groq — OpenAI-compatible chat completions
        return openaiCompatible;
      },
    },
  ],
  exports: [AiService],
})
export class AiModule {}
