import { Module } from '@nestjs/common';
import { UploadUseCases } from '../application/uploads/uploads.use-cases';

@Module({
  providers: [UploadUseCases],
  exports: [UploadUseCases],
})
export class UploadsModule {}
