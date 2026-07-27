import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly uploadDir: string;

  constructor(private readonly config: ConfigService) {
    this.uploadDir = this.config.get<string>('uploadDir') || './uploads';
  }

  async ensureDir(subdir = ''): Promise<string> {
    const dir = path.join(this.uploadDir, subdir);
    await fs.mkdir(dir, { recursive: true });
    return dir;
  }

  async saveFile(
    file: Express.Multer.File,
    subdir = 'resumes',
  ): Promise<{ fileName: string; fileUrl: string; fileSize: number; mimeType: string }> {
    const dir = await this.ensureDir(subdir);
    const ext = path.extname(file.originalname);
    const fileName = `${randomUUID()}${ext}`;
    const fullPath = path.join(dir, fileName);
    await fs.writeFile(fullPath, file.buffer);
    this.logger.log(`Saved file ${fileName} (${file.size} bytes)`);
    return {
      fileName: file.originalname,
      fileUrl: `/uploads/${subdir}/${fileName}`,
      fileSize: file.size,
      mimeType: file.mimetype,
    };
  }

  async deleteFile(fileUrl: string): Promise<void> {
    const relative = fileUrl.replace(/^\//, '');
    const fullPath = path.join(process.cwd(), relative);
    try {
      await fs.unlink(fullPath);
    } catch {
      this.logger.warn(`Could not delete file: ${fileUrl}`);
    }
  }
}
