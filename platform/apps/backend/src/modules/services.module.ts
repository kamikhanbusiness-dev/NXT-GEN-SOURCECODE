import { Module } from '@nestjs/common';
import { PricingUseCases } from '../application/services/pricing.use-cases';
import { ServiceUseCases } from '../application/services/service.use-cases';
import { AdminPricingController } from '../presentation/controllers/admin/pricing.controller';
import { AdminServicesController } from '../presentation/controllers/admin/services.controller';

@Module({
  controllers: [AdminServicesController, AdminPricingController],
  providers: [ServiceUseCases, PricingUseCases],
})
export class ServicesModule {}
