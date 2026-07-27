import { BadRequestException, Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import mammoth from 'mammoth';
// pdf-parse has no stable ESM default in all versions
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (
  data: Buffer,
) => Promise<{ text: string }>;

@Injectable()
export class ResumeTextExtractor {
  async extractFromStoredFile(fileUrl: string, mimeType: string): Promise<string> {
    const absolutePath = this.resolveAbsolutePath(fileUrl);
    const buffer = await fs.readFile(absolutePath);
    return this.extractFromBuffer(buffer, mimeType, absolutePath);
  }

  async extractFromBuffer(
    buffer: Buffer,
    mimeType: string,
    fileNameHint = '',
  ): Promise<string> {
    const ext = path.extname(fileNameHint).toLowerCase();
    const normalizedMime = (mimeType || '').toLowerCase();

    if (
      normalizedMime.includes('text/') ||
      ext === '.txt' ||
      ext === '.md'
    ) {
      return buffer.toString('utf8');
    }

    if (
      normalizedMime.includes('pdf') ||
      ext === '.pdf'
    ) {
      const result = await pdfParse(buffer);
      const text = result.text?.trim() ?? '';
      if (text.length < 20) {
        throw new BadRequestException(
          'Could not extract enough text from this PDF. Try a text-based PDF or TXT resume.',
        );
      }
      return text;
    }

    if (
      normalizedMime.includes('wordprocessingml') ||
      normalizedMime.includes('msword') ||
      ext === '.docx' ||
      ext === '.doc'
    ) {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value?.trim() ?? '';
      if (text.length < 20) {
        throw new BadRequestException(
          'Could not extract enough text from this Word document.',
        );
      }
      return text;
    }

    throw new BadRequestException(
      'Unsupported resume format for parsing. Use PDF, DOCX, or TXT.',
    );
  }

  private resolveAbsolutePath(fileUrl: string): string {
    const relative = fileUrl.replace(/^\//, '');
    return path.isAbsolute(relative)
      ? relative
      : path.join(process.cwd(), relative);
  }
}
