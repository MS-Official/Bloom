import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { LifeAreaController } from './controllers/life-area.controller';
import { LifeArea } from './entities/life-area.entity';
import { LifeAreaService } from './services/life-area.service';

@Module({
  imports: [TypeOrmModule.forFeature([LifeArea])],
  controllers: [LifeAreaController],
  providers: [LifeAreaService],
  exports: [LifeAreaService],
})
export class LifeAreasModule {}
