import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class BudgetDto {
  @ApiProperty()
  @IsString()
  name: string;
}
