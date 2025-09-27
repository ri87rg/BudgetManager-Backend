import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { BudgetsModule } from './projects/budgets.module';

@Module({
  imports: [PrismaModule, BudgetsModule],
})
export class AppModule {}
