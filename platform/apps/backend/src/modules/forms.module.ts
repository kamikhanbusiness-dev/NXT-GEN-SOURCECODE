import { Module } from '@nestjs/common';
import { FormDesignerUseCases } from '../application/forms/form-designer.use-cases';
import { PublishedFormQuery } from '../application/forms/published-form.query';
import { AdminFormsController } from '../presentation/controllers/admin/form-designer.controller';

@Module({
  controllers: [AdminFormsController],
  providers: [FormDesignerUseCases, PublishedFormQuery],
  exports: [PublishedFormQuery],
})
export class FormsModule {}
