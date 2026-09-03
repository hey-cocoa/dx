import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { OrderingController } from './ordering/ordering.controller';
import { OrderingService } from './ordering/ordering.service';

@Module({
  imports: [],
  controllers: [AppController, OrderingController],
  providers: [AppService, OrderingService],
})
export class AppModule {}
